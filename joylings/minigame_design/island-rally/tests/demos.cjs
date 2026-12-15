const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { spawn } = require('node:child_process')
const { palette } = require('../scripts/signs.cjs')
const base=process.env.ISLAND_URL || 'http://127.0.0.1:18149/'
;(async()=>{
  const helper=process.env.ISLAND_URL ? null : spawn(process.execPath,['Builds/UnityWeb/serve.cjs'],{env:{...process.env,PORT:'18149'},windowsHide:true})
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  const errors=[]
  try {
    const page=await browser.newPage({viewport:{width:375,height:812},hasTouch:true,reducedMotion:'reduce'})
    page.on('pageerror',e=>errors.push(e.message))
    const response=await page.goto(base+'demos/')
    assert.equal(response.status(),200)
    const options=page.getByRole('button')
    assert.deepEqual(await options.allTextContents(),Object.keys(palette))
    for(const [i,tint] of Object.values(palette).entries()) {
      await options.nth(i).tap()
      assert.equal(await options.nth(i).getAttribute('aria-pressed'),'true')
      assert.equal(await page.locator('#right').getAttribute('fill'),'rgb('+tint+')')
      assert.equal(await page.locator('#target').textContent(),'3')
      assert.equal(await page.locator('#waves > g').count(),7)
      assert.equal(await page.locator('#waves > g > circle[stroke]').count(),7)
      assert.equal(await page.locator('#waves > g > path').count(),7)
    }
    for(const width of [280,320,375,640,1024]) {
      await page.setViewportSize({width,height:812})
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    }
    await page.emulateMedia({reducedMotion:'no-preference'})
    await page.getByRole('button',{name:'巨蟹座'}).tap()
    await page.waitForTimeout(970)
    assert(await page.locator('#waves g:visible').count()>0)
    await page.screenshot({path:'artifacts/test/constellations-demo.png',fullPage:true})
    await page.waitForFunction(()=>document.querySelector('#target').textContent==='3')
    await page.getByRole('link',{name:/玩小戰略/}).click()
    await page.waitForSelector('#access[data-page="Home"] button',{state:'attached',timeout:65000})
    assert.equal(page.url(),base)
    assert.deepEqual(errors,[])
    console.log('展示頁十二星座、隊色、派兵、減少動態效果、觸控與遊戲入口通過')
  } finally {
    await browser.close()
    helper?.kill()
  }
})().catch(e=>{console.error(e);process.exitCode=1})
