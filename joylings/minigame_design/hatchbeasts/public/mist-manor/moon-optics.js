(function moonOptics(){
  "use strict";
  const columns=5,rows=4,paneCount=columns*rows;
  const seed=[1,3,2,1,3, 3,2,1,0,2, 2,0,3,2,1, 1,2,1,3,2];
  const ringSigns=["moon","star","drop"],ringGoal=[7,2,5],radii=[75,51,28];
  const glassDone=f=>f.glass.length===paneCount&&f.glass.every(angle=>angle===0);
  const hasProjection=(room,f)=>room==="signalCabin"&&!f.lit&&glassDone(f);
  function oldGlass(quarters){
    return seed.map((angle,i)=>{
      const q=(i%columns>=2?1:0)+(Math.floor(i/columns)>=2?2:0);
      return quarters[q]===0?0:(angle+quarters[q]-1)%3+1;
    });
  }
  function tile(i,rotation,x=0,y=0){
    const crop=[(i%columns)*240,Math.floor(i/columns)*240,240,240].join(" ");
    return `<svg x="${x}" y="${y}" width="100" height="100" viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate(${rotation*90} 50 50)"><svg width="100" height="100" viewBox="${crop}"><image href="mothlight-glass.webp" width="1200" height="960"/></svg></g></svg>`;
  }
  function windowSurface(f){
    const art=glassDone(f)?'<image href="mothlight-glass.webp" width="500" height="400"/>':f.glass.map((a,i)=>tile(i,a,i%columns*100,Math.floor(i/columns)*100)).join("");
    return `<svg x="37.83" y="13.625" width="19.67" height="29.5" viewBox="0 0 500 400" preserveAspectRatio="none" pointer-events="none"><defs><clipPath id="moon-lead-rim"><ellipse cx="250" cy="200" rx="241" ry="192"/></clipPath></defs><g clip-path="url(#moon-lead-rim)">${art}</g></svg>`;
  }
  function glass(f){
    const done=glassDone(f);
    const pieces=f.glass.map((angle,i)=>`<button class="glass-pane" data-pane="${i}" aria-label="第${Math.floor(i/columns)+1}排第${i%columns+1}片，順時針轉動" ${done?"disabled":""}>${tile(i,angle)}</button>`).join("");
    return `<div class="glass-bay ${done?"mended":""}"><div class="lead-window">${pieces}</div></div><p class="moon-note">${done?"月光穿過彩玻璃，藍紫色的蛾翅泛著金光，真美。":"點一片，讓斷開的花紋接起來。"}</p>`;
  }
  const lightShapes={
    moon:{tone:"#ffe29c",edge:"#b78aff",path:"M8-13A14 14 0 1 0 11 13C-7 17-12-6 8-13Z"},
    star:{tone:"#f2d5ff",edge:"#bc80f7",path:"m0-14 4 9 11 1-8 7 2 11-9-5-9 5 2-11-8-7 11-1Z"},
    drop:{tone:"#acfcff",edge:"#50c6ee",path:"M0-15C-4-7-12 0-12 7a12 12 0 0 0 24 0C12 0 4-7 0-15Z"}
  };
  function polar(slot,radius){
    const angle=slot*Math.PI/4;
    return [100+radius*Math.sin(angle),100-radius*Math.cos(angle)];
  }
  // The floor is viewed at a lower angle across the room than when the player crouches beside it.
  const roomAngle={height:.40,depth:.0024},closeAngle={height:.66,depth:.0017};
  function floorPoint([x,y],view){
    if(!view)return [x,y];
    const distance=y-100,scale=1/(1-view.depth*distance);
    return [100+(x-100)*scale,100+distance*view.height*scale];
  }
  const directions=["上方","右上方","右側","右下方","下方","左下方","左側","左上方"];
  function scaleMarks(inverted=false,view){
    return Array.from({length:8},(_,slot)=>{
      const direction=inverted?(slot+4)%8:slot;
      const base=polar(direction,91),tip=polar(direction,103);
      let tick;
      if(slot===0){
        const angle=direction*Math.PI/4,dx=4*Math.cos(angle),dy=4*Math.sin(angle);
        tick=[ [base[0]-dx,base[1]-dy],tip,[base[0]+dx,base[1]+dy] ];
      }else{tick=[base,tip];}
      const line=tick.map(point=>floorPoint(point,view).join(",")).join(" ");
      return `<polyline class="scale-mark" points="${line}" fill="none" stroke="currentColor" stroke-width="${slot===0?2.9:2}" stroke-linecap="round" stroke-linejoin="round"/>`;
    }).join("");
  }
  function projection(view){
    const rings=radii.map(radius=>{
      const far=floorPoint([100,100-radius],view)[1],near=floorPoint([100,100+radius],view)[1];
      const width=radius/Math.sqrt(1-(view.depth*radius)**2);
      return `<ellipse cx="100" cy="${(near+far)/2}" rx="${width}" ry="${(near-far)/2}"/>`;
    }).join("");
    const spokes=Array.from({length:8},(_,i)=>{
      const start=floorPoint(polar(i,7),view),end=floorPoint(polar(i,89),view);
      return `<path d="M${start}L${end}"/>`;
    }).join("");
    const marks=ringSigns.map((id,i)=>{
      const [x,y]=polar((ringGoal[i]+4)%8,radii[i]),{path,tone,edge}=lightShapes[id];
      const [cx,cy]=floorPoint([x,y],view);
      // Local horizontal and vertical axes also turn the projected silhouette upside down.
      const [left]=floorPoint([x-1,y],view),[upX,upY]=floorPoint([x,y-1],view);
      return `<g transform="matrix(${left-cx} 0 ${upX-cx} ${upY-cy} ${cx} ${cy})"><path d="${path}" fill="${tone}" stroke="${edge}" stroke-width="1.5"/><path d="${path}" fill="none" stroke="#fff7e6" stroke-width=".65"/></g>`;
    }).join("");
    return `<g fill="none" stroke="#c1bdde" opacity=".5" stroke-width=".85">${rings}<g opacity=".75">${spokes}</g></g>${marks}<g color="#f9e7b8">${scaleMarks(true,view)}</g>`;
  }
  function spotlight(){
    // The dark-room artwork is 1200 by 800. The two pools reveal only stone reached by transmitted light.
    return `<defs>
      <radialGradient id="cast-halo"><stop stop-color="white"/><stop offset=".7" stop-color="white" stop-opacity=".78"/><stop offset="1" stop-color="white" stop-opacity="0"/></radialGradient>
      <linearGradient id="cast-depth" x1="0" y1="0" x2=".45" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="white" stop-opacity=".73"/><stop offset=".4" stop-color="white" stop-opacity=".53"/><stop offset=".82" stop-color="white" stop-opacity=".78"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient>
      <linearGradient id="cast-colour" x1="0" y1=".8" x2="1" y2=".2"><stop stop-color="#8760ce" stop-opacity="0"/><stop offset=".14" stop-color="#9a8bfa" stop-opacity=".42"/><stop offset=".35" stop-color="#688bc8" stop-opacity=".3"/><stop offset=".53" stop-color="#ffd093" stop-opacity=".38"/><stop offset=".66" stop-color="#c6b6f4" stop-opacity=".21"/><stop offset=".85" stop-color="#88e3ea" stop-opacity=".45"/><stop offset="1" stop-color="#55b3d7" stop-opacity="0"/></linearGradient>
      <radialGradient id="cast-floor-glow"><stop stop-color="#d4ccf7" stop-opacity=".16"/><stop offset=".68" stop-color="#b0b8f3" stop-opacity=".16"/><stop offset=".88" stop-color="#91bed7" stop-opacity=".11"/><stop offset="1" stop-color="#899fc6" stop-opacity="0"/></radialGradient>
      <mask id="cast-stone" maskUnits="userSpaceOnUse" x="0" y="0" width="1200" height="800"><ellipse cx="573" cy="227" rx="175" ry="172" fill="url(#cast-halo)" opacity=".82"/><ellipse cx="777" cy="671" rx="216" ry="103" fill="url(#cast-halo)"/></mask>
      <clipPath id="cast-window"><ellipse cx="573" cy="227" rx="114" ry="114"/></clipPath>
      <filter id="cast-soft" x="-.2" y="-.2" width="1.4" height="1.4"><feGaussianBlur stdDeviation="5"/></filter>
      <mask id="cast-air" maskUnits="userSpaceOnUse" x="430" y="95" width="570" height="695"><path d="M463 243Q480 135 592 113Q650 118 678 181L967 646Q976 699 866 744Q725 775 585 703Z" fill="url(#cast-depth)" filter="url(#cast-soft)"/></mask>
    </defs>
    <image href="signal-midnight-dark.webp?v=17" width="1200" height="800" mask="url(#cast-stone)"/>
    <image href="mothlight-glass.webp" x="454" y="109" width="238" height="236" preserveAspectRatio="none" clip-path="url(#cast-window)" opacity=".85"/>
    <g mask="url(#cast-air)">
      <rect x="445" y="108" width="525" height="662" fill="url(#cast-colour)"/>
      <g filter="url(#cast-soft)"><path d="m483 175 153 531 21 12-158-548Z" fill="#a7a0ff" opacity=".13"/><path d="m536 159 191 595 22-1-204-611Z" fill="#ecbc85" opacity=".16"/><path d="m593 137 244 587 16-12-250-568Z" fill="#b3d3ff" opacity=".14"/><path d="m644 166 269 501 18-16-282-494Z" fill="#a6e5ee" opacity=".14"/></g>
    </g>
    <ellipse cx="777" cy="671" rx="205" ry="93" fill="url(#cast-floor-glow)"/>
    <svg x="577" y="560" width="400" height="240" viewBox="-25 40 250 150">${projection(roomAngle)}</svg>`;
  }
  function floorPanel(){
    const positions=ringSigns.map((id,i)=>({moon:"月亮",star:"星星",drop:"水滴"})[id]+"在"+directions[(ringGoal[i]+4)%8]).join("，");
    return `<div class="floor-detail"><svg viewBox="-22 24 244 176" class="close-projection" role="img" aria-label="我蹲下，斜看落在石板上的彩光。箭頭在下方，水滴的尖端也朝下。${positions}。">${projection(closeAngle)}</svg></div>`;
  }
  window.MoonOptics={directions,columns,paneCount,seed,ringSigns,ringGoal,radii,oldGlass,glassDone,hasProjection,windowSurface,glass,scaleMarks,spotlight,floorPanel};
})();
