import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import * as cheerio from 'cheerio';
import { prisma } from '@/lib/prisma';
import { crawlSingleBoard } from '@/lib/realtime-monitor';

interface AnalyzeRequest {
  url: string;
  name: string;
}

interface SelectorInfo {
  postContainer: string;
  titleSelector: string;
  dateSelector?: string;
  linkSelector?: string;
  description: string;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { url, name } = body as AnalyzeRequest;

    if (!url) {
      return NextResponse.json(
        { error: 'URL이 필요합니다.' },
        { status: 400 }
      );
    }

    // DB에서 기존 선택자 확인 (실시간 전용)
    const existingSelector = await prisma.realtimeBoardSelector.findUnique({
      where: { url },
    });

    if (existingSelector) {
      console.log('기존 선택자 발견, DB에서 반환:', url);
      return NextResponse.json({
        success: true,
        url,
        name,
        selectors: {
          postContainer: existingSelector.postContainer,
          titleSelector: existingSelector.titleSelector,
          dateSelector: existingSelector.dateSelector,
          linkSelector: existingSelector.linkSelector,
          description: existingSelector.description,
        },
        fromCache: true,
        analyzedAt: existingSelector.analyzedAt.toISOString(),
      });
    }

    console.log('새로운 URL 분석 시작:', url);

    // 1. Fetch the webpage
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const html = await response.text();

    // 2. Get a simplified version of the HTML structure for LLM analysis
    const $ = cheerio.load(html);

    // Remove script, style, and other non-content tags
    $('script, style, noscript, iframe, svg, header, footer, nav').remove();

    // Try to find the main content area first
    let contentHtml = '';
    const mainSelectors = ['main', '#content', '#contents', '.content', '.board', '.list', 'article', 'section'];

    for (const selector of mainSelectors) {
      const element = $(selector);
      if (element.length > 0) {
        contentHtml = element.html() || '';
        if (contentHtml.length > 5000) {
          console.log(`Found content in ${selector}: ${contentHtml.length} chars`);
          break;
        }
      }
    }

    // If no main content found, use body
    if (!contentHtml || contentHtml.length < 1000) {
      contentHtml = $('body').html() || '';
    }

    // Limit HTML size to avoid token limits
    const limitedHtml = contentHtml.slice(0, 40000);

    // 3. Call Claude API to analyze the HTML structure
    const anthropic = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY,
    });

    const message = await anthropic.messages.create({
      model: 'claude-3-5-haiku-20241022',
      max_tokens: 1024,
      messages: [
        {
          role: 'user',
          content: `다음은 정부 게시판 웹페이지의 HTML입니다. 이 페이지에서 게시글 목록을 크롤링하기 위한 CSS 선택자를 찾아주세요.

HTML:
\`\`\`html
${limitedHtml}
\`\`\`

**중요 지침:**
1. postContainer는 **모든 게시글**(고정 공지 + 일반 게시글)을 포함하는 가장 포괄적인 선택자를 선택하세요.
2. 특정 클래스만 선택하는 선택자(예: .nia_noti, .notice)보다 상위 요소(예: ul li, tbody tr)를 우선하세요.
3. 게시글 구조가 동일하다면 클래스 없이도 선택할 수 있는 선택자를 사용하세요.

아래 JSON 형식으로만 응답해주세요 (다른 설명 없이):
{
  "postContainer": "모든 게시글을 나타내는 요소의 CSS 선택자 (예: 'table tbody tr', '.board-list li', 'ul.list > li')",
  "titleSelector": "postContainer 내에서 제목을 찾기 위한 CSS 선택자 (예: '.title', 'td:nth-child(2) a')",
  "dateSelector": "postContainer 내에서 날짜를 찾기 위한 CSS 선택자 (선택사항)",
  "linkSelector": "postContainer 내에서 링크를 찾기 위한 CSS 선택자 (예: 'a')",
  "description": "선택자를 선택한 이유에 대한 간단한 설명"
}`,
        },
      ],
    });

    const textContent = message.content[0];
    if (textContent.type !== 'text') {
      throw new Error('Unexpected response type from Claude');
    }

    // Parse Claude's response
    let selectorInfo: SelectorInfo;
    try {
      // Extract JSON from code blocks if present
      const jsonMatch = textContent.text.match(/```json\n([\s\S]*?)\n```/) ||
                       textContent.text.match(/```\n([\s\S]*?)\n```/) ||
                       [null, textContent.text];
      const jsonStr = jsonMatch[1] || textContent.text;
      selectorInfo = JSON.parse(jsonStr.trim());

      // Check if selectors are null (couldn't find posts)
      if (!selectorInfo.postContainer || !selectorInfo.titleSelector) {
        throw new Error(`게시판 구조를 파악할 수 없습니다.\n\n사유: ${selectorInfo.description || '게시글 목록을 찾을 수 없음'}\n\n이 게시판은 JavaScript로 동적 로딩되거나 특수한 구조를 사용할 수 있습니다.`);
      }
    } catch (parseError) {
      if (parseError instanceof Error && parseError.message.includes('게시판 구조를 파악할 수 없습니다')) {
        throw parseError;
      }
      console.error('Failed to parse Claude response:', textContent.text);
      throw new Error('LLM 응답을 파싱할 수 없습니다.');
    }

    // 4. Test the selectors to verify they work
    const testResults = {
      postContainerCount: $(selectorInfo.postContainer).length,
      sampleTitles: [] as string[],
      warning: undefined as string | undefined,
    };

    $(selectorInfo.postContainer).slice(0, 3).each((_, element) => {
      const $el = $(element);
      const title = $el.find(selectorInfo.titleSelector).first().text().trim() ||
                   $el.find(selectorInfo.titleSelector).text().trim();
      if (title) {
        testResults.sampleTitles.push(title);
      }
    });

    // 검증: 게시글 수가 너무 적으면 경고
    if (testResults.postContainerCount > 0 && testResults.postContainerCount < 5) {
      testResults.warning = `⚠️ 게시글이 ${testResults.postContainerCount}개만 발견되었습니다. 일부 게시글이 누락되었을 수 있습니다. 선택자를 확인해주세요.`;
      console.warn('Warning: Low post count detected:', testResults.postContainerCount);
    }

    // 5. 정적/동적 페이지 판별
    let isDynamic = false;
    let dynamicMessage = '';

    // 초기 HTML에 게시글이 없으면 동적 페이지로 판단
    if (testResults.postContainerCount === 0) {
      isDynamic = true;
      dynamicMessage = '⚠️ 이 게시판은 JavaScript로 동적 생성되는 페이지입니다. Puppeteer 설치가 필요합니다.';
    } else {
      // 게시글이 있는 경우, 2초 후 다시 fetch해서 HTML 변경 여부 확인
      console.log('정적/동적 페이지 판별을 위해 2초 후 재확인 중...');
      await new Promise(resolve => setTimeout(resolve, 2000));

      const response2 = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
      });
      const html2 = await response2.text();

      // HTML이 크게 달라졌으면 동적 페이지
      if (Math.abs(html.length - html2.length) > html.length * 0.1) {
        isDynamic = true;
        dynamicMessage = '⚠️ 이 게시판은 동적으로 변화하는 페이지입니다. Puppeteer 설치가 필요할 수 있습니다.';
      } else {
        dynamicMessage = '✅ 정적 페이지로 판단됩니다. 현재 크롤러로 처리 가능합니다.';
      }
    }

    // 6. Save selectors to DB (only if RealtimeBoardUrl exists)
    const boardUrlExists = await prisma.realtimeBoardUrl.findUnique({
      where: { url },
    });

    let crawlResult = null;
    if (boardUrlExists) {
      await prisma.realtimeBoardSelector.create({
        data: {
          url,
          postContainer: selectorInfo.postContainer,
          titleSelector: selectorInfo.titleSelector,
          dateSelector: selectorInfo.dateSelector,
          linkSelector: selectorInfo.linkSelector,
          description: selectorInfo.description,
        },
      });
      console.log('선택자를 DB에 저장 완료:', url);

      // 선택자 저장 후 즉시 크롤링 실행
      try {
        console.log('신규 게시판 즉시 크롤링 시작:', boardUrlExists.name);
        crawlResult = await crawlSingleBoard(boardUrlExists.id);
        console.log('신규 게시판 크롤링 완료:', crawlResult);
      } catch (crawlError) {
        console.error('신규 게시판 크롤링 실패:', crawlError);
      }
    } else {
      console.log('RealtimeBoardUrl이 아직 생성되지 않아 선택자만 반환:', url);
    }

    return NextResponse.json({
      success: true,
      url,
      name,
      selectors: selectorInfo,
      testResults,
      isDynamic,
      dynamicMessage,
      analyzedAt: new Date().toISOString(),
      crawlResult,
    });

  } catch (error) {
    console.error('Error in realtime analyze-board API:', error);

    // 더 상세한 에러 정보 로깅
    if (error instanceof Error) {
      console.error('Error name:', error.name);
      console.error('Error message:', error.message);
      console.error('Error stack:', error.stack);
    }

    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : '게시판 분석 중 오류가 발생했습니다.',
        errorName: error instanceof Error ? error.name : 'Unknown',
        details: error instanceof Error ? error.stack : String(error),
      },
      { status: 500 }
    );
  }
}
