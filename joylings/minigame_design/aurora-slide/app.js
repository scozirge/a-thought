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
  const introduced = new Set();
  const words = { U: '上', R: '右', D: '下', L: '左' };
  const arrows = { U: '↑', R: '→', D: '↓', L: '←' };
  const shortcuts = { ArrowUp:'U', ArrowRight:'R', ArrowDown:'D', ArrowLeft:'L', w:'U', d:'R', s:'D', a:'L' };
  const board = $('board'), dialog = $('dialog'), content = $('content');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const teacher = new URLSearchParams(location.search).get('tip') === 'true';
  const progressKey = teacher ? G.teacherKey : G.key;
  const audioKey = G.legacyKey + '-audio';
  let s = G.fresh(), sound = false, audio;
  let shown = -1, gesture = null, motion = null, noticeTimer;
  let bid, destination, cast;
  try {
    for (const key of teacher ? [G.teacherKey] : G.saveKeys) {
      const saved = localStorage.getItem(key);
      if (saved === null) continue;
      s = G.restore(saved, key);
      break;
    }
    sound = localStorage.getItem(audioKey) === 'on';
  } catch { $('storage-note').hidden = false; }

  function save() {
    try { localStorage.setItem(progressKey, JSON.stringify(s)); }
    catch { $('storage-note').hidden = false; }
  }
  function soundButton() {
    const b = $('sound');
    if (!b) return;
    b.setAttribute('aria-pressed', String(sound));
    b.innerHTML = icon(sound ? 'sound' : 'quiet') + (sound ? '音效開' : '音效關');
  }
  function chime(notes) {
    if (!sound || !window.AudioContext) return;
    try {
      audio ??= new AudioContext();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      notes.forEach((hz, i) => {
        const start = audio.currentTime + .107 * i;
        const note = audio.createOscillator(), gain = audio.createGain();
        note.frequency.value = hz;
        gain.gain.setValueAtTime(.001, start);
        gain.gain.exponentialRampToValueAtTime(.09, start + .014);
        gain.gain.exponentialRampToValueAtTime(.001, start + .32);
        note.connect(gain).connect(audio.destination);
        note.start(start);
        note.stop(start + .34);
      });
    } catch { sound = false; soundButton(); }
  }
  function say(text, hint = '') {
    clearTimeout(noticeTimer);
    const feedback = $('feedback');
    feedback.textContent = hint || text;
    feedback.classList.toggle('sr', !hint);
    if (hint) {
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
    $('bid').disabled = v.atRisk;
    const after = v.won ? (s.level < G.levels.length - 1 ? '下一關' : '選關') : '重來';
    const label = v.live ? '走了 ' + v.used + ' 步，上限 ' + v.limit + ' 步，' +
      '最少 ' + l.minimum + ' 步' + (v.atRisk ? '，挑戰中' : '，報步數') : after;
    $('bid').classList.toggle('pledged', v.pledged);
    $('bid').classList.toggle('low', v.left <= 2 && v.live);
    $('bid').setAttribute('aria-label', label);
    $('bid').title = label;
    $('counter').hidden = !v.live;
    $('after').hidden = v.live;
    $('after').textContent = after;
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
    announceSelection('選了' + cast[i].name);
  }
  function announceSelection(text) {
    const piece = cast[s.selected];
    say(text, introduced.has(piece) ? '' : piece.hint);
    if (piece.hint) introduced.add(piece);
  }
  function slide(dir, actor = s.selected) {
    if (motion || dialog.open) return;
    const before = G.view(s);
    if (!before.live) return;
    const next = G.move(s, actor, dir);
    if (next === s) {
      choose(actor);
      say('這邊被擋住了', '這邊被擋住了');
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
      if (v.won || v.lost) {
        chime(v.won ? [523,659,784,1047] : [392,294]);
        result();
      } else if (passed) say('滑過頭了，要停在小屋', '滑過頭了！');
      else say(cast[actor].name + '往' + words[dir] + cast[actor].verb + '，剩下 ' + v.left + ' 步');
    };
    chime([392 + 60 * actor]);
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
  function change(level, confirmed = false) {
    if (motion || !G.canPlay(s, level, teacher)) return;
    if (!confirmed && G.view(s).atRisk) {
      destination = level;
      modal('leave', '放棄這次挑戰？', '<p>離開會扣 1 分。</p>' +
        actions('close', '繼續玩', 'leave', '放棄'));
      return;
    }
    close();
    replace(G.restart(s, level, { confirmed, teacher }));
    announceSelection('第 ' + (level+1) + ' 關');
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
    const tiles = G.levels.map((l, i) => {
      if (!G.canPlay(s, i, teacher)) {
        return '<button data-level="' + i + '" disabled aria-label="第 ' + (i+1) +
          ' 關，尚未解鎖" title="先通過第 ' + i + ' 關">' + (i+1) + icon('lock') + '</button>';
      }
      const best = s.best[i];
      const mark = best === l.minimum ? icon('star') : best ? icon('check') : '';
      const record = best ? '最佳 ' + best + ' 步' : '未完成';
      return '<button data-level="' + i + '" class="' + (best ? 'done' : '') +
        '" aria-current="' + (i === s.level) + '" aria-label="第 ' + (i+1) + ' 關，' +
        record + '" title="' + record + '">' + (i+1) + mark + '</button>';
    });
    modal('levels', '選關', '<div class="list">' + tiles.join('') + '</div>');
  }
  function result() {
    const v = G.view(s);
    if (v.won) {
      const last = s.level === G.levels.length-1;
      const best = v.used === v.level.minimum;
      const finished = s.best.every(Boolean);
      modal('win', '成功送達禮物!',
        '<div class="result-art">' + icon('santa') + icon('gift') + icon('house') + '</div>' +
        (finished && last ? '<p class="finished">十關都過了！</p>' : '') +
        '<p class="summary">' + (best ? icon('star') : '') + v.used + ' 步　<b>＋' + v.delta + ' 分</b></p>' +
        actions('again', '再玩一次', last ? 'levels' : 'next', last ? '選關' : '下一關'));
    } else {
      modal('loss', v.pledged ? '挑戰沒成功' : '步數用完了',
        (v.pledged ? '<b class="points">−1 分</b>' + actions('again', '重來', 'bid', '再報一次')
          : actions('again', '重來', 'undo', '退一步')));
    }
  }
  function bidInfo() {
    const l = G.levels[s.level];
    $('bid-value').textContent = bid + ' 步';
    $('bid-points').textContent = '成功 ＋' + G.reward(l, bid) + ' 分';
    if (l.minimum !== l.limit) {
      content.querySelector('[data-action="minus"]').disabled = bid === l.minimum;
      content.querySelector('[data-action="plus"]').disabled = bid === l.limit;
    }
  }
  function bidDialog() {
    const v = G.view(s);
    bid = s.bid ?? v.level.minimum;
    const stepper = v.level.minimum === v.level.limit ?
      '<div class="stepper"><output id="bid-value"></output></div>' :
      '<div class="stepper"><button class="pale" data-action="minus" aria-label="少一步">' +
        icon('minus') + '</button><output id="bid-value" aria-live="polite"></output>' +
        '<button class="pale" data-action="plus" aria-label="多一步">' + icon('plus') + '</button></div>';
    modal('pledge', '報步數', '<p>最少 ' + v.level.minimum + ' 步</p>' + stepper +
      '<div class="earn"><b id="bid-points"></b>　<em>失敗 −1 分</em></div>' +
      '<p>從頭開始，不能退步。</p>' +
      actions(v.pledged && !v.used ? 'unbid' : 'close', v.pledged && !v.used ? '取消報步' : '先不要',
        'commit', '開始'));
    bidInfo();
  }
  function menu() {
    if (motion) return;
    const v = G.view(s);
    const best = s.best[s.level];
    const record = best ? '<span>最佳 ' + best + ' 步</span>' : '';
    const report = v.live && !v.atRisk ? btn('bid', icon('gift') + '報步數') : '';
    modal('options', '<span id="score">' + s.score + '</span> 分',
      '<div class="stats"><span>最少 ' + v.level.minimum + ' 步</span>' + record + '</div>' +
      report + '<div class="choices">' + btn('help', icon('help') + '玩法', 'pale') +
      '<button id="sound" class="pale" data-action="sound"></button></div>');
    soundButton();
  }
  function help() {
    modal('how', '怎麼玩？',
      '<div class="guide"><p>' + icon('house') + '讓雪橇停在小屋。</p>' +
      '<p>' + icon('santa') + '點箭頭或滑動角色，一次算一步。</p>' +
      '<p>' + icon('penguin') + '企鵝和雪橇滑到樹、同伴或邊界才停。</p>' +
      '<p>' + icon('bear') + '北極熊走 1 格就停。</p></div>' + btn('close', '知道了'));
  }
  $('dismiss').onclick = close;
  $('levels').onclick = levelList;
  $('menu').onclick = menu;
  $('undo').onclick = undo;
  $('reset').onclick = () => change(s.level);
  $('bid').onclick = () => {
    if (motion) return;
    const v = G.view(s);
    if (v.won) s.level === G.levels.length - 1 ? levelList() : change(s.level + 1);
    else if (v.lost) change(s.level);
    else bidDialog();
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
      case 'close': close(); break;
      case 'help': help(); break;
      case 'sound':
        sound = !sound;
        chime([523,784]);
        soundButton();
        try { localStorage.setItem(audioKey, sound ? 'on' : 'off'); } catch {}
        break;
      case 'leave': change(destination, true); break;
      case 'again': change(s.level); break;
      case 'next': change(s.level + 1); break;
      case 'levels': levelList(); break;
      case 'undo': close(); undo(); break;
      case 'bid': bidDialog(); break;
      case 'minus': bid--; bidInfo(); break;
      case 'plus': bid++; bidInfo(); break;
      case 'unbid': close(); replace(G.call(s, null)); break;
      case 'commit':
        close();
        replace(G.call(G.restart(s, s.level, { teacher }), bid));
        say('挑戰 ' + bid + ' 步');
        break;
    }
  });
  function tap(target) {
    const token = target.closest('[data-animal]');
    const way = target.closest('[data-dir]');
    if (token) choose(Number(token.dataset.animal));
    else if (way) slide(way.dataset.dir);
    else if (G.view(s).live) say('點箭頭或滑動雪橇', '點箭頭或滑動');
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
  if (!s.route && cast[s.selected].hint) announceSelection('第 ' + (s.level+1) + ' 關');
})();
