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
  assert.ok((await page.locator('#question').innerText()).includes(name));
  assert.equal(await page.locator('#round-meta').isVisible(),false);
  assert.equal(await page.locator('#answer-value').innerText(),view.question.choices[view.correct]);
  assert.equal(await page.locator('#open-settings').isVisible(),false);
  const voted = view.question.choices.map((_,i)=>i).filter(i=>view.counts[i]>0);
  assert.deepEqual(await page.locator('.legend-name').allTextContents(),voted.map(i=>view.question.choices[i]));
  const mine = page.locator('#vote-legend li').filter({has:page.locator('.legend-mine')});
  assert.deepEqual(await mine.locator('.legend-name').allTextContents(),
    view.anonymous && view.choice >= 0 ? [view.question.choices[view.choice]] : []);
  const total=view.counts.reduce((sum,n)=>sum+n,0);
  const rate=total ? Math.round(1000*view.counts[view.correct]/total)/10+'%' : '尚無猜答';
  assert.equal(await page.locator('#answer-rate').innerText(),rate);
  const majority = view.counts[view.correct] > total - view.counts[view.correct];
  const expected = view.phase === 'review'
    ? (majority ? '太好了！了解朋友，還能好好相處才是好朋友！' : '可惜！大家要再多多認識'+name)
    : (majority ? '太好了！很多人了解'+name : '可惜！大家要多了解身邊的朋友喔！');
  const message = page.locator('#reveal-message');
  assert.equal(await message.innerText(),expected);
  assert.equal(await message.evaluate(el=>el.classList.contains('celebrate')),majority);
  assert.equal(await page.locator('#distribution').isVisible(),total>0);
  assert.deepEqual(await page.locator('.legend-percent').allTextContents(),voted.map(i=>view.percents[i]+'%'));
  if (!total) return;
  const pie=await page.locator('#vote-pie').evaluate(el=>({
    width:el.offsetWidth,height:el.offsetHeight,fill:getComputedStyle(el).backgroundImage
  }));
  assert.ok(pie.width>=72 && pie.width===pie.height);
  assert.match(pie.fill,/^conic-gradient\(/);
  const stops = [...pie.fill.matchAll(/([\d.]+)%/g)].map(m=>Number(m[1]));
  const boundaries = [];
  let count = 0;
  for (const votes of view.counts.filter(n=>n>0)) {
    boundaries.push(100*count/total);
    count+=votes;
    boundaries.push(100*count/total);
  }
  assert.equal(stops.length,boundaries.length);
  assert.ok(stops.every((n,i)=>Math.abs(n-boundaries[i])<.001));
}

const classNames = ['昕倫','妤萱','禹安','承融','騏甫','Darren','錢利','垚妘','彥智'];
module.exports = {bank, checkQuestion, retiredHand, checkPie, classNames};
