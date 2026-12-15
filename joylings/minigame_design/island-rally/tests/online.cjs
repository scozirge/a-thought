// 建立真正的課堂房間，只加入這次測試所開的房號。
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const checkColors = require('./board-colors.cjs')
const base = process.env.ISLAND_URL || 'http://127.0.0.1:18139/'
const out = path.resolve(__dirname,'../artifacts/test')
const count = Number(process.argv[2] || 2)
const idle = process.argv.includes('--idle')
const reconnect = process.argv.includes('--reconnect')
assert(Number.isInteger(count) && count>=2 && count<=8)
fs.mkdirSync(out,{recursive:true})
const players = []
const touchPages = new WeakSet()
const errors = []
const animals = ['藍貓','紅兔','紫狗','橘獅','綠蛇','粉豬','青企鵝','棕熊','灰鼠','靛牛','橙虎','翠龍','栗馬','黃羊','桃猴','朱雞']
// 故意讓每人的座位與動物不同，確認地圖、控制權和重連不依賴動物編號。
const choices=[12,1,8,7,16,10,4,3]
const teams=choices.map(id=>animals[id-1])
const state = page=>page.locator('#access').evaluate(el=>({
  ...el.dataset, buttons:Array.from(el.children,c=>c.ariaLabel)
}))
const wait = async (page,want) => {
  await page.waitForFunction(w=>{
    const el=document.querySelector('#access')
    return el.dataset.notice || Object.entries(w).every(([k,v])=>k==='button'?
      Array.from(el.children).some(b=>b.ariaLabel===v): el.dataset[k]===String(v))
  },want,{timeout:65000})
  const s=await state(page)
  assert(!s.notice,s.notice+' '+JSON.stringify(want))
  return s
}
async function press(page,control) {
  const b=await control.boundingBox()
  await tap(page,b.x+b.width/2,b.y+b.height/2)
}
async function tap(page,x,y) {
  if(touchPages.has(page)) await page.touchscreen.tap(x,y)
  else await page.mouse.click(x,y,{delay:105})
}
const click = (page,name)=>press(page,page.getByRole('button',{name,exact:true}))
const photo = async (page,name)=>{
  await page.waitForTimeout(350)
  await page.screenshot({path:path.join(out,'room-'+count+'-'+name+'.png')})
}
async function open(browser,index) {
  const viewport = [
    {width:940,height:600},{width:320,height:568},{width:568,height:320},{width:375,height:812},
    {width:360,height:640},{width:620,height:400},{width:410,height:738},{width:430,height:700}
  ][index]
  const p=await browser.newPage({viewport,deviceScaleFactor:1,hasTouch:index===1,isMobile:index===1})
  players.push(p)
  if(index===1) touchPages.add(p)
  p.on('pageerror',e=>errors.push(index+' '+String(e)))
  p.on('console',msg=>{
    if(process.env.LINK_LOG && /Fusion|shut.?down|error|disconnect|socket|rejoin|timeout|warning|photon/i.test(msg.text()))
      console.log(index, msg.text().replace(/[a-f0-9-]{24,}/gi,'[id]').split('\n')[0].slice(0,200))
    if(reconnect && msg.text().includes('WebSocket is already in CLOSING or CLOSED state')) return
    if(msg.type()==='error' || /Exception|Assertion failed/.test(msg.text())) {
      const text=msg.text().slice(0,260).replace(/[a-f0-9-]{32,}/gi,'[id]')
      if(errors.length<8) console.error(index,text)
      errors.push(index+' '+text)
    }
  })
  if (reconnect) await p.addInitScript(() => {
    const sockets = new Set()
    const Native = window.WebSocket
    window.WebSocket = class extends Native {
      constructor(...args) {
        super(...args)
        sockets.add(this)
        this.addEventListener('close',()=>sockets.delete(this))
      }
    }
    window.interruptGameConnection = () => {
      const joined = Array.from(sockets).filter(socket=>socket.readyState===Native.OPEN)
      for (const socket of joined) socket.close()
      return joined.length
    }
  })
  await p.goto(base)
  await wait(p,{page:'Home'})
  return p
}
async function join(p,code) {
  await click(p,'連線')
  await wait(p,{button:'加入 '+code})
  await click(p,'加入 '+code)
  const s=await wait(p,{page:'Waiting',code})
  assert(!s.buttons.includes('開始'))
  return p
}
async function field(p,n) {
  const s=await wait(p,{page:'Game',members:n})
  const tiles=3*n+3
  assert.equal(s.buttons.length,tiles+1)
  assert.equal(s.buttons.at(-1),'空地 7')
  assert.equal(s.buttons.filter(name=>name==='空地 5').length,tiles-n-1)
  const points=await p.locator('#access button').evaluateAll(all=>all.slice(1).map(c=>{
    const b=c.getBoundingClientRect()
    return {name:c.ariaLabel,x:b.x+b.width/2,y:b.y+b.height/2,w:b.width,h:b.height}
  }))
  const {width,height}=p.viewportSize()
  for(const [i,b] of points.entries()) {
    assert(b.w>=48 && b.x>b.w/2 && b.x<width-b.w/2 && b.y>b.h*.96 && b.y<height-b.h/2)
    for (const a of points.slice(0,i)) {
      assert(Math.hypot(a.x-b.x,a.y-b.y)>=b.w*.98,'據點重疊')
    }
  }
  if(touchPages.has(p)) await checkColors(p,points)
  assert.equal(s.stars,'0')
  return s
}
const send=async(p,from,to)=>{
  await p.waitForFunction(()=>{
    const s=document.querySelector('#access').dataset
    return s.page==='Winner' || s.cooldown==='0'
  })
  for(const index of [from,to]){
    // 在途小球可能在兩次點擊之間結算，這時畫面已沒有據點。
    const point=await p.locator('#access').evaluate((el,i)=>{
      if(el.dataset.page==='Winner') return null
      if(el.dataset.page!=='Game') throw Error('意外離開對戰')
      const r=el.children[i+1].getBoundingClientRect()
      return {x:r.x+r.width/2,y:r.y+r.height/2}
    },index)
    if(!point) return
    await tap(p,point.x,point.y)
    await p.waitForTimeout(135)
  }
}
async function suspend(page,ms,stopFrames=false) {
  const cdp=await page.context().newCDPSession(page)
  if(stopFrames) {
    // 有持續 WebSocket 流量的 Chrome 分頁可能繼續運行，另暫停主執行緒模擬系統掛起。
    await cdp.send('Debugger.enable')
    await cdp.send('Debugger.pause')
  } else await cdp.send('Page.setWebLifecycleState',{state:'frozen'})
  try { await new Promise(resolve=>setTimeout(resolve,ms)) }
  finally {
    if(stopFrames) await cdp.send('Debugger.resume')
    else await cdp.send('Page.setWebLifecycleState',{state:'active'})
    await cdp.detach()
    await page.bringToFront()
  }
}
async function test(browser){
  const host=await open(browser,0)
  await click(host,'連線')
  await wait(host,{button:'開房'})
  await photo(host,'browse')
  await click(host,'開房')
  const initial=await wait(host,{page:'Waiting',members:1,seat:1})
  const code=initial.code
  assert.match(code,/^[1-9][0-9]{3}$/)
  assert(!initial.buttons.includes('開始'))
  console.log('房主開房，單人不可開始',code)
  if(idle) {
    await host.waitForFunction(()=>typeof wakeLock!=='undefined' && !!wakeLock)
    await suspend(host,5500)
    await host.waitForFunction(()=>!!wakeLock && !wakeLock.released)
    await wait(host,{page:'Waiting',members:1,seat:1,code})
    console.log('等候室防休眠與切回畫面通過')
  }
  const guests=[]
  for(let i=1;i<count;i+=2){
    guests.push(...await Promise.all([i,i+1].filter(j=>j<count).map(async j=>{
      const p=await open(browser,j)
      return join(p,code)
    })))
    console.log('已進房',guests.length+1)
  }
  const group=[host,...guests]
  const roster=await Promise.all(group.map(p=>wait(p,{page:'Waiting',members:count})))
  assert.equal(new Set(roster.map(s=>s.seat)).size,count)
  assert(roster.every(s=>s.animal==='0' && !s.buttons.includes('開始')))
  await photo(host,'pick')
  // 從不同頁籤同時選狗，房間只能接受其中一人。
  const tab=async(p,zodiac)=>{
    await click(p,zodiac?'十二生肖':'動物')
    await wait(p,{zodiac})
  }
  const pair=count>2?[guests[0],guests[1]]:[host,guests[0]]
  await tab(pair[1],true)
  await Promise.all(pair.map(p=>p.getByRole('button',{name:'選紫狗'}).evaluate(b=>b.click())))
  await Promise.all(group.map(p=>wait(p,{picked:1})))
  const taken=await Promise.all(pair.map(p=>state(p)))
  assert.equal(taken.filter(s=>s.animal==='3').length,1)
  const owner=taken.findIndex(s=>s.animal==='3')
  assert(!taken[1-owner].buttons.includes('選紫狗'))
  await click(pair[owner],'選紫狗')
  await Promise.all(group.map(p=>wait(p,{picked:0,button:'選紫狗'})))
  await tab(host,true)
  await tab(guests[0],true)
  await click(host,'選粉豬')
  await wait(guests[0],{picked:1})
  assert(!(await state(guests[0])).buttons.includes('選粉豬'))
  await tab(host,false)
  await wait(host,{animal:6,picked:1})
  await tab(host,true)
  await click(host,'選翠龍')
  await wait(guests[0],{button:'選粉豬'})
  assert(!(await state(host)).buttons.includes('開始'))
  await Promise.all(guests.map((p,i)=>tab(p,!([1,3,4,7,8].includes(choices[Number(roster[i+1].seat)-1])))))
  await Promise.all(guests.map((p,i)=>click(p,'選'+teams[Number(roster[i+1].seat)-1])))
  await Promise.all(group.map((p,i)=>wait(p,{animal:choices[Number(roster[i].seat)-1],picked:count})))
  await wait(host,{button:'開始'})
  console.log('跨組搶選狗、放回、換角、全員選好後才可開始通過')
  await photo(host,'waiting')
  await photo(guests[0],'waiting-phone')
  await click(host,'開始')
  const boards=await Promise.all(group.map(p=>field(p,count)))
  if (process.argv.includes('--expire')) {
    assert.equal(count,2)
    const started=Date.now()
    await guests[0].close()
    await host.waitForTimeout(12000)
    assert.equal((await state(host)).members,'2')
    await host.waitForFunction(()=>document.querySelector('#access').dataset.page==='Winner',null,{timeout:110000})
    assert.equal((await state(host)).winner,'1')
    assert(Date.now()-started>=44000)
    await click(host,'關閉房間')
    await wait(host,{page:'Home'})
    console.log('非主動關閉分頁，保留座位、逾時釋出與勝負結算通過')
    assert.deepEqual(errors,[])
    return
  }
  if (idle || reconnect) {
    const guest=guests[0]
    const sameRoom=async()=> {
      for(const [i,p] of group.entries()) {
        await wait(p,{page:'Game',code,members:count,seat:roster[i].seat,animal:choices[Number(roster[i].seat)-1],round:boards[i].round,reconnecting:false})
      }
      // 不能只比對舊畫面，確認房主的更新仍持續傳入。
      const current=(await state(guest)).buttons[1]
      await guest.waitForFunction(before=>document.querySelector('#access').children[1]?.ariaLabel!==before,
        current,{timeout:16000})
    }
    if (idle) {
      await suspend(guest,8000)
      await sameRoom()
      await Promise.all([suspend(host,8500,true),guest.waitForSelector('#access[data-reconnecting="true"]',{state:'attached',timeout:15000})])
      await sameRoom()
      console.log('加入者與房主分別待機、顯示重連、原座位恢復與同步通過')
    }
    if (reconnect) {
      const player=process.argv.includes('--host')?host:guest
      assert(await player.evaluate(()=>window.interruptGameConnection())>0)
      await new Promise(resolve=>setTimeout(resolve,6000))
      await sameRoom()
      console.log('中斷連線後自動回到同一局通過')
    }
  }
  for(const s of boards){
    assert.deepEqual(s.buttons.slice(1,count+1).map(x=>x.split(' ')[0]),teams.slice(0,count))
  }
  console.log('座位、房主開始、地圖人數及畫面邊界通過',count,'人',boards[0].buttons.length-1,'塊')
  await photo(host,'game')
  await photo(guests[0],'phone')
  if(count>2) await photo(guests[1],'landscape')
  if(count===8){
    for(const [width,height] of [[320,480],[480,320],[360,360],[768,1024],[1280,540],[375,812],[812,375]]){
      await guests[0].setViewportSize({width,height})
      await guests[0].waitForTimeout(500)
      await field(guests[0],count)
      await photo(guests[0],width+'x'+height)
    }
  }
  await guests[0].locator('#access button').nth(1).evaluate(b=>b.click())
  await guests[0].waitForTimeout(400)
  assert(!(await state(guests[0])).buttons[1].includes('已選取'))
  const seat=Number(roster[1].seat)
  await send(guests[0],seat-1,count+1)
  assert(Number((await state(guests[0])).cooldown)>0,'加入者派兵冷卻')
  assert.equal((await state(host)).cooldown,'0','各自計時')
  // 中央是最後一塊，滿房時也要能點中並同步第 27 塊地。
  await send(host,0,boards[0].buttons.length-2)
  assert(Number((await state(host)).cooldown)>0,'房主派兵冷卻')
  await photo(host,'moving')
  await Promise.all(group.map(p=>p.waitForFunction(([n,animal,hostAnimal])=>{
    const b=document.querySelector('#access').children
    return b[b.length-1].ariaLabel.startsWith(hostAnimal) && b[n+2].ariaLabel.startsWith(animal)
  },[count,teams[seat-1],teams[0]],{timeout:40000})))
  console.log('房主與加入者雙向派兵、所有畫面同步易手通過')
  if(count>2) {
    await Promise.all(guests.slice(1).map(async p=>{
      await click(p,'離開房間')
      await wait(p,{page:'Exit'})
      await click(p,'離開房間')
      await wait(p,{page:'Home'})
    }))
    await wait(host,{members:2,page:'Game'})
    console.log('同時離開後，房主與留下的一人繼續對戰')
  }
  for(let i=0;i<22;i++){
    const s=await state(host)
    if(s.page==='Winner') break
    const bases=s.buttons.slice(1)
    const targets=bases.map((b,i)=>b.startsWith(teams[seat-1])?i:-1).filter(i=>i>=0)
    if(targets.length){
      for(const [index,b] of bases.entries()){
        if(b.startsWith(teams[0]) && parseInt(b.split(' ')[1])>5)
          await send(host,index,targets[0])
      }
    }
    await host.waitForTimeout(2400)
  }
  const winner=await wait(host,{page:'Winner'})
  await wait(guests[0],{page:'Winner',winner:winner.winner})
  assert.equal(winner.winner,'1')
  await photo(host,'winner')
  await click(host,'回房間')
  await wait(guests[0],{page:'Waiting',members:2,animal:choices[seat-1],picked:2})
  await wait(host,{button:'開始',animal:12})
  await click(host,'開始')
  await wait(guests[0],{page:'Game',round:2})
  await field(host,2)
  await click(host,'關閉房間')
  await wait(host,{page:'Exit'})
  await click(host,'繼續')
  await wait(host,{page:'Game'})
  await click(guests[0],'離開房間')
  await wait(guests[0],{page:'Exit'})
  await click(guests[0],'離開房間')
  await wait(guests[0],{page:'Home'})
  await wait(host,{page:'Winner',winner:1})
  if(count===2){
    await click(host,'回房間')
    await wait(host,{page:'Waiting',members:1})
    await join(guests[0],code)
    await tab(host,false)
    await wait(host,{page:'Waiting',members:2,picked:1,button:'選藍貓'})
    assert(!(await state(host)).buttons.includes('開始'))
  }
  await click(host,'關閉房間')
  await wait(host,{page:'Home'})
  if(count===2){
    const guest=guests[0]
    await guest.waitForFunction(()=>document.querySelector('#access').dataset.notice==='房間已關閉',null,{timeout:70000})
    await photo(guest,'closed')
    await click(guest,'再試一次')
    // 先等畫面離開上一個錯誤狀態，再判斷這次重新連線的結果。
    await guest.waitForFunction(()=>!document.querySelector('#access').dataset.notice)
    await wait(guest,{button:'開房'})
    await click(guest,'主畫面')
    await wait(guest,{page:'Home'})
    console.log('離開後重加、房主關房與重新連線通過')
  }
  if(idle) {
    assert(await host.evaluate(()=>!wakeLock))
    assert(await guests[0].evaluate(()=>!wakeLock))
    console.log('房主及加入者離開後解除防休眠通過')
  }
  await click(host,'單機')
  await wait(host,{page:'Animals',animal:1})
  await click(host,'開始')
  await wait(host,{page:'Game',level:1,stars:0,seat:0,started:false})
  console.log('勝負同步、同房再開、依剩餘兩人重排、離開與單機進度隔離通過')
  assert.deepEqual(errors,[])
}
;(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'chrome',args:[
    '--enable-unsafe-swiftshader','--disable-background-timer-throttling',
    '--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'
  ]})
  try {await test(browser)}
  catch(e) {
    for(const p of players){
      try {console.error(await state(p))} catch{}
    }
    if(players.length) await photo(players[0],'error').catch(()=>{})
    throw e
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
