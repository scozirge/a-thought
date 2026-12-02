(function closedStation(){
"use strict";
const cubbyCorners=[[18.7,20.7],[29.6,23.3],[29.6,32.9],[18.7,34]];
const cubbyMouth="M"+cubbyCorners.map(point=>point.join(" ")).join("L")+"Z";
const cubbyClip="polygon("+cubbyCorners.map(([x,y])=>x+"% "+y+"%").join(",")+")";
const rooms={
  dispatch:{name:"渡務室",asset:"lock-office",back:"shore",backName:"回站坪",alt:"褪色的簿冊攤在破票窗前，左牆的木櫃敞著一格，黃銅轉盤嵌在座椅背後。",shadow:{x:24.7,y:29.2,rx:10,ry:13,object:"loosePatch",clip:cubbyClip}},
  winch:{name:"絞盤房",asset:"lock-engine",back:"shore",backName:"回站坪",alt:"銅板和三根桿分列兩側，一道鐵柵封住後門。"},
  outfall:{name:"閘外霧巷",asset:"lock-alley",alt:"穿過抬起的鐵柵，濕巷裡一行足印通往霧中。"}
};
const doors={officeDoor:"dispatch",engineDoor:"winch",shopDoor:"paperShop"};
const names={yardPlan:"站區圖",register:"末班簿",coupler:"止退盤",stencil:"孔片",carbonPaper:"青綠補片",governor:"絞盤",cable:"側閘的拉環"};
const hints={shore:"我從站坪看得見三扇半掩的門。",dispatch:"我摸到書頁上有三個凹下去的釘印。",winch:"我用手指一撥，銅片翹起一角。",register:"我摸到紙面有淺淺的壓痕。",governor:"我摸著三根管子，摸到它們穿進隔牆的地方。",coupler:"我摸到轉盤邊緣缺了一小塊。",cable:"我把手伸進欄間，風從指縫往裡吹。",stencil:"我翻過銅片，背面黏著舊紙屑。",yardPlan:"我從這裡能看見三扇門和一道側閘。"};
const glyphs={
  ring:'<circle cx="16" cy="16" r="8"/>',triangle:'<path d="m16 6 11 19H5Z"/>',square:'<rect x="7" y="7" width="18" height="18" rx="2"/>',
  plate:'<path d="M3 6h26v19H3z"/><path d="M7 19h4m3-4h4m3-5h4"/>',
  crank:'<circle cx="16" cy="16" r="9"/><circle cx="16" cy="16" r="2"/><path d="M16 3v11m-12 7 10-4m13 6-9-5"/>',
  ledger:'<path d="M3 9q8-4 13 0 6-4 13 0v16q-8-3-13 0-6-3-13 0zM16 9v16"/>',
  kite:'<path d="m16 3 11 9-11 17L5 12zm0 0v26M5 12h22"/>',
  chain:'<path d="m10 19 6-7m-1-1 4-4q4-3 7 0t-1 7l-4 4m-4 3-4 5q-4 4-7 0t1-7l4-4"/>',
  gate:'<path d="M3 28V5h26v23M5 9h22M9 9v17m7-17v17m7-17v17"/>'
};
const seal=(id)=>`<svg class="lock-icon" viewBox="0 0 32 32" aria-hidden="true">${glyphs[id]}</svg>`;
const pipe=["ring","triangle","square"],pipeNames=["圓","三角","方"];
const rows=[[1,2,3],[1,3,2],[3,2,1]],holes=[2,0,1],pressure=rows.map((row,i)=>row[holes[i]]);
const releaseAngle=1;
function fresh(){return {plate:false,laid:false,carbon:false,angle:0,levels:[0,0,0],released:false,out:false};}
function restore(s){
  const m=fresh();if(!s||typeof s!=="object")return m;
  m.plate=s.plate===true;m.laid=m.plate&&s.laid===true;m.carbon=s.carbon===true;
  if([0,1,2,3].includes(s.angle))m.angle=s.angle;
  if(Array.isArray(s.levels)&&s.levels.length===3&&s.levels.every(n=>[0,1,2,3].includes(n)))m.levels=s.levels.slice();
  return m;
}
const balanced=m=>m.levels.every((n,i)=>n===pressure[i]);
function brakeStop(w){
  if(!w.flown)return "cable";
  if(w.works.angle!==releaseAngle)return "pin";
  return balanced(w.works)?"":"pressure";
}
const ready=w=>brakeStop(w)==="";
function resume(w,s){
  w.works.released=ready(w)&&s?.released===true;
  w.works.out=w.works.released&&s?.out===true;
}
function yardGate(target,w){
  const open=w.works.released;
  const gatePath="M63.3 57.3V40h7.1v17.3Z";
  const opening=open?'<svg x="63.4" y="40.1" width="6.8" height="16.9" viewBox="0 0 100 120" preserveAspectRatio="none"><image href="lock-alley.webp" width="100" height="120" preserveAspectRatio="xMidYMid slice"/><g class="raised-grille" transform="translate(0 -126)" stroke="#3e4847" stroke-width="6" fill="none"><path d="M-2 7h104M-2 53h104M0 95h100M8 0v115m17-115v115m17-115v115m17-115v115m17-115v115m17-115v115"/></g></svg>':"";
  const line=w.flown?'<path d="M52 83Q57 62 66.5 47" stroke="#c0b195" stroke-width=".25" fill="none"/>':"";
  return target("officeDoor","進渡務室","M22 37h14v22H22Z")+target("engineDoor","進絞盤房","M40 69V37h20v32Z")+target("shopDoor","進紙鳶坊","M74 69V38h16v31Z")+target("cable",open?"越過側閘":"察看側閘的拉環",gatePath,opening+line);
}
function wallReadings(m){
  const bars=m.levels.map((n,i)=>{
    const x=56.5+i*1.55;
    return `<rect x="${x}" y="43.3" width="1.1" height="8.2" rx=".42" fill="#182126" stroke="#8a8267" stroke-width=".14"/><rect x="${x+.22}" y="${50.9-n*2.35}" width=".66" height="${.28+n*2.35}" rx=".16" fill="#a9baaa"/>`;
  }).join("");
  const marks=[[71.7,9.4],[81.75,24.8],[71.7,39.9],[61.65,24.8]], [cx,cy]=marks[m.angle];
  return `<g aria-hidden="true"><rect x="55.9" y="42.7" width="5.7" height="9.4" rx=".55" fill="#414444" stroke="#766e59" stroke-width=".18"/>${bars}<circle cx="${cx}" cy="${cy}" r=".56" fill="#d5c598" stroke="#48483d" stroke-width=".18"/></g>`;
}
// The open sorting cubby follows the shelf's perspective in the room painting.
function officeCabinet(target,w,equipped){
  const wood=`<g aria-hidden="true" pointer-events="none">
    <defs><linearGradient id="cubby-wood" x2=".15" y2="1"><stop stop-color="#4f4540"/><stop offset=".22" stop-color="#24201e"/><stop offset=".83" stop-color="#36302b"/><stop offset="1" stop-color="#766554"/></linearGradient></defs>
    <path d="M18.1 19.8 30.1 22.7v10.9l-12 1.3Z" fill="url(#cubby-wood)" stroke="#211e1c" stroke-width=".23"/>
    <path d="${cubbyMouth}" fill="#211e1a"/>
    <path d="m18.7 20.7 2.2 3.7v6.2l-2.2 3.4Z" fill="#38312c"/>
    <path d="m18.7 34 2.2-3.4 8.7-.2v2.5Z" fill="#584a3a"/>
    <path d="m18.5 34.3 11.4-1.1m-11.6-12.8 11.5 2.7" fill="none" stroke="#82715c" stroke-opacity=".65" stroke-width=".16"/>
  </g>`;
  if(w.works.carbon||w.sewn)return wood;
  if(!equipped)return wood+target("cubby","看看左牆的木櫃",cubbyMouth);
  const shape="M-1.2-2.7 3.1-2.4 3.1.1 1 .05 1 2.6-3.3 2.3-3.2-.25-1.2-.15Z";
  const paper=`<defs><linearGradient id="patch-fold" x1=".2" y1="0" x2=".85" y2="1"><stop stop-color="#538679"/><stop offset=".41" stop-color="#a1c8af"/><stop offset=".44" stop-color="#78ab9a"/><stop offset="1" stop-color="#558c88"/></linearGradient></defs><path d="${shape}" fill="#111513" transform="translate(.13 .38)"/>
    <path d="${shape}" fill="url(#patch-fold)" stroke="#c8d6ae" stroke-width=".13"/>
    <path d="M-1.1-2.45v4.5m2.2-4.3v2.1m-2.1.05L.84.03" fill="none" stroke="#4f8179" stroke-width=".11" stroke-dasharray=".24 .15"/>
    <path d="m1.95-2.46 1.15.06v1.35q-.65-.3-1.15-1.41Z" fill="#f3e1b1"/>`;
  const hit='<rect x="-4.6" y="-4.35" width="9.2" height="8.7" fill="transparent"/>';
  const {x,y}=rooms.dispatch.shadow;
  return wood+target("loosePatch","拾起木櫃裡的青綠補片",shape,hit+paper,`translate(${x} ${y}) rotate(-7)`);
}
function objects(room,target,w){
  if(room==="shore")return yardGate(target,w);
  if(room==="dispatch")return target("register","看看末班簿","M16 91 25.5 62.6Q36 59.8 44.5 63.7Q52.5 60.1 62.2 62.5L71.7 90.8Q56 92.6 45 91.6Q31.5 92.6 16 91Z")+target("coupler","轉動止退盤","M60.7 24.8a10.9 16.1 0 1 0 21.8 0a10.9 16.1 0 1 0-21.8 0ZM55.7 42.4h6.1v10.1h-6.1Z",wallReadings(w.works));
  if(room==="winch")return target("stencil","看看銘板上的孔片","M18.5 34 20.4 32 27.7 32 30.7 30.5 34.2 32 42 32.2 43.5 34.5V49.4L42 51 34.5 51.1 31 53 27.5 51 20 51 18.4 49.4Z")+target("governor","查看三根絞盤桿","M51 54 54 48 56 38.5 60 38.5 61 45 62 38.4 66 38.4 67 44 67 38.4 71 38.4 72 47 76 41 84 38 92 43 94 55 88 65 79 68 74 57Z",w.flown?'<path d="M80 55 83 37 83 18" fill="none" stroke="#adb0a3" stroke-width=".25"/>':"");
  return "";
}
function plan(w){
  const places=[["officeDoor","渡務室"],["engineDoor","絞盤房"],["cable",w.works.released?"閘外":"側閘"],["shopDoor","紙鳶坊"]];
  return `<div class="station-plan">${places.map(([id,label])=>`<button data-visit="${id}"><span>${label}</span></button>`).join("")}</div>`;
}
function pinholes(){
  return `<div class="station-plate" role="img" aria-label="孔位從上到下，在右、左、中欄">${rows.map((r,i)=>r.map((_,c)=>`<i class="${c===holes[i]?"hole":""}"></i>`).join("")).join("")}</div>`;
}
function dots(n){return `<span class="register-dots" aria-label="${n} 道墨印">${"●".repeat(n)}</span>`;}
function ledger(m){
  const lines=rows.map((r,i)=>`<div class="log-row">${seal(pipe[i])}${r.map((n,c)=>`<span class="log-cell ${m.laid?(holes[i]===c?"cut":"covered"):""}">${dots(n)}</span>`).join("")}</div>`).join("");
  const page=m.plate?`<button class="register-page" data-works="overlay" aria-label="${m.laid?"移開孔片":"把孔片覆在三個釘印上"}">${lines}</button>`:`<div class="register-page">${lines}</div>`;
  const sketch='<svg viewBox="0 0 100 83" width="100%" aria-label="鉛筆畫著一座木櫃，中間一格敞開著" role="img"><g fill="none" stroke="#76684f" stroke-width="1.2" opacity=".76" transform="rotate(-4 50 42)"><path d="m18 8 62 4-2 58-61-4Zm-3-2 68 4-2 63-67-4Z M19 28l59 3M18 47l60 4M47 11l-1 18m-1 20-1 19"/><path d="m21 32 53 3-1 12-53-3Z" fill="#9e9075"/><path d="m21 44 8-5 44 2m-44-2 1-6m-2-13 8 1m20 1 10 1m-39 35 9 1m20 1 9 1"/></g></svg>';
  return `<div class="dispatch-book${m.laid?" masked":""}">${page}<div class="ledger-leaf">${sketch}</div></div>`;
}
function keyway(angle,witness=false){
  const aligned=angle===releaseAngle;
  const pin=witness&&aligned?'<path class="seated-pin" d="M60 37.3h12.5v5.4H60l-2-2.7Z" fill="#e4c684" stroke="#51412c" stroke-width="1.2"/>':"";
  const mark=witness?'<path d="M69 39.5h7" stroke="#e1c795" stroke-width="2.7"/>':"";
  return `<svg viewBox="0 0 80 80" class="keyway" role="img" aria-label="內盤缺口朝${["上","右","下","左"][angle]}${witness?"，固定外圈的刻線朝右":""}"><circle cx="40" cy="40" r="33" fill="#233033" stroke="#7f8174" stroke-width="2"/><g transform="rotate(${angle*90} 40 40)"><path d="M34 14v8h12v-8a27 27 0 1 1-12 0Z" fill="#9b9175" stroke="#c2b99b" stroke-width="1.5"/><path d="M27 49 40 30l13 19" stroke="#585e55" stroke-width="3" fill="none"/><path d="M40 14v7" fill="none" stroke="#efd09b" stroke-width="2.4"/></g>${mark}${pin}</svg>`;
}
function gauges(m){
  return `<div class="station-gauges">${pipe.map((id,i)=>`<div aria-label="${pipeNames[i]}管，壓力 ${m.levels[i]}">${seal(id)}<span class="capillary"><b style="height:${m.levels[i]*32}%"></b></span></div>`).join("")}</div>`;
}
function pressureBolt(m){
  return `<div class="pressure-bolt" data-seated="${balanced(m)}" role="img" aria-label="${balanced(m)?"三根拉桿的橫栓已扣住":"三根拉桿的橫栓已退開"}"><span class="bolt-track"><i class="bolt-shaft"></i><i class="bolt-keeper"></i></span></div>`;
}
function returnCable(w){
  const path=w.flown?"M8 -3 69 68":"M8 -3Q9 57 40 64Q59 72 69 68";
  return `<svg class="return-cable${w.flown?" taut":""}" viewBox="0 0 80 80" role="img" aria-label="${w.flown?"通往側閘的鋼索繃緊了":"通往側閘的鋼索鬆垂"}"><g fill="none" stroke-linecap="round"><path d="${path}" stroke="#272321" stroke-width="5"/><path d="${path}" stroke="#aaa18b" stroke-width="3.5"/><path class="cable-winding" d="${path}" stroke="#dfd4b7" stroke-width="1.65" stroke-dasharray="2 4"/><ellipse cx="71" cy="70" rx="5.3" ry="7" transform="rotate(-42 71 70)" stroke="#b2a17c" stroke-width="2.8"/></g></svg>`;
}
function governor(w){
  const m=w.works;
  const stops='<span class="detents" aria-hidden="true"><b>•••</b><b>••</b><b>•</b><b>–</b></span>';
  const levers=pipe.map((id,i)=>`<label class="pump-column"><span class="cast-stamp">${seal(id)}</span><span class="pump-slot" style="--stop-place:${m.levels[i]/3*100}%">${stops}<span class="pump-handle" aria-hidden="true"></span><input type="range" class="pump-input" data-pump="${i}" min="0" max="3" step="1" value="${m.levels[i]}" aria-label="${pipeNames[i]}形拉桿" aria-orientation="vertical" aria-valuetext="第 ${m.levels[i]} 段" ${m.released?"disabled":""}></span></label>`).join("");
  const stop=brakeStop(w);
  return `<div class="winch-panel instrument-face" data-stop="${stop}" data-released="${m.released}"><div class="winch-levers">${levers}</div>${pressureBolt(m)}${returnCable(w)}<div class="clutch-reading">${keyway(m.angle,true)}</div><button class="brake-grip" data-works="release" aria-label="${m.released?"煞車柄已扣到底":"拉下煞車柄"}" ${m.released?"disabled":""}><span class="brake-base"></span><span class="brake-arm"><i></i></span></button></div>${m.released?'<button class="voyage-tool" data-works="seeGate">去看側閘</button>':""}`;
}
function setPump(w,index,level){
  if(w.works.released||!Number.isInteger(index)||index<0||index>=pipe.length||!Number.isInteger(level)||level<0||level>3)return false;
  w.works.levels[index]=level;return true;
}
function cable(w){
  const gateClass=w.flown?"threaded":w.sewn?"can-thread":"";
  const line='<svg class="kite-line" viewBox="0 0 300 200" preserveAspectRatio="none" aria-hidden="true"><path d="M-4 167Q71 129 157 108T203 85" fill="none" stroke="#0e1715" stroke-width="2.8"/><path d="M-4 167Q71 129 157 108T200 90" fill="none" stroke="#c4b899" stroke-width=".95"/></svg>';
  const kite='<button class="cast-kite" data-works="thread" aria-label="把繫線的紙鳶送到拉環"><span class="paper-kite"><i></i></span></button><button class="gate-ring" data-thread-eye aria-label="把鳶線送過這只拉環"></button>';
  const ringButton=(act,label)=>`<button class="gate-ring" data-works="${act}" aria-label="${label}"></button>`;
  return `<div class="gate-inspection ${gateClass}">${w.flown?line:""}${w.works.released?ringButton("exit","走過側閘"):w.sewn&&!w.flown?kite: ""}</div>${w.flown?"":w.sewn?'<p class="caption">起風了。我把細線繫上紙鳶。</p>':'<p class="caption">我伸手搆不到那只拉環。</p>'}`;
}
function panel(id,w){
  const m=w.works;
  if(id==="yardPlan")return plan(w);
  if(id==="register")return ledger(m);
  if(id==="coupler")return `<div class="office-coupler"><button data-works="turn" aria-label="轉動止退盤" ${m.released?"disabled":""}>${keyway(m.angle,true)}</button>${gauges(m)}</div>`;
  if(id==="carbonPaper")return '<img class="patch-photo" src="final-patch.webp" alt="階梯形的青綠補片，翹起的一角露出防黏背紙">';
  if(id==="stencil")return m.plate?pinholes():`<button class="lift-plate" data-works="takePlate" aria-label="取下孔片">${pinholes()}</button>`;
  if(id==="governor")return governor(w);
  return cable(w);
}
function pocket(w,open){
  const metal=w.works.plate?`<button class="slot" data-station-plate aria-label="查看孔片">${seal("plate")}${open?'<span class="item-name">孔片</span>':""}</button>`:"";
  const paper=w.works.carbon&&!w.sewn?`<button class="slot" data-carbon aria-label="查看青綠補片"><i class="kite-patch-mark" aria-hidden="true"></i>${open?'<span class="item-name">青綠補片</span>':""}</button>`:"";
  return metal+paper;
}
function adjust(w,id,b){
  const m=w.works,a=b.dataset.works;
  if(id==="stencil"&&a==="takePlate")m.plate=true;
  if(id==="register"&&a==="overlay"&&m.plate)m.laid=!m.laid;
  if(id==="coupler"&&a==="turn"&&!m.released){m.angle=(m.angle+1)%4;return m.angle===releaseAngle?"我摸到圓銷滑進缺口了。":"我轉動鐵盤，圓銷滑過盤沿。";}
  if(id==="governor"&&a==="release"){
    const stop=brakeStop(w);
    if(stop==="cable"){
      const status=balanced(m)?"拉桿對了。":"鋼索還鬆著。";
      return status+(w.sewn?"我得去側閘，用紙鳶勾住拉環。":"我要補好紙鳶，去側閘勾住拉環。");
    }
    if(stop==="pin")return "我扳到一半，圓銷頂住了。兩道刻線還錯開著。";
    if(stop==="pressure")return "我扳不下去。三根桿底下的橫栓還沒扣上。";
    m.released=true;return "我把手柄扳到底了，捲筒正把鋼索收進去。";
  }
  if(id==="cable"&&(a==="thread"||b.hasAttribute("data-thread-eye"))&&w.sewn){w.flown=true;return "我收回鳶線，尾鉤扣住拉環。細鋼索繃緊了。";}
  return "";
}
window.ManorStation={rooms,names,hints,doors,fresh,restore,resume,ready,balanced,brakeStop,setPump,officeCabinet,objects,panel,pocket,adjust};
})();