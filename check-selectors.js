const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkSelectors() {
  const boards = await prisma.realtimeBoardUrl.findMany({
    include: { selector: true }
  });
  
  console.log('=== 등록된 게시판 ===');
  boards.forEach(board => {
    console.log(`\n게시판: ${board.name}`);
    console.log(`URL: ${board.url}`);
    console.log(`활성화: ${board.isActive}`);
    if (board.selector) {
      console.log('선택자:');
      console.log(`  - postContainer: ${board.selector.postContainer}`);
      console.log(`  - titleSelector: ${board.selector.titleSelector}`);
      console.log(`  - dateSelector: ${board.selector.dateSelector}`);
      console.log(`  - linkSelector: ${board.selector.linkSelector}`);
    } else {
      console.log('선택자: 없음');
    }
  });
  
  await prisma.$disconnect();
}

checkSelectors();
