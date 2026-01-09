import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    // DB 상태 확인
    const config = await prisma.realtimeMonitoringConfig.findUnique({
      where: { id: 1 },
    });

    // 모든 스냅샷 카운트
    const totalSnapshots = await prisma.realtimePostSnapshot.count();
    const newSnapshots = await prisma.realtimePostSnapshot.count({
      where: { isNew: true },
    });

    // 게시판 카운트
    const boards = await prisma.realtimeBoardUrl.count();

    return NextResponse.json({
      success: true,
      config,
      stats: {
        totalSnapshots,
        newSnapshots,
        boards,
      },
    });
  } catch (error) {
    console.error('Debug error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
      },
      { status: 500 }
    );
  }
}
