const fs = require('node:fs')
const path = require('node:path')
const http = require('node:http')
const os = require('node:os')
const { spawn } = require('node:child_process')
const root = fs.existsSync(path.join(__dirname,'index.html')) ? __dirname : path.resolve(__dirname,'../Builds/UnityWeb')
const port = Number(process.env.PORT || 18139)
const url = 'http://127.0.0.1:' + port + '/'
const lan = process.argv.includes('--lan')
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.wasm':'application/wasm'}
if (!fs.existsSync(path.join(root,'index.html'))) throw Error('請先執行 npm run build')

const open = () => {
  if (process.argv.includes('--open') && process.platform === 'win32') {
    spawn('explorer.exe', [url], {windowsHide:true, stdio:'ignore'}).unref()
  }
}
const server = http.createServer((req,res)=>{
  const parts = new URL(req.url,'http://localhost').pathname.split('/')
  const file = parts.length === 2 && ['', 'index.html'].includes(parts[1]) ? 'index.html' :
    parts.length === 3 && parts[1]==='demos' && ['', 'index.html'].includes(parts[2]) ? path.join('demos','index.html') :
    parts.length === 3 && parts[1]==='Build' && /^[a-z0-9_-]+[.][a-z0-9.]+$/i.test(parts[2]) ? path.join('Build',parts[2]) : ''
  if (!file) return res.writeHead(404).end()
  const filePath = path.join(root,file)
  fs.stat(filePath,(err,info)=>{
    if (err || !info.isFile()) return res.writeHead(404).end()
    res.writeHead(200,{
      'Content-Type': types[path.extname(file)] || 'application/octet-stream',
      'Content-Length': info.size,
      'Cache-Control': file==='index.html'?'no-store':'no-cache'
    })
    if (req.method === 'HEAD') return res.end()
    fs.createReadStream(filePath).on('error',()=>res.destroy()).pipe(res)
  })
})
server.on('error',e=>{
  if(e.code==='EADDRINUSE') {
    http.get(url,r=>{
      let page=''
      r.setEncoding('utf8')
      r.on('data',c=>page+=c)
      r.on('end',()=>{
        if(page.includes('<title>小戰略</title>')) open()
        else process.exitCode=1
      })
    }).on('error',()=>{process.exitCode=1})
  } else throw e
})
server.listen(port,lan?'0.0.0.0':'127.0.0.1',()=>{
  console.log('小戰略 '+url)
  if(lan) for(const group of Object.values(os.networkInterfaces())) for(const addr of group||[])
    if(addr.family==='IPv4'&&!addr.internal) console.log('同一個 Wi-Fi  http://'+addr.address+':'+port+'/')
  open()
})
