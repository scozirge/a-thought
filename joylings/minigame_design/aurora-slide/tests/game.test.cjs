'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const maps = require('../levels.js');
const game = require('../game.js');

// 只從原始文字地圖重建棋盤和路線，不沿用遊戲的碰撞判斷。
// 按層展開，合併同一層到相同局面的路線數，避免漏算另一個最優解。
function solve(map, frozen = -1) {
  const n = map.grid.length;
  const grid = map.grid.join('');
  const home = grid.indexOf('*');
  const start = Array.from('FPR', x => grid.indexOf(x)).filter(v => v !== -1);
  const jumps = [-n, 1, n, -1];
  let frontier = new Map([[start.join(), { p: start, ways: 1, path: '' }]]);
  const visited = new Set(frontier.keys());
  for (let depth = 0; depth < map.limit; depth++) {
    const next = new Map();
    let total = 0, answer = '';
    for (const { p, ways, path } of frontier.values()) {
      for (let k = 0; k < p.length; k++) {
        if (k === frozen) continue;
        for (const [d, jump] of jumps.entries()) {
          let cur = p[k];
          for (;;) {
            const dest = cur + jump;
            if (dest < 0 || dest >= n*n || grid[dest] === '#' || p.includes(dest)) break;
            if (Math.abs(jump) === 1 && Math.floor(cur/n) !== Math.floor(dest/n)) break;
            cur = dest;
          }
          if (cur === p[k]) continue;
          const route = path + k + 'URDL'[d];
          if (k === 0 && cur === home) {
            total += ways;
            answer = route;
            continue;
          }
          const q = p.slice();
          q[k] = cur;
          const id = q.join();
          if (visited.has(id)) continue;
          if (next.has(id)) next.get(id).ways += ways;
          else next.set(id, { p: q, ways, path: route });
        }
      }
    }
    if (total) return { steps: depth+1, ways: total, path: answer };
    for (const id of next.keys()) visited.add(id);
    frontier = next;
    if (!frontier.size) break;
  }
  return null;
}

function play(state, path) {
  for (let i = 0; i < path.length; i += 2) {
    state = game.move(state, Number(path[i]), path[i+1]);
  }
  return state;
}

test('十關的限制逐關減少，最短解不縮短', () => {
  assert.equal(maps.length, 10);
  maps.forEach((l, i) => {
    assert.equal(l.limit, 19 - i);
    assert.ok(l.minimum <= l.limit);
    if (i > 0) assert.ok(l.minimum >= maps[i-1].minimum);
  });
  assert.equal(maps.at(-1).minimum, maps.at(-1).limit);
});

maps.forEach((m, i) => {
  test('第 ' + (i+1) + ' 關最短解唯一、每位同伴必要、報最少步可通關', () => {
    assert.ok(m.grid.every(row => row.length === m.grid.length && /^[.#*FPR]+$/.test(row)));
    const cells = m.grid.join('');
    assert.equal(cells.split('*').length, 2);
    assert.equal(cells.split('F').length, 2);
    assert.equal(cells.split('P').length, i >= 3 ? 2 : 1);
    assert.equal(cells.split('R').length, i >= 6 ? 2 : 1);
    assert.deepEqual(solve(m), { steps: m.minimum, ways: 1, path: m.answer });
    for (let k = 1; k < game.levels[i].start.length; k++) assert.equal(solve(m, k), null);
    const initial = game.restart(game.fresh(), i);
    const done = play(game.call(initial, m.minimum), m.answer);
    assert.equal(game.view(done).won, true);
    assert.equal(done.score, 3);
    assert.equal(done.best[i], m.minimum);
    assert.equal(game.undo(done), done);
    assert.equal(game.move(done, 0, 'U'), done);
    assert.deepEqual(game.restore(JSON.stringify(done)), done);
    assert.equal(game.restart(done).score, 3);
  });
});

test('遇障礙停在前一格，滑過小屋不算送到，同伴停在小屋也不算', () => {
  const start = game.restart(game.fresh(), 3);
  const s = play(start, '0U0L0D');
  const v = game.view(s);
  assert.equal(v.pos[0], 24);
  assert.equal(v.won, false);
  assert.equal(v.used, 3);
  const f = game.move(s, 1, 'L');
  assert.equal(game.view(f).pos[1], 3);
  assert.deepEqual(game.line(v.level, game.view(f).pos, 0, 'U'), [17,10]);
  assert.equal(game.view(game.move(f, 0, 'U')).won, true);
  const helper = game.view(play(start, '1L0U1D0L1U'));
  assert.equal(helper.pos[1], helper.level.goal);
  assert.equal(helper.won, false);
  const m = game.levels[4];
  const count = game.line(m, m.start, 1, 'L').length;
  assert.equal(count, 7);
});

test('無效操作不扣步，退一步恢復相同局面，自動存檔只能還原合法移動', () => {
  const start = game.fresh();
  const moved = game.move(start, 0, 'R');
  assert.equal(game.view(moved).used, 1);
  for (const [token, dir] of [[0,'R'],[1,'L'],[0,'X'],[-1,'U'],[0,'left']]) {
    assert.equal(game.move(moved, token, dir), moved);
  }
  assert.deepEqual(game.undo(moved), start);
  assert.equal(game.call(moved, 2), moved);
  assert.equal(game.call(start, 1), start);
  assert.equal(game.call(start, 20), start);
  assert.deepEqual(game.restore(JSON.stringify(moved)), moved);
  assert.deepEqual(game.restore('{'), start);
  for (const route of ['0R0R','0R0U0L','0A1B','0R1L','0U0D'.repeat(10)]) {
    assert.deepEqual(game.restore(JSON.stringify({ ...moved, route })), start);
  }
});

test('報步可提早到，超過報步數只扣一次，中途離開需確認', () => {
  const bid = game.call(game.fresh(), 3);
  assert.equal(play(bid, '0R0U').score, 2);
  const mid = play(bid, '0R');
  assert.equal(game.undo(mid), mid);
  assert.equal(game.restart(mid, 1), mid);
  assert.equal(game.restart(mid, 1, true).score, -1);
  const lost = play(mid, '0L0R');
  assert.equal(game.view(lost).lost, true);
  assert.equal(lost.score, -1);
  assert.equal(game.undo(lost), lost);
  assert.equal(game.move(lost, 0, 'U'), lost);
  assert.equal(game.restart(game.restore(JSON.stringify(lost))).score, -1);
  assert.equal(game.restart(bid).score, 0);
});

test('直接滑可退步，用完也可退步，過關保留最佳成績', () => {
  const start = game.fresh();
  const lost = play(start, '0R0L'.repeat(9)+'0R');
  assert.equal(game.view(lost).lost, true);
  assert.equal(lost.score, 0);
  assert.equal(game.view(game.undo(lost)).left, 1);
  const complete = play(start, '0R0U');
  const again = play(game.restart(complete), '0R0L0R0U');
  assert.equal(again.score, 2);
  assert.equal(again.best[0], 2);
  assert.equal(game.view(again).won, true);
});
