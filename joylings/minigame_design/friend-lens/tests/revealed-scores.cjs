const assert = require('node:assert/strict');
const {chromium} = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const base = new URL(process.env.LENS_URL || 'http://127.0.0.1:18136/');

(async () => {
  const browser = await chromium.launch({channel:'chrome', args:['--enable-unsafe-swiftshader']});
  try {
    const host = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const guest = await browser.newPage();
    const state = page => page.evaluate(()=>window.lensModel.handset);
    const wait = (page, fn, arg) => page.waitForFunction(fn,arg,{timeout:90000});
    const click = (page,id) => page.locator('#'+id).click();
    const setChoice = (page,index) => page.locator('#answers button').nth(index).click();
    const history = new Map();
    await host.goto(base.href); await click(host,'role-host');
    await wait(host,()=>window.lensModel?.linkState==='online');
    const code = await host.evaluate(()=>window.lensModel.code);
    await guest.goto(new URL('?class='+code,base).href);
    await wait(guest,()=>window.lensModel?.handset?.phase==='roster');
    for (const name of ['昕倫','Darren']) {
      await host.locator('#class-student').selectOption({label:name}); await click(host,'class-start');
      for (let n=0; n<3; n++) {
        const v = await state(host), answer = n, wrong = (answer+1)%v.question.choices.length;
        history.set(v.question.text,answer);
        await setChoice(host,answer);
        await wait(guest,t=>window.lensModel.handset?.turn===t,v.turn);
        const guess = name==='Darren' && n===1 ? wrong : answer;
        await setChoice(guest,guess); await click(guest,'handset-next');
        await wait(guest,i=>window.lensModel.handset.choice===i,guess);
        const extraGuess = name==='昕倫' && n===0;
        if (extraGuess) {
          await click(host,'class-local');
          await host.locator('#ballot-student').selectOption({label:'妤萱'});
          await host.locator('#ballot-answers button').nth(wrong).click(); await click(host,'ballot-send');
          await click(host,'ballot-back');
        }
        await click(host,'handset-next');
        await wait(guest,i=>window.lensModel.handset.correct===i,answer);
        const published = await state(guest);
        assert.equal(published.counts[wrong],Number(extraGuess || guess===wrong));
        assert.equal(published.counts[answer],Number(guess===answer));
        const myRow = guest.locator('#vote-legend li').filter({has:guest.locator('.legend-mine')});
        assert.equal(await myRow.locator('.legend-name').innerText(),v.question.choices[guess]);
        await click(host,n===2?'class-back':'handset-next');
      }
    }
    await click(host,'open-settings'); await click(host,'manage-students');
    await host.locator('#remove-student').selectOption({label:'妤萱'});
    await click(host,'review-removal'); await click(host,'confirm-removal');
    await host.reload(); await wait(host,()=>window.lensModel?.linkState==='online' && window.lensModel.handset?.phase==='roster');
    await click(host,'class-review'); await click(host,'yes');
    for (let i=0; i<history.size; i++) {
      const v=await state(host), answer=history.get(v.question.text);
      assert.ok(Number.isInteger(answer)); await wait(guest,t=>window.lensModel.handset?.turn===t,v.turn);
      if (v.name==='Darren') {
        await setChoice(guest,answer); await click(guest,'handset-next');
        await wait(guest,a=>window.lensModel.handset.choice===a,answer);
      }
      await click(host,'handset-next'); await click(host,'handset-next');
    }
    await click(host,'class-score-back');
    for (const page of [host,guest]) {
      await wait(page,()=>window.lensModel.handset?.phase==='after');
      const rows=(await state(page)).scores;
      assert.deepEqual(rows.map(r=>[r.name,r.beforeRight,r.beforeTotal,r.beforePercent,r.afterRight,r.afterTotal]),
        [['昕倫',3,4,75,0,0],['Darren',2,3,67,3,3]]);
    }
    assert.equal(await guest.locator('#class-score-people button').count(),0);
    await host.setViewportSize({width:320,height:740});
    const inspect = host.getByRole('button',{name:'查看昕倫的逐題票數'});
    await inspect.focus();
    await guest.reload(); await wait(guest,()=>window.lensModel?.handset?.phase==='after');
    assert.ok(await inspect.evaluate(el=>document.activeElement===el),'台下重新連線時，保留成績表的焦點');
    await inspect.press('Enter');
    const details=host.locator('#score-details-list li');
    assert.equal(await details.count(),3);
    for (let i=0;i<3;i++) {
      const item=details.nth(i);
      assert.ok(history.has(await item.locator('h3').innerText()));
      assert.equal(await item.locator('p').nth(1).innerText(),'課程前　答對 1 票，答錯 '+(i===0?1:0)+' 票');
      assert.equal(await item.locator('p').last().innerText(),'課程後　尚無猜答');
    }
    assert.ok(await host.locator('#score-details').evaluate(el=>el.scrollWidth<=el.clientWidth));
    await host.getByRole('button',{name:'關閉',exact:true}).click();
    assert.ok(await inspect.evaluate(el=>document.activeElement===el),'關閉逐題票數後回到原同學');
    console.log('PASS 揭曉的錯票在換人、移除具名投票者、重整及驗收後仍計入，房主與台下結果一致。');

    const phone=await browser.newPage();
    await phone.goto(new URL('?mode=solo',base).href);
    await wait(phone,()=>window.lensModel?.handset?.phase==='roster');
    for (const name of ['昕倫','小晴']) {
      await phone.locator('#class-name').fill(name); await click(phone,'class-add');
    }
    const [oldTab]=await Promise.all([phone.waitForEvent('popup'),phone.evaluate(()=>{window.open(location.href);})]);
    await wait(oldTab,()=>window.lensModel?.handset?.phase==='roster');
    await phone.locator('#class-student').selectOption({label:'昕倫'}); await click(phone,'class-start');
    await setChoice(phone,0); await click(phone,'class-local');
    await phone.locator('#ballot-student').selectOption({label:'小晴'});
    await phone.locator('#ballot-answers button').nth(1).click(); await click(phone,'ballot-send');
    if (await phone.locator('#class-ballot').isVisible()) await click(phone,'ballot-back');
    await click(phone,'handset-next');
    const published=await state(phone); assert.equal(published.counts[1],1);
    await oldTab.reload(); await wait(oldTab,()=>window.lensModel?.handset);
    const restored=await state(oldTab);
    assert.equal(restored.correct,published.correct); assert.deepEqual(restored.counts,published.counts);
    console.log('PASS 舊分頁重開同一堂課，會接回剛才揭曉的錯票。');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
