const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function readQuestions(file) {
  return fs.readFileSync(path.join(__dirname,'../unity-game/Assets',file),'utf8').trim().split(/\r?\n/).map(line => {
    const [topic,text,...choices] = line.split('|');
    return {topic,text,choices};
  });
}

const bank = readQuestions('Resources/questions.txt');

function checkQuestion(view) {
  const expected = bank.find(q => q.text.replace('{name}', () => view.name) === view.question.text);
  assert.ok(expected, '題目必須來自指定題庫：' + view.question.text);
  assert.deepEqual(view.question.choices,expected.choices);
}

// A saved phone on the revealed second question, with the same answer as the reported screen.
function retiredHand(peer) {
  const old = readQuestions('FriendLens/Editor/questions-v1-round.txt').slice(0,5);
  old[1] = {topic:'我的優點',text:'做海報，我最會什麼？',choices:['畫畫','寫大字','剪圖案','配顏色']};
  return old.map((question,i) => ({question, answer:i < 2 ? 0 : -1, shown:i < 2,
    before:i < 2 && peer !== undefined ? {[peer]:0} : {}, after:{}}));
}

async function checkPie(page, view, name) {
  assert.ok(await page.locator('#results').isVisible());
  assert.equal(await page.locator('#answers').isVisible(),false);
  assert.equal(await page.locator('#answer-owner').innerText(),name+' 的答案');
  assert.equal(await page.locator('#answer-value').innerText(),view.question.choices[view.correct]);
  assert.equal(await page.locator('#open-settings').isVisible(),false);
  assert.deepEqual(await page.locator('.legend-name').allTextContents(),view.question.choices);
  assert.deepEqual(await page.locator('.legend-votes').allTextContents(),view.counts.map(n=>n+' 票'));
  const total=view.counts.reduce((sum,n)=>sum+n,0);
  const rate=total ? Math.round(1000*view.counts[view.correct]/total)/10+'%' : '尚無猜答';
  assert.equal(await page.locator('#answer-rate').innerText(),rate);
  const pie=await page.locator('#vote-pie').evaluate(el=>({
    width:el.offsetWidth,height:el.offsetHeight,fill:getComputedStyle(el).backgroundImage,text:el.textContent
  }));
  assert.ok(pie.width>=110 && pie.width===pie.height);
  if (!total) {
    assert.equal(pie.fill,'none'); assert.equal(pie.text,'0 票');
    assert.equal(await page.locator('.legend-percent').count(),0);
    return;
  }
  assert.deepEqual(await page.locator('.legend-percent').allTextContents(),view.percents.map(n=>n+'%'));
  assert.match(pie.fill,/^conic-gradient\(/);
  const stops = [...pie.fill.matchAll(/([\d.]+)%/g)].map(m=>Number(m[1]));
  const expected = [];
  let count = 0;
  for (const votes of view.counts.filter(n=>n>0)) {
    expected.push(100*count/total);
    count+=votes;
    expected.push(100*count/total);
  }
  assert.equal(stops.length,expected.length);
  assert.ok(stops.every((n,i)=>Math.abs(n-expected[i])<.001));
}

const classNames = ['昕倫','妤萱','禹安','承融','騏甫','Darren','錢利','垚妘','彥智'];
module.exports = {bank, checkQuestion, retiredHand, checkPie, classNames};
