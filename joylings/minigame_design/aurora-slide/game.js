(function () {
  'use strict';
  const data = typeof module !== 'undefined' ? require('./levels.js') : window.AuroraLevels;
  const dirs = { U: [0, -1], R: [1, 0], D: [0, 1], L: [-1, 0] };
  const levels = data.map(({ grid, ...rest }) => {
    const cells = grid.join('');
    const start = [...'FPR'].map(s => cells.indexOf(s)).filter(i => i >= 0);
    return { ...rest, size: grid.length, cells, start, goal: cells.indexOf('*') };
  });
  const key = 'aurora-slide-v1';
  const fresh = () => ({
    level: 0, route: '', selected: 0, bid: null, best: levels.map(() => null), score: 0
  });
  const integer = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  const validBid = (l, n) => n === null || integer(n, l.minimum, l.limit);

  // 計算到遇到障礙之前的所有格子。只有最後一格能停下來。
  function line(level, positions, actor, dir) {
    if (!integer(actor, 0, positions.length - 1) || !Object.hasOwn(dirs, dir)) return [];
    const [dx, dy] = dirs[dir], n = level.size;
    let x = positions[actor] % n, y = Math.floor(positions[actor] / n);
    const cells = [];
    for (;;) {
      x += dx;
      y += dy;
      const cell = y * n + x;
      if (x < 0 || x >= n || y < 0 || y >= n ||
          level.cells[cell] === '#' || positions.includes(cell)) return cells;
      cells.push(cell);
    }
  }

  function replay(level, route, limit = level.limit) {
    if (typeof route !== 'string' || route.length > limit * 2 ||
        !/^(?:[012][URDL])*$/.test(route)) return null;
    const pos = level.start.slice();
    for (let i = 0; i < route.length; i += 2) {
      if (pos[0] === level.goal) return null;
      const actor = Number(route[i]);
      const path = line(level, pos, actor, route[i + 1]);
      if (!path.length) return null;
      pos[actor] = path.at(-1);
    }
    return pos;
  }

  function view(s) {
    const level = levels[s.level], limit = s.bid ?? level.limit;
    const pos = replay(level, s.route, limit);
    const used = s.route.length / 2, left = limit - used;
    const won = pos[0] === level.goal;
    const lost = !won && left === 0;
    const live = !won && !lost;
    const pledged = s.bid !== null;
    return {
      level, pos, limit, used, left, won, lost, live, pledged,
      undoable: !pledged && !won && used > 0,
      atRisk: live && pledged && used > 0,
      delta: won ? reward(level, s.bid) : lost && pledged ? -1 : 0
    };
  }

  function reward(level, bid) {
    return bid === null ? 1 : bid === level.minimum ? 3 : 2;
  }

  // 狀態只在有效移動的那一刻結算，重繪、讀檔都不會重複計分。
  function move(s, actor, dir) {
    const v = view(s);
    if (!v.live || typeof dir !== 'string' || !line(v.level, v.pos, actor, dir).length) return s;
    const next = { ...s, selected: actor, route: s.route + actor + dir };
    const end = view(next);
    next.score += end.delta;
    if (end.won) {
      next.best = s.best.slice();
      next.best[s.level] = Math.min(s.best[s.level] ?? Infinity, end.used);
    }
    return next;
  }

  function select(s, actor) {
    if (!integer(actor, 0, levels[s.level].start.length - 1) || !view(s).live) return s;
    return { ...s, selected: actor };
  }

  function call(s, bid) {
    if (s.route || !validBid(levels[s.level], bid)) return s;
    return { ...s, bid };
  }

  function undo(s) {
    if (!view(s).undoable) return s;
    return { ...s, selected: Number(s.route.at(-2)), route: s.route.slice(0, -2) };
  }

  function restart(s, level = s.level, confirmed = false) {
    if (!integer(level, 0, levels.length - 1)) return s;
    const penalty = view(s).atRisk;
    if (penalty && !confirmed) return s;
    return { ...s, level, bid: null, route: '', selected: 0, score: s.score - Number(penalty) };
  }

  function restore(raw) {
    const clean = fresh();
    try {
      const r = JSON.parse(raw);
      if (!r || typeof r !== 'object') return clean;
      if (Number.isSafeInteger(r.score)) clean.score = r.score;
      clean.best = levels.map((l, i) =>
        integer(r.best?.[i], l.minimum, l.limit) ? r.best[i] : null);
      if (!integer(r.level, 0, levels.length - 1)) return clean;
      const level = levels[r.level];
      clean.level = r.level;
      if (!validBid(level, r.bid) || !replay(level, r.route, r.bid ?? level.limit)) return clean;
      clean.bid = r.bid;
      clean.route = r.route;
      if (integer(r.selected, 0, level.start.length - 1)) clean.selected = r.selected;
      return clean;
    } catch { return clean; }
  }

  const api = { levels, dirs, key, fresh, line, replay, view, move, select, call, undo, reward, restart, restore };
  if (typeof module !== 'undefined') module.exports = api;
  else window.Aurora = api;
})();
