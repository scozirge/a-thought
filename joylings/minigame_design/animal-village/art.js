(() => {
  'use strict';
  const svg = (art, size = 100) => `<svg aria-hidden="true" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg"><g stroke="#243043" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round" fill="#fff9e8">${art}</g></svg>`;
  const eye = (x,y) => `<g transform="translate(${x} ${y})" stroke="none"><ellipse rx="4.5" ry="6.7" fill="#252332"/><circle cx="-1" cy="-2.6" r="1.65" fill="white"/></g>`;
  const cheeks = (y,x=23) => `<g stroke="none" fill="#f58d84"><ellipse cx="${x}" cy="${y}" rx="7" ry="4"/><ellipse cx="${100-x}" cy="${y}" rx="7" ry="4"/></g>`;
  const smile = (y) => `<g transform="translate(50 ${y})"><path fill="#5c2c2c" stroke-width="1.8" d="M-4-2Q0-4 4-2Q5 0 0 3Q-5 0-4-2Z"/><path d="M0 2v3q-4 6-8 1m8-1q4 6 8 1" stroke-width="2.4" fill="none"/></g>`;
  const rabbit = svg(`
    <path fill="#fff9ed" d="M25 41C12 14 20 4 28 4s12 13 14 31q7-1 15 0C58 16 66-1 76 6Q89 14 74 42c12 8 19 27 11 39C78 95 55 94 45 94 25 94 9 85 11 67q1-15 14-26Z"/>
    <g stroke="none"><path fill="#ffabb6" d="M28 38Q18 10 29 13q4 2 8 23Zm34-2q6-30 13-22 5 6-6 24Z"/><path fill="#edd3ba" d="M13 72Q25 96 70 85q9-2 16-10-7 19-44 17-24-1-29-20Z"/></g>
    ${eye(34,62)}${eye(66,62)}${cheeks(72,24)}${smile(67)}
    <path fill="#ea6257" d="M58 33q-9-14-13-5l-1 10q1 7 15 1 10 7 13 3l2-10q-1-7-16 1Z" stroke-width="2.6"/>
    <circle cx="58" cy="36" r="4.8" fill="#ffcf5a" stroke-width="2.4"/>`);
  const bear = svg(`
    <path fill="#c47c4a" d="M13 45C-4 33 8 12 22 14q10 1 13 9 15-5 29 0 10-16 24-6 13 11-1 28Q99 72 81 86q-10 9-33 8Q-4 90 13 45Z"/>
    <path stroke="none" fill="#844631" d="M18 38Q9 32 16 25q7-6 13 2ZM71 26q5-7 12-2 7 6-1 14ZM11 65Q31 99 85 75 76 94 45 92 18 91 11 65"/>
    <path fill="#ffdfab" stroke="none" d="M30 72c-2-21 37-24 40-2 2 17-39 22-40 2"/>
    ${eye(31,54)}${eye(69,54)}${cheeks(64,22)}
    <path fill="#45312b" d="M42 63q8-4 16 0-4 8-8 7-5 0-8-7Z" stroke-width="2.6"/>
    <path d="M50 70v3l-5 3m5-3 5 3" fill="none" stroke-width="2.4"/>
    <path d="M34 33q8-7 20-6" stroke="#f6ba79" fill="none" stroke-width="4"/>`);
  const frog = svg(`
    <path fill="#6dcd79" d="M13 44C3 16 36 7 44 30q6-1 12 0C71 5 97 21 88 45q17 29-13 42-25 10-52-1Q-4 73 13 44Z"/>
    <path stroke="none" fill="#f8f5b1" d="M8 65Q48 50 92 65 88 90 49 90 14 89 8 65"/>
    <g stroke-width="2.8"><ellipse cx="28" cy="36" rx="12" ry="13"/><ellipse cx="72" cy="36" rx="12" ry="13"/></g>
    ${eye(29,37)}${eye(71,37)}${cheeks(57,21)}
    <path d="M33 59q19 5 34 0-3 13-16 14-11 0-18-14Z" fill="#863747" stroke-width="2.7"/>
    <path d="M41 67q9-6 19 0-9 9-19 0" fill="#ff9496" stroke="none"/>
    <path d="M45 50v1m9-1v1" stroke-width="2.4"/>`);
  const cat = svg(`
    <path fill="#526282" d="M13 46Q11-7 36 25q14-4 27 0Q90-6 87 45 109 89 51 92-9 91 13 46Z"/>
    <path stroke="none" fill="#f7b1b1" d="M20 38q-2-23 11-11Zm49-10q14-16 11 8Z"/>
    <path stroke="none" d="M18 80Q30 61 38 59C48 57 42 36 51 39s1 18 16 25q11 5 16 14-8 12-32 12T18 80"/>
    ${eye(33,54)}${eye(68,54)}${cheeks(63,23)}${smile(62)}
    <path fill="none" d="m18 68-15-2m17 7L5 77m76-9 16-2m-17 8 15 2" stroke-width="2.8"/>`);
  const fox = svg(`
    <path fill="#ed7535" d="M13 46Q4-12 37 26q13-5 26 0 32-39 24 20 3 9 9 12l-7 2 5 7-9 1 3 5Q60 93 50 95 28 89 11 73l3-6-9-1 5-6-6-3 9-11Z"/>
    <path stroke="none" fill="#763a33" d="M20 37q-2-24 12-7Zm48-8q14-18 12 8Z"/>
    <path stroke="none" d="M13 72l4-6-7-2 9-4q18-2 31 11 13-13 32-11l8 4-7 2 3 6Q58 93 50 93 26 83 13 72Z"/>
    ${eye(32,52)}${eye(68,52)}${cheeks(62,24)}${smile(68)}
    <path d="M28 41l6-3m32 0 6 3" stroke-width="3"/>`);
  const cottage = svg(`
    <rect x="68" y="11" width="13" height="25" rx="1.8" fill="#e69b58"/>
    <path d="m15 38 35-28 35 27-1 53-68 1Z" fill="#ffdd99"/>
    <path d="m17 54 33-26 33 25v-9L50 16 17 40Z" fill="#daa160" stroke="none"/>
    <path fill="#8d4937" d="m27 91 1-23q2-43 45-8v31Z"/>
    <path fill="#ca5236" d="M6 39 48 5q2-2 5 0l42 34q-1 11-11 8L51 19 15 48Q5 50 6 39Z"/>
    <path d="M14 36 49 9l30 22" stroke="#ffac6e" stroke-width="3" fill="none"/>
    <path fill="#4a954d" stroke-width="2.5" d="M9 92q-7-3-3-11 2-3 7 1c-2-11 14-12 13 1 7-3 8 7 4 9Zm57 1q-4-7 5-9 2-13 12-4 10-7 10 8l-3 4Z"/>
    <g fill="#ffd358" stroke-width="1.8"><circle cx="18" cy="82" r="4"/><circle cx="86" cy="86" r="4"/></g>`);
  const tree = svg(`
    <path d="m41 92 2-39h15l4 39Z" fill="#ad6f3d"/>
    <path fill="#43995c" d="M23 74Q-2 58 17 40 15 21 33 20 52-9 68 19q22 3 18 25 18 29-12 31L57 74q-11 8-22-1Z"/>
    <path fill="#84c752" stroke="none" d="M17 62q-11-9 2-21-2-17 15-19C45 5 57 4 67 21q16 0 18 18-16 24-33 17Q44 55 34 64 22 66 17 62"/>
    <path d="M37 29q1-9 15-10" stroke="#ccec71" stroke-width="4.2" fill="none"/>
    <g fill="#e85738" stroke-width="2.6"><circle cx="27" cy="49" r="7"/><circle cx="56" cy="37" r="8"/><circle cx="68" cy="59" r="6"/></g>
    <path stroke-width="2.6" d="m27 43 1-6m28-7-2-6m14 30 2-5"/>`);
  const pond = svg(`
    <path fill="#39a6c0" d="M7 59Q6 42 26 40q3-12 21-11 34-2 38 17 15 10 5 27-12 16-46 13Q-1 89 7 59Z"/>
    <path fill="#76e0e7" d="M9 58q7-15 30-14 30-18 52 12 2 27-45 28T9 58" stroke="none"/>
    <path d="M29 70h17m-8-13h4m11 15h5m-37-9h4" stroke="#fff" fill="none"/>
    <path d="M18 51 16 25m11 23 4-32m-7 31L12 39" fill="none" stroke-width="3"/>
    <path d="m16 32-3-9m18 3 2-10" stroke="#7b482e" stroke-width="7"/>
    <path d="M57 56Q67 44 80 54l-7 6 10 1q-19 11-32-1Z" fill="#6fbd4f" stroke-width="2.6"/>
    <path d="M66 55q-13-3-11-14l8 4 4-11 4 11 8-5q0 13-13 15Z" fill="#ffabca" stroke-width="2.4"/>`);
  const carrot = svg(`
    <g transform="rotate(35 50 50)">
      <path fill="#71bc51" d="M45 38Q21 28 32 13l11 9C39 1 58-2 57 20q17-19 14 3l-19 16Z"/>
      <path fill="#fe8b2e" d="M28 46q0-15 22-15 23 0 22 17-4 26-22 49Q32 76 28 46Z"/>
      <path d="M29 46l13 1m25 11-9-1M37 70l9-1m12 12-5-1" stroke-width="2.4"/>
      <path d="M38 40q5-4 17-3" fill="none" stroke="#ffcc65" stroke-width="4"/>
    </g>`);
  const flower = svg(`
    <path fill="#61b553" d="M49 87Q20 92 14 65q17 0 33 14V48h6v24q14-18 34-13-6 25-34 23v9h-6Z"/>
    <path fill="#ff8d86" d="M34 24Q33 8 49 7q16-1 17 17 21-4 20 14-1 12-15 15 2 24-21 11-22 13-21-11Q7 50 16 32q6-11 18-8Z"/>
    <circle cx="50" cy="39" r="14" fill="#ffd557"/><path d="M43 35q3-6 9-5" stroke="#ffed98" fill="none"/>`);
  const panda = svg(`
    <g fill="#303349"><circle cx="21" cy="31" r="16"/><circle cx="79" cy="31" r="16"/></g>
    <path fill="#fffdf0" d="M7 63Q9 21 49 21 90 18 94 63C97 84 77 94 50 94S3 85 7 63Z"/>
    <path fill="#dbd9c9" stroke="none" d="M10 73Q42 95 89 74 84 92 46 92 17 91 10 73Z"/>
    <g fill="#37394d" stroke="none"><ellipse cx="29" cy="56" rx="12" ry="16" transform="rotate(34 29 56)"/><ellipse cx="71" cy="56" rx="12" ry="16" transform="rotate(-34 71 56)"/></g>
    ${eye(33,55)}${eye(67,55)}${cheeks(71,22)}${smile(62)}
    <path d="M48 23Q28 26 28 10q15-4 20 13Zm2 0Q50 6 67 6q1 14-17 17Z" fill="#89c953" stroke-width="2.7"/>
    <path d="M51 22l9-10m-13 9-9-6" fill="none" stroke-width="1.6"/>`);
  const chick = svg(`
    <path fill="#ffdb48" d="M10 63Q13 26 41 24C28 12 38 6 47 16 50-1 65 6 56 22 82 24 90 51 90 64 93 87 74 94 50 94 31 94 7 87 10 63Z"/>
    <path d="M13 69Q30 94 87 71 83 90 52 92 21 92 13 69Z" stroke="none" fill="#ffb136"/>
    <path d="M22 40q5-9 15-10" fill="none" stroke="#fff4a6" stroke-width="5"/>
    ${eye(33,55)}${eye(67,55)}${cheeks(68,23)}
    <path d="M39 64q11-15 22 0-11 19-22 0Z" fill="#ff8f32" stroke-width="2.6"/>
    <path d="M40 64q10 4 20 0" fill="none" stroke-width="1.8"/>
    <path fill="#ffca2e" d="M16 65q-5-9-11 0-3 12 12 15l-4-6 5 1m66-10q5-9 11 0 3 12-12 15l4-6-5 1" stroke-width="2.8"/>`);
  const koala = svg(`
    <g fill="#9eb6c9"><circle cx="20" cy="38" r="18"/><circle cx="80" cy="38" r="18"/></g>
    <g fill="#ffb5b1" stroke-width="2.2"><circle cx="20" cy="39" r="11"/><circle cx="80" cy="39" r="11"/></g>
    <path fill="#b8cfdb" d="M13 65Q15 32 40 26L36 19Q44 18 48 22L50 13Q60 16 60 26 82 29 87 64C93 99 7 99 13 65Z"/>
    <path fill="#849eb9" stroke="none" d="M15 68Q30 88 85 68C80 94 19 95 15 68Z"/>
    <ellipse cx="50" cy="69" rx="16" ry="14" fill="#fff7e0" stroke="none"/>
    ${eye(30,54)}${eye(70,54)}${cheeks(66,25)}
    <path fill="#344156" d="M42 58Q44 45 50 46 59 46 58 64Q57 70 50 70 40 69 42 58Z" stroke-width="2.6"/>
    <path stroke="#94aabd" stroke-width="3" fill="none" d="m46 56 2-4"/>
    <path d="M44 73q6 7 12 0" stroke-width="2.4" fill="none"/>`);
  const art = {rabbit,bear,frog,cat,fox,panda,chick,koala,cottage,tree,pond,carrot,flower};
  const names = { rabbit:'小兔', bear:'小熊', frog:'青蛙', cat:'小貓', fox:'狐狸', panda:'熊貓', chick:'小雞', koala:'無尾熊', tree:'蘋果樹', pond:'池塘', carrot:'胡蘿蔔', flower:'花朵' };
  const roofs = { rabbit:['#df5369','#ff9f9f'], bear:['#2b938d','#8cdeba'], frog:['#4190c7','#a1dbe2'], cat:['#f2ac39','#ffe28f'], fox:['#ac75c7','#f2abee'], panda:['#68ad49','#b2db6a'], chick:['#e85b2c','#ffaf59'], koala:['#5654ac','#9ea6fc'] };
  const heart = svg('<path d="M50 87C25 69 4 49 8 30c5-22 32-21 42-1C64 7 89 9 92 31 96 50 74 70 50 87Z" fill="currentColor" stroke-width="6"/><path d="M20 36q1-10 11-11" stroke="white" stroke-width="6" fill="none"/>');
  const sprig = svg('<g fill="none" stroke-width="2.3"><path stroke="#78af56" d="m10 77 4 4 1-7m59-55 5 4 2-7m-56 8 3 4 2-6"/><path stroke="#fcff98" d="m81 68 1 1m4-6v1"/><path stroke="#62995d" d="m79 74 5 5 3-8"/></g>');
  const flowers = svg('<path d="M11 67q3-32 45-16T91 70l-17 8-56 3Z" stroke="none" fill="#8ec560"/><path d="m18 67 6 8 2-13m55-6 5 5 4-9" fill="none" stroke="#639747"/><g stroke="none" fill="#fffde6"><circle cx="15" cy="61" r="4"/><circle cx="82" cy="51" r="4"/><circle cx="76" cy="56" r="3"/></g>');
  const wreath = svg('<g stroke-width="4"><path fill="#ffe776" d="m48 6 7 12 13 2-10 11 3 14-13-7-11 6 1-13-10-10 13-3Z"/><path d="m16 31 2 13m-9-7 15-1m54-3 12-3m-8-4 4 12" fill="none"/></g>');
  const check = svg('<circle cx="50" cy="50" r="43" stroke-width="5" fill="#186b55"/><path d="m25 50 17 18 33-36" stroke-width="13" stroke="white" fill="none"/>');
  const diagram = svg('<g fill="#ffcd55" stroke-width="4"><rect x="36" y="6" width="28" height="28" rx="5"/><rect x="36" y="66" width="28" height="28" rx="5"/><rect x="6" y="36" width="28" height="28" rx="5"/><rect x="66" y="36" width="28" height="28" rx="5"/></g><rect x="36" y="36" width="28" height="28" rx="5" fill="#f76c55" stroke-width="4"/>');
  const home = id => '<span class="vg-home">' + cottage.replace('#ca5236',roofs[id][0]).replace('#ffac6e',roofs[id][1]) +
    '<span class="vg-tenant">'+art[id]+'</span></span>';

  window.VillageArt = {art,names,heart,sprig,flowers,wreath,check,diagram,home};
})();
