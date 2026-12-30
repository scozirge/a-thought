(() => {
  'use strict';
  const {art,names,heart,sprig,flowers,wreath,check,diagram,home}=window.VillageArt;

  window.mountVillage = (root, puzzle, ui, free, saved) => {
    const {n,land,wish,eg}=puzzle;
    const people=Object.keys(wish);
    const scenery=Object.keys(land);
    const pieces=[...people,...scenery];
    const coords=i => (Math.floor(i/n)+1)+' 排第 '+(i%n+1)+' 格';
    const near=(a,b) => Number.isInteger(a) && Number.isInteger(b) &&
      Math.abs(a%n-b%n)+Math.abs(Math.floor(a/n)-Math.floor(b/n))===1;
    const undoStack=[];
    const restore = () => {
      const fallback=free ? {...land,...Object.fromEntries(people.map((id,i)=>[id,eg[i]]))} : {...land};
      if(!saved) return fallback;
      const positions=free ? {} : {...land};
      for(const id of free ? pieces : people) {
        const cell=saved[id];
        // 自由蓋也能撤回動物，景物則一定要留在棋盤上。
        if(cell===undefined && wish[id]) continue;
        if(!Number.isInteger(cell) || cell<0 || cell>=n*n || Object.values(positions).includes(cell)) return fallback;
        positions[id]=cell;
      }
      return positions;
    };
    let loc=restore(), pick=people.find(k=>!(k in loc)) || null, won=false, drag;
    const piece=id=>wish[id]?home(id)+'<span class="vg-stars">'+wreath+'</span>':'<span class="vg-feature">'+art[id]+'</span>';
    const plot=i=>`<button class="vg-tile" data-vg-place="${i}">${sprig}<span class="vg-lot"></span></button>`;
    root.innerHTML = `<div class="vg-view" data-count="${people.length}">
      <div class="vg-board" style="--vg-n:${n}" role="group" aria-label="村莊">
        ${Array.from({length:n*n},(_,i)=>{
          const k=scenery.find(key=>land[key]===i);
          if(k && !free) return `<div class="vg-tile vg-land" data-vg-land="${k}" role="img" aria-label="${names[k]}，第 ${coords(i)}">${flowers}${piece(k)}</div>`;
          return plot(i);
        }).join('')}
      </div>
      <section class="vg-right" aria-label="動物喜歡的鄰居">
        <h2>${diagram}上下左右當鄰居</h2>
        <div class="vg-rows">${people.map(k=>`<div class="vg-entry">
          <button class="vg-row" data-vg-pick="${k}">
            <span class="vg-friend">${art[k]}</span>
            <span class="vg-bubble">${wish[k].map(t=>`<span class="vg-want">${art[t]}<span>${check}</span></span>`).join('')}</span>
            <span class="vg-heart">${heart}</span>
          </button>
          <button class="vg-recall" data-vg-recall="${k}" aria-label="撤回${names[k]}" hidden>撤回</button>
        </div>`).join('')}</div>
      </section>
    </div>`;
    const view=root.firstElementChild;
    const rows=view.querySelectorAll('.vg-row');
    const guest=i => pieces.find(k=>loc[k]===i);
    const met=(id,t)=>near(loc[id],loc[t]);
    const happy=id=>wish[id].every(t=>met(id,t));
    const allHappy=()=>people.every(happy);
    function select(k){
      pick=k;
      rows.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.vgPick===pick)));
      for(const tile of view.querySelectorAll('.vg-tile')){
        const id=tile.dataset.vgLand || guest(Number(tile.dataset.vgPlace));
        tile.classList.toggle('vg-liked',!!wish[pick]?.includes(id));
        if(!tile.dataset.vgLand) tile.setAttribute('aria-pressed', String(!!id && id===pick));
      }
    }
    function draw() {
      ui.undo(undoStack.length>0 && !won);
      ui.hint(free?'花、樹和池塘都能搬':people.every(k=>k in loc)?'點兩間家可交換':'選動物，點草地蓋家');
      for (const row of rows){
        const k=row.dataset.vgPick, ok=happy(k), placed=k in loc;
        const desc=wish[k].map(t=>names[t]+(met(k,t)?'已靠近':'')).join('、');
        row.setAttribute('aria-label',names[k]+(placed?'，第 '+coords(loc[k]):'，還沒蓋家')+'，想靠近'+desc);
        row.parentElement.querySelector('.vg-recall').hidden=!placed || won;
        row.classList.toggle('vg-happy',ok);
        row.querySelectorAll('.vg-want').forEach((el,i)=>el.classList.toggle('vg-met',met(k,wish[k][i])));
      }
      const bloom=allHappy();
      for(const cell of view.querySelectorAll('[data-vg-place]')){
        const i=Number(cell.dataset.vgPlace), id=guest(i);
        const title=wish[id]?names[id]+'的家'+(happy(id)?'，開心':''):names[id]||'草地';
        cell.setAttribute('aria-label','第 '+coords(i)+'，'+title);
        const holder=cell.querySelector('.vg-lot');
        const decoration=!id && bloom;
        if((cell.dataset.guest||'')!==(id||'') || decoration!==holder.classList.contains('vg-bloom')) {
          cell.dataset.guest=id||'';
          holder.classList.toggle('vg-bloom',decoration);
          holder.innerHTML=id?piece(id):decoration?art.flower:'';
        }
        cell.classList.toggle('vg-happy',!!wish[id] && happy(id));
      }
      select(pick);
    }
    function recall(id){
      if(won || drag || !(id in loc)) return;
      ui.toast('');
      undoStack.push({loc,pick});
      loc={...loc};
      delete loc[id];
      pick=id;
      draw();
      ui.save(loc);
      view.querySelector('[data-vg-pick][aria-pressed=true]').focus({preventScroll:true});
    }
    function put(id,i){
      if(won||!id||loc[id]===i) return;
      ui.toast('');
      const old=guest(i), from=loc[id];
      if(from===undefined && old && !wish[old]) return;
      undoStack.push({loc,pick:people.every(k=>k in loc)?null:id});
      loc={...loc,[id]:i};
      if(old) {
        if(from!==undefined) loc[old]=from;
        else delete loc[old];
      }
      pick=people.find(k=>!(k in loc)) || null;
      won=!free && allHappy();
      draw();
      if(won) {
        view.classList.add('vg-won');
        ui.win(loc);
      } else ui.save(loc);
    }
    function tap(target){
      if(won) return;
      ui.toast('');
      if(target.dataset.vgPick) {
        select(target.dataset.vgPick);
      } else {
        const i=Number(target.dataset.vgPlace), old=guest(i);
        if(old && (!pick||!(pick in loc)||old===pick)) select(old===pick?null:old);
        else if(pick) put(pick,i);
        else ui.toast(free?'先選想搬的東西':'先選一隻動物');
      }
    }
    const targetAt=element=>element?.closest('[data-vg-place],[data-vg-pick]');
    function cancel(){
      if(!drag)return;
      drag.highlight?.classList.remove('vg-over');
      drag.ghost?.remove();
      drag=null;
    }
    // 捕捉按下的動物，拖動和點按共用同一個擺放規則。
    let fromDrag=false;
    view.addEventListener('pointerdown',e=>{
      fromDrag=false;
      if(won || !e.isPrimary || e.button!==0) return;
      const source=targetAt(e.target);
      if(!source)return;
      const id=source.dataset.vgPick||source.dataset.guest;
      if(!id)return;
      source.setPointerCapture(e.pointerId);
      drag={id,x:e.clientX,y:e.clientY,pointer:e.pointerId};
    });
    view.addEventListener('pointermove',e=>{
      if(!drag || drag.pointer!==e.pointerId)return;
      if(!drag.ghost){
        if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;
        const ghost=document.createElement('div');
        ghost.className='vg-ghost';
        ghost.innerHTML=piece(drag.id);
        ghost.style.width=view.querySelector('.vg-tile').getBoundingClientRect().width+'px';
        view.append(ghost);
        drag.ghost=ghost;
        select(drag.id);
      }
      drag.ghost.style.transform='translate('+e.clientX+'px,'+e.clientY+'px) translate(-50%,-55%)';
      const over=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-vg-place]');
      if(drag.highlight!==over) {
        drag.highlight?.classList.remove('vg-over');
        drag.highlight=over;
        over?.classList.add('vg-over');
      }
    });
    view.addEventListener('pointerup',e=>{
      if(!drag || drag.pointer!==e.pointerId)return;
      if(drag.ghost){
        fromDrag=true;
        const cell=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-vg-place]');
        if(cell) put(drag.id,Number(cell.dataset.vgPlace));
      }
      cancel();
    });
    view.addEventListener('pointercancel',cancel);
    view.addEventListener('lostpointercapture',cancel);
    view.addEventListener('click',e=>{
      const button=e.target.closest('[data-vg-recall]');
      if(button) return recall(button.dataset.vgRecall);
      const source=targetAt(e.target);
      if(source && !(fromDrag && e.detail)) tap(source);
      fromDrag=false;
    });
    if(!free && allHappy()) { loc={...land}; pick=people[0]; }
    draw();
    return {
      resume(){
        if(!won) return;
        won=false;
        view.classList.remove('vg-won');
        draw();
      },
      undo(){
        if(won||!undoStack.length)return;
        cancel();
        ({loc,pick}=undoStack.pop());
        draw();
        ui.save(loc);
      },
      destroy:cancel
    };
  };
})();
