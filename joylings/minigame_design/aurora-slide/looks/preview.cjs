'use strict';
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { inlineStyle } = require('../tools.cjs');
const base = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(base, file), 'utf8');

// 造型展示使用獨立的老師版，從能看見所有角色的第九關開始。
function board() {
  const app = read('app.js');
  const scripts = [
    read('levels.js'), read('game.js'),
    'let progress = JSON.stringify(Aurora.restart(Aurora.fresh(), 8, { teacher:true }));',
    '((localStorage, location) => {', app,
    '})({ getItem(k) { return k === Aurora.teacherKey ? progress : null; },',
    '     setItem(k,v) { if (k === Aurora.teacherKey) progress = v; } }, { search:"?tip=true" });'
  ].join('\n');
  return read('index.html')
    .replace('<link rel="stylesheet" href="styles.css">', () => '<style>' + inlineStyle() + '</style>')
    .replace(/<script defer src="[^"]+"><\/script>/g, '')
    .replace('<body>', '<body><!-- SELECTED -->')
    .replace('</body>', () => '<script>' + scripts + '</script></body>');
}
function build() {
  const html = read('looks/index.html')
    .replace('/* STYLES */', () => read('looks/gallery.css'))
    .replace('<!-- OPTIONS -->', () => read('looks/wardrobe.svg'))
    .replace('/* ART */', () => read('art.js'))
    .replace('/* BOARD */', () => JSON.stringify(board()).replaceAll('<','\\u003c'))
    .replace('/* GALLERY */', () => read('looks/gallery.js'));
  fs.mkdirSync(path.join(base,'dist'),{recursive:true});
  fs.writeFileSync(path.join(base,'dist','聖誕造型挑選.html'), html);
  return html;
}
if (require.main === module) {
  build();
  if (process.argv.includes('--serve')) {
    const port = Number(process.env.LOOKS_PORT || 18134);
    http.createServer((req, res) => {
      if (req.url.split('?')[0] !== '/') return res.writeHead(404).end();
      res.writeHead(200, { 'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'no-store' });
      res.end(build());
    }).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port + '/'));
  }
}
module.exports = { build };
