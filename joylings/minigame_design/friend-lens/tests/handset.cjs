const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const {checkQuestion, retiredHand, checkPie, classNames:names} = require('./questions.cjs');
const base = process.env.LENS_URL || 'http://127.0.0.1:18136/';
const out = path.resolve(__dirname, '../artifacts/browser/lesson-mobile');
const soloUrl = new URL('?mode=solo',base).href;
const pairs = names.length * 5;
const ending = '除了讓別人認識自己很重要以外，去了解別人也非常重要。';

(async () => {
  fs.mkdirSync(out,{recursive:true});
  const browser = await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try {
    const ctx = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const legacy = JSON.stringify({version:1,students:[{name:'第 1 位同學',history:[]},{name:names[0],history:[{choice:2}]}]});
    await ctx.addInitScript(data => { if (!localStorage.getItem('friend-lens.v1.last-classroom')) localStorage.setItem('friend-lens.v1.last-classroom',data); },legacy);
    const errors = [];
    let page;
    async function open() {
      page = await ctx.newPage(); page.on('pageerror', e => errors.push(e.message));
      await page.goto(new URL('?mode=host',base).href); await page.waitForFunction(() => window.lensModel?.handset,null,{timeout:120000});
    }
    const state = () => page.evaluate(() => window.lensModel.handset);
    const click = id => page.locator('#'+id).click();
    const options = () => page.locator('#answers button');
    async function votes(target, first, round, correct, expected) {
      const count = (await state()).question.choices.length;
      const counts = Array(count).fill(0);
      await click('class-local');
      for (let id = 0; id < names.length; id++) {
        if (id === target) continue;
        const right = first ? (target === 1 || (target > 1 && (id + round) % 2 === 0))
          : target === 0 || (target > 1 && (id + round) % 3 !== 0);
        const choice = first && target===0 && round===0 ? (id-1)%3 : right ? correct : (correct + 1) % count;
        counts[choice]++;
        await page.locator('#ballot-student').selectOption(String(id));
        await page.locator('#ballot-answers button').nth(choice).click();
        await click('ballot-send');
        expected.total++; if (choice === correct) expected.right++;
      }
      assert.equal(await page.locator('#class-ballot').isVisible(),false);
      return counts;
    }
    await open();
    assert.deepEqual((await state()).names,names); assert.ok(await page.locator('#class-review').isDisabled());
    await ctx.setOffline(true);
    const history = names.map(() => new Map()), before = names.map(()=>({right:0,total:0})), after = names.map(()=>({right:0,total:0}));
    for (let id = 0; id < names.length; id++) {
      await page.locator('#class-student').selectOption({label:names[id]}); await click('class-start');
      for (let q = 0; q < 5; q++) {
        const v = await state(), correct = (id + q) % v.question.choices.length;
        checkQuestion(v);
        assert.equal(v.target,id); assert.equal(v.total,5); assert.equal(v.number,q+1); assert.equal(v.choice,-1);
        assert.ok(v.question.text.startsWith(names[id] + ' ')); assert.equal(await page.locator('#question').innerText(),v.question.text);
        assert.equal(await options().count(),v.question.choices.length);
        assert.ok(!history[id].has(v.question.text)); history[id].set(v.question.text,correct);
        await options().nth(correct).tap();
        assert.ok(await page.locator('#handset-next').isEnabled()); assert.equal(v.correct,-1);
        if (id === 0 && q === 1) {
          await click('class-back'); await click('class-start');
          assert.equal((await state()).choice,correct); assert.equal((await state()).question.text,v.question.text);
        }
        assert.equal(await page.locator('#results').isVisible(),false);
        assert.equal(await page.locator('#answer-rate').textContent(),'');
        const counts = await votes(id,true,q,correct,before[id]); await click('handset-next');
        const reveal = await state();
        assert.equal(reveal.correct,correct); assert.equal(reveal.percents.length,v.question.choices.length);
        assert.equal(reveal.percents.reduce((a,b)=>a+b,0),100);
        assert.deepEqual(reveal.counts,counts);
        if (id === 0 && q === 0) {
          await checkPie(page,reveal,reveal.name);
          assert.equal(await page.locator('#class-next-label').innerText(),'下一題');
          assert.ok(await page.locator('#class-back').isEnabled());
          await page.screenshot({path:path.join(out,'first-reveal.png')});
        }
        await click('handset-next');
      }
      assert.equal((await state()).phase,'roster');
    }
    assert.equal((await state()).total,pairs); await click('class-review'); await click('yes');
    const seen = new Set();
    for (let i = 0; i < pairs; i++) {
      const v = await state(), id = v.target, correct = history[id].get(v.question.text), pair = id+'/'+v.question.text;
      checkQuestion(v);
      assert.equal(v.number,i+1); assert.equal(v.total,pairs); assert.ok(Number.isInteger(correct));
      assert.ok(!seen.has(pair)); seen.add(pair);
      assert.equal(v.correct,-1); assert.equal(v.scores,null); assert.equal(await page.locator('#class-feedback').isVisible(),false);
      assert.equal(await page.locator('#vote-legend li').count(),0);
      assert.equal(await page.locator('#open-settings').isVisible(),false);
      assert.equal(await page.locator('#answer-rate').textContent(),'');
      await votes(id,false,i,correct,after[id]);
      if (i === 6) {
        await ctx.setOffline(false); await page.close(); await open(); await ctx.setOffline(true);
        assert.equal((await state()).turn,v.turn); assert.equal((await state()).received,names.length-1);
      }
      assert.equal((await state()).correct,-1); await click('handset-next');
      if (i === 0) await checkPie(page,await state(),v.name);
      await click('handset-next');
    }
    assert.equal(seen.size,pairs); assert.equal((await state()).phase,'sealed'); assert.equal((await state()).scores,null);
    assert.equal(await page.locator('#class-score-table').isVisible(),false); assert.equal(await page.locator('#class-score-back').innerText(),'公布結果');
    await click('class-score-back'); assert.equal(await page.locator('#class-score-title').innerText(),'同學對你的了解度');
    assert.deepEqual(await page.locator('#class-score-table thead th').allTextContents(),['同學','課程前','課程後']);
    const results = (await state()).scores;
    const guessesPerStudent = (names.length-1)*5;
    for (let i = 0; i < names.length; i++) {
      const row=results[i]; assert.equal(row.name,names[i]);
      assert.deepEqual([row.beforeRight,row.beforeTotal,row.beforePercent],[before[i].right,guessesPerStudent,Math.round(before[i].right*100/guessesPerStudent)]);
      assert.deepEqual([row.afterRight,row.afterTotal,row.afterPercent],[after[i].right,guessesPerStudent,Math.round(after[i].right*100/guessesPerStudent)]);
      assert.deepEqual(await page.locator('#class-score-people tr').nth(i).locator('th,td').allTextContents(),
        [names[i], row.beforePercent+'%答對 '+row.beforeRight+'/'+guessesPerStudent+' 票',
          row.afterPercent+'%答對 '+row.afterRight+'/'+guessesPerStudent+' 票']);
    }
    await page.screenshot({path:path.join(out,'comparison.png')});
    for(const width of [320,390,945,1365]) {
      await page.setViewportSize({width,height:844});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    await page.setViewportSize({width:390,height:844}); await click('class-score-back');
    assert.equal(await page.locator('#class-score-title').innerText(),ending);
    const followup=page.locator('#ending-followup');
    assert.equal(await followup.isVisible(),false);
    assert.equal(await followup.evaluate(el=>getComputedStyle(el).animationDelay),'3s');
    await page.waitForFunction(()=>getComputedStyle(document.getElementById('ending-followup')).opacity==='1' && getComputedStyle(document.getElementById('ending-followup')).visibility==='visible');
    assert.equal(await followup.innerText(),'好朋友之間，即使了解對方的優點跟缺點，還是能好好相處～');
    await page.screenshot({path:path.join(out,'ending.png')});
    assert.equal(await page.evaluate(()=>localStorage.getItem('friend-lens.v1.last-classroom')),legacy);
    assert.deepEqual(errors,[]);
    console.log('PASS 九位預設學生共用手機，兩輪各 45 題、720 張台下猜答，姓名題目配對不重複。');

    const solo = await browser.newContext({viewport:{width:360,height:800},isMobile:true,hasTouch:true});
    page = await solo.newPage();
    await page.goto(soloUrl); await page.waitForFunction(()=>window.lensModel?.handset?.phase==='roster');
    await click('class-start');
    for (let i=0; i<5; i++) {
      await options().last().click(); await click('handset-next');
      if (i===0) {
        const v=await state(); await checkPie(page,v,v.name);
        // Before 0.6 the phone could be passed back to the roster with this result still current.
        await page.evaluate(()=>{
          const key='friend-lens.solo.v1.lesson-v2', save=JSON.parse(sessionStorage.getItem(key));
          save.phase='roster'; save.turn++; save.revision++;
          sessionStorage.setItem(key,JSON.stringify(save));
        });
        await page.reload(); await page.waitForFunction(()=>window.lensModel?.handset?.phase==='roster');
        await click('class-start'); assert.equal((await state()).number,2);
        continue;
      }
      await click('handset-next');
    }
    await click('class-review'); await click('yes');
    for (let i=0; i<5; i++) {
      assert.equal((await state()).number,i+1); assert.ok(await page.locator('#handset-next').isEnabled());
      assert.equal(await page.locator('#class-local').isVisible(),false);
      assert.equal(await page.locator('#answers').isVisible(),false);
      await click('handset-next');
      assert.equal((await state()).correct,(await state()).question.choices.length-1);
      if (i===0) { const v=await state(); await checkPie(page,v,v.name); }
      await click('handset-next');
    }
    await click('class-score-back');
    assert.equal((await state()).scores[0].afterTotal,0);
    assert.match(await page.locator('#class-score-table').innerText(),/尚無猜答/);
    await click('class-score-back'); await click('class-home'); await page.locator('#role-host').waitFor();
    await page.goto(soloUrl); await page.waitForFunction(()=>window.lensModel?.handset?.phase==='roster');
    await page.locator('#class-name').fill('小平'); await click('class-start');
    assert.equal((await state()).name,'小平'); assert.equal((await state()).phase,'play');
    console.log('PASS 單人免輸名，直接點選完成兩輪，並可在換人時輸入名字直接開始。');

    const returning = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    page = await returning.newPage();
    await page.goto(soloUrl); await page.waitForFunction(()=>window.lensModel?.handset?.phase==='roster');
    await page.locator('#class-name').fill('test'); await click('class-start');
    const checkpoint = await page.evaluate(cards=>{
      const key='friend-lens.solo.v1.lesson-v2', course=JSON.parse(sessionStorage.getItem(key));
      course.students[0].cards=cards; course.students[0].completed=1;
      course.turn+=2; course.revision+=4;
      sessionStorage.setItem(key,JSON.stringify(course));
      return course;
    },retiredHand());
    for (const storage of ['sessionStorage','localStorage']) {
      if (storage==='localStorage') {
        await page.evaluate(save => localStorage.setItem('friend-lens.solo.v1.last-lesson-v2',JSON.stringify(save)),checkpoint);
        await page.close(); page = await returning.newPage(); await page.goto(soloUrl);
      } else await page.reload();
      await options().first().waitFor();
      const v = await state();
      checkQuestion(v); assert.equal(v.name,'test'); assert.equal(v.number,1); assert.equal(v.correct,-1);
      assert.equal(v.choice,-1); assert.equal(v.turn,checkpoint.turn+1);
      assert.equal(await page.locator('#question').innerText(),v.question.text);
      assert.deepEqual(await options().allTextContents(),v.question.choices);
    }
    await page.screenshot({path:path.join(out,'restored-test.png')});
    const firstRound=new Set(), recall=new Set();
    for (let i=0; i<5; i++) {
      const v=await state(); checkQuestion(v); firstRound.add(v.question.text);
      await options().last().click();
      if (i===0) {
        await page.reload(); await options().first().waitFor();
        assert.equal((await state()).turn,v.turn); assert.equal((await state()).question.text,v.question.text);
        assert.equal((await state()).choice,v.question.choices.length-1);
      }
      await click('handset-next'); await click('handset-next');
    }
    assert.equal(firstRound.size,5); await click('class-review'); await click('yes');
    for (let i=0; i<5; i++) {
      const v=await state(); checkQuestion(v); recall.add(v.question.text);
      await click('handset-next'); await click('handset-next');
    }
    assert.deepEqual(recall,firstRound); assert.equal((await state()).phase,'sealed');
    console.log('PASS test 的海報舊題由兩種存檔接回都換成指定題，五題及整輪驗收逐項符合題庫，再刷新保留新答案。');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
