'use strict';
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const types = { '.css':'text/css', '.js':'text/javascript', '.html':'text/html', '.webp':'image/webp' };
const background = 'assets/christmas-valley.webp';
const files = ['index.html','art.js','levels.js','game.js','app.js','styles.css',background];
const read = name => fs.readFileSync(path.join(__dirname, name));
function inlineStyle() {
  return read('styles.css').toString().replace(background, 'data:image/webp;base64,' + read(background).toString('base64'));
}
function build() {
  const dir = path.join(__dirname, 'dist');
  fs.mkdirSync(path.join(dir, 'h5', 'assets'), { recursive: true });
  for (const f of files) fs.copyFileSync(path.join(__dirname, f), path.join(dir, 'h5', f));
  const style = inlineStyle();
  const html = read('index.html').toString()
    .replace('<link rel="stylesheet" href="styles.css">', () => '<style>' + style + '</style>')
    .replace(/<script defer src="[^"]+"><\/script>/g, '')
    .replace('</body>', () => files.filter(f => f.endsWith('.js')).map(f =>
      '<script>\n' + read(f).toString() + '\n</script>').join('\n') + '\n</body>');
  fs.writeFileSync(path.join(dir, '極光滑行.html'), html);
  console.log('已輸出 dist/h5 和 dist/極光滑行.html');
}
function server(port = 18133) {
  return http.createServer((req, res) => {
    const name = req.url.split('?')[0].slice(1) || 'index.html';
    if (!files.includes(name)) return res.writeHead(404).end();
    const type = types[path.extname(name)];
    res.writeHead(200, { 'Content-Type': type + (type.startsWith('text/') ? '; charset=utf-8' : ''), 'Cache-Control':'no-store' });
    res.end(read(name));
  }).listen(port, '127.0.0.1');
}
if (require.main === module) {
  if (process.argv[2] === 'build') build();
  else {
    const instance = server(Number(process.argv[3] || 18133));
    instance.on('listening', () => console.log('http://127.0.0.1:' + instance.address().port + '/'));
  }
}
module.exports = { server, build, inlineStyle };
