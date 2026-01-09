// HTML 구조 확인
const cheerio = require('cheerio');

async function testHTML() {
  const url = 'https://www.iris.go.kr/contents/retrieveBsnsAncmBtinSituListView.do';

  const response = await fetch(url);
  const html = await response.text();
  const $ = cheerio.load(html);

  console.log('=== 첫 번째 게시물 HTML 구조 ===\n');

  const firstLi = $('ul.dbody > li').first();
  console.log(firstLi.html());
}

testHTML().catch(console.error);
