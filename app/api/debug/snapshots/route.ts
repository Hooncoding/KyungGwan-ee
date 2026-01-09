import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const snapshots = await prisma.realtimePostSnapshot.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: { board: true },
    });

    return NextResponse.json({
      success: true,
      snapshots: snapshots.map(s => ({
        id: s.id,
        title: s.title,
        url: s.url,
        date: s.date,
        boardName: s.board.name,
        boardUrl: s.board.url,
        isNew: s.isNew,
      })),
    });
  } catch (error) {
    console.error('Debug error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
