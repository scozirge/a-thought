(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const {art,names} = window.VillageArt;
  const levels = window.VillageLevels;
  const total = levels.length;
  const teacher = document.body.hasAttribute('data-teacher') ||
    new URLSearchParams(location.search).get('tip')==='true';
  const suffix = teacher ? '-teacher' : '';
  const key = 'animal-village-v3' + suffix;
  const paths = {
    undo:'M9 4 3 10l6 6M4 10h10a6 6 0 0 1 0 12h-3',
    reset:'M4 10a8.5 8.5 0 1 1 .8 6.2M4 4v6h6',
    dismiss:'M5 5l14 14m0-14L5 19',
    menu:'M4 4h5v5H4zm11 0h5v5h-5zM4 15h5v5H4zm11 0h5v5h-5z',
    check:'M4 12l5 5L20 6',
    lock:'M6 10h12v10H6zm3 0V7a3 3 0 0 1 6 0v3m-3 4v2',
    go:'M8 5l10 7-10 7Z'
  };
  const icon = k => '<svg viewBox="0 0 24 24" aria-hidden="true" fill="' +
    (['go','menu'].includes(k) ? 'currentColor':'none') +
    '" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="' + paths[k] + '"/></svg>';
  for(const k of ['undo','reset','dismiss']) $(k).innerHTML=icon(k);

  const popup = $('popup'), play = $('play');
  let game, noticeTimer, winTimer, finished = false;
  // 舊 5、6 保留通關資格，換題後從空地開始。舊 7 退場，舊 8～10 的棋局跟著題目移動。
  function migrateV1(old) {
    if(!old) return null;
    const previous=[1,2,3,4,5,6,8,9,10];
    const done=previous.map(n=>old.done?.[n-1] === true);
    const layouts={free:old.layouts?.free};
    previous.forEach((n,i)=>{
      if(n!==5 && n!==6) layouts[i+1]=old.layouts?.[n];
    });
    let current=old.current;
    const readyForFinal=current===10 && done[8] && !layouts[9];
    if(!readyForFinal && [8,9,10].includes(current)) current--;
    return {current,done,layouts};
  }
  function loadProgress() {
    const raw=localStorage.getItem(key);
    if(raw!==null) return JSON.parse(raw);
    const v2=JSON.parse(localStorage.getItem('animal-village-v2'+suffix));
    const old=v2 ?? migrateV1(JSON.parse(localStorage.getItem('animal-village-v1'+suffix)));
    if(!old) return null;
    // 第十關換題。保留前九關和自由蓋作品，讓無尾熊搬進空地。
    const layouts={...old.layouts};
    delete layouts[total];
    if(layouts.free && typeof layouts.free==='object') {
      const used=new Set(Object.values(layouts.free));
      const {n}=levels[total-1];
      const open=Array.from({length:n*n},(_,i)=>i).find(i=>!used.has(i));
      layouts.free={...layouts.free,koala:open};
    }
    return {current:old.current,done:levels.slice(0,-1).map((_,i)=>old.done?.[i]),layouts};
  }
  let stored;
  try { stored=loadProgress(); }
  catch { stored = null; }
  const done = levels.map((_,i)=>stored?.done?.[i] === true);
  const layouts = {};
  for(const k of [...levels.map((_,i)=>i+1),'free']) {
    const old=stored?.layouts?.[k];
    if(old && typeof old==='object') layouts[k]=old;
  }
  const unlocked = () => {
    const first=done.indexOf(false);
    return first<0 ? total : first+1;
  };
  const allowFree=()=>teacher || done.every(Boolean);
  const allowed=k=>k==='free' ? allowFree() :
    Number.isInteger(k) && k>=1 && k<=total && (teacher || k<=unlocked());
  let current=allowed(stored?.current) ? stored.current : (teacher ? 1 : unlocked());
  function save() {
    try { localStorage.setItem(key,JSON.stringify({current,done,layouts})); }
    catch { $('storage').hidden=false; }
  }
  function toast(text) {
    clearTimeout(noticeTimer);
    $('toast').textContent=text;
    $('toast').hidden=!text;
    if(text) noticeTimer=setTimeout(()=>{ $('toast').hidden=true; },1450);
  }
  function modal(title,html) {
    $('pop-body').innerHTML='<h2 id="pop-title">'+title+'</h2>'+html;
    if(!popup.open) popup.showModal();
  }
  function button(action,label,style='') {
    return '<button class="control '+style+'" data-do="'+action+'">'+label+'</button>';
  }
  function menu(){
    clearTimeout(winTimer);
    const tiles=levels.map((_,i)=>{
      const n=i+1, open=allowed(n);
      const info = !open?'，尚未解鎖':done[i]?'，已通過':'';
      return '<button class="control" data-level="'+n+'" aria-label="第 '+n+' 關'+info+
        '" aria-current="'+(current===n)+'" '+(open?'':'disabled')+'>'+n+
        (done[i]?icon('check'):open?'':icon('lock'))+'</button>';
    }).join('');
    modal('動物村莊設計師','<div class="tiles">'+tiles+'</div>'+
      (allowFree()?button('extra','自由蓋','create'):''));
  }
  function win(loc){
    finished=true;
    play.inert=true;
    const last=current===total;
    done[current-1]=true;
    delete layouts[current];
    if(last && !layouts.free) layouts.free=loc;
    save();
    const advance=last?button('extra','自由蓋','primary'):button('next','下一關','primary');
    $('goal').className='';
    $('goal').innerHTML=advance;
    const ids=Object.keys(levels[current-1].wish);
    const faces=[ids[0],ids.at(-1),ids[1]].map(id=>art[id]).join('');
    winTimer=setTimeout(()=>modal(last && done.every(Boolean)?'十座村莊都蓋好了！':'大家都喜歡新家！',
      '<div class="mascots" aria-hidden="true">'+faces+'</div>'+
      '<div class="actions">'+button('again','再玩一次')+advance+'</div>'),
      matchMedia('(prefers-reduced-motion: reduce)').matches?30:780);
  }
  function answer({n,land,wish,eg}) {
    const cells=[];
    for(const [name,pos] of Object.entries(land)) cells[pos]=name;
    Object.keys(wish).forEach((name,i)=>{cells[eg[i]]=name;});
    $('teacher').innerHTML='<h2>第 '+current+' 關解答</h2><div class="answer" style="--n:'+n+'">'+
      Array.from({length:n*n},(_,pos)=>{
        const name=cells[pos];
        if(!name) return '<span></span>';
        return '<span role="img" aria-label="第 '+(Math.floor(pos/n)+1)+' 排第 '+(pos%n+1)+' 格，'+
          names[name]+'" class="'+(wish[name]?'animal':'scenery')+'">'+art[name]+'</span>';
      }).join('')+'</div>';
  }
  function start(k,reset=false) {
    if(!allowed(k)) return;
    clearTimeout(winTimer);
    popup.close();
    game?.destroy();
    current=k;
    if(reset) delete layouts[k];
    finished=false;
    toast('');
    play.inert=false;
    const free=k==='free';
    const label=free?'自由蓋':'第 '+k+' 關';
    const puzzle=levels[free ? total-1 : k-1];
    $('levels').innerHTML=icon('menu')+label;
    $('levels').setAttribute('aria-label','選關，目前'+label);
    document.title='動物村莊設計師 · '+label;
    $('goal').className='hint';
    game=window.mountVillage(play,puzzle,{
      hint:text=>{ if(!finished) $('goal').textContent=text; },
      undo:ok=>{ $('undo').disabled=!ok; },
      save:loc=>{ layouts[k]=loc; save(); },
      toast, win
    },free,layouts[k]);
    $('teacher').hidden=!teacher || free;
    if(teacher && !free) answer(puzzle);
    save();
    window.scrollTo(0,0);
  }
  $('levels').onclick=menu;
  $('dismiss').onclick=()=>popup.close();
  // 關掉過關視窗後仍可調整村莊，保留已解鎖的關卡和前往下一關的按鈕。
  popup.addEventListener('close',()=>{
    if(!finished || popup.open) return;
    play.inert=false;
    game.resume();
  });
  $('undo').onclick=()=>game.undo();
  $('reset').onclick=()=>start(current,true);
  function action(e) {
    const b=e.target.closest('button');
    if(!b || b.disabled) return;
    popup.close();
    const n=Number(b.dataset.level);
    if(n && n!==current) start(n);
    if(b.dataset.do==='again') start(current,true);
    if(b.dataset.do==='next' && finished) start(current+1);
    if(b.dataset.do==='extra' && current!=='free') start('free');
  }
  $('pop-body').onclick=action;
  $('goal').onclick=action;
  start(current);
})();
