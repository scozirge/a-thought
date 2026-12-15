/* 取用「山林色塊」原稿，與手繪標題、圖示和字元一起打成 Unity 離線圖集。 */
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require('playwright')
const out = path.resolve(__dirname, '../unity-game/Assets/Resources')
const original = path.resolve(__dirname, '../design/doodle/03-grove.png')

async function draw({source,faces}) {
  const items = []
  const art = new Image()
  art.src = source
  await art.decode()
  if (art.width!==1536 || art.height!==1024) throw Error('請使用 1536 × 1024 山林色塊原稿')

  // 只讓從畫框外緣連通的白底透明，保留貓熊的臉、企鵝的肚子和青蛙的眼白。
  function frame(name, [left,top,right,bottom], badge) {
    const w=right-left,h=bottom-top
    const cut=document.createElement('canvas')
    cut.width=w
    cut.height=h
    const ctx=cut.getContext('2d')
    ctx.drawImage(art,left,top,w,h,0,0,w,h)
    const image=ctx.getImageData(0,0,w,h)
    const data=image.data
    const queue=[]
    function visit(p) {
      const i=p*4
      if (data[i+3] && Math.min(data[i],data[i+1],data[i+2])>=222) {
        data[i+3]=0
        queue.push(p)
      }
    }
    for(let i=0;i<w;i++) { visit(i); visit(w*(h-1)+i) }
    for(let j=0;j<h;j++) { visit(j*w); visit((j+1)*w-1) }
    while(queue.length) {
      const p=queue.pop()
      if(p%w) visit(p-1)
      if(p%w!==w-1) visit(p+1)
      if(p>=w) visit(p-w)
      if(p+w<w*h) visit(p+w)
    }
    ctx.putImageData(image,0,0)
    if(!badge) { items.push({name,w,h,canvas:cut}); return }

    portrait(name,cut)
  }

  // 所有角色沿用原稿的比例和米白邊，疊到自己的領地上仍看得清楚。
  function portrait(name,cut) {
    const {width:w,height:h}=cut
    const canvas=document.createElement('canvas')
    canvas.width=240
    canvas.height=196
    const target=canvas.getContext('2d')
    const s=Math.min(222/w,178/h)
    const paint=(x,y)=>target.drawImage(cut,(240-w*s)/2+x,(196-h*s)/2+y,w*s,h*s)
    for(let i=0;i<16;i++) paint(6*Math.cos(i*Math.PI/8),6*Math.sin(i*Math.PI/8))
    target.globalCompositeOperation='source-in'
    target.fillStyle='#fffaf0'
    target.fillRect(0,0,240,196)
    target.globalCompositeOperation='source-over'
    paint(0,0)
    items.push({name,w:240,h:196,canvas})
  }
  frame('grove',[27,179,881,930],false)
  const animals={
    1:[946,74,1206,280],2:[1249,28,1473,286],4:[1212,302,1503,556],
    6:[1229,581,1498,757],7:[924,813,1197,1002],8:[1227,796,1490,1001]
  }
  for(const [id,bounds] of Object.entries(animals)) frame('animal'+id,bounds,true)
  for(const [id,body] of Object.entries(faces)){
    const head=new Image()
    head.src='data:image/svg+xml,'+encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="294" viewBox="0 0 120 98">
      <g stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>`)
    await head.decode()
    portrait('animal'+id,head)
  }

  const ink = '#1c4d2c', sun = '#ffcd67', orange = '#ee7739', paper = '#fffaf0'
  const add = (name,w,h,body,scale=2) => items.push({name,w:w*scale,h:h*scale,svg:
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w*scale}" height="${h*scale}">
    <g stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>`})
  const path = (d,c,stroke='none',s=1) => `<path d="${d}" fill="${c}" stroke="${stroke}" stroke-width="${s}"/>`
  const line = (d,c,s) => path(d,'none',c,s)

  const logo=`<g transform="translate(9 16) rotate(-4 155 60)">
    <g fill="none" stroke="#1c4d2c" stroke-width="9.6">
    <path stroke-width="13.6" d="M19 39Q14 57 4 68M42 10Q43 47 42 80Q41 93 25 84M65 38L81 63"/>
    <g transform="translate(91 1) rotate(2 50 51)">
      <path d="M3 9L23 8L22 25L5 26ZM35 9L56 7L55 24L35 25Z"/>
      <path d="M5 38L54 36L53 67L7 69ZM8 54L52 51M30 38Q29 66 30 96M0 82L57 79"/>
      <path stroke-width="10.6" d="M62 39L101 31M69 5Q70 68 95 91Q99 94 102 76M94 49Q83 77 60 90M87 10L95 17"/>
    </g>
    <g transform="translate(204 0) rotate(-3 42 51)">
      <path d="M3 26L38 24L36 83L4 85ZM20 28L20 82M4 56L37 53"/>
      <path stroke-width="10.6" d="M66 5Q60 21 46 34M60 17L94 15Q77 46 45 56M55 29Q73 48 103 53M56 65L94 63L92 92L57 93Z"/>
    </g>
  </g>
  <path fill="none" stroke="#ee7739" stroke-width="6.5" d="M97 113Q140 119 192 111"/>
  </g>`
  add('title',328,142,logo)
  add('pill',270,68,path('M43 6C99 1 178 2 233 6C279 10 278 55 234 62C183 68 80 66 36 61C-12 56 -5 12 43 6Z','white'))
  const person='M15 3C24 3 24 17 15 17C5 17 6 3 15 3ZM2 32C3 18 25 17 28 32Z'
  add('solo',40,36,'<g transform="translate(5 0)">'+line(person,'white',3.5)+'</g>',4)
  add('group',40,36,line(person+'M25 5C37 1 39 18 26 17M27 22Q37 22 38 32','white',3.5),4)

  const circle='M24 2C52 1 54 45 25 46C-4 48 -6 3 24 2Z'
  const star='M22 5Q24 1 27 6L32 17L44 19Q48 20 44 24L35 32L36 43Q36 47 32 45L23 39L12 44Q8 46 9 41L11 30L3 21Q1 18 5 17L17 16Z'
  const btn=(name,body)=>add(name,48,48,body,3)
  btn('disc',path(circle,'white'))
  btn('ring',line('M30 4C13 -1 -5 19 8 36C20 52 47 42 44 21Q42 9 29 7','white',4))
  btn('star',path(star,'white'))
  btn('spark',path('M22 3Q24 -1 26 3C27 17 31 20 45 22Q49 24 45 26C32 27 28 32 26 45Q24 49 22 45C20 31 17 28 3 26Q-1 24 3 22C17 20 20 17 22 3Z','white'))
  btn('pause',line('M15 7L14 41M33 8Q35 24 33 41',ink,9))
  btn('restart',line('M10 18C14 1 42 4 42 25C42 45 15 49 7 31M6 6L8 20L21 16',ink,5.8))
  btn('close',line('M8 7Q24 26 39 40M40 6Q22 26 8 40',ink,6.4))
  btn('home',line('M4 22L24 5L44 21M10 20L10 42L20 42L20 29L29 29L29 42L39 41L38 19',ink,5))
  btn('menu',[0,1,2,3].map(i=>`<g transform="translate(${4+i%2*22} ${4+(i>>1)*22})">`+path('M1 2L17 1L18 17L2 18Z',ink)+'</g>').join(''))
  btn('check',line('M6 25L18 38Q27 23 42 9','white',7))
  btn('play',path('M12 5Q13 2 17 5L41 21Q45 24 41 27L15 44Q10 46 11 40Z','white'))
  btn('next',line('M15 6L34 23L15 42','white',7))
  const horn=path('M3 16L11 16L22 6Q25 4 25 8L25 40Q25 45 21 42L11 32L3 32Z',ink)
  btn('sound',horn+line('M31 16Q38 24 31 33M38 9Q50 24 38 39',ink,4))
  btn('silent',horn+line('M31 18L43 30M43 18L31 30',ink,4))
  add('hand',84,96,path('M32 90C23 75 5 53 7 46Q9 37 19 44L27 51L13 16C9 4 22 0 27 11L39 38Q42 25 54 34Q61 30 68 39Q76 39 78 50Q81 65 71 83Z',paper,ink,4)
    +line('M42 82L63 78',sun,7),3)
  add('cup',100,100,line('M26 18H8Q9 50 36 49M74 18H92Q91 50 63 49',orange,8)
    +line('M50 62L49 87M29 90L70 89',ink,9)
    +path('M19 9Q50 5 81 10C81 43 74 69 50 69C26 69 19 41 19 9Z',sun)
    +'<g transform="translate(31 16) scale(.8)">'+path(star,orange)+'</g>',3)

  // 倒數時，分針繞錶面中央一圈。就緒時換成勾勾。
  btn('clock',path('M24 4C50 3 52 43 25 44C-2 45 -3 5 24 4Z','none','white',4.5)
      +line('M24 5V9M43 24H39M24 43V39M5 24H9','white',3.2))
  btn('needle',line('M24 24V12','white',4.5)+path('M24 20a4 4 0 1 1 0 8a4 4 0 1 1 0-8','white'))
  add('slash',10,24,line('M8 3L2 21','white',2.7),3)

  // 徽章以輪廓和留白為主，讓小尺寸也能區分。沿用地盤的深色隊色。
  const badge=(id,c,d,detail='')=>add('badge'+id,48,48,path(d,c,paper,4)+detail)
  const eyes=(x,y,gap,r,c=paper)=>[x-gap,x+gap].map(cx=>
    `<circle cx="${cx}" cy="${y}" r="${r}" fill="${c}"/>`).join('')
  // 貓耳、兔耳、狗耳、獅子鬃毛、蛇信、豬鼻、企鵝喙、熊掌。
  badge(1,'#2971db','M4 29L8 8Q9 4 12 7L21 14H28L37 6Q40 4 41 10L44 30C43 45 5 46 4 29Z',eyes(24,26,8,3.2))
  badge(2,'#d94337','M12 24C-2 -1 19 -7 21 20H27C29 -7 50 -1 36 24C54 50 -6 50 12 24Z',eyes(24,31,6,2.7))
  badge(3,'#7942bf','M10 31C0 38 0 17 10 12Q24 5 37 12C48 16 48 37 38 31C35 47 13 47 10 31Z',
    eyes(24,23,7,2.5)+path('M18 29Q24 26 30 29Q24 41 18 29Z',paper))
  badge(4,'#c8760b','M16 9Q23 -3 32 9Q47 6 41 20Q52 30 39 35Q36 49 24 41Q11 49 9 35Q-3 28 7 19Q3 6 16 9Z',
    path('M24 14a10 10 0 1 1 0 20a10 10 0 1 1 0-20',paper)+eyes(24,24,4,2.6,'#c8760b'))
  badge(5,'#288244','M18 27C-4 21 6 4 22 6C44 4 49 25 30 28Q47 30 42 41Q25 45 7 40Q1 33 18 27Z',
    eyes(24,16,8,3)+line('M24 22L24 29L19 33M24 29L29 33',paper,3))
  badge(6,'#d03488','M4 24C4 1 44 1 44 24C44 47 4 47 4 24Z',line('M17 19V29M31 19V29',paper,6))
  badge(7,'#007f88','M4 38Q5 5 24 5Q44 6 44 38Q25 46 4 38Z',
    path('M11 34Q11 12 24 23Q37 12 37 34Q23 39 11 34Z',paper)+path('M17 25L31 25L24 33Z','#d98b12'))
  badge(8,'#875437','M7 33Q8 27 18 21Q24 17 30 21Q40 26 41 33Q41 44 30 41Q24 39 18 41Q7 43 7 33Z',
    [0,1,2].map(i=>`<circle cx="${10+i*14}" cy="${i===1?10:16}" r="6.5" fill="#875437" stroke="${paper}" stroke-width="3"/>`).join(''))
  badge(9,'#52687e','M13 24C-7 22 6 -3 19 12H29C42 -2 54 21 35 24C48 43 3 51 13 24Z',
    eyes(24,26,6,2.6)+eyes(24,33,0,3))
  badge(10,'#4a50b3','M9 23Q-3 15 9 4Q8 15 21 11H28Q41 13 40 4Q50 19 39 23Q42 45 25 43Q4 43 9 23Z',
    eyes(24,20,8,2.5)+path('M13 32C13 24 35 24 35 32C35 41 13 41 13 32Z',paper)+eyes(24,32,4,2,'#4a50b3'))
  badge(11,'#d8670e','M7 18C0 9 14 2 18 10H29C37 3 49 10 41 19C54 50 -6 50 7 18Z',
    line('M15 12L17 18M24 9L24 17M33 12L31 18M8 26L14 28M40 26L34 28',paper,3.8)+eyes(24,27,5,2.5))
  badge(12,'#00845c','M12 21L6 9L17 13L20 4L27 12L39 5L36 17L44 16Q42 25 38 25Q44 43 23 43Q1 40 10 25L4 19Z',
    line('M15 20L20 23M33 20L28 23',paper,4)+eyes(24,33,5,2.6))
  badge(13,'#964732','M12 20L10 4L19 11L30 10L39 4L36 21Q44 42 25 44Q4 43 12 20Z',
    eyes(24,21,7,2.7)+line('M24 12V24M20 33L20 35M28 33L28 35',paper,3.7))
  badge(14,'#97700b','M10 13Q13 2 21 9Q28 0 35 10Q44 9 43 21L38 31Q24 53 10 31Q-5 17 10 13Z',
    path('M11 20Q17 13 24 20Q30 14 37 20L31 32Q24 43 17 32Z',paper)+eyes(24,25,6,2.5,'#97700b'))
  badge(15,'#b63186','M10 18Q22 -2 38 18C50 15 48 32 37 30C35 47 12 47 11 31C0 33 -1 15 10 18Z',
    path('M24 20C11 11 8 28 24 37C40 28 37 11 24 20Z',paper)+eyes(24,25,6,2.5,'#b63186'))
  badge(16,'#b5282a','M9 22L9 11L17 13Q17 0 25 6Q30 2 34 11L41 9L39 23C50 49 -4 50 9 22Z',
    eyes(24,22,7,2.5)+path('M17 29L24 26L31 29L24 36Z',paper))
  const glyphs = '0123456789第關選從小貓拖到別區過了再試一次全部暫停繼續下完美戰略單機連線開房加入人你等待主始號離再局回間中已關閉找不到失敗滿經斷觀贏返回頁更多平手結束退出嗎動物大家好十二生肖'
  for(const ch of new Set(glyphs)){
    const digit = /[0-9]/.test(ch)
    items.push({name:ch, w:digit ? 72 : 108, h:112, digit})
  }
  const icon=document.createElement('canvas')
  icon.width=icon.height=256
  icon.getContext('2d').drawImage(items.find(i=>i.name==='animal1').canvas,8,30)
  const sheet=document.createElement('canvas')
  sheet.width=2048
  sheet.height=2048
  const ctx=sheet.getContext('2d')
  const frames=[]
  // 先放最高的合照，右側的剩餘空間可以排多行小圖。
  const cover=items.shift()
  ctx.drawImage(cover.canvas,3,3)
  frames.push({name:cover.name,x:3,y:3,w:cover.w,h:cover.h})
  let x=cover.w+9,y=3,row=0
  for (const i of items.sort((a,b)=>b.h-a.h)){
    if(x+i.w>sheet.width-3){y+=row+6; x=y<cover.h+9?cover.w+9:3; row=0}
    if(y+i.h>sheet.height-3) throw Error('圖集已滿')
    if(i.canvas){
      ctx.drawImage(i.canvas,x,y)
    } else if(i.svg){
      const img=new Image()
      img.src='data:image/svg+xml,'+encodeURIComponent(i.svg)
      await img.decode()
      ctx.drawImage(img,x,y)
    } else {
      ctx.font=i.digit?'bold 91px "Arial Rounded MT Bold",Arial':'bold 88px "Microsoft JhengHei",sans-serif'
      ctx.textAlign='center'
      ctx.textBaseline='alphabetic'
      ctx.fillStyle=ctx.strokeStyle='white'
      ctx.lineJoin='round'
      ctx.lineWidth=i.digit?3:2
      const m=ctx.measureText(i.name)
      const by=y+56+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2
      ctx.strokeText(i.name,x+i.w/2,by)
      ctx.fillText(i.name,x+i.w/2,by)
    }
    frames.push({name:i.name,x,y,w:i.w,h:i.h})
    row=Math.max(row,i.h)
    x+=i.w+6
  }
  return {frames, png:sheet.toDataURL().split(',')[1], icon:icon.toDataURL().split(',')[1]}
}

;(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'chrome'})
  try {
    const page=await browser.newPage()
    const {frames,png,icon}=await page.evaluate(draw,{
      source:'data:image/png;base64,'+fs.readFileSync(original,'base64'),
      faces:require('./animals.cjs')
    })
    fs.mkdirSync(out,{recursive:true})
    fs.writeFileSync(path.join(out,'../Island/Editor/Cat.png'),Buffer.from(icon,'base64'))
    fs.writeFileSync(path.join(out,'art.png'),Buffer.from(png,'base64'))
    fs.writeFileSync(path.join(out,'frames.json'),JSON.stringify({frames},null,2)+'\n')
  } finally { await browser.close() }
})().catch(error=>{console.error(error);process.exitCode=1})
