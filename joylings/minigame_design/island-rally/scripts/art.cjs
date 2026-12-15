/* 自繪的向量零件，用本機 Chromium 一次烘成透明圖集。遊戲本身不需要網路或字型。 */
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require('playwright')
const out = path.resolve(__dirname, '../unity-game/Assets/Resources')

async function draw() {
  const items = []
  const ink = '#163d62'
  const add = (name,w,h,body,scale=2) => items.push({name,w:w*scale,h:h*scale,svg:
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w*scale}" height="${h*scale}">
    <g stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>`})
  const path = (d,c,stroke='none',s=1) => `<path d="${d}" fill="${c}" stroke="${stroke}" stroke-width="${s}"/>`
  const line = (d,c,s) => path(d,'none',c,s)
  const dot = (x,y,r,c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`
  const oval = (x,y,w,h,c) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${c}"/>`
  const rect = (x,y,w,h,r,c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`
  const gradient = (a,b,id='g') => `<defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>`
  const star = 'M0 -10L3 -3.3 10 -3 4.5 2 6.3 9 0 5.5 -6.3 9 -4.5 2 -10 -3 -3 -3.3Z'
  const paints = [
    ['#fffef3','#fff0bc','#c59251','#e8c280'],
    ['#369eff','#1460ed','#103699','#124dcc'],
    ['#ff7769','#f83f51','#b3263e','#e62c46'],
    ['#b588ff','#8945e9','#6129a9','#703ad2'],
    ['#ffb940','#ff8014','#ba5415','#ea7115'],
    ['#84d857','#279441','#106642','#138444'],
    ['#ff89ca','#e22c9b','#982568','#b71f7c'],
    ['#3fe7e2','#008e9f','#005b7b','#007782'],
    ['#dda876','#9b583c','#5f3931','#8c4937']
  ]
  paints.forEach(([a,b,low,base],i)=>{
    add('base'+i,100,100, gradient(a,b) +
      oval(50,60,46,39,'#13344825')+dot(50,51,45,'#fffef3')+dot(50,52,41,low)+dot(50,48,41,base)+
      dot(50,46,39,'url(#g)')+line('M21 32Q31 13 54 14','#ffffff66',3.3)+
      line('M61 15L64 16','#ffffff77',3))
    if (!i) return
    add('orb'+i,32,34,oval(16,21,14,12,'#18365544')+dot(16,15,14,'#fffeeb')+dot(16,15,12,low)+
      dot(16,13,10.7,b)+dot(14,11,7.6,a)+dot(12,9,3.6,'white'))
  })
  // 讓耳朵和花紋在小尺寸也容易辨識，頭像外緣保留一圈白邊。
  const brown='#49303b', cream='#fff7e3'
  const face='M12 60Q12 23 50 23Q88 23 88 60Q88 90 50 90Q12 90 12 60Z'
  const pair = fn => fn(30)+fn(70)
  const eyes=pair(x=>oval(x,55,4.6,6,brown)+dot(x-1.3,53,1.5,'white'))
  const blush=pair(x=>oval(x+(x-50)*.18,66,6.8,3.7,'#ff8c98'))
  const smile=line('M41 66Q45 73 50 65Q55 73 59 66',brown,3)
  const nose=path('M46 60Q50 58 54 60L50 64Z',brown,brown,2)
  const roundEars=(fill,inner)=>[19,81].map(x=>
    dot(x,27,18,'white')+dot(x,27,14.6,brown)+dot(x,27,11.5,fill)+dot(x,27,7.5,inner)).join('')
  const head=(i,fill,ears,marks,mouth,shape=face)=>add('animal'+i,100,100,
    path(shape,fill,'white',11)+ears+path(shape,fill,brown,3.4)+marks+eyes+blush+mouth)
  head(1,'#ffbf57','',
    path('M16 33L19 21L30 30M84 33L81 21L70 30','#f48674')+
    path('M23 76Q22 62 43 61Q50 49 57 61Q78 62 77 76Q68 89 50 88Q30 88 23 76',cream)+
    line('M39 28L41 36M50 26V37M61 28L59 36','#de782d',5)+
    line('M18 60L9 58M18 67L9 70M82 60L91 58M82 67L91 70',brown,2.6),
    nose+smile,'M11 59L12 20Q13 9 22 13L39 25Q49 22 61 25L78 13Q87 9 88 20L89 59Q91 89 50 90Q9 89 11 59Z')
  head(2,'#fffcf5','',line('M32 34L27 17M68 34L73 17','#ffaab9',9),
    path('M46 60H54L50 64Z','#e86187','#e86187',2)+smile,
    'M13 61Q13 46 22 37Q10 10 24 7Q36 3 42 32H58Q64 3 76 7Q90 10 78 37Q87 46 87 61Q90 90 50 90Q10 90 13 61Z')
  head(3,'#fffdf8',roundEars('#37354b','#53485b'),
    pair(x=>oval(x,55,11.5,14,'#393649')),nose+line('M43 68Q50 75 57 68',brown,3.3))
  const mane='M31 17Q50 -5 69 17Q94 12 91 38Q106 56 89 68Q88 88 69 86Q51 102 31 86Q10 88 12 68Q-3 52 10 38Q7 12 31 17Z'
  add('animal4',100,100,path(mane,'#ed7835','white',8)+path(mane,'#ed7835',brown,3)+
    dot(26,32,10,'#ffce58')+dot(74,32,10,'#ffce58')+oval(50,54,31,29,'#ffce58')+
    eyes+oval(50,66,16,12,cream)+nose+smile+oval(50,33,7,3,'#fff1ae'))
  head(5,'#91e361','',oval(50,75,27,12,'#fffaca')+pair(x=>dot(x,40,12,cream)+dot(x,40,6,brown)+dot(x-2,38,2,'white')),
    path('M20 49H80V62H20Z','#91e361')+line('M37 61Q50 74 63 61',brown,4),
    'M10 61Q10 48 14 46Q9 20 28 19Q40 18 46 30H54Q60 18 72 19Q91 20 86 46Q90 48 90 61Q90 89 50 89Q10 89 10 61Z')
  head(6,'#ffc3c4',roundEars('#ffafa9','#ff7288'),'',
    oval(50,68,14,11,'#ff8791')+oval(45,68,2.3,4,'#95465a')+oval(55,68,2.3,4,'#95465a'))
  head(7,'#334967','',path('M17 63Q16 30 36 36Q43 36 50 48Q58 36 64 36Q84 30 83 63Q82 86 50 86Q18 86 17 63Z',cream)+
    line('M41 29L36 20M49 29V16M57 29L62 19','#334967',5),
    path('M39 62Q50 53 61 62L50 71Z','#ffb62e','#f3941d',2))
  head(8,'#bb7442',roundEars('#bb7442','#fbb682'),oval(50,67,16,13,'#ffe0ab')+
    pair(x=>oval(x,43,5,2.5,'#ffe0ab')),nose+smile)
  add('islet',360,144,oval(180,86,177,53,'#179ac562')+oval(180,77,172,51,'#e5fffe')+
    oval(180,71,162,49,'#edb65c')+oval(180,64,162,47,'#ffe08c')+oval(181,55,143,42,'#fff2b8')+
    oval(180,65,118,21,'#dfa95766')+oval(80,90,5,2,'#edb65c')+oval(93,94,4,1.8,'#edb65c')+
    oval(224,99,5,2,'#edb65c')+oval(242,98,7,2.5,'#edb65c'))
  add('palm',100,100,
    oval(50,84,41,9,'#a06d392f')+oval(44,81,20,7,'#76521b3b')+
    path('M42 83Q57 62 42 33L48 30Q66 54 58 82Q53 89 42 83','#a8582e')+
    path('M44 82Q57 62 42 34L45 33Q60 57 51 83','#f4ae51')+
    line('M51 71L57 70M52 61L58 60','#8a412f',2.5)+
    path('M45 35Q45 5 79 12Q73 15 71 21L65 19 66 23Q55 26 45 35','#148263')+
    path('M46 35Q60 18 84 28Q96 34 98 45L87 42 84 36 83 42Q67 36 47 38','#16885b')+
    path('M46 33Q65 19 83 28L94 38Q76 31 46 36','#81cf4a')+
    path('M47 33Q79 35 74 66L66 59 66 53 63 56 52 44Z','#13775d')+
    path('M47 33Q76 32 74 63Q69 49 47 33','#44b94d')+
    path('M46 33Q13 26 17 65L25 59 28 52 29 55Z','#20895c')+
    path('M46 33Q17 28 17 63Q24 46 46 33','#84d648')+
    path('M45 34Q21 29 2 42Q6 20 24 21Q38 21 45 34','#259b52')+
    path('M45 34Q26 8 4 37L17 30 21 26 21 30Q37 29 45 34','#a0db48')+
    path('M45 34Q22 21 32 2L41 13 44 22 46 16Q54 26 45 34','#4bbc49')+
    dot(44,39,5,'#b75c24')+dot(51,37,5,'#de7b23')+dot(43,37,3,'#f2ac3a'))
  add('bush',80,50,oval(38,40,35,6,'#94783f33')+
    dot(24,31,13,'#178962')+dot(47,24,20,'#137e69')+dot(42,20,17,'#47b855')+
    dot(21,28,11,'#81cd47')+dot(56,32,11,'#219459')+dot(55,28,10,'#69c848')+
    oval(39,12,8,5,'#a5dd49')+dot(17,24,5,'#c6e75d')+dot(54,24,4,'#b1e858'))
  add('stone',72,44,oval(36,36,33,6,'#81572f33')+
    path('M5 33L9 23 23 18 32 27 30 36 13 37Z','#bf8558')+
    path('M5 32L10 22 23 18 23 26 18 32Z','#ffdc91')+
    path('M26 32L34 9 50 4 62 11 68 30 53 38 35 36Z','#b38465')+
    path('M26 32L34 9 50 4 62 11 45 14 39 31Z','#fff2c8')+
    path('M39 31L45 14 62 11 65 23 52 31Z','#efbe82'))
  add('reef',80,50,oval(40,38,39,8,'#e4fff9')+oval(39,36,35,7,'#2987aa')+
    path('M9 34L17 10 37 5 50 17 55 33 32 39Z','#37688a')+
    path('M9 34L17 10 37 5 50 17 29 17 23 33Z','#6493aa')+
    path('M17 10L37 5 49 16 29 16Z','#a9c9c7')+
    path('M45 36L51 20 64 15 75 27 68 38Z','#37749a')+
    path('M45 36L51 20 64 15 75 26 57 27Z','#81adbd'))
  add('boat',88,96,oval(46,83,40,9,'#268caa88')+
    line('M5 83Q22 89 37 85T74 86','#d8fffe',3)+
    path('M8 67L82 62 69 79 28 82Z','#b45d32')+
    path('M8 67L82 62 77 68 16 73Z','#fff4cd')+
    line('M47 67V6','#73462d',4)+
    path('M43 17Q18 38 11 62L42 58Z','#ffffee')+
    path('M43 17Q29 42 32 60L43 58Z','#d5f2f4')+
    path('M51 26Q69 43 78 58L51 59Z','#ffbe39')+path('M51 26L62 58 51 59Z','#ff9541'))
  add('wave',64,22,line('M3 7Q10 17 18 8Q26 17 34 8Q42 17 50 8','white',4))
  add('gull',64,28,line('M5 6Q20 2 32 20Q41 4 59 6','#27758d55',5)+
    line('M5 3Q21 1 32 17Q45 1 59 3','white',4))
  add('spark',32,32,path('M16 1Q18 14 31 16Q18 18 16 31Q14 18 1 16Q14 14 16 1','white'))
  add('cloud',200,110,
    oval(102,75,84,27,'#278fb91c')+
    rect(9,39,181,48,24,'#d2f5fa')+dot(77,46,43,'#d2f5fa')+dot(124,52,35,'#d2f5fa')+
    rect(9,37,177,39,20,'white')+dot(75,40,37,'white')+dot(124,44,30,'white')+
    rect(20,90,84,5,2.5,'#ffffffbb'))
  add('hand',72,86,
    path('M19 42L8 13Q5 2 14 2Q19 2 22 10L31 30Q33 21 43 25Q50 19 56 28Q64 27 67 37L68 53Q68 63 64 72L35 82Q20 73 14 66L4 55Q0 47 7 43Q12 41 19 49Z','#e2edf3',ink,4)+
    path('M24 50L10 13Q7 4 15 4L30 34Q33 26 42 28Q50 23 55 31Q65 29 65 45L62 58 30 70Q13 61 6 51L10 47Z','white')+
    line('M30 29L34 39M43 26L46 35M55 29L57 35',ink,3)+
    path('M31 71L63 61 67 73 36 84Z','#3a9bff',ink,4))
  add('ring',120,120,'<circle cx="60" cy="60" r="56" fill="none" stroke="white" stroke-width="5"/>')
  add('disc',120,120,dot(60,60,59,'white'))
  add('star',50,50,'<g transform="translate(25 24) scale(2.1)">'+path(star,'white','white',1)+'</g>')
  const btn = (name,body) => add(name,48,48,body,3)
  btn('menu', [7,26].map(x=>[7,26].map(y=>rect(x,y,15,15,4,ink)).join('')).join(''))
  btn('restart',line('M10 18A16 16 0 1 1 11 34M9 7L9 20 22 20',ink,5.2))
  btn('home',path('M4 23L24 5 44 23 39 23V42H29V29H19V42H9V23Z',ink,ink,3))
  btn('solo',dot(24,13,10,'white')+rect(7,26,34,18,9,'white'))
  btn('group',dot(14,16,8,'white')+dot(34,16,8,'white')+rect(0,27,23,14,7,'white')+rect(25,27,23,14,7,'white'))
  btn('pause',rect(10,7,10,34,4,ink)+rect(28,7,10,34,4,ink))
  btn('close',line('M10 10L38 38M38 10L10 38',ink,5))
  btn('check',line('M7 23L19 35 41 11','white',7))
  btn('next',line('M6 24H40M26 10L40 24 26 38','white',6))
  btn('play',path('M14 9L38 24 14 39Z','white','white',5))
  const horn=path('M4 18H12L23 9V39L12 30H4Z',ink,ink,3)
  btn('sound',horn+line('M31 17Q37 24 31 31M37 10Q50 24 37 38',ink,4))
  btn('silent',horn+line('M31 18L43 30M43 18L31 30',ink,4))
  add('cup',120,120,gradient('#ffe866','#fc9d12')+
    line('M31 25H9Q10 59 43 58M89 25H111Q110 59 77 58','#e87e0b',11)+
    line('M31 22H9Q10 56 43 55M89 22H111Q110 56 77 55','#ffca32',7)+
    rect(52,66,16,34,6,'#ffac0a')+rect(31,93,58,17,6,'#c16c34')+rect(31,90,58,12,5,'#ffc638')+
    path('M25 14H95Q95 76 60 80Q25 76 25 14Z','url(#g)','#e67c0f',3)+
    rect(22,8,76,12,6,'#ffdb37')+line('M27 12H75','#fff29d',5)+
    '<g transform="translate(60 44) scale(1.75)">'+path(star,'#fff9d4','#f5a611',1)+'</g>')
  const glyphs = '0123456789第關選從小貓拖到別區過了再試一次全部暫停繼續下完美戰略單機連線開房加入人你等待主始號離再局回間中已關閉找不到失敗滿經斷觀贏返回頁更多平手結束退出嗎'
  for(const ch of new Set(glyphs)){
    const digit = /[0-9]/.test(ch)
    items.push({name:ch, w:digit ? 72 : 108, h:112, digit})
  }
  const sheet=document.createElement('canvas')
  sheet.width=2048
  sheet.height=2048
  const ctx=sheet.getContext('2d')
  const frames=[]
  let x=3,y=3,row=0
  for (const i of items.sort((a,b)=>b.h-a.h)){
    if(x+i.w>sheet.width-3){x=3; y+=row+6; row=0}
    if(y+i.h>sheet.height-3) throw Error('圖集已滿')
    if(i.svg){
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
  return {frames, png:sheet.toDataURL().split(',')[1]}
}

;(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'chrome'})
  try {
    const page=await browser.newPage()
    const {frames,png}=await page.evaluate(draw)
    fs.mkdirSync(out,{recursive:true})
    fs.writeFileSync(path.join(out,'art.png'),Buffer.from(png,'base64'))
    fs.writeFileSync(path.join(out,'frames.json'),JSON.stringify({frames},null,2)+'\n')
  } finally { await browser.close() }
})().catch(error=>{console.error(error);process.exitCode=1})
