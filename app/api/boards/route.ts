import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// GET: 모든 게시판 목록 조회 (선택자 포함)
export async function GET() {
  try {
    const boards = await prisma.boardUrl.findMany({
      include: {
        selector: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return NextResponse.json({ boards });
  } catch (error) {
    console.error('게시판 목록 조회 실패:', error);
    return NextResponse.json(
      { error: '게시판 목록을 불러오는데 실패했습니다.' },
      { status: 500 }
    );
  }
}

// POST: 새 게시판 추가
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, url, department, selectors } = body;

    if (!name || !url || !department) {
      return NextResponse.json(
        { error: '필수 항목을 모두 입력해주세요.' },
        { status: 400 }
      );
    }

    // URL 중복 체크
    const existing = await prisma.boardUrl.findUnique({
      where: { url },
    });

    if (existing) {
      return NextResponse.json(
        { error: '이미 등록된 게시판입니다.' },
        { status: 409 }
      );
    }

    // 게시판 및 선택자 저장 (트랜잭션)
    const board = await prisma.boardUrl.create({
      data: {
        name,
        url,
        department,
        selector: selectors
          ? {
              create: {
                url,
                postContainer: selectors.postContainer,
                titleSelector: selectors.titleSelector,
                dateSelector: selectors.dateSelector,
                linkSelector: selectors.linkSelector,
                description: selectors.description,
              },
            }
          : undefined,
      },
      include: {
        selector: true,
      },
    });

    return NextResponse.json({ board }, { status: 201 });
  } catch (error) {
    console.error('게시판 추가 실패:', error);
    return NextResponse.json(
      { error: '게시판 추가에 실패했습니다.' },
      { status: 500 }
    );
  }
}

// PUT: 게시판 정보 수정 (활성화/비활성화, 마지막 확인 시간, 새 게시글 수 등)
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, isActive, lastChecked, newPostsCount } = body;

    if (!id) {
      return NextResponse.json(
        { error: '게시판 ID가 필요합니다.' },
        { status: 400 }
      );
    }

    const updateData: any = {};
    if (isActive !== undefined) updateData.isActive = isActive;
    if (lastChecked !== undefined) updateData.lastChecked = new Date(lastChecked);
    if (newPostsCount !== undefined) updateData.newPostsCount = newPostsCount;

    const board = await prisma.boardUrl.update({
      where: { id },
      data: updateData,
      include: {
        selector: true,
      },
    });

    return NextResponse.json({ board });
  } catch (error) {
    console.error('게시판 수정 실패:', error);
    return NextResponse.json(
      { error: '게시판 수정에 실패했습니다.' },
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
        { error: '게시판 ID가 필요합니다.' },
        { status: 400 }
      );
    }

    await prisma.boardUrl.delete({
      where: { id: parseInt(id) },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('게시판 삭제 실패:', error);
    return NextResponse.json(
      { error: '게시판 삭제에 실패했습니다.' },
      { status: 500 }
    );
  }
}
