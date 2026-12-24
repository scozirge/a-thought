'use strict';
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { once } = require('node:events');
const { build, server } = require('../tools.cjs');
const G = require('../game.js');
const dist = path.join(__dirname,'..','dist');
const errors = [];
const state = p => p.evaluate(key => JSON.parse(localStorage.getItem(key)), G.key);
const action = a => '[data-action="' + a + '"]';
const animal = a => '[data-animal="' + a + '"]';
const mark = d => '.mark[data-dir="' + d + '"]';
const key = { R:'ArrowRight', U:'ArrowUp', L:'ArrowLeft', D:'ArrowDown' };
const wait = p => p.waitForSelector('#board:not(.busy)');
const shot = (p, name) => p.screenshot({ path: path.join(dist,'qa',name + '.png'), fullPage:true });

async function open(browser, url, width, height, touch = false, animate = false) {
  const p = await browser.newPage({
    viewport: { width, height }, hasTouch: touch, isMobile: touch,
    reducedMotion: animate ? 'no-preference' : 'reduce'
  });
  p.on('pageerror', e => errors.push(e.message));
  p.on('requestfailed', r => errors.push(r.url()));
  p.setDefaultTimeout(4000);
  await p.goto(url);
  await p.waitForSelector('.actor');
  return p;
}
async function chooseLevel(p, i) {
  await p.click('#levels');
  await p.click('[data-level="' + i + '"]');
}
async function advanceTo(p, target) {
  for (let i = (await state(p)).level; i < target; i++) {
    const l = G.levels[i];
    for (const [a,d] of l.answer.match(/../g)) {
      await p.keyboard.press(String('FPB'.indexOf(l.roles[a])+1));
      await p.keyboard.press(key[d]);
      await wait(p);
    }
    await p.click(action('next'));
    assert.equal((await state(p)).level, i + 1);
  }
}

async function progression(p, url) {
  await p.click('#levels');
  assert.equal(await p.locator('[data-level]:enabled').count(), 1);
  assert.equal(await p.locator('[data-level]:disabled use[href="#i-lock"]').count(), 9);
  await shot(p, 'levels-locked');
  // 即使畫面上的 disabled 被移除，切關仍須檢查進度。
  await p.locator('[data-level="9"]').evaluate(b => { b.disabled = false; b.click(); });
  assert.equal(await p.innerText('#stage'), '第 1 關');
  await p.click('#dismiss');
  await p.click(mark('R'));
  await p.click(mark('U'));
  await p.click(action('next'));
  await p.click(mark('U'));
  const student = await state(p);
  assert.equal(student.level, 1);
  assert.equal(student.route, '0U');

  await p.goto(url + '?tip=true');
  await p.click('#levels');
  assert.equal(await p.locator('[data-level]:enabled').count(), 10);
  await p.click('[data-level="9"]');
  await p.click(mark('U'));
  await p.click('#bid');
  await p.click(action('commit'));
  assert.equal(await p.innerText('#used'),'0');
  assert.equal(await p.innerText('#limit'),'10');
  await p.reload();
  assert.equal(await p.innerText('#stage'), '第 10 關');
  assert.deepEqual(await state(p), student);

  await p.goto(url + '?tip=false');
  assert.equal(await p.innerText('#stage'), '第 2 關');
  assert.equal(await p.innerText('#used'), '1');
  await chooseLevel(p, 0);
  await p.reload();
  await p.click('#levels');
  assert.equal(await p.locator('[data-level]:enabled').count(), 2);
  assert.ok(await p.isDisabled('[data-level="9"]'));
  await p.click('[data-level="1"]');
  assert.equal(await p.innerText('#stage'), '第 2 關');
}
async function checkArt(p) {
  const missing = await p.evaluate(async () => {
    const bg = getComputedStyle(document.body).backgroundImage;
    const scene = new Image();
    scene.src = bg.slice(5,-2);
    await scene.decode();
    return Array.from(document.querySelectorAll('use'), el => el.getAttribute('href'))
      .filter(id => !document.querySelector(id));
  });
  assert.deepEqual(missing, []);
}
async function swipe(p, actor, dir, touch = false, cancel = false) {
  const b = await p.locator(animal(actor)).boundingBox();
  const x = b.x + b.width/2, y = b.y + b.height/2;
  const [dx,dy] = G.dirs[dir];
  if (touch) {
    const cdp = await p.context().newCDPSession(p);
    const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    await send('touchStart',[{ x,y }]);
    await send('touchMove',[{ x:x+dx*26, y:y+dy*26 }]);
    await send(cancel ? 'touchCancel' : 'touchEnd',[]);
    await cdp.detach();
  } else {
    await p.mouse.move(x,y);
    await p.mouse.down();
    await p.mouse.move(x+dx*36,y+dy*36,{steps:4});
    if (cancel) await p.keyboard.press('Escape');
    await p.mouse.up();
  }
  await wait(p);
}
async function normal(p) {
  await shot(p, 'first');
  await p.click('#menu');
  await checkArt(p);
  await p.click(action('help'));
  const guide = await p.innerText('#content');
  assert.match(guide, /小屋/);
  assert.match(guide, /北極熊走 1 格/);
  assert.doesNotMatch(guide, /兔/);
  await p.click(action('close'));
  assert.equal(await p.locator('#answer').isVisible(), false);
  await p.click('#menu');
  await p.click('#sound');
  await p.click('#dismiss');
  await swipe(p,0,'R',false,true);
  assert.equal(await p.innerText('#used'), '0');
  await swipe(p,0,'R');
  assert.equal(await p.innerText('#used'), '1');
  await p.keyboard.press('ArrowRight');
  assert.equal(await p.innerText('#used'), '1');
  await p.reload();
  assert.equal((await state(p)).route, '0R');
  assert.equal(await p.innerText('#limit'), '4');
  await p.click('#menu');
  assert.equal(await p.getAttribute('#sound','aria-pressed'), 'true');
  await p.click('#dismiss');
  await p.click('#undo');
  await p.click('.track[data-dir=R]');
  await wait(p);
  await p.click(mark('U'));
  await p.waitForSelector('dialog.win');
  assert.equal((await state(p)).score,1);
  await p.click(action('again'));
  await p.click('#menu');
  await p.click(action('bid'));
  await p.click(action('plus'));
  assert.equal(await p.innerText('#bid-value'),'3 步');
  await p.click(action('commit'));
  await p.click(mark('R'));
  await wait(p);
  await p.keyboard.press('ArrowUp');
  await p.waitForSelector('dialog.win');
  assert.equal((await state(p)).score,3);
  await p.click(action('again'));
  await p.click('#bid');
  await p.click(action('commit'));
  await p.click(mark('L'));
  await wait(p);
  assert.ok(await p.isDisabled('#undo'));
  await p.click('#reset');
  await p.click(action('close'));
  await p.keyboard.press('ArrowRight');
  await p.waitForSelector('dialog.loss');
  assert.equal((await state(p)).score,2);
  await p.reload();
  await p.click('#menu');
  assert.equal(await p.innerText('#score'),'2');
  await p.click('#dismiss');
  await p.click('#reset');
  await p.click('#bid');
  await p.click(action('commit'));
  await p.keyboard.press('ArrowRight');
  await wait(p);
  await p.reload();
  assert.equal(await p.innerText('#limit'),'2');
  assert.equal(await p.innerText('#used'),'1');
  await chooseLevel(p,1);
  await p.click(action('leave'));
  assert.equal((await state(p)).score,1);
  await advanceTo(p,3);
  for (const d of 'ULD') { await p.keyboard.press(key[d]); await wait(p); }
  assert.equal(await p.locator('dialog').isVisible(),false);
  assert.equal(await p.innerText('#used'),'3');
  await p.click(animal(1));
  await p.click(mark('L'));
  await wait(p);
  await p.click(animal(0));
  await p.click(mark('U'));
  await p.waitForSelector('dialog.win');
  assert.equal((await state(p)).score,4);
}
async function companions(p) {
  await p.click(action('next'));
  await advanceTo(p,6);
  assert.match(await p.innerText('#feedback'), /北極熊走 1 格/);
  assert.equal(await p.getAttribute(animal(1),'aria-pressed'),'true');
  assert.equal(await p.locator('.track').count(),0);
  assert.equal(await p.locator('.mark').count(),2);
  await p.click(mark('D'));
  await wait(p);
  assert.equal((await state(p)).route,'1D');
  assert.equal(await p.getAttribute(animal(1),'aria-pressed'),'true');
  await p.click('#undo');
  assert.equal((await state(p)).selected,1);
  await p.click(mark('D'));
  await wait(p);
  await p.click(mark('D'));
  await wait(p);
  assert.equal((await state(p)).route,'1D1D');
  await p.click(animal(0));
  assert.equal(await p.locator('.mark.arrive').count(),1);
  await p.click(mark('R'));
  await p.waitForSelector('dialog.win');
  await p.click(action('next'));
  assert.equal(await p.innerText('#stage'),'第 8 關');
  assert.equal(await p.getAttribute(animal(1),'aria-pressed'),'true');
  assert.equal(await p.locator('.mark').count(),3);
  await swipe(p,1,'L',false,true);
  assert.equal((await state(p)).route,'');
  await swipe(p,1,'L');
  assert.equal((await state(p)).route,'1L');
  await p.reload();
  assert.equal((await state(p)).route,'1L');
  assert.equal(await p.getAttribute(animal(1),'aria-pressed'),'true');
  await p.click('#reset');
  assert.equal((await state(p)).route,'');
  await advanceTo(p,9);
  await p.keyboard.press('3');
  assert.equal((await state(p)).selected,2);
  assert.match(await p.getAttribute(mark('D'),'aria-label'),/北極熊往下走到第6排第5格/);
  await p.keyboard.press('4');
  assert.equal((await state(p)).selected,2);
  await p.click(mark('D'));
  await wait(p);
  await p.reload();
  assert.equal((await state(p)).route,'2D');
  await p.click('#undo');
  assert.equal((await state(p)).route,'');
  await layout(p);
}
async function allTen(p, boardOnly = false) {
  for (const [i,l] of G.levels.entries()) {
    assert.equal(await p.innerText('#stage'), '第 ' + (i+1) + ' 關');
    assert.equal(await p.innerText('#limit'), String(l.limit));
    assert.equal(await p.locator('#goal use').getAttribute('href'), '#i-house');
    const icons = { F:'santa', P:'penguin', B:'bear' };
    assert.equal(await p.locator('.actor').count(),l.roles.length);
    for (const [a,role] of l.roles.entries()) {
      assert.equal(await p.locator(animal(a) + ' use').getAttribute('href'), '#i-' + icons[role]);
    }
    assert.equal(await p.locator('#terrain .wood').count(), l.cells.split('#').length-1);
    await layout(p);
    await p.click('#levels');
    assert.equal(await p.locator('[data-level]:enabled').count(), i + 1);
    assert.equal(await p.locator('.list .done').count(), i);
    if (i === 3) await shot(p, 'levels-progress-' + p.viewportSize().width);
    await p.click('#dismiss');
    if (i === 0) await shot(p, 'play-' + p.viewportSize().width);
    if (i === 6) await shot(p,'practice-' + p.viewportSize().width);
    if (i === 9) await shot(p,'last-' + p.viewportSize().width);
    await p.click('#bid');
    assert.equal(await p.innerText('#bid-value'),l.minimum + ' 步');
    await p.click(action('commit'));
    for (const [j,[a,d]] of l.answer.match(/../g).entries()) {
      const how = boardOnly ? 2 : j % 3;
      if (how === 0) await swipe(p,a,d);
      else if (how === 1) {
        await p.keyboard.press(String('FPB'.indexOf(l.roles[a])+1));
        await p.keyboard.press(key[d]);
      } else {
        await p.click(animal(a));
        await p.click(mark(d));
      }
      await wait(p);
      assert.equal(await p.innerText('#used'),String(j + 1));
    }
    await p.waitForSelector('dialog.win');
    assert.equal(await p.innerText('#dialog-title'),'成功送達禮物!');
    assert.equal(await p.locator('.result-art use[href="#i-gift"]').count(),1);
    assert.equal((await state(p)).score, (i+1)*3);
    assert.equal((await state(p)).best[i], l.minimum);
    if (i !== 9) await p.click(action('next'));
  }
  assert.equal(await p.innerText('dialog.win .finished'),'十關都過了！');
  await p.click(action('levels'));
  assert.equal(await p.locator('.list .done').count(),10);
  await p.click('[data-level="0"]');
  await chooseLevel(p,9);
  await p.reload();
  assert.equal(await p.innerText('#stage'),'第 10 關');
  await p.click('#menu');
  assert.equal(await p.innerText('#score'),'30');
  assert.equal((await state(p)).best.length,10);
}
async function layout(p) {
  const problems = await p.evaluate(() => {
    const els = [...document.querySelectorAll('header button, #board')];
    const bad = [];
    if (document.documentElement.scrollWidth > innerWidth) bad.push('overflow');
    if (document.querySelector('#answer').hidden && document.documentElement.scrollHeight > innerHeight + 1) bad.push('scroll');
    if (document.getAnimations().length) bad.push('idle animation');
    if (document.querySelectorAll('header button').length !== 5) bad.push('toolbar controls');
    const pieces = [...document.querySelectorAll('.actor, .mark')];
    for (const piece of pieces) {
      const r = piece.getBoundingClientRect();
      if (document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button') !== piece) bad.push('blocked cell');
    }
    for (const [i,a] of els.entries()) {
      const r = a.getBoundingClientRect();
      if (a.scrollWidth > a.clientWidth + 2 || r.x < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) bad.push(a.outerHTML.slice(0,60));
      for (const b of els.slice(0,i)) {
        const q = b.getBoundingClientRect();
        if (Math.min(r.right,q.right) - Math.max(r.x,q.x) > 1 &&
            Math.min(r.bottom,q.bottom) - Math.max(r.y,q.y) > 1) bad.push([a.textContent,b.textContent]);
      }
    }
    return bad;
  });
  assert.deepEqual(problems, [], JSON.stringify(p.viewportSize()) + ' ' + JSON.stringify(problems));
}
async function mobile(p) {
  await swipe(p,0,'R',true,true);
  assert.equal(await p.innerText('#used'),'0');
  await swipe(p,0,'R',true);
  assert.equal(await p.innerText('#used'),'1');
  await p.tap(mark('U'));
  await p.waitForSelector('dialog.win');
  await p.tap(action('next'));
  await p.tap('#levels');
  assert.equal(await p.locator('[data-level]:disabled').count(), 8);
  await shot(p,'levels-phone');
  await p.tap('#dismiss');
  await advanceTo(p,9);
  await shot(p, 'phone');
  await p.tap(animal(1));
  assert.equal((await state(p)).selected,1);
  await p.tap(mark('U'));
  await wait(p);
  assert.equal((await state(p)).route,'1U');
  await p.tap('#undo');
  assert.equal((await state(p)).route,'');
  await swipe(p,1,'U',true);
  assert.equal((await state(p)).route,'1U');
  await p.tap('#reset');
  assert.equal((await state(p)).route,'');
  await swipe(p,2,'D',true);
  await swipe(p,1,'U',true);
  assert.equal((await state(p)).route,'2D1U');
  await p.tap('#reset');
  assert.equal((await state(p)).route,'');
  // 最後一關的步數與上限都是兩位數，窄螢幕也要看得到整個工具列。
  for (const [a,d] of ('0L'+G.levels[9].answer.slice(0,-2)).match(/../g)) {
    await p.tap(animal(a));
    await p.tap(mark(d));
    await wait(p);
  }
  assert.equal(await p.innerText('#used'),'10');
  assert.equal(await p.innerText('#limit'),'11');
  for (const [w,h] of [[320,640],[360,800],[368,740],[375,760],[390,844],[412,880],[568,320],[844,390],[768,1024],[800,600],[800,480],[820,610],[945,650],[1024,768],[1280,720],[1366,768],[1366,624],[1536,864],[1600,1200]]) {
    await p.setViewportSize({width:w, height:h});
    await p.waitForTimeout(80);
    await layout(p);
  }
}

(async () => {
  build();
  fs.mkdirSync(path.join(dist,'qa'), { recursive:true });
  const local = server(0);
  await once(local,'listening');
  const url = 'http://127.0.0.1:' + local.address().port + '/';
  let browser;
  try {
    const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
    browser = await chromium.launch({ headless:true,
      executablePath: process.env.CHROME_PATH || (fs.existsSync(chrome) ? chrome : undefined) });
    const student = await open(browser, url, 800,600);
    await progression(student, url);
    await student.close();
    const p = await open(browser, url, 1366,768,false,true);
    const cpu = await p.context().newCDPSession(p);
    await cpu.send('Emulation.setCPUThrottlingRate', {rate:4});
    await normal(p);
    await companions(p);
    await p.close();
    await allTen(await open(browser, url, 1600,1200));
    await allTen(await open(browser, url, 800,600), true);
    await mobile(await open(browser, url, 390,844,true));
    const t = await open(browser, url + '?tip=true',945,670);
    await chooseLevel(t,8);
    assert.equal(await t.locator('#answer li').count(),4);
    assert.equal(await t.locator('#answer use[href="#i-penguin"]').count(),1);
    await t.keyboard.press('3');
    await t.keyboard.press('ArrowRight');
    assert.equal(await t.locator('#answer .past').count(),1);
    assert.equal(await t.locator('#answer li:first-child use').getAttribute('href'),'#i-bear');
    assert.equal(await t.locator('#answer p').count(),0);
    await chooseLevel(t,9);
    assert.equal(await t.locator('#answer li').count(),10);
    assert.equal(await t.locator('#answer use[href="#i-bear"]').count(),2);
    assert.equal(await t.locator('#answer use[href="#i-penguin"]').count(),2);
    await layout(t);
    for (const [i,[a,d]] of G.levels[9].answer.match(/../g).entries()) {
      await t.keyboard.press(String(Number(a)+1));
      await t.keyboard.press(key[d]);
      await wait(t);
      assert.equal(await t.locator('#answer .past').count(),i+1);
      assert.equal(await t.locator('#answer li:first-child use').getAttribute('href'),'#i-penguin');
      assert.equal(await t.locator('#answer p').count(),0);
    }
    await t.waitForSelector('dialog.win');
    const offline = await open(browser,pathToFileURL(path.join(dist,'極光滑行.html')).href,1024,768);
    assert.equal(await offline.evaluate(() => performance.getEntriesByType('resource').filter(r=>!r.name.startsWith('data:')).length),0);
    await offline.context().setOffline(true);
    await offline.reload();
    await checkArt(offline);
    await offline.click('#levels');
    assert.equal(await offline.locator('[data-level]:disabled').count(), 9);
    await offline.click('#dismiss');
    await offline.click(mark('R'));
    await offline.click(mark('U'));
    await offline.waitForSelector('dialog.win');
    assert.deepEqual(errors,[]);
    console.log('通過逐關解鎖、回玩、十關、報步與計分、讀檔、觸控、鍵盤、窄螢幕、老師版獨立進度與單檔離線遊玩。');
  } finally {
    await browser?.close();
    local.close();
  }
})().catch(err => { console.error(err, errors); process.exitCode = 1; });
