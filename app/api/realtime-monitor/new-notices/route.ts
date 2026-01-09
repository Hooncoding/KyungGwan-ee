import { NextResponse } from 'next/server';
import { getNewNotices } from '@/lib/realtime-monitor';

export async function GET() {
  try {
    const data = await getNewNotices();

    return NextResponse.json({
      newNotices: data.newNotices,
      lastChecked: data.lastChecked,
    });
  } catch (error) {
    console.error('Error getting new notices:', error);
    return NextResponse.json(
      { error: '새 공고 조회 중 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}
