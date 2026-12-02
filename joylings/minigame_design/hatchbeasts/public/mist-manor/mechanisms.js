(function mechanisms(){
"use strict";
const mirrors=[[2,0],[0,1],[1,1],[2,1],[4,1],[0,2],[2,2],[1,3],[2,3],[0,4]];
const lamps=[
  {symbol:"leaf",name:"葉子",color:"#ffce78",source:[-1,0,1,0],target:[5,4]},
  {symbol:"drop",name:"水滴",color:"#89ddd0",source:[1,-1,0,1],target:[-1,2]},
  {symbol:"flame",name:"火苗",color:"#d2b2ff",source:[5,2,-1,0],target:[4,5]}
];
const initialAngles=[0,1,0,1,0,1,0,1,1,0];
const solvedAngles=[1,0,0,0,1,0,1,1,0,1];
function trace(angles,lamp){
  let [x,y,dx,dy]=lamp.source;
  const points=[[x,y]], visited=new Set();
  while(true){
    x+=dx;y+=dy;
    if(x<0||x>4||y<0||y>4)break;
    const i=mirrors.findIndex(([mx,my])=>mx===x&&my===y);
    if(i<0)continue;
    const entry=[i,dx,dy].join(",");
    if(visited.has(entry))break;
    visited.add(entry);points.push([x,y]);
    [dx,dy]=angles[i]?[dy,dx]:[-dy,-dx];
  }
  points.push([x,y]);
  return {points,hit:x===lamp.target[0]&&y===lamp.target[1]};
}
const marks=[
  {sign:"star",name:"星星徽章",enamel:"#394e66",ribbon:"#995357",x:52,y:66,tips:[[16,3],[28.8,12.4],[24,27.9],[8.2,27.9],[3.3,12.4]]},
  {sign:"moon",name:"月亮徽章",enamel:"#45574f",ribbon:"#53766b",x:26,y:22,tips:[[22,3],[28,24]]},
  {sign:"sun",name:"太陽徽章",enamel:"#714d35",ribbon:"#82628a",x:75,y:51,tips:[[16,2],[26,6],[30,16],[26,26],[16,30],[6,26],[2,16],[6,6]]}
];
function badge(mark,lit=true){
  const dots=lit?mark.tips.map(([x,y])=>`<circle class="rune-tip" cx="${x}" cy="${y}" r="1.18"/>`).join(""):"";
  return `<g class="medal">
    <path d="m4 29-5 21 8-4 4 6 5-21m0 0 7 21 3-7 8 3-6-21" fill="${mark.ribbon}" stroke="#3a302e" stroke-width="1"/>
    <path d="m9 32-4 13m18-14 5 12" fill="none" stroke="#efcca1" stroke-width=".8" opacity=".65"/>
    <circle cx="16" cy="17.5" r="22" fill="#725032" stroke="#403525" stroke-width="1.1"/>
    <circle cx="16" cy="16" r="21.5" fill="#bd9862" stroke="#ffe0a4" stroke-width="1.1"/>
    <circle cx="16" cy="16" r="18.6" fill="${mark.enamel}" stroke="#654f35" stroke-width="1.5"/>
    <circle cx="16" cy="16" r="16.9" fill="none" stroke="#d0b78a" stroke-width=".5"/>
    <g fill="none" stroke="#e5c990" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"><use href="#${mark.sign}" x="0" y="0" width="32" height="32"/>${dots}</g>
  </g>`;
}
function coordinate(cell){return (cell+1.5)*48;}
function stamp(id,x,y,size){
  return `<use href="#${id}" x="${x-size/2}" y="${y-size/2}" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
}
function terminals(lamp,hit){
  const [sx,sy,dx,dy]=lamp.source,s=coordinate(sx),t=coordinate(sy);
  const [x,y]=lamp.target.map(coordinate);
  const angle=Math.atan2(dy,dx)*180/Math.PI;
  return `<g style="color:${lamp.color}"><g transform="translate(${s} ${t})"><circle r="15" fill="#33463b" stroke="currentColor" stroke-width="2.8"/><path d="M15 -4 22 0 15 4Z" transform="rotate(${angle})" fill="currentColor"/>${stamp(lamp.symbol,0,0,20)}</g><g transform="translate(${x} ${y})"><path d="M0-19 18 0 0 19-18 0Z" fill="${hit?lamp.color:"#232f27"}" stroke="currentColor" stroke-width="2.4"/><g ${hit?'style="color:#263328"':""}>${stamp(lamp.symbol,0,0,19)}</g></g></g>`;
}
function optics(angles){
  const paths=lamps.map(l=>trace(angles,l)),done=paths.every(p=>p.hit);
  const lines=paths.map((p,i)=>{
    const coords=p.points.map(pair=>pair.map(coordinate).join(",")).join(" ");
    return `<g class="light-beam" fill="none" stroke="${lamps[i].color}" stroke-linejoin="round"><polyline points="${coords}" stroke-width="8" opacity=".17"/><polyline points="${coords}" stroke-width="2.8"/></g>`;
  }).join("");
  const glass=mirrors.map(([cx,cy],i)=>`<g transform="translate(${coordinate(cx)} ${coordinate(cy)}) rotate(${angles[i]?45:-45})"><circle r="14.5" fill="#5a5140" stroke="#a08d68"/><rect x="-19" y="-3.5" width="38" height="7" rx="3" fill="#b8d6c8" stroke="#627a6d"/><path d="M-16-2h32" stroke="#ffffdf" stroke-width="1.5"/></g>`).join("");
  const control=mirrors.map(([x,y],i)=>`<button class="mirror" style="left:${coordinate(x)/336*100}%;top:${coordinate(y)/336*100}%" data-mirror="${i}" aria-label="第 ${y+1} 排第 ${x+1} 面鏡子，${angles[i]?"左高右低":"左低右高"}" ${done?"disabled":""}></button>`).join("");
  return `<div class="optic maze"><svg viewBox="0 0 336 336" role="img" aria-label="三盞圓燈照向十面鏡子，光要進入相同記號的菱形水晶"><defs><pattern id="optic-grid" width="48" height="48" patternUnits="userSpaceOnUse"><path d="M0 48V0H48" fill="none" stroke="#a8ba98" stroke-opacity=".22"/><circle cx="24" cy="24" r="2" fill="#708873"/></pattern></defs><rect x="48" y="48" width="240" height="240" rx="5" fill="#32493d"/><rect x="48" y="48" width="240" height="240" fill="url(#optic-grid)" stroke="#8d8b67"/>${lines}${glass}${lamps.map((l,i)=>terminals(l,paths[i].hit)).join("")}</svg>${control}</div>`;
}
window.ManorPuzzles={initialAngles,solvedAngles,lamps,trace,marks,badge,optics};
})();
