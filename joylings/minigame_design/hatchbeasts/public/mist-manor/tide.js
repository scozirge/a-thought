(function tideChapter(){
"use strict";
const rooms={
  cistern:{name:"聽雨水房",asset:"tide-cistern",back:"courtyard",backName:"回庭院",alt:"雨水沿綠銅管落到兩只陶壺旁，右邊木門刻著船錨。"},
  boathouse:{name:"潮汐船屋",asset:"tide-boathouse",back:"cistern",backName:"回水房",alt:"分水木牌立在印台旁。拱門外拴著最後一班小船。"},
  river:{name:"封霧水道",asset:"lock-river",alt:"我坐在船頭，河上的霧遮住了對岸。船頭的渡票壓著一張舊航圖，水面遠處亮起了岸燈。"},
  ...window.ManorBeacon.rooms
};
const names={...window.ManorBeacon.names,jugs:"雨水秤",staff:"分水木牌",press:"套色印台",mooring:"木船的票夾",proof:"蠟封筒裡的印樣",pass:"渡船票"};
const hints={...window.ManorBeacon.hints,courtyard:"我看見石板上的雨水往門縫流。",cistern:"我摸到兩只容器上都有小船。",boathouse:"我看見棧橋邊還拴著一艘船。",jugs:"我摸到兩隻船底，都有一道舊水痕。",staff:"我數了數，木板兩邊各刻了六滴雨。",press:"我把印樣舉近，能看出船沿壓住了浪。",mooring:"我摸到票夾上還有乾掉的油墨。",proof:"我把舊票對光，終於看清兩層墨的邊緣。",pass:"我摸到票角有三枚凹下去的戳印。"};
const cap=[12,7,5],vesselNames=["雨桶","陶壺","量杯"];
const validWater=w=>Array.isArray(w)&&w.length===3&&w.every((n,i)=>Number.isInteger(n)&&n>=0&&n<=cap[i])&&w[0]+w[1]+w[2]===12;
const boatVolume=6;
const balanced=w=>w[0]===boatVolume&&w[1]===boatVolume;
const shapes={
  rainEntry:"M28.6 72V38Q28.7 27.2 36 27Q44.2 27.8 44.4 37.5V70Z",
  jugs:"M27.5 54 31 52Q29.5 46 32 40L31.8 36 39.7 35.3 40 38Q46 40 43.8 48L42.4 53.3 45.2 54Q44 48 46.2 46L46 43 51.5 42.6 52 45Q55 47 54.3 53L56.6 54 55.8 61 28.3 61Z",
  boathouse:"M59 81V25Q62 18 70.7 18.4Q78 18.5 81.6 25V80.8Z",
  staff:"M27.7 63.6V17.5L31.6 15.2 35.8 17.2V63.6Z",
  press:"M38 85V71L41 69.4 41.9 62.4 46.5 60.7 49.4 55.4 54.3 54.9 57.7 58.6 58 68.3 63 72.2V85Z",
  mooring:"M64 55.5V27Q66 16.4 73.7 16.3Q81.3 16.5 82 28V55Z"
};
const inks=[
  {id:"sun",name:"落日",color:"#c86848",art:'<circle cx="72" cy="33" r="22" fill="#cf7851"/><path d="M55 29q2-10 11-13" fill="none" stroke="#ecac74" stroke-width="2"/>'},
  {id:"ridge",name:"山脊",color:"#74677d",art:'<path d="m7 48 21-11 15 6 20-19 20 16 12-8 21 14 20-8v43H7Z" fill="#786a82"/><path d="m45 44 18-17 10 7-10-3-10 12Z" fill="#b6a2a6"/>'},
  {id:"surf",name:"潮水",color:"#4d918e",art:'<path d="M7 53q14-6 31 0t32 0 31 0 35-1v30H7Z" fill="#598e89"/><path d="M14 65q11-4 23 0m55 3q13-4 28-1m-56 8 15-1" fill="none" stroke="#99b9a4" stroke-width="2"/>'},
  {id:"ferry",name:"小船",color:"#53453c",art:'<path d="m42 58 12 3h34l15-5-12 15H54Z" fill="#443f38"/><path d="m49 62 8 2h31l8-3" fill="none" stroke="#ddaa6a" stroke-width="2"/><path d="M68 58V32l15 20H70v6z" fill="#c9a15e"/><path d="M67 61V31" stroke="#534c38" stroke-width="2"/>'}
];
const printOrder=inks.map(i=>i.id),truePrint=layers=>layers.length===printOrder.length&&layers.every((id,i)=>id===printOrder[i]);
function fresh(){return {water:[12,0,0],history:[],source:null,charted:window.ManorBeacon.fresh(),raised:false,paper:false,layers:[],ticket:false,departed:false};}
function restore(saved){
  const t=fresh();if(!saved||typeof saved!=="object")return t;
  if(validWater(saved.water)){
    t.water=saved.water;
    if(Array.isArray(saved.history))t.history=saved.history.slice(-48).filter(validWater);
    if(Number.isInteger(saved.source)&&t.water[saved.source]>0)t.source=saved.source;
  }else if(Array.isArray(saved.water)&&saved.water.length===2&&saved.water.every((n,i)=>Number.isInteger(n)&&n>=0&&n<=[5,3][i])){
    const [pot,cup]=saved.water;t.water=[12-pot-cup,pot,cup];
  }
  t.raised=saved.raised===true||balanced(t.water);
  if(t.raised){t.water=[6,6,0];t.source=null;t.history=[];}
  t.paper=t.raised&&saved.paper===true;
  if(Array.isArray(saved.layers)&&saved.layers.length<=inks.length&&new Set(saved.layers).size===saved.layers.length&&saved.layers.every(id=>printOrder.includes(id)))t.layers=saved.layers;
  t.ticket=t.paper&&truePrint(t.layers)&&saved.ticket===true;
  t.departed=t.ticket&&saved.departed===true;
  if(t.departed)t.charted=window.ManorBeacon.restore(saved.charted);
  return t;
}
function pour(t,dest){
  if(t.raised||![0,1,2].includes(dest))return;
  const from=t.source;
  if(from===dest){t.source=null;return;}
  if(from===null){if(t.water[dest]>0)t.source=dest;return;}
  const amount=Math.min(t.water[from],cap[dest]-t.water[dest]);
  if(amount<=0)return;
  t.history.push(t.water.slice());if(t.history.length>48)t.history.shift();
  t.water[from]-=amount;t.water[dest]+=amount;t.source=null;
  if(balanced(t.water)){t.raised=true;t.history=[];}
}
function objects(room,target,w){
  if(room==="courtyard")return target("rainEntry","走向水房",shapes.rainEntry);
  if(room==="river"||Object.hasOwn(window.ManorBeacon.rooms,room))return window.ManorBeacon.objects(room,target,w);
  if(room==="cistern")return target("jugs","查看接雨桶",shapes.jugs)+target("boathouse","進船屋",shapes.boathouse);
  if(room==="boathouse")return target("staff","看看分水木牌",shapes.staff)+target("press","查看印台",shapes.press)+target("mooring","前往小船",shapes.mooring);
  return "";
}
const boatSign='<path d="m6 22 5 5h13l6-8-9 3zM16 21V6l8 12h-8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';
const aids={
  tap:'<path d="M3 8h13v5h6v6h6v-7q0-4-5-4h-3V5h-4M12 4h12m-6-2v6M26 22q-5 6-1 7 5 0 1-7" />',
  drain:'<ellipse cx="16" cy="23" rx="13" ry="6"/><path d="m8 23 4 2m3-3 4 2m2-4 4 2M16 2v15m-5-4 5 5 5-5"/>',
  paper:'<path d="M7 22V7q0-4 5-4h14q-5 1-5 6v15q0 4-5 4H7q-5-1-3-6zm0 0h9q-2 4 1 5M24 4q6 0 4 7h-7"/>',
  ticket:'<path d="M3 7h26v6q-5 3 0 6v6H3v-6q5-3 0-6zm18 3v3m0 3v3m0 3v1"/><path d="m7 18 3 3h6l3-4-7 1zm5-1v-6l4 5"/>',
  redo:'<path d="M8 9q16-7 19 7 1 11-16 10M8 3v8h8"/>'
};
const glyph=id=>`<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${aids[id]}</svg>`;
function picture(layers,label){
  const images=layers.map(id=>inks.find(ink=>ink.id===id).art).join("");
  return `<svg class="tide-print" viewBox="0 0 144 90" role="img" aria-label="${label}"><rect x="1" y="1" width="142" height="88" rx="4" fill="#ddcda7" stroke="#967e59" stroke-width="2"/><path d="M5 5h134v80H5Z" fill="none" stroke="#b49d75"/>${images}</svg>`;
}
function sample(){return picture(printOrder,"舊印樣。夕陽隱在山脊後，潮水遮住山腳，小船浮在最前方。");}
const vesselArt=[
  {
    rim:31,foot:115,base:"#846544",highlight:"#c5a379",edge:"#594631",
    body:"M10 28Q48 21 87 28L81 108Q79 119 68 121H30Q19 120 16 108Z",
    handle:"M15 48C-1 2 78-8 84 46",
    details:'<circle cx="15" cy="48" r="2.6" fill="#d9c29a"/><circle cx="84" cy="46" r="2.6" fill="#d9c29a"/><path d="M13 37Q48 41 85 36M17 99Q50 105 81 98" fill="none" stroke="#423b30" stroke-width="5"/><path d="M13 36Q49 40 85 35M17 98Q50 104 81 97" fill="none" stroke="#b1a187" stroke-width="2"/><ellipse cx="48.5" cy="28" rx="38" ry="5" fill="#4e483b" stroke="#d0b692" stroke-width="2"/>'
  },
  {
    rim:46,foot:115,base:"#a46348",highlight:"#dc9771",edge:"#673e30",
    body:"M35 38Q48 35 64 38L63 47C63 57 86 61 85 85Q85 110 65 120Q50 124 32 119C14 113 10 92 16 77C20 65 34 58 35 48Z",
    handle:"M66 56C96 32 104 67 78 82",
    details:'<ellipse cx="49.5" cy="38" rx="16.5" ry="4.5" fill="#523b31" stroke="#e8ad83" stroke-width="2"/><path d="M23 71q4-7 10-10M25 108q3 4 7 6" fill="none" stroke="#efb18b" opacity=".66" stroke-width="2"/><path d="M30 119q19 5 39-1" fill="none" stroke="#81533e" stroke-width="4"/>'
  },
  {
    rim:58,foot:115,base:"#668e8b",highlight:"#aac1b3",edge:"#496765",
    body:"M13 49L79 51Q82 52 80 59L75 113Q74 120 68 121H34Q27 120 26 114L21 62Z",
    handle:"M80 64C106 51 104 85 79 88",
    details:'<path d="m13 49 11 3 54 .5M30 118q23 3 44-.5" fill="none" stroke="#d5e4d7" stroke-width="1.7"/><path d="m26 63 4 44" fill="none" stroke="#e3eee2" opacity=".57" stroke-width="1.8"/>'
  }
];
function boatMarker(y,aligned){
  return `<g class="boat-marker${aligned?" afloat":""}" transform="translate(38 ${y}) scale(.64)">
    <path class="boat-sail" d="M0-18v12h-9Z" fill="#ffe3a2"/><path d="m2-15 8 9H2Z" fill="#d39863"/>
    <path d="M0-19v14" fill="none" stroke="#594329" stroke-width="1.6"/>
    <path class="boat-hull" d="M-13-6q12 3 26-.3L8 0H-8Z" fill="#df9b4d"/>
    ${aligned?'<path d="M-12 3h7m9 0h7" fill="none" stroke="#e0fff2" stroke-width="2"/>':""}</g>`;
}
function jug(t,i){
  const {rim,foot,body,base,highlight,edge,handle,details}=vesselArt[i],max=cap[i],volume=t.water[i];
  const step=(foot-rim)/max,level=foot-volume*step,targetY=foot-boatVolume*step;
  const selected=t.source===i,canReceive=t.source!==null&&!selected&&volume<max,disabled=t.raised||(t.source===null?!volume:!selected&&!canReceive);
  const ticks=Array.from({length:max+1},(_,n)=>{
    const long=n===0||n===max||n%2===0;
    return `<path d="M65 ${foot-n*step}h-${long?9:5}"/>`;
  }).join("");
  const cup=i===2,windowPath=cup?body:`M50 ${rim-3}h14q4 0 4 4v${foot-rim-2}q0 4-4 4H50q-4 0-4-4V${rim+1}q0-4 4-4Z`;
  const diagram=`<svg viewBox="0 0 104 128" aria-hidden="true"><defs>
    <linearGradient id="shell${i}"><stop stop-color="${edge}"/><stop offset=".28" stop-color="${highlight}"/><stop offset=".64" stop-color="${base}"/><stop offset="1" stop-color="${edge}"/></linearGradient>
    <linearGradient id="water${i}" x2="0%" y2="100%"><stop stop-color="#64c9c5"/><stop offset="1" stop-color="#286d77"/></linearGradient>
    <clipPath id="gauge${i}"><path d="${windowPath}"/></clipPath></defs>
    <ellipse cx="50" cy="123" rx="33" ry="3" fill="#0c1919" opacity=".68"/>
    <path d="${handle}" fill="none" stroke="${edge}" stroke-width="${i===0?4:7}"/><path d="${handle}" fill="none" stroke="${highlight}" stroke-width="${i===0?1.4:3}"/>
    <path class="vessel-shell" d="${body}" fill="url(#shell${i})" stroke="${highlight}" stroke-width="1.5"/>
    <path d="${windowPath}" fill="#263d41" stroke="${cup?highlight:"#e0bc7f"}" stroke-width="${cup?1.7:2.3}"/>
    <g clip-path="url(#gauge${i})">
      ${volume?`<rect x="10" y="${level}" width="74" height="${foot-level+6}" fill="url(#water${i})"/><path d="M12 ${level}h72" stroke="#c3ffed" stroke-width="1.8"/>`:""}
      <g class="vessel-ticks" fill="none" stroke="#f5f1d9" stroke-width="1.6">${ticks}</g>
    </g>${details}
    ${cup?"":`<path d="M42 ${targetY}h12" stroke="#493623" stroke-width="3"/><path d="M42 ${targetY}h12" stroke="#ffd791" stroke-width="1.25"/>${boatMarker(targetY,volume===boatVolume)}`}
    </svg>`;
  return `<button class="measure-jar${canReceive?" receiver":""}" data-water="${i}" aria-pressed="${selected}" aria-label="${vesselNames[i]}，水量 ${volume}，容量 ${max}，${i<2?"小船在 "+boatVolume+" 格":"用來倒水的量杯"}${canReceive?"，可倒入":""}" ${disabled?"disabled":""}>
    <span class="vessel-name">${vesselNames[i]}</span>${diagram}<span class="measure-number" aria-hidden="true"><b>${volume}</b><span> / ${max}</span></span></button>`;
}
function waterPanel(t,practice=false){
  const instruction=t.raised?"水面碰到船底了。":t.source===null?"":`我準備把${vesselNames[t.source]}裡的水倒出來。`;
  const action=t.raised?(practice?'<button data-tide="practiceDone">收起</button>':t.paper?'<button data-tide="practice">再倒一次</button>':'<button data-tide="paper">拿票紙</button>'):`<button class="pour-undo" data-tide="unpour" aria-label="退一步" title="退一步" ${t.history.length?"":"disabled"}>${glyph("redo")}</button>`;
  return `<div class="rain-bench"><div class="measure-row">${cap.map((_,i)=>jug(t,i)).join("")}</div><div class="rain-tools"><p class="pour-line" aria-live="polite">${instruction}</p>${action}</div></div>`;
}
function staffPanel(){
  const group='<g fill="#82c8c5" stroke="#c4e6d3" stroke-width="1.1">'+Array.from({length:6},(_,i)=>`<path d="M0 -5q-7 8 0 9 7-1 0-9Z" transform="translate(${(i%3)*11} ${Math.floor(i/3)*13})"/>`).join("")+'</g>';
  return `<div class="staff-panel"><svg viewBox="0 0 172 62" role="img" aria-label="分水木牌上刻著兩份水，每份有六滴。"><rect x="2" y="3" width="168" height="56" rx="6" fill="#65513a" stroke="#bb9e71" stroke-width="2"/><g transform="translate(28 24)">${group}</g><path d="M76 27h18m-18 6h18" stroke="#e2c996" stroke-width="2"/><g transform="translate(122 24)">${group}</g></svg></div>`;
}
function stampIcon(id){
  const paths={sun:'<circle cx="16" cy="16" r="7"/><path d="M16 2v4m0 20v4M2 16h4m20 0h4M6 6l3 3m14 14 3 3M6 26l3-3M23 9l3-3"/>',ridge:'<path d="m2 25 11-18 6 9 4-5 8 14zM10 13l3 2 3-3"/>',surf:'<path d="M2 12q5-5 10 0t10 0 9-1M2 20q5-5 10 0t10 0 9-1"/>',ferry:boatSign};
  return `<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8">${paths[id]}</svg>`;
}
function printPanel(t){
  if(t.ticket)return `<div class="ticket-proof">${sample()}<span>${glyph("ticket")}</span></div>`;
  const blocks=["surf","sun","ferry","ridge"].map(id=>{
    const ink=inks.find(x=>x.id===id);
    return `<button class="wood-block" data-ink="${id}" style="--ink-tone:${ink.color}" aria-label="印上${ink.name}" ${t.layers.includes(id)?"disabled":""}>${stampIcon(id)}</button>`;
  }).join("");
  const label=t.layers.map(id=>inks.find(ink=>ink.id===id).name).join("、");
  return `<div class="press-bed">${picture(t.layers,t.layers.length?"已由底至面印上"+label:"空白試印紙")}<div class="ink-tray">${blocks}</div><div class="print-tools"><button data-tide="undo" aria-label="退回上一層" ${t.layers.length?"":"disabled"}>${glyph("redo")}</button><button data-tide="cut" ${t.layers.length===4?"":"disabled"}>裁票</button></div></div>`;
}
function panel(id,t){
  if(id==="jugs")return waterPanel(t);
  if(id==="staff")return staffPanel();
  if(id==="press")return printPanel(t);
  if(id==="proof")return `<div class="float-proof">${sample()}</div>`;
  if(id==="pass")return `<div class="ticket-proof">${sample()}<span>${glyph("ticket")}</span></div>${window.ManorBeacon.ticketStrip()}`;
  if(Object.hasOwn(window.ManorBeacon.names,id))return window.ManorBeacon.panel(id,t.charted);
  if(id==="mooring")return `<div class="ferry-clip">${glyph("ticket")}<i></i></div>${t.ticket?'<button class="paper-pick" data-tide="sail">把船票夾上去</button>':'<p class="caption">我掀起船頭的小夾子，裡面是空的。</p>'}`;
  return "";
}
function pocket(t,expanded){
  if(!t.paper)return "";
  const label=t.ticket?"渡船票":"票紙與印樣";
  return `<button class="slot tide-item" data-tide-item="${t.ticket?"pass":"proof"}" aria-label="查看${label}">${glyph(t.ticket?"ticket":"paper")}${expanded?`<span class="item-name">${label}</span>`:""}</button>`;
}
window.ManorTide={rooms,names,hints,fresh,restore,pour,waterPanel,truePrint,panel,pocket,objects,inks:printOrder};
})();
