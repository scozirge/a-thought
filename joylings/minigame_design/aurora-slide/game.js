(function () {
  'use strict';
  const data = typeof module !== 'undefined' ? require('./levels.js') : window.AuroraLevels;
  const dirs = { U: [0, -1], R: [1, 0], D: [0, 1], L: [-1, 0] };
  const levels = data.map(({ grid, ...rest }) => {
    const cells = grid.join('');
    const roles = [...'FPB'].filter(role => cells.includes(role));
    const start = roles.map(role => cells.indexOf(role));
    return { ...rest, size: grid.length, cells, roles, start, goal: cells.indexOf('*') };
  });
  const key = 'aurora-slide-v8', teacherKey = key + '-teacher', legacyKey = 'aurora-slide-v1';
  const previousKey = 'aurora-slide-v7';
  const sameFirstNine = ['aurora-slide-v6', 'aurora-slide-v5', 'aurora-slide-v4'];
  const saveKeys = [key, previousKey, ...sameFirstNine, 'aurora-slide-v3', 'aurora-slide-v2', legacyKey];
  const firstActor = l => l.roles.indexOf(l.firstRole ?? 'F');
  const fresh = () => ({
    level: 0, route: '', selected: 0, bid: null, best: levels.map(() => null), score: 0
  });
  const integer = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  const validBid = (l, n) => n === null || integer(n, l.minimum, l.limit);

  // 回傳可點的格子，最後一格是落點。北極熊在相鄰的第一格就停。
  function line(level, positions, actor, dir) {
    if (!integer(actor, 0, positions.length - 1) || !Object.hasOwn(dirs, dir)) return [];
    const [dx, dy] = dirs[dir], n = level.size;
    const bear = level.roles[actor] === 'B';
    let x = positions[actor] % n, y = Math.floor(positions[actor] / n);
    const cells = [];
    for (;;) {
      x += dx;
      y += dy;
      const cell = y * n + x;
      if (x < 0 || x >= n || y < 0 || y >= n ||
          level.cells[cell] === '#' || positions.includes(cell)) return cells;
      cells.push(cell);
      if (bear) return cells;
    }
  }

  function replay(level, route, limit = level.limit) {
    if (typeof route !== 'string' || route.length > limit * 2 ||
        !/^(?:[0-2][URDL])*$/.test(route)) return null;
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

  // 以第一個沒有通關紀錄的關卡為界。回玩前面的關卡不會讓進度倒退。
  function lastUnlocked(s) {
    const first = s.best.indexOf(null);
    return first < 0 ? levels.length - 1 : first;
  }

  function canPlay(s, level, teacher = false) {
    return integer(level, 0, levels.length - 1) && (teacher || level <= lastUnlocked(s));
  }

  function restart(s, level = s.level, { confirmed = false, teacher = false } = {}) {
    if (!canPlay(s, level, teacher)) return s;
    const penalty = view(s).atRisk;
    if (penalty && !confirmed) return s;
    return { ...s, level, bid: null, route: '', selected: firstActor(levels[level]), score: s.score - Number(penalty) };
  }

  function restore(raw, sourceKey = key) {
    const clean = fresh();
    try {
      const r = JSON.parse(raw);
      if (!r || typeof r !== 'object') return clean;
      if (Number.isSafeInteger(r.score)) clean.score = r.score;
      // 第四至六版只有第十關地圖不同，更早的版本能續玩前六關。
      const teacher = sourceKey === teacherKey;
      const sameMap = i => teacher || sourceKey === key || sourceKey === previousKey ||
        i < (sameFirstNine.includes(sourceKey) ? 9 : 6);
      clean.best = levels.map((l, i) =>
        sameMap(i) && integer(r.best?.[i], l.minimum, l.limit) ? r.best[i] : null);
      if (!integer(r.level, 0, levels.length - 1)) return clean;
      // 舊版可跳關。保留原有成績，但不把越過未完成關卡的棋局帶回一般版。
      clean.level = canPlay(clean, r.level, teacher) ? r.level : lastUnlocked(clean);
      const level = levels[clean.level];
      clean.selected = firstActor(level);
      if (clean.level !== r.level || !sameMap(r.level) || !validBid(level, r.bid)) return clean;
      const pos = replay(level, r.route, r.bid ?? level.limit);
      if (!pos || (sourceKey === legacyKey && r.bid === null && r.route.length === level.limit * 2 &&
          pos[0] !== level.goal)) return clean;
      clean.bid = r.bid;
      clean.route = r.route;
      if (integer(r.selected, 0, level.start.length - 1)) clean.selected = r.selected;
      return clean;
    } catch { return clean; }
  }

  const api = { levels, dirs, key, teacherKey, saveKeys, legacyKey, fresh, line, replay, view, move, select, call, undo, reward, canPlay, restart, restore };
  if (typeof module !== 'undefined') module.exports = api;
  else window.Aurora = api;
})();
