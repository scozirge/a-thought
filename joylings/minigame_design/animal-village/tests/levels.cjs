'use strict';

const assert = require('node:assert/strict');
const levels = require('../levels.js');

// 只看棋盤和願望，不使用遊戲的判定程式或老師解答。
// 已擺好的兩個物件若不是要求的鄰居，剩餘動物放哪裡都無法補救，直接回溯。
function solutions({n, land, wish}) {
  const animals = Object.keys(wish);
  const links = Object.entries(wish).flatMap(([a, others]) => others.map(b => [a, b]));
  const loc = {...land};
  const taken = new Set(Object.values(land));
  const answers = [];
  function linked([a,b]) {
    if (!(a in loc && b in loc)) return true;
    const x = loc[a], y = loc[b];
    return Math.abs(x-y) === n || (Math.abs(x-y) === 1 && Math.floor(x/n) === Math.floor(y/n));
  }
  function visit(i) {
    if (i === animals.length) {
      answers.push(animals.map(a=>loc[a]));
      return;
    }
    const a = animals[i];
    for (let j = 0; j < n*n; j++) {
      if (taken.has(j)) continue;
      loc[a] = j;
      if (links.every(linked)) {
        taken.add(j);
        visit(i+1);
        taken.delete(j);
      }
      delete loc[a];
    }
  }
  visit(0);
  return answers;
}

const expected = [4,3,6,4,2,1,1,1,1,1];
const sizes = [3,3,4,4,5,6,6,7,7,8];
const residents = ['rabbit','bear','frog','cat','fox','panda','chick','koala'];
const scenery = ['carrot','tree','pond','flower'];
assert.equal(levels.length, 10);
for (const [i, level] of levels.entries()) {
  const {n, land, wish, eg} = level;
  const label = `第 ${i+1} 關`;
  assert.equal(n, i < 2 ? 3 : i < 6 ? 4 : 5, label);
  assert.deepEqual(Object.keys(wish), residents.slice(0, sizes[i]), label);
  assert.ok(Object.keys(land).every(id=>scenery.includes(id)), label);
  const places = Object.values(land);
  assert.equal(new Set(places).size, places.length, label);
  assert.ok(places.every(p=>Number.isInteger(p) && p>=0 && p<n*n), label);
  for (const [id, goals] of Object.entries(wish)) {
    assert.ok(goals.length >= 1 && goals.length <= 2, label);
    assert.equal(new Set(goals).size, goals.length, label);
    for (const other of goals) {
      assert.ok(Object.hasOwn(land,other) || Object.hasOwn(wish,other), label);
      assert.notEqual(other,id,label);
      assert.ok(!wish[other]?.includes(id), label+' 不重複同一組鄰居願望');
    }
  }
  const answers = solutions(level);
  assert.equal(answers.length, expected[i], label+' 的解數');
  assert.ok(answers.some(row=>row.length === eg.length && row.every((p,k)=>p === eg[k])), label+' 的老師解答');
  console.log(`${label}　${n} × ${n}　${eg.length} 隻動物　${answers.length} 種解，老師解答通過`);
}

// 取消一戶的願望，扣掉全員滿意的解，剩下的每種擺法都剛好只差一顆愛心。
function oneHeartShort(level) {
  const complete=solutions(level).length;
  return Object.keys(level.wish).reduce((sum,id)=>{
    const wish={...level.wish,[id]:[]};
    return sum+solutions({...level,wish}).length-complete;
  },0);
}
const almost = levels.slice(8).map(oneHeartShort);
assert.deepEqual(almost, [62,751]);
console.log('全員入住後只差一顆愛心的擺法，第 9 關有 '+almost[0]+' 種，第 10 關有 '+almost[1]+' 種。');
