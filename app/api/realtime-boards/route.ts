import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { crawlSingleBoard, removeBoardNotices } from '@/lib/realtime-monitor';

// GET: 모든 게시판 목록 조회
export async function GET() {
  try {
    const boards = await prisma.realtimeBoardUrl.findMany({
      include: { selector: true },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ boards });
  } catch (error) {
    console.error('Error fetching realtime boards:', error);
    return NextResponse.json(
      { error: 'Failed to fetch boards' },
      { status: 500 }
    );
  }
}

// POST: 새 게시판 등록
export async function POST(request: NextRequest) {
  try {
    const { name, url, department } = await request.json();

    if (!name || !url || !department) {
      return NextResponse.json(
        { error: 'Name, URL, and department are required' },
        { status: 400 }
      );
    }

    // URL 중복 체크
    const existing = await prisma.realtimeBoardUrl.findUnique({
      where: { url },
    });

    if (existing) {
      return NextResponse.json(
        { error: 'This URL is already registered' },
        { status: 400 }
      );
    }

    const board = await prisma.realtimeBoardUrl.create({
      data: {
        name,
        url,
        department,
      },
    });

    return NextResponse.json({ board });
  } catch (error) {
    console.error('Error creating realtime board:', error);
    return NextResponse.json(
      { error: 'Failed to create board' },
      { status: 500 }
    );
  }
}

// DELETE: 게시판 삭제
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: 'Board ID is required' },
        { status: 400 }
      );
    }

    const boardId = parseInt(id);

    // 1. 메모리에서 해당 게시판의 신규 공고 제거
    await removeBoardNotices(boardId);

    // 2. DB에서 게시판 삭제 (CASCADE로 스냅샷도 함께 삭제됨)
    await prisma.realtimeBoardUrl.delete({
      where: { id: boardId },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting realtime board:', error);
    return NextResponse.json(
      { error: 'Failed to delete board' },
      { status: 500 }
    );
  }
}
