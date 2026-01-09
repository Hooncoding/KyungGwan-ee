import { NextRequest, NextResponse } from 'next/server';
import { startMonitoring, stopMonitoring, getMonitoringStatus } from '@/lib/realtime-monitor';

export async function POST(request: NextRequest) {
  try {
    const { enable } = await request.json();

    if (enable) {
      await startMonitoring();
    } else {
      await stopMonitoring();
    }

    const status = await getMonitoringStatus();

    return NextResponse.json({
      success: true,
      isRunning: status.isRunning,
      message: status.isRunning ? '모니터링이 시작되었습니다.' : '모니터링이 중지되었습니다.',
    });
  } catch (error) {
    console.error('Error toggling monitoring:', error);
    return NextResponse.json(
      { error: '모니터링 토글 중 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}
