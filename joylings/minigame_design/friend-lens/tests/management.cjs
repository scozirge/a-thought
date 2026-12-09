const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const { classNames } = require('./questions.cjs');
const base = new URL('?mode=host',process.env.LENS_URL || 'http://127.0.0.1:18136/').href;
const checkpoint = 'friend-lens.v1.lesson-v2';

(async () => {
  const browser = await chromium.launch({channel:'chrome', args:['--enable-unsafe-swiftshader']});
  try {
    const context = await browser.newContext({viewport:{width:360,height:800}, isMobile:true, hasTouch:true});
    // Both tabs exercise local saves. Allow the game files to load while Photon is offline.
    const origin = new URL(base).origin;
    await context.route(url => url.origin === origin, async route => {
      const response = await route.fetch();
      try { await route.fulfill({response}); }
      finally { await response.dispose(); }
    });
    await context.setOffline(true);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const click = id => page.locator('#' + id).click();
    const saved = () => page.evaluate(key => {
      const course = JSON.parse(sessionStorage.getItem(key)); delete course.connection; return course;
    },checkpoint);
    const waitPhase = (tab, phase) => tab.waitForFunction(p => window.lensModel?.handset?.phase === p, phase);
    async function removal(name) {
      await click('open-settings'); await click('manage-students');
      await page.locator('#remove-student').selectOption({label:name}); await click('review-removal');
      assert.equal(await page.locator('#settings-title').innerText(), '移除「' + name + '」？');
    }
    async function resetDialog() {
      await click('open-settings'); assert.equal(await page.locator('#open-reset').isVisible(), false);
      await click('advanced-settings'); await click('open-reset');
      assert.equal(await page.locator('#reset-text').inputValue(), '');
      assert.ok(await page.locator('#confirm-reset').isDisabled());
    }

    await page.goto(base); await waitPhase(page,'roster');
    assert.ok(await page.locator('#open-settings').isVisible());
    assert.equal(await page.locator('#confirm-reset').isVisible(), false);
    await click('class-start'); await page.locator('#answers button').first().click();
    await click('class-local');
    for (const [student, vote] of [[1,1],[2,2]]) {
      await page.locator('#ballot-student').selectOption(String(student));
      await page.locator('#ballot-answers button').nth(vote).click(); await click('ballot-send');
    }
    await click('ballot-back');
    assert.equal(await page.locator('#open-settings').isVisible(),false);
    await click('class-back'); await waitPhase(page,'roster');
    const original = await saved();
    await removal('妤萱'); await click('settings-cancel'); assert.deepEqual(await saved(),original);
    await removal('妤萱'); await click('confirm-removal');
    const remaining = classNames.filter(name => name !== '妤萱');
    const partial = await saved();
    assert.deepEqual(partial.students.map(s => s.name), remaining);
    assert.deepEqual(partial.students[0].cards[0].before, {'1':2});
    assert.equal(partial.students[0].cards[0].answer, 0);
    await page.reload(); await waitPhase(page,'roster');
    assert.deepEqual(await saved(),partial);

    await resetDialog(); await page.locator('#reset-text').fill('清除');
    await page.locator('#reset-text').press('Enter'); assert.ok(await page.locator('#confirm-reset').isDisabled());
    await click('settings-cancel'); assert.deepEqual(await saved(), partial);
    await resetDialog(); await page.locator('#reset-text').fill('清除全部作答');
    await page.locator('#reset-text').press('Enter'); assert.deepEqual(await saved(), partial);
    await page.keyboard.press('Escape'); assert.equal(await page.locator('#lesson-settings').isVisible(),false);
    console.log('PASS 取消移除、取消重置、文字不符與直接按 Enter 都保留作答。');

    const oldTab = await context.newPage(); await oldTab.goto(base); await waitPhase(oldTab,'roster');
    await oldTab.locator('#class-start').click(); await waitPhase(oldTab,'play');
    const latestTurn = await oldTab.evaluate(()=>window.lensModel.handset.turn);
    await page.evaluate(() => {
      sessionStorage.setItem('friend-lens.v1.classroom','legacy');
      localStorage.setItem('friend-lens.v1.last-classroom','legacy');
      localStorage.setItem('friend-lens.solo.v1.last-lesson-v2','separate practice');
    });
    await resetDialog(); await page.locator('#reset-text').fill('清除全部作答'); await click('confirm-reset');
    await waitPhase(page,'roster'); await waitPhase(oldTab,'roster');
    const clean = await saved();
    assert.deepEqual(clean.students.map(s => s.name),remaining);
    assert.ok(clean.students.every(s => s.completed === 0 && s.cards.length === 0));
    assert.deepEqual(clean.review,[]); assert.equal(clean.reviewIndex,0); assert.ok(clean.turn > latestTurn);
    assert.deepEqual(await oldTab.evaluate(key => {
      const course = JSON.parse(sessionStorage.getItem(key)); delete course.connection; return course;
    },checkpoint),clean);
    await oldTab.close();
    assert.deepEqual(await page.evaluate(() => [sessionStorage.getItem('friend-lens.v1.classroom'),
      localStorage.getItem('friend-lens.v1.last-classroom'),localStorage.getItem('friend-lens.solo.v1.last-lesson-v2')]), [null,null,'separate practice']);
    // A previously opened 0.6 tab can still write its pre-reset lesson as the last course.
    await page.evaluate(({key,stale}) => {
      sessionStorage.removeItem(key);
      delete stale.rosterVersion;
      localStorage.setItem('friend-lens.v1.last-lesson-v2',JSON.stringify(stale));
    },{key:checkpoint,stale:original});
    await page.reload(); await waitPhase(page,'roster');
    assert.deepEqual(await saved(),clean);
    assert.deepEqual(await page.locator('#class-student option').allTextContents(),remaining);
    console.log('PASS 重置清除兩輪存檔及舊版紀錄，保留名單，已開的分頁同步回到第一輪。');

    for (const name of remaining) { await removal(name); await click('confirm-removal'); }
    await page.reload(); await waitPhase(page,'roster');
    assert.deepEqual((await saved()).students,[]);
    assert.ok(await page.locator('#class-start').isDisabled());
    assert.deepEqual(await page.locator('#class-student option').allTextContents(),['請先新增名字']);
    await page.locator('#class-name').fill('妤萱'); await click('class-add');
    assert.deepEqual(await page.locator('#class-student option').allTextContents(),['妤萱']);
    await click('class-start'); await waitPhase(page,'play');
    const v = await page.evaluate(() => window.lensModel.handset);
    assert.equal(v.name,'妤萱'); assert.equal(v.number,1); assert.equal(v.received,0); assert.equal(v.choice,-1);
    console.log('PASS 預設學生移除後跨刷新保留，最後一位也可移除；重新加入後從第一題開始。');

    await page.goto(new URL('?mode=solo',base).href); await waitPhase(page,'roster');
    await removal('昕倫'); await click('confirm-removal');
    await page.reload(); await waitPhase(page,'roster');
    assert.deepEqual(await page.locator('#class-student option').allTextContents(),classNames.slice(1));
    await click('class-start'); await waitPhase(page,'play');
    assert.equal(await page.evaluate(()=>window.lensModel.handset.name),'妤萱');
    await page.goto(base); await waitPhase(page,'play');
    assert.deepEqual((await saved()).students.map(s => s.name),['妤萱']);
    assert.deepEqual(errors,[]);
    console.log('PASS 單人試玩可先移除候選名字再開始，全班與試玩名單各自保存。');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
