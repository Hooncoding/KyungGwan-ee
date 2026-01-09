import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// 30일 이상 보지 못한 공고 삭제
export async function POST() {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const result = await prisma.postSnapshot.deleteMany({
      where: {
        lastSeenAt: {
          lt: thirtyDaysAgo, // 30일 이전
        },
      },
    });

    console.log(`🧹 정리 완료: ${result.count}개의 오래된 공고 삭제`);

    return NextResponse.json({
      success: true,
      deletedCount: result.count,
      message: `${result.count}개의 오래된 공고가 삭제되었습니다.`,
    });
  } catch (error) {
    console.error('Error cleaning up old snapshots:', error);
    return NextResponse.json(
      { error: '정리 중 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}
