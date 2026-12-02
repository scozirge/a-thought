(function fogMoonHouse(){
  "use strict";
  const craft=window.MoonCraft,prints=window.MoonPrints,optics=window.MoonOptics;
  const rooms={
    outfall:{name:"閘外霧巷",asset:"moon-vestibule",alt:"三扇真門隔霧並立。左門鑲著月牙，中間雙門鑲著金蛾，右門亮著一盞提燈。"},
    photoRoom:{name:"月織畫室",asset:"dream-atelier",back:"outfall",backName:"回霧巷",alt:"兩幅河谷織畫掛在織布機上方，右邊的矮櫃有一只帶銅拉手的抽屜。"},
    relayCellar:{name:"月燈室",asset:"moon-lamp-room",back:"outfall",backName:"回霧巷",alt:"左牆燈繩垂著大拉環，中央有古老的月盤，右側掛著一幅繡毯。"},
    signalCabin:{name:"信號室",asset:"signal-midnight-lit",back:"outfall",backName:"回霧巷",alt:"滿月映在窗外的河面上。正面的石牆嵌著蛾翼彩窗，右邊是堤外鐵門。"},
    canalRoad:{name:"堤外小路",asset:"final-outside",alt:"我站在門外的路上。對岸的霧宅已經隔著一條河。"}
  };
  const names={signalSign:"霧巷門牌",contactPrint:"月渡雙畫",moonLoom:"月織機",moonDrawer:"銅柄抽屜",moonWheel:"三重月盤",moonCloth:"銀線掛毯",moonWindow:"蛾翼彩窗",moonFloor:"石板上的月光",signalDesk:"四葉石台",exitDoor:"堤外鐵門",moonKey:"月亮鑰匙"};
  const hints={outfall:"我數了數，有三扇門。",photoRoom:"畫框的線一路垂到織布機旁。",relayCellar:"我看見一條銀線，從月盤連到旁邊的掛毯。",signalCabin:"我看見蛾翅在彩窗的接縫斷開了。",contactPrint:"我盯著同一小塊看，連影子也不放過。",moonLoom:"我在另一塊布上也見過這兩種線。",moonDrawer:"我拉了一下，抽屜後面還連著織線。",moonFloor:"我蹲下來，箭頭就在靠近我的這一端。",moonWindow:"月光沿著玻璃的接縫透了過來。",moonWheel:"我在月盤頂端摸到和倒影相同的箭頭。",moonCloth:"我從纏著線軸的那頭看過去。",signalDesk:"畫框把動物繡成對了。銀線會帶我找到第一隻。",exitDoor:"我推了推，門板只晃了一下。"};
  const routes={toArchive:"photoRoom",toCabin:"signalCabin",toCellar:"relayCellar"};
  const darkSpots={lampCord:[26,61],signalCord:[65.3,49.1]};
  const inChapter=id=>Object.hasOwn(rooms,id);
  const expected=craft.trail.map(sign=>craft.animals.indexOf(craft.animalFor[sign]));
  const vector=(v,n,high,blank=false)=>Array.isArray(v)&&v.length===n&&v.every(x=>(blank&&x===null)||(Number.isInteger(x)&&x>=0&&x<=high));
  const fits=f=>f.drums.every((x,i)=>x===expected[i]);
  function fresh(){return {version:3,lit:false,floorLit:false,marks:[],glass:optics.seed.slice(),rings:[2,4,7],cloth:craft.startCloth,key:0,drums:[null,null,null,null],open:false,escaped:false};}
  function restore(s){
    const f=fresh();
    if(!s||typeof s!=="object")return f;
    if(s.version!==2&&s.version!==3){
      const marks=Array.isArray(s.marks)?[...new Set(s.marks.filter(x=>Number.isInteger(x)&&x>=0&&x<4))]:[];
      const oldOpen=s.open===true&&s.card===2&&marks.length===4&&s.fuse===2&&vector(s.drums,4,7)&&s.drums.every((x,i)=>x===[2,7,1,4][i]);
      f.lit=s.fuse===1||s.fuse===2;
      f.marks=marks.flatMap(i=>[i,i+4]);
      if(s.fuse===2)f.glass.fill(0);
      if(oldOpen){f.floorLit=true;f.rings=craft.ringGoal.slice();f.cloth=craft.goalCloth;f.key=2;f.drums=expected.slice();f.open=true;f.escaped=s.escaped===true;}
      return f;
    }
    f.lit=s.lit===true;
    if(Array.isArray(s.marks))f.marks=[...new Set(s.marks.filter(x=>Number.isInteger(x)&&x>=0&&x<8))];
    if(s.version===3){
      if(vector(s.glass,optics.paneCount,3))f.glass=s.glass.slice();
      f.floorLit=optics.glassDone(f)&&s.floorLit===true;
    }else if(vector(s.glass,4,3)){
      f.glass=optics.oldGlass(s.glass);
      // An already unlocked moon dial stays unlocked when the four-pane save is upgraded.
      if(optics.glassDone(f)&&vector(s.rings,3,7)&&s.rings.every((x,i)=>x===optics.ringGoal[i])){
        f.floorLit=true;
      }
    }
    if(vector(s.rings,3,7))f.rings=s.rings.slice();
    if(Number.isInteger(s.cloth)&&s.cloth>=0&&s.cloth<=65535)f.cloth=s.cloth;
    if(craft.loomDone(f)&&[1,2].includes(s.key))f.key=s.key;
    if(vector(s.drums,4,3,true))f.drums=s.drums.slice();
    f.open=s.open===true&&f.key===2&&f.marks.length===8&&fits(f);
    f.escaped=f.open&&s.escaped===true;return f;
  }
  function roomAfterLoad(f,id){if(f.escaped)return "canalRoad";return inChapter(id)&&id!=="canalRoad"?id:"outfall";}
  function objects(id,f,torch,target){
    if(id==="outfall")return target("toArchive","推開月牙門，進月織畫室","M13.8 89V25Q17.3 19 25.9 27V85.3Z")+target("toCabin","推開飛蛾雙門，進信號室","M35.3 85.5V28Q35.8 8.8 50.4 5.9Q64 8.2 65.1 28V85.5Z")+target("toCellar","推開提燈門，進月燈室","M74.1 85.2V28Q80.7 18.5 88.3 23V89Z");
    if(id==="photoRoom")return target("contactPrint","細看兩幅月渡織畫","M22 11H85V51H22Z")+target("moonLoom","摸摸三線軸織機","M18 80 19 69 22 59 23 54 30 52H55L59 64 63 77V81Z")+target("moonDrawer","拉開銅柄抽屜","M65 67H89V81H65Z",craft.loomDone(f)?'<path d="M68 68.6h18" stroke="#e6c087" stroke-width=".55"/>':"");
    if(id==="relayCellar"){
      const cord=target("lampCord",f.lit?"拉繩關燈":"拉繩開燈","M23.5 31H28.2V54Q31.4 63 27.4 66.1H24.3Q20.5 63 23.5 54Z");
      if(!f.lit)return torch?cord:"";
      return cord+target("moonWheel","轉動牆上的月盤","M49.4 20.1a15.8 23.7 0 1 1-.01 0Z")+target("moonCloth","翻看銀線掛毯","M65.5 15.5H86.5V73.5H65.5Z");
    }
    if(id==="signalCabin"){
      const chain='<g fill="none" stroke-linecap="round"><path d="M65.3 33.6v13.3" stroke="#493e30" stroke-width=".46"/><path d="M65.3 33.6v13.3" stroke="#c7a767" stroke-width=".2" stroke-dasharray=".4 .23"/><ellipse cx="65.3" cy="49.1" rx="1.2" ry="2" stroke="#4c3623" stroke-width=".6"/><ellipse cx="65.3" cy="49" rx="1.2" ry="2" stroke="#cfaa66" stroke-width=".31"/></g>';
      const cord=target("signalCord",f.lit?"拉壁燈的繩環關燈":"拉壁燈的繩環開燈","M62.8 33.1h5v19.5h-5Z",chain);
      if(!f.lit){
        const moonGlass='<g class="unlit-glass" pointer-events="none">'+optics.windowSurface(f)+'</g>';
        const floor=optics.hasProjection(id,f)?target("moonFloor","蹲下看石板上的彩光","M64.75 72.5a16.4 11.5 0 1 1-.01 0Z"):"";
        return moonGlass+(torch?cord:"")+floor;
      }
      return cord+target("signalDesk","靠近四葉石台","M4 50 32 49 41 64.5 13 69Z")+target("moonWindow","看看飛蛾彩窗","M47.8 13a10.2 15.5 0 1 1-.01 0Z",optics.windowSurface(f))+target("exitDoor","推開堤外鐵門","M73.2 72V26Q73 17 78.7 13Q84.2 8.5 89.3 13Q95 18 95 25V75Z",f.open?'<path d="M73.4 27v44" stroke="#f3dba4" stroke-width=".6"/>':"");
    }
    return "";
  }
  const keyArt=()=>craft.icon("key");
  function drawer(f){
    if(!craft.loomDone(f))return '<div class="closed-moon-drawer" role="img" aria-label="銅拉手被一條金色織線繫住"></div><p class="moon-note">我拉了拉，金線還繃著。</p>';
    if(f.key)return `<div class="key-nest taken">${keyArt()}<span>已取走</span></div>`;
    return `<button class="key-nest" data-final="takeKey">${keyArt()}<span>拿起月亮鑰匙</span></button>`;
  }
  function desk(f,ui){
    const keys=f.drums.map((n,i)=>`<button class="stone-leaf ${n===null?"vacant":""}" data-drum="${i}" ${f.open?"disabled":""} aria-pressed="${ui.slot===i}" aria-label="第${i+1}片葉，${n===null?"空位，放入動物":craft.labels[craft.animals[n]]}"><small>${i+1}</small>${n===null?'<span class="vacancy">放圖案</span>':craft.icon(craft.animals[n])}</button>`).join("");
    const animals=craft.animals.map((id,i)=>`<button class="beast-coin" data-slide="${i}" aria-label="放入${craft.labels[id]}" ${f.open?"disabled":""}>${craft.icon(id)}<span>${craft.labels[id]}</span></button>`).join("");
    const socket=`<button class="moon-tool key-lock" data-final="useKey" ${f.key===2?"disabled":""}>${f.key===2||f.key===1?keyArt():'<span class="keyhole" aria-hidden="true"></span>'}${["缺月亮鑰匙","插入鑰匙","鑰匙已插好"][f.key]}</button>`;
    return `<div class="beast-altar ${f.open?"released":""}"><div class="stone-places">${keys}</div><div class="beast-coins">${animals}</div><div class="altar-foot">${socket}<button class="moon-tool seal-hand" data-final="${f.open?"exit":"send"}">${f.open?"推開鐵門":"喚醒守門獸"}</button></div></div>`;
  }
  function panel(id,f,ui){
    switch(id){
      case "signalSign":return '<div class="signal-sign">'+Object.values(routes).map(r=>`<button data-final-room="${r}"><img src="${rooms[r].asset}.webp" alt=""><span>${rooms[r].name}</span></button>`).join("")+'</div>';
      case "contactPrint":return prints.panel(f,ui);
      case "moonWindow":return optics.glass(f);
      case "moonFloor":return optics.floorPanel();
      case "moonWheel":return craft.wheel(f);
      case "moonCloth":return craft.tapestry(f,ui);
      case "moonLoom":return craft.loom(f);
      case "moonDrawer":return drawer(f);
      case "signalDesk":return desk(f,ui);
      case "exitDoor":return f.open?'<button class="door-beyond" data-final="exit">推門</button>':'<div class="moon-bolted" role="img" aria-label="門上的蛾形徽章仍然暗著">'+craft.icon("moth")+'</div><p class="moon-note">我推了推，門還鎖著。</p>';
      case "moonKey":return `<div class="key-nest">${keyArt()}</div>`;
      default:return "";
    }
  }
  function pocket(f,expanded){
    return f.key===1?`<button class="slot" data-final-item="moonKey" aria-label="月亮鑰匙">${keyArt()}${expanded?'<span class="item-name">月亮鑰匙</span>':""}</button>`:"";
  }
  const valid=(value,count)=>value!==undefined&&Number.isInteger(Number(value))&&Number(value)>=0&&Number(value)<count;
  function act(f,ui,id,d){
    if(id==="contactPrint"){
      if(d.final==="zoom"){ui.zone=ui.zone===-1?4:-1;ui.landmark=0;}
      if(valid(d.zone,9)){ui.zone=Number(d.zone);ui.landmark=0;}
    }
    if(id==="moonWindow"&&f.lit&&valid(d.pane,optics.paneCount)&&!craft.glassDone(f)){
      const i=Number(d.pane);f.glass[i]=(f.glass[i]+1)%4;
    }
    if(id==="moonWheel"&&f.lit&&valid(d.ring,3)&&!craft.wheelDone(f)){
      const i=Number(d.ring);
      f.rings[i]=(f.rings[i]+1)%8;
      if(i<2)f.rings[i+1]=(f.rings[i+1]+1)%8;
      if(craft.wheelDone(f))return "月盤亮了！旁邊的掛毯浮出了銀線。";
    }
    if(id==="moonCloth"&&d.final==="turnCloth"&&craft.wheelDone(f))ui.reverse=!ui.reverse;
    if(id==="moonLoom"&&valid(d.thread,8)&&!craft.loomDone(f)){
      f.cloth^=craft.rowMasks[Number(d.thread)];
      if(craft.loomDone(f))return "織紋合上了。右邊的小抽屜彈了出來。";
    }
    if(id==="moonDrawer"&&d.final==="takeKey"&&craft.loomDone(f)&&!f.key){f.key=1;return "我把月亮鑰匙收進背包。";}
    if(id!=="signalDesk"||f.open)return "";
    if(valid(d.drum,4))ui.slot=Number(d.drum);
    if(valid(d.slide,4)){f.drums[ui.slot]=Number(d.slide);const next=f.drums.indexOf(null);if(next>=0)ui.slot=next;}
    if(d.final==="useKey"){
      if(!f.key)return "我摸到一個月牙形的鑰匙孔。";
      if(f.key===1){f.key=2;return "我轉動鑰匙，石葉下面亮了起來。";}
    }
    if(d.final==="send"){
      if(f.key!==2)return "我按下石葉，月牙鎖還扣著。";
      if(f.marks.length<8)return "石葉上有幾隻獸還在沉睡。畫框上的繡線也還缺了一截。";
      if(!fits(f))return "四片石葉輕輕一震，又沉了下去。";
      f.open=true;return "四隻獸一起睜眼。身後的鐵門鬆開了。";
    }
    return "";
  }
  const session=()=>({zone:-1,slot:0,landmark:0,reverse:false});
  window.ManorFinale={rooms,names,hints,routes,darkSpots,inChapter,fresh,restore,roomAfterLoad,objects,panel,pocket,act,session};
})();
