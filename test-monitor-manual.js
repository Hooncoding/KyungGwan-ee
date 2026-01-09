const { PrismaClient } = require('@prisma/client');
const cheerio = require('cheerio');
const prisma = new PrismaClient();

async function testMonitoring() {
  try {
    console.log('=== 수동 크롤링 테스트 ===\n');

    const testBoard = await prisma.realtimeBoardUrl.findFirst({
      where: { name: '테스트 게시판' },
      include: { selector: true }
    });

    if (!testBoard || !testBoard.selector) {
      console.log('테스트 게시판 또는 선택자가 없습니다.');
      return;
    }

    console.log('게시판:', testBoard.name);
    console.log('URL:', testBoard.url);
    console.log('선택자:', testBoard.selector.postContainer);
    console.log('');

    // 크롤링
    const response = await fetch(testBoard.url);
    const html = await response.text();
    const $ = cheerio.load(html);

    console.log('HTML 길이:', html.length, 'bytes\n');

    const posts = [];
    $(testBoard.selector.postContainer).each((_, element) => {
      const $el = $(element);
      const titleEl = testBoard.selector.titleSelector
        ? $el.find(testBoard.selector.titleSelector)
        : $el;
      const title = titleEl.text().trim();

      if (!title) {
        console.log('⚠️ 제목 없는 항목 발견');
        return;
      }

      const url = testBoard.selector.linkSelector
        ? $el.find(testBoard.selector.linkSelector).attr('href')
        : titleEl.attr('href');

      const date = testBoard.selector.dateSelector
        ? $el.find(testBoard.selector.dateSelector).text().trim()
        : undefined;

      posts.push({ title, url, date });
    });

    console.log(`총 ${posts.length}개의 공고 발견:\n`);
    posts.forEach((post, idx) => {
      console.log(`[${idx + 1}] ${post.title}`);
    });

    // DB에서 기존 스냅샷 확인
    console.log('\n=== DB 상태 확인 ===\n');
    const snapshots = await prisma.realtimePostSnapshot.findMany({
      where: { boardId: testBoard.id }
    });

    console.log(`DB에 ${snapshots.length}개의 스냅샷 존재:\n`);
    snapshots.forEach((s, idx) => {
      console.log(`[${idx + 1}] ${s.title} (isNew: ${s.isNew})`);
    });

    // 새 공고 확인
    console.log('\n=== 새 공고 확인 ===\n');
    let newCount = 0;
    for (const post of posts) {
      const existing = await prisma.realtimePostSnapshot.findFirst({
        where: {
          boardId: testBoard.id,
          title: post.title
        }
      });

      if (!existing) {
        console.log(`✨ 새 공고: ${post.title}`);
        newCount++;
      }
    }

    console.log(`\n총 ${newCount}개의 새 공고`);

  } catch (error) {
    console.error('에러:', error);
  } finally {
    await prisma.$disconnect();
  }
}

testMonitoring();
