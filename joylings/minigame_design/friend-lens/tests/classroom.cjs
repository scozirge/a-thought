const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const suspendPage = require('./suspend-page.cjs');
const {bank, checkQuestion, retiredHand, checkPie, classNames} = require('./questions.cjs');
const base = new URL(process.env.LENS_URL || 'http://127.0.0.1:18136/');
const out = path.resolve(__dirname,'../artifacts/browser/classroom-online');
const freezeSeconds = Number(process.env.LENS_FREEZE_SECONDS || 0);
const ending = '除了讓別人認識自己很重要以外，去了解別人也非常重要。';
(async () => {
  fs.mkdirSync(out,{recursive:true});
  const browser = await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']});
  const devices=[];
  async function device(url,phone=false) {
    const ctx=await browser.newContext(phone ? {viewport:{width:390,height:844},isMobile:true,hasTouch:true} : {viewport:{width:1140,height:850}});
    await ctx.addInitScript(()=>{
      const native=WebSocket.prototype.send;
      WebSocket.prototype.send=function(frame){ if (!window.holdClassVote) return native.call(this,frame); };
    });
    const page=await ctx.newPage(), d={ctx,page,errors:[],sockets:0}; devices.push(d);
    page.on('pageerror',e=>d.errors.push(e.message));page.on('websocket',s=>{if(s.url().startsWith('wss://'))d.sockets++;});
    await page.goto(url); return d;
  }
  const wait = (d,fn,arg) => d.page.waitForFunction(fn,arg,{timeout:150000,polling:90});
  const phase = (d,value) => wait(d,p=>window.lensModel?.handset?.phase===p,value);
  const turn = (d,value) => wait(d,t=>window.lensModel?.linkState==='online' && window.lensModel?.handset?.turn===t,value);
  const snap = d => d.page.evaluate(()=>window.lensModel);
  const click = (d,id) => d.page.locator('#'+id).click();
  async function vote(d,value) {
    await d.page.locator('#answers button').nth(value).click(); await click(d,'handset-next');
  }
  async function checkSubmitted(d, v, guess) {
    await wait(d,i=>window.lensModel.handset.choice===i,guess);
    assert.equal(await d.page.locator('#question').innerText(),v.question.text);
    const answers=d.page.locator('#answers');
    assert.ok(await answers.isVisible());
    assert.deepEqual(await answers.locator('button[aria-pressed=true]').allTextContents(),[v.question.choices[guess]]);
    assert.equal(await answers.locator('button:enabled').count(),0);
    assert.equal(await d.page.locator('#class-feedback').innerText(),'等待 '+v.name+' 公布答案');
    assert.equal(await d.page.locator('#handset-next').isVisible(),false);
    assert.equal(await d.page.locator('#results').isVisible(),false);
    assert.equal(await d.page.locator('#round-meta').isVisible(),false);
  }
  try {
    const pc1=await device(base.href);
    await click(pc1,'role-audience'); await wait(pc1,()=>window.lensModel?.directory==='ready');
    assert.equal(await pc1.page.locator('#open-settings').isVisible(),false);
    const host=await device(base.href,true); await click(host,'role-host'); await phase(host,'roster');
    await wait(host,()=>window.lensModel.linkState==='online');
    assert.deepEqual((await snap(host)).handset.names,classNames);
    // Restore a known five-card hand on the isolated test phone to exercise different option counts over Photon.
    const cards=[14,11,13,15,3].map(number=>({question:bank[number-1],answer:-1,shown:false,before:{},after:{}}));
    await host.page.evaluate(hand=>{
      const key='friend-lens.v1.lesson-v2', course=JSON.parse(sessionStorage.getItem(key));
      course.students=[{name:'A',completed:0,cards:hand},{name:'小晴',completed:0,cards:[]}];
      course.selected=0;
      sessionStorage.setItem(key,JSON.stringify(course));
    },cards);
    await host.page.reload({waitUntil:'domcontentloaded'}); await phase(host,'roster');
    assert.deepEqual((await snap(host)).handset.names,['A','小晴']);
    assert.deepEqual(await host.page.locator('#class-student option').allTextContents(),['A','小晴',...classNames]);
    await wait(host,()=>window.lensModel.linkState==='online');
    const code=(await snap(host)).code; assert.match(code,/^\d{6}$/);
    const other=await device(base.href,true); devices.pop();
    await click(other,'role-host'); await wait(other,()=>window.lensModel?.linkState==='online');
    const otherCode=(await snap(other)).code; assert.notEqual(otherCode,code);
    const list=pc1.page.locator('#guest-rooms');
    await list.locator('[data-code="'+otherCode+'"]').waitFor({timeout:60000});
    await list.locator('[data-code="'+code+'"]').click();
    await phase(pc1,'roster'); assert.equal((await snap(pc1)).code,code);
    const secondRoomPage=await pc1.ctx.newPage();
    await secondRoomPage.goto(new URL('?class='+otherCode,base).href);
    await secondRoomPage.waitForFunction(()=>window.lensModel?.handset?.phase==='roster');
    await host.page.locator('#class-student').selectOption('1');
    await wait(pc1,()=>window.lensModel.handset.selected===1);
    assert.equal(await pc1.page.evaluate(()=>localStorage.getItem('friend-lens.v1.last-audience-room')),otherCode);
    await host.page.locator('#class-student').selectOption('0');
    await secondRoomPage.close();
    await pc1.page.reload({waitUntil:'domcontentloaded'}); await phase(pc1,'roster');
    await click(other,'class-start'); await other.page.locator('#answers button').first().click();
    const late=await device(new URL('?class='+otherCode,base).href); devices.pop();
    await phase(late,'play');
    assert.equal((await snap(late)).handset.canVote,true);
    assert.equal(await late.page.locator('#class-back').isVisible(),false);
    await vote(late,0); await wait(other,()=>window.lensModel.handset.received===1);
    const resumed=await other.ctx.newPage();
    await resumed.goto(base.href); await resumed.locator('#role-host').click();
    await resumed.waitForFunction(code=>window.lensModel?.linkState==='online' && window.lensModel.code===code,otherCode,{timeout:90000});
    await other.page.waitForURL('**/?stage=moved');
    assert.equal(await other.page.locator('#class-back').isVisible(),false);
    assert.equal(await resumed.evaluate(()=>window.lensModel.handset.choice),0);
    await resumed.locator('#handset-next').click(); await wait(late,()=>window.lensModel.handset.correct===0);
    await resumed.locator('#class-back').click(); await resumed.locator('#class-review').click(); await resumed.locator('#yes').click();
    await phase(late,'review');
    await resumed.waitForFunction(()=>window.lensModel.handset.expected===1);
    assert.equal(await resumed.locator('#answers').isVisible(),false);
    assert.ok(await resumed.getByRole('button',{name:'公布結果'}).isEnabled());
    await vote(late,0);
    await resumed.waitForFunction(()=>window.lensModel.handset.received===1);
    await resumed.locator('#handset-next').click(); await wait(late,()=>window.lensModel.handset.correct===0);
    await resumed.locator('#handset-next').click(); await phase(late,'sealed');
    await late.ctx.close();
    await other.ctx.close();
    console.log('PASS 台下從清單進房等待，途中用邀請加入能直接答當題；只有一台匿名觀眾也能驗收。房主換分頁仍保留原題。');
    const invite=new URL(base); invite.searchParams.set('class',code);
    const pc0=await device(invite.href,true); await phase(pc0,'roster');
    const pcs=[pc0,pc1];
    for(const pc of pcs) {
      assert.equal(await pc.page.locator('#guest-heading').innerText(),'等房主出題');
      assert.equal(await pc.page.locator('#guest-bind-form, #guest-name').count(),0);
      assert.equal(await pc.page.locator('#class-roster').isVisible(),false);
      assert.equal((await snap(pc)).handset.names,null);
    }
    await pc1.page.goto(base.href); await click(pc1,'role-audience');
    await pc1.page.getByRole('button',{name:'接回房間 '+code}).click();
    await phase(pc1,'roster');
    const mixedHand=retiredHand(0);
    mixedHand[3].question=bank.find(q=>q.text==='{name} 是什麼星座？');
    mixedHand[4].question=bank.find(q=>q.text==='{name} 讀幾年級？');
    const obsoleteTurn=await host.page.evaluate(cards=>{
      const key='friend-lens.v1.lesson-v2', course=JSON.parse(sessionStorage.getItem(key));
      course.phase='play'; course.selected=1; course.students[1].cards=cards; course.students[1].completed=1;
      course.turn+=3; course.revision+=5;
      sessionStorage.setItem(key,JSON.stringify(course)); return course.turn;
    },mixedHand);
    await host.page.reload({waitUntil:'domcontentloaded'});
    for(const d of devices) {
      await turn(d,obsoleteTurn+1);
      const recovered=await snap(d);
      checkQuestion(recovered.handset); assert.equal(recovered.code,code);
      assert.equal(recovered.handset.name,'小晴'); assert.equal(recovered.handset.number,1);
      assert.equal(recovered.handset.received,0); assert.equal(recovered.handset.correct,-1);
    }
    await click(host,'class-back'); await phase(host,'roster');
    console.log('PASS 原房號、座位與名字接回，海報題及舊票換成指定題後同步到兩台電腦。');
    const history=[new Map(),new Map()];
    for(let id=0;id<2;id++) {
      await host.page.locator('#class-student').selectOption(String(id));await click(host,'class-start');
      for(let n=0;n<5;n++) {
        const v=(await snap(host)).handset, count=v.question.choices.length;
        checkQuestion(v);
        const correct=count-1, voter=pcs[1-id];
        await Promise.all(pcs.map(p=>turn(p,v.turn)));
        assert.ok(v.question.text.startsWith(v.name+' '));
        for(const d of devices) {
          assert.equal(await d.page.locator('#question').innerText(),v.question.text);
          assert.deepEqual(await d.page.locator('#answers button').allTextContents(),v.question.choices);
        }
        if(id===0 && n===0) {
          assert.equal(v.question.text,'A 如果有更多時間，會想要學什麼？');
          assert.deepEqual(v.question.choices,['樂器','程式','畫畫','運動']);
          await host.page.screenshot({path:path.join(out,'named-study.png')});
          await click(host,'class-local');assert.equal(await host.page.locator('#ballot-title').innerText(),v.question.text);await click(host,'ballot-back');
        }
        if(id===0 && n===1) {
          assert.deepEqual(v.question.choices,['紅色','藍色','黃色','粉紅色','綠色','橘色']);
          await host.page.screenshot({path:path.join(out,'six-colors.png')});
        }
        if(id===1 && n===0) {
          assert.equal(v.question.text,'小晴 是什麼星座？');
          assert.deepEqual(v.question.choices,'牡羊座 金牛座 雙子座 巨蟹座 獅子座 處女座 天秤座 天蠍座 射手座 摩羯座 水瓶座 雙魚座'.split(' '));
          assert.equal(await host.page.locator('#answers').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),2);
        }
        if(id===1 && n===1) {
          assert.equal(v.question.text,'小晴 讀幾年級？');
          assert.deepEqual(v.question.choices,['一年級','二年級','三年級','四年級','五年級','六年級']);
        }
        await host.page.locator('#answers button').nth(correct).click(); history[id].set(v.question.text,correct);
        assert.equal((await snap(pcs[id])).handset.canVote,true);
        assert.equal(await pcs[id].page.locator('#class-back').isVisible(),false);
        assert.equal(await pcs[id].page.locator('body').innerText().then(t=>t.includes('輪到你上台')),false);
        assert.equal((await snap(voter)).handset.correct,-1);assert.equal((await snap(voter)).handset.choice,-1);
        const guess=id===0?(correct+1)%count:correct;
        assert.equal(await voter.page.locator('#answers button[aria-pressed=true]').count(),0);
        if(id===0 && n===1) await voter.page.evaluate(()=>{window.holdClassVote=true;});
        await vote(voter,guess);
        if(id===0 && n===1) {
          await wait(voter,()=>window.lensModel.pending);
          assert.equal((await snap(voter)).pendingChoice,guess);
          assert.ok(await voter.page.locator('#answers button[aria-pressed=true]').isDisabled());
          await voter.page.reload({waitUntil:'domcontentloaded'});
        }
        await wait(host,()=>window.lensModel.handset.received===1);
        await checkSubmitted(voter,v,guess);
        if (id===1 && n===0) await voter.page.screenshot({path:path.join(out,'submitted-phone.png')});
        if(id===1 && n===1) {
          await host.page.reload({waitUntil:'domcontentloaded'});await turn(host,v.turn);
          await Promise.all(pcs.map(p=>turn(p,v.turn)));
          assert.equal((await snap(host)).handset.choice,correct);assert.equal((await snap(host)).handset.received,1);
        }
        if(id===1 && n===2 && freezeSeconds>0) {
          const resume=await suspendPage(host.page);
          await new Promise(resolve=>setTimeout(resolve,freezeSeconds*1000));
          await resume();
          await turn(host,v.turn);
          await Promise.all(pcs.map(p=>turn(p,v.turn)));
          assert.equal((await snap(host)).handset.received,1);
          console.log('房主分頁暫停 '+freezeSeconds+' 秒後恢復，原題和已收的票都有保留。');
        }
        await vote(pcs[id],guess);
        await wait(host,()=>window.lensModel.handset.received===2);
        await click(host,'handset-next');await wait(voter,c=>window.lensModel.handset.correct===c,correct);
        const shares=(await snap(voter)).handset.percents;
        assert.equal(shares.length,count);assert.equal(shares[guess],100);
        if (id===0 && n===0) {
          for (const d of devices) {
            await wait(d,c=>window.lensModel.handset.correct===c,correct);
            const state=(await snap(d)).handset;
            await checkPie(d.page,state,state.name);
            assert.equal(await d.page.locator('#class-back').isVisible(),d===host);
            assert.equal(await d.page.locator('#handset-next').isVisible(),d===host);
          }
          await host.page.reload({waitUntil:'domcontentloaded'}); await turn(host,v.turn);
          const restored=(await snap(host)).handset; await checkPie(host.page,restored,restored.name);
          await click(host,'class-back'); await phase(host,'roster');
          assert.equal((await snap(host)).handset.name,'小晴');
          await click(host,'class-start'); await phase(host,'play');
          const handoff=(await snap(host)).handset;
          assert.equal(handoff.name,'小晴'); assert.equal(handoff.number,1);
          await Promise.all(pcs.map(p=>turn(p,handoff.turn)));
          await click(host,'class-back'); await phase(host,'roster');
          await host.page.locator('#class-student').selectOption('0'); await click(host,'class-start');
          assert.equal((await snap(host)).handset.number,2);
        } else await click(host,'handset-next');
      }
    }
    await click(host,'class-review'); await click(host,'yes');
    const pairs=new Set();
    for(let n=0;n<10;n++) {
      const v=(await snap(host)).handset;await Promise.all(pcs.map(p=>turn(p,v.turn)));
      checkQuestion(v);
      const correct=history[v.target].get(v.question.text), key=v.target+'/'+v.question.text;
      assert.ok(!pairs.has(key));pairs.add(key);assert.ok(Number.isInteger(correct));
      assert.equal(await host.page.locator('#answers').isVisible(),false);
      assert.ok(await host.page.getByRole('button',{name:'公布結果'}).isEnabled());
      for(let p=0;p<2;p++) {
        const gv=(await snap(pcs[p])).handset;
        assert.equal(gv.question.text,v.question.text);assert.equal(await pcs[p].page.locator('#question').innerText(),v.question.text);
        assert.equal(gv.canVote,true);assert.equal(gv.correct,-1);assert.equal(gv.scores,null);assert.equal(gv.percents,null);
        const right=v.target===0 && p===0;
        const guess=right?correct:(correct+1)%v.question.choices.length;
        await vote(pcs[p],guess);
        await checkSubmitted(pcs[p],v,guess);
        if (n===0 && p===0) {
          await pc0.page.reload({waitUntil:'domcontentloaded'}); await turn(pc0,v.turn);
          await checkSubmitted(pc0,v,guess);
        }
      }
      await wait(host,()=>window.lensModel.handset.received===2);await click(host,'handset-next');
      await wait(pc0,c=>window.lensModel.handset.correct===c,correct);
      const published=(await snap(pc0)).handset; await checkPie(pc0.page,published,published.name);
      if (n===0) {
        await host.page.reload({waitUntil:'domcontentloaded'}); await turn(host,v.turn);
        await checkPie(host.page,(await snap(host)).handset,v.name);
      }
      await click(host,'handset-next');
    }
    for(const d of devices) {await phase(d,'sealed');assert.equal((await snap(d)).handset.scores,null);}
    for(const p of pcs) assert.ok(!(await p.page.locator('#class-score-back').isVisible()));
    await click(host,'class-score-back');
    for(const d of devices) {
      await phase(d,'after'); const s=(await snap(d)).handset.scores;
      assert.deepEqual(s.map(x=>[x.beforePercent,x.afterPercent]),[[0,50],[100,0]]);
      assert.ok(s.every(x=>x.beforeTotal===10 && x.afterTotal===10));
      assert.deepEqual(await d.page.locator('#class-score-people td').allTextContents(),
        ['0%答對 0/10 票','50%答對 5/10 票','100%答對 10/10 票','0%答對 0/10 票']);
    }
    await pc0.page.screenshot({path:path.join(out,'audience-results.png')});
    console.log('PASS 房主和兩台 Photon 台下裝置，手機與桌機兩輪送出後仍可看原選項，刷新補票與公布成績同步。');
    for (const pc of pcs) assert.equal(await pc.page.locator('#open-settings').isVisible(),false);
    async function resetLesson() {
      await click(host,'open-settings'); await click(host,'advanced-settings'); await click(host,'open-reset');
      await host.page.locator('#reset-text').fill('清除全部作答'); await click(host,'confirm-reset');
    }
    await resetLesson();
    for (const d of devices) { await phase(d,'roster'); assert.equal((await snap(d)).code,code); }
    for (const pc of pcs) assert.equal(await pc.page.locator('#guest-heading').innerText(),'等房主出題');
    await host.page.locator('#class-student').selectOption({label:'A'});
    await click(host,'class-start'); await phase(pc1,'play');
    await pc1.page.evaluate(()=>{window.holdClassVote=true;});
    await vote(pc1,1); await wait(pc1,()=>window.lensModel.pending);
    const resumeVoter=await suspendPage(pc1.page);
    try {
      await click(host,'class-back'); await phase(host,'roster');
      await resetLesson();
    } finally { await resumeVoter(); }
    await phase(pc1,'roster');
    await pc1.page.evaluate(()=>{window.holdClassVote=false;});
    assert.equal((await snap(pc1)).pending,false);
    await click(host,'class-start'); await phase(pc1,'play'); assert.equal((await snap(host)).handset.received,0);
    await vote(pc1,1); await wait(host,()=>window.lensModel.handset.received===1);
    await click(host,'class-back'); await phase(host,'roster');
    await click(host,'open-settings'); await click(host,'manage-students');
    const turnBeforeRemoval=(await snap(host)).handset.turn;
    await host.page.locator('#remove-student').selectOption({label:'A'}); await click(host,'review-removal'); await click(host,'confirm-removal');
    for (const pc of pcs) { await turn(pc,turnBeforeRemoval+1); await phase(pc,'roster'); }
    await click(host,'class-start'); await phase(pc1,'play'); assert.equal((await snap(host)).handset.received,0);
    assert.equal((await snap(host)).handset.name,'小晴');
    for(const pc of pcs) { await phase(pc,'play'); assert.equal((await snap(pc)).handset.canVote,true); }
    console.log('PASS 重置、移除台上學生、換人後，兩台匿名觀眾都能繼續猜答。');
    for (const section of ['play','review']) {
      const rounds = section==='play' ? [[],[1],[0,0]] : [[],[0],[]];
      for (const guesses of rounds) {
        const v=(await snap(host)).handset;
        await Promise.all(pcs.map(p=>turn(p,v.turn)));
        assert.equal(v.phase,section);
        if (section==='play') await host.page.locator('#answers button').first().click();
        assert.ok(await host.page.locator('#handset-next').isEnabled());
        for (const [i,guess] of guesses.entries()) await vote(pcs[i],guess);
        await wait(host,n=>window.lensModel.handset.received===n,guesses.length);
        if (guesses.length===1) {
          await pc1.page.evaluate(()=>{window.holdClassVote=true;}); await vote(pc1,1);
          await wait(pc1,()=>window.lensModel.pending);
        }
        await click(host,'handset-next');
        for (const d of devices) {
          await wait(d,()=>window.lensModel.handset.correct===0);
          const result=(await snap(d)).handset;
          assert.equal(result.received,guesses.length);
          await checkPie(d.page,result,v.name);
        }
        if (guesses.length===1) {
          await pc1.page.evaluate(()=>{window.holdClassVote=false;});
          assert.equal((await snap(pc1)).pending,false);
        }
        if (section==='play' && guesses.length===2) {
          await click(host,'class-back'); await click(host,'class-review'); await click(host,'yes');
        } else await click(host,'handset-next');
      }
    }
    await phase(host,'sealed'); await click(host,'class-score-back');
    await phase(pc1,'after');
    for (const d of devices) {
      await phase(d,'after');
      assert.deepEqual(await d.page.locator('#class-score-people tr > *').allTextContents(),
        ['小晴','67%答對 2/3 票','100%答對 1/1 票']);
    }
    console.log('PASS 兩輪已送出的選項保持可見，課前 2/3 為 67%、課後 1/1 為 100%，未答和逾時票不計。');
    await click(host,'class-score-back');
    for (const d of devices) {
      await phase(d,'end'); assert.equal(await d.page.locator('#class-score-title').innerText(),ending);
      assert.ok(d.sockets>0); assert.deepEqual(d.errors,[]);
    }
    await click(pc0,'class-home'); await pc0.page.locator('#role-host').waitFor();
    assert.equal(await host.page.locator('#class-home').isVisible(),true);
    assert.equal(await pc1.page.locator('#class-home').isVisible(),true);
    await click(host,'class-home'); await host.page.locator('#role-audience').waitFor();
    await pc1.page.reload({waitUntil:'domcontentloaded'});
    await pc1.page.locator('#class-home').waitFor();
    assert.equal(await pc1.page.locator('#class-score-title').innerText(),ending);
    await click(host,'role-host'); await phase(host,'roster');
    await wait(host,()=>window.lensModel.linkState==='online');
    const newClass=await snap(host);
    assert.notEqual(newClass.code,code); assert.equal(newClass.handset.total,0);
    assert.deepEqual(newClass.handset.names,[...classNames,'小晴']);
    assert.equal(await host.page.locator('#class-title').innerText(),'誰上台？');
    assert.ok(await host.page.locator('#class-review').isDisabled());
    await click(pc1,'class-home'); await pc1.page.locator('#role-host').waitFor();
    assert.deepEqual(await pc1.page.getByRole('button').allTextContents(),['我要上台','我在台下']);
    console.log('PASS 台下可以先離開，房主結束後台下重整仍可讀結語；各自回首頁，新房已清空作答並保留學生名單。');
  } catch(e) {
    for(const d of devices) {try { const m=await snap(d); console.error('Device status',m?.linkState,m?.notice,m?.handset?.phase,m?.handset?.turn,m?.handset?.received,d.errors); } catch{} }
    throw e;
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
