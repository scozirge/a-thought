'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const maps = require('../levels.js');
const game = require('../game.js');

// 只從原始文字地圖重建棋盤和路線，不沿用遊戲的碰撞判斷。
// 按層展開，合併同一層到相同局面的路線數，避免漏算另一個最優解。
function solve(map, frozen = -1, allowLeap = true) {
  const n = map.grid.length;
  const grid = map.grid.join('');
  const home = grid.indexOf('*');
  const roles = Array.from('FPBR').filter(role => grid.includes(role));
  const start = roles.map(role => grid.indexOf(role));
  const jumps = [-n, 1, n, -1];
  let frontier = new Map([[start.join(), { p: start, ways: 1, path: '' }]]);
  const visited = new Set(frontier.keys());
  for (let depth = 0; depth < map.limit; depth++) {
    const next = new Map();
    let total = 0, answer = '';
    for (const { p, ways, path } of frontier.values()) {
      // 最後一步必須由雪橇到家，不再展開用完步數的其他局面。
      const last = depth + 1 === map.limit;
      for (let k = 0; k < (last ? 1 : p.length); k++) {
        if (k === frozen) continue;
        for (const [d, jump] of jumps.entries()) {
          let cur = p[k];
          const distance = roles[k] === 'R' ? 2 : roles[k] === 'B' ? 1 : n;
          for (let step = 1; step <= distance; step++) {
            const dest = cur + jump;
            if (dest < 0 || dest >= n*n) break;
            if (Math.abs(jump) === 1 && Math.floor(cur/n) !== Math.floor(dest/n)) break;
            const leap = allowLeap && roles[k] === 'R' && step === 1;
            if (!leap && (grid[dest] === '#' || p.includes(dest))) break;
            cur = dest;
          }
          if (cur === p[k]) continue;
          if (roles[k] === 'R' && cur !== p[k] + 2*jump) continue;
          const route = path + k + 'URDL'[d];
          if (k === 0 && cur === home) {
            total += ways;
            answer = route;
            continue;
          }
          if (last) continue;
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

test('前五關能多走兩步，第六至九關能多走一步，第十關沒有多餘步數', () => {
  assert.equal(maps.length, 10);
  assert.deepEqual(maps.map(l => l.limit), [4,5,6,7,8,8,9,9,10,10]);
  maps.forEach((l, i) => {
    assert.equal(l.limit - l.minimum, i < 5 ? 2 : i < 9 ? 1 : 0);
    if (i > 0) assert.ok(l.minimum >= maps[i-1].minimum);
  });
  assert.equal(maps.at(-1).minimum, maps.at(-1).limit);
});

maps.forEach((m, i) => {
  test('第 ' + (i+1) + ' 關最短解唯一、每位同伴必要、報最少步可通關', () => {
    assert.ok(m.grid.every(row => row.length === m.grid.length && /^[.#*FPBR]+$/.test(row)));
    const cells = m.grid.join('');
    assert.equal(cells.split('*').length, 2);
    assert.equal(cells.split('F').length, 2);
    assert.equal(cells.split('P').length, i >= 3 ? 2 : 1);
    assert.equal(cells.split('B').length, i === 6 || i >= 8 ? 2 : 1);
    assert.equal(cells.split('R').length, i >= 7 ? 2 : 1);
    assert.deepEqual(solve(m), { steps: m.minimum, ways: 1, path: m.answer });
    for (let k = 1; k < game.levels[i].start.length; k++) assert.equal(solve(m, k), null);
    if (i === 7 || i === 9) assert.equal(solve(m, -1, false), null);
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

test('北極熊只走一格，可以在空地停住，也不能走進樹或同伴的位置', () => {
  const start = game.restart(game.fresh(), 6);
  const l = game.levels[6];
  assert.deepEqual(game.line(l, l.start, 2, 'R'), [21]);
  const walk = play(start, '2R');
  assert.equal(game.view(walk).used, 1);
  assert.equal(game.view(walk).pos[2], 21);
  assert.equal(game.move(walk, 2, 'U'), walk);
  const below = play(start, '2D');
  assert.equal(game.move(below, 2, 'D'), below);
  assert.deepEqual(game.view(game.undo(walk)).pos, l.start);
});

test('雪兔能越過樹和北極熊，落點被占、撞樹或越界時不動也不扣步', () => {
  const last = game.restart(game.fresh(), 9);
  const l = game.levels[9];
  assert.deepEqual(game.line(l, l.start, 3, 'L'), [15]);
  assert.equal(game.move(last, 3, 'U'), last);
  const jumped = play(last, '3L');
  assert.equal(game.view(jumped).pos[3], 15);
  assert.equal(game.view(jumped).used, 1);
  assert.deepEqual(game.restore(JSON.stringify(jumped)), jumped);
  const right = play(last, '3R');
  assert.equal(game.move(right, 3, 'R'), right);
  const eighth = game.restart(game.fresh(), 7);
  assert.equal(game.move(eighth, 2, 'D'), eighth);
  const ninth = game.restart(game.fresh(), 8);
  const blocked = play(ninth, '2L');
  assert.equal(game.move(blocked, 3, 'R'), blocked);
  const ready = play(blocked, '2L');
  const leap = game.move(ready, 3, 'R');
  assert.deepEqual(game.view(leap).pos.slice(2), [87,88]);
  assert.equal(game.view(leap).used, 3);
  assert.deepEqual(game.view(game.undo(leap)).pos, game.view(ready).pos);
});

test('舊版保留總分與仍適用的進度，改版關卡開新局，不因縮短步數扣分', () => {
  const old = { ...game.fresh(), score: 16, best: [2,5,7,5,6,8,8,9,9,10], route: '0R' };
  const fromOld = patch => game.restore(JSON.stringify({ ...old, ...patch }), true);
  assert.deepEqual(fromOld({}).best, [2,5,null,5,6,8,null,null,null,null]);
  assert.equal(fromOld({}).route, '0R');
  assert.equal(fromOld({ route: '0R0L0R0L' }).route, '');
  assert.equal(fromOld({ bid: 5 }).bid, null);
  assert.equal(fromOld({ route: '0R0L0R0U' }).route, '0R0L0R0U');
  const moved = fromOld({ level: 9, selected: 2, bid: 10, route: '1U' });
  assert.equal(moved.level, 9);
  assert.equal(moved.score, 16);
  assert.equal(moved.bid, null);
  assert.equal(moved.route, '');
  assert.equal(moved.selected, 0);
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
  assert.equal(game.call(start, 5), start);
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
  const lost = play(start, '0R0L0R0L');
  assert.equal(game.view(lost).lost, true);
  assert.equal(lost.score, 0);
  assert.equal(game.view(game.undo(lost)).left, 1);
  const complete = play(start, '0R0U');
  const again = play(game.restart(complete), '0R0L0R0U');
  assert.equal(again.score, 2);
  assert.equal(again.best[0], 2);
  assert.equal(game.view(again).won, true);
});
