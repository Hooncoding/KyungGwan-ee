const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkSnapshots() {
  const testBoard = await prisma.realtimeBoardUrl.findFirst({
    where: { name: '테스트 게시판' },
    include: {
      snapshots: {
        orderBy: { createdAt: 'desc' }
      }
    }
  });

  if (!testBoard) {
    console.log('테스트 게시판이 없습니다.');
    return;
  }

  console.log('=== 테스트 게시판 스냅샷 ===\n');
  console.log(`게시판 ID: ${testBoard.id}`);
  console.log(`게시판 이름: ${testBoard.name}`);
  console.log(`마지막 체크: ${testBoard.lastChecked}`);
  console.log(`신규 공고 수: ${testBoard.newPostsCount}\n`);

  console.log(`총 ${testBoard.snapshots.length}개의 스냅샷:\n`);

  testBoard.snapshots.forEach((snapshot, idx) => {
    console.log(`[${idx + 1}] ${snapshot.title}`);
    console.log(`    ID: ${snapshot.id}`);
    console.log(`    isNew: ${snapshot.isNew}`);
    console.log(`    생성일: ${snapshot.createdAt}`);
    console.log(`    마지막 확인: ${snapshot.lastSeenAt}`);
    console.log('');
  });

  await prisma.$disconnect();
}

checkSnapshots();
