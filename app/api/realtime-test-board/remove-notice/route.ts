import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

export async function POST(request: NextRequest) {
  try {
    const { noticeId } = await request.json();

    if (!noticeId) {
      return NextResponse.json(
        { error: '공고 ID가 필요합니다.' },
        { status: 400 }
      );
    }

    const htmlPath = path.join(process.cwd(), 'public', 'realtime-test-board.html');
    let html = await fs.readFile(htmlPath, 'utf-8');

    // data-id로 공고 찾기 및 삭제
    const noticePattern = new RegExp(
      `        <div class="notice" data-id="${noticeId}">\\n[\\s\\S]*?        </div>\\n`,
      'g'
    );

    const originalHtml = html;
    html = html.replace(noticePattern, '');

    if (html === originalHtml) {
      return NextResponse.json(
        { error: '해당 공고를 찾을 수 없습니다.' },
        { status: 404 }
      );
    }

    await fs.writeFile(htmlPath, html, 'utf-8');

    return NextResponse.json({
      success: true,
      message: '공고가 삭제되었습니다.',
    });
  } catch (error) {
    console.error('Error removing notice from realtime test board:', error);
    return NextResponse.json(
      { error: '공고 삭제 중 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}
