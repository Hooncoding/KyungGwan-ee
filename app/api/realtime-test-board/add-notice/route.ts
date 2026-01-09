import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

export async function POST(request: NextRequest) {
  try {
    const { title } = await request.json();

    if (!title) {
      return NextResponse.json(
        { error: '제목이 필요합니다.' },
        { status: 400 }
      );
    }

    const htmlPath = path.join(process.cwd(), 'public', 'realtime-test-board.html');
    let html = await fs.readFile(htmlPath, 'utf-8');

    // 새 공고 ID 생성 (현재 시간 기반)
    const noticeId = Date.now();
    const today = new Date().toISOString().split('T')[0].replace(/-/g, '.');

    // 새 공고 HTML 생성
    const newNoticeHtml = `        <div class="notice" data-id="${noticeId}">
            <div class="notice-title">
                <a href="#${noticeId}">${title}</a>
            </div>
            <div class="notice-date">${today}</div>
        </div>
`;

    // 고정 공지(.pinned) 바로 다음에 새 공고 삽입
    const pinnedEndMarker = '<div class="notice pinned">';
    const pinnedStart = html.indexOf(pinnedEndMarker);

    if (pinnedStart !== -1) {
      // 고정 공지의 끝 찾기
      const searchStart = pinnedStart + pinnedEndMarker.length;
      let depth = 1;
      let currentPos = searchStart;

      // div 태그 깊이를 추적하여 고정 공지의 닫는 태그 찾기
      while (depth > 0 && currentPos < html.length) {
        const nextOpen = html.indexOf('<div', currentPos);
        const nextClose = html.indexOf('</div>', currentPos);

        if (nextClose === -1) break;

        if (nextOpen !== -1 && nextOpen < nextClose) {
          depth++;
          currentPos = nextOpen + 4;
        } else {
          depth--;
          currentPos = nextClose + 6;
        }
      }

      // 고정 공지 끝에서 다음 줄 바꿈 찾기
      const insertPosition = html.indexOf('\n', currentPos);
      if (insertPosition !== -1) {
        html = html.slice(0, insertPosition + 1) + '\n' + newNoticeHtml + html.slice(insertPosition + 1);
      }
    } else {
      // 고정 공지를 찾지 못한 경우, board div 끝에 추가
      const boardEndPosition = html.indexOf('    </div>\n\n    <script>');
      if (boardEndPosition !== -1) {
        html = html.slice(0, boardEndPosition) + newNoticeHtml + html.slice(boardEndPosition);
      }
    }

    await fs.writeFile(htmlPath, html, 'utf-8');

    return NextResponse.json({
      success: true,
      noticeId,
      message: '공고가 추가되었습니다.',
    });
  } catch (error) {
    console.error('Error adding notice to realtime test board:', error);
    return NextResponse.json(
      { error: '공고 추가 중 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}
