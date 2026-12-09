const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const {classNames} = require('./questions.cjs');
const base = process.env.LENS_URL || 'http://127.0.0.1:18136/';

(async () => {
  const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  try {
    const ctx = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const page = await ctx.newPage(), violations = [], images = [];
    page.on('request', r=>{ if (r.resourceType()==='image' && r.url().startsWith('http')) images.push(r.url()); });
    page.on('console', m => { if (/violates.*Content Security Policy/i.test(m.text())) violations.push(m.text()); });
    await ctx.route(url => url.origin === new URL(base).origin && url.pathname === new URL(base).pathname, async route => {
      const res = await route.fetch();
      await route.fulfill({response:res, headers:{...res.headers(), 'content-security-policy':"script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:"}});
    });
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    await ctx.route('**/*.loader.js', async route => {
      await gate;
      try { await route.continue(); } catch { /* The page may have reloaded while the request was held. */ }
    });
    await page.goto(base,{waitUntil:'domcontentloaded'});
    assert.deepEqual(await page.getByRole('button').allTextContents(),['我要上台','我在台下']);
    assert.equal(await page.locator('#practice-link').count(),0);
    assert.ok(!await page.evaluate(()=>performance.getEntriesByType('resource').some(r=>r.name.includes('/Build/'))));
    await page.locator('#role-host').click();
    await page.locator('#class-roster').waitFor({state:'visible'});
    assert.deepEqual(await page.locator('#class-student option').allTextContents(),classNames);
    assert.equal(await page.locator('#class-student').inputValue(),'0');
    assert.equal(await page.locator('#class-quota').innerText(),'0 題');
    assert.ok(await page.locator('#class-review').isDisabled());
    await page.locator('#class-name').fill('darren'); await page.locator('#class-add').click();
    assert.equal(await page.locator('#class-student').inputValue(),'5');
    assert.deepEqual(await page.locator('#class-student option').allTextContents(),classNames);
    await page.locator('#class-name').fill('小安');
    await page.locator('#class-add').click();
    await page.locator('#class-name').fill('小晴');
    await page.locator('#class-add').click();
    await page.locator('#class-student').selectOption({label:'垚妘'});
    await page.locator('#class-start').click();
    assert.equal(await page.locator('#class-start').innerText(),'準備出題…');
    assert.equal(await page.evaluate(()=>!!window.unityInstance),false);
    await page.reload({waitUntil:'domcontentloaded'});
    assert.equal(await page.locator('#class-start').innerText(),'準備出題…');
    release();
    await page.locator('#answers button').first().waitFor({state:'visible',timeout:60000});
    const state = await page.evaluate(()=>window.lensModel.handset);
    assert.deepEqual(state.names,[...classNames,'小安','小晴']);
    assert.equal(state.name,'垚妘'); assert.equal(state.number,1); assert.equal(state.total,5);
    assert.ok(state.question.text.startsWith('垚妘 ')); assert.equal(state.expected,0);
    assert.deepEqual(violations,[]);
    assert.deepEqual(images,[]);
    assert.equal(await page.locator('img, picture, .poster, #answers button > *').count(),0);
    assert.deepEqual(await page.locator('#answers button').allTextContents(),state.question.choices);

    const failed = await browser.newContext();
    await failed.route('**/*.loader.js', r=>r.abort('failed'));
    const missing = await failed.newPage();
    await missing.goto(new URL('?mode=host',base).href);
    await missing.waitForSelector('#loading.load-error #load-retry',{state:'visible'});
    assert.match(await missing.locator('#load-message').innerText(),/載入失敗/);
    assert.equal(await missing.locator('#load-percent').innerText(),'');
    await failed.close();

    const catalog = await browser.newContext({javaScriptEnabled:false});
    const reader = await catalog.newPage(), requests = [];
    reader.on('request', r=>requests.push(r.url()));
    await reader.goto(new URL('questions.html',base).href);
    const entries = await reader.locator('main ol li').evaluateAll(rows => rows.map(li =>
      [li.querySelector('strong').textContent,
        ...li.querySelector('span').textContent.split(' ／ ')].join('|')));
    const bank = fs.readFileSync(path.resolve(__dirname,'../unity-game/Assets/Resources/questions.txt'),'utf8').trim().split(/\r?\n/)
      .map(line => line.split('|').slice(1).join('|').replace('{name}', 'A'));
    assert.deepEqual(entries,bank); assert.ok(!requests.some(s=>s.includes('/Build/')));
    console.log('PASS 下載前可新增與選名字，刷新後只開始一次。限制行內和 Blob 腳本時可玩，缺少載入檔時可重試，靜態題庫與遊戲逐題相符。');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
