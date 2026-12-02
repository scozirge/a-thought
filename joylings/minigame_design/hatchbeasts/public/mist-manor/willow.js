(function willowChapter(){
"use strict";
const station=window.ManorStation;
const rooms={
  ...station.rooms,
  paperShop:{name:"封存紙鳶坊",asset:"lock-paper",back:"shore",backName:"回站坪",alt:"冷霧貼在窗上，褪色的紙鳶被棄在三軸線架旁。"}
};
const names={...station.names,knots:"木樁上的線結",reels:"交錯的線軸",sailcloth:"破了的紙鳶"};
const hints={...station.hints,paperShop:"我沿著牆上的線，看見末端繫著東西。",reels:"我捏住線尾，能摸回同一顆木軸。",knots:"我摸到最粗的繩結纏在木樁上。",sailcloth:"我把碎紙轉過來，缺角就朝另一邊了。"};
const charms=[
  {name:"柳葉",art:'<path d="M5 25Q0 6 27 4q0 21-19 20m-4 4L23 9m-11 9v-5m4 1 5-1"/>'},
  {name:"魚",art:'<path d="m3 9 6 3q8-8 17 1l2 3-2 3Q16 25 9 18l-6 4 2-7Z"/><circle cx="22" cy="15" r="1"/>'},
  {name:"貝殼",art:'<path d="m11 25-8-10q-2-7 4-7 2-6 7-4 5-4 9 2 8 0 6 8l-9 12Zm0 2h10M7 10l7 12m2-16v15m7-11-5 12"/>'}
];
const charmsAtEnds=[1,2,0],shoreOrder=[2,0,1],unlocks=seq=>seq.length===3&&seq.every((v,i)=>charmsAtEnds[v]===shoreOrder[i]);
const paper=[
  {name:"赭紅",color:"#bd6e53",shape:[[0,0],[0,1],[0,2],[1,2]]},
  {name:"蜜金",color:"#d4ac66",shape:[[1,0],[1,1],[1,2],[0,2]]},
  {name:"青綠補片",color:"#6ca9a0",shape:[[1,0],[2,0],[0,1],[1,1]]}
];
const initialAngles=[3,1,2];
function fresh(){return {works:station.fresh(),sheetsAtBench:false,reels:[],opened:false,angles:initialAngles.slice(),anchors:[null,null,null],pick:0,sewn:false,flown:false};}
function form(i,angle){
  let coords=paper[i].shape;
  for(let r=0;r<angle;r++)coords=coords.map(([x,y])=>[-y,x]);
  coords=coords.slice().sort(([x,y],[u,v])=>y-v||x-u);
  const [ox,oy]=coords[0];return coords.map(([x,y])=>[x-ox,y-oy]);
}
function squares(i,angle,anchor){
  if(!Number.isInteger(anchor)||anchor<0||anchor>=12)return null;
  const coords=form(i,angle).map(([x,y])=>[x+anchor%4,y+Math.floor(anchor/4)]);
  if(coords.some(([x,y])=>x<0||x>3||y<0||y>2))return null;
  return coords.map(([x,y])=>x+4*y);
}
function coverage(w){
  const grid=Array(12).fill(null);
  for(let i=0;i<3;i++){
    if(w.anchors[i]===null)continue;
    const cells=squares(i,w.angles[i],w.anchors[i]);
    if(!cells||cells.some(n=>grid[n]!==null))return null;
    cells.forEach(n=>{grid[n]=i;});
  }
  return grid;
}
function restore(saved){
  const w=fresh();if(!saved||typeof saved!=="object")return w;
  w.works=station.restore(saved.works);
  if(Array.isArray(saved.reels)&&saved.reels.length<=3&&new Set(saved.reels).size===saved.reels.length&&saved.reels.every(n=>[0,1,2].includes(n)))w.reels=saved.reels.slice();
  w.opened=unlocks(w.reels);
  if(!saved.works&&w.opened)w.works.carbon=true;
  if(Array.isArray(saved.angles)&&saved.angles.length===3&&saved.angles.every(n=>[0,1,2,3].includes(n)))w.angles=saved.angles.slice();
  if(Array.isArray(saved.anchors)&&saved.anchors.length===3){
    w.anchors=saved.anchors.map((n,i)=>available(w,i)?n:null);if(!coverage(w))w.anchors=[null,null,null];
  }
  if([0,1,2].includes(saved.pick))w.pick=saved.pick;
  w.sheetsAtBench=w.opened&&(saved.sheetsAtBench===true||w.anchors[0]!==null||w.anchors[1]!==null);
  w.sewn=coverage(w).every(n=>n!==null);w.flown=w.sewn&&saved.flown===true;
  station.resume(w,saved.works);return w;
}
function available(w,i){return i===2?w.works.carbon:w.opened;}
function place(w,index){
  if(!available(w,w.pick))return false;
  const a=w.anchors[w.pick];w.anchors[w.pick]=index;
  const grid=coverage(w);
  if(!grid){w.anchors[w.pick]=a;return false;}
  w.sewn=grid.every(n=>n!==null);
  if(!w.sewn){const next=w.anchors.findIndex((n,i)=>n===null&&available(w,i));if(next>=0)w.pick=next;}
  return true;
}
function objects(room,target,w){
  if(room==="shore"){
    const post="M44.3 74Q45 70.8 50.5 71.8Q54 72 52.4 78.5L55.3 80.7Q64 83 75.2 79.3L77.5 79.3 77.7 92.6H75.2L75.1 82.8 71.7 84 72.3 87.6 71.8 89.9 65.1 89.3 64 87 63.3 90.6 61.4 91.8 60.4 89.2 60.6 84.3 57.5 84.1 58.4 87.4 58.2 89.6 56.2 90.5 54.3 89.1 54.7 84.1 53 83.5 53.6 92.8 42.8 93.4 43.6 86.2 43.6 80.2 44.8 78.9Z";
    return target("knots","木樁上的繩子和吊飾",post)+station.objects(room,target,w);
  }
  if(room==="paperShop")return target("reels","牆上的三個線軸","M21.7 56V22Q22 17 25 17Q28 10.8 32 17.2Q35.4 18 35.3 23V55.5Z")+target("sailcloth","桌上破了的紙鳶","M45.5 63.7 65.3 53.8 77.3 69.3 54.4 83.4Z");
  return station.objects(room,target,w);
}
function cord(){
  return '<img class="shore-cord" src="inspect-cord.webp" width="1280" height="720" alt="粗麻繩纏在左手邊的木樁上。繩上從左往右吊著貝殼、柳葉和魚。">';
}
const threads=[
  "M34 28C84 24 68 116 122 112S164 62 202 69",
  "M34 69C78 56 85 17 119 25S165 132 202 112",
  "M34 112C70 113 85 64 119 68S169 21 202 28"
];
const heights=[28,69,112],rowNames=["上","中","下"];
function reelPanel(w){
  const ends=charms.map((c,i)=>`<g transform="translate(202 ${heights[i]-11}) scale(.76)" class="thread-end charm-${i}"><path d="M3 16H0" stroke="#ad9672"/>${c.art}</g>`).join("");
  const cords=[["#846745","#d6ba8a"],["#70715e","#c7c5a1"],["#80685d","#c9afa0"]];
  const tracks=threads.map((d,i)=>`<path d="${d}" transform="translate(.4 1.2)" stroke="#211d19" stroke-width="4.2"/><path d="${d}" stroke="${cords[i][0]}" stroke-width="3"/><path d="${d}" stroke="${cords[i][1]}" stroke-width="1.4" stroke-dasharray="${["1.6 .65","3 .7",".8 .6"][i]}"/>`).join("");
  const spools=heights.map((h,i)=>`<button data-reel="${i}" style="top:${h/140*100}%" data-order="${w.reels.includes(i)?w.reels.indexOf(i)+1:""}" aria-label="拉${rowNames[i]}方的線軸" ${w.opened||w.reels.includes(i)?"disabled":""}><i></i></button>`).join("");
  const undo=!w.opened&&w.reels.length?'<button class="reel-undo" data-willow="undoReel" aria-label="鬆開上一根線">↶</button>':"";
  let drawer="";
  if(w.opened){
    drawer=w.sheetsAtBench?'<div class="paper-drawer empty" role="img" aria-label="拉開的空木屜"><span class="drawer-front"></span></div>':'<button class="paper-drawer scraps" data-willow="carrySheets" aria-label="拿起兩張補紙，放到紙鳶旁"><span class="drawer-papers"><i></i><i></i></span><span class="drawer-front"></span></button>';
  }
  return `<div class="thread-board${w.opened?" drawer-out":""}"><div class="thread-rig"><svg viewBox="0 0 240 140" preserveAspectRatio="none" aria-label="三條線各繫著一件金屬吊飾" role="img"><g fill="none" stroke-linecap="round">${tracks}</g>${ends}</svg>${spools}</div>${undo}${drawer}</div>`;

}
function piece(i,a){
  const cells=form(i,a),x=Math.min(...cells.map(c=>c[0])),width=Math.max(...cells.map(c=>c[0]))-x+1,height=Math.max(...cells.map(c=>c[1]))+1;
  return `<svg role="img" aria-label="${paper[i].name}${i===2?"":"紙"}，白點在第一排最左一格" viewBox="${x*12-2} -2 ${width*12+4} ${height*12+4}" class="paper-fragment">${cells.map(([u,v])=>`<rect x="${u*12}" y="${v*12}" width="12" height="12" fill="${paper[i].color}" stroke="#5f503f" stroke-width=".65"/>`).join("")}<circle cx="6" cy="6" r="2.3" fill="#fff5d5" stroke="#4e4a3c" stroke-width=".8"/></svg>`;
}
function paperPanel(w){
  if(w.sewn)return '<img class="repaired-kite" src="inspect-kite.webp" width="960" height="640" alt="補好的竹骨紙鳶。細線繫在尾端的鐵鉤上。"><button class="voyage-tool" data-willow="toShore">帶去側閘</button>';
  if(!w.opened&&!w.works.carbon)return '<div class="torn-kite" role="img" aria-label="桌上破了幾個洞的竹骨紙鳶"></div><p class="caption">我碰了一下竹骨，指尖穿過破洞。</p>';
  const grid=coverage(w);
  const cells=grid.map((v,n)=>`<button data-patch-cell="${n}" style="${v===null?"":"--piece:"+paper[v].color}" aria-label="第${Math.floor(n/4)+1}排第${n%4+1}格，${v===null?"空白":paper[v].name}">${v===null?"<i></i>":""}</button>`).join("");
  const pieces=paper.map((p,i)=>`<button data-paper="${i}" aria-pressed="${i===w.pick}" aria-label="${available(w,i)?"拿起"+p.name+(i===2?"":"紙"):i===2?"缺一張青綠補片":"缺紙屜裡的紙"}" ${available(w,i)?"":"disabled"}>${available(w,i)?piece(i,w.angles[i]):'<i class="missing-paper">'+"·"+'</i>'}<span>${available(w,i)?p.name:"？"}</span></button>`).join("");
  return `<div class="kite-loom"><div class="patchwork">${cells}</div></div><div class="paper-tray">${pieces}<button class="voyage-tool" data-willow="turnPaper" ${available(w,w.pick)?"":"disabled"}>↻ 轉紙</button></div>`;

}
function action(w,id,b){
  const d=b.dataset;
  if(id==="reels"&&!w.opened){
    if(d.willow==="undoReel")w.reels.pop();
    else if(d.reel!==undefined){
      const i=Number(d.reel);if(w.reels.includes(i))return "";
      w.reels.push(i);
      if(w.reels.length===3){
        w.opened=unlocks(w.reels);if(w.opened)return "我拉開了木屜。裡面有兩張補紙。";
        return "我拉不動了，得鬆開一根。";
      }
    }
  }else if(id==="sailcloth"&&!w.sewn){
    if(d.paper!==undefined&&available(w,Number(d.paper))){w.pick=Number(d.paper);w.anchors[w.pick]=null;}
    else if(d.willow==="turnPaper"&&available(w,w.pick)){w.anchors[w.pick]=null;w.angles[w.pick]=(w.angles[w.pick]+1)%4;}
    else if(d.patchCell!==undefined&&!place(w,Number(d.patchCell)))return "我放下紙，邊角疊到了。";
  }
  return "";
}
function panel(id,w){if(Object.hasOwn(station.names,id))return station.panel(id,w);if(id==="knots")return cord();if(id==="reels")return reelPanel(w);return paperPanel(w);}
window.ManorWillow={rooms,names,hints,fresh,restore,objects,panel,action,form,squares,coverage};
})();