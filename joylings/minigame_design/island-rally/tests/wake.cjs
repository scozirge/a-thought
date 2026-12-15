// 在原始 WebGL 範本測試裝置拒絕、撤銷或延遲回應常亮請求的情況。
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const html = fs.readFileSync(path.join(__dirname,'../unity-game/Assets/WebGLTemplates/Islands/index.html'),'utf8')

async function test(page) {
  const errors = []
  page.on('pageerror', e=>errors.push(e.message))
  await page.addInitScript(()=>{
    const messages=[]
    window.createUnityInstance = async()=>({SendMessage:(_,action)=>messages.push(action)})
    const calls = []
    Object.defineProperty(navigator,'wakeLock',{configurable:true,value:{
      request: type => new Promise((accept,deny)=>{
        const token = new EventTarget()
        token.release = async()=>{
          token.released=true
          token.dispatchEvent(new Event('release'))
        }
        calls.push({type,accept:()=>accept(token),deny,token})
      })
    }})
    window.mock = {messages,calls}
  })
  await page.route('**/*',route=>route.fulfill({
    contentType:'text/html',body:html.replace(/<script src=[^>]+><\/script>/,'')
  }))
  await page.goto('http://localhost/')
  const result=await page.evaluate(async()=>{
    const {calls,messages}=window.mock
    const draw = seat=>window.drawControls({controls:[],cooldown:0,cooldownMax:20,reconnecting:false,seat})
    const next=()=>new Promise(resolve=>setTimeout(resolve,0))
    const tap=()=>document.dispatchEvent(new PointerEvent('pointerdown'))
    draw(0)
    const start=calls.length
    draw(1)
    draw(1)
    tap()
    const pending=calls.length
    draw(0)
    calls[0].accept()
    await next()
    const abandoned=calls[0].token.released
    draw(2)
    calls[1].deny(new Error('省電模式'))
    await next()
    draw(2)
    const denied=calls.length
    tap()
    calls[2].accept()
    await next()
    await calls[2].token.release()
    tap()
    calls[3].accept()
    await next()
    window.dispatchEvent(new PageTransitionEvent('pagehide'))
    const hidden=calls[3].token.released
    window.dispatchEvent(new PageTransitionEvent('pageshow'))
    calls[4].accept()
    await next()
    draw(0)
    await next()
    delete navigator.wakeLock
    Object.defineProperty(navigator,'wakeLock',{value:undefined})
    draw(1)
    window.dispatchEvent(new Event('online'))
    draw(0)
    return {start,pending,denied,abandoned,hidden,messages,
      released:calls[4].token.released,screen:calls.every(c=>c.type==='screen')}
  })
  assert.deepEqual(result,{start:0,pending:1,denied:2,abandoned:true,hidden:true,
    messages:['ResumeRoom','ResumeRoom'],released:true,screen:true})
  assert.deepEqual(errors,[])
  console.log('防休眠請求、延遲回應、拒絕、撤銷、回前景、離房與無支援模式通過')
}
;(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'})
  try { await test(await browser.newPage()) } finally { await browser.close() }
})().catch(e=>{ console.error(e); process.exitCode=1 })
