(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const types = ['santa','penguin','house','tree','bear'];
  const labels = ['聖誕老人','企鵝','小屋','松樹','北極熊'];
  const titles = { A: '暖暖雪村', B: '草莓糖霜', C: '星光之夜' };
  const option = (theme,type) => theme+'-'+type;
  const gallery = $('collection'), dialog = $('sample'), frame = dialog.querySelector('iframe');

  // 保留雪橇的外形與禮物袋，另配兩種表情、配色和帽飾。
  function santa(theme, palette, eyes, trim) {
    let drawing = $('A-santa').innerHTML;
    for (const [before,after] of Object.entries(palette)) drawing = drawing.replaceAll(before,after);
    const copy = $('A-santa').cloneNode(false);
    copy.id = theme+'-santa';
    copy.innerHTML = drawing;
    copy.querySelector('#santa-eyes').innerHTML = eyes;
    copy.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
    copy.insertAdjacentHTML('beforeend',trim);
    $('options').append(copy);
  }
  santa('B', {
    '#df873e':'#39b79e','#ffb54d':'#89e1c5','#803b2a':'#215663','#a55326':'#29847c',
    '#dc283c':'#e64877','#f34149':'#ff7096','#c62338':'#dd4970','#ff7771':'#ffacbc',
    '#ffca4c':'#fff1ce','#822339':'#902650','#208966':'#ec4481','#124a41':'#902650'
  }, '<path d="M78 51Q84 42 90 51M106 51Q112 42 118 51" fill="none" stroke="#482836" stroke-width="4"/>',
  '<use href="#bow" transform="translate(73 30) rotate(-15) scale(.63)"/>' +
  '<path d="M31 90l5-6m9 11 5-6m9 11 5-6" stroke="#fff3dd" stroke-width="4" stroke-linecap="round"/>');
  santa('C', {
    '#df873e':'#5558a2','#ffb54d':'#7778ce','#803b2a':'#36255b','#a55326':'#42388b',
    '#dc283c':'#273965','#ff7771':'#457eaa','#822339':'#222656',
    '#208966':'#397c97','#124a41':'#283669','#ffca4c':'#ffe36d',
    '#f56e85':'#ffbb43','#982947':'#86572b','#db3852':'#ed8541'
  }, '<use href="#eye" transform="translate(84 50) scale(.87)"/><path d="M106 51L116 46M106 51L116 53" fill="none" stroke="#482836" stroke-width="3.7"/>',
  '<use href="#little-star" transform="translate(79 29) rotate(15) scale(.73)"/>' +
  '<use href="#twinkle" x="59" y="100"/><use href="#twinkle" transform="translate(76 99) scale(.6)"/>');
  $('options').querySelectorAll('symbol').forEach(s => {
    s.setAttribute('stroke-linecap','round');
    s.setAttribute('stroke-linejoin','round');
  });

  const selected = /^[ABC]{5}$/.test(location.hash.slice(1)) ? [...location.hash.slice(1)] : Array(5).fill('A');
  let touched = !!location.hash;
  gallery.innerHTML = '<span class="spacer"></span>' + labels.map(name => '<strong class="category">'+name+'</strong>').join('') +
    Object.entries(titles).map(([theme,title]) =>
      '<div class="row '+theme+'"><button class="set" data-theme="'+theme+'" aria-label="選整套 '+title+'"><b>'+theme+'</b>'+title+'</button>'+
      types.map((type,i) => '<button class="item" data-theme="'+theme+'" data-index="'+i+'" aria-label="'+theme+' '+labels[i]+'">'+
        '<svg aria-hidden="true"><use href="#'+option(theme,type)+'"/></svg></button>').join('')+'</div>').join('');
  function render() {
    const full = selected.every(t => t===selected[0]);
    const text = full ? selected[0]+'　'+titles[selected[0]] : labels.map((label,i)=>label+' '+selected[i]).join('　');
    $('selection').textContent = text;
    $('outfit').textContent = full ? text : selected.join(' · ');
    $('copy').textContent = '複製搭配';
    gallery.querySelectorAll('button').forEach(b => {
      const {index,theme}=b.dataset;
      const picked = index === undefined ? full && theme===selected[0] : theme===selected[index];
      b.setAttribute('aria-pressed',String(picked && touched));
    });
  }
  gallery.addEventListener('click', e => {
    const b=e.target.closest('button');
    if (!b) return;
    const {index,theme} = b.dataset;
    if (index === undefined) selected.fill(theme);
    else selected[index]=theme;
    touched = true;
    location.hash=selected.join('');
    render();
  });
  window.addEventListener('hashchange', () => {
    const code = location.hash.slice(1);
    touched = /^[ABC]{5}$/.test(code);
    selected.splice(0, selected.length, ...(touched ? code : 'AAAAA'));
    render();
  });
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('selection').textContent);
      $('copy').textContent='已複製';
    } catch {
      const range=document.createRange();
      range.selectNodeContents($('selection'));
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      $('copy').textContent='已選取，請複製';
    }
  };
  $('try').onclick = () => {
    const art = $('i-santa').ownerSVGElement.cloneNode(true);
    art.append($('options').querySelector('defs').cloneNode(true));
    types.forEach((type,i) => {
      const item=$(option(selected[i],type)).cloneNode(true);
      item.id='i-'+type;
      art.querySelector('#'+item.id).replaceWith(item);
    });
    frame.srcdoc = boardTemplate.replace('<!-- SELECTED -->', () => art.outerHTML);
    dialog.showModal();
  };
  $('back').onclick = () => dialog.close();
  dialog.onclose = () => frame.removeAttribute('srcdoc');
  render();
})();
