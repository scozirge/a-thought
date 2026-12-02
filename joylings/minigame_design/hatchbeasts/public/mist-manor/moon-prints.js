(function moonPrints(){
  "use strict";
  const craft=window.MoonCraft;
  const spots=[
    {x:165,y:45,rx:49,ry:46,name:"月亮",looks:["細彎月","半月"]},
    {x:41,y:201,rx:29,ry:27,name:"樹洞",looks:["兩隻幼鴞","一隻幼鴞"]},
    {x:676,y:38,rx:30,ry:29,name:"白鴞",looks:["正臉","向左的側臉"]},
    {x:997,y:24,rx:49,ry:26,name:"塔旗",looks:["雙尾長旗","尖角短旗"]},
    {x:746,y:346,rx:25,ry:31,name:"船邊",looks:["直邊燈籠","圓球燈籠"]},
    {x:504,y:471,rx:31,ry:24,name:"小鴨",looks:["朝右","朝左"]},
    {x:107,y:644,rx:30,ry:28,name:"蝸牛殼",looks:["螺旋紋","放射紋"]},
    {x:864,y:594,rx:30,ry:25,name:"龜殼",looks:["格紋","彎月紋"]}
  ];
  const similar=[[338,105],[548,82],[910,103],[244,255],[565,316],[946,395],[301,476],[628,590],[34,450],[385,663],[477,219],[863,235]];
  const pairs=[[1,5],[2,7],[3,6],[0,4]];
  const pictures=["dream-weave-silver.webp","dream-weave-gold.webp"],titles=["銀線畫","金線畫"];
  function bounds(zone){
    return zone<0?[0,0,1050,700]:[(zone%3)*315,Math.floor(zone/3)*210,420,280];
  }
  function sites(zone){
    const [x,y,w,h]=bounds(zone);
    return spots.map(s=>[s.x,s.y,s]).concat(similar).filter(([a,b])=>a>=x&&a<=x+w&&b>=y&&b<=y+h).sort((a,b)=>a[1]-b[1]||a[0]-b[0]);
  }
  function keyboardSite(index,phase,zone){
    const points=sites(zone),[x,y,s]=points[index%points.length];
    return [x,y,s?s.name+"，"+s.looks[phase]:"銀色織紋",points.length];
  }
  function seals(f){
    if(!f.marks.length)return "";
    return `<div class="woven-seals" aria-label="畫框上逐漸顯現的刺繡">${craft.signs.map((sign,i)=>{
      const [a,b]=pairs[i],left=f.marks.includes(a),right=f.marks.includes(b),animal=craft.animalFor[sign];
      if(!left&&!right)return "";
      const half=(on,id)=>on?craft.icon(id):'<small class="veiled-stitch">另一半</small>';
      return `<span class="woven-seal ${left&&right?"whole":""}" role="img" aria-label="${left?craft.labels[sign]:"花紋未出現"}和${right?craft.labels[animal]:"動物未出現"}">${half(left,sign)}${half(right,animal)}</span>`;
    }).join("")}</div>`;
  }
  function panel(f,ui){
    const crop=bounds(ui.zone).join(" ");
    const marks=f.marks.map(i=>{const s=spots[i];return `<ellipse cx="${s.x}" cy="${s.y}" rx="${s.rx}" ry="${s.ry}" fill="none" stroke="#171a22" stroke-width="6"/><ellipse cx="${s.x}" cy="${s.y}" rx="${s.rx}" ry="${s.ry}" fill="none" stroke="#ffdf8e" stroke-width="3" stroke-dasharray="28 3"/>`;}).join("");
    const prints=pictures.map((file,i)=>`<figure><figcaption>${titles[i]}</figcaption><button class="exposure" data-exposure="${i}" aria-label="${titles[i]}，方向鍵移動，空白鍵圈選"><svg class="archive-print" viewBox="${crop}" aria-hidden="true"><image href="${file}" width="1050" height="700"/>${marks}</svg><i class="print-cursor" aria-hidden="true"></i></button></figure>`).join("");
    const zoomMap=ui.zone<0?"":`<div class="weave-map" role="group" aria-label="移動兩張畫的放大區域">${Array.from({length:9},(_,i)=>`<button data-zone="${i}" aria-label="放大第${Math.floor(i/3)+1}排第${i%3+1}區" aria-pressed="${i===ui.zone}"></button>`).join("")}</div>`;
    return `<div class="tapestry-pair"><div class="print-tools-row"><span>找不同 <b>${f.marks.length} / 8</b></span><button class="moon-tool" data-final="zoom">${ui.zone<0?"放大細看":"看全圖"}</button>${zoomMap}</div><div class="contact-pair">${prints}</div>${seals(f)}</div>`;
  }
  function compare(f,x,y){
    const i=spots.findIndex(s=>((x-s.x)/s.rx)**2+((y-s.y)/s.ry)**2<=1);
    if(i<0)return "這裡的花紋一樣。";
    if(f.marks.includes(i))return "";
    f.marks.push(i);
    return f.marks.length===8?"畫框繡滿了。四隻守門獸睜開眼睛。":"一小段刺繡從畫框裡浮出來了。";
  }
  window.MoonPrints={bounds,keyboardSite,panel,compare,titles};
})();
