const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname,'..')
const windows = process.argv[2] === 'Win64'
const dir = path.join(root, windows ? 'Builds/Windows' : 'Builds/UnityWeb')
if (windows) {
  for(const name of ['IslandRally.exe','UnityPlayer.dll','IslandRally_Data/globalgamemanagers'])
    fs.accessSync(path.join(dir,name))
} else {
  const html = fs.readFileSync(path.join(dir,'index.html'),'utf8')
  const files = [...html.matchAll(/'Build\/([^']+)'|"Build\/([^"]+)"/g)]
  if(files.length!==4) throw Error('Unity 載入檔不完整')
  for(const f of files) fs.accessSync(path.join(dir,'Build',f[1]||f[2]))
  const {faces,badges,palette}=require('./signs.cjs')
  const cards=Object.entries(palette).map(([name,rgb],i)=>
    '<button style="--tint:rgb('+rgb+')" aria-pressed="false">'+
    '<svg aria-hidden="true" viewBox="-6 -17 132 132"><g>'+faces[i]+'</g></svg><span>'+name+'</span>'+
    '<template><svg><g>'+badges[i]+'</g></svg></template></button>')
  const demo=fs.readFileSync(path.join(__dirname,'demos.html'),'utf8')
  fs.mkdirSync(path.join(dir,'demos'),{recursive:true})
  fs.writeFileSync(path.join(dir,'demos/index.html'),demo.replace('<!--signs-->',cards.join('\n')))
  fs.copyFileSync(path.join(__dirname,'serve.cjs'),path.join(dir,'serve.cjs'))
  fs.copyFileSync(path.join(root,'START.cmd'),path.join(dir,'START.cmd'))
}
const sdk = path.join(root,'unity-game/Assets/Photon')
const licenses = path.join(dir,'ThirdPartyLicenses')
fs.mkdirSync(licenses,{recursive:true})
for (const [source,dest] of [
  ['Fusion/Plugins/NanoSockets/libnanosockets_LICENSE.txt','NanoSockets-LICENSE.txt'],
  ['PhotonLibs/WebSocket/websocket-sharp.README','WebSocket-README.txt'],
  ['Fusion/build_info.txt','Photon-Fusion-build-info.txt']
]) fs.copyFileSync(path.join(sdk,source),path.join(licenses,dest))
const realtime = fs.readFileSync(path.join(sdk,'PhotonRealtime/Code/RealtimeClient.cs'),'utf8')
fs.writeFileSync(path.join(licenses,'Photon-Realtime-COPYRIGHT.txt'),realtime.slice(0,realtime.indexOf('#if')).trim()+'\n')
