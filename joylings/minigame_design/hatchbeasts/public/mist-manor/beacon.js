(function beaconChapter(){
"use strict";
const rooms={
  ...window.ManorWillow.rooms,
  bellTower:{name:"河心引航塔",asset:"willow-reflection",back:"river",backName:"回船上",alt:"木窗望向河岸，三扇刻牌立在一盆靜水後方。"},
  shore:{name:"封渡站坪",asset:"lockyard",alt:"身後的纜繩已斷。三間屋圍住濕冷的站坪，屋縫裡有一道鐵閘。"}
};
const names={...window.ManorWillow.names,chart:"船頭的航圖",signal:"窗外的岸燈",reflection:"倒影盤"};
const hints={...window.ManorWillow.hints,river:"我翻過票角，看見三枚戳印。",bellTower:"我趴低一點，能看見窗下的水盆。",chart:"我在船票上也見過這幾個記號。",signal:"我看著水面，鳥頭在倒影裡朝下。",reflection:"我把手抬高，水裡的手離水面也遠了。"};
const channels=[[0,1],[0,4],[1,2],[1,5],[2,3],[2,6],[3,7],[4,5],[4,8],[5,6],[6,7],[6,10],[8,9],[8,12],[9,13],[10,14],[11,15],[12,13],[13,14],[14,15]];
const ports={12:"boat",9:"reed",6:"bridge",1:"heron",3:"tower"};
const itinerary=[9,6,1],start=12,end=3;
const title={boat:"出發的小船",reed:"蘆葦",bridge:"石橋",heron:"白鷺",tower:"引航塔"};

const signs={
  boat:'<path d="m3 20 6 8h15l6-9-8 2H9zM13 19V4l11 13H14"/>',
  reed:'<path d="M9 29q5-7 4-22m4 23q-1-11 5-24m-6 19q-1-10-10-13m13 13 8-9"/><path d="m13 11 1-7m7 7 2-7" stroke-width="4"/>',
  bridge:'<path d="M2 22Q15 2 30 19v5l-4 1q-9-15-19 1H3Zm2-6v-5m6 1V7m6 3V5m6 6V6m6 10v-6M3 29q4-2 9 0t9 0 8-1"/>',
  heron:'<path d="M3 19q4 3 12-1l3-7q2-5 5-3l6 1-6 2-1 7q-2 7-12 6Zm12 5-1 5m6-6 2 6"/><path d="M8 21q6-1 9-4"/>',
  tower:'<path d="m4 12 12-9 12 9H4Zm4 1v13h17V13M6 27h21m-14-6q2-2 2-6l3-1q0 5 3 7zm3 2h2"/>'
};
const mark=(id)=>`<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${signs[id]}</svg>`;
function fresh(){return {path:[start],arrived:false,reflection:newReflection(),answered:false,landed:false,willow:window.ManorWillow.fresh()};}
const adjacent=(a,b)=>channels.some(([u,v])=>u===a&&v===b||v===a&&u===b);
const inOrder=path=>path.filter(n=>itinerary.includes(n)).join(",")===itinerary.join(",");
function restore(saved){
  const v=fresh();if(!saved||typeof saved!=="object")return v;
  if(Array.isArray(saved.path)&&saved.path[0]===start){
    for(const n of saved.path.slice(1,16)){
      if(v.path.at(-1)===end||v.path.includes(n)||!adjacent(v.path.at(-1),n))break;
      v.path.push(n);
    }
  }
  v.arrived=v.path.at(-1)===end&&inOrder(v.path);
  if(v.arrived){
    v.reflection=restoreReflection(saved.reflection);
    const oldClear=!saved.reflection&&Array.isArray(saved.notes)&&saved.notes.join(",")==="1,2,2,0";
    v.answered=saved.answered===true&&(oldClear||mirrored(v.reflection));
    if(v.answered&&oldClear) v.reflection={cells:lamps.map(mirrorCell),faces:lamps.map(l=>l.face^1),pick:0};
  }
  v.landed=v.answered&&saved.landed===true;
  if(v.landed)v.willow=window.ManorWillow.restore(saved.willow);
  return v;
}
function advance(v,n){
  if(v.arrived)return "";
  const from=v.path.at(-1);
  if(v.path.length>1&&v.path.at(-2)===n){v.path.pop();return "";}
  if(v.path.includes(n)||!adjacent(from,n))return "";
  if(n===end&&!inOrder(v.path))return "我望向最後一座浮標，燈還是黑的。";
  v.path.push(n);
  if(n===end)v.arrived=true;
  return "";
}
function ticketStrip(){
  return '<div class="ticket-stamps" role="img" aria-label="船票的三枚戳印，依序是蘆葦、石橋、白鷺">'+itinerary.map(n=>'<i>'+mark(ports[n])+'</i>').join('<b>·</b>')+'</div>';
}
function objects(room,target,w){
  if(room==="river")return target("chart","攤開船頭的航圖","M49.05 84.01 54.67 82.35 59.55 80.99 63.28 87.68 63.39 88.28 56.72 90.12 51.11 91.42Z")+target("signal","觀察河岸上的燈影","M22 64q9-5 23-3l2 5-24 3Z",'<g pointer-events="none" fill="none" stroke="#ebd8a4" stroke-width=".2" opacity=".82"><path d="M26 65q4 1 9-.4m-12 1.5q9 1.6 16-1m-11-1.4 4-.4"/></g>');
  if(room==="bellTower")return target("signal","看窗外的岸燈","M9.4 62.4V33.5Q9 23.2 17 18Q23 15.5 28 22Q31.9 27 31.9 34V62Z")+target("reflection","查看倒影盤","M42.7 53Q43 50 45 49V36L46.3 32.6 48 35.5H56.4Q62.5 25.8 68.4 35.2H79L80 32.5 81 35.7V49Q84 51.4 83 54.9Q82 61 63 61.6Q45.7 61.4 42.7 55.3Z");
  return window.ManorWillow.objects(room,target,w);
}
const point=n=>[30+(n%4)*66,27+Math.floor(n/4)*56];
function segment(a,b){const [x,y]=point(a),[u,v]=point(b),bend=(a+b)%2?3:-3;return `M${x} ${y}Q${(x+u)/2+bend} ${(y+v)/2-bend} ${u} ${v}`;}
function chartPanel(v){
  const current=v.path.at(-1),passed=v.path.filter(n=>itinerary.includes(n));
  const rivers=channels.map(([a,b])=>`<path d="${segment(a,b)}"/>`).join("");
  const traveled=v.path.slice(1).map((n,i)=>`<path d="${segment(v.path[i],n)}"/>`).join("");
  const nodes=Array.from({length:16},(_,n)=>{
    const [x,y]=point(n),seen=v.path.includes(n),active=n===current,can=!v.arrived&&adjacent(current,n)&&(!seen||n===v.path.at(-2)),id=ports[n];
    return `<button class="chart-stop${can?" navigable":""}${active?" here":seen?" visited":""}" data-sail-node="${n}" style="left:${x/258*100}%;top:${y/222*100}%" aria-label="${id?title[id]:"河道"}，第${Math.floor(n/4)+1}排第${n%4+1}處${active?"，船在此":""}" ${can?"":"disabled"}><i>${id?mark(id):'<span></span>'}</i></button>`;
  }).join("");
  return `<div class="pilot-chart"><div class="chart-sheet"><svg viewBox="0 0 258 222" aria-hidden="true"><defs><pattern id="map-grain" width="13" height="13" patternUnits="userSpaceOnUse"><path d="m1 11 2-1m6-7 1-1" stroke="#80744b" stroke-width=".75" opacity=".24"/></pattern></defs><rect width="258" height="222" fill="url(#map-grain)"/><g fill="none" stroke="#9f9671" opacity=".52"><path d="m42 45 5-7 4 6m78 102 7-8 7 5m-68 31 5-7 6 8m124-73 4-7 6 6m-89-75 5-6 4 5"/></g><g fill="none" stroke="#b4a77d" stroke-width="13">${rivers}</g><g fill="none" stroke="#679393" stroke-width="7">${rivers}</g><g fill="none" stroke="#ffe6a5" stroke-dasharray="3 3" stroke-width="2.8">${traveled}</g></svg>${nodes}</div>
  <div class="chart-rail"><button data-voyage="undoRoute" aria-label="退一處" ${v.path.length<=1||v.arrived?"disabled":""}>↶ 退一處</button><div aria-label="沿途已蓋 ${passed.length} 枚戳" class="route-seals">${Array.from({length:3},(_,i)=>`<i>${passed[i]!==undefined?mark(ports[passed[i]]):""}</i>`).join("")}</div></div></div>`;
}
// Bit 0 reflects vertically, bit 1 horizontally. The waterline changes only the vertical axis.
const lamps=[
  {name:"魚",col:2,far:true,face:0,color:"#f2bd81",path:'<path d="m3 9 6 3q7-8 16-1l3 4-3 3q-8 4-16-1l-6 4 2-7Z"/><path d="m12 10 4-6 3 5"/><circle cx="22" cy="13" r="1.5" class="carve"/>'},
  {name:"白鷺",col:0,far:false,face:2,color:"#e1dcc5",path:'<path d="m3 17 7-1q8 1 9-5l1-6q1-4 5-2l4 2-6 1v7q0 10-13 9Z"/><path d="m13 21-2 6m6-6 1 6" fill="none"/><circle cx="23" cy="4" r=".8" class="carve"/>'},
  {name:"葉子",col:1,far:true,face:3,color:"#a9d297",path:'<path d="M4 25q6-5 5-9Q8 3 28 4q-1 15-14 15l-4-1Z"/><path class="vein" d="m9 19 14-11m-8 8 1-6m3 3 4-.5"/>'}
];
const mirrorCell=l=>l.col+(l.far?3:0),initialFaces=[2,0,3];
function newReflection(){return {cells:[null,null,null],faces:initialFaces.slice(),pick:0};}
function restoreReflection(s){
  const r=newReflection();if(!s||typeof s!=="object")return r;
  if(Array.isArray(s.cells)&&s.cells.length===3&&s.cells.every(n=>n===null||Number.isInteger(n)&&n>=0&&n<6)){
    const used=s.cells.filter(n=>n!==null);if(new Set(used).size===used.length)r.cells=s.cells.slice();
  }
  if(Array.isArray(s.faces)&&s.faces.length===3&&s.faces.every(n=>[0,1,2,3].includes(n)))r.faces=s.faces.slice();
  if([0,1,2].includes(s.pick))r.pick=s.pick;return r;
}
function reflectionIssue(r){
  if(r.cells.includes(null))return "我還有倒影沒放進水裡。";
  if(lamps.some((l,i)=>r.cells[i]%3!==l.col))return "有個倒影跑到旁邊了。我再對一下左右位置。";
  if(lamps.some((l,i)=>r.cells[i]!==mirrorCell(l)))return "離水面越遠的吊飾，倒影也要離水面越遠。";
  if(lamps.some((l,i)=>r.faces[i]!==(l.face^1)))return "位置對了。我再看看倒影該往哪邊翻。";
  return "";
}
const mirrored=r=>reflectionIssue(r)==="";
function adjust(r,type,n){
  if(type==="pick"&&[0,1,2].includes(n))r.pick=n;
  if(type==="flip"&&[1,2].includes(n))r.faces[r.pick]^=n;
  if(type==="place"&&Number.isInteger(n)&&n>=0&&n<6){
    const other=r.cells.indexOf(n);if(other!==-1&&other!==r.pick)r.cells[other]=r.cells[r.pick];
    r.cells[r.pick]=n;
  }
}
function lampArt(i,face){
  const l=lamps[i],sx=face&2?-1:1,sy=face&1?-1:1;
  return `<svg class="shore-lamp" viewBox="0 0 32 30" aria-hidden="true" style="--lamp:${l.color}"><g transform="translate(16 15) scale(${sx} ${sy}) translate(-16 -15)">${l.path}</g></svg>`;
}
const faceLabel=n=>["原向","上下翻","左右翻","上下及左右翻"][n];
function bankRow(r,canPick=false){
  const pieces=lamps.map((l,i)=>{
    const position=`style="grid-column:${l.col+1};grid-row:${l.far?1:2}"`;
    const art=`<span class="charm-face">${lampArt(i,l.face)}</span>`;
    if(!canPick)return `<span class="bank-charm${l.far?"":" low"}" ${position}>${art}</span>`;
    return `<button type="button" class="bank-charm${l.far?"":" low"}" ${position} data-ref-pick="${i}" aria-pressed="${r.pick===i}" aria-label="選${l.name}的倒影">${art}</button>`;
  }).join("");
  const bankLabel=lamps.map(l=>l.name+"在"+["左","中","右"][l.col]+"邊"+(l.far?"高處":"低處")+"，"+faceLabel(l.face)).join("。");
  return `<div class="reflection-bank" role="${canPick?"group":"img"}" aria-label="岸上的吊飾。${bankLabel}">${pieces}</div>`;
}
const waterline='<div class="waterline"><span>水面</span></div>';
function riverWindow(){
  return `<div class="reflect-window">${bankRow()}${waterline}<div class="mist-water"></div></div>`;
}
function reflectPanel(r,solved,practice=false){
  const pools=Array.from({length:6},(_,n)=>{
    const i=r.cells.indexOf(n),spot=["左","中","右"][n%3]+"邊，"+(n<3?"靠近水面":"遠離水面");
    const label=spot+"，"+(i<0?"空水紋":lamps[i].name+"的倒影，"+faceLabel(r.faces[i]));
    return `<button type="button" data-ref-place="${n}" class="pool-cell${i===r.pick&&!solved?" active":""}" aria-label="${label}" ${solved?"disabled":""}>
      <span class="water-ring" aria-hidden="true"></span>${i<0?"":lampArt(i,r.faces[i])}</button>`;
  }).join("");
  const board=`<div class="reflect-case">${bankRow(r,!solved)}${waterline}<div class="reflection-pool" role="group" aria-label="水中的倒影">${pools}</div></div>`;
  if(solved)return board+`<p class="reflect-prompt">我望向對岸，燈亮了。</p><button class="voyage-tool" data-voyage="${practice?"leaveStudy":"land"}">${practice?"收起":"靠岸"}</button>`;
  const pick=lamps[r.pick].name;
  const prompt=r.cells.every(n=>n===null)?"點岸上的吊飾，再點水紋放倒影。":r.cells[r.pick]===null?`點水紋，放下${pick}的倒影。`:r.cells.includes(null)?"翻好倒影，再選下一個吊飾。":"看看倒影的方向，再按「對照」。";
  return `<div class="reflect-game">${board}<div class="reflect-controls">
    <p class="reflect-prompt">${prompt}</p>
    <div class="reflect-tools" role="group" aria-label="調整${pick}的倒影">
      <span class="shadow-piece" role="img" aria-label="${pick}影，${faceLabel(r.faces[r.pick])}">${lampArt(r.pick,r.faces[r.pick])}<span>${pick}影</span></span>
      <button data-ref-flip="1" aria-label="上下翻轉${pick}的倒影">上下翻</button><button data-ref-flip="2" aria-label="左右翻轉${pick}的倒影">左右翻</button>
      <button data-voyage="align" ${r.cells.includes(null)?"disabled":""}>對照</button>
    </div></div></div>`;
}
function panel(id,v){
  if(id==="chart")return chartPanel(v);
  if(id==="signal")return riverWindow();
  if(id==="reflection")return reflectPanel(v.reflection,v.answered);
  return window.ManorWillow.panel(id,v.willow);
}
window.ManorBeacon={rooms,names,hints,fresh,restore,advance,objects,ticketStrip,panel,newReflection,adjust,mirrored,reflectionIssue,reflectPanel};
})();