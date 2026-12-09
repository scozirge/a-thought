const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const zlib = require('node:zlib');
const {promisify} = require('node:util');
const { spawn } = require('node:child_process');
const root = fs.existsSync(path.join(__dirname, 'index.html')) ? __dirname : path.resolve(__dirname, '../Builds/UnityWeb');
const port = Number(process.argv[2] || 18136);
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.wasm': 'application/wasm' };
function preferredEncodings(header = '') {
  const rates = new Map();
  for (const item of header.toLowerCase().split(',')) {
    const [name, weight] = item.trim().split(/\s*;\s*q=/);
    rates.set(name, weight === undefined ? 1 : Number(weight));
  }
  const quality = name => rates.get(name) ?? rates.get('*') ?? 0;
  return ['br', 'gzip'].filter(name => quality(name) > 0).sort((a, b) => quality(b) - quality(a));
}
// The portable ZIP keeps one copy of each asset. Share the first compression job across the class.
const gzip = promisify(zlib.gzip), brotli = promisify(zlib.brotliCompress);
const packedAssets = new Map();
function packOnce(file, encoding) {
  const key = file + ':' + encoding;
  if (!packedAssets.has(key)) {
    const job = fs.promises.readFile(file).then(bytes => encoding === 'gzip'
      ? gzip(bytes) : brotli(bytes, {params:{[zlib.constants.BROTLI_PARAM_QUALITY]:5}}));
    packedAssets.set(key, job);
    job.catch(() => packedAssets.delete(key));
  }
  return packedAssets.get(key);
}
if (!fs.existsSync(path.join(root, 'index.html'))) throw Error('請先執行 npm run build:unity');
const addresses = Object.entries(os.networkInterfaces())
  .filter(([name]) => !/virtual|vEthernet|loopback|VPN|Tailscale|Docker/i.test(name))
  .flatMap(([, entries]) => entries.filter(i => i.family === 'IPv4' && !i.internal).map(i => i.address));
const lan = addresses.find(ip => /^192\.168\./.test(ip)) || addresses.find(ip => /^(10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip));
const server = http.createServer(async (req, res) => {
  let name;
  try { name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
  catch { return res.writeHead(400).end(); }
  if (name === '/invite-base.json') {
    return res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      .end(JSON.stringify({ origin: lan ? 'http://' + lan + ':' + port : null }));
  }
  const file = path.resolve(root, '.' + name, name.endsWith('/') ? 'index.html' : '');
  if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
  const built = name.startsWith('/Build/');
  const type = mime[path.extname(file.replace(/\.unityweb$/, ''))] || 'application/octet-stream';
  const headers = {'Content-Type':type, 'Cache-Control':built ? 'public, max-age=31536000, immutable' : 'no-cache'};
  let selected = file, buffer;
  try {
    let stat = await fs.promises.stat(file);
    if (!stat.isFile()) return res.writeHead(404).end();
    if (built && /\.(wasm|data|framework\.js)(\.unityweb)?$/.test(file)) {
      headers.Vary = 'Accept-Encoding';
      const accepted = preferredEncodings(req.headers['accept-encoding']);
      if (file.endsWith('.unityweb')) {
        if (accepted.includes('gzip')) headers['Content-Encoding'] = 'gzip';
      } else if (accepted.length) {
        const encoding = accepted[0], variant = file + (encoding === 'br' ? '.br' : '.gz');
        const packed = await fs.promises.stat(variant).catch(() => null);
        if (packed?.isFile()) { selected = variant; stat = packed; }
        else buffer = await packOnce(file, encoding);
        headers['Content-Encoding'] = encoding;
      }
    }
    if (res.destroyed) return;
    headers['Content-Length'] = buffer ? buffer.length : stat.size;
    res.writeHead(200, headers);
    if (req.method === 'HEAD') return res.end();
    if (buffer) return res.end(buffer);
    const stream = fs.createReadStream(selected);
    res.once('close', () => stream.destroy());
    stream.on('error', () => res.destroy()).pipe(res);
  } catch { res.writeHead(404).end(); }
});
const local = 'http://127.0.0.1:' + port + '/';
const open = process.argv.includes('--open') && process.platform === 'win32';
function openBrowser() {
  spawn('rundll32.exe', ['url.dll,FileProtocolHandler', local], { windowsHide:true, detached:true, stdio:'ignore' }).unref();
}
server.on('error', async error => {
  if (open && error.code === 'EADDRINUSE') {
    try {
      const response = await fetch(local, { signal:AbortSignal.timeout(3000) });
      const html = await response.text();
      if (html.includes('name="application-name" content="Friend Lens"') || html.includes("productName: 'Friend Lens'")) { openBrowser(); return; }
    } catch { /* Report the occupied port below. */ }
  }
  console.error(error.code === 'EADDRINUSE' ? '這個連接埠已被使用。可改用 node serve.cjs 18137' : error.message);
  process.exitCode = 1;
});
server.listen(port, '0.0.0.0', () => {
  console.log('朋友放大鏡 ' + local);
  if (open) openBrowser();
});
