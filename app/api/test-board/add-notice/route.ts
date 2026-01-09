import { NextRequest, NextResponse } from 'next/server';
import { readFile, writeFile } from 'fs/promises';
import { join } from 'path';

export async function POST(request: NextRequest) {
  try {
    const { title } = await request.json();

    if (!title) {
      return NextResponse.json(
        { error: '제목이 필요합니다.' },
        { status: 400 }
      );
    }

    // 테스트 게시판 HTML 파일 경로
    const testBoardPath = join(process.cwd(), 'public', 'test-board.html');

    // HTML 파일 읽기
    let html = await readFile(testBoardPath, 'utf-8');

    // 현재 게시글 개수 확인 (id 생성용)
    const noticeMatches = html.match(/href="#(\d+)"/g);
    let maxId = 5;
    if (noticeMatches) {
      const ids = noticeMatches.map(match => {
        const idMatch = match.match(/#(\d+)/);
        return idMatch ? parseInt(idMatch[1]) : 0;
      });
      maxId = Math.max(...ids);
    }

    const newId = maxId + 1;
    const today = new Date().toISOString().split('T')[0].replace(/-/g, '.');

    // 새 공고 HTML 생성
    const newNoticeHtml = `        <div class="notice">
            <div class="notice-title">
                <a href="#${newId}">${title}</a>
            </div>
            <div class="notice-date">${today}</div>
        </div>
`;

    // "<!-- 사용자가 추가한 공고가 여기에 동적으로 추가됨 -->" 주석 바로 위에 삽입
    const commentMarker = '        <!-- 사용자가 추가한 공고가 여기에 동적으로 추가됨 -->';
    html = html.replace(commentMarker, newNoticeHtml + commentMarker);

    // HTML 파일 다시 쓰기
    await writeFile(testBoardPath, html, 'utf-8');

    return NextResponse.json({
      success: true,
      message: '신규 공고가 추가되었습니다.',
      notice: {
        id: newId,
        title,
        date: today,
      },
    });
  } catch (error) {
    console.error('Error adding test notice:', error);
    return NextResponse.json(
      { error: '공고 추가 중 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}
