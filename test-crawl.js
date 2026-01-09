const cheerio = require('cheerio');
const fs = require('fs');
const path = require('path');

const htmlPath = path.join(process.cwd(), 'public', 'realtime-test-board.html');
const html = fs.readFileSync(htmlPath, 'utf-8');
const $ = cheerio.load(html);

const selector = {
  postContainer: '#board > .notice',
  titleSelector: '.notice-title a',
  dateSelector: '.notice-date',
  linkSelector: '.notice-title a'
};

console.log('=== 크롤링 테스트 ===\n');
console.log(`선택자: ${selector.postContainer}\n`);

const posts = [];
$(selector.postContainer).each((idx, element) => {
  const $el = $(element);

  const titleEl = selector.titleSelector ? $el.find(selector.titleSelector) : $el;
  const title = titleEl.text().trim();

  const url = selector.linkSelector
    ? $el.find(selector.linkSelector).attr('href')
    : titleEl.attr('href');

  const date = selector.dateSelector
    ? $el.find(selector.dateSelector).text().trim()
    : undefined;

  console.log(`[${idx + 1}] ${title}`);
  console.log(`    URL: ${url || 'N/A'}`);
  console.log(`    날짜: ${date || 'N/A'}`);
  console.log('');

  if (title) {
    posts.push({ title, url, date });
  }
});

console.log(`\n총 ${posts.length}개의 공고 발견`);
