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
const cap=[12,7,5],vesselNames=["雨槽","陶壺","量杯"];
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
  if(room==="cistern")return target("jugs","查看接雨槽",shapes.jugs)+target("boathouse","進船屋",shapes.boathouse);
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
  {rim:34,foot:108,body:"M13 34Q10 27 22 26L76 26Q85 28 82 35L77 94Q74 107 61 108H33Q19 107 17 94Z",color:"#b88b57",shade:"#755135",handle:"M16 42Q2 37 7 58l10 9M80 42q15-6 12 9l-14 13"},
  {rim:43,foot:108,body:"M34 43Q29 37 32 34H63Q67 37 60 45L64 53Q82 63 80 82Q78 105 62 108H34Q15 102 17 80Q17 64 31 54Z",color:"#c48058",shade:"#764736",handle:"M66 55q23-13 21 6-1 15-11 18"},
  {rim:61,foot:108,body:"M23 61 15 53Q14 49 22 50L69 51Q74 52 72 60L67 99Q66 107 58 108H36Q26 106 25 98Z",color:"#85a69c",shade:"#456756",handle:"M72 61q19-8 15 8-3 12-16 14"}
];
function boatMarker(y,aligned){
  return `<g class="boat-marker${aligned?" afloat":""}" transform="translate(46 ${y})">
    <path class="boat-sail" d="M-.7-20v13.4h-9.6Z" fill="#ffdf99"/><path d="M1.6-16.4 10-7H1.6Z" fill="#cb9058"/>
    <path d="M0-21v16" fill="none" stroke="#594329" stroke-width="1.6"/>
    <path class="boat-hull" d="M-14-5.8q10 2.4 27.5-.6L8 0H-8.7Z" fill="#cb8b46"/>
    ${aligned?'<path class="boat-ripple" d="M-16 1.5h5m20 0h5m-18 3h7" fill="none" stroke="#e0fff2" stroke-width="1.15"/>':""}</g>`;
}
function jug(t,i){
  const {rim,foot,body,color,shade,handle}=vesselArt[i],max=cap[i],volume=t.water[i];
  const scale=(foot-rim)/max,level=foot-volume*scale;
  const selected=t.source===i,canReceive=t.source!==null&&!selected&&volume<max,disabled=t.raised||(t.source===null?!volume:!selected&&!canReceive);
  const ticks=Array.from({length:Math.floor((max-1)/2)},(_,n)=>`<path d="M65 ${foot-2*(n+1)*scale}h3"/>`).join("");
  const boat=i<2?boatMarker(foot-boatVolume*scale,volume===boatVolume):"";
  const diagram=`<svg viewBox="0 17 96 98" aria-hidden="true"><defs><linearGradient id="clay${i}"><stop stop-color="${shade}"/><stop offset=".32" stop-color="${color}"/><stop offset=".79" stop-color="${color}"/><stop offset="1" stop-color="${shade}"/></linearGradient><linearGradient id="water${i}" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#9adcd3"/><stop offset=".16" stop-color="#53a5a1"/><stop offset="1" stop-color="#26766f"/></linearGradient><clipPath id="pot${i}"><path d="${body}"/></clipPath></defs>
    <ellipse cx="47" cy="110" rx="33" ry="4" fill="#112620" opacity=".58"/>
    <path d="${handle}" fill="none" stroke="${color}" stroke-width="5"/><path class="vessel-shell" d="${body}" fill="url(#clay${i})" stroke="#e1bf89" stroke-width="1.6"/>
    <g clip-path="url(#pot${i})"><path d="M21 ${rim}h51v${foot-rim}H21Z" fill="#193c39" opacity=".88"/><rect class="vessel-water" x="21" y="${level}" width="51" height="${volume*scale}" fill="url(#water${i})"/>
    ${volume?`<path d="M21 ${level}q7-1.7 13 0h26q7 1.3 13 0" fill="none" stroke="#d4eee1" stroke-width="1.65"/>`:""}<g class="vessel-ticks" fill="none" stroke="#c4dbcc" stroke-width=".85" opacity=".23">${ticks}</g>
    <path d="M25 ${rim+4}v${Math.max(10,foot-rim-13)}" stroke="#c8e3bf" opacity=".3" stroke-linecap="round" stroke-width="2"/></g>
    ${boat}<path d="M30 108q17 3 33 0" stroke="${color}" stroke-linecap="round" stroke-width="3"/></svg>`;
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
