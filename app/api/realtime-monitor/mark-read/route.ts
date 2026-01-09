import { NextRequest, NextResponse } from 'next/server';
import { markNoticeAsRead } from '@/lib/realtime-monitor';

export async function POST(request: NextRequest) {
  try {
    const { noticeId } = await request.json();

    if (!noticeId) {
      return NextResponse.json(
        { error: '공고 ID가 필요합니다.' },
        { status: 400 }
      );
    }

    const result = await markNoticeAsRead(noticeId);

    return NextResponse.json({
      success: true,
      remainingCount: result.remainingCount,
      message: '공고를 확인했습니다.',
    });
  } catch (error) {
    console.error('Error marking notice as read:', error);
    return NextResponse.json(
      { error: '공고 확인 처리 중 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}
