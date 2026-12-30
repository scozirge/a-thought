'use strict';

const assert = require('node:assert/strict');
const { once } = require('node:events');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const { serve, build } = require('../tools.cjs');
const levels = require('../levels.js');

const errors = [];
const pick = id => `[data-vg-pick="${id}"]`;
const recall = id => `button[data-vg-recall="${id}"]`;
const place = pos => `[data-vg-place="${pos}"]`;
const level = n => `#popup [data-level="${n}"]`;
const action = name => `#popup [data-do="${name}"]`;
const guest = (p, pos) => p.getAttribute(place(pos), 'data-guest');

async function visit(context, url) {
  const p = await context.newPage();
  p.setDefaultTimeout(6000);
  p.on('pageerror', err => errors.push(err.message));
  p.on('response', res => {
    if (res.status() >= 400) errors.push(res.status() + ' ' + res.url());
  });
  const response = await p.goto(url, { timeout: 30000 });
  assert.ok(response.ok(), url);
  await p.waitForSelector('#play [data-vg-pick]');
  return p;
}

async function board(p, n, teacher = false) {
  assert.equal((await p.innerText('#levels')).replace(/\s/g, ''), `第${n}關`);
  assert.equal(await p.isVisible('#teacher'), teacher);
  const { n: size, land, wish } = levels[n - 1];
  assert.equal(await p.locator('#play [data-vg-place]').count(), size ** 2 - Object.keys(land).length);
  assert.equal(await p.locator('#play [data-vg-pick]').count(), Object.keys(wish).length);
}

async function menu(p, available, free) {
  await p.click('#levels');
  const buttons = p.locator('#popup [data-level]');
  const playable = await buttons.evaluateAll(items => items.filter(b => !b.disabled).map(b => +b.dataset.level));
  assert.equal(await buttons.count(), 10);
  assert.deepEqual(playable, Array.from({ length: available }, (_, i) => i + 1));
  assert.equal(await p.isVisible(action('extra')), free);
}

async function solve(p, n, method = 'click') {
  const { wish, eg } = levels[n - 1];
  for (const [i, id] of Object.keys(wish).entries()) {
    await p[method](pick(id));
    await p[method](place(eg[i]));
    assert.equal(await guest(p, eg[i]), id);
  }
  await p.waitForSelector(action(n === 10 ? 'extra' : 'next'));
  assert.ok(await p.isVisible(action('again')));
}

async function practice(p) {
  const [id, other] = Object.keys(levels[0].wish);
  const [pos, next] = levels[0].eg;
  assert.ok(await p.isDisabled('#undo'));
  assert.equal(await p.locator('[data-vg-recall]:visible').count(), 0);
  await p.locator(pick(id)).dragTo(p.locator(place(pos)));
  assert.equal(await guest(p, pos), id);
  await p.click('#undo');
  assert.ok(!await guest(p, pos));
  await p.click(pick(id));
  await p.click(place(pos));
  assert.equal(await guest(p, pos), id);
  await p.click(pick(other));
  await p.click(place(next));
  // 撤回先放的動物，後放的鄰居留在原位。
  await p.click(recall(id));
  assert.ok(!await guest(p, pos));
  assert.equal(await guest(p, next), other);
  assert.ok(!await p.isVisible(recall(id)));
  assert.equal(await p.getAttribute(pick(id), 'aria-pressed'), 'true');
  await p.click('#undo');
  assert.equal(await guest(p, pos), id);
  assert.ok(await p.isVisible(recall(id)));
  await p.click('#reset');
  assert.ok(!await guest(p, pos));
  assert.ok(await p.isDisabled('#undo'));
}

async function creative(p) {
  const { n, land, eg } = levels[9];
  const [id, pos] = Object.entries(land)[0];
  const open = Array.from({length: n * n}, (_, i) => i)
    .find(i => !eg.includes(i) && !Object.values(land).includes(i));
  await p.click(action('extra'));
  await p.waitForSelector(place(pos));
  assert.equal(await p.locator('#play [data-vg-place]').count(), n ** 2);
  assert.equal(await guest(p, pos), id);
  await p.click(place(pos));
  await p.click(place(open));
  assert.equal(await guest(p, open), id);
  assert.ok(!await guest(p, pos));
  await p.click('#undo');
  assert.equal(await guest(p, pos), id);
  assert.ok(!await guest(p, open));
}

async function teacher(context, url) {
  const p = await visit(context, url);
  await board(p, 1, true);
  await menu(p, 10, true);
  await p.click(level(10));
  await board(p, 10, true);
  await p.click(pick('rabbit'));
  await p.click(place(levels[9].eg[0]));
  for (const [width, height] of [[320,568],[390,844],[681,530],[800,600],[1366,768],[1600,1200]]) {
    await p.setViewportSize({ width, height });
    const layout = await p.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      bottom: document.querySelector('#play').getBoundingClientRect().bottom,
      small: [...document.querySelectorAll('#play button')].filter(b =>
        b.offsetWidth && b.getBoundingClientRect().height < 47.9).map(b => b.getAttribute('aria-label'))
    }));
    assert.ok(layout.width <= width, `${width} 寬時出現橫向捲軸`);
    if (width >= 800) assert.ok(layout.bottom <= height + 1, `${width} × ${height} 看不完棋盤`);
    assert.deepEqual(layout.small, [], `${width} 寬時按鈕不足 48px`);
    const face = await p.locator(pick('rabbit') + ' .vg-friend').boundingBox();
    const button = await p.locator(recall('rabbit')).boundingBox();
    assert.ok(button.width >= 48 && button.x >= face.x + face.width,
      `${width} 寬時撤回按鈕太窄或蓋住動物`);
    const panel = await p.locator('.vg-right').boundingBox();
    const last = await p.locator(pick('koala')).boundingBox();
    assert.ok(last.y + last.height <= panel.y + panel.height, `${width} 寬時無尾熊超出清單`);
  }
  await p.click(recall('rabbit'));
  await solve(p, 10);
  await p.close();
  console.log('通過老師版直接選關、解答及六種視窗尺寸');
}

async function student(context, url) {
  // 與老師共用隔離的瀏覽器，老師剛通過第十關也不能解鎖學生關卡。
  const p = await visit(context, url);
  for (let n = 1; n <= 10; n++) {
    await board(p, n);
    await menu(p, n, false);
    await p.click('#dismiss');
    if (n === 1) await practice(p);
    if (n === 4) {
      await p.reload();
      await board(p, n);
      await menu(p, n, false);
      await p.click(level(1));
      await board(p, 1);
      await menu(p, n, false);
      await p.click(level(n));
    }
    await solve(p, n);
    if (n === 1) {
      await p.click('#dismiss');
      await p.click(recall('rabbit'));
      assert.ok(!await guest(p, levels[0].eg[0]));
      assert.equal(await guest(p, levels[0].eg[1]), 'bear');
      await p.click('#goal [data-do="next"]');
    } else if (n < 10) await p.click(action('next'));
  }
  await creative(p);
  await menu(p, 10, true);
  await p.click(level(1));
  await p.reload();
  await board(p, 1);
  await menu(p, 10, true);
  await creative(p);
  const koalaPos = levels[9].eg[Object.keys(levels[9].wish).indexOf('koala')];
  await p.click(recall('koala'));
  await p.reload();
  assert.ok(!await guest(p, koalaPos));
  assert.ok(!await p.isVisible(recall('koala')));
  assert.equal(await guest(p, levels[9].eg[0]), 'rabbit');
  // 收回的動物沒有舊位置可供交換，拖到景物上不能讓景物消失。
  const tree = levels[9].land.tree;
  await p.locator(pick('koala')).dragTo(p.locator(place(tree)));
  assert.equal(await guest(p, tree), 'tree');
  assert.ok(!await p.isVisible(recall('koala')));
  await p.click(place(koalaPos));
  assert.equal(await guest(p, koalaPos), 'koala');
  await p.close();
  console.log('通過學生十關、逐關解鎖、讀檔、回玩、拖曳、撤回、退一步、重來和自由蓋');
}

async function migration(browser,url) {
  const context=await browser.newContext({reducedMotion:'reduce'});
  const p=await visit(context,url);
  async function loadOld(current,passed,layouts){
    const old={current,done:levels.map((_,i)=>i<passed),layouts};
    await p.evaluate(state=>{
      localStorage.removeItem('animal-village-v3');
      localStorage.removeItem('animal-village-v2');
      localStorage.setItem('animal-village-v1',JSON.stringify(state));
    },old);
    await p.reload();
    const [original,updated]=await p.evaluate(()=>['v1','v3'].map(version=>
      JSON.parse(localStorage.getItem('animal-village-'+version))));
    assert.deepEqual(original,old);
    assert.equal(updated.done.filter(Boolean).length,passed<=6 ? passed : passed-1);
    return updated;
  }
  // 換題不沿用舊擺法，舊版未過第八關的學生不可跳過新第七關。
  const first=await loadOld(7,7,{4:{rabbit:5},5:{rabbit:7},6:{rabbit:9},7:{rabbit:6}});
  await board(p,7);
  assert.deepEqual(first.layouts,{4:{rabbit:5}});
  await menu(p,7,false);
  for(const old of [8,9,10]){
    const puzzle=levels[old-2], pos=puzzle.eg[0];
    await loadOld(old,old-1,{[old]:{rabbit:pos}});
    await board(p,old-1);
    assert.equal(await guest(p,pos),'rabbit');
    await p.click('#reset');
    await p.reload();
    assert.ok(!await guest(p,pos));
  }
  const free={...levels[8].land,...Object.fromEntries(Object.keys(levels[8].wish).map((k,i)=>[k,levels[8].eg[i]]))};
  const all=await loadOld('free',10,{free});
  await board(p,10);
  assert.equal(all.done[9],false);
  await menu(p,10,false);
  await p.click('#dismiss');
  await solve(p,10);
  await p.click(action('extra'));
  assert.equal(await guest(p,free.rabbit),'rabbit');
  assert.equal(await p.locator('[data-guest="koala"]').count(),1);

  // 七戶版的第十關和八戶版不同，不能沿用舊答案，其他九關仍可回玩。
  const preview={current:10,done:Array(10).fill(true),layouts:{9:{bear:1},10:{frog:18},free}};
  await p.evaluate(state=>{
    localStorage.removeItem('animal-village-v3');
    localStorage.setItem('animal-village-v2',JSON.stringify(state));
  },preview);
  await p.reload();
  await board(p,10);
  assert.ok(!await guest(p,18));
  const upgraded=await p.evaluate(()=>JSON.parse(localStorage.getItem('animal-village-v3')));
  assert.deepEqual(upgraded.done,[...Array(9).fill(true),false]);
  assert.deepEqual(upgraded.layouts[9],preview.layouts[9]);
  assert.ok(!Object.values(free).includes(upgraded.layouts.free.koala));
  assert.deepEqual(upgraded.layouts.free,{...free,koala:upgraded.layouts.free.koala});
  await menu(p,10,false);
  await p.click('#dismiss');
  await solve(p,10);
  await p.click(action('extra'));
  assert.equal(await guest(p,upgraded.layouts.free.koala),'koala');
  await context.close();
  console.log('通過舊存檔關卡對應、自由蓋保留和新第十關解鎖測試');
}

async function offline(browser) {
  const html = build();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, reducedMotion: 'reduce',
    hasTouch: true, isMobile: true, offline: true
  });
  const web = await visit(context, pathToFileURL(html.web).href);
  const assets = await web.locator('script[src],link[rel="stylesheet"]').evaluateAll(
    nodes => nodes.map(el => el.src || el.href));
  for (const file of ['village.js', 'village.css', 'app.js']) {
    const asset = assets.map(url => new URL(url)).find(url => url.pathname.endsWith('/' + file));
    assert.ok(asset?.searchParams.get('v'), file + ' 需要版本參數，避免沿用舊快取');
  }
  await web.close();
  const normal = await visit(context, pathToFileURL(html.student).href);
  await board(normal, 1);
  await normal.tap(place(levels[0].eg[0]));
  await normal.tap(recall('rabbit'));
  assert.ok(!await guest(normal, levels[0].eg[0]));
  await solve(normal, 1, 'tap');
  await normal.tap(action('next'));
  await board(normal, 2);
  const guide = await visit(context, pathToFileURL(html.teacher).href);
  await guide.tap('#levels');
  await guide.tap(level(10));
  await board(guide, 10, true);
  await context.close();
  console.log('通過兩個單檔離線版和手機觸控');
}

async function main() {
  assert.equal(levels.length, 10);
  const browser = await chromium.launch(process.env.CHROME_PATH ?
    { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
  let server;
  try {
    let url = process.env.VILLAGE_URL;
    if (!url) {
      server = serve(0);
      await once(server, 'listening');
      url = `http://127.0.0.1:${server.address().port}/`;
    }
    const guide = new URL(url);
    guide.searchParams.set('tip', 'true');
    const context = await browser.newContext({ viewport: { width: 800, height: 600 }, reducedMotion: 'reduce' });
    await teacher(context, guide.href);
    await student(context, url);
    await migration(browser,url);
    if (server) await offline(browser);
    assert.deepEqual(errors, []);
    console.log('測試完成', url);
  } finally {
    await browser.close();
    server?.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
