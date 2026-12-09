const fs = require('node:fs');

function escapeText(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function questionList(source) {
  const lines = fs.readFileSync(source, 'utf8').trim().split(/\r?\n/);
  const rows = lines.map(line => {
    const [, prompt, ...choices] = line.split('|').map(escapeText);
    return `<li><strong>${prompt.replace('{name}', 'A')}</strong><span>${choices.join(' ／ ')}</span></li>`;
  });
  return `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>朋友放大鏡｜完整題庫</title>
<style>
*{box-sizing:border-box}html{font:18px/1.65 system-ui,"Microsoft JhengHei",sans-serif;color:#203f37;background:#faf8f0}body{max-width:56rem;margin:auto;padding:1.4rem clamp(1rem,4vw,3rem) 3rem}h1{font-size:clamp(1.6rem,5vw,2.3rem);margin:0}ol{padding-inline-start:2.7rem}li{padding:.5rem 0;border-bottom:1px solid #d7dacd;break-inside:avoid}li span{display:block;color:#465d50}li::marker{font-variant-numeric:tabular-nums}@media print{body{padding:0}}
</style><main><h1>朋友放大鏡題庫</h1><p>共 ${lines.length} 題，以 A 上台為例。</p><ol>${rows.join('\n')}</ol></main></html>\n`;
}

module.exports = questionList;
