import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';
import { prisma } from '@/lib/prisma';

interface NoticeUrl {
  id: number;
  name: string;
  url: string;
  department: string;
  isActive: boolean;
  selectors?: {
    postContainer: string;
    titleSelector: string;
    dateSelector?: string;
    linkSelector?: string;
  };
}

interface CheckResult {
  id: number;
  name: string;
  success: boolean;
  newPostsCount: number;
  newPosts?: Array<{
    title: string;
    date?: string;
    url?: string;
  }>;
  error?: string;
  debugInfo?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { urls } = body as { urls: NoticeUrl[] };

    if (!urls || urls.length === 0) {
      return NextResponse.json(
        { error: '확인할 URL이 없습니다.' },
        { status: 400 }
      );
    }

    // 오래된 snapshot 정리 (30일 이상 안 본 공고)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const cleanupResult = await prisma.postSnapshot.deleteMany({
      where: {
        lastSeenAt: {
          lt: thirtyDaysAgo,
        },
      },
    });

    if (cleanupResult.count > 0) {
      console.log(`🧹 ${cleanupResult.count}개의 오래된 공고 자동 정리`);
    }

    // 각 URL에 대해 크롤링 수행
    const results: CheckResult[] = await Promise.all(
      urls.map(async (urlItem) => {
        try {
          // 1. 이전 snapshot 가져오기
          const previousSnapshots = await prisma.postSnapshot.findMany({
            where: { boardId: urlItem.id },
            select: { title: true },
          });
          const previousTitles = new Set(previousSnapshots.map(s => s.title));

          // 2. 웹페이지 크롤링
          const response = await fetch(urlItem.url, {
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            },
          });

          if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
          }

          const html = await response.text();
          const $ = cheerio.load(html);

          const allPosts: Array<{ title: string; date?: string; url?: string }> = [];
          let debugInfo = '';

          // 3. 선택자로 모든 게시글 크롤링
          if (urlItem.selectors) {
            debugInfo += `🤖 LLM 분석 선택자 사용\n`;
            debugInfo += `postContainer: ${urlItem.selectors.postContainer}\n`;
            debugInfo += `titleSelector: ${urlItem.selectors.titleSelector}\n`;

            const elements = $(urlItem.selectors.postContainer);
            debugInfo += `${elements.length}개 게시글 컨테이너 발견\n`;

            // 모든 게시글 크롤링 (slice 제거)
            elements.each((_, element) => {
              const $el = $(element);

              // 제목 추출
              const title = $el.find(urlItem.selectors!.titleSelector).first().text().trim() ||
                           $el.find(urlItem.selectors!.titleSelector).text().trim();

              // 날짜 추출 (선택사항)
              let date = '';
              if (urlItem.selectors!.dateSelector) {
                date = $el.find(urlItem.selectors!.dateSelector).text().trim();
              }

              // URL 추출
              let postUrl = '';
              if (urlItem.selectors!.linkSelector) {
                postUrl = $el.find(urlItem.selectors!.linkSelector).attr('href') || '';
              } else {
                postUrl = $el.find('a').first().attr('href') || '';
              }

              if (postUrl && !postUrl.startsWith('http')) {
                const baseUrl = new URL(urlItem.url);
                postUrl = baseUrl.origin + (postUrl.startsWith('/') ? '' : '/') + postUrl;
              }

              if (title && title.length > 3) {
                allPosts.push({
                  title: title.slice(0, 200),
                  date: date || undefined,
                  url: postUrl || undefined,
                });
              }
            });

            debugInfo += `✅ ${allPosts.length}개 게시글 추출 성공\n`;
          } else {
            debugInfo += '⚠️ 게시판 선택자가 없습니다. 먼저 게시판을 분석해주세요.\n';
          }

          // 4. 이전 snapshot과 비교하여 신규 게시글 찾기
          const newPosts = allPosts.filter(post => !previousTitles.has(post.title));
          debugInfo += `📊 신규 게시글: ${newPosts.length}개\n`;

          // 5. 현재 크롤링 결과를 DB에 저장 (히스토리 기반 업데이트)
          await prisma.$transaction(async (tx) => {
            const now = new Date();

            // 현재 크롤링된 게시글들의 제목 Set
            const currentTitles = new Set(allPosts.map(p => p.title));

            // 기존 snapshot 중 현재도 보이는 것들 업데이트 (lastSeenAt, isNew=false)
            for (const post of allPosts) {
              const existing = await tx.postSnapshot.findFirst({
                where: {
                  boardId: urlItem.id,
                  title: post.title,
                },
              });

              if (existing) {
                // 이미 본 공고 -> lastSeenAt 업데이트, isNew=false
                await tx.postSnapshot.update({
                  where: { id: existing.id },
                  data: {
                    lastSeenAt: now,
                    isNew: false,
                    url: post.url,
                    date: post.date,
                  },
                });
              } else {
                // 처음 보는 공고 -> 새로 생성 (isNew=true)
                await tx.postSnapshot.create({
                  data: {
                    boardId: urlItem.id,
                    title: post.title,
                    url: post.url,
                    date: post.date,
                    createdAt: now,
                    lastSeenAt: now,
                    isNew: true,
                  },
                });
              }
            }

            // 게시판 정보 업데이트
            await tx.boardUrl.update({
              where: { id: urlItem.id },
              data: {
                lastChecked: now,
                newPostsCount: newPosts.length,
              },
            });
          });

          return {
            id: urlItem.id,
            name: urlItem.name,
            success: true,
            newPostsCount: newPosts.length,
            newPosts: newPosts.slice(0, 5), // 최대 5개만 표시
            debugInfo,
          };
        } catch (error) {
          console.error(`Error checking ${urlItem.name}:`, error);

          if (error instanceof Error) {
            console.error('Error name:', error.name);
            console.error('Error message:', error.message);
            console.error('Error stack:', error.stack);
          }

          return {
            id: urlItem.id,
            name: urlItem.name,
            success: false,
            newPostsCount: 0,
            error: error instanceof Error ? `${error.name}: ${error.message}` : '알 수 없는 오류',
          };
        }
      })
    );

    return NextResponse.json({
      success: true,
      results,
      checkedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error in check-notices API:', error);
    return NextResponse.json(
      { error: '공고 확인 중 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}
