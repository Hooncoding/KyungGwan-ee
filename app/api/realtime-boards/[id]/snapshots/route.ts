import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const boardId = parseInt(id);

    if (isNaN(boardId)) {
      return NextResponse.json(
        { error: 'Invalid board ID' },
        { status: 400 }
      );
    }

    // 현재 활성 공고만 가져오기 (lastSeenAt이 최근 14일 이내)
    const fourteenDaysAgo = new Date();
    fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14);

    const snapshots = await prisma.realtimePostSnapshot.findMany({
      where: {
        boardId,
        lastSeenAt: {
          gte: fourteenDaysAgo, // 최근 14일 이내에 본 공고만
        },
      },
      orderBy: { lastSeenAt: 'desc' },
    });

    return NextResponse.json({ snapshots });
  } catch (error) {
    console.error('Error fetching realtime snapshots:', error);
    return NextResponse.json(
      { error: 'Failed to fetch snapshots' },
      { status: 500 }
    );
  }
}
