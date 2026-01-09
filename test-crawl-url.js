// URL 크롤링 테스트
// 터미널에서 실행: node test-crawl-url.js

const cheerio = require('cheerio');

async function testCrawl() {
  const url = 'https://www.iris.go.kr/contents/retrieveBsnsAncmBtinSituListView.do';

  console.log('크롤링 시작:', url);

  const response = await fetch(url);
  const html = await response.text();
  const $ = cheerio.load(html);

  console.log('\n=== 첫 5개 게시물 분석 ===\n');

  $('ul.dbody > li').slice(0, 5).each((index, element) => {
    const $el = $(element);

    // 제목
    const titleEl = $el.find('.title a');
    const title = titleEl.text().trim();

    // URL
    const href = titleEl.attr('href');
    console.log(`[${index + 1}] ${title}`);
    console.log(`    href 속성: "${href}"`);
    console.log(`    type: ${typeof href}`);

    // 날짜
    const date = $el.find('.ancmDe').text().trim();
    console.log(`    날짜: ${date}\n`);
  });
}

testCrawl().catch(console.error);
