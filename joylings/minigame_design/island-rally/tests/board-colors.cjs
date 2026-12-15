const assert=require('node:assert/strict')

// 檢查實際地圖像素，確認星座和數字周圍的地盤顏色與隊伍相符。
async function checkColors(page,places) {
  const png=await page.screenshot({scale:'css'})
  const matches=await page.evaluate(async ({png,places,palette})=>{
    const bitmap=new Image()
    bitmap.src='data:image/png;base64,'+png
    await bitmap.decode()
    const canvas=document.createElement('canvas')
    canvas.width=bitmap.width
    canvas.height=bitmap.height
    const ctx=canvas.getContext('2d')
    ctx.drawImage(bitmap,0,0)
    const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data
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
  },{png:png.toString('base64'),places,palette:{空地:[241,235,219],...require('../scripts/signs.cjs').palette}})
  assert(matches.every(n=>n>=3),'地圖和據點錯位 '+JSON.stringify([page.viewportSize(),matches]))
}

module.exports=checkColors
