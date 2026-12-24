(() => {
  'use strict';
  const G = window.Aurora;
  const $ = id => document.getElementById(id);
  const icon = name => '<svg aria-hidden="true"><use href="#i-' + name + '"/></svg>';
  const characters = {
    F: { icon: 'santa', name: '聖誕老公公', verb: '滑' },
    P: { icon: 'penguin', name: '企鵝', verb: '滑' },
    B: { icon: 'bear', name: '北極熊', verb: '走', hint: '北極熊走 1 格' }
  };
  const words = { U: '上', R: '右', D: '下', L: '左' };
  const arrows = { U: '↑', R: '→', D: '↓', L: '←' };
  const shortcuts = { ArrowUp:'U', ArrowRight:'R', ArrowDown:'D', ArrowLeft:'L', w:'U', d:'R', s:'D', a:'L' };
  const board = $('board'), dialog = $('dialog'), content = $('content');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const teacher = new URLSearchParams(location.search).get('tip') === 'true';
  const progressKey = teacher ? G.teacherKey : G.key;
  let s = G.fresh();
  let shown = -1, gesture = null, motion = null, noticeTimer, cast;
  try {
    for (const key of teacher ? [G.teacherKey] : G.saveKeys) {
      const saved = localStorage.getItem(key);
      if (saved === null) continue;
      s = G.restore(saved, key);
      break;
    }
  } catch { $('storage-note').hidden = false; }

  function save() {
    try { localStorage.setItem(progressKey, JSON.stringify(s)); }
    catch { $('storage-note').hidden = false; }
  }
  function say(text, visible = false) {
    clearTimeout(noticeTimer);
    const feedback = $('feedback');
    feedback.textContent = text;
    feedback.classList.toggle('sr', !visible);
    if (visible) {
      const v = G.view(s);
      feedback.classList.toggle('high', v.pos[s.selected] >= v.level.cells.length / 2);
      noticeTimer = setTimeout(() => feedback.classList.add('sr'), 1500);
    }
  }
  function locate(el, cell, n) {
    el.style.setProperty('--col', cell % n);
    el.style.setProperty('--row', Math.floor(cell / n));
  }
  function createBoard(l) {
    cast = l.roles.map(role => characters[role]);
    board.style.setProperty('--n', l.size);
    board.setAttribute('aria-label', l.size + ' 乘 ' + l.size + '，讓雪橇停在小屋');
    $('terrain').innerHTML = Array.from(l.cells, (c, i) => {
      if (c === '#') return '<div class="wood">' + icon('tree') + '</div>';
      const snow = (i % l.size + Math.floor(i / l.size)) % 2;
      const ice = c === '.' && [1,4,10].includes(i % 13) ?
        '<svg class="ice" aria-hidden="true"><use href="#i-ice"/></svg>' : '';
      return '<div' + (snow ? ' class="snow"' : '') + '>' + ice + '</div>';
    }).join('');
    locate($('goal'), l.goal, l.size);
    $('goal').setAttribute('aria-label', '收禮人家，第' + (Math.floor(l.goal / l.size)+1) +
      '排第' + (l.goal%l.size+1) + '格');
    $('actors').innerHTML = l.start.map((_, a) =>
      '<button class="actor" data-animal="' + a + '">' + icon(cast[a].icon) + '</button>'
    ).join('');
    shown = s.level;
  }
  function showRoutes(v) {
    const layer = $('hints');
    layer.replaceChildren();
    const l = v.level;
    if (!v.live) return;
    const marks = document.createDocumentFragment();
    for (const dir of Object.keys(G.dirs)) {
      const cells = G.line(l, v.pos, s.selected, dir);
      cells.forEach((cell, i) => {
        const last = i === cells.length - 1, home = cell === l.goal;
        const mark = document.createElement(last ? 'button' : 'div');
        mark.className = last ? 'mark' + (home ? ' arrive' : '') : 'track' + (home ? ' pass' : '');
        mark.dataset.dir = dir;
        if (last) {
          const rotation = { U:-90, R:0, D:90, L:180 }[dir];
          mark.innerHTML = '<svg aria-hidden="true" viewBox="0 0 32 32">' +
            (home ? '<circle cx="16" cy="16" r="16" fill="var(--paper)"/>' : '') +
            '<g transform="rotate(' + rotation + ' 16 16)"><use href="#i-go" x="3" y="3" width="26" height="26"/></g></svg>';
          mark.setAttribute('aria-label', cast[s.selected].name + '往' + words[dir] + cast[s.selected].verb + '到第' +
            (Math.floor(cell/l.size) + 1) + '排第' + (cell%l.size + 1) + '格');
        }
        locate(mark, cell, l.size);
        marks.appendChild(mark);
      });
    }
    layer.appendChild(marks);
  }
  function showAnswer(v) {
    if (!teacher) return;
    const paths = [v.level.answer, ...(v.level.otherAnswers ?? [])];
    const match = paths.find(path => path.startsWith(s.route));
    const path = match ?? v.level.answer;
    const parts = path.match(/../g).map(([a, d], i) =>
      '<li class="' + (match && i < v.used ? 'past' : '') + '">' + (i+1) +
      icon(cast[a].icon) + '<span class="sr">' + cast[a].name + '</span>' + ' ' + arrows[d] + '</li>');
    $('answer').hidden = false;
    $('answer').innerHTML = '<h2>從起點出發 · 最少 ' + v.level.minimum + ' 步</h2><ol>' +
      parts.join('') + '</ol>' + (match ? '' : '<p>目前走法和最短路線不同。</p>');
  }
  function draw() {
    const v = G.view(s), l = v.level;
    if (shown !== s.level) createBoard(l);
    $('stage').textContent = '第 ' + (s.level + 1) + ' 關';
    $('levels').setAttribute('aria-label', '選關，目前第 ' + (s.level + 1) + ' 關');
    $('used').textContent = v.used;
    $('limit').textContent = v.limit;
    $('goal').classList.toggle('covered', v.pos.includes(l.goal));
    v.pos.forEach((cell, i) => {
      const actor = $('actors').children[i];
      locate(actor, cell, l.size);
      actor.setAttribute('aria-pressed', String(i === s.selected));
      actor.setAttribute('aria-label', (cast[i].hint || cast[i].name) + '，第' + (Math.floor(cell/l.size)+1) +
        '排第' + (cell%l.size+1) + '格' + (cell === l.goal ? '，停在小屋' : ''));
      actor.classList.toggle('at-home', cell === l.goal);
      if (i === 0) {
        const horizontal = s.route.match(/0[LR]/g);
        actor.classList.toggle('left', horizontal ? horizontal.at(-1) === '0L' : l.goal%l.size < cell%l.size);
      }
    });
    showRoutes(v);
    $('undo').disabled = !v.undoable;
    $('counter').classList.toggle('low', v.left <= 2);
    $('counter').setAttribute('aria-label', '走了 ' + v.used + ' 步，上限 ' + v.limit + ' 步');
    $('counter').hidden = v.won;
    $('after').hidden = !v.won;
    $('after').textContent = s.level === G.levels.length - 1 ? '選關' : '下一關';
    showAnswer(v);
  }

  function replace(next) {
    if (s === next) return;
    s = next;
    save();
    draw();
  }
  function choose(i) {
    if (motion || dialog.open) return;
    const next = G.select(s, i);
    if (next === s) return;
    replace(next);
    say('選了' + cast[i].name);
  }
  function slide(dir, actor = s.selected) {
    if (motion || dialog.open) return;
    const before = G.view(s);
    if (!before.live) return;
    const next = G.move(s, actor, dir);
    if (next === s) {
      choose(actor);
      say('這邊被擋住了', true);
      return;
    }
    const v = G.view(next), n = v.level.size;
    const start = before.pos[actor], end = v.pos[actor];
    const dx = start % n - end % n, dy = Math.floor(start/n) - Math.floor(end/n);
    const passed = actor === 0 && !v.won && G.line(v.level, before.pos, actor, dir).includes(v.level.goal);
    replace(next);
    const piece = $('actors').children[actor];
    const finish = () => {
      board.classList.remove('busy');
      piece.classList.remove('moving');
      motion = null;
      if (v.won || v.lost) result(v);
      else if (passed) say('滑過頭了！', true);
      else say(cast[actor].name + '往' + words[dir] + cast[actor].verb + '，剩下 ' + v.left + ' 步');
    };
    if (reduced.matches || !piece.animate) { finish(); return; }
    board.classList.add('busy');
    piece.classList.add('moving');
    const pose = (t, lift = 0, tilt = 0) => ({
      transform: 'translate(' + dx*100*(1-t) + '%,' + (dy*100*(1-t)-lift) + '%) ' +
        'rotate(' + tilt + 'deg)'
    });
    if (v.level.roles[actor] === 'B') {
      motion = piece.animate([
        pose(0), pose(.5, 8, dx > 0 ? -8 : 8), pose(1)
      ], { duration: 210, easing: 'ease-in-out' });
    } else {
      motion = piece.animate([pose(0), pose(1)], {
        duration: 115 + Math.sqrt(Math.abs(dx+dy)) * 58, easing: 'cubic-bezier(.22,.36,.4,1)'
      });
    }
    motion.onfinish = finish;
  }
  function undo() {
    if (motion || dialog.open) return;
    replace(G.undo(s));
    say('剩下 ' + G.view(s).left + ' 步');
  }
  function change(level) {
    if (motion || !G.canPlay(s, level, teacher)) return;
    close();
    replace(G.restart(s, level, { teacher }));
    say('第 ' + (level+1) + ' 關');
  }

  function btn(action, label, cls = 'primary') {
    return '<button class="' + cls + '" data-action="' + action + '">' + label + '</button>';
  }
  function actions(a, left, b, right) {
    return '<div class="choices">' + btn(a, left, 'pale') + btn(b, right) + '</div>';
  }
  function close() { if (dialog.open) dialog.close(); }
  function modal(kind, title, html) {
    gesture = null;
    dialog.className = kind;
    content.innerHTML = '<h2 id="dialog-title">' + title + '</h2>' + html;
    if (!dialog.open) dialog.showModal();
    else $('dismiss').focus();
  }
  function levelList() {
    if (motion) return;
    const tiles = G.levels.map((_, i) => {
      if (!G.canPlay(s, i, teacher)) {
        return '<button data-level="' + i + '" disabled aria-label="第 ' + (i+1) +
          ' 關，尚未解鎖" title="先通過第 ' + i + ' 關">' + (i+1) + icon('lock') + '</button>';
      }
      const done = s.best[i] !== null;
      const record = done ? '已通過' : '未完成';
      return '<button data-level="' + i + '" class="' + (done ? 'done' : '') +
        '" aria-current="' + (i === s.level) + '" aria-label="第 ' + (i+1) + ' 關，' +
        record + '">' + (i+1) + (done ? icon('check') : '') + '</button>';
    });
    modal('levels', '選關', '<div class="list">' + tiles.join('') + '</div>');
  }
  function result(v) {
    if (v.won) {
      const last = s.level === G.levels.length-1;
      const finished = s.best.every(Boolean);
      modal('win', '成功送達禮物!',
        '<div class="result-art">' + icon('santa') + icon('gift') + icon('house') + '</div>' +
        (finished && last ? '<p class="finished">十關都過了！</p>' : '') +
        actions('again', '再玩一次', last ? 'levels' : 'next', last ? '選關' : '下一關'));
    } else {
      modal('loss', '步數用完了', actions('again', '重來', 'undo', '退一步'));
    }
  }
  $('dismiss').onclick = close;
  $('levels').onclick = levelList;
  $('undo').onclick = undo;
  $('reset').onclick = () => change(s.level);
  $('after').onclick = () => {
    if (!motion && G.view(s).won) {
      if (s.level === G.levels.length - 1) levelList();
      else change(s.level + 1);
    }
  };
  content.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.dataset.level !== undefined) {
      const level = Number(b.dataset.level);
      if (s.level === level) close();
      else change(level);
      return;
    }
    switch (b.dataset.action) {
      case 'again': change(s.level); break;
      case 'next': change(s.level + 1); break;
      case 'levels': levelList(); break;
      case 'undo': close(); undo(); break;
    }
  });
  function tap(target) {
    const token = target.closest('[data-animal]');
    const way = target.closest('[data-dir]');
    if (token) choose(Number(token.dataset.animal));
    else if (way) slide(way.dataset.dir);
  }
  // 避免瀏覽器把快速滑動當成慣性捲動，吃掉接著點的工具列按鈕。
  board.addEventListener('touchmove', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  board.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !e.isPrimary || motion || dialog.open || gesture) return;
    const token = e.target.closest('[data-animal]');
    gesture = { id: e.pointerId, x: e.clientX, y: e.clientY, target: e.target,
      actor: token ? Number(token.dataset.animal) : s.selected };
    board.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  board.addEventListener('pointerup', e => {
    if (e.pointerId !== gesture?.id) return;
    const g = gesture;
    gesture = null;
    const dx = e.clientX-g.x, dy = e.clientY-g.y;
    if (Math.max(Math.abs(dx),Math.abs(dy)) < 13) tap(g.target);
    else slide(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'L':'R') : (dy < 0 ? 'U':'D'), g.actor);
  });
  board.addEventListener('click', e => { if (!e.detail) tap(e.target); });
  function cancel() { gesture = null; }
  for (const name of ['pointercancel','lostpointercapture','contextmenu']) board.addEventListener(name, cancel);
  window.addEventListener('blur', cancel);
  window.addEventListener('resize', cancel);
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape') cancel();
    if (dialog.open || e.ctrlKey || e.altKey || e.metaKey || gesture) return;
    const dir = shortcuts[e.key] || shortcuts[e.key.toLowerCase()];
    if (dir) {
      e.preventDefault();
      if (!e.repeat) slide(dir);
    } else if (/^[1-3]$/.test(e.key)) choose(G.levels[s.level].roles.indexOf('FPB'[Number(e.key)-1]));
    else if (e.key === 'Backspace' || e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (!e.repeat) undo();
    }
  });
  draw();
})();
