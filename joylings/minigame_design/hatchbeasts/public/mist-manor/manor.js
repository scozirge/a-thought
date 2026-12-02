(() => {
"use strict";
const $ = s => document.querySelector(s);
const world = $("#world"), objects = $("#objects"), inspect = $("#inspect"), work = $("#work"), pack = $("#pack");
const puzzles=window.ManorPuzzles, wing=window.ManorWing, tide=window.ManorTide, beacon=window.ManorBeacon, willow=window.ManorWillow, station=window.ManorStation, finale=window.ManorFinale, clues=puzzles.marks;
const lockOrder=[0,1,2], answer=lockOrder.map(i=>clues[i].tips.length).join("");
const walls = [
  ["north","北牆","暖燈旁的圓拱木門上，嵌著一把三位數的密碼鎖。"],
  ["east","東牆","綠色抽屜上方掛著一幅金蛾畫。"],
  ["south","南牆","月光下的工作臺藏著一座多面鏡陣。"],
  ["west","西牆","書架深處一片漆黑。"]
];
const chapter=new URL(location.href).searchParams.get("chapter");
const moonPreview=chapter==="moonhouse",windowPreview=chapter==="moonwindow";
const finalPreview=chapter==="finale"||moonPreview||windowPreview,stationPreview=chapter==="station",chapterPreview=stationPreview||finalPreview;
const storage=windowPreview?"mist-manor.moonwindow-preview.1":moonPreview?"mist-manor.moonhouse-preview.1":finalPreview?"mist-manor.finale-preview.1":stationPreview?"mist-manor.station-preview.1":"mist-manor.rain-study.4", priorStores=chapterPreview?[]:["mist-manor.rain-study.3","mist-manor.rain-study.2","mist-manor.rain-study.1"];
const cols=5,rows=4,tiles=Array.from({length:cols*rows},(_,i)=>i);
function distance(a,b){return Math.abs(a%cols-b%cols)+Math.abs(Math.floor(a/cols)-Math.floor(b/cols));}
const edges=tiles.flatMap(a=>[a+1,a+cols].filter(b=>b<tiles.length&&distance(a,b)===1).map(b=>[a,b]));
const icon = (id,cls="")=>`<svg class="${cls}" aria-hidden="true" viewBox="0 0 32 32"><use href="#${id}"/></svg>`;
const torchImg = '<img src="torch-item.webp" alt="" draggable="false">';
function fresh(){
  const board=tiles.slice();
  // Each local swap adds exactly two to total displacement. Reversing the scramble is an optimal solution.
  const steps=7+Math.floor(Math.random()*2);
  for(let i=0;i<steps;i++){
    const choices=edges.filter(([a,b])=>distance(board[a],b)===distance(board[a],a)+1&&distance(board[b],a)===distance(board[b],b)+1&&distance(board[a],b)<=2&&distance(board[b],a)<=2);
    if(!choices.length)break;
    const [a,b]=choices[Math.floor(Math.random()*choices.length)];
    [board[a],board[b]]=[board[b],board[a]];
  }
  return {introSeen:false,wall:0,hall:false,escaped:false,board,torch:false,equipped:false,seen:[false,false,false],code:false,mirrors:puzzles.initialAngles.slice(),wing:wing.fresh()};
}
const mothDone=()=>state.board.every((v,i)=>v===i);
const mirrorDone=()=>puzzles.lamps.every(lamp=>puzzles.trace(state.mirrors,lamp).hit);
function startingState(){
  const s=fresh();if(!chapterPreview)return s;
  s.escaped=s.hall=s.code=s.torch=true;
  const w=s.wing,t=w.tide;
  w.room=windowPreview?"signalCabin":finalPreview?"outfall":"shore";if(finalPreview)t.charted.willow.works.out=true;
  w.finished=true;t.paper=t.ticket=t.departed=true;t.charted.landed=true;
  return s;
}
let state=startingState(),view="",bagOpen=false,selected=null,typed="",clueIndex=0;
let beam={x:50,y:52}, beamRadius=50, hintTimer=0, tileDrag=null,ignoreTileClick=0,swipe=null,ignoreWorldClick=0;
function restore(){
  try{
    const key=[storage,...priorStores].find(k=>localStorage.getItem(k)!==null);
    if(!key){save();return;}
    const s=JSON.parse(localStorage.getItem(key));
    if(!s)return;
    if(chapterPreview){
      const w=state.wing;
      if(!finalPreview)w.tide.charted.willow=willow.restore(s.craft);
      if(w.tide.charted.willow.works.out)w.final=finale.restore(s.final);
      w.room=wing.landedRoom(w.tide.charted.willow,s.room,w.final);state.equipped=s.equipped===true;return;
    }
    if(key===storage){
      if(!Array.isArray(s.board)||s.board.length!==tiles.length||new Set(s.board).size!==tiles.length||!s.board.every(x=>Number.isInteger(x)&&x>=0&&x<tiles.length))return;
      state.board=s.board;
    }else{
      const oldPainting=Array.isArray(s.board)&&s.board.length===48&&s.board.every((v,i)=>v===i);
      const oldDrawer=Array.isArray(s.hooks)&&s.hooks.length===4&&s.hooks.every((v,i)=>v===i);
      const originalPainting=key===priorStores[2]&&Array.isArray(s.rot)&&s.rot.length===3&&s.rot.every(v=>v===0);
      if(oldPainting||oldDrawer||originalPainting||s.torch===true)state.board=tiles.slice();
    }
    state.introSeen=s.introSeen!==false; // Players with an older save can resume where they left off.
    if(Number.isInteger(s.wall)&&walls[s.wall])state.wall=s.wall;
    if(Array.isArray(s.mirrors)&&s.mirrors.length===puzzles.initialAngles.length&&s.mirrors.every(v=>v===0||v===1))state.mirrors=s.mirrors;
    else if(key!==storage&&s.mirrors?.length===2&&s.mirrors[0]===0&&s.mirrors[1]===1)state.mirrors=puzzles.solvedAngles.slice();
    state.torch=s.torch===true&&(mothDone()||s.escaped===true);
    state.equipped=state.torch&&s.equipped===true;
    if(state.torch&&Array.isArray(s.seen)&&s.seen.length===3)state.seen=s.seen.map(v=>v===true);
    state.code=s.code===true;
    state.escaped=state.code&&s.escaped===true;state.hall=state.escaped;
    if(state.escaped)state.wing=wing.restore(s.wing);
    if(key!==storage)save();
  }catch{/* Progress remains playable when storage is unavailable. */}
}
function save(){try{
  const record=chapterPreview?{room:state.wing.room,final:state.wing.final,craft:state.wing.tide.charted.willow,equipped:state.equipped}:state;
  localStorage.setItem(storage,JSON.stringify(record));}catch{/* Session-only play. */}}
function tell(message,failure=""){
  clearTimeout(hintTimer);
  const el=$("#tip");
  el.classList.remove("fading");el.classList.toggle("failed",Boolean(failure));
  const label=el.querySelector(".failure-label");
  label.hidden=!failure;label.querySelector("span").textContent=failure;
  el.querySelector(".tip-message").textContent=message;
  el.hidden=!message;
  if(message)hintTimer=setTimeout(()=>{
    el.classList.add("fading");
    hintTimer=setTimeout(()=>{el.hidden=true;},1200);
  },3000);
}
function dark(){return !state.escaped&&state.wall===3;}
function alcove(){return state.escaped?wing.rooms[state.wing.room].shadow:null;}
function unlitMoonRoom(){return state.escaped&&["relayCellar","signalCabin"].includes(state.wing.room)&&!state.wing.final.lit;}
function hasMoonlight(){return state.escaped&&window.MoonOptics.hasProjection(state.wing.room,state.wing.final);}
function searchable(){return dark()||unlitMoonRoom()||Boolean(alcove());}
function beamAt(x,y){
  beam={x:Math.max(0,Math.min(100,x)),y:Math.max(0,Math.min(100,y))};
  world.style.setProperty("--bx",beam.x+"%");world.style.setProperty("--by",beam.y+"%");
}
function beamSize(){
  const width=world.getBoundingClientRect().width;
  if(!width)return;
  beamRadius=Math.max(29,Math.min(88,width*.075));
  world.style.setProperty("--core",beamRadius*.46+"px");
  world.style.setProperty("--soft-edge",beamRadius*.73+"px");
  world.style.setProperty("--edge",beamRadius+"px");
}
function litAt(x,y){
  const r=world.getBoundingClientRect();
  return state.equipped&&Math.hypot((x-beam.x)*r.width/100,(y-beam.y)*r.height/100)<beamRadius*.9;
}
function renderPack(){
  pack.classList.toggle("open",bagOpen);
  const toggle=$("#pack-toggle");
  toggle.setAttribute("aria-expanded",String(bagOpen));
  toggle.setAttribute("aria-label",bagOpen?"收回背包":"展開背包");
  let items=state.torch?`<button class="slot" data-item="torch" aria-label="手電筒" aria-pressed="${state.equipped}">${torchImg}<span class="item-name">手電筒</span></button>`:"";
  if(state.escaped){
    const w=state.wing;
    if(finale.inChapter(w.room))items+=finale.pocket(w.final,bagOpen);
    if(bagOpen||!finale.inChapter(w.room))items+=tide.pocket(w.tide,bagOpen)+station.pocket(w.tide.charted.willow,bagOpen);
  }
  if(bagOpen&&!items)items='<div class="empty">背包是空的</div>';
  if(bagOpen)items+=`<details class="progress-settings"><summary>進度設定</summary><button type="button" class="slot reset-tool" data-reset>${icon("turn")}重置進度</button></details>`;
  $("#pack-body").innerHTML=items;
}
const doorShape="M42.5 88.2V17Q56 1.5 72.6 16V88.2Z";
const plateShape="M51.3 53.7 52.8 50.8 55.6 50.2 57.5 48 59.5 50.1 62.1 50.6 64 54 62.7 57.2 59.6 57.6 57.5 59.2 55.5 57.7 52.4 57.1Z";
const frameShape="M30.5 9Q32 7 34.5 10Q42 9 49.5 5Q52.9 -.3 56.6 5.3Q65 8.8 71.5 10.1Q75 6.1 75.2 12Q71 24 74.6 36.8Q75.1 40.5 71.4 40Q61 37.9 53 42.7Q50.7 43.6 48.4 41.3Q39.5 37.8 33.8 40Q29.1 42.5 30.6 36.7Q33.4 24.1 30.5 12Z";
const drawerShape="M27.5 52Q51 51 76.5 52L75.8 63.3Q51 64.4 28.4 63.2Z";
const opticShape="M27.3 32.8C23.7 32.2 26.8 43.5 31.4 48.2C36.8 53.3 36.6 47 32.6 40.1Q29.6 34 27.3 32.8ZM73.5 32.8C77.1 32.2 74 43.5 69.4 48.2C64.1 53.3 64.3 47 68.2 40.1Q71.2 34 73.5 32.8ZM50.7 34.5 56.8 43.4 50.7 52 44.5 43.4Z";
const badgeContour="M-2.8 2.1C-5.7-1-3.9-5.5 0-5.5S5.8-.7 2.8 2.1L3.5 5.3 1.8 4.6 1.1 5.8 0 3.4-1.2 5.8-2 4.8-3.4 5.3Z";
function target(id,label,path,contents="",transform=""){
  return `<g class="target" role="button" tabindex="0" data-object="${id}" aria-label="${label}" ${transform?`transform="${transform}"`:""}>${contents}<path class="hot" d="${path}"/></g>`;
}
function prop(i){
  const c=clues[i];
  const art=`<ellipse cx="0" cy="0" rx="4.7" ry="6" fill="transparent"/><svg class="prop" x="-4.5" y="-5.8" width="9" height="12" viewBox="-8 -8 48 62" preserveAspectRatio="none">${puzzles.badge(c,false)}</svg>`;
  return target("clue"+i,c.name,badgeContour,art,`translate(${c.x} ${c.y})`);
}
function studyWindow(){
  const glazing="M7.9 57.2V24Q8 8.5 17 3C24 6.3 27.8 13.2 27.8 23.7V57.2Z";
  const open=mirrorDone(),art=open?"tide-window":"tide-drape";
  const panes=open?'<path d="M17.5 3.4v54M7.8 26.3l20-2.2M7.8 42l20-2.2" fill="none" stroke="#49382b" stroke-width=".58"/>':'<path d="M26 18v23m0 0-.45 2h.9Z" stroke="#97855d" stroke-width=".2" fill="#b39b66"/>';
  const interior=`<defs><clipPath id="study-glazing"><path d="${glazing}"/></clipPath></defs><g clip-path="url(#study-glazing)" pointer-events="none"><image href="${art}.webp" x="7.8" y="2.9" width="20.2" height="54.6" preserveAspectRatio="none"/>${panes}</g>`;
  return target("window",open?"觀看窗外":"看看窗簾",glazing,interior);
}
function windowPanel(){
  const open=mirrorDone();
  const landscape=open?'<img class="window-sky" src="tide-window.webp" alt="隔著玻璃，我看見星、月和太陽，依序刻在遠方的山脊上。">':"";
  work.innerHTML=`<div class="window-view${open?" open":""}" ${open?"":'role="img" aria-label="墨綠色的窗簾緊閉著，拉繩通進牆裡。"'}>${landscape}<i class="curtain curtain-left" aria-hidden="true"></i><i class="curtain curtain-right" aria-hidden="true"></i></div>`;
}
function unveilWindow(){
  state.wall=0;lastObject="window";save();scene();show("window");
  const frame=work.querySelector(".window-view"),sky=frame.querySelector("img");
  frame.classList.remove("open");
  const open=()=>requestAnimationFrame(()=>requestAnimationFrame(()=>frame.classList.add("open")));
  if(sky.complete)open();else{sky.addEventListener("load",open,{once:true});sky.addEventListener("error",open,{once:true});}
  tell("我抬頭時，窗簾正慢慢分開。");
}
function drawObjects(){
  if(state.escaped){
    const w=state.wing;
    if(finale.inChapter(w.room)){
      let props=finale.objects(w.room,w.final,state.equipped,target);
      if(w.room==="outfall"&&!state.torch)props+=target("spareTorch","拿起手電筒","M38 64h10v12H38Z",'<image href="torch-item.webp" x="38" y="64" width="10" height="12"/>');
      objects.innerHTML=props;return;
    }
    let props=wing.objects(w,state.equipped,target);
    if(w.room==="dispatch"){
      props+=station.officeCabinet(target,w.tide.charted.willow,state.equipped);
      if(!state.torch)props+=target("spareTorch","拾起椅子上的手電筒","M40 49h9v12h-9Z",'<image href="torch-item.webp" x="40" y="49" width="9" height="12"/>');
    }
    if(state.wing.room==="gallery"&&!state.torch){
      const hook='<path d="M41 45v2q0 1.2 1 .7" fill="none" stroke="#bd9763" stroke-width=".38"/><image href="torch-item.webp" x="36" y="47" width="8" height="11" preserveAspectRatio="none"/>';
      props+=target("spareTorch","拿起牆鉤上的手電筒","M36.5 55.5 41.3 47.6Q43 46.5 43.7 49L38.4 57.5Z",hook);
    }
    objects.innerHTML=props;return;
  }
  if(state.wall===0){
    const plate=`<g pointer-events="none"><rect x="53.5" y="51.8" width="8.1" height="4.2" rx=".7" fill="#503e28" stroke="#ab8959" stroke-width=".24"/><path d="M56.2 52v3.7m2.7-3.7v3.7" stroke="#b29b6d" stroke-width=".2"/></g>`;
    objects.innerHTML=target("door",state.code?"推開房門":"看看房門",doorShape,plate+`<path class="hot" d="${plateShape}"/>`)+studyWindow();
  }
  if(state.wall===1)objects.innerHTML=target("moth","看看金蛾畫",frameShape)+target("drawer","看看抽屜",drawerShape);
  if(state.wall===2)objects.innerHTML=target("mirror","看看鏡臺",opticShape);
  if(state.wall===3)objects.innerHTML=state.equipped?clues.map((_,i)=>prop(i)).join(""):"";
}
function scene(){
  const [id,dir,alt]=walls[state.wall],inWing=state.escaped,w=state.wing,room=wing.rooms[w.room],img=$("#art");
  const midnight=inWing&&w.room==="signalCabin"&&!w.final.lit;
  const src=midnight?"signal-midnight-dark.webp?v=17":inWing?(room.asset?room.asset+".webp?v=11":"wing-"+w.room+".webp?v=6"):"mans-"+id+".webp?v=23";
  if(img.getAttribute("src")!==src){
    // During a slow image swap, keep the open window out of the flashlight beam.
    img.classList.toggle("drawing-curtains",midnight);
    img.src=src;
    if(midnight)img.decode().then(()=>{
      if(img.getAttribute("src")===src)img.classList.remove("drawing-curtains");
    }).catch(()=>{});
  }
  img.alt=midnight?((state.equipped?"窗簾合上了，手電筒只照亮眼前一小塊。":"窗簾合上了，屋裡一片漆黑。")+(hasMoonlight()?"一束彩光從蛾翼彩窗斜照到石地，映出三個倒著的圖案。":"")):unlitMoonRoom()?"我走進"+room.name+"，四周一片漆黑。":inWing?room.alt:alt;
  $(".stage").classList.toggle("moon-room",inWing&&finale.inChapter(w.room)&&w.room!=="canalRoad");
  inspect.style.setProperty("--room-view",`url("${src}")`);
  world.dataset.light=midnight?"midnight":unlitMoonRoom()?"relay":inWing&&["relayCellar","signalCabin"].includes(w.room)?"lamplit":inWing&&finale.inChapter(w.room)?"night":!inWing?(id==="south"?"moon":"house"):["shore","dispatch","winch","paperShop","river","outfall"].includes(w.room)?"night":["courtyard","bellTower"].includes(w.room)?"mist":"house";
  $("#room").textContent=inWing?room.name:"雨夜書房";
  const inGarden=inWing&&w.room==="courtyard",v=w.tide.charted,ended=inWing&&w.room==="canalRoad"&&w.final.escaped;
  const onRiver=inWing&&w.room==="river",byBasin=inWing&&w.room==="bellTower",onShore=inWing&&w.room==="shore";
  const inAlley=inWing&&w.room==="outfall";
  const forward=inAlley?"看看門牌":inWing&&w.room==="signalCabin"&&!unlitMoonRoom()?"堤外鐵門":inGarden?"穿過庭院":onRiver?(v.arrived?"登上引航塔":"攤開航圖"):byBasin&&v.answered?"靠岸":onShore?(v.willow.works.released?"穿過側閘":"站區圖"):"";
  $(".turnbar").setAttribute("aria-label",inWing?"探索地點":"轉向");
  $("#direction").textContent=inWing?(w.room==="gallery"?"東翼":"") : dir;
  const backText=!inWing?"左轉":w.room==="gallery"?"身後的門":room.backName||"回走廊";
  $("#left span").textContent=backText;$("#left").setAttribute("aria-label",inWing?backText:"向左轉");
  $("#right span").textContent=forward||"右轉";$("#right").setAttribute("aria-label",forward||"向右轉");
  $("#left").hidden=inGarden||onRiver||onShore||inAlley||ended;$("#right").hidden=inWing&&!forward;
  $("#hint").hidden=ended;
  const shadow=alcove();
  $(".stage").classList.toggle("shaded-room",searchable());
  world.classList.toggle("flash",searchable()&&state.equipped);
  world.classList.toggle("local-shadow",Boolean(shadow));
  if(shadow)for(const key of ["x","y","rx","ry"])world.style.setProperty("--shade-"+key,shadow[key]+"%");
  world.classList.toggle("moonlit",!inWing&&state.wall===2);
  // Keep the cabinet frame visible even when its recessed shelf is pitch dark.
  $("#shade").style.clipPath=shadow?.clip||"";
  $("#shade").hidden=!searchable();
  const floor=$("#moon-projection"),projected=hasMoonlight();
  floor.toggleAttribute("hidden",!projected);
  if(projected){
    if(!floor.firstElementChild)floor.innerHTML=window.MoonOptics.spotlight();
    if(!w.final.floorLit&&!view){w.final.floorLit=true;save();}
  }
  drawObjects();renderPack();beamSize();
  const game=$(".game"),showEnding=ended&&!view;
  const arriving=showEnding&&!game.classList.contains("is-complete");
  game.classList.toggle("is-complete",showEnding);
  if(arriving)$("#escape-title").focus({preventScroll:true});
}
function changeWall(next){
  if(state.escaped)return;
  state.wall=next; state.hall=false; bagOpen=false;beamAt(50,52);closePanel(false);save();scene();
}
function turn(delta){if(!view&&!state.hall)changeWall((state.wall+delta+4)%4);}
function goHall(){
  if(!state.code)return;
  state.hall=state.escaped=true;visit("gallery");tell("我回身拉了一下。門從裡面扣住了。");
}
function visit(room){
  if(!state.escaped||!Object.hasOwn(wing.rooms,room))return;
  if((room==="courtyard"||Object.hasOwn(tide.rooms,room))&&!state.wing.finished)return;
  const t=state.wing.tide;
  if((room==="river"||Object.hasOwn(beacon.rooms,room))&&!t.departed)return;
  if(room==="bellTower"&&!t.charted.arrived)return;
  if((room==="shore"||Object.hasOwn(willow.rooms,room))&&!t.charted.landed)return;
  if(finale.inChapter(room)&&!t.charted.willow.works.out)return;
  if(room==="canalRoad"&&!state.wing.final.escaped)return;
  state.equipped=false;
  state.wing.room=room;bagOpen=false;lastObject="";beamAt(50,52);closePanel(false);save();scene();
  if(room==="shore"&&gateToRise){
    objects.querySelector('[data-object="cable"]')?.classList.add("gate-just-opened");gateToRise=false;
  }
  if(room!=="canalRoad")$("#room").focus({preventScroll:true});
  if(unlitMoonRoom()&&!state.equipped&&!hasMoonlight())tell("太暗了。我連自己的手都看不清。");
}
const names={...finale.names,...wing.names,...tide.names,rainPractice:"雨水秤",reflectionPractice:"倒影盤",window:"書房的窗",door:"密碼盤",moth:"拼圖",drawer:"綠抽屜",mirror:"三光鏡陣",clue:"書架上的記號"};
let lastObject="",returnView="",practiceWater,practiceBasin,gateToRise=false;
let finalUI=finale.session();
function closePanel(focus=true){
  putDown();
  if(focus&&returnView){const origin=returnView;returnView="";show(origin);return;}
  $(".stage").classList.remove("practicing");
  returnView="";view="";selected=null;typed="";tileDrag=null;tell("");
  inspect.hidden=true;$(".stage").classList.remove("inspecting");world.inert=false;
  $(".turnbar").inert=false;$("#work").replaceChildren();
  if(focus){
    scene();
    const previous=[...objects.querySelectorAll("[data-object]")].find(el=>el.dataset.object===lastObject);
    (previous||$("#pack-toggle")).focus({preventScroll:true});
  }
}
function show(which){
  $(".game").classList.remove("is-complete");
  tell("");delete inspect.dataset.brake;
  if(which==="sailcloth"){
    const craft=state.wing.tide.charted.willow;
    if(craft.opened&&!craft.sheetsAtBench){craft.sheetsAtBench=true;save();}
  }
  view=which;selected=null;typed="";
  inspect.hidden=false;$(".stage").classList.add("inspecting");world.inert=true;$(".turnbar").inert=true;
  inspect.scrollTop=0;drawPanel();$("#panel-title").focus({preventScroll:true});
}
function drawPanel(){
  inspect.dataset.view=view;
  $("#panel-title").textContent=names[view];$("#panel-title").classList.toggle("sr",view==="door"||view==="moth");
  if(Object.hasOwn(finale.names,view)){work.innerHTML=finale.panel(view,state.wing.final,finalUI);return;}
  if(view==="reflectionPractice"){work.innerHTML=beacon.reflectPanel(practiceBasin.reflection,practiceBasin.answered,true);return;}
  if(view==="rainPractice"){work.innerHTML=tide.waterPanel(practiceWater,true);return;}
  if(Object.hasOwn(wing.names,view)){work.innerHTML=wing.panel(view,state.wing);return;}
  if(Object.hasOwn(tide.names,view)){work.innerHTML=tide.panel(view,state.wing.tide);return;}
  if(view==="window"){windowPanel();return;}
  if(view==="door")doorPanel();
  if(view==="moth")mothPanel();
  if(view==="drawer")drawerPanel();
  if(view==="mirror")mirrorPanel();
  if(view==="clue"){
    const c=clues[clueIndex];$("#panel-title").textContent=c.name;
    const description=c.tips.map(()=>"亮點").join("、");
    work.innerHTML=`<div class="clue rune" role="img" aria-label="${c.name}的輪廓上依次有${description}"><svg class="badge-art" viewBox="-9 -9 50 63" aria-hidden="true">${puzzles.badge(c)}</svg></div>`;
  }
}
function doorPanel(){
  const dial=[0,1,2].map((_,i)=>`<span><b>${typed[i]??"·"}</b></span>`).join("");
  const keys=[1,2,3,4,5,6,7,8,9,0,"erase"].map(k=>`<button class="${k===0?"zero":k==="erase"?"erase":""}" data-key="${k}" aria-label="${k==="erase"?"退一格":k}">${k==="erase"?icon("erase"):k}</button>`).join("");
  work.innerHTML=`<div class="brass"><div class="dial row" aria-label="三位數密碼">${dial}</div><div class="keys">${keys}</div></div>`;
}
const doorHint="我推不開。鎖上有三個數字窗。";
function enterDigit(k){
  if(view!=="door"||state.code)return;
  if(k==="erase")typed=typed.slice(0,-1);
  else if(/^\d$/.test(k))typed=(typed.length===3?"":typed)+k;
  else return;
  work.querySelectorAll(".dial b").forEach((el,i)=>{el.textContent=typed[i]??"·";});
  if(typed.length!==3){if($("#tip").classList.contains("failed"))tell("");return;}
  if(typed===answer){state.code=true;goHall();return;}
  const dial=$(".dial");dial.classList.remove("shake");void dial.offsetWidth;dial.classList.add("shake");
  tell("我輸入的密碼不對。再試一次。","開鎖失敗");
}
function tileLabel(i){
  return `第 ${Math.floor(i/cols)+1} 排，第 ${i%cols+1} 格${state.board[i]===i?"，已歸位":""}`;
}
function tileStyle(value){
  return `background-position:${value%cols/(cols-1)*100}% ${Math.floor(value/cols)/(rows-1)*100}%`;
}
function drawerContent(){
  return state.torch?`<div class="drawer"><span class="mark" aria-label="已放入背包">${icon("check")}</span></div>`:
    `<div class="drawer"><button class="pickup" data-do="take" aria-label="拿起手電筒">${torchImg}</button></div>`;
}
function drawerPanel(){
  work.innerHTML=mothDone()?drawerContent():`<div class="drawer closed"><button class="pull" data-do="moth" aria-label="查看抽屜上的飛蛾雕花">${icon("moth")}</button></div>`;
}
function mothPanel(){
  const done=mothDone();
  const cells=state.board.map((v,i)=>`<button class="tile${v===i?" aligned":""}${selected===i?" selected":""}" data-slot="${i}" style="${tileStyle(v)}" aria-label="${tileLabel(i)}" aria-pressed="${selected===i}" ${done?"disabled":""}></button>`).join("");
  work.innerHTML=`<div class="mosaic${done?" solved":""}" role="group" aria-label="五欄四排的拼圖">${cells}</div>`+
    (done&&!state.torch?drawerContent():"");
}
function selectTile(index){
  selected=index;
  work.querySelectorAll(".tile").forEach(tile=>{
    const slot=Number(tile.dataset.slot),active=slot===index;
    tile.setAttribute("aria-pressed",String(active));tile.classList.toggle("selected",active);
    tile.classList.toggle("neighbor",index!==null&&distance(slot,index)===1);
  });
}
function swapTiles(a,b){
  if(view!=="moth"||mothDone()||distance(a,b)!==1)return;
  [state.board[a],state.board[b]]=[state.board[b],state.board[a]];
  selectTile(null);save();
  if(mothDone()){mothPanel();tell("喀噠！");(work.querySelector(".pickup")||$("#close")).focus({preventScroll:true});return;}
  for(const i of [a,b]){
    const tile=work.querySelector(`[data-slot="${i}"]`);
    tile.style.cssText=tileStyle(state.board[i]);tile.classList.toggle("aligned",state.board[i]===i);
    tile.setAttribute("aria-label",tileLabel(i));
  }
}
function chooseTile(i){
  if(mothDone())return;
  if(selected!==null&&distance(selected,i)===1){swapTiles(selected,i);return;}
  selectTile(selected===i?null:i);
}
function mirrorPanel(){
  const next=mirrorDone()?`<div class="mirror-result">
    <p tabindex="-1">三顆水晶亮了。我看見窗簾繩也動了。</p>
    <button type="button" data-do="seeWindow">走到窗邊</button></div>`:"";
  work.innerHTML=puzzles.optics(state.mirrors)+next;
}
function hint(){
  if(view==="reflectionPractice"){tell(beacon.hints.reflection);return;}
  if(view==="rainPractice"){tell("我在兩個容器上都看見小船，船底各有一道舊水痕。");return;}
  if(state.escaped){
    if(unlitMoonRoom()&&!view){tell(hasMoonlight()?"我低頭，水滴的尖端怎麼朝下了？":state.equipped?"燈下面，好像垂著一條繩子。":"我摸到背包裡的手電筒。");return;}
    const craft=state.wing.tide.charted.willow;
    if(view==="sailcloth"&&craft.opened&&!craft.works.carbon){tell("我還少一張。渡務室左牆的木櫃裡黑漆漆的。");return;}
    if(!view&&state.wing.room==="dispatch"&&!craft.works.carbon){tell("左牆的木櫃裡，我得照一照才看得清。");return;}
    const hints={...tide.hints,...finale.hints,balance:"我想試試，兩個小砝碼能不能抵一個大的。",clockBolt:"我摸到幾道刻痕，很像掛鉤上的記號。",birdClock:"我摸到鐘底四個空鉤。",leafSlide:"我認得這隻鳥。三幅畫裡，牠停的高度不同。",perch:"我在三根樹枝上都摸到了爪痕。",gallery:"我鞋底的水印旁，還有一行更小的印子。",clockroom:"我抬頭，鐘擺停在半空。",herbarium:"我摸到雕花下面一小塊光滑的木頭。"};
    tell(hints[view]||hints[state.wing.room]);return;
  }
  if(view==="window"){tell(mirrorDone()?"我從窗前能看清那三個記號。":"我順著窗簾繩摸到牆上一個小洞。");return;}
  if(view==="door"){tell(doorHint);return;}
  if(view==="moth"){tell(mothDone()?"我摸到畫框下的抽屜鬆了。":"我沿著翅膀往下看，花紋在接縫斷了。");return;}
  if(view==="mirror"){tell(mirrorDone()?"我看見光穿過了水晶。":"我摸到鏡臺背後有根繃緊的細繩。");return;}
  if(view==="drawer"){tell("我在抽屜把手上摸到一對翅膀。");return;}
  if(view==="clue"){tell("我轉動徽章，只有尖端亮著。");return;}
  tell("我還沒仔細看過四周。");
}
function inspectObject(id,keyboard){
  if(view)return;
  lastObject=id;bagOpen=false;renderPack();
  if(state.escaped){
    const w=state.wing,s=alcove();
    if(finale.inChapter(w.room)){
      if(w.room==="outfall"&&id==="spareTorch"&&!state.torch){state.torch=true;save();scene();tell("我收好了手電筒。");return;}
      if(Object.hasOwn(finale.routes,id)){visit(finale.routes[id]);return;}
      if(Object.hasOwn(finale.darkSpots,id)){
        if(!w.final.lit&&!state.equipped)return;
        w.final.lit=!w.final.lit;save();scene();
        tell(hasMoonlight()?"":w.final.lit?"我拉下燈繩，整間"+wing.rooms[w.room].name+"都亮了。":w.room==="signalCabin"?"燈熄了，窗簾也合上了。":"我輕輕一拉，燈熄了。");
        if(keyboard)objects.querySelector('[data-object="'+id+'"]')?.focus({preventScroll:true});
        return;
      }
      if(Object.hasOwn(finale.names,id))show(id);
      return;
    }
    if(w.room==="gallery"&&(id==="herbarium"||id==="clockroom")){visit(id);return;}
    if(w.room==="dispatch"&&id==="cubby"){tell("櫃子裡好暗。我需要手電筒。");return;}
    if((w.room==="gallery"||w.room==="dispatch")&&id==="spareTorch"&&!state.torch){
      state.torch=true;save();scene();tell("我把手電筒收進背包。");pack.querySelector("[data-item]").focus({preventScroll:true});return;
    }
    if(w.room==="courtyard"&&id==="rainEntry"){visit("cistern");return;}
    if(w.room==="cistern"&&id==="boathouse"){visit("boathouse");return;}
    if(w.room==="shore"&&Object.hasOwn(station.doors,id)){visit(station.doors[id]);return;}
    if(w.room==="shore"&&id==="cable"&&w.tide.charted.willow.works.released){leaveStation();return;}
    if(Object.hasOwn(tide.names,id)){show(id);return;}
    if(id==="ending"){tell("我看見雨水從園門底下流了出去。");return;}
    if(s&&id===s.object){
      if(keyboard)beamAt(s.x,s.y);
      if(!litAt(s.x,s.y))return;
      if(id==="loosePatch"){
        const craft=w.tide.charted.willow;
        if(craft.works.carbon||craft.sewn)return;
        craft.works.carbon=true;
        if(!craft.opened)craft.pick=2;
        save();scene();tell("我撿到了青綠補片，剛好能補紙鳶！");
        const item=pack.querySelector("[data-carbon]");
        item.classList.add("just-found-patch");
        if(keyboard)item.focus({preventScroll:true});
        return;
      }
      const field=id==="leafSlide"?"leaf":"bolt",wasOpen=w[field];
      w[field]=true;save();show(id);
      if(!wasOpen)tell(id==="leafSlide"?"我掀開銅片，底下刻著一隻鳥。":"我抽開銅栓，摸到桌底壓著一張拓印。");
      return;
    }
    if(Object.hasOwn(wing.names,id))show(id);
    return;
  }
  if(id.startsWith("clue")){
    const i=Number(id.slice(4));if(!dark()||!state.equipped)return;
    if(keyboard)beamAt(clues[i].x,clues[i].y);
    if(!litAt(clues[i].x,clues[i].y))return;
    clueIndex=i;state.seen[i]=true;save();renderPack();show("clue");return;
  }
  if(id==="door"&&state.code)goHall();else show(id);
}
function panelAction(action){
  if(action==="take"&&(view==="drawer"||view==="moth")&&mothDone()&&!state.torch){
    state.torch=true;bagOpen=true;save();closePanel(false);scene();tell("手電筒收到背包了");
    pack.querySelector("[data-item]")?.classList.add("just-found");
    pack.querySelector("[data-item]")?.focus({preventScroll:true});return;
  }
  if(action==="moth")show("moth");
  if(action==="seeWindow"&&view==="mirror"&&mirrorDone())unveilWindow();
}
pack.addEventListener("click",e=>{
  const button=e.target.closest("button");if(!button)return;
  if(button.hasAttribute("data-reset")){openReset();return;}
  if(button.id==="pack-toggle"){bagOpen=!bagOpen;renderPack();return;}
  if(state.escaped){
    const t=state.wing.tide,w=t.charted.willow;
    const finalItem=button.dataset.finalItem;
    if(finalItem){
      bagOpen=false;renderPack();
      if(view==="signalDesk"&&finalItem==="moonKey"){finalAction({final:"useKey"});return;}
      if(view===finalItem){closePanel();return;}
      if(view!=="moonKey")returnView=view;
      show(finalItem);return;
    }
    const plate=button.hasAttribute("data-station-plate")&&w.works.plate;
    const carbon=button.hasAttribute("data-carbon")&&w.works.carbon&&!w.sewn;
    const item=plate?"stencil":carbon?"carbonPaper":t.paper?button.dataset.tideItem:"";
    if(item){
      bagOpen=false;
      if(view==="register"&&plate){
        station.adjust(w,view,{dataset:{works:"overlay"}});save();renderPack();drawPanel();return;
      }
      if(view==="sailcloth"&&carbon){willow.action(w,view,{dataset:{paper:"2"}});save();renderPack();drawPanel();return;}
      if(view===item){renderPack();closePanel();return;}
      if(!["proof","pass","stencil","carbonPaper"].includes(view))returnView=view;
      renderPack();show(item);return;
    }
  }
  if(button.dataset.item==="torch"&&state.torch){
    state.equipped=!state.equipped;bagOpen=false;
    const needsBeam=unlitMoonRoom()||view==="clue"||view===alcove()?.object;
    if(view&&!state.equipped&&needsBeam)closePanel(false);
    if(searchable())beamAt(50,52);
    save();scene();pack.querySelector("[data-item]").focus({preventScroll:true});return;
  }
});
function practiceRain(){
  practiceWater=tide.fresh();show("rainPractice");$(".stage").classList.add("practicing");$("#room").textContent="聽雨水房";
}
function practiceReflection(){
  practiceBasin=beacon.fresh();show("reflectionPractice");$(".stage").classList.add("practicing");$("#room").textContent="河心引航塔";
}
function reflectAction(b,v){
  const {refPick,refFlip,refPlace,voyage}=b.dataset;
  if(v.answered)return;
  if(refPick!==undefined)beacon.adjust(v.reflection,"pick",Number(refPick));
  else if(refFlip!==undefined)beacon.adjust(v.reflection,"flip",Number(refFlip));
  else if(refPlace!==undefined)beacon.adjust(v.reflection,"place",Number(refPlace));
  else if(voyage==="align"){
    const issue=beacon.reflectionIssue(v.reflection);
    if(issue){tell(issue,"對齊失敗");return;}
    v.answered=true;tell("我抬頭，三盞岸燈都亮了。");
  }
}
function tideAction(b){
  let reelMotion="";
  const practicing=view==="rainPractice",waterPuzzle=practicing||view==="jugs";
  const t=practicing?practiceWater:state.wing.tide,action=b.dataset.tide;
  if(practicing&&action==="practiceDone"){closePanel();return;}
  if(view==="jugs"&&t.paper&&action==="practice"){practiceRain();return;}
  if(waterPuzzle&&"water" in b.dataset&&!t.raised){
    tide.pour(t,Number(b.dataset.water));
    if(t.raised)tell(practicing?"我看見水匣的蓋子浮了起來。":"我看見一個蠟封筒浮出水面。");
  }else if(waterPuzzle&&action==="unpour"&&!t.raised&&t.history.length){
    t.water=t.history.pop();t.source=null;
  }else if(view==="jugs"&&action==="paper"&&t.raised&&!t.paper){
    t.paper=true;tell("我把票紙和舊印樣收進背包。");
  }else if(view==="press"&&!t.ticket){
    if(b.dataset.ink&&tide.inks.includes(b.dataset.ink)&&!t.layers.includes(b.dataset.ink))t.layers.push(b.dataset.ink);
    else if(action==="undo")t.layers.pop();
    else if(action==="cut"&&t.layers.length===4){
      if(!t.paper){tell("我還缺票紙，得先去雨水秤拿。","裁票失敗");return;}
      if(!tide.truePrint(t.layers)){tell("我印錯順序了，可以退一層重印。","裁票失敗");return;}
      t.ticket=true;tell("我裁好船票了！");
    }else return;
  }else if(view==="mooring"&&action==="sail"&&t.ticket){
    t.departed=true;visit("river");tell("我回頭時，岸上的燈熄了。");return;
  }else if(Object.hasOwn(beacon.names,view)){
    const v=t.charted;
    if(view==="chart"&&"sailNode" in b.dataset&&!v.arrived){
      const message=beacon.advance(v,Number(b.dataset.sailNode));
      if(v.arrived){visit("bellTower");tell("我從船頭跨上引航塔的石階。");return;}
      if(message)tell(message,"靠岸失敗");
    }else if(view==="chart"&&b.dataset.voyage==="undoRoute"&&!v.arrived&&v.path.length>1)v.path.pop();
    else if(view==="reflection"&&b.dataset.voyage==="land"&&v.answered){land();return;}
    else if(view==="reflection"){reflectAction(b,v);if(v.answered)scene();}
    else if(Object.hasOwn(willow.names,view)){
      const craft=v.willow,hardware=Object.hasOwn(station.names,view);
      if(view==="yardPlan"&&b.dataset.visit){
        if(b.dataset.visit==="cable"){if(craft.works.released)leaveStation();else show("cable");}
        else if(Object.hasOwn(station.doors,b.dataset.visit))visit(station.doors[b.dataset.visit]);return;
      }
      if(view==="reels"&&b.dataset.willow==="carrySheets"&&craft.opened){
        show("sailcloth");tell("我把兩張補紙攤在紙鳶旁。");return;
      }
      if(view==="governor"&&b.dataset.works==="seeGate"&&craft.works.released){
        visit("shore");return;
      }
      if(view==="sailcloth"&&b.dataset.willow==="toShore"&&craft.sewn){visit("shore");show("cable");return;}
      if(view==="cable"&&b.dataset.works==="exit"){leaveStation();return;}
      const message=hardware?station.adjust(craft,view,b):willow.action(craft,view,b);
      if(view==="reels"&&b.dataset.reel!==undefined&&craft.reels.length===3)reelMotion=craft.opened?"unlatching":"jammed";
      if(view==="governor"&&b.dataset.works==="release"){
        inspect.dataset.brake=craft.works.released?"released":"stuck";gateToRise=craft.works.released;
      }
      if(message){
        let failure="";
        if(reelMotion==="jammed")failure="開抽屜失敗";
        if(view==="governor"&&b.dataset.works==="release"&&!craft.works.released)failure="開閘失敗";
        if(view==="sailcloth"&&b.dataset.patchCell!==undefined)failure="放補紙失敗";
        tell(message,failure);
      }
    }
    else return;
  }else return;
  if(!practicing){save();renderPack();}
  drawPanel();
  if(reelMotion)work.querySelector(".thread-board")?.classList.add(reelMotion);
  const attr=["water","ink","tide","voyage","sail-node","ref-pick","ref-flip","ref-place","reel","willow","patch-cell","paper","works","pump","visit"].find(k=>b.hasAttribute("data-"+k));
  const same=attr&&work.querySelector(`[data-${attr}="${b.getAttribute("data-"+attr)}"]:not(:disabled)`);
  (same||work.querySelector("button:not(:disabled)")||$("#close")).focus({preventScroll:true});
}
function wingAction(b){
  const w=state.wing;
  if(view==="balance"){
    if("pan" in b.dataset)w.pan=Number(b.dataset.pan);
    else if("weigh" in b.dataset){
      const i=Number(b.dataset.weigh);
      if(w.pans[i]===w.pan)w.pans[i]=-1;
      else if(w.pans.filter(p=>p===w.pan).length<2)w.pans[i]=w.pan;
      else{tell("這邊放滿了，我得先拿起一個砝碼。","放砝碼失敗");return;}
      const imprint=wing.imprint(w.pans);
      if(imprint&&!w.records.includes(imprint)){w.records.push(imprint);tell("我在天平底下摸到一道新壓痕。");}
    }else return;
  }else if(view==="birdClock"&&!w.bird){
    if("hook" in b.dataset)w.slots[Number(b.dataset.hook)]=null;
    else if("hang" in b.dataset){
      const i=Number(b.dataset.hang),empty=w.slots.indexOf(null);
      if(empty<0||w.slots.includes(i))return;
      w.slots[empty]=i;
    }else if(b.dataset.wingAction==="wind"){
      if(!w.bolt){tell("我轉不動，齒輪被銅栓卡住了。","上發條失敗");return;}
      if(!wing.fits(w.slots)){
        const face=$(".clock-case");face.classList.remove("shake");void face.offsetWidth;face.classList.add("shake");
        tell("我得重新排掛鉤上的砝碼。","上發條失敗");return;
      }
      w.bird=true;tell("我看著木鳥飛出鐘門，拐進走廊。");
    }else return;
  }else if(view==="perch"&&w.bird&&w.leaf&&"branch" in b.dataset){
    const note=Number(b.dataset.branch);
    if(w.notes.length===3)w.notes=[];
    w.notes.push(note);
    if(w.notes.length===3){
      if(w.notes.every((v,i)=>v===wing.flight[i])){
        w.finished=true;visit("courtyard");tell("我推開玻璃門，看見木鳥停在庭院的枝頭。");return;
      }
      tell("我敲的順序不對，再試一次。","開門失敗");
    }
  }else return;
  save();drawPanel();
  if(b.dataset.wingAction==="wind"&&w.bird){
    const flight=document.createElement("span");flight.className="departing-bird";flight.innerHTML=icon("w-bird");
    $(".bird-window").append(flight);
    flight.addEventListener("animationend",()=>flight.remove(),{once:true});
  }
  if("branch" in b.dataset)work.querySelector(`[data-branch="${b.dataset.branch}"]`).classList.add("ringing");
  const attrs=["pan","weigh","hook","hang","branch","wing-action"];
  const key=attrs.find(k=>b.hasAttribute("data-"+k));
  if(key){
    const next=work.querySelector(`[data-${key}="${b.getAttribute("data-"+key)}"]:not(:disabled)`);
    (next||work.querySelector("button:not(:disabled)")||$("#close")).focus({preventScroll:true});
  }
}
work.addEventListener("input",e=>{
  const slider=e.target;
  if(view!=="governor"||!slider.matches("input[data-pump]"))return;
  const craft=state.wing.tide.charted.willow,level=slider.valueAsNumber;
  if(station.setPump(craft,Number(slider.dataset.pump),level)){
    slider.closest(".pump-slot").style.setProperty("--stop-place",(level/3*100)+"%");
    slider.setAttribute("aria-valuetext","第 "+level+" 段");delete inspect.dataset.brake;
    const face=slider.closest(".instrument-face"),bolt=face.querySelector(".pressure-bolt");
    const seated=station.balanced(craft.works);
    if(bolt.dataset.seated!==String(seated)){
      bolt.dataset.seated=String(seated);
      bolt.setAttribute("aria-label",seated?"三根拉桿的橫栓已扣住":"三根拉桿的橫栓已退開");
      if(!seated)tell("");
    }
    face.dataset.stop=station.brakeStop(craft);save();
  }
});
work.addEventListener("change",e=>{
  if(view==="governor"&&e.target.matches("input[data-pump]")&&station.balanced(state.wing.tide.charted.willow.works))
    tell("我看見三根桿底下的橫栓扣上了。");
});
let held=null,ignoreDropClick=0;
function dropTarget(button,x,y){
  const selector=button.hasAttribute("data-weigh")?"[data-pan]":button.hasAttribute("data-paper")?"[data-patch-cell]":button.hasAttribute("data-ref-pick")?"[data-ref-place]":button.matches(".cast-kite")?"[data-thread-eye]":button.hasAttribute("data-slide")?"[data-drum]":"";
  return selector?document.elementFromPoint(x,y)?.closest(selector):null;
}
function putDown(){
  if(!held)return;
  held.ghost?.remove();held.target?.classList.remove("can-drop");
  held.button.style.removeProperty("--pull");held.button.classList.remove("gripped");held=null;
}
document.addEventListener("pointerdown",()=>{ignoreDropClick=0;},true);
// Touch browsers can retarget the synthetic click after a close or a drop redraws the scene.
document.addEventListener("click",e=>{
  if(e.detail&&performance.now()<ignoreDropClick){ignoreDropClick=0;e.preventDefault();e.stopPropagation();}
},true);
const closeButton=$("#close");
let closeTouch=null;
closeButton.addEventListener("pointerdown",e=>{
  if(e.isPrimary&&e.pointerType==="touch")closeTouch={id:e.pointerId,x:e.clientX,y:e.clientY};
});
closeButton.addEventListener("pointercancel",()=>{closeTouch=null;});
closeButton.addEventListener("pointerup",e=>{
  const start=closeTouch;closeTouch=null;
  if(start?.id!==e.pointerId||Math.hypot(e.clientX-start.x,e.clientY-start.y)>12)return;
  e.preventDefault();ignoreDropClick=performance.now()+400;closePanel();
});
work.addEventListener("pointerdown",e=>{
  const button=e.target.closest("[data-weigh],[data-ref-pick],[data-paper],[data-reel],[data-thread],[data-slide],.brake-grip,.cast-kite");
  if(!e.isPrimary||held||!button||button.disabled||e.button!==0)return;
  button.setPointerCapture(e.pointerId);
  held={button,id:e.pointerId,x:e.clientX,y:e.clientY,dragging:false};
});
work.addEventListener("pointermove",e=>{
  if(e.pointerId!==held?.id)return;
  const h=held,dx=e.clientX-h.x,dy=e.clientY-h.y,b=h.button;
  if(!h.dragging&&Math.hypot(dx,dy)<7)return;
  h.dragging=true;b.classList.add("gripped");
  if(b.matches(".brake-grip,[data-reel],[data-thread]")){
    b.style.setProperty("--pull",String(Math.max(0,Math.min(1,(b.matches(".brake-grip")?dy:Math.hypot(dx,dy))/42))));return;
  }
  if(!h.ghost){
    h.ghost=document.createElement("div");h.ghost.className="held-piece";h.ghost.setAttribute("aria-hidden","true");
    h.ghost.inert=true;const art=b.querySelector("svg,.guardian-medal");if(art)h.ghost.append(art.cloneNode(true));else if(b.matches(".cast-kite"))h.ghost.append(b.firstElementChild.cloneNode(true));document.body.append(h.ghost);
  }
  h.ghost.style.left=e.clientX+"px";h.ghost.style.top=e.clientY+"px";
  const target=dropTarget(b,e.clientX,e.clientY);
  if(target!==h.target){h.target?.classList.remove("can-drop");target?.classList.add("can-drop");h.target=target;}
});
work.addEventListener("pointercancel",e=>{if(held?.id===e.pointerId)putDown();});
work.addEventListener("lostpointercapture",e=>{if(held?.id===e.pointerId)putDown();});
work.addEventListener("pointerup",e=>{
  if(held?.id!==e.pointerId)return;
  const h=held,b=h.button,target=dropTarget(b,e.clientX,e.clientY);
  putDown();
  if(!h.dragging){
    if(e.pointerType==="touch"&&b.matches("[data-slide],[data-thread]")){
      e.preventDefault();ignoreDropClick=performance.now()+400;finalAction(b.dataset);
    }
    return;
  }
  ignoreDropClick=performance.now()+400;
  if(b.matches(".brake-grip")){if(e.clientY-h.y>=12)tideAction(b);return;}
  if(b.hasAttribute("data-reel")){tideAction(b);return;}
  if(b.hasAttribute("data-thread")&&view==="moonLoom"){finalAction(b.dataset);return;}
  if(!target||target.disabled)return;
  if(view==="signalDesk"&&b.hasAttribute("data-slide")){finalUI.slot=Number(target.dataset.drum);finalAction(b.dataset);return;}
  if(view==="cable"&&b.matches(".cast-kite")){tideAction(b);return;}
  if(view==="balance"){
    const w=state.wing,i=Number(b.dataset.weigh);w.pan=Number(target.dataset.pan);
    if(w.pans[i]!==w.pan)wingAction(b);else{save();drawPanel();}return;
  }
  if(view==="sailcloth"){
    const w=state.wing.tide.charted.willow;w.pick=Number(b.dataset.paper);tideAction(target);return;
  }
  if(view==="reflection"||view==="reflectionPractice"){
    const v=view==="reflectionPractice"?practiceBasin:state.wing.tide.charted;
    reflectAction(b,v);reflectAction(target,v);if(view!=="reflectionPractice")save();drawPanel();
  }
});
function finalAction(data){
  const f=state.wing.final;
  if(view==="signalSign"&&Object.values(finale.routes).includes(data.finalRoom)){visit(data.finalRoom);return;}
  if((view==="exitDoor"||view==="signalDesk")&&data.final==="exit"&&f.open){
    f.escaped=true;visit("canalRoad");return;
  }
  const msg=finale.act(f,finalUI,view,data);
  const failed=data.final==="send"&&!f.open;
  save();drawPanel();renderPack();if(msg)tell(msg,failed?"開門失敗":"");
  if(failed)work.querySelector(".beast-altar")?.classList.add("jammed");
  const key=Object.keys(data).find(k=>["final","drum","slide","pane","ring","zone","thread"].includes(k));
  if(key){const same=work.querySelector(`[data-${key.replace(/[A-Z]/g,c=>"-"+c.toLowerCase())}="${data[key]}"]:not(:disabled)`);(same||work.querySelector("button:not(:disabled)")||$("#close")).focus({preventScroll:true});}
}
function pencilMark(button,e){
  const phase=Number(button.dataset.exposure),r=button.getBoundingClientRect();
  const [ox,oy,w,h]=window.MoonPrints.bounds(finalUI.zone);
  const [x,y]=e.detail===0?window.MoonPrints.keyboardSite(finalUI.landmark,phase,finalUI.zone):[ox+(e.clientX-r.left)/r.width*w,oy+(e.clientY-r.top)/r.height*h];
  const f=state.wing.final,before=f.marks.length,msg=window.MoonPrints.compare(f,x,y);
  if(msg)tell(msg,f.marks.length===before?"這裡沒有不同":"");
  if(f.marks.length===before){
    if(msg){button.style.setProperty("--tap-x",(x-ox)*100/w+"%");button.style.setProperty("--tap-y",(y-oy)*100/h+"%");button.classList.remove("missed");void button.offsetWidth;button.classList.add("missed");}
    return;
  }
  save();drawPanel();
  if(e.detail===0){const next=work.querySelector(`[data-exposure="${phase}"]`);next?.focus({preventScroll:true});if(next)positionCursor(next);}
}
function positionCursor(button){
  const p=Number(button.dataset.exposure),[x,y,desc]=window.MoonPrints.keyboardSite(finalUI.landmark,p,finalUI.zone);
  const [ox,oy,w,h]=window.MoonPrints.bounds(finalUI.zone);
  button.style.setProperty("--look-x",(x-ox)*100/w+"%");button.style.setProperty("--look-y",(y-oy)*100/h+"%");
  button.setAttribute("aria-label",window.MoonPrints.titles[p]+"，"+desc+"。方向鍵移動，空白鍵圈選。");
}
work.addEventListener("focusin",e=>{if(e.target.matches("button.exposure"))positionCursor(e.target);});
work.addEventListener("keydown",e=>{
  if(!e.target.matches("button.exposure")||!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key))return;
  e.preventDefault();
  const count=window.MoonPrints.keyboardSite(finalUI.landmark,Number(e.target.dataset.exposure),finalUI.zone)[3];
  finalUI.landmark=(finalUI.landmark+(["ArrowLeft","ArrowUp"].includes(e.key)?count-1:1))%count;
  positionCursor(e.target);$("#announce").textContent=e.target.getAttribute("aria-label");
});
inspect.addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b||b.disabled)return;
  if($("#tip").classList.contains("failed"))tell("");
  if(b.id==="close"){closePanel();return;}
  if(Object.hasOwn(finale.names,view)){
    if(b.dataset.exposure!==undefined)pencilMark(b,e);else finalAction(b.dataset);
    return;
  }
  if(view==="reflectionPractice"){
    if(b.dataset.voyage==="leaveStudy"){closePanel();return;}
    reflectAction(b,practiceBasin);drawPanel();
    const key=b.getAttributeNames().find(k=>k.startsWith("data-"));
    (key&&work.querySelector(`[${key}="${b.getAttribute(key)}"]:not(:disabled)`)||work.querySelector("button:not(:disabled)")||$("#close")).focus({preventScroll:true});return;
  }
  if(view==="rainPractice"){tideAction(b);return;}
  if(state.escaped){if(Object.hasOwn(tide.names,view))tideAction(b);else wingAction(b);return;}
  if("do" in b.dataset){panelAction(b.dataset.do);return;}
  if("key" in b.dataset){enterDigit(b.dataset.key);return;}
  if("slot" in b.dataset){if(performance.now()>ignoreTileClick)chooseTile(Number(b.dataset.slot));return;}
  if("mirror" in b.dataset&&!mirrorDone()){
    const i=Number(b.dataset.mirror);state.mirrors[i]=1-state.mirrors[i];
    save();mirrorPanel();
    const next=mirrorDone()?work.querySelector(".mirror-result p"):work.querySelector(`[data-mirror="${i}"]`);
    next.focus({preventScroll:true});
  }

});
work.addEventListener("pointerdown",e=>{
  const b=e.target.closest(".tile:not(:disabled)");if(b&&e.isPrimary)tileDrag={slot:Number(b.dataset.slot),x:e.clientX,y:e.clientY};
});
work.addEventListener("pointerup",e=>{
  if(!tileDrag)return;
  const start=tileDrag;tileDrag=null;
  const end=document.elementFromPoint(e.clientX,e.clientY)?.closest(".tile:not(:disabled)");
  if(end&&Number(end.dataset.slot)!==start.slot&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>7){
    ignoreTileClick=performance.now()+400;swapTiles(start.slot,Number(end.dataset.slot));
  }
});
work.addEventListener("pointercancel",()=>{tileDrag=null;});
function followBeam(e){
  if(!searchable()||!state.equipped||view)return;
  const r=world.getBoundingClientRect();beamAt((e.clientX-r.left)/r.width*100,(e.clientY-r.top)/r.height*100);
}
world.addEventListener("pointerdown",e=>{
  if(!e.isPrimary)return;
  const hit=e.target.closest(".target");
  swipe={x:e.clientX,y:e.clientY,object:hit?.dataset.object};hit?.classList.add("touching");followBeam(e);
});
world.addEventListener("pointermove",e=>{if(e.pointerType==="mouse"||e.buttons)followBeam(e);});
function clearTouch(){objects.querySelector(".touching")?.classList.remove("touching");swipe=null;}
world.addEventListener("pointerup",e=>{
  if(!swipe)return;
  const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y,id=swipe.object;clearTouch();
  const pulled=dy>=12&&dy>Math.abs(dx),tapped=e.pointerType==="touch"&&Math.hypot(dx,dy)<=10;
  if((id==="loosePatch"&&tapped)||(Object.hasOwn(finale.darkSpots,id)&&(pulled||tapped))){
    e.preventDefault();ignoreDropClick=performance.now()+400;inspectObject(id,false);return;
  }
  if(searchable()&&state.equipped){if(Math.hypot(dx,dy)>14)ignoreWorldClick=performance.now()+400;return;}
  if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.4){ignoreWorldClick=performance.now()+400;turn(dx<0?1:-1);}
});
world.addEventListener("pointercancel",clearTouch);
world.addEventListener("click",e=>{
  const g=e.target.closest("[data-object]");
  if(!g||performance.now()<ignoreWorldClick)return;
  if(searchable()&&e.detail!==0)followBeam(e);
  inspectObject(g.dataset.object,e.detail===0);
});
objects.addEventListener("focusin",e=>{
  const id=e.target.closest(".target")?.dataset.object,s=alcove();
  if(unlitMoonRoom()&&state.equipped&&Object.hasOwn(finale.darkSpots,id))beamAt(...finale.darkSpots[id]);
  if(s&&s.object===id&&state.equipped)beamAt(s.x,s.y);if(dark()&&state.equipped&&id?.startsWith("clue")){const c=clues[Number(id.slice(4))];beamAt(c.x,c.y);}
});
objects.addEventListener("keydown",e=>{
  const target=e.target.closest("[data-object]");
  if(target&&(e.key===" "||e.key==="Enter")){e.preventDefault();inspectObject(target.dataset.object,true);}
});
$("#left").addEventListener("click",()=>{
  if(!state.escaped){turn(-1);return;}
  if(view||["courtyard","river","shore","outfall"].includes(state.wing.room))return;
  if(state.wing.room==="gallery")tell("我不想再回那間書房了。");else visit(wing.rooms[state.wing.room].back||"gallery");
});
function land(){
  const v=state.wing.tide.charted;if(!v.answered)return;
  v.landed=true;visit("shore");tell("我一回頭，船已經漂離石階。");
}
function leaveStation(){
  const craft=state.wing.tide.charted.willow;if(!craft.works.released)return;
  craft.works.out=true;visit("outfall");tell("我走進霧裡，三扇門上的玻璃亮了起來。");
}
$("#right").addEventListener("click",()=>{
  if(view)return;
  if(!state.escaped){turn(1);return;}
  const w=state.wing;
  if(w.room==="outfall"){show("signalSign");return;}
  if(w.room==="signalCabin"&&!unlitMoonRoom()){show("exitDoor");return;}
  if(w.room==="courtyard")visit("cistern");
  else if(w.room==="river"){if(w.tide.charted.arrived)visit("bellTower");else show("chart");}
  else if(w.room==="bellTower"&&w.tide.charted.answered)land();
  else if(w.room==="shore"){
    const craft=w.tide.charted.willow;
    if(craft.works.released)leaveStation();else show("yardPlan");
  }
});
$("#hint").addEventListener("click",hint);
const opening=$("#wake-intro"),openingButton=$("#wake-enter");
let openingTimer=0;
function openIntro(){
  const label=openingButton.querySelector("span");
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  label.textContent=reduced?"開始探索":"略過開場";
  opening.showModal();
  if(!reduced)openingTimer=window.setTimeout(()=>{label.textContent="開始探索";},5100);
}
function finishIntro(){
  if(!opening.open)return;
  clearTimeout(openingTimer);
  if(!state.introSeen){state.introSeen=true;save();}
  opening.close();
  ($(".game").classList.contains("is-complete")?$("#escape-title"):$("#room")).focus({preventScroll:true});
}
openingButton.addEventListener("click",finishIntro);
opening.addEventListener("cancel",event=>{event.preventDefault();finishIntro();});
const resetDialog=$("#reset-dialog"),resetConsent=$("#reset-consent"),resetButton=$("#reset-save");
function openReset(){
  if(resetDialog.open)return;
  resetConsent.checked=false;resetButton.disabled=true;
  $("#keep").textContent=$(".game").classList.contains("is-complete")?"留在結局":"繼續玩";
  if(chapterPreview)$("#reset-detail").textContent=finalPreview?"會清除這次終章試玩的紀錄。":"會清除這次從封渡站開始的試玩紀錄。";
  resetDialog.showModal();$("#keep").focus({preventScroll:true});
}
$("#keep").addEventListener("click",()=>resetDialog.close());
resetConsent.addEventListener("change",()=>{resetButton.disabled=!resetConsent.checked;});
resetButton.addEventListener("click",()=>{
  if(!resetDialog.open||!resetConsent.checked)return;
  state=startingState();finalUI=finale.session();bagOpen=false;lastObject="";gateToRise=false;
  clearTouch();beamAt(50,52);save();
  try{priorStores.forEach(key=>localStorage.removeItem(key));}catch{/* Storage may be disabled. */}
  resetDialog.close();closePanel(false);scene();
  if(!chapterPreview)openIntro();
  else{$("#pack-toggle").focus({preventScroll:true});tell("已重新開始");}
});
$("#replay").addEventListener("click",openReset);
document.addEventListener("keydown",e=>{
  if(opening.open||resetDialog.open||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==="Escape"){
    if(bagOpen){bagOpen=false;renderPack();$("#pack-toggle").focus({preventScroll:true});}
    else if(view)closePanel();
  }else if(view==="door"&&(/^\d$/.test(e.key)||e.key==="Backspace")){
    e.preventDefault();enterDigit(e.key==="Backspace"?"erase":e.key);
  }else if(!view&&(e.key==="ArrowLeft"||e.key==="ArrowRight")){
    e.preventDefault();turn(e.key==="ArrowLeft"?-1:1);
  }
});
new ResizeObserver(beamSize).observe($(".stage"));
restore();scene();
const entry=new URL(location.href);
const preview=entry.searchParams.get("puzzle");
if(preview==="rain"||preview==="reflection"){
  if(preview==="rain")practiceRain();else practiceReflection();
  entry.searchParams.delete("puzzle");
  try{history.replaceState(history.state,"",entry.href);}catch{/* Embedded previews can have restricted history. */}
}else if(!chapterPreview&&(!state.introSeen||entry.searchParams.get("intro")==="1")){
  openIntro();
  if(entry.searchParams.has("intro")){
    entry.searchParams.delete("intro");
    try{history.replaceState(history.state,"",entry.href);}catch{/* Embedded previews can have restricted history. */}
  }
}
})();
