const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {performance} = require('node:perf_hooks');
const {chromium, devices, _android} = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const suspendPage = require('./suspend-page.cjs');

const base = process.env.LENS_URL || 'http://127.0.0.1:18136/';
const idle = Number(process.env.LENS_IDLE_SECONDS ?? 2700);
const freeze = Number(process.env.LENS_FREEZE_SECONDS || 0);
const dropOnFreeze = process.env.LENS_DROP_ON_FREEZE === '1';
const offline = Number(process.env.LENS_OFFLINE_SECONDS || 0);
const empty = Number(process.env.LENS_EMPTY_SECONDS || 0);
const file = path.resolve(process.env.LENS_REPORT || path.join(__dirname,'../artifacts/browser/idle-classroom/report.json'));
const pause = ms => new Promise(resolve => setTimeout(resolve,ms));
const report = {started:new Date().toISOString(), idle, freeze, dropOnFreeze, offline, empty, checks:[]};
const clients = [];
function record(event, data = {}) {
  const row = {time:new Date().toISOString(),event,...data};
  report.checks.push(row);
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(row));
}
const click = (client,id) => client.page.locator('#'+id).click({timeout:120000});
const wait = (client,fn,arg) => client.page.waitForFunction(fn,arg,{timeout:180000,polling:150});
const model = client => client.page.evaluate(()=>window.lensModel);

async function device(name, mobile, android) {
  const native = android && process.env.LENS_ANDROID_SERIAL;
  let ctx, close, reopen;
  if (native) {
    const handset = (await _android.devices({omitDriverInstall:true})).find(d=>d.serial()===native);
    assert.ok(handset,'找不到指定的 Android 測試裝置');
    try {
      ctx = await handset.launchBrowser({pkg:'com.android.chrome'});
    } catch (error) {
      await handset.close();
      throw error;
    }
    close = () => handset.close();
    // Closing the last Android tab returns to the launcher. Open Chrome again with the same profile.
    reopen = async () => {
      ctx = await handset.launchBrowser({pkg:'com.android.chrome'});
      return ctx.pages()[0] || await ctx.newPage();
    };
  } else {
    const browser = await chromium.launch({
      channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader'],
      ignoreDefaultArgs:['--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']
    });
    ctx = await browser.newContext(mobile ? devices['Pixel 5'] : {viewport:{width:1280,height:820}});
    close = () => browser.close();
  }
  const url = native ? process.env.LENS_ANDROID_URL || base : base;
  const page = (native && ctx.pages()[0]) || await ctx.newPage();
  const d = {name,close,ctx,page,reopen,opens:0,closes:0,errors:[]}; clients.push(d);
  page.on('websocket',socket=>{
    if (!socket.url().startsWith('wss://')) return;
    d.opens++; socket.on('close',()=>d.closes++);
  });
  page.on('pageerror',e=>d.errors.push(e.message));
  await page.addInitScript(()=>{
    let current;
    window.lessonLinkEvents = [];
    Object.defineProperty(window,'lensModel',{configurable:true,get:()=>current,set:value=>{
      const state = value.linkState || value.status;
      if (state !== (current?.linkState || current?.status)) window.lessonLinkEvents.push({state,time:Date.now()});
      current=value;
    }});
    const NativeWebSocket=window.WebSocket, sockets=new Set();
    window.WebSocket=class extends NativeWebSocket {
      constructor(...args) { super(...args); sockets.add(this); this.addEventListener('close',()=>sockets.delete(this)); }
      send(data) { if (!window.holdLessonPackets) super.send(data); }
    };
    window.dropLessonSockets=()=>{for (const socket of sockets) socket.close();};
  });
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
  return d;
}
async function join(client, code) {
  await click(client,'role-audience');
  await client.page.locator('[data-code="'+code+'"]').click({timeout:120000});
  await wait(client,()=>window.lensModel?.handset?.phase==='roster' && window.lensModel.linkState==='online');
  assert.equal(await client.page.locator('#guest-heading').innerText(),'等房主出題');
}
async function vote(client, value) {
  await client.page.locator('#answers button').nth(value).click({timeout:120000});
  await click(client,'handset-next');
}
function adb(args) {
  return execFileSync(process.env.ADB_PATH || 'adb',['-s',process.env.LENS_ANDROID_SERIAL,'shell',...args],{encoding:'utf8',timeout:20000,windowsHide:true});
}
function power() { return adb(['dumpsys','power']).match(/mWakefulness=(\w+)/)?.[1] || 'unknown'; }
function wakeAndroid() { adb(['input','keyevent','KEYCODE_WAKEUP']); }

(async()=>{
  try {
    const host=await device('房主手機',true,true), pc=await device('台下電腦',false), phone=await device('台下手機',true);
    await click(host,'role-host');
    await wait(host,()=>window.lensModel?.linkState==='online' && window.lensModel.handset?.phase==='roster');
    const code=(await model(host)).code;
    await Promise.all([join(pc,code),join(phone,code)]);
    await host.page.locator('#class-student').selectOption({label:'昕倫'}); await click(host,'class-start');
    const platform=await Promise.all(clients.map(async d=>({name:d.name,...await d.page.evaluate(()=>({
      userAgent:navigator.userAgent, secure:window.isSecureContext, wakeLockAvailable:!!navigator.wakeLock,
      visibility:document.visibilityState, version:document.getElementById('lens-boot').dataset.version
    }))})));
    const androidPower = !!process.env.LENS_ANDROID_SERIAL;
    record('測試裝置',{androidDevice:androidPower,platform});
    async function prepare(withVote) {
      const v=(await model(host)).handset;
      await Promise.all([pc,phone].map(d=>wait(d,t=>window.lensModel?.handset?.turn===t && window.lensModel.linkState==='online',v.turn)));
      await host.page.locator('#answers button').first().click();
      if (withVote) { await vote(pc,1); await wait(host,()=>window.lensModel.handset.received===1); }
      return {turn:v.turn,text:v.question.text};
    }
    async function finish(saved, advance) {
      for (const [i,d] of clients.entries()) {
        await wait(d,({code,turn})=>window.lensModel?.code===code && window.lensModel.linkState==='online' && window.lensModel.handset?.turn===turn,{code,turn:saved.turn});
        const v=(await model(d)).handset;
        assert.equal(v.question.text,saved.text); assert.equal(v.anonymous,i!==0);
      }
      assert.equal((await model(host)).handset.choice,0); assert.equal((await model(host)).handset.received,1);
      assert.equal((await model(pc)).handset.choice,1);
      await vote(phone,2); await wait(host,()=>window.lensModel.handset.received===2);
      await click(host,'handset-next');
      for (const d of clients) {
        await wait(d,()=>window.lensModel?.handset?.correct===0);
        const counts=(await model(d)).handset.counts; assert.equal(counts[1],1); assert.equal(counts[2],1); assert.equal(counts.reduce((a,b)=>a+b,0),2);
      }
      if (advance) await click(host,'handset-next');
    }

    const first=await prepare(true);
    await pause(1500);
    const baseline=await Promise.all(clients.map(async d=>({opens:d.opens,closes:d.closes,events:await d.page.evaluate(()=>window.lessonLinkEvents.length)})));
    for (const [i,link] of baseline.entries()) assert.ok(link.opens>0,clients[i].name+' 尚未建立可觀測的連線');
    const start=performance.now();
    record('開始無操作掛機',{seconds:idle,initialSockets:baseline.map(d=>d.opens),devicePower:androidPower?power():null});
    // This timer runs in the outside test process. No page evaluation, inputs or test pings during the idle interval.
    for (let due=300;due<idle;due+=300) {
      await pause(Math.max(0,due*1000-(performance.now()-start)));
      record('掛機中',{seconds:Math.round((performance.now()-start)/1000),socketChanges:clients.map((d,i)=>[d.opens-baseline[i].opens,d.closes-baseline[i].closes])});
    }
    await pause(Math.max(0,idle*1000-(performance.now()-start)));
    const seconds=(performance.now()-start)/1000;
    const idlePower=androidPower?power():null;
    if (androidPower && idlePower!=='Awake') wakeAndroid();
    await finish(first,freeze>0 || offline>0 || empty>0);
    const links=await Promise.all(clients.map(async(d,i)=>({name:d.name,opened:d.opens-baseline[i].opens,closed:d.closes-baseline[i].closes,
      transitions:await d.page.evaluate(offset=>window.lessonLinkEvents.slice(offset),baseline[i].events)})));
    record('掛機後完成原題',{seconds,devicePower:idlePower,uninterrupted:links.every(d=>!d.opened&&!d.closed&&!d.transitions.some(e=>e.state!=='online')),links});

    if (freeze>0) {
      const q=await prepare(true);
      const opened=host.opens, closed=host.closes;
      await host.page.evaluate(()=>{
        let last=Date.now(), longest=0;
        const events=[];
        const sample=()=>{ const now=Date.now(); longest=Math.max(longest,now-last); last=now; };
        const interval=setInterval(sample,1000);
        for (const event of ['freeze','resume']) document.addEventListener(event,()=>events.push({event,time:Date.now()}),{once:true});
        window.finishPauseObservation=()=>{ clearInterval(interval); sample(); return {longestTimerGapMs:longest,events}; };
      });
      if (dropOnFreeze) {
        await host.ctx.setOffline(true);
        await host.page.evaluate(()=>window.dropLessonSockets());
      }
      const resume=androidPower?null:await suspendPage(host.page);
      if (androidPower) adb(['input','keyevent','KEYCODE_SLEEP']);
      record('暫停房主',{seconds:freeze,method:androidPower?'Android 螢幕關閉':'暫停 Chrome 遊戲執行緒',networkCut:dropOnFreeze,devicePower:androidPower?power():null});
      await pause(freeze*1000);
      const beforeWake=androidPower?power():null, since=performance.now();
      if (androidPower) {
        assert.ok(['Asleep','Dozing'].includes(beforeWake),'Android 未進入休眠');
        wakeAndroid();
      } else await resume();
      if (dropOnFreeze) await host.ctx.setOffline(false);
      await finish(q,offline>0 || empty>0);
      const observation=await host.page.evaluate(()=>window.finishPauseObservation());
      const afterWake=androidPower?power():null;
      if (androidPower) assert.equal(afterWake,'Awake');
      record('房主恢復並完成原題',{seconds:freeze,devicePowerBeforeWake:beforeWake,devicePowerAfterWake:afterWake,
        opened:host.opens-opened,closed:host.closes-closed,secondsUntilReveal:(performance.now()-since)/1000,...observation});
      if (resume) assert.ok(observation.longestTimerGapMs>=freeze*900,'房主分頁計時器沒有暫停足夠時間');
      if (dropOnFreeze) assert.ok(host.opens>opened && host.closes>closed,'房主的連線沒有中斷後重建');
    }
    if (offline>0) {
      const q=await prepare(false);
      await pc.page.evaluate(()=>{window.holdLessonPackets=true;}); await vote(pc,1);
      await wait(pc,()=>window.lensModel.pending);
      await pc.ctx.setOffline(true); await pc.page.evaluate(()=>window.dropLessonSockets());
      record('電腦中斷網路',{seconds:offline}); await pause(offline*1000);
      const since=performance.now();
      await pc.page.evaluate(()=>{window.holdLessonPackets=false;}); await pc.ctx.setOffline(false);
      await wait(pc,()=>window.lensModel?.linkState==='online' && !window.lensModel.pending);
      await wait(host,()=>window.lensModel.handset.received===1);
      await finish(q,empty>0);
      record('電腦自動回原座位並補送一票',{seconds:offline,secondsUntilReveal:(performance.now()-since)/1000});
    }
    if (empty>0) {
      const q=await prepare(true);
      const links=clients.map(d=>d.page.url());
      await Promise.all(clients.map(d=>d.page.close()));
      const away=performance.now();
      record('全班關閉遊戲分頁',{seconds:empty});
      await pause(empty*1000);
      const since=performance.now();
      await Promise.all(clients.map(async (d,i)=>{
        d.page=d.reopen ? await d.reopen() : await d.ctx.newPage();
        d.ctx=d.page.context();
        d.page.on('pageerror',e=>d.errors.push(e.message));
        await d.page.goto(links[i],{waitUntil:'domcontentloaded',timeout:120000});
      }));
      await finish(q,false);
      record('全班重開分頁並完成原題',{seconds:(since-away)/1000,secondsUntilReveal:(performance.now()-since)/1000});
    }
    for (const d of clients) assert.deepEqual(d.errors,[]);
    report.completed=true; record('測試完成');
  } catch(e) { record('測試失敗',{error:e.message}); throw e; }
  finally { await Promise.allSettled(clients.map(d=>d.close())); }
})().catch(e=>{console.error(e);process.exitCode=1;});
