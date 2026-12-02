(function wing(){
"use strict";
const charms=[
  {id:"feather",name:"羽毛",mass:3,color:"#d8e1b6"},
  {id:"shell",name:"貝殼",mass:7,color:"#efbead"},
  {id:"acorn",name:"橡實",mass:2,color:"#e0b177"},
  {id:"bell",name:"鈴鐺",mass:5,color:"#f4d18c"}
];
const tide=window.ManorTide;
const rooms={
  ...tide.rooms,...window.ManorFinale.rooms,
  gallery:{name:"月光迴廊",alt:"走廊左邊是葉雕門，右邊是鐘面門。正前方的玻璃門外，有一條鳥爪印。"},
  herbarium:{name:"標本室",alt:"桌上有一座黃銅天平，鳥形雕花下藏著一個沒有燈的櫃洞。",shadow:{x:58.8,y:71.2,rx:14,ry:10,object:"leafSlide"}},
  clockroom:{name:"鐘錶室",alt:"鳥形木鐘垂著鐘擺，旁邊的修理桌有個暗格。",shadow:{x:63.8,y:67.4,rx:10,ry:9,object:"clockBolt"}},
  courtyard:{name:"月下庭院",alt:"玻璃溫室裡，枝頭的木鳥望著一盞金色的燈。"}
};
const names={balance:"標本天平",leafSlide:"葉紋銅片",clockBolt:"鐘匠的拓印",birdClock:"不報時的鐘",perch:"玻璃門上的枝條"};
const hooks=["Ⅰ","Ⅱ","Ⅲ","Ⅳ"], flight=[0,2,1], heights=["高","中","低"];
const relationships=[[[0,1],2],[[0,2],3]];
function fresh(){return {room:"gallery",final:window.ManorFinale.fresh(),tide:tide.fresh(),pans:[-1,-1,-1,-1],pan:0,slots:[null,null,null,null],records:[],bolt:false,leaf:false,bird:false,notes:[],finished:false};}
function fits(slots){return slots.every(i=>i!==null)&&relationships.every(([pair,single])=>charms[slots[pair[0]]].mass+charms[slots[pair[1]]].mass===charms[slots[single]].mass);}
function imprint(positions){
  const sides=[0,1].map(p=>positions.flatMap((side,i)=>side===p?[i]:[])).sort((a,b)=>b.length-a.length);
  if(sides[0].length!==2||sides[1].length!==1)return "";
  const [a,b]=sides[0],[c]=sides[1];
  return charms[a].mass+charms[b].mass===charms[c].mass?`${a}${b}${c}`:"";
}
function landedRoom(craft,room,final){
  if(craft.works.out)return window.ManorFinale.roomAfterLoad(final,room);
  return ["dispatch","winch","paperShop","shore"].includes(room)?room:"shore";
}
function restore(saved){
  const w=fresh();if(!saved||typeof saved!=="object")return w;
  if(Object.hasOwn(rooms,saved.room))w.room=saved.room;
  if(Array.isArray(saved.pans)&&saved.pans.length===4&&saved.pans.every(i=>[-1,0,1].includes(i))&&[0,1].every(n=>saved.pans.filter(v=>v===n).length<=2))w.pans=saved.pans;
  if(saved.pan===1)w.pan=1;
  if(Array.isArray(saved.slots)&&saved.slots.length===4&&saved.slots.every(i=>i===null||Number.isInteger(i)&&i>=0&&i<4)){
    const used=saved.slots.filter(i=>i!==null);if(new Set(used).size===used.length)w.slots=saved.slots;
  }
  if(Array.isArray(saved.records))w.records=[...new Set(saved.records.filter(s=>typeof s==="string"&&/^[0-3]{3}$/.test(s)&&new Set(s).size===3&&charms[+s[0]].mass+charms[+s[1]].mass===charms[+s[2]].mass))];
  w.leaf=saved.leaf===true;w.bolt=saved.bolt===true;w.bird=w.bolt&&fits(w.slots)&&saved.bird===true;
  if(w.bird&&w.leaf&&Array.isArray(saved.notes)&&saved.notes.length<=3&&saved.notes.every(v=>[0,1,2].includes(v)))w.notes=saved.notes;
  w.finished=w.bird&&w.leaf&&saved.finished===true;
  const beyondGate=w.room==="courtyard"||Object.hasOwn(tide.rooms,w.room)||window.ManorFinale.inChapter(w.room);
  if(w.finished){
    w.tide=tide.restore(saved.tide);
    if(w.tide.charted.landed){
      if(w.tide.charted.willow.works.out)w.final=window.ManorFinale.restore(saved.final);
      w.room=landedRoom(w.tide.charted.willow,saved.room,w.final);
    }
    else if(w.tide.departed)w.room=w.tide.charted.arrived&&saved.room!=="river"?"bellTower":"river";
    else if(!beyondGate||window.ManorFinale.inChapter(w.room)||["river","bellTower","shore","paperShop","kiteHill","dispatch","winch","outfall"].includes(w.room))w.room="courtyard";
  }else if(beyondGate)w.room="gallery";
  return w;
}
const glyph=(id,cls="")=>`<svg class="${cls}" viewBox="0 0 32 32" aria-hidden="true"><use href="#${id}"/></svg>`;
const stamp=(id,x,y,size)=>`<use href="#${id}" x="${x-size/2}" y="${y-size/2}" width="${size}" height="${size}"/>`;
function charm(i){return `<span class="charm" style="--tone:${charms[i].color}">${glyph("w-"+charms[i].id)}</span>`;}
const silhouettes={
  herbarium:"M20.9 78V35Q20.9 23 28 23Q35.8 23.6 36.2 33V74.7Z",
  clockroom:"M63.7 73.9V33Q63.8 22.5 71.7 22.8Q79.8 23.2 79.9 34V79.7Z",
  gate:"M41.8 73.2V33.4C41.8 17.8 57.6 15.3 58.3 33.3V73.2Z",
  balance:"M27.4 50.7 30.8 38.2 31.2 36.3 38.5 35.5 39.3 29 40.2 35.4 47.7 36.5 48 38.2 51.1 50.9Q48.3 53.6 43.4 51.3L47 38.1 40.2 37.8 40.6 54.4 43.2 57.3 36 57.4 38.3 54.3 38.7 37.7 32 37.9 35.2 50.8Q32.2 53.5 27.4 50.7Z",
  birdClock:"M25.4 35Q27 28 29.1 26.2L27.5 22.7 38.5 9.8 40.8 10.8 50.8 22.5 48.5 24.2Q55 33 50.3 41.6L44.6 46.7 42 49.1 42 62.7 44.7 64.5 41.3 73.7 37.1 73.2 34.6 64.7 36.9 62.7 36.9 49.2 30.5 45.6 26.3 42.1Z",
  ending:"M63.5 46.4Q65.2 44.2 66.3 42.5Q68 38.4 69.7 37.3Q72.1 36.9 72.6 40.3L74 41.5 72.3 42.4Q71 48.8 68 49.7L65 48.8 62.3 49.8Z"
};
function shadowArt(room,enabled,target){
  if(!enabled)return "";
  const s=rooms[room].shadow,id=s.object;
  const inner=room==="herbarium"?"leaf":"w-feather";
  const plate='<g class="cabinet-tag" pointer-events="none"><path d="m-3-2.2 5.4-.7 1.2.9-.4 4.6-5.9.4z" fill="#9c7a50" stroke="#ebd59d" stroke-width=".22"/><path d="M-2.4-1.7 2-2.2l.1 3.1-4.4.5Z" fill="#435343"/><use href="#'+inner+'" x="-1.55" y="-1.65" width="2.9" height="3.2" stroke="#f1de9f" fill="none" stroke-width="2"/><path d="m2.4-.6.9-.2v1.9l-.9.2z" fill="#edc583"/></g>';
  const shape="M-3-2.2 2.4-2.9l1.2.9-.4 4.6-5.9.4Z";
  const hit='<ellipse cx="0" cy="0" rx="4.9" ry="4.6" fill="transparent"/>';
  return target(id,id==="leafSlide"?names.leafSlide:"暗格裡的銅栓",shape,hit+plate,`translate(${s.x} ${s.y})`);
}
function objects(w,enabled,target){
  if(w.room==="gallery"){
    const bird=w.bird?`<g style="color:#e4b873;pointer-events:none">${stamp("w-bird",52,52,6)}</g>`:"";
    return target("herbarium","進入標本室",silhouettes.herbarium)+target("clockroom","進入鐘錶室",silhouettes.clockroom)+target("perch","察看玻璃門",silhouettes.gate,bird);
  }
  if(w.room==="courtyard")return target("ending","枝頭的小木鳥",silhouettes.ending)+tide.objects("courtyard",target);
  if(Object.hasOwn(tide.rooms,w.room))return tide.objects(w.room,target,w.tide.charted.willow);
  const id=w.room==="herbarium"?"balance":"birdClock";
  return target(id,names[id],silhouettes[id])+shadowArt(w.room,enabled,target);
}
function balance(w){
  const sides=[0,1].map(p=>w.pans.flatMap((v,i)=>v===p?[i]:[]));
  const mass=side=>side.reduce((sum,i)=>sum+charms[i].mass,0);
  const tilt=Math.sign(mass(sides[0])-mass(sides[1]))*12,ys=[42+tilt,42-tilt];
  const trays=sides.map((side,i)=>{
    const x=i?227:73,y=ys[i];
    const tokens=side.map((id,j)=>`<g fill="none" stroke="${charms[id].color}" stroke-width="2">${stamp("w-"+charms[id].id,x+(j-(side.length-1)/2)*22,y+37,23)}</g>`).join("");
    return `<g><path d="M${x} ${y}l-36 51h72Z" fill="none" stroke="#c5ad7d" stroke-width="1.7"/><path d="M${x-38} ${y+51}q38 23 76 0Z" fill="#a48657" stroke="#ebd29a"/>${tokens}</g>`;
  }).join("");
  const controls=["左盤","右盤"].map((label,i)=>`<button class="pan-select" data-pan="${i}" style="left:${i?75.7:24.3}%;top:${(ys[i]+39)/1.46}%" aria-label="選${label}" aria-pressed="${w.pan===i}"></button>`).join("");
  const weights=charms.map((c,i)=>`<button class="wing-token ${w.pans[i]===-1?"":"in-pan"}" data-weigh="${i}" aria-label="${c.name}，${["架上","左盤","右盤"][w.pans[i]+1]}">${charm(i)}</button>`).join("");
  const records=w.records.map(record=>`<div class="scale-print" aria-label="${charms[+record[0]].name}和${charms[+record[1]].name}合起來與${charms[+record[2]].name}一樣重">${charm(+record[0])}<i>＋</i>${charm(+record[1])}<i>＝</i>${charm(+record[2])}</div>`).join("");
  return `<div class="wing-instrument"><div class="balance-machine"><svg viewBox="0 0 300 146" role="img" aria-label="${tilt===0?"天平平衡":tilt>0?"左盤較重，向下沉":"右盤較重，向下沉"}"><path d="M150 30l-9 88-13 8h44l-13-8z" fill="#a88550" stroke="#d5bd86"/><path d="M73 ${ys[0]} 227 ${ys[1]}" stroke="#e4c282" stroke-width="5"/><circle cx="150" cy="42" r="6" fill="#756545" stroke="#e6cc91"/>${trays}</svg>${controls}</div><div class="wing-tray">${weights}</div>${records}</div>`;
}
function recipe(){
  const ticks=ids=>ids.map(i=>`<b>${hooks[i]}</b>`).join('<i>＋</i>');
  return `<div class="rubbing recipe">${relationships.map(([pair,single])=>`<div class="recipe-row" role="img" aria-label="第${pair[0]+1}與第${pair[1]+1}鉤合起來同第${single+1}鉤等重"><span>${ticks(pair)}</span><svg viewBox="0 0 50 30" aria-hidden="true"><path d="M5 8h40m-20 0-5 16h10zM6 9l-4 10h8zM44 9l-4 10h8z" fill="none" stroke="currentColor" stroke-width="2"/></svg><span>${ticks([single])}</span></div>`).join("")}</div>`;
}
function birdClock(w){
  const hookRow=w.slots.map((id,i)=>`<button data-hook="${i}" class="clock-hook" aria-label="第${i+1}鉤，${id===null?"空":charms[id].name}" ${id===null||w.bird?"disabled":""}><b>${hooks[i]}</b><span>${id===null?"∪":charm(id)}</span></button>`).join("");
  const tray=[1,2,3,0].map(i=>`<button data-hang="${i}" class="wing-token" aria-label="掛上${charms[i].name}" ${w.slots.includes(i)?"disabled":""}>${charm(i)}</button>`).join("");
  return `<div class="clock-case"><div class="bird-window ${w.bird?"vacant":""}">${w.bird?"":glyph("w-bird")}</div><div class="clock-hooks">${hookRow}</div>${w.bird?"":`<div class="wing-tray">${tray}</div><button class="wind" data-wing-action="wind" aria-label="轉動發條">${glyph("turn")}轉發條</button>`}</div>${w.bird?'<p class="caption">我往鐘門裡看，只剩一根棲木。</p>':""}`;
}
function song(){
  const drawings=flight.map((level,i)=>{
    const by=[22,44,66][level],bx=[55,37,55][level];
    return `<svg viewBox="0 0 86 98" role="img" aria-label="第${i+1}幅，鳥在${heights[level]}枝"><path d="M43 88q-6-29 2-68m-2 13q12-1 23-12m-23 32q-11 1-22-9m20 32q13-1 24-13" stroke="#76664a" fill="none" stroke-width="3"/><g style="color:#614a38">${stamp("w-bird",bx,by-2,23)}</g></svg>`;
  }).join("");
  return `<div class="rubbing flight-strip">${drawings}</div>`;
}
function gate(w){
  const available=w.bird&&w.leaf;
  const branches=heights.map((h,i)=>`<button data-branch="${i}" aria-label="敲${h}枝" ${available?"":"disabled"}><svg viewBox="0 0 100 32" aria-hidden="true"><path d="M4 29q39-1 82-21M32 23q1-13 16-18-1 12-16 18m20-7q12 3 21-1" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></button>`).join("");
  const pips=Array.from({length:3},(_,i)=>`<i class="${i<w.notes.length?"struck":""}"></i>`).join("");
  return `<div class="gate-perch ${w.bird?"landed":""}"><div class="perch-bird">${w.bird?glyph("w-bird"):""}</div><div class="branches">${branches}</div>${!w.leaf?`<div class="leaf-catch" aria-label="葉紋銅栓">${glyph("leaf")}</div>`:""}<div class="chime-marks">${pips}</div></div><p class="caption">${!w.bird?"我在枝頭看見一對小爪印。":!w.leaf?"我推了推，銅栓還卡著。":"我碰了一下枝條，木鳥也轉過頭。"}</p>`;
}
function panel(id,w){
  if(id==="balance")return balance(w);
  if(id==="clockBolt")return recipe();
  if(id==="leafSlide")return song();
  if(id==="birdClock")return birdClock(w);
  if(id==="perch")return gate(w);
  return "";
}
window.ManorWing={landedRoom,rooms,names,objects,panel,fresh,restore,fits,imprint,flight};
})();
