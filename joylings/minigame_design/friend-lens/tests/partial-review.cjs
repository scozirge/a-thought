const assert = require('node:assert/strict');
const {chromium} = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const {classNames} = require('./questions.cjs');
const base = process.env.LENS_URL || 'http://127.0.0.1:18136/';

(async () => {
  const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  try {
    const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const click = id => page.locator('#' + id).click();
    const state = () => page.evaluate(() => window.lensModel.handset);
    async function start(id) {
      await page.locator('#class-student').selectOption({label:classNames[id]}); await click('class-start');
    }
    async function votes(ids) {
      await click('class-local');
      for (const id of ids) {
        await page.locator('#ballot-student').selectOption(String(id));
        await page.locator('#ballot-answers button').first().click(); await click('ballot-send');
      }
      if (await page.locator('#class-ballot').isVisible()) await click('ballot-back');
    }
    await page.goto(base); await click('role-host');
    await page.waitForFunction(()=>window.lensModel?.handset?.phase==='roster');
    await start(8); await click('class-back');
    assert.ok(await page.locator('#class-review').isDisabled());
    const here=[0,1,2,3], first=new Set();
    for (const id of here) {
      await start(id);
      for (let n=0;n<(id===3?4:5);n++) {
        const v=await state(); first.add(v.question.text);
        await page.locator('#answers button').last().click();
        if (id===3 && n===3) { await click('class-back'); break; }
        await votes(here.filter(i=>i!==id));
        assert.equal((await state()).expected,3);
        await click('handset-next');
        if (id===0 && n===0) {
          await click('class-back');
          assert.equal(await page.locator('#class-quota').innerText(),'1 題');
          assert.ok(await page.locator('#class-review').isEnabled()); await start(id);
        } else await click('handset-next');
      }
    }
    assert.equal(await page.locator('#class-quota').innerText(),'19 題');
    assert.equal(await page.locator('#class-title').innerText(),'換誰上台？');
    assert.equal(await page.locator('#class-count').count(),0);
    await page.getByRole('button',{name:/驗收成果/}).click();
    assert.equal(await page.locator('#confirm-copy').innerText(),'共 19 題');
    assert.equal(await page.locator('#no').evaluate(el=>el===document.activeElement),true);
    await page.keyboard.press('Enter');
    assert.equal((await state()).phase,'roster');
    await click('class-review');
    await page.getByRole('button',{name:'開始驗收',exact:true}).click();
    const counts=[0,0,0,0], seen=new Set();
    for (let i=0;i<19;i++) {
      const v=await state(); assert.equal(v.total,19); assert.equal(v.number,i+1);
      assert.ok(first.has(v.question.text) && !seen.has(v.question.text)); seen.add(v.question.text);
      const audience=here.filter(id=>id!==v.target);
      assert.equal(v.expected,3); assert.deepEqual(v.waiting,audience);
      counts[v.target]++; assert.ok(Math.max(...counts)-Math.min(...counts)<=1);
      if (i===8) {
        await page.reload(); await page.waitForFunction(()=>window.lensModel?.handset?.phase==='review');
        assert.equal((await state()).question.text,v.question.text);
      }
      await votes(audience); await click('handset-next'); await click('handset-next');
    }
    assert.deepEqual(counts,[5,5,5,4]); assert.equal((await state()).phase,'sealed');
    await click('class-score-back');
    assert.deepEqual((await state()).scores.map(s=>s.name),classNames.slice(0,4));
    console.log('PASS 九人名單中四人答 5、5、5、4 題，第一筆答案即開放驗收；19 組平均輪抽、無重複，考試刷新續題並只統計實際上台者。');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
