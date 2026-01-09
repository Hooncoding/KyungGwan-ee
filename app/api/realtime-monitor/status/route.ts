import { NextResponse } from 'next/server';
import { getMonitoringStatus } from '@/lib/realtime-monitor';

export async function GET() {
  try {
    const status = await getMonitoringStatus();

    return NextResponse.json({
      isRunning: status.isRunning,
      lastChecked: status.lastChecked,
      newNoticesCount: status.newNoticesCount,
    });
  } catch (error) {
    console.error('Error getting monitoring status:', error);
    return NextResponse.json(
      { error: '상태 조회 중 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}
