// 所有圖形共用同一份定義，從本機直接開啟也能顯示。
(() => {
  const icons = {
    sound: '<path d="M3 9h4l5-5v16l-5-5H3zm13-1q4 4 0 8m3-11q7 7 0 14"/>',
    quiet: '<path d="M3 9h4l5-5v16l-5-5H3zm13 0 6 6m-6 0 6-6"/>',
    help: '<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3.1 3.1 0 1 1 4.4 2.8Q12 12.4 12 14m0 3v.1"/>',
    undo: '<path d="m9 4-6 6 6 6M3 10h11a6 6 0 0 1 0 12h-3"/>',
    reset: '<path d="M4 4v6h6M4 10a8.4 8.4 0 1 1 .7 6"/>',
    menu: '<g fill="currentColor" stroke="none"><circle cx="4" cy="12" r="2.25"/><circle cx="12" cy="12" r="2.25"/><circle cx="20" cy="12" r="2.25"/></g>',
    grid: '<path fill="currentColor" stroke="none" d="M2 2h8.5v8.5H2zm11.5 0H22v8.5h-8.5zM2 13.5h8.5V22H2zm11.5 0H22V22h-8.5z"/>',
    close: '<path d="m5 5 14 14M19 5 5 19"/>',
    go: '<path d="M3 12q7-.5 17 0M13 4.5l7.5 7.5-7.5 7.5" stroke-width="3.1"/>',
    check: '<path d="m3 12 6 6L21 5"/>',
    lock: '<path d="M7 10V7a5 5 0 0 1 10 0v3"/><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M12 15v2"/>',
    minus: '<path d="M4 12h16"/>',
    plus: '<path d="M4 12h16M12 4v16"/>'
  };
  const defs = Object.entries(icons).map(([id, body]) =>
    '<symbol id="i-'+id+'" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">'+body+'</g></symbol>'
  ).join('');
  const art = `
  <defs>
    <path id="star-shape" d="M0-12 3-4 12-3 5 3 7 11 0 7-8 11-6 2-12-3-4-4Z" fill="#ffcf55"/>
    <g id="parcel" stroke-linejoin="round" stroke-linecap="round" stroke="#141e2c" stroke-width="2.4">
      <path d="M-16 2l1 22 30-1 1-21" fill="#1d937e"/>
      <path d="M-18 1l36-1v8l-36 1Z" fill="#4db9a4"/>
      <path d="M-3 1C-25-1-10-19 0 0 9-21 24-2 2 1L4 23H-3Z" fill="#ffbd40" stroke-width="2"/>
      <path d="M-1 1l2 21m-3-22-7-5M1 0l7-6" fill="none" stroke="#ffdf79" stroke-width="1.4"/>
    </g>
    <g id="comic-eye">
      <path d="M-5 1C-6-10 4-11 5-2 7 10-4 11-5 1" fill="#fffef6" stroke="#101923" stroke-width="1.35"/>
      <ellipse cx="1.5" rx="1.9" ry="4.1" fill="#0d161e" stroke="none"/>
    </g>
  </defs>
  <symbol id="i-star" viewBox="-14 -14 28 28">
    <use href="#star-shape" stroke="#342324" stroke-width="2" stroke-linejoin="round"/>
  </symbol>
  <symbol id="i-gift" viewBox="-22 -15 44 44">
    <use href="#parcel" transform="rotate(-5)"/>
  </symbol>
  <symbol id="i-ice" viewBox="0 0 98 80">
    <path d="M10 59Q17 58 34 59M38 59h8M24 65h13" stroke="#7daaba" stroke-width="1.5" fill="none" stroke-linecap="round"/>
    <path d="M55 22l18-11h10L61 22Zm17 1 11-7-6 7Z" fill="#f4ffff"/>
  </symbol>
  <symbol id="i-santa" viewBox="0 0 164 134">
    <ellipse cx="82" cy="124" rx="67" ry="6" fill="#315573" opacity=".24"/>
    <g stroke="#141b27" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round">
      <path d="M46 103l-5 17h-9l5-17m77 0 7 17h-9l-6-17" fill="#8e4228"/>
      <path d="M17 118l111-1q20 0 23-14 6-4 7 1-2 19-28 20l-112 1q-6-3-1-7Z" fill="#ffbf44"/>
      <path d="M13 53Q34 37 65 41L59 70 12 67Z" fill="#8d4626"/>
      <g transform="translate(48 22) rotate(12)">
        <path d="M-12 3h26v26h-26Z" fill="#ec473a"/>
        <path d="M-2 3C-22-1-4-12 1 2 8-13 20 2 3 3v24h-5z" fill="#ffd368" stroke-width="2"/>
      </g>
      <use href="#parcel" transform="translate(24 32) rotate(-13)"/>
      <path d="M17 61Q9 58 10 49Q25 54 56 43L53 56C79 64 72 91 56 98L17 94C-3 88 2 67 17 61Z" fill="#d48131"/>
      <path d="M19 62Q-3 83 20 87Q42 91 47 59" fill="#eba348" stroke="none"/>
      <path d="M16 61Q34 61 54 54m-30 7-5 6m19-9 4 7" fill="none" stroke-width="2.2"/>
      <path d="M48 91Q51 59 84 56T132 91L123 99H58Z" fill="#db382b"/>
      <path d="M46 55Q67 47 76 91" stroke-width="8" fill="none"/>
      <path d="M46 55Q67 47 76 91" stroke-width="3.6" fill="none" stroke="#ffc75a"/>
      <path d="M69 44C55 42 54 59 64 62Q59 78 81 78C81 87 95 85 96 91Q119 91 120 78Q137 74 128 53L115 32 75 32Z" fill="#fffaea"/>
      <path d="M66 60Q67 75 84 73Q86 81 101 82L99 86Q117 82 117 78Q114 89 97 89Q95 84 82 81L80 76Q63 77 66 60" stroke="none" fill="#cadce5"/>
      <path d="M76 33C67 44 74 63 97 63Q128 69 123 41L115 26Z" fill="#ffc491" stroke-width="2.1"/>
      <path d="M55 27C67 3 90-1 110 10Q121 14 122 38L68 41 75 23 60 33Z" fill="#e63829"/>
      <path d="M73 25Q82 14 90 17Q81 18 80 30L72 34Z" fill="#aa2428" stroke="none"/>
      <path d="M74 23l6-4" fill="none" stroke-width="1.9"/>
      <path d="M47 25Q45 18 54 18 60 14 65 21 73 25 68 32 63 38 58 35 49 39 46 32T47 25" fill="#fff8e8"/>
      <path d="M67 43Q60 33 71 29Q99 18 123 28Q129 30 126 41C110 36 92 36 71 45Z" fill="#fff7de"/>
      <path d="M81 46q3-6 10-4m17-2q6-2 9 2" stroke-width="2" fill="none"/>
      <use href="#comic-eye" transform="translate(89 52) rotate(-7)"/>
      <use href="#comic-eye" transform="translate(113 50) rotate(-6)"/>
      <path d="M94 66Q102 81 112 65" fill="#942d2c" stroke-width="2"/>
      <path d="M104 59C94 53 89 66 78 61Q86 75 104 65Q121 73 126 60Q119 63 111 58Z" fill="#fffcf1" stroke-width="1.9"/>
      <path d="M97 59Q96 54 104 53C116 51 116 63 106 63Q99 64 97 59Z" fill="#fc8060" stroke-width="2"/>
      <path d="M62 84C49 85 45 66 56 66Q63 65 65 72 73 65 76 72 78 78 72 82Z" fill="#226359"/>
      <path d="M57 84l15-6 4 9-13 4Z" fill="#fffaeb"/>
      <path d="M9 81C31 79 59 96 104 94Q128 94 136 78C146 59 166 76 153 84L148 85C145 107 134 112 103 112L44 111Q17 111 9 81Z" fill="#db3528"/>
      <path d="M20 96Q29 107 49 107H119L125 103Q79 107 20 96Z" fill="#9e3031" stroke="none"/>
      <path d="M10 84C41 88 65 99 109 97Q130 97 140 80Q144 72 150 79" stroke="#ffbe43" stroke-width="4" fill="none"/>
      <use href="#star-shape" transform="translate(85 98) rotate(6) scale(.91)" stroke-width="2"/>
    </g>
  </symbol>
  <symbol id="i-penguin" viewBox="0 0 116 116">
    <ellipse cx="57" cy="108" rx="43" ry="5" fill="#295478" opacity=".25"/>
    <g stroke="#111d2a" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round">
      <path d="M28 89C5 83 7 98 24 105Q33 108 45 97M64 97Q76 117 98 105C107 98 88 90 75 88" fill="#ed8f34"/>
      <path d="M30 63C13 60 3 77 5 86Q10 94 26 82M84 68Q116 64 111 49Q105 42 86 54" fill="#1e374b"/>
      <path d="M84 33C61 9 23 25 24 53C25 69 9 87 29 96C43 104 74 104 87 91Q97 80 94 57Q96 43 84 33Z" fill="#21394a"/>
      <path d="M52 46C61 28 87 33 90 53C92 63 82 68 84 75C96 101 43 108 35 89Q31 83 38 70C23 48 40 32 52 46" fill="#fff7dc" stroke="none"/>
      <path d="M49 64Q23 48 19 60L7 68 18 70 13 79Q27 73 34 79Z" fill="#f9b13b"/>
      <path d="M19 61l-1 13m7-16 1 15" stroke="#d65732" stroke-width="3.7" fill="none"/>
      <path d="M29 57Q51 75 90 60L93 69Q60 88 25 67Z" fill="#f7b63e"/>
      <path d="M40 65l-3 8m11-6-2 9m38-13 2 9" stroke="#d85531" stroke-width="3.5"/>
      <path d="M42 41q4-5 9-2m17-3q4-3 8 1" fill="none" stroke-width="1.9"/>
      <use href="#comic-eye" x="49" y="50"/>
      <use href="#comic-eye" x="74" y="47"/>
      <path d="M57 54Q64 47 76 53Q76 57 65 62Q59 61 57 54Z" fill="#ff993c" stroke-width="2.1"/>
      <path d="M22 32C32 20 34 1 57 5Q76 7 85 28L29 43Z" fill="#e94130"/>
      <path d="M25 31Q35 26 43 15Q41 24 37 28Z" stroke="none" fill="#b92c29"/>
      <path d="M23 34Q16 32 20 25 18 19 11 22 4 20 4 29 0 36 10 39 18 43 23 34" fill="#fff6de"/>
      <path d="M24 47Q15 41 23 33C35 25 64 16 84 21Q94 23 91 35C69 30 42 36 24 47Z" fill="#fff9e6"/>
      <path d="M33 76Q26 88 40 91M99 55l-5 4" fill="none" stroke-width="1.7"/>
    </g>
  </symbol>
  <symbol id="i-bear" viewBox="0 0 118 118">
    <ellipse cx="61" cy="110" rx="43" ry="5" fill="#30597d" opacity=".24"/>
    <g fill="#fffaf0" stroke="#141d29" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.7">
      <path d="M35 62Q16 83 27 100Q31 105 31 106Q27 112 40 112Q55 112 56 104Q64 101 68 104Q64 114 91 110Q100 109 92 98C102 83 93 73 84 63Z"/>
      <path d="M33 84Q30 102 64 97Q79 96 89 88Q90 98 82 102L78 108 68 108 68 103 54 103 43 100Z" fill="#d1dfe5" stroke="none"/>
      <path d="M83 68Q101 71 105 89C106 101 93 100 85 87"/>
      <path d="M41 69Q33 80 19 75Q4 72 5 54Q6 42 16 44Q24 44 24 55L35 60"/>
      <path d="M10 54q6-5 9 1l-1 8-8-3z" stroke="none" fill="#dca295"/>
      <path d="M30 30C12 33 13 13 23 11Q35 7 40 19M76 19Q89 1 99 16Q109 28 92 32"/>
      <path d="M31 26Q18 21 26 16Q32 15 35 22M84 21Q93 12 95 21L91 28" fill="#e9ada0" stroke="none"/>
      <path d="M70 69Q63 85 51 88L61 99Q80 90 80 68" fill="#df402f"/>
      <path d="M62 82l10 5m-15-1 9 7" fill="none" stroke="#ffe9b6" stroke-width="3.5"/>
      <path d="M94 56C102 74 82 80 60 79C43 79 25 73 26 64L32 56Z" fill="#df402f"/>
      <path d="M35 64l-2 6m10-5-2 10m47-10 2 7m-11-4 3 9" stroke="#ffe6ac" stroke-width="4.2"/>
      <path d="M32 22C41 9 82 6 92 26C97 35 96 37 100 45Q105 70 63 70C32 71 18 62 23 43Q24 31 32 22Z"/>
      <path d="M26 49Q28 61 57 65Q84 69 96 56Q91 68 64 68Q26 69 26 49" fill="#d1dfe5" stroke="none"/>
      <path d="M38 34Q43 29 48 31M72 30Q78 29 81 34" fill="none" stroke-width="2"/>
      <g fill="#141d29" stroke="none">
        <ellipse cx="44" cy="42" rx="2.9" ry="5.2"/><ellipse cx="76" cy="41" rx="2.7" ry="5"/>
      </g>
      <path d="M46 55C45 41 74 38 78 53Q79 65 63 65Q46 65 46 55" fill="#f6e6cb" stroke="none"/>
      <path d="M53 48Q57 43 70 46Q75 49 63 54Q54 54 53 48" fill="#141d29" stroke-width="1.5"/>
      <path d="M62 53v4q-5 5-9 0m9 0q4 6 9-1M35 102l-2 5m9-4-1 5m36-4v3m6-4 1 4" stroke-width="2" fill="none"/>
      <path d="M32 49l3-2m0 6 5-4m42 3 3-4m2 5 3-4" stroke="#e18d73" fill="none" stroke-width="2.3"/>
      <path d="M41 13C39 4 52 8 57 13Q65 4 72 8L70 14 74 16Q64 21 56 18Q42 24 38 19L42 16Z" fill="#17836c" stroke-width="2"/>
      <circle cx="55" cy="16" r="4.9" fill="#eb4532" stroke-width="1.8"/>
    </g>
  </symbol>
  <symbol id="i-tree" viewBox="0 0 104 114">
    <ellipse cx="54" cy="103" rx="46" ry="8" fill="#44708b" opacity=".23"/>
    <g stroke="#172231" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M43 84L41 105Q41 109 61 106L59 85Z" fill="#9f5c40"/>
      <path d="M35 39C30 61 21 73 5 88Q9 96 26 94Q23 101 40 99L49 96Q53 104 70 98L72 94Q91 99 98 92C88 80 73 60 68 43Z" fill="#15575a"/>
      <path d="M21 72L10 86Q11 91 31 86Q35 94 53 86Q63 92 70 85Q91 90 93 87L80 71" fill="#347f72" stroke="none"/>
      <path d="M33 51Q30 62 12 78C2 88 24 87 29 80Q35 89 47 81Q63 88 70 80Q89 89 93 81Q76 66 70 47Z" fill="#e3f0f1" stroke-width="2.1"/>
      <path d="M38 30C37 42 23 54 16 65Q25 70 39 66Q45 74 59 68Q70 73 83 68Q92 65 86 61Q71 47 65 27Z" fill="#237367"/>
      <path d="M38 26C37 35 29 46 23 51Q15 64 34 58Q43 65 52 56Q66 64 72 56Q86 63 82 52Q65 38 61 24Z" fill="#eaf3f1" stroke-width="2.2"/>
      <path d="M52 5Q47 19 28 39Q29 45 43 43Q54 50 63 42Q73 46 78 42Q63 25 57 9Z" fill="#247966"/>
      <path d="M49 9C45 21 38 23 36 31Q39 36 46 32Q52 40 58 31Q73 38 67 28Q59 17 58 10Q55 2 49 9Z" fill="#fff9e9" stroke-width="2"/>
      <path d="M32 47Q65 48 77 59M23 73Q55 79 78 67" fill="none" stroke="#ebc470" stroke-width="1.8"/>
      <g stroke-width="1.8">
        <circle cx="39" cy="48" r="4.6" fill="#ef4534"/><circle cx="64" cy="52" r="4.5" fill="#ffcb42"/>
        <circle cx="30" cy="75" r="4.3" fill="#ffc446"/><circle cx="58" cy="74" r="4.6" fill="#f04b39"/>
        <circle cx="77" cy="68" r="3.8" fill="#ffd34d"/>
      </g>
    </g>
  </symbol>
  <symbol id="i-house" viewBox="0 0 134 118">
    <ellipse cx="68" cy="107" rx="60" ry="7" fill="#815432" opacity=".23"/>
    <g stroke="#251f26" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M94 39V12L110 13L109 54Z" fill="#a24833"/>
      <path d="M91 16Q86 5 96 6Q102 2 108 6Q116 5 113 17L106 15Q100 19 91 16" fill="#fff9ec"/>
      <path d="M15 56L67 14L117 53L116 103L16 105Z" fill="#c74232"/>
      <path d="M23 65v32m9-7v12m14-40v41m40-41v40m15-10v10m9-40v39M55 38v15m22-16v15" fill="none" stroke="#8d322b" stroke-width="2"/>
      <path d="M15 65L8 57L63 8Q67 4 72 9L128 57L121 65L68 24Z" fill="#803e2c"/>
      <path d="M5 60Q0 52 11 44Q31 31 48 15Q67-2 78 9Q101 29 120 41Q134 49 129 59Q122 65 117 56Q109 59 104 48Q95 50 90 40L68 22Q56 34 49 33Q46 43 34 43Q27 56 19 52Q12 63 5 60Z" fill="#fff9ec"/>
      <path d="M51 105V76Q52 61 68 62Q83 62 83 76V104Z" fill="#166455"/>
      <path d="M55 101V77Q55 65 68 66" fill="none" stroke="#63b297" stroke-width="3"/>
      <circle cx="76" cy="91" r="2.7" fill="#ffc442" stroke-width="1.8"/>
      <path d="M26 67h17v23H26ZM92 66H109V89H92Z" fill="#ffce54"/>
      <path d="M25 77h18m-9-10v22M91 76h18m-9-10v22" fill="none" stroke-width="2.1"/>
      <path d="M25 57q15 11 29-2m26 0q15 8 29 0" fill="none" stroke-width="1.9"/>
      <circle cx="67" cy="45" r="10.6" fill="#ffdf7c"/>
      <path d="M67 35V55M57 45H77" fill="none" stroke-width="2.2"/>
      <g fill="#ffe779" stroke-width="1.5">
        <circle cx="30" cy="59" r="3.3"/><circle cx="42" cy="60" r="3"/><circle cx="53" cy="56" r="3"/>
        <circle cx="82" cy="56" r="3"/><circle cx="94" cy="59" r="3.3"/><circle cx="106" cy="56" r="3.2"/>
      </g>
      <circle cx="67" cy="78" r="8" stroke="#113b36" fill="none" stroke-width="8"/>
      <circle cx="67" cy="78" r="8" stroke="#36a477" fill="none" stroke-width="5"/>
      <path d="M67 71Q51 61 58 75L67 73Q80 79 76 66Z" fill="#f54431" stroke-width="1.7"/>
      <path d="M6 105Q7 94 20 95Q34 87 46 102Q56 104 51 109L12 109Q4 110 6 105M84 105Q89 95 99 96Q110 85 121 98Q134 101 126 108H85Z" fill="#fff9ed"/>
      <path d="M49 104H86L88 111H46Z" fill="#d89452"/>
    </g>
  </symbol>`;
  document.body.insertAdjacentHTML('afterbegin',
    '<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden">' +
    defs + art + '</svg>');
})();
