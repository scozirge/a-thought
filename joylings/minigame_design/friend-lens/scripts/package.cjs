const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const root = path.resolve(__dirname, '..');
const staging = path.join(root, 'artifacts/UnityWeb');
const output = path.join(root, 'Builds/UnityWeb');
const sdk = path.join(root, 'unity-game/Assets/Photon');
const licenses = path.join(output, 'ThirdPartyLicenses');
const template = path.join(root, 'unity-game/Assets/WebGLTemplates/FriendLens');
const questionList = require('./question-list.cjs');
let html = fs.readFileSync(path.join(staging, 'index.html'), 'utf8');
const assets = [...html.matchAll(/['"](Build\/[^'"]+)['"]/g)].map(match => match[1]);
if (assets.length !== 4 || !assets.some(file => file.endsWith('.wasm'))) throw Error('Incomplete Unity WebGL build');
fs.mkdirSync(path.join(output, 'Build'), { recursive:true });
for (const file of assets) {
  const dest = path.join(output, file);
  const source = path.join(staging, file);
  if (!fs.existsSync(dest) || fs.statSync(dest).size !== fs.statSync(source).size) fs.copyFileSync(source, dest);
  if (file.endsWith('.loader.js')) continue;
  const bytes = fs.readFileSync(dest);
  if (!fs.existsSync(dest + '.gz')) fs.writeFileSync(dest + '.gz', zlib.gzipSync(bytes, {level:9}));
  if (!fs.existsSync(dest + '.br')) fs.writeFileSync(dest + '.br', zlib.brotliCompressSync(bytes, {
    params:{[zlib.constants.BROTLI_PARAM_QUALITY]:9}
  }));
  const lengthKey = file.endsWith('.wasm') ? 'wasm' : file.endsWith('.data') ? 'content' : '';
  if (lengthKey) html = html.replace('data-' + lengthKey + '="', 'data-' + lengthKey + '-bytes="' + bytes.length + '" data-' + lengthKey + '="');
}
for (const file of ['client.js', 'style.css']) {
  const bytes = fs.readFileSync(path.join(template, file));
  const hash = crypto.createHash('sha256').update(bytes).digest('hex').slice(0, 12);
  const name = path.basename(file, path.extname(file)) + '.' + hash + path.extname(file);
  if (!fs.existsSync(path.join(output, name))) fs.writeFileSync(path.join(output, name), bytes);
  html = html.replace('"' + file + '"', '"' + name + '"');
}
fs.writeFileSync(path.join(output, 'questions.html'), questionList(path.join(root, 'unity-game/Assets/Resources/questions.txt')));
fs.copyFileSync(path.join(__dirname, 'serve.cjs'), path.join(output, 'serve.cjs'));
fs.writeFileSync(path.join(output, 'START.cmd'), '@echo off\r\ncd /d "%~dp0"\r\nnode serve.cjs 18136 --open\r\nif errorlevel 1 pause\r\n');
fs.writeFileSync(path.join(output, 'Readme.txt'), '\uFEFF朋友放大鏡｜房主手機試玩包\r\n\r\n完整解壓縮後，在裝有 Node.js 18 以上的 Windows 電腦雙擊 START.cmd。遊戲期間保持服務視窗開啟。\r\n其他系統可在本目錄執行 node serve.cjs，再開啟 http://127.0.0.1:18136/ 。同一網路的手機可用電腦的區網位址與 18136 埠開啟遊戲。\r\n手機按「我要上台」開房，台下電腦按「我在台下」，選同一個房號就能猜答。也可在手機按「同機作答」。\r\n每人輪流拿同一支手機上台，最多答 5 題。第一輪有答案就能開始驗收。第二輪依人平均輪抽，每組姓名與已答題目只考一次，每題可由房主公布結果。收卷後能在一張表中比較課程前後的了解度。\r\n');
fs.mkdirSync(licenses, { recursive: true });
for (const file of ['Fusion/Plugins/NanoSockets/libnanosockets_LICENSE.txt', 'PhotonLibs/WebSocket/websocket-sharp.README', 'Fusion/build_info.txt']) {
  fs.copyFileSync(path.join(sdk, file), path.join(licenses, path.basename(file)));
}
const source = fs.readFileSync(path.join(sdk, 'PhotonRealtime/Code/RealtimeClient.cs'), 'utf8');
fs.writeFileSync(path.join(licenses, 'Photon-Realtime-COPYRIGHT.txt'), source.split('#if')[0].trim() + '\n');
// Publish after every referenced asset exists. An older Windows server may
// share the live file for writing while preventing replacement on a cancelled request.
const entry = path.join(output, 'index.html');
const previous = fs.existsSync(entry) ? fs.readFileSync(entry, 'utf8') : '';
if (previous.trimEnd() !== html.trimEnd()) {
  const pending = path.join(output, 'index.' + process.pid + '.next');
  fs.writeFileSync(pending, html);
  try { fs.renameSync(pending, entry); }
  catch (error) {
    if (process.platform !== 'win32' || !['EPERM','EBUSY'].includes(error.code)) throw error;
    const bytes = Buffer.from(html, 'utf8');
    const snapshot = Buffer.alloc(Math.max(Buffer.byteLength(previous, 'utf8'), bytes.length), 0x20);
    bytes.copy(snapshot);
    const fd = fs.openSync(entry, 'r+');
    // Keep the existing length when shrinking so a reader using its old Content-Length still gets valid HTML.
    try { fs.writeFileSync(fd, snapshot); } finally { fs.closeSync(fd); }
  } finally { fs.rmSync(pending, {force:true}); }
}
console.log('Unity WebGL packaged at ' + output);
