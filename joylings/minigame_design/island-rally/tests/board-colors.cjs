const assert=require('node:assert/strict')

// 檢查實際地圖像素，確認動物和數字周圍的地盤顏色與隊伍相符。
async function checkColors(page,places) {
  const png=await page.screenshot({scale:'css'})
  const matches=await page.evaluate(async ({png,places})=>{
    const bitmap=new Image()
    bitmap.src='data:image/png;base64,'+png
    await bitmap.decode()
    const canvas=document.createElement('canvas')
    canvas.width=bitmap.width
    canvas.height=bitmap.height
    const ctx=canvas.getContext('2d')
    ctx.drawImage(bitmap,0,0)
    const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data
    const palette={
      空地:[241,235,219], 藍貓:[160,201,255], 紅兔:[255,182,171],
      紫狗:[218,198,255], 橘獅:[255,218,136], 綠蛇:[186,230,171],
      粉豬:[255,197,223], 青企鵝:[156,237,234], 棕熊:[222,189,156],
      灰鼠:[195,211,221], 靛牛:[167,170,240], 橙虎:[255,177,105], 翠龍:[118,218,174],
      栗馬:[219,159,140], 黃羊:[252,238,144], 桃猴:[237,157,216], 朱雞:[255,143,140]
    }
    return places.map(p=>{
      const color=palette[p.name.split(' ')[0]]
      let count=0
      for(let i=0;i<20;i++){
        const a=(i-2)*Math.PI/13
        const x=Math.round(p.x+Math.cos(a)*p.w*.57)
        const y=Math.round(p.y+Math.sin(a)*p.w*.57)
        const o=(x+y*canvas.width)*4
        if(color.every((c,j)=>Math.abs(pixels[o+j]-c)<8)) count++
      }
      return count
    })
  },{png:png.toString('base64'),places})
  assert(matches.every(n=>n>=3),'地圖和據點錯位 '+JSON.stringify([page.viewportSize(),matches]))
}

module.exports=checkColors
