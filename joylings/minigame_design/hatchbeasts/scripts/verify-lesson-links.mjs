import assert from 'node:assert/strict';

export function verifyLessonLinks(html) {
  const weeks = [
    ['sixth-course', '第 6 週課程', 'https://scozirge.github.io/a-thought/wood-exit/'],
    ['seventh-course', '第 7 週課程', 'https://scozirge.github.io/together-online/'],
    ['eighth-course', '第 8 週課程', 'https://scozirge.github.io/little-engineer/'],
    ['ninth-course', '第 9 週課程', 'https://scozirge.github.io/a-thought/garden-guard/'],
    ['tenth-course', '第 10 週課程', 'https://scozirge.github.io/a-thought/garden-guard/'],
    ['eleventh-course', '第 11 週課程', 'https://scozirge.github.io/mist-manor/'],
    ['twelfth-course', '第 12 週課程', 'https://scozirge.github.io/friend-lens/'],
    ['thirteenth-course', '第 13 週課程', 'https://scozirge.github.io/island-rally/'],
    ['fourteenth-course', '第 14 週課程', 'https://scozirge.github.io/aurora-slide/'],
    ['fifteenth-course', '第 15 週課程', 'https://scozirge.github.io/animal-village/?v=recall-2'],
  ];
  let previous = -1;
  for (const [id, heading, url] of weeks) {
    const section = html.match(new RegExp(`<section[^>]* id="${id}"[^>]*>[\\s\\S]*?</section>`));
    assert.ok(section && section.index > previous && section[0].includes(heading) &&
      section[0].includes(`href="${url}"`), `課程位置或遊戲入口有誤：${heading}`);
    previous = section.index;
  }
  const shortcut = html.match(/class="catalog-actions"[^>]*>\s*<a\b[^>]*href="([^"]+)"/);
  assert.equal(shortcut?.[1], weeks.at(-1)[2], '目錄第一個遊戲按鈕應連到本週課程');
  assert.ok(!html.includes('tip=true'), '公開課程目錄含有老師提示說明或連結');
}
