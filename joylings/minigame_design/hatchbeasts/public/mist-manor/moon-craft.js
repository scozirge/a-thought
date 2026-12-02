(function moonCraft(){
  "use strict";
  const labels={deer:"鹿",fish:"魚",moth:"蛾",bird:"鳥",leaf:"葉",moon:"月",drop:"雨滴",star:"星",key:"月亮鑰匙"};
  const ink={
    leaf:'<path d="M8 36Q4 12 38 7q4 26-22 31Z"/><path d="m8 40 24-25m-15 16 1-9m4 6 8-1" fill="none"/>',
    moon:'<path d="M34 7a18 18 0 1 0 4 31C17 42 12 17 34 7Z"/>',
    drop:'<path d="M24 4C20 14 10 23 11 30a13 13 0 0 0 26 0C38 22 28 13 24 4Z"/><path d="M17 27q-1 6 3 8" fill="none"/>',
    star:'<path d="m24 4 5.1 12.9 14 1.4-10.5 9.3 3.2 14.2L24 34l-11.8 7.8 3.2-14.2L5 18.3l14-1.4Z"/>',
    key:'<path d="M26 5c-3 8-2 12 4 14 3 1 6 1 9-1-1 8-9 12-16 8L11 40l-7-6 4-5 3 2 3-3-3-2 6-7C13 11 18 5 26 5Z"/>'
  };
  const colors={leaf:"#94b5a0",moon:"#e9c783",drop:"#92c6d1",star:"#d8bb73",key:"#e7c078"};
  function emblem(id){return `<g fill="${colors[id]}" stroke="#453d37" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${ink[id]}</g>`;}
  function icon(id){
    const animal=animals.indexOf(id);
    if(animal>=0)return `<span class="guardian-medal guardian-${id}" aria-hidden="true"></span>`;
    return `<svg class="moon-emblem" viewBox="0 0 48 48" aria-hidden="true">${emblem(id)}</svg>`;}
  const animals=["deer","fish","moth","bird"],signs=["leaf","moon","star","drop"];
  const optics=window.MoonOptics,{ringSigns,ringGoal,glassDone}=optics;
  const rowMasks=[15,240,3840,61440,4369,8738,17476,34952],startCloth=28636;
  const goalCloth=startCloth^rowMasks[0]^rowMasks[2]^rowMasks[5]^rowMasks[7];
  // The single unbroken thread passes these four beads, starting at the spool.
  const trail=["drop","leaf","star","moon"];
  const animalFor={leaf:"fish",moon:"moth",star:"deer",drop:"bird"};
  const match=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
  const wheelDone=f=>glassDone(f)&&f.floorLit&&match(f.rings,ringGoal);
  const loomDone=f=>wheelDone(f)&&f.cloth===goalCloth;
  function clockFace(values){
    const rings=optics.radii.map((r,i)=>{
      const a=values[i]*Math.PI/4,x=100+r*Math.sin(a),y=100-r*Math.cos(a);
      return `<circle cx="100" cy="100" r="${r}" fill="none" stroke="#263d44" stroke-width="19"/><circle cx="100" cy="100" r="${r+9}" fill="none" stroke="#ae9667" stroke-width="1.5"/><circle cx="100" cy="100" r="${r-9}" fill="none" stroke="#655c47" stroke-width="1.5"/><g transform="translate(${x-12} ${y-12}) scale(.5)"><circle cx="24" cy="24" r="26" fill="#e1cba1" stroke="#564838" stroke-width="2"/>${emblem(ringSigns[i])}</g>`;
    }).join("");
    return `<svg class="moon-dial" viewBox="-18 -18 236 236" role="img" aria-label="${ringSigns.map((id,i)=>labels[id]+"在"+optics.directions[values[i]]).join("，")}"><circle cx="100" cy="100" r="115" fill="#292f30" stroke="#b29765" stroke-width="2"/><circle cx="100" cy="100" r="98" fill="#3d4441" stroke="#c3a873" stroke-width="3"/><g color="#f7df9e">${optics.scaleMarks()}</g>${rings}<circle cx="100" cy="100" r="9" fill="#ae9666"/><circle cx="98" cy="98" r="3" fill="#eedcb3"/></svg>`;
  }
  function wheel(f){
    const controls=ringSigns.map((id,i)=>`<button data-ring="${i}" aria-label="轉動${labels[id]}環" ${wheelDone(f)?"disabled":""}>${icon(id)}<span aria-hidden="true">↻</span></button>`).join("");
    return `<div class="wheel-frame ${wheelDone(f)?"awake":""}">${clockFace(f.rings)}<div class="ring-handles">${controls}</div></div><p class="moon-note">${wheelDone(f)?"銀線亮起，滑進旁邊的掛毯。":f.floorLit?"我轉一格，旁邊的環也跟著動了。":"月盤裡的銀線還是暗的。"}</p>`;
  }
  function weaveCell(value,i){
    const v=Boolean(value&(1<<i));
    return `<span class="weave-cell ${v?"warp-over":"weft-over"}" role="img" aria-label="${i+1}，${v?"藍色直線在上":"金色橫線在上"}"><i></i><b></b></span>`;
  }
  function swatch(value){return `<div class="cloth-swatch">${Array.from({length:16},(_,i)=>weaveCell(value,i)).join("")}</div>`;}
  function loom(f){
    const handle=(i)=>`<button class="thread-handle ${i<4?"horizontal":"vertical"}" data-thread="${i}" ${loomDone(f)?"disabled":""} aria-label="拉${i<4?"橫":"直"}線${i%4+1}"><i></i></button>`;
    return `<div class="wood-loom"><div class="top-shuttles">${[4,5,6,7].map(handle).join("")}</div><div class="side-shuttles">${[0,1,2,3].map(handle).join("")}</div>${swatch(f.cloth)}</div><p class="moon-note">${loomDone(f)?"右邊的抽屜露出了一線金光。":"拉一條線，整排花紋都會翻面。"}</p>`;
  }
  function trailArt(){
    const locations=[[154,42],[67,132],[200,134],[275,67]];
    const charms=locations.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="16" fill="#b9af8d" stroke="#6f5d40" stroke-width="3"/><g transform="translate(${x-11} ${y-11}) scale(.46)">${emblem(trail[i])}</g>`).join("");
    const line="M19 41C70 39 76 99 117 88S119 37 154 42 208 92 153 105 89 111 67 132 72 162 105 151 155 111 200 134 226 159 247 148 243 88 275 67 286 46 280 30";
    return `<svg class="trail-map" viewBox="0 0 300 180" role="img" aria-label="銀線從線軸穿過雨滴、葉、星、月"><g fill="none" stroke="#687277" stroke-width="2" stroke-dasharray="3 3"><path d="M8 120Q81 63 141 121T291 114M25 64Q116 141 171 70t118-12"/></g><path d="${line}" fill="none" stroke="#293639" stroke-width="9"/><path d="${line}" fill="none" stroke="#ded3ac" stroke-width="3"/>${charms}<g transform="translate(9 26)" fill="#bd8c60" stroke="#554837" stroke-width="2"><rect x="2" y="3" width="15" height="25" rx="2"/><path d="M0 3h19M0 28h19M4 10h12m-12 4h12m-12 5h12" fill="none"/></g></svg>`;
  }
  function tapestry(f,ui){
    if(!wheelDone(f))return `<div class="sleeping-cloth">${["deer","fish","moth"].map(icon).join("")}</div><p class="moon-note">繡線藏在深藍色的布裡。</p>`;
    return `<div class="revealed-cloth">${ui.reverse?trailArt():swatch(goalCloth)}</div><button class="moon-tool" data-final="turnCloth">翻到${ui.reverse?"正":"背"}面</button>`;
  }
  window.MoonCraft={labels,animals,signs,animalFor,trail,icon,ringGoal,rowMasks,startCloth,goalCloth,glassDone,wheelDone,loomDone,wheel,loom,tapestry};
})();
