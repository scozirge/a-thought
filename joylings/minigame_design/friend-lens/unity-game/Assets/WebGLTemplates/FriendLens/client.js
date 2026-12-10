'use strict';
const by = id => document.getElementById(id);
const show = (id, visible) => { by(id).hidden = !visible; };
const words = (id, value) => { if (by(id).textContent !== value) by(id).textContent = value; };
const pieColors = [
  '#72b5a5', '#f0bc75', '#90b2df', '#b7a1d2', '#e49eac', '#b3c77d',
  '#277768', '#a76822', '#466caa', '#80598d', '#ad4a61', '#687e37'
];
const accuracyFormat = new Intl.NumberFormat('zh-TW', {style:'percent', maximumFractionDigits:1});
const namedColors = new Map([['紅色','#e78983'],['藍色','#85b0e4'],['黃色','#ead263'],['粉紅色','#e9a6c9'],['綠色','#8fbe8c'],['橘色','#f0a863']]);
const query = new URL(location.href).searchParams;
const invited = query.get('room') || '';
const handsetMode = query.get('mode') !== 'online' && !/^\d{6}$/.test(invited);
const lessonGuest = query.has('class') || query.get('mode') === 'audience';
const soloMode = handsetMode && !lessonGuest && query.get('mode') === 'solo';
const roleHome = handsetMode && !lessonGuest && !soloMode && query.get('mode') !== 'host';
const prefix = soloMode ? 'friend-lens.solo.v1.' : 'friend-lens.v1.';
const presetNames = Array.from(by('class-student').options, option => option.text);
let mode = /^\d{6}$/.test(invited) ? 'join' : 'create';
let ready = false, model, draft = -1, roundKey = '', seatKey = '', confirmAction, toastTimer, wakeLock, waking = false;
let entryRoster, firstGuestCode = query.get('class') || '', rememberGuestRoom = '';
let finishedGuestRoom = '', returningHome = false;

function toast(message) {
  words('toast', message); show('toast', true);
  clearTimeout(toastTimer); toastTimer = setTimeout(() => show('toast', false), 3200);
}

// The tab pointer permits independent seats in separate tabs. The last pointer also survives closing the browser.
const memory = new Map();
const unavailable = new Set();
const instanceId = crypto.getRandomValues(new Uint32Array(4)).join('-');
let activeTicket = '';
let stageTicket = '', stageMoved = false;
let storageWarning = false;
function read(area, key) {
  if (unavailable.has(area)) return memory.get(area + key);
  try { return window[area].getItem(prefix + key); }
  catch { return memory.get(area + key); }
}
function write(area, key, value) {
  if (value == null) memory.delete(area + key); else memory.set(area + key, value);
  try {
    if (value == null) window[area].removeItem(prefix + key); else window[area].setItem(prefix + key, value);
  } catch {
    unavailable.add(area);
    if (!storageWarning) { storageWarning = true; toast('瀏覽器無法保存進度，請保持這個分頁開著。'); }
  }
}
function claim(ticket) {
  activeTicket = ticket;
  write('localStorage', 'owner.' + ticket, instanceId);
}
function claimStage(connection) {
  if (!connection?.confirmed || !connection.host || !connection.lesson || !connection.ticket || stageMoved || connection.ticket === stageTicket) return;
  stageTicket = connection.ticket;
  write('localStorage', 'stage-owner.' + stageTicket, instanceId);
}
function stillOnStage() {
  if (stageMoved) return false;
  if (!stageTicket || read('localStorage', 'stage-owner.' + stageTicket) === instanceId) return true;
  stageMoved = true;
  const home = new URL(location.href); home.search = '?stage=moved';
  location.replace(home.href);
  return false;
}
function restore(prior) {
  if (!prior) return;
  const ticket = prior.session.ticket;
  claim(ticket);
  send('Restore', read('localStorage', 'seat.' + ticket) || prior.raw);
}
function newerLesson(next, previous, includeAnswers = true) {
  if (!next || !previous || next === previous) return false;
  try {
    const incoming = JSON.parse(next), current = JSON.parse(previous);
    if (!incoming.book || incoming.book !== current.book) return false;
    const incomingRoster = incoming.rosterVersion || 0, currentRoster = current.rosterVersion || 0;
    if (incomingRoster !== currentRoster) return incomingRoster > currentRoster;
    return includeAnswers && incoming.revision > current.revision;
  } catch { return false; }
}
function discardSupersededData(checkpoint) {
  write('sessionStorage', 'entry-draft', null);
  if (!JSON.parse(checkpoint).resetVersion) return;
  write('sessionStorage', 'classroom', null);
  write('localStorage', 'last-classroom', null);
}
let reopeningLesson = false;
function reopenLesson(checkpoint) {
  if (reopeningLesson) return;
  reopeningLesson = true;
  discardSupersededData(checkpoint);
  write('sessionStorage', 'lesson-v2', checkpoint);
  location.reload();
}
window.addEventListener('storage', event => {
  if (stageTicket && !stillOnStage()) return;
  if (handsetMode && !roleHome && !lessonGuest && event.key === prefix + 'last-lesson-v2'
    && newerLesson(event.newValue, read('sessionStorage', 'lesson-v2'), false)) reopenLesson(event.newValue);
  if (activeTicket && event.key === prefix + 'owner.' + activeTicket && read('localStorage', 'owner.' + activeTicket) !== instanceId)
    send('YieldSeat', activeTicket);
});
window.lensStorage = {
  save(key, json) {
    if (returningHome) return;
    if (key === 'lesson-v2') {
      if (reopeningLesson) return;
      const course = JSON.parse(json);
      if (read('localStorage', 'finished-lesson.' + course.book)) return;
      claimStage(course.connection);
      if (!stillOnStage()) return;
      const shared = read('localStorage', 'last-lesson-v2');
      const managed = read('localStorage', 'managed-lesson-v2');
      if (newerLesson(managed, json)) { reopenLesson(managed); return; }
      if (newerLesson(shared, json)) { reopenLesson(shared); return; }
      if (newerLesson(json, read('sessionStorage', key) || shared, false)) discardSupersededData(json);
      // A tab still running an earlier build can overwrite its old storage key after a reset.
      if (course.rosterVersion > 0) write('localStorage', 'managed-lesson-v2', json);
      write('sessionStorage', key, json);
      write('localStorage', 'last-lesson-v2', json);
      return;
    }
    if (key.startsWith('guest-v2.')) {
      const code = key.slice('guest-v2.'.length);
      write('sessionStorage', key, json || null);
      write('localStorage', key, json || null);
      if (json && rememberGuestRoom === code && JSON.parse(json).session?.confirmed) {
        rememberGuestRoom = '';
        write('localStorage', 'last-audience-room', code);
      }
      else if (!json && read('localStorage','last-audience-room') === code) write('localStorage','last-audience-room',null);
      return;
    }
    if (activeTicket !== key) claim(key);
    if (read('localStorage', 'owner.' + key) !== instanceId) return;
    write('localStorage', 'seat.' + key, json);
    write('sessionStorage', 'active', key);
    write('localStorage', 'last', key);
  },
  forget(key, keepCopy) {
    if (read('localStorage', 'owner.' + key) === instanceId) {
      if (!keepCopy) {
        write('localStorage', 'seat.' + key, null);
        if (read('localStorage', 'last') === key) write('localStorage', 'last', null);
      }
      write('localStorage', 'owner.' + key, null);
    }
    if (read('sessionStorage', 'active') === key) write('sessionStorage', 'active', null);
    if (activeTicket === key) activeTicket = '';
  }
};
function saved(area, pointer) {
  const key = read(area, pointer);
  if (!key) return null;
  try {
    const raw = read('localStorage', 'seat.' + key);
    const item = JSON.parse(raw);
    return item?.session?.confirmed ? { raw, session: item.session } : null;
  } catch { return null; }
}
function send(method, value) { if (ready) window.unityInstance.SendMessage('FriendTable', method, value); }
function act(op, value = 0) {
  send('Act', JSON.stringify({ op, value, round: model?.view?.round || 0, nick: by('nick').value.trim(), code: by('code').value.trim() }));
}
function ask(title, copy, yes, action) {
  words('confirm-title', title); words('confirm-copy', copy); words('yes', yes);
  confirmAction = action; by('confirm').showModal(); by('no').focus();
}
by('yes').onclick = () => { const action = confirmAction; by('confirm').close(); action?.(); };
by('no').onclick = () => by('confirm').close();
by('help').onclick = () => by('guide').showModal();
by('guide-close').onclick = () => by('guide').close();
by('share-close').onclick = () => by('share').close();

function forms() {
  for (const item of ['join','create']) by('mode-' + item).setAttribute('aria-pressed', String(mode === item));
  show('code-field', mode === 'join'); by('code').required = mode === 'join';
  words('enter-text', mode === 'join' ? '加入房間' : '開房間');
}
by('mode-create').onclick = () => { mode = 'create'; forms(); };
by('mode-join').onclick = () => { mode = 'join'; forms(); };
by('entry-form').onsubmit = e => { e.preventDefault(); if (ready) act(mode); };
by('code').value = mode === 'join' ? invited : '';
by('code').oninput = () => { by('code').value = by('code').value.replace(/[^0-9]/g, ''); };
by('resume').onclick = () => {
  restore(saved('localStorage', 'last'));
};
by('start').onclick = () => act('start', Number(by('speaker').value));
by('same-speaker').onclick = () => act('start', model.view.speaker);
by('lock').onclick = () => { if (draft >= 0) act('vote', draft); };
function roundConfirm(title, copy, label, op) {
  const key = roundKey;
  ask(title, copy, label, () => { if (roundKey === key && model?.view?.phase === 'vote') act(op); });
}
by('pass').onclick = () => roundConfirm('想換一題嗎？', '你繼續當主角，大家用新題目重新選。', '換一題', 'pass');
by('replace').onclick = () => roundConfirm('有人暫時離線了', '重新出題會讓現在房裡的朋友重新作答。', '重新出題', 'replace');
by('early').onclick = () => roundConfirm('現在揭曉嗎？', '這題會用已送出的台下票計算比例。', '揭曉', 'reveal');
by('leave').onclick = () => {
  if (model.status === 'connecting') { act('leave'); return; }
  if (model.host) ask('結束這個房間嗎？', '所有朋友都會離開，這場遊戲就結束了。', '結束房間', () => act('leave'));
  else ask('離開房間嗎？', '這個座位會留在本題紀錄中。', '離開', () => act('leave'));
};

let shareBase = location.href;
if (!handsetMode && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
  fetch('./invite-base.json').then(r => r.ok ? r.json() : null).then(info => {
    if (info?.origin) { const url = new URL(location.pathname, info.origin); shareBase = url.href; }
  }).catch(() => {});
}
async function invite() {
  if (!model?.code) return;
  const link = new URL(shareBase); link.search = ''; link.hash = ''; link.searchParams.set('room', model.code);
  const value = '朋友放大鏡　房號 ' + model.code + '　' + link.href;
  try { await navigator.clipboard.writeText(value); toast('已複製房號與邀請連結'); }
  catch {
    by('share-text').value = value; by('share').showModal(); by('share-text').select();
  }
}
by('invite').onclick = by('room-tag').onclick = invite;

async function keepAwake() {
  if (wakeLock || waking || document.hidden || !navigator.wakeLock || !model?.code) return;
  waking = true;
  try {
    const lock = await navigator.wakeLock.request('screen');
    if (!model?.code || document.hidden) { await lock.release(); return; }
    wakeLock = lock; lock.addEventListener('release', () => { if (wakeLock === lock) wakeLock = null; }, { once:true });
  } catch { /* Browsers decide when a visible page may keep the screen on. */ }
  finally { waking = false; }
}
function wake() { if (!document.hidden) { send('Wake', ''); keepAwake(); } }
document.addEventListener('visibilitychange', wake);
document.addEventListener('resume', wake);
window.addEventListener('online', wake);
window.addEventListener('focus', wake);
window.addEventListener('pageshow', wake);

function node(tag, cls, value) {
  const element = document.createElement(tag);
  if (cls) element.className = cls;
  if (value !== undefined) element.textContent = value;
  return element;
}
function pick(index) {
  const view = model?.view;
  if (!view?.canVote || model.pending || model.status !== 'online') return;
  draft = index; updateAnswers(view);
}
function updateAnswers(v) {
  const locked = v.myChoice >= 0, disconnected = model.status !== 'online';
  const selection = locked ? v.myChoice : draft;
  Array.from(by('answers').children).forEach((button, i) => {
    button.setAttribute('aria-pressed', String(selection === i));
    button.disabled = disconnected || !v.canVote || model.pending;
  });
  show('vote-buttons', v.canVote && !model.pending);
  by('lock').disabled = disconnected || draft < 0;
  show('pass', v.self === v.speaker && v.canVote && !model.pending);
  by('pass').disabled = disconnected;
}
function makeAnswers(question, onPick, target = 'answers') {
  by(target).replaceChildren(...question.choices.map((label, i) => {
    const button = node('button', 'answer', label);
    button.type = 'button'; button.onclick = () => onPick(i); return button;
  }));
}
function classAct(op, value = 0, nick = '', student = -1) {
  if (!stillOnStage()) return;
  if (entryRoster) { editEntryRoster(op, value, nick); return; }
  const v = model?.handset;
  let checkpoint;
  if (v && !model.audience) {
    const shared = read('localStorage', 'last-lesson-v2'), tab = read('sessionStorage', 'lesson-v2');
    if (newerLesson(shared, tab)) {
      const confirmedEdit = op === 'reset-answers' || op === 'remove-student';
      if (!confirmedEdit || newerLesson(shared, tab, false)) { reopenLesson(shared); return; }
      checkpoint = shared;
    }
  }
  if (v) send('Act', JSON.stringify({op, value, nick, student, round:v.revision, turn:v.turn, checkpoint}));
}
function addClassName() {
  const input = by('class-name'), name = input.value.trim();
  if (name) { input.value = ''; classAct('add', 0, name); }
}
function classStartButton(v) {
  const typing = !!by('class-name').value.trim();
  const candidate = by('class-student').selectedOptions[0];
  const canStart = v.people ? v.canStart : !!candidate && candidate.value !== '-1';
  by('class-add').disabled = !typing;
  by('class-start').disabled = !typing && !canStart;
  words('class-start', !typing && v.completed === 5 ? '已答完 5 題' : !typing && v.completed ? '繼續作答' : '開始 5 題');
}
function selectNames(element, ids, names, chosen) {
  const options = Array.from(element.options);
  if (options.length !== ids.length || ids.some((id, i) => options[i].value !== String(id) || options[i].text !== names[id]))
    element.replaceChildren(...ids.map(id => new Option(names[id], String(id))));
  element.value = String(ids.includes(chosen) ? chosen : ids[0]);
}
function guestJoin(code) {
  if (!/^\d{6}$/.test(code)) { send('OpenAudience', ''); return; }
  rememberGuestRoom = code;
  const key = 'guest-v2.' + code;
  let saved = null;
  try { saved = JSON.parse(read('sessionStorage', key) || read('localStorage', key) || 'null'); } catch {}
  const link = new URL(location.href); link.search = ''; link.searchParams.set('class', code); history.replaceState(null, '', link);
  by('guest-code').value = code;
  send('OpenAudience', JSON.stringify({code, saved}));
}
async function inviteClass() {
  const link = new URL(location.href); link.search = ''; link.hash = '';
  if (['localhost','127.0.0.1','[::1]'].includes(link.hostname)) {
    try {
      const response = await fetch('./invite-base.json');
      if (response.ok) { const info = await response.json(); if (info.origin) link.host = new URL(info.origin).host; }
    } catch {}
  }
  link.searchParams.set('class', model.code);
  const value = '房號 ' + model.code + '　' + link.href;
  try { await navigator.clipboard.writeText(value); toast('已複製邀請'); }
  catch { by('share-text').value = value; by('share').showModal(); by('share-text').select(); }
}
by('lesson-room').onclick = () => { if (model?.code) inviteClass(); else classAct('open-room'); };
by('directory-refresh').onclick = () => send('OpenAudience', '');
by('guest-resume').onclick = () => guestJoin(read('localStorage','last-audience-room'));
by('guest-join-form').onsubmit = event => {
  event.preventDefault(); firstGuestCode = by('guest-code').value.trim();
  if (ready) guestJoin(firstGuestCode);
  else { show('guest-directory', false); words('guest-heading', '加入房間 ' + firstGuestCode); }
};
by('class-name').oninput = () => { if (entryRoster) drawEntryRoster(); else if (model?.handset) classStartButton(model.handset); };
by('class-add-form').onsubmit = e => { e.preventDefault(); addClassName(); };
function rosterSize() {
  return entryRoster ? entryRoster.students.length + entryRoster.edits.added.length : model.handset.people;
}
by('class-student').onchange = event => {
  by('class-name').value = '';
  const option = event.target.selectedOptions[0], id = Number(option.value);
  const people = rosterSize();
  if (soloMode && !people) { write('sessionStorage', 'practice-person', option.text); return; }
  if (id >= people && presetNames.includes(option.text)) classAct('add', 0, option.text);
  else classAct('select', id);
};
by('class-start').onclick = () => {
  if (!rosterSize() && !by('class-name').value.trim()) {
    const option = by('class-student').selectedOptions[0];
    if (!option || option.value === '-1') return;
    classAct('add', 0, option.text);
  } else addClassName();
  classAct('start');
};
by('class-review').onclick = () => {
  ask('開始驗收？', '共 ' + by('class-quota').textContent, '開始驗收', () => {
    if (!by('class-roster').hidden && !by('class-review').disabled) classAct('review');
  });
};
by('class-back').onclick = () => classAct('roster');
by('class-score-back').onclick = () => {
  const op = {sealed:'publish',after:'finish'}[model.handset.phase];
  if (op) classAct(op);
};
by('class-home').onclick = () => {
  if (returningHome || (!finishedGuestRoom && model?.handset?.phase !== 'end')) return;
  if (lessonGuest) {
    const code = finishedGuestRoom || model.code;
    write('sessionStorage', 'finished-guest-room', null);
    window.lensStorage.save('guest-v2.' + code, '');
  } else {
    if (!stillOnStage()) return;
    const course = JSON.parse(classCheckpoint());
    if (course.phase !== 'end') return;
    write('localStorage', 'finished-lesson.' + course.book, '1');
    write('localStorage', 'custom-names', JSON.stringify(course.students.map(s => s.name).filter(name => !presetNames.includes(name))));
    for (const [area, key] of [['sessionStorage','lesson-v2'], ['localStorage','last-lesson-v2'], ['localStorage','managed-lesson-v2']]) {
      if (JSON.parse(read(area,key) || 'null')?.book === course.book) write(area,key,null);
    }
    write('sessionStorage', 'entry-draft', null);
    write('sessionStorage', 'classroom', null);
    write('localStorage', 'last-classroom', null);
  }
  returningHome = true;
  location.replace(location.pathname);
};
const settings = by('lesson-settings');
let removalTarget;
function settingsPage(page) {
  const titles = {home:'課程設定', student:'移除學生', removal:'移除「' + (removalTarget?.name || '') + '」？',
    advanced:'進階設定', reset:'清除作答紀錄？'};
  for (const step of Object.keys(titles)) show('settings-' + step, step === page);
  words('settings-title', titles[page]);
  words('settings-cancel', page === 'home' || page === 'advanced' ? '關閉' : '取消');
  show('review-removal', page === 'student'); show('confirm-removal', page === 'removal'); show('confirm-reset', page === 'reset');
  by('reset-text').value = ''; by('confirm-reset').disabled = true;
  by('settings-title').focus();
}
by('open-settings').onclick = () => {
  if (by('settings-entry').hidden || entryRoster) return;
  removalTarget = null;
  by('manage-students').disabled = !rosterOptions(model.handset).length;
  settings.showModal(); settingsPage('home');
};
by('settings-cancel').onclick = () => settings.close();
settings.onclose = () => { removalTarget = null; by('reset-text').value = ''; by('confirm-reset').disabled = true; };
by('manage-students').onclick = () => {
  const v = model.handset;
  const names = rosterOptions(v);
  selectNames(by('remove-student'), names.map((_, i) => i), names, v.selected);
  settingsPage('student');
};
by('review-removal').onclick = () => {
  const option = by('remove-student').selectedOptions[0];
  if (!option) return;
  removalTarget = {id:model.handset.names.indexOf(option.text), name:option.text};
  words('removal-effects', removalTarget.id < 0 ? '會從可選的名字中移除。' : '會刪除這位同學的題目和個人紀錄。其他同學已公布的票數會保留。');
  settingsPage('removal');
};
by('confirm-removal').onclick = () => {
  const target = removalTarget;
  if (!settings.open || !target || model.audience) return;
  settings.close();
  if (model.handset.names.indexOf(target.name) !== target.id) { toast('名單已更新，請重新選人。'); return; }
  const revision = model.handset.revision;
  classAct('remove-student', target.id, target.name);
  if (model.handset.revision > revision) toast('已移除「' + target.name + '」');
};
by('advanced-settings').onclick = () => settingsPage('advanced');
by('open-reset').onclick = () => settingsPage('reset');
by('reset-text').oninput = () => { by('confirm-reset').disabled = by('reset-text').value !== by('reset-phrase').textContent; };
by('confirm-reset').onclick = () => {
  const typed = by('reset-text').value;
  if (!settings.open || by('settings-reset').hidden || model.audience || typed !== by('reset-phrase').textContent) return;
  const turn = model.handset.turn;
  settings.close();
  classAct('reset-answers', 0, typed);
  if (model.handset.turn > turn && model.handset.phase === 'roster') {
    by('class-name').value = ''; classStartButton(model.handset); toast('已清除全班作答紀錄');
  }
};
let classDraft = -1, localDraft = -1, localTurn = -1;
by('handset-next').onclick = () => {
  const v = model.handset;
  if (model.audience) { if (classDraft >= 0) classAct('ballot', classDraft); }
  else if (v.correct >= 0) classAct('next');
  else classAct('reveal');
};

function missingPresets(names, removed = []) {
  const present = new Set(names.concat(removed).map(name => name.toLowerCase()));
  return presetNames.filter(name => !present.has(name.toLowerCase()));
}
function rosterOptions(v) {
  return v.names.concat(missingPresets(v.names, v.removedPresets));
}
function drawClassRoster(v) {
  const names = rosterOptions(v);
  const selected = soloMode && !v.people ? names.indexOf(read('sessionStorage','practice-person')) : v.selected;
  const picker = by('class-student');
  if (names.length) selectNames(picker, names.map((_,i) => i), names, selected);
  else picker.replaceChildren(new Option('請先新增名字', '-1'));
  picker.disabled = !names.length;
  words('class-title', v.total > 0 ? '換誰上台？' : '誰上台？');
  classStartButton(v);
  by('class-review').disabled = !v.canReview;
  words('class-quota', v.total + ' 題');
}
function classCheckpoint() {
  function active(area, key) {
    const raw = read(area, key);
    if (!raw) return null;
    try { return read('localStorage', 'finished-lesson.' + JSON.parse(raw).book) ? null : raw; }
    catch { return null; }
  }
  const tab = active('sessionStorage', 'lesson-v2'), shared = active('localStorage', 'last-lesson-v2');
  const managed = active('localStorage', 'managed-lesson-v2');
  const latest = newerLesson(shared, tab) ? shared : tab || shared;
  if (newerLesson(managed, latest)) { discardSupersededData(managed); return managed; }
  if (latest && tab && latest !== tab) discardSupersededData(latest);
  return latest || managed || read('sessionStorage', 'classroom') || read('localStorage', 'last-classroom') || '';
}
function nextRosterNames() {
  try { return presetNames.concat(JSON.parse(read('localStorage', 'custom-names') || '[]').filter(n => typeof n === 'string')); }
  catch { return presetNames; }
}
function openHandset() {
  let checkpoint = classCheckpoint();
  try {
    const prior = JSON.parse(checkpoint || 'null');
    claimStage(prior?.connection);
    if (stageTicket) {
      const raw = read('localStorage', 'last-lesson-v2'), latest = JSON.parse(raw || 'null');
      if (latest?.book === prior.book && latest.connection?.ticket === stageTicket &&
          (latest.rosterVersion || 0) >= (prior.rosterVersion || 0) && latest.revision > prior.revision) checkpoint = raw;
    }
  } catch {}
  if (stillOnStage()) send('OpenHandset', JSON.stringify({checkpoint, presets:checkpoint ? presetNames : nextRosterNames(), practice:soloMode, openRoom:!soloMode}));
}
// Until Unity is ready the form keeps only roster edits and the requested button.
// Saved games, questions, votes and the actual start still go through FriendTable.
function prepareEntry() {
  if (!handsetMode) return;
  if (lessonGuest) {
    if (!firstGuestCode) { show('lesson-guest', true); show('guest-directory', true); }
    return;
  }
  let saved, edits;
  try { saved = JSON.parse(classCheckpoint() || 'null'); } catch { return; }
  if (saved && (saved.version !== 2 || saved.phase !== 'roster' || saved.connection || !Array.isArray(saved.students)
    || saved.students.some(s => typeof s?.name !== 'string' || !Number.isInteger(s.completed)))) return;
  const base = saved ? saved.book + '/' + saved.revision : 'new';
  const previous = saved?.students || [];
  const students = previous.slice();
  if (!soloMode && !saved?.rosterVersion && students.every(s => Array.isArray(s.cards) && !s.cards.length)) {
    const added = saved ? missingPresets(students.map(s => s.name)) : nextRosterNames();
    for (const name of added) students.push({name, completed:0});
  }
  try { edits = JSON.parse(read('sessionStorage', 'entry-draft') || 'null'); } catch {}
  if (edits?.base !== base || !Array.isArray(edits?.added) || edits.added.some(name => typeof name !== 'string')
    || !Number.isInteger(edits.selected) || !['','start','review','open-room'].includes(edits.launch))
    edits = {base, added:[], selected:saved?.selected >= 0 ? saved.selected : students.length ? 0 : -1, launch:''};
  else {
    // Older queued selections used the old roster's indexes. Resolve them by name after adding defaults.
    const oldNames = previous.map(s => s.name).concat(edits.added);
    const chosen = typeof edits.selectedName === 'string' ? edits.selectedName : oldNames[edits.selected];
    const names = students.map(s => s.name);
    const existing = new Set(names.map(name => name.toLowerCase()));
    edits.added = edits.added.filter(name => !existing.has(name.toLowerCase()));
    edits.selected = names.concat(edits.added).findIndex(name => name.toLowerCase() === chosen?.toLowerCase());
    if (edits.selected < 0 && students.length) edits.selected = saved?.selected >= 0 ? saved.selected : 0;
  }
  entryRoster = {students, edits, removedPresets:saved?.removedPresets || []};
  show('class-roster', true);
  drawEntryRoster();
}
function drawEntryRoster() {
  const {students, edits} = entryRoster;
  const names = students.map(s => s.name).concat(edits.added);
  const completed = students[edits.selected]?.completed || 0;
  const answered = students.map(s => (s.cards || []).filter(c => Number.isInteger(c.answer) && c.answer >= 0).length);
  const total = answered.reduce((sum, count) => sum + count, 0);
  drawClassRoster({names, removedPresets:entryRoster.removedPresets, selected:edits.selected, completed,
    people:names.length, total, canStart:completed < 5, canReview:total > 0});
  if (edits.launch) {
    for (const id of ['class-start','class-review','class-add','class-name','class-student','lesson-room']) by(id).disabled = true;
    if (edits.launch === 'start') words('class-start', '準備出題…');
  }
}
function editEntryRoster(op, value, nick) {
  const {students, edits} = entryRoster;
  if (edits.launch) return;
  const names = students.map(s => s.name).concat(edits.added);
  if (op === 'add' && nick) {
    edits.selected = names.findIndex(n => n.toLowerCase() === nick.toLowerCase());
    if (edits.selected < 0) { edits.selected = names.length; edits.added.push(nick); }
  } else if (op === 'select' && value >= 0 && value < names.length) edits.selected = value;
  else if (['start','review','open-room'].includes(op)) edits.launch = op;
  else return;
  edits.selectedName = students.map(s => s.name).concat(edits.added)[edits.selected] || '';
  write('sessionStorage', 'entry-draft', JSON.stringify(edits)); drawEntryRoster();
}
function acceptEntryRoster(data) {
  const {students, edits} = entryRoster;
  entryRoster = null;
  for (const id of ['class-name','class-student','lesson-room']) by(id).disabled = false;
  drawHandset(data);
  if (data.handset.phase === 'roster') {
    const ids = students.map(s => data.handset.names.indexOf(s.name));
    for (const nick of edits.added) { classAct('add', 0, nick); ids.push(model.handset.selected); }
    const selected = ids[edits.selected];
    if (selected >= 0 && model.handset.selected !== selected) classAct('select', selected);
    if (edits.launch) classAct(edits.launch);
  }
  write('sessionStorage', 'entry-draft', null);
}
function renderLocalChoices() {
  for (const [i, button] of Array.from(by('ballot-answers').children).entries())
    button.setAttribute('aria-pressed', String(i === localDraft));
  by('ballot-send').disabled = localDraft < 0;
}
by('class-local').onclick = () => {
  const v = model.handset;
  if (!v.waiting?.length) return;
  localTurn = v.turn; localDraft = -1;
  words('ballot-title', v.question.text);
  selectNames(by('ballot-student'), v.waiting, v.names, v.waiting[0]);
  makeAnswers(v.question, i => { localDraft = i; renderLocalChoices(); }, 'ballot-answers');
  renderLocalChoices(); by('class-ballot').showModal();
};
by('ballot-student').onchange = () => { localDraft = -1; renderLocalChoices(); };
by('ballot-back').onclick = () => by('class-ballot').close();
by('ballot-send').onclick = () => {
  const v = model.handset, student = Number(by('ballot-student').value);
  if (localTurn === v.turn && v.waiting?.includes(student) && localDraft >= 0) classAct('ballot', localDraft, '', student);
};
function syncBallotDialog(v) {
  if (!by('class-ballot').open) return;
  if (localTurn !== v.turn || !v.waiting?.length) { by('class-ballot').close(); return; }
  const current = Number(by('ballot-student').value);
  if (!v.waiting.includes(current)) localDraft = -1;
  selectNames(by('ballot-student'), v.waiting, v.names, current); renderLocalChoices();
}
function drawClassQuestion(v, key, data) {
  const guest = !!data.audience, first = v.phase === 'play', revealed = v.correct >= 0;
  const waiting = guest && !revealed && v.choice >= 0;
  if (key !== roundKey) {
    classDraft = -1;
    words('round-no', (first ? '第一輪 ' : '第二輪 ') + v.number + ' / ' + v.total);
    words('question', v.question.text);
    makeAnswers(v.question, i => {
      if (roundKey !== key) return;
      if (guest) { classDraft = i; drawClassQuestion(model.handset, key, model); }
      else if (first) classAct('choose', i);
    });
  }
  let choice = v.choice;
  if (guest && choice < 0) choice = data.pending ? data.pendingChoice : classDraft;
  const guestMayPick = v.canVote && data.linkState === 'online' && !data.pending;
  show('round-meta', !waiting && !revealed);
  show('answers', !revealed && (guest || first));
  by('answers').classList.toggle('submitted', waiting);
  Array.from(by('answers').children).forEach((button, i) => {
    button.setAttribute('aria-pressed', String(i === choice));
    button.disabled = guest ? !guestMayPick : !first || revealed;
  });
  renderResults(revealed ? v : null, v.name, guest ? v.choice : -1);
  show('class-feedback', waiting);
  words('class-feedback', waiting ? '等待 ' + v.name + ' 公布答案' : '');
  show('class-votes', !waiting && !revealed && (v.expected > 0 || (!guest && !!v.waiting?.length)));
  show('class-tally', v.expected > 0);
  words('class-tally', '台下已答 ' + v.received + ' / ' + v.expected);
  show('class-local', !guest && !!v.waiting?.length);
  show('class-back', !guest && first);
  const submit = !guest || (v.canVote && !revealed);
  show('handset-next', submit);
  by('handset-next').disabled = guest ? !guestMayPick || classDraft < 0 : !v.canAdvance;
  let nextLabel = first ? '一起揭曉' : '公布結果';
  if (revealed) nextLabel = !first && v.number === v.total ? '收卷' : '下一題';
  words('class-next-label', guest ? '送出答案' : nextLabel);
}
const ending = '除了讓別人認識自己很重要以外，去了解別人也非常重要。';
function scoreCell(percent, right, total) {
  const cell = node('td');
  if (total > 0) {
    cell.append(node('strong', '', percent + '%'), node('span', 'score-votes', '答對 ' + right + '/' + total + ' 票'));
  } else {
    cell.textContent = '尚無猜答';
  }
  return cell;
}
function openScoreDetails(row) {
  const tally = (right, total) => total ? '答對 ' + right + ' 票，答錯 ' + (total - right) + ' 票' : '尚無猜答';
  words('score-details-title', row.name + '的逐題票數');
  by('score-details-list').replaceChildren(...row.questions.map(q => {
    const item = node('li');
    item.append(node('h3', '', q.question), node('p', '', '答案　' + q.answer),
      node('p', '', '課程前　' + tally(q.beforeRight, q.beforeTotal)),
      node('p', '', '課程後　' + tally(q.afterRight, q.afterTotal)));
    return item;
  }));
  by('score-details').showModal();
}
by('score-details').onclose = () => {
  by('score-details-list').replaceChildren();
  words('score-details-title', '');
};
function drawClassScore(v, guest) {
  const released = v.phase === 'after';
  const titles = { sealed:guest ? '等房主公布結果' : '全班考完了', before:'等房主公布結果',
    after:'同學對你的了解度', end:ending };
  words('class-score-title', titles[v.phase]);
  show('class-score-table', released); by('class-score').classList.toggle('ending', v.phase === 'end');
  show('ending-followup', v.phase === 'end');
  show('class-home', v.phase === 'end');
  const people = by('class-score-people');
  if (released && (!people.hasChildNodes() || people.dataset.revision !== String(v.revision))) {
    people.replaceChildren(...v.scores.map(row => {
      const tr = node('tr'), name = node('th'); name.scope = 'row';
      if (!guest && row.questions?.length) {
        const button = node('button', 'under', row.name);
        button.type = 'button'; button.setAttribute('aria-haspopup', 'dialog');
        button.setAttribute('aria-label', '查看' + row.name + '的逐題票數');
        button.onclick = () => openScoreDetails(row);
        name.append(button);
      } else name.textContent = row.name;
      tr.append(name, scoreCell(row.beforePercent, row.beforeRight, row.beforeTotal),
        scoreCell(row.afterPercent, row.afterRight, row.afterTotal));
      return tr;
    }));
    people.dataset.revision = String(v.revision);
  }
  show('class-score-back', !guest && (released || v.phase === 'sealed'));
  words('class-score-back', {sealed:'公布結果',before:'',after:'看結語',end:''}[v.phase]);
}
function drawGuestLobby(v, data) {
  const busy = ['connecting','retrying'].includes(data.linkState);
  const directory = !v && !busy && data.linkState !== 'online';
  words('guest-heading', directory ? '選房間' : busy ? '連線中…' : '等房主出題');
  show('guest-directory', directory);
  if (directory) {
    const last = read('localStorage','last-audience-room');
    const resume = /^\d{6}$/.test(last);
    show('guest-resume', resume);
    if (resume) words('guest-resume', '接回房間 ' + last);
    const rooms = (data.rooms || []).filter(code => code !== last), list = by('guest-rooms');
    if (list.dataset.codes !== rooms.join(',')) {
      list.dataset.codes = rooms.join(',');
      list.replaceChildren(...rooms.map(code => {
        const button = node('button', '', '房號 ' + code);
        button.type = 'button'; button.dataset.code = code; button.onclick = () => guestJoin(code); return button;
      }));
    }
    show('directory-status', rooms.length === 0 && !resume);
    words('directory-status', data.directory === 'ready' ? '還沒有人開房。' : data.directory === 'error' ? '暫時無法取得房間。' : '正在找房間…');
    show('directory-refresh', data.directory !== 'loading');
  }
  const message = !directory && data.code ? '房號 ' + data.code : '';
  show('guest-message', !!message); words('guest-message', message);
}
function drawHandset(data) {
  if (!ready || data.status !== 'handset') return;
  const v = data.handset, guest = !!data.audience;
  if (v?.phase !== 'after' && by('score-details').open) by('score-details').close();
  if (guest && finishedGuestRoom && !v) return;
  const ended = v?.phase === 'end';
  if (guest && ended && data.code && finishedGuestRoom !== data.code) {
    finishedGuestRoom = data.code;
    write('sessionStorage', 'finished-guest-room', data.code);
  } else if (guest && finishedGuestRoom && !ended) {
    finishedGuestRoom = '';
    write('sessionStorage', 'finished-guest-room', null);
  }
  show('loading', false);
  const playing = v?.phase === 'play' || v?.phase === 'review';
  const canManage = !guest && !!v && !playing && !ended;
  show('settings-entry', canManage);
  if (!canManage && settings.open) settings.close();
  const result = ['sealed','before','after','end'].includes(v?.phase);
  const guestLobby = guest && !playing && !result;
  show('class-roster', !guest && v?.phase === 'roster'); show('class-score', result);
  show('lesson-guest', guestLobby); show('round', playing);
  show('lesson-room', !guest && !soloMode && !!v && !ended);
  const opening = data.linkState === 'connecting' || data.linkState === 'retrying';
  by('lesson-room').disabled = opening;
  words('lesson-room', opening ? (data.linkState === 'retrying' ? '接回房間中…' : '開房中…') : data.code ? '房號 ' + data.code : '重新開房');
  const notice = ended ? '' : data.notice || (data.pending ? '送出中…' : '');
  words('notice', notice); show('notice', !!notice);
  show('class-reconnect', !ended && data.linkState === 'retrying');
  show('change-room', guest);
  if (data.code) keepAwake();
  if (!playing) { renderResults(null); show('class-back', false); show('class-votes', false); show('handset-next', false); }
  if (!playing && by('answers').childElementCount) {
    by('answers').replaceChildren(); by('ballot-answers').replaceChildren();
    words('question', ''); words('ballot-title', ''); words('class-feedback', '');
    classDraft = localDraft = -1;
  }
  if (!['before','after'].includes(v?.phase) && by('class-score-people').childElementCount) by('class-score-people').replaceChildren();
  const key = playing ? v.phase + '/' + v.turn : v?.phase || 'join';
  if (guestLobby) drawGuestLobby(v, data);
  else if (result) drawClassScore(v, guest);
  else if (playing) drawClassQuestion(v, key, data);
  else if (v) drawClassRoster(v);
  if (v) syncBallotDialog(v);
  if (key !== roundKey && roundKey !== '') {
    let focus = by(result ? 'class-score-title' : guest ? 'guest-heading' : 'class-title');
    if (playing) {
      focus = by('question');
      if (!by('class-feedback').hidden) focus = by('class-feedback');
      else if (!by('results').hidden) focus = by('reveal-answer');
    }
    focus.focus({preventScroll:true});
    (playing && !by('round-meta').hidden ? by('round-no') : focus).scrollIntoView({block:'nearest'});
  }
  roundKey = key;
}
function renderResults(v, name, personalChoice = -1) {
  const panel = by('results'), pie = by('vote-pie'), legend = by('vote-legend');
  by('round').classList.toggle('revealed', !!v);
  if (!v) {
    if (!panel.hidden) {
      panel.hidden = true;
      words('answer-value', ''); words('answer-rate', ''); words('reveal-message', '');
      by('reveal-message').classList.remove('celebrate');
      pie.style.removeProperty('background-image'); legend.replaceChildren();
    }
    return;
  }
  const opening = panel.hidden;
  words('answer-value', v.question.choices[v.correct]);
  const total = v.counts.reduce((sum, count) => sum + count, 0);
  const right = v.counts[v.correct], majority = right > total - right;
  show('rate-label', total > 0);
  words('answer-rate', total ? accuracyFormat.format(right / total) : '尚無猜答');
  let message = majority ? '太好了！很多人了解' + name : '可惜！大家要多了解身邊的朋友喔！';
  if (v.phase === 'review') {
    message = majority ? '太好了！了解朋友，還能好好相處才是好朋友！' : '可惜！大家要再多多認識' + name;
  }
  words('reveal-message', message);
  by('reveal-message').classList.toggle('celebrate', majority);
  show('distribution', total > 0);
  const stops = [], rows = [];
  let votesBefore = 0;
  v.question.choices.forEach((label, i) => {
    const count = v.counts[i];
    if (!count) return;
    const color = namedColors.get(label) || pieColors[i % pieColors.length];
    const start = 100 * votesBefore / total;
    votesBefore += count;
    stops.push(color + ' ' + start + '%', color + ' ' + (100 * votesBefore / total) + '%');
    const row = node('li');
    row.style.setProperty('--slice', color);
    const option = node('span', 'legend-option');
    option.append(node('span', 'legend-name', label));
    if (i === personalChoice) option.append(node('span', 'legend-mine', '你選的'));
    row.append(option, node('strong', 'legend-percent', v.percents[i] + '%'));
    rows.push(row);
  });
  pie.style.backgroundImage = total ? 'conic-gradient(' + stops.join(', ') + ')' : 'none';
  legend.replaceChildren(...rows);
  panel.hidden = false;
  if (opening) by('reveal-answer').focus({preventScroll:true});
}
function roster(v) {
  const present = v.people.filter(p => p.online);
  words('room-size', present.length + ' 人');
  by('members').replaceChildren(...present.map(p => node('li', '', p.nick + (p.id === v.self ? '（我）' : ''))));
}
function nextTurn(v, active) {
  const present = v.people.filter(p => p.online);
  const key = v.book + '/' + v.round;
  const selected = seatKey === key ? Number(by('speaker').value) : v.next;
  by('speaker').replaceChildren(...present.map(p => new Option(p.nick + (p.id === v.self ? '（我）' : ''), String(p.id))));
  by('speaker').value = String(present.some(p => p.id === selected) ? selected : v.next);
  seatKey = key;
  by('speaker').disabled = !active;
  by('start').disabled = !active || present.length < 2;
  document.querySelector('label[for=speaker]').textContent = v.round ? '下一位主角' : '誰先上台';
  words('start', v.round ? '換人' : '開始出題');
  show('same-speaker', v.round > 0);
  by('same-speaker').disabled = !active || present.length < 2 || !present.some(p => p.id === v.speaker);
}
function drawRound(v, active) {
  const result = v.phase === 'result';
  show('round-meta', !result);
  words('round-no', '第 ' + v.round + ' 題'); words('topic', v.question.topic); words('question', v.question.text);
  show('answers', !result); show('turnout', !result); show('role', !result);
  renderResults(result ? v : null, v.speakerName);
  const tag = v.book + '/' + v.round;
  if (roundKey !== tag) { roundKey = tag; draft = -1; makeAnswers(v.question, pick); }
  const star = v.self === v.speaker;
  if (result) {
    show('vote-buttons', false); show('moderate', false);
  } else {
    let role = star ? '你是主角，選最像自己的答案。' : '猜猜' + v.speakerName + '會選哪個答案。';
    if (model.pending) role = '選擇送出中…';
    else if (v.myChoice >= 0) role = '你已選「' + v.question.choices[v.myChoice] + '」，等大家一起揭曉。';
    else if (!v.canVote) role = '這題先看看，下一題就能一起選。';
    words('role', role); updateAnswers(v);
    words('speaker-status', v.speakerReady ? '主角已選好' : '主角選擇中');
    words('audience-status', '台下已選 ' + v.received + ' / ' + v.audience);
    const replace = model.host && v.people.some(p => !p.online) && v.people.filter(p => p.online).length >= 2;
    show('early', v.canReveal); show('replace', replace); show('moderate', v.canReveal || replace);
    by('early').disabled = by('replace').disabled = !active;
  }
}

window.renderLens = function render(data) {
  if (!ready && window.unityInstance && window.lensModel) {
    ready = true;
    if (handsetMode) {
      if (lessonGuest) queueMicrotask(() => guestJoin(firstGuestCode));
      else queueMicrotask(openHandset);
    } else {
      show('loading', false);
      const prior = saved('sessionStorage', 'active');
      if (prior && (!invited || prior.session.code === invited)) queueMicrotask(() => restore(prior));
    }
  }
  model = data;
  if (handsetMode) {
    if (entryRoster && data.status === 'handset' && data.handset) acceptEntryRoster(data);
    else drawHandset(data);
    return;
  }
  const v = data.view, phase = v?.phase || 'entry', active = data.status === 'online', atHome = !data.code;
  const entry = !v && atHome, lobby = phase === 'lobby', round = phase === 'vote' || phase === 'result';
  document.body.dataset.phase = phase;
  show('entry', entry); show('lobby', lobby); show('round', round); show('stay', !entry); show('room-tag', !!data.code);
  if (data.code) { words('room-tag', '房號 ' + data.code); keepAwake(); }
  else if (wakeLock) { wakeLock.release().catch(() => {}); }
  show('notice', !!data.notice); words('notice', data.notice || '');
  words('leave', data.status === 'connecting' ? '取消連線' : data.host ? '結束房間' : '離開房間');
  by('leave').disabled = data.status === 'leaving';
  const prior = entry && saved('localStorage', 'last');
  show('resume', !!prior && (!invited || invited === prior.session.code));
  if (prior) words('resume', '回到上次的房間 ' + prior.session.code);
  by('resume').disabled = by('enter').disabled = !ready;
  if (lobby) { words('display-code', data.code); roster(v); }
  if (round) drawRound(v, active); else { renderResults(null); roundKey = ''; draft = -1; }
  const choose = !!v && (lobby || phase === 'result');
  show('next-area', choose && data.host); if (choose && data.host) nextTurn(v, active);
  let hint = '';
  if (choose && data.host && v.people.filter(p => p.online).length < 2) hint = '再來一位朋友就能出題。';
  if (choose && !data.host) hint = lobby ? '等房主選好主角就開始。' : '等房主請下一位朋友上台。';
  show('wait-hint', !!hint); words('wait-hint', hint);
};
window.startLens = function start(instance) {
  window.unityInstance = instance;
  if (window.lensModel) window.renderLens(window.lensModel);
};
if (!handsetMode) {
  document.body.dataset.phase = 'entry';
  show('topic', true); show('role', true);
  show('entry', true); show('help', true); forms();
}
function loadProblem(reason) {
  if (ready) return;
  console.error('Friend Lens startup', reason);
  let message = '遊戲載入失敗，請重新載入。';
  if (/does not support WebAssembly/i.test(String(reason))) message = '這個瀏覽器不支援遊戲，請更新或換個瀏覽器開啟。';
  else if (/webgl|graphics api/i.test(String(reason))) message = '瀏覽器無法啟動 WebGL。請開啟硬體加速，或換個瀏覽器再試。';
  show('loading', true); words('load-message', message); words('load-percent', '');
  show('load-progress', false); by('loading').classList.add('load-error');
  for (const id of ['class-roster','lesson-guest','entry']) show(id, false);
  by('load-retry').focus();
}
function showLoadProgress(value) {
  if (ready || by('loading').classList.contains('load-error')) return;
  const downloading = value > 0 && value < .9;
  words('load-message', value >= .9 ? '正在啟動遊戲…' : '正在下載遊戲…');
  words('load-percent', downloading ? Math.floor(value * 100 / .9) + '%' : '');
  if (downloading) by('load-progress').value = value / .9;
  else by('load-progress').removeAttribute('value');
}
// Some hosts apply HTTP compression to a .gz archive, others use Content-Encoding for the archive itself.
async function isGzipArchive(response) {
  if (!response.headers.has('Content-Encoding')) return true;
  const peek = response.clone().body.getReader();
  try {
    let first;
    do { first = await peek.read(); } while (!first.done && !first.value.length);
    // Neither a WebAssembly module nor a Unity data file starts with the gzip signature byte.
    return !first.done && first.value[0] === 0x1f;
  } finally { peek.cancel().catch(() => {}); }
}
function configureStaticDownloads(files) {
  if (typeof DecompressionStream !== 'function') return;
  const nativeFetch = window.fetch;
  const nativeAssets = new Map([
    [new URL(files.wasm, document.baseURI).href, {mime:'application/wasm', size:files.wasmBytes}],
    [new URL(files.content, document.baseURI).href, {mime:'application/octet-stream', size:files.contentBytes}]
  ]);
  async function fetchAsset(request, init) {
    const url = new URL(request.url || request, document.baseURI).href;
    const asset = nativeAssets.get(url);
    if (!asset || (init?.method || request.method || 'GET') !== 'GET') return nativeFetch.call(window, request, init);
    const regular = await nativeFetch.call(window, request, init);
    if (regular.status === 206 || (regular.ok && regular.headers.has('Content-Encoding'))) return regular;
    // Decide from this file's actual GET. Stop a large uncompressed transfer before fetching its archive.
    if (regular.ok && regular.body) regular.body.cancel().catch(() => {});
    const sidecar = request instanceof Request ? new Request(url + '.gz', request) : url + '.gz';
    let packed;
    try { packed = await nativeFetch.call(window, sidecar, init); }
    catch (error) { if (error.name === 'AbortError') throw error; }
    if (!packed?.ok || !packed.body || packed.headers.get('Content-Type')?.includes('text/html')) {
      packed?.body?.cancel().catch(() => {});
      return regular.ok ? nativeFetch.call(window, request, init) : regular;
    }
    const headers = new Headers({'Content-Type':asset.mime});
    if (asset.size) headers.set('Content-Length', asset.size);
    const body = await isGzipArchive(packed) ? packed.body.pipeThrough(new DecompressionStream('gzip')) : packed.body;
    return new Response(body, {headers});
  }
  window.fetch = fetchAsset;
  return () => { if (window.fetch === fetchAsset) window.fetch = nativeFetch; };
}
function bootUnity() {
  if (typeof WebAssembly !== 'object') { loadProblem('Browser does not support WebAssembly'); return; }
  const files = by('lens-boot').dataset;
  const script = document.createElement('script');
  script.src = files.loader;
  script.onerror = () => loadProblem('Unity loader could not be downloaded');
  script.onload = async () => {
    let restoreFetch;
    try {
      restoreFetch = configureStaticDownloads(files);
      const instance = await window.createUnityInstance(by('unity-canvas'), {
        dataUrl:files.content, frameworkUrl:files.framework, codeUrl:files.wasm,
        streamingAssetsUrl:'StreamingAssets', companyName:'AThought', productName:'Friend Lens', productVersion:files.version,
        matchWebGLToCanvasSize:false,
        showBanner:(message, type) => { if (type === 'error') loadProblem(message); else console.warn(message); }
      }, showLoadProgress);
      window.startLens(instance);
    } catch (error) { loadProblem(error); }
    finally { restoreFetch?.(); }
  };
  document.head.append(script);
}
show('choose-role', roleHome);
if (roleHome && query.get('stage') === 'moved') { words('notice', '房主已在另一個分頁開啟。'); show('notice', true); }
if (lessonGuest && firstGuestCode && read('sessionStorage', 'finished-guest-room') === firstGuestCode) {
  finishedGuestRoom = firstGuestCode;
  show('class-score', true);
  drawClassScore({phase:'end'}, true);
} else if (!roleHome) { show('loading', true); prepareEntry(); bootUnity(); }
