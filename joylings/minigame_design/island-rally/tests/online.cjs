// 建立真正的課堂房間，只加入這次測試所開的房號。
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const base = process.env.ISLAND_URL || 'http://127.0.0.1:18139/'
const out = path.resolve(__dirname,'../artifacts/test')
const count = Number(process.argv[2] || 2)
assert(Number.isInteger(count) && count>=2 && count<=8)
fs.mkdirSync(out,{recursive:true})
const players = []
const touchPages = new WeakSet()
const errors = []
const teams = ['藍貓','紅兔','紫貓熊','橘獅','綠蛙','粉豬','青企鵝','棕熊']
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
    if(msg.type()==='error' || /Exception|Assertion failed/.test(msg.text())) {
      const text=msg.text().slice(0,260).replace(/[a-f0-9-]{32,}/gi,'[id]')
      if(errors.length<8) console.error(index,text)
      errors.push(index+' '+text)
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
    return {x:b.x+b.width/2,y:b.y+b.height/2,w:b.width,h:b.height}
  }))
  const {width,height}=p.viewportSize()
  for(const [i,b] of points.entries()) {
    assert(b.w>=48 && b.x>b.w/2 && b.x<width-b.w/2 && b.y>b.h*.96 && b.y<height-b.h/2)
    for (const a of points.slice(0,i)) {
      assert(Math.hypot(a.x-b.x,a.y-b.y)>=b.w*.98,'據點重疊')
    }
  }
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
  assert(roster[0].buttons.includes('開始'))
  await photo(host,'waiting')
  await photo(guests[0],'waiting-phone')
  await click(host,'開始')
  const boards=await Promise.all(group.map(p=>field(p,count)))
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
  await Promise.all(group.map(p=>p.waitForFunction(([n,animal])=>{
    const b=document.querySelector('#access').children
    return b[b.length-1].ariaLabel.startsWith('藍貓') && b[n+2].ariaLabel.startsWith(animal)
  },[count,teams[seat-1]],{timeout:40000})))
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
        if(b.startsWith('藍貓') && parseInt(b.split(' ')[1])>5)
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
  await wait(guests[0],{page:'Waiting',members:2})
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
    await wait(host,{page:'Waiting',members:2})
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
  await click(host,'單機')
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
