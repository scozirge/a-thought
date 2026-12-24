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
  const roles = Array.from('FPB').filter(role => grid.includes(role));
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
          const distance = roles[k] === 'B' ? 1 : n;
          for (let step = 1; step <= distance; step++) {
            const dest = cur + jump;
            if (dest < 0 || dest >= n*n) break;
            if (Math.abs(jump) === 1 && Math.floor(cur/n) !== Math.floor(dest/n)) break;
            if (grid[dest] === '#' || p.includes(dest)) break;
            cur = dest;
          }
          if (cur === p[k]) continue;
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

function startAt(level) {
  const best = maps.map((l, i) => i < level ? l.minimum : null);
  return game.restart({ ...game.fresh(), best }, level);
}

test('一般版循序過關，重玩和讀檔不會多解鎖或失去關卡', () => {
  let s = game.fresh();
  for (let i = 0; i < maps.length; i++) {
    for (let j = 0; j < maps.length; j++) {
      assert.equal(game.canPlay(s, j), j <= i);
      if (j > i) assert.equal(game.restart(s, j), s);
    }
    s = play(game.restart(s, i), maps[i].answer);
    assert.equal(game.view(s).won, true);
    s = game.restore(JSON.stringify(game.restart(s, 0)));
    assert.equal(s.level, 0);
  }
  for (let i = 0; i < maps.length; i++) assert.equal(game.restart(s, i).level, i);
});

test('一般版報步失敗不開新關，成功後回玩第一關仍只能開到第二關', () => {
  const failed = play(game.call(game.fresh(), 2), '0R0L');
  assert.equal(game.canPlay(failed, 1), false);
  const won = play(game.call(game.restart(failed), 3), '0R0U');
  const again = play(game.restart(won), '0R0U');
  assert.equal(game.canPlay(again, 1), true);
  assert.equal(game.canPlay(again, 2), false);
});

test('舊存檔若曾跳關，從第一個未過關的起點續玩，保留原有紀錄', () => {
  const skipped = { ...startAt(1), level: 9, route: '1U', selected: 1, bid: 10, score: 20, teacher: true };
  skipped.best[9] = 10;
  for (const source of [game.key, 'aurora-slide-v7']) {
    const s = game.restore(JSON.stringify(skipped), source);
    assert.deepEqual(s, { ...startAt(1), score: 20, best: skipped.best });
    assert.equal(game.canPlay(s, 9), false);
    const playing = play(startAt(9), '1U');
    assert.deepEqual(game.restore(JSON.stringify(playing), source), playing);
  }
});

test('解答版能直接選十關，存檔中的欄位不能開啟解答模式', () => {
  const s = game.fresh();
  assert.ok(!game.saveKeys.includes(game.teacherKey));
  for (const i of [-1, 10, 1.5]) assert.equal(game.canPlay(s, i, true), false);
  for (let i = 0; i < maps.length; i++) {
    const jump = game.restart(s, i, { teacher: true });
    assert.equal(jump.level, i);
    const raw = JSON.stringify({ ...jump, teacher:true });
    assert.deepEqual(game.restore(raw, game.teacherKey), jump);
    assert.equal(game.restore(raw).level, 0);
  }
});

test('北極熊從三步開始練習，第九關加入企鵝，第十關最少十步', () => {
  assert.deepEqual(maps.map(l => l.minimum), [2,3,4,5,6,7,3,4,4,10]);
  assert.deepEqual(maps.map(l => l.limit), [4,5,6,7,8,8,5,6,6,11]);
  assert.deepEqual(maps.slice(6).map(l => l.grid.length), [6,7,7,8]);
  assert.deepEqual(game.levels.slice(6).map(l => l.roles.join('')), ['FB','FB','FPB','FPB']);
});

maps.forEach((m, i) => {
  test('第 ' + (i+1) + ' 關最短解完整、每位同伴必要、報最少步可通關', () => {
    assert.ok(m.grid.every(row => row.length === m.grid.length && /^[.#*FPB]+$/.test(row)));
    const cells = m.grid.join('');
    assert.equal(cells.split('*').length, 2);
    assert.equal(cells.split('F').length, 2);
    assert.equal(cells.split('P').length, (i >= 3 && i < 6) || i >= 8 ? 2 : 1);
    assert.equal(cells.split('B').length, i >= 6 ? 2 : 1);
    const answers = [m.answer, ...(m.otherAnswers ?? [])];
    const result = solve(m);
    assert.equal(result.steps, m.minimum);
    assert.equal(result.ways, i === 8 ? 3 : 1);
    assert.equal(new Set(answers).size, result.ways);
    assert.ok(answers.includes(result.path));
    for (const path of answers) {
      assert.equal(path.length, 2 * m.minimum);
      assert.equal(game.replay(game.levels[i], path)[0], game.levels[i].goal);
    }
    for (let k = 1; k < game.levels[i].start.length; k++) assert.equal(solve(m, k), null);
    const initial = startAt(i);
    if (i >= 6) assert.equal(initial.selected, Number(m.answer[0]));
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
  const start = startAt(3);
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

test('第七關有兩個起步方向，自己決定北極熊走多遠再換雪橇', () => {
  const start = startAt(6);
  const l = game.levels[6];
  assert.equal(start.selected, 1);
  assert.deepEqual(Object.keys(game.dirs).filter(d => game.line(l, l.start, 1, d).length), ['D','L']);
  assert.deepEqual(game.line(l, l.start, 1, 'D'), [16]);
  assert.equal(game.move(start, 1, 'R'), start);
  const walk = game.move(start, start.selected, 'D');
  assert.equal(walk.selected, 1);
  assert.equal(game.view(walk).used, 1);
  assert.equal(game.view(game.move(walk, 0, 'R')).won, false);
  const ready = game.move(walk, walk.selected, 'D');
  assert.equal(ready.selected, 1);
  assert.equal(game.view(ready).pos[1], 22);
  assert.equal(game.view(game.move(ready, 0, 'R')).won, true);
  assert.deepEqual(game.undo(walk), start);
  assert.deepEqual(game.restart(walk), start);
});

test('第八關要在空地讓北極熊和雪橇各轉一次彎，北極熊不越界、不穿過角色', () => {
  const start = startAt(7);
  const l = game.levels[7];
  assert.deepEqual(game.line(l, l.start, 1, 'D'), [18]);
  const walk = play(start, '1D');
  assert.equal(walk.selected, 1);
  assert.equal(game.view(walk).used, 1);
  assert.deepEqual(game.restore(JSON.stringify(walk)), walk);
  const top = play(start, '1U');
  assert.equal(game.move(top, 1, 'U'), top);
  const near = play(walk, '1R0R');
  assert.deepEqual(game.view(near).pos, [18,19]);
  assert.equal(game.move(near, 1, 'L'), near);
  assert.equal(game.view(game.move(near, 0, 'D')).won, true);
});

test('後四關都能用完一般上限通關，第九關可以讓任一位同伴先出發', () => {
  const paths = ['1L1R1D1D0R', '1U1D1D1R0R0D', '2R2L1D0R2R0U', '1U0R1R0R0D0L2U0R0D2L0U'];
  paths.forEach((path,i) => {
    const done = game.view(play(startAt(i+6), path));
    assert.equal(done.won, true);
    assert.equal(done.left, 0);
  });
  const level = maps[8];
  const answers = [level.answer, ...level.otherAnswers];
  assert.deepEqual(new Set(answers.map(path => path[0])), new Set(['1','2']));
  for (const path of answers) {
    const done = play(game.call(startAt(8), level.minimum), path);
    assert.equal(done.score, 3);
  }
});

test('第十關十步最短解，雪橇滑過小屋後還得讓北極熊換位', () => {
  const start = startAt(9);
  const l = game.levels[9];
  assert.equal(game.call(start, 9), start);
  assert.equal(game.call(start, 12), start);
  const turn = play(start, l.answer.slice(0,-6));
  const slide = game.line(l, game.view(turn).pos, 0, 'D');
  assert.deepEqual(slide, [l.goal, l.goal + l.size]);
  const past = game.move(turn, 0, 'D');
  assert.equal(game.view(past).won, false);
  assert.equal(game.view(game.move(past, 0, 'U')).won, false);
  assert.equal(game.view(play(past, '2L0U')).won, true);
});

test('舊版保留總分與仍適用的進度，改版關卡開新局，不因縮短步數扣分', () => {
  const old = { ...game.fresh(), score: 16, best: [2,5,7,5,6,8,8,9,9,10], route: '0R' };
  const fromOld = patch => game.restore(JSON.stringify({ ...old, ...patch }), game.legacyKey);
  assert.deepEqual(fromOld({}).best, [2,5,null,5,6,8,null,null,null,null]);
  assert.equal(fromOld({}).route, '0R');
  assert.equal(fromOld({ route: '0R0L0R0L' }).route, '');
  assert.equal(fromOld({ bid: 5 }).bid, null);
  assert.equal(fromOld({ route: '0R0L0R0U' }).route, '0R0L0R0U');
  const moved = fromOld({ level: 9, selected: 2, bid: 10, route: '1U' });
  assert.equal(moved.level, 2);
  assert.equal(moved.score, 16);
  assert.equal(moved.bid, null);
  assert.equal(moved.route, '');
  assert.equal(moved.selected, 0);
});

test('第二版的進度能續玩前六關，第七關起換圖不扣分也不沿用舊路線', () => {
  const old = { ...game.fresh(), score: 9, level: 6, bid: 8, selected: 2, route: '1L', best: [2,3,4,5,6,7,8,8,9,10] };
  const load = patch => game.restore(JSON.stringify({ ...old, ...patch }), 'aurora-slide-v2');
  assert.deepEqual(load({}), { ...startAt(6), score: 9, best: [2,3,4,5,6,7,null,null,null,null] });
  assert.equal(load({ level: 9, selected: 3, route: '3L' }).route, '');
  const early = load({ level: 0, route: '0R0L0R0L', bid: null, selected: 0 });
  assert.equal(game.view(early).undoable, true);
  assert.equal(game.view(game.undo(early)).left, 1);
});

test('第三版重開第七至十關，第四至六版只重開換圖的第十關，保留總分', () => {
  const old = { ...game.fresh(), score: 17, level: 8, bid: 4, selected: 1, route: '1D', best: [2,3,4,5,6,7,3,4,4,5] };
  const restore = patch => game.restore(JSON.stringify({ ...old, ...patch }), 'aurora-slide-v3');
  for (const level of [6,7,8,9]) {
    const state = restore({ level });
    assert.equal(state.route, '');
    assert.equal(state.bid, null);
    assert.equal(state.score, 17);
    assert.deepEqual(state.best, [2,3,4,5,6,7,null,null,null,null]);
  }
  for (const key of ['aurora-slide-v4','aurora-slide-v5','aurora-slide-v6']) {
    assert.ok(game.saveKeys.includes(key));
    const recent = patch => game.restore(JSON.stringify({ ...old, ...patch }), key);
    assert.equal(recent({}).route, '1D');
    const last = recent({ level: 9, selected: 2, bid: 7, route: '1U' });
    assert.equal(last.route, '');
    assert.equal(last.bid, null);
    assert.equal(last.selected, 1);
    assert.equal(last.score, 17);
    assert.deepEqual(last.best, [2,3,4,5,6,7,3,4,4,null]);
    assert.equal(recent({ level: 9, route: '1U', bid: null }).route, '');
  }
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
  assert.equal(game.restart(mid), mid);
  assert.equal(game.restart(mid, 0, { confirmed:true }).score, -1);
  assert.equal(game.restart(mid, 1, { confirmed:true }), mid);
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
