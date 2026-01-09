async function testFetch() {
  try {
    console.log('=== localhost:3000으로 크롤링 테스트 ===\n');

    const response = await fetch('http://localhost:3000/realtime-test-board.html');
    const html = await response.text();

    console.log('응답 상태:', response.status);
    console.log('Content-Type:', response.headers.get('content-type'));
    console.log('\nHTML 길이:', html.length, 'bytes\n');

    // HTML에서 .notice 개수 세기
    const noticeMatches = html.match(/<div class="notice"/g);
    console.log('.notice div 개수:', noticeMatches ? noticeMatches.length : 0);

    // cheerio로 파싱
    const cheerio = require('cheerio');
    const $ = cheerio.load(html);

    const selector = '#board > .notice';
    const found = $(selector);
    console.log(`${selector} 선택자로 찾은 개수:`, found.length);

    console.log('\n=== 찾은 항목들 ===');
    found.each((idx, el) => {
      const $el = $(el);
      const title = $el.find('.notice-title a').text().trim();
      console.log(`[${idx + 1}] ${title}`);
    });
  } catch (error) {
    console.error('에러:', error.message);
  }
}

testFetch();
