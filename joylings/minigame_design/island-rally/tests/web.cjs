const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const checkColors=require('./board-colors.cjs')
const fs=require('node:fs')
const base=process.env.ISLAND_URL || 'http://127.0.0.1:18139/'
const out=path.resolve(__dirname,'../artifacts/test')
fs.mkdirSync(out,{recursive:true})
const problems=[]

async function setup(browser,phone) {
  const page=await browser.newPage(phone?{
    isMobile:true,hasTouch:true,deviceScaleFactor:2, viewport:{width:375,height:812}
  }:{viewport:{width:1280,height:800}})
  page.on('pageerror',e=>problems.push(String(e)))
  page.on('console',msg=>{
    if(msg.type()==='error'|| /(?:Exception|NullReference|Assertion failed)/.test(msg.text()))
      problems.push(msg.text().slice(0,320))
  })
  page.on('websocket',()=>problems.push('單機不應加入網路房間'))
  page.on('request',r=>{ if(/^https?:/.test(r.url()) && new URL(r.url()).origin!==new URL(base).origin)
    problems.push('非本機連線 '+r.url()) })
  page.setDefaultTimeout(15000)
  const wait=ms=>page.waitForTimeout(ms)
  const ready=async()=>{
    await page.waitForSelector('#access[data-page="Home"] button',{state:'attached',timeout:45000})
    assert.equal(await page.title(),'小戰略')
    assert.deepEqual((await view()).buttons.map(b=>b.name),['單機','連線'])
    await snapshot(phone?'home-phone':'home')
    await hit(/^單機$/)
    await match('Animals')
    assert.equal((await view()).buttons.filter(b=>b.name.startsWith('選')).length,5)
    await snapshot(phone?'animals-phone':'animals')
    await hit(/^開始$/)
    await match('Game')
  }
  const snapshot=async name=>{await wait(180);await page.screenshot({path:path.join(out,name+'.png')})}
  const view=()=>page.locator('#access').evaluate(e=>({
    ...e.dataset, buttons:[...e.children].map(c=>{
      const r=c.getBoundingClientRect()
      return {name:c.ariaLabel,x:r.x+r.width/2,y:r.y+r.height/2,w:r.width,h:r.height}
    })
  }))
  const match=async (pageName,level)=>page.waitForFunction(([p,l])=>{
    const s=document.querySelector('#access').dataset
    return s.page===p && (!l || Number(s.level)===l)
  },[pageName,level])
  const tap=async p=>{
    if(phone) await page.touchscreen.tap(p.x,p.y)
    else await page.mouse.click(p.x,p.y,{delay:75})
    await wait(160)
  }
  const hit=async re=>{
    const button=(await view()).buttons.find(b=>re.test(b.name))
    assert(button,'缺少按鈕 '+re)
    await tap(button)
  }
  const drag=async (a,b)=>{
    if(phone) {
      const session=await page.context().newCDPSession(page)
      const touch=(type,p)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:p?[{x:p.x,y:p.y}]:[]})
      await touch('touchStart',a)
      await wait(110)
      await touch('touchMove',{x:(a.x+b.x)/2,y:(a.y+b.y)/2})
      await wait(100)
      await touch('touchMove',b)
      await wait(120)
      await touch('touchEnd')
      await session.detach()
    } else {
      await page.mouse.move(a.x,a.y)
      await page.mouse.down()
      await wait(110)
      await page.mouse.move(b.x,b.y,{steps:10})
      await wait(150)
      await page.mouse.up()
    }
    await wait(250)
  }
  await page.goto(base)
  await ready()
  await wait(350)
  return {page,wait,ready,view,snapshot,match,tap,hit,drag}
}

async function desktop(browser) {
  const {page,wait,ready,view,snapshot,match,tap,hit,drag}=await setup(browser,false)
  await snapshot('first')
  let first=await view()
  assert.equal(first.level,'1')
  assert.equal(first.stars,'0')
  assert.equal(first.started,'false')
  await page.getByRole('button',{name:'暫停'}).press('Enter')
  await match('Pause')
  await page.getByRole('button',{name:'繼續'}).press('Enter')
  await match('Game')
  await tap(first.buttons[3])
  assert.match((await view()).buttons[3].name,/已選取/)
  await tap(first.buttons[3])
  assert.doesNotMatch((await view()).buttons[3].name,/已選取/)
  await drag(first.buttons[3],{x:4,y:495})
  assert.equal((await view()).started,'false')
  await drag(first.buttons[3],first.buttons[4])
  assert.equal((await view()).started,'true')
  assert(Number((await view()).cooldown)>0)
  // 先暫停再截圖，避免大量連線測試時截圖耗時超過一秒冷卻。
  await hit(/暫停/)
  await match('Pause')
  const frozen=(await view()).cooldown
  assert(Number(frozen)>0,'派兵後顯示冷卻')
  await wait(1050)
  assert.equal((await view()).cooldown,frozen,'暫停時冷卻停住')
  await snapshot('pause')
  await hit(/繼續/)
  await match('Game')
  await page.waitForFunction(()=>document.querySelector('#access').dataset.cooldown==='0')
  assert.equal(await page.locator('#cooldown').getAttribute('aria-valuetext'),'可以派兵')
  await hit(/暫停/)
  await match('Pause')
  await hit(/^主畫面$/)
  await match('Home')
  await hit(/^單機$/)
  await match('Animals')
  await hit(/^開始$/)
  await match('Game',1)
  await hit(/暫停/)
  await match('Pause')
  await hit(/關閉音效/)
  await hit(/開啟音效/)
  await hit(/繼續/)
  await match('Game')
  await hit(/重來/)
  assert.equal((await view()).started,'false')
  await hit(/選關/)
  await match('Levels')
  await snapshot('levels')
  await hit(/返回/)
  for(let level=10;level>=1;level--){
    await hit(/選關/)
    await match('Levels')
    await hit(new RegExp('^第'+level+'關'))
    await match('Game',level)
    const {buttons}=await view()
    assert.equal(buttons.length,3+[4,5,6,7,8,9,10,11,12,14][level-1])
    assert.equal(buttons.filter(b=>b.name.startsWith('藍貓')).length,1)
    await checkColors(page,buttons.slice(3))
    await snapshot('stage-'+level)
    if(level===10) {
      await drag(buttons[3],buttons[12])
      await match('Loss')
      await snapshot('loss')
      await hit(/再試一次/)
      await match('Game',10)
      assert.equal((await view()).started,'false')
      assert.equal((await view()).stars,'0')
    } else if(level>1){
      await drag(buttons[3],buttons[4])
      assert.equal((await view()).started,'true', '關卡 '+level)
      if(level===2) await snapshot('moving')
    }
  }
  console.log('滑鼠選取、取消、暫停、重來、失敗後重試、10 關選單與派兵通過')
  // 看畫面選擇有把握佔領的地區，經由兩次點選過關。
  for(let step=0;step<68;step++){
    const state=await view()
    if(state.page==='Win') break
    assert.equal(state.page,'Game')
    const places=state.buttons.slice(3).map(b=>({...b,n:Number(b.name.split(' ')[1]),us:b.name.startsWith('藍貓')}))
    const a=places.filter(p=>p.us).sort((a,b)=>b.n-a.n)[0]
    const z=places.filter(p=>!p.us).sort((a,b)=>a.n-b.n)[0]
    if(a&&z&&a.n>z.n+(z.name.startsWith('空地')?2:5)){
      await tap(a)
      await tap(z)
      await wait(1600)
    } else await wait(650)
  }
  await match('Win')
  await snapshot('win')
  assert.equal((await view()).stars,'1')
  await hit(/下一關/)
  await match('Game',2)
  await wait(850)
  await page.reload()
  await ready()
  await match('Game',2)
  assert.equal((await view()).stars,'1')
  console.log('通關、下一關與重新載入後記錄通過')
  await page.close()
}

async function animals(browser) {
  const {page,view,match,hit,drag,snapshot,wait}=await setup(browser,false)
  const names=['藍貓','紅兔','紫狗','橘獅','綠蛇','粉豬','青企鵝','棕熊','灰鼠','靛牛','橙虎','翠龍','栗馬','黃羊','桃猴','朱雞']
  const friends=[1,3,8,4,7], signs=[9,10,11,2,12,5,13,14,15,16,3,6]
  for(const [i,name] of names.entries()){
    await hit(/^暫停$/)
    await hit(/^主畫面$/)
    await hit(/^單機$/)
    await match('Animals')
    const zodiac=!friends.includes(i+1)
    await hit(zodiac?/^十二生肖$/:/^動物$/)
    const options=(await view()).buttons.filter(b=>b.name.startsWith('選')).map(b=>b.name.slice(1))
    assert.deepEqual(options,(zodiac?signs:friends).map(id=>names[id-1]))
    await hit(new RegExp('^選'+name+'$'))
    assert.equal((await view()).animal,String(i+1))
    if(i===1) await snapshot('animals-rabbit')
    if(i===11) await snapshot('animals-dragon')
    await hit(/^開始$/)
    await match('Game')
    const game=await view()
    assert(game.buttons[3].name.startsWith(name))
    assert(!game.buttons[6].name.startsWith(name))
    await checkColors(page,game.buttons.slice(3))
    if(i===1) await snapshot('rabbit-tutorial')
    await drag(game.buttons[3],game.buttons[6])
    assert(Number((await view()).cooldown)>0)
    await page.screenshot({path:path.join(out,'badge-'+(i+1)+'.png')})
    if(i===1) {
      await snapshot('clock-turn')
      await wait(810)
      assert.equal((await view()).cooldown,'0')
      await snapshot('clock-ready')
    }
    await hit(/^重來$/)
    assert((await view()).buttons[3].name.startsWith(name))
  }
  await page.reload()
  await match('Home')
  await hit(/^單機$/)
  await match('Animals')
  assert.equal((await view()).animal,'16')
  assert.equal((await view()).zodiac,'true')
  await hit(/^開始$/)
  await hit(/選關/)
  await hit(/^第10關/)
  await match('Game',10)
  const final=await view()
  assert(final.buttons[3].name.startsWith('朱雞'))
  await checkColors(page,final.buttons.slice(3))
  console.log('兩組共 16 種單機動物、地盤配色、派兵、冷卻、重來、換關和儲存選擇通過')
  await page.close()
}

async function phone(browser) {
  const {page,wait,view,snapshot,match,hit,tap,drag}=await setup(browser,true)
  const first=await view()
  assert.equal(first.stars,'0')
  await snapshot('touch')
  await drag(first.buttons[3],first.buttons[4])
  assert.equal((await view()).started,'true','觸控拖曳')
  await wait(2200)
  await snapshot('touch-arrived')
  assert.match((await view()).buttons[4].name,/藍貓/)
  await hit(/重來/)
  await tap(first.buttons[3])
  await tap(first.buttons[4])
  assert.equal((await view()).started,'true','觸控點選')
  await hit(/選關/)
  await match('Levels')
  await snapshot('phone-menu')
  await hit(/^第10關/)
  await match('Game',10)
  for(const [width,height] of [[375,812],[320,568],[360,720],[812,375],[640,320],[768,1024]]) {
    await page.setViewportSize({width,height})
    await wait(450)
    const {buttons}=await view()
    assert.equal(buttons.length,17)
    buttons.forEach((b,i)=>{
      assert(b.x>=b.w/2-1 && b.x<=width-b.w/2+1 && b.y>=b.h/2-1 && b.y<=height-b.h/2+1,JSON.stringify(b))
      assert(b.h>=47)
      if (i>=3) for (const other of buttons.slice(3,i))
        assert(Math.hypot(other.x-b.x,other.y-b.y)>=b.w*.94,'數字重疊 '+width)
    })
    await checkColors(page,buttons.slice(3))
    await snapshot('touch-'+width+'x'+height)
    await hit(/選關/)
    await match('Levels')
    await hit(/返回/)
    await match('Game',10)
  }
  console.log('觸控拖曳、點選、手機與平板尺寸通過')
  await page.close()
}

async function fit(browser) {
  const {page,wait,view,match,snapshot}=await setup(browser,false)
  const click=async(name,next)=>{
    await page.getByRole('button',{name}).evaluate(b=>b.click())
    await match(next)
  }
  const sizes=[[320,320],[280,653],[480,320],[568,320],[653,280],[360,800],[720,720],
    [768,1024],[1024,768],[1366,768],[1920,1080],[2560,1080],[3840,2160]]
  const resize=async(width,height)=>{
    await page.setViewportSize({width,height})
    await page.waitForFunction(([w,h])=>{
      const c=document.querySelector('canvas')
      return c.width===w && c.height===h
    },[width,height])
    await wait(240)
  }
  const check=async()=>{
    const {width,height}=page.viewportSize()
    const {buttons,page:screen}=await view()
    const label=screen+' '+width+'x'+height
    for(const [i,b] of buttons.entries()){
      assert(b.x-b.w/2>=-1 && b.x+b.w/2<=width+1 && b.y-b.h/2>=-1 && b.y+b.h/2<=height+1,label+' '+b.name)
      if(Math.min(width,height)>=300) assert(b.h>=47,label+' '+b.name)
      for(const [j,a] of buttons.slice(0,i).entries()){
        const dx=Math.abs(a.x-b.x), dy=Math.abs(a.y-b.y)
        const clear=screen==='Game' && j>=3 ?
          Math.hypot(dx,dy)>=Math.min(a.h,b.h)*.85 :
          dx>=(a.w+b.w)/2-1 || dy>=(a.h+b.h)/2-1
        assert(clear,label+' 重疊 '+a.name+' '+b.name)
      }
    }
  }
  await click(/^暫停$/,'Pause')
  await click(/^主畫面$/,'Home')
  for(const [w,h] of [[320,320],[653,280],[2560,1080],[320,568]]){
    await resize(w,h)
    await check()
    await snapshot('fit-home-'+w+'x'+h)
  }
  await click(/^單機$/,'Animals')
  for(const [width,height] of sizes){
    await resize(width,height)
    await check()
    if(width===320 || width===480) await snapshot('animals-'+width+'x'+height)
    await click(/^十二生肖$/,'Animals')
    await page.waitForSelector('#access[data-zodiac="true"]',{state:'attached'})
    await check()
    if([280,320,360,480,768].includes(width)) await snapshot('signs-'+width+'x'+height)
    await click(/^動物$/,'Animals')
    await page.waitForSelector('#access[data-zodiac="false"]',{state:'attached'})
  }
  await click(/^開始$/,'Game')
  await click(/選關/,'Levels')
  await click(/^第10關/,'Game')
  for(const [width,height] of sizes){
    await resize(width,height)
    await check()
    await checkColors(page,(await view()).buttons.slice(3))
    await snapshot('fit-game-'+width+'x'+height)
    await click(/選關/,'Levels')
    await check()
    await click(/返回/,'Game')
    await click(/^暫停$/,'Pause')
    await check()
    await click(/^繼續$/,'Game')
  }
  // 模擬瀏海和底部系統手勢保留區，確認圖示及點選區一起移動。
  await resize(812,375)
  await page.evaluate(()=>{document.body.style.padding='6px 44px 21px 44px'})
  await page.waitForFunction(()=>document.querySelector('canvas').width===724)
  await wait(350)
  await checkColors(page,(await view()).buttons.slice(3))
  await snapshot('fit-safe-area')
  await page.mouse.click((await view()).buttons[3].x,(await view()).buttons[3].y,{delay:90})
  await wait(200)
  assert.match((await view()).buttons[3].name,/已選取/)
  console.log(sizes.length+' 種尺寸的介面、地盤與觸控座標檢查通過')
  await page.close()
}

;(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'chrome',args:['--enable-unsafe-swiftshader']})
  try {
    if(process.argv[2]==='fit') await fit(browser)
    else if(process.argv[2]==='animals') await animals(browser)
    else {
      if(process.argv[2]!=='phone') await desktop(browser)
      if(process.argv[2]!=='desktop') await phone(browser)
    }
    assert.deepEqual(problems,[])
  } finally {
    if(problems.length) console.error(problems.slice(0,4))
    await browser.close()
  }
})().catch(e=>{console.error(e);process.exitCode=1})
