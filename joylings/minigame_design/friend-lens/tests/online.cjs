const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const suspendPage = require('./suspend-page.cjs');
const {checkPie} = require('./questions.cjs');
const base = process.env.LENS_URL || 'http://127.0.0.1:18136/';
const idleSeconds = Number(process.env.LENS_IDLE_SECONDS || 90);
const emptySeconds = Number(process.env.LENS_EMPTY_SECONDS || 0);
const freezeSeconds = Number(process.env.LENS_FREEZE_SECONDS || 0);
const moveTab = process.env.LENS_MOVE_TAB === '1';
const out = path.resolve(__dirname, '../artifacts/browser', moveTab ? 'moved-tab' : freezeSeconds ? 'suspended-host' : emptySeconds ? 'empty-room' : '.');
fs.mkdirSync(out, { recursive: true });

async function run() {
  const browser = await chromium.launch({ channel:'chrome', headless:true, args:[
    '--enable-unsafe-swiftshader', '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'
  ]});
  const players = [], checks = [];
  function passed(label) { checks.push(label); console.log('PASS ' + label); }
  async function device(nick, phone = false) {
    const context = await browser.newContext({ viewport:phone ? { width:390, height:844 } : { width:1280, height:850 }, hasTouch:phone, isMobile:phone });
    await context.addInitScript(() => {
      const connections = new Set(), NativeSocket = window.WebSocket;
      window.WebSocket = class extends NativeSocket {
        constructor(...args) {
          super(...args); connections.add(this);
          this.addEventListener('close', () => connections.delete(this), { once:true });
        }
        send(bytes) { if (!window.pauseTestSends) super.send(bytes); }
      };
      window.interruptTestSockets = () => { for (const socket of connections) socket.close(); };
    });
    const url = new URL(nick === '小島' && process.env.LENS_GUEST_URL ? process.env.LENS_GUEST_URL : base);
    url.searchParams.set('mode', 'online');
    const p = { context, nick, url:url.href, sockets:0, errors:[], log:[] };
    players.push(p);
    p.page = await tab(p);
    await load(p);
    return p;
  }
  async function tab(p) {
    const page = await p.context.newPage();
    page.on('websocket', ws => { if (ws.url().startsWith('wss://')) p.sockets++; });
    page.on('pageerror', err => p.errors.push(err.message));
    page.on('console', msg => { if (/Exception|Error|Shutdown|Disconnect|Fusion.*(Connect|Fail)|Friend Lens handshake/i.test(msg.text())) p.log.push(msg.text().slice(0, 600)); });
    return page;
  }
  async function load(p, url = p.url) {
    await p.page.goto(url, { waitUntil:'domcontentloaded', timeout:90000 });
    await p.page.waitForFunction(() => window.unityInstance && window.lensModel, null, { timeout:180000 });
  }
  const state = p => p.page.evaluate(() => window.lensModel);
  const until = (p, fn, arg = null, timeout = 150000) => p.page.waitForFunction(fn, arg, { timeout, polling:250 });
  const online = p => until(p, () => window.lensModel?.status === 'online');
  async function enter(p, code) {
    if (code) { await p.page.locator('#mode-join').click(); await p.page.locator('#code').fill(code); }
    await p.page.locator('#nick').fill(p.nick);
    await p.page.locator('#enter').click();
    await until(p, () => ['online','error'].includes(window.lensModel.status));
    const live = await state(p); assert.equal(live.status, 'online', live.notice);
  }
  async function vote(p, choice) {
    await p.page.locator('.answer').nth(choice).click();
    await p.page.locator('#lock').click();
    await until(p, n => window.lensModel.view?.myChoice === n, choice);
  }
  const connectedCount = (p, n) => until(p, expected => window.lensModel.view?.people.filter(x => x.online).length === expected, n);
  async function result(p, round) {
    await until(p, r => window.lensModel.view?.round === r && window.lensModel.view.phase === 'result', round);
    return (await state(p)).view;
  }
  try {
    const host = await device('小林'), star = await device(moveTab ? '小葵和她的放大鏡小隊' : '小葵', true), friend = await device('小島');
    await host.page.screenshot({ path:path.join(out, 'entry.png'), fullPage:true });
    await enter(host);
    const code = (await state(host)).code;
    await enter(star, code); await connectedCount(host, 2);
    const seat = (await state(star)).view.self;
    await host.page.locator('#speaker').selectOption(String(seat)); await host.page.locator('#start').click();
    await until(star, () => window.lensModel.view?.phase === 'vote');
    const invitation = new URL(friend.url); invitation.search = ''; invitation.searchParams.set('room', code);
    await load(friend, invitation.href);
    assert.equal(await friend.page.locator('#code').inputValue(), code); assert.ok(await friend.page.locator('#code').isVisible());
    await enter(friend, code); await connectedCount(host, 3);
    assert.equal((await state(friend)).view.canVote, false);
    assert.ok(players.every(p => p.sockets > 0));
    await star.page.screenshot({ path:path.join(out, 'phone-question.png'), fullPage:true });
    for (const width of [360, 390, 945, 1365]) {
      await star.page.setViewportSize({ width, height:844 });
      assert.ok(await star.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'viewport ' + width);
      assert.ok(await star.page.evaluate(() => [...document.querySelectorAll('button')].filter(el => el.getClientRects().length)
        .every(el => parseFloat(getComputedStyle(el).fontSize) >= 18 && el.getBoundingClientRect().height >= 48)), 'button size ' + width);
    }
    await star.page.setViewportSize({ width:390, height:844 });
    passed('三個隔離瀏覽器透過 Photon WSS 開房、加入、指定主角及手機作答版面');
    await star.page.locator('#pass').click(); await star.page.locator('#yes').click();
    await until(host, () => window.lensModel.view.round === 2);
    await star.page.evaluate(() => { window.pauseTestSends = true; });
    await star.page.locator('.answer').nth(2).click(); await star.page.locator('#lock').click();
    await until(star, () => window.lensModel.pending);
    assert.equal((await state(host)).view.speakerReady, false);
    await star.page.reload({ waitUntil:'domcontentloaded' }); await online(star);
    await until(star, () => window.lensModel.view.myChoice === 2 && !window.lensModel.pending);
    passed('傳輸受阻時保留待送選擇，刷新後重送一票');
    await vote(host, 0);
    await until(friend, () => window.lensModel.view.received === 1 && window.lensModel.view.speakerReady);
    const hidden = (await state(friend)).view;
    assert.equal(hidden.correct, -1); assert.equal(hidden.counts, null); assert.equal(hidden.percents, null); assert.equal(hidden.myChoice, -1);
    assert.equal(await friend.page.locator('#results').isVisible(), false);
    passed('主角換題、收票進度與揭曉前的私人選擇');
    const before = (await state(star)).view;
    await star.page.reload({ waitUntil:'domcontentloaded' }); await online(star);
    const restored = (await state(star)).view;
    assert.equal(restored.self, seat); assert.equal(restored.myChoice, 2); assert.equal(restored.book, before.book);
    passed('主角重新整理後自動接回同一個座位與答案');
    if (moveTab) {
      const old = host.page;
      host.page = await tab(host); await load(host);
      await host.page.locator('#resume').click();
      await old.waitForFunction(() => window.lensModel.status === 'idle' && !window.lensModel.code, null, { timeout:120000 });
      await old.close();
    } else if (freezeSeconds) {
      const resume = await suspendPage(host.page);
      console.log('暫停房主分頁的遊戲執行緒 ' + freezeSeconds + ' 秒');
      await new Promise(resolve => setTimeout(resolve, freezeSeconds * 1000));
      console.log('凍結結束時，台下連線狀態：' + (await state(friend)).status);
      await resume();
      await host.page.bringToFront();
    } else {
      await host.page.reload({ waitUntil:'domcontentloaded' });
    }
    await online(host);
    await connectedCount(host, 3); await online(friend); await online(star);
    assert.equal((await state(host)).view.myChoice, 0);
    await vote(friend, 2);
    for (const p of players) {
      const v = await result(p, 2);
      assert.equal(v.correct, 2);
      assert.deepEqual(v.counts, v.question.choices.map((_,i) => i === 0 || i === 2 ? 1 : 0));
      assert.deepEqual(v.percents, v.question.choices.map((_,i) => i === 0 || i === 2 ? 50 : 0));
      assert.ok(v.question.text.startsWith(v.speakerName + ' '));
      await checkPie(p.page,v,v.speakerName);
    }
    await host.page.screenshot({ path:path.join(out, 'result.png'), fullPage:true });
    const recovery = moveTab ? '在另一個分頁接手房主座位' : freezeSeconds ? '房主凍結分頁後恢復' : '房主刷新';
    passed(recovery + '、全員回房後同步揭曉正確答案與各選項的台下票數比例');
    await host.page.locator('#start').click();
    await until(friend, () => window.lensModel.view?.round === 3);
    assert.equal((await state(friend)).view.speaker, (await state(friend)).view.self);
    const lastChoice = (await state(friend)).view.question.choices.length - 1;
    await vote(friend, 1); await vote(star, lastChoice);
    await until(host, () => window.lensModel.view.canReveal);
    await host.page.locator('#early').click(); await host.page.locator('#yes').click();
    assert.deepEqual((await result(star, 3)).percents, Array.from({length:lastChoice+1}, (_,i) => i===lastChoice ? 100 : 0));
    passed('輪流上台、提前揭曉只計已投的台下票');
    await Promise.all(players.map(p => p.page.close()));
    if (emptySeconds) {
      console.log('全班關閉分頁 ' + emptySeconds + ' 秒');
      await new Promise(resolve => setTimeout(resolve, emptySeconds * 1000));
    }
    for (const p of players) {
      p.page = await tab(p); await load(p);
      await p.page.locator('#resume').click(); await online(p);
    }
    await connectedCount(host, 3);
    for (const p of players) assert.equal((await result(p, 3)).book, before.book);
    passed('全班關掉分頁後重開，從上次座位恢復原房與結果');
    await star.context.setOffline(true);
    await star.page.evaluate(() => window.interruptTestSockets());
    await until(star, () => window.lensModel.status === 'retrying');
    await star.context.setOffline(false);
    await online(star); await connectedCount(host, 3);
    const afterOutage = await result(star, 3);
    assert.equal(afterOutage.self, seat); assert.equal(afterOutage.myChoice, lastChoice);
    passed('切斷實際 WebSocket 並恢復網路後，同一分頁自動回到原座位');
    const beforeIdleSockets = players.map(p => p.sockets);
    const idleSince = Date.now();
    console.log('開始閒置測試 ' + idleSeconds + ' 秒');
    await new Promise(resolve => setTimeout(resolve, idleSeconds * 1000));
    const idleSocketDelta = players.map((p, i) => p.sockets - beforeIdleSockets[i]);
    await host.page.locator('#same-speaker').click(); await until(star, () => window.lensModel.view?.round === 4);
    assert.equal((await state(star)).view.speaker,afterOutage.speaker);
    await vote(host, (await state(host)).view.question.choices.length - 1); await vote(star, 1); await vote(friend, 2);
    await Promise.all(players.map(p => result(p, 4)));
    passed('無操作 ' + Math.round((Date.now() - idleSince) / 1000) + ' 秒後全員仍可完成新一題');
    await host.page.locator('#leave').click(); await host.page.locator('#yes').click();
    for (const p of players) {
      await until(p, () => window.lensModel.status === 'idle' && !window.lensModel.code);
      assert.deepEqual(p.errors, [], p.nick);
    }
    passed('房主明確結束後全員返回入口');
    await enter(host);
    assert.notEqual((await state(host)).view.book, before.book);
    await host.page.locator('#leave').click(); await host.page.locator('#yes').click();
    await until(host, () => window.lensModel.status === 'idle' && !window.lensModel.code);
    passed('結束後可在原分頁重新開房並結束');
    fs.writeFileSync(path.join(out,'report.json'), JSON.stringify({ checks, idleSeconds, emptySeconds, freezeSeconds, moveTab, idleSocketDelta, secureConnections:players.map(p => p.sockets) }, null, 2));
  } catch (error) {
    const details = [];
    for (const p of players) {
      details.push({ nick:p.nick, state:await state(p).catch(() => null), log:p.log.slice(-24), errors:p.errors });
      await p.page.screenshot({ path:path.join(out,'failure-' + p.nick + '.png') }).catch(() => {});
    }
    fs.writeFileSync(path.join(out,'failure.json'), JSON.stringify({ checks, error:String(error), details }, null, 2));
    throw error;
  } finally { await browser.close(); }
}
run().catch(e => { console.error(e); process.exitCode = 1; });
