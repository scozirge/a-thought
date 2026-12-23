// 所有圖形共用同一份定義，從本機直接開啟也能顯示。
(() => {
  const icons = {
    sound: '<path d="M3 9h4l5-5v16l-5-5H3zm13-1q4 4 0 8m3-11q7 7 0 14"/>',
    quiet: '<path d="M3 9h4l5-5v16l-5-5H3zm13 0 6 6m-6 0 6-6"/>',
    help: '<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3.1 3.1 0 1 1 4.4 2.8Q12 12.4 12 14m0 3v.1"/>',
    undo: '<path d="m9 4-6 6 6 6M3 10h11a6 6 0 0 1 0 12h-3"/>',
    reset: '<path d="M4 4v6h6M4 10a8.4 8.4 0 1 1 .7 6"/>',
    flag: '<path d="M5 21V3"/><path d="M5 4Q9 1 14 4T21 4V14Q18 17 13 14T5 14Z" fill="currentColor" stroke="none"/>',
    menu: '<g fill="currentColor" stroke="none"><circle cx="4" cy="12" r="2.25"/><circle cx="12" cy="12" r="2.25"/><circle cx="20" cy="12" r="2.25"/></g>',
    grid: '<path fill="currentColor" stroke="none" d="M2 2h8.5v8.5H2zm11.5 0H22v8.5h-8.5zM2 13.5h8.5V22H2zm11.5 0H22V22h-8.5z"/>',
    close: '<path d="m5 5 14 14M19 5 5 19"/>',
    go: '<path d="M3.5 12h17M13 4.5l7.5 7.5-7.5 7.5"/>',
    check: '<path d="m3 12 6 6L21 5"/>',
    minus: '<path d="M4 12h16"/>',
    plus: '<path d="M4 12h16M12 4v16"/>'
  };
  const defs = Object.entries(icons).map(([id, body]) =>
    '<symbol id="i-'+id+'" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">'+body+'</g></symbol>'
  ).join('');
  const art = `
  <defs>
    <g id="eye" fill="#302634" stroke="none"><ellipse rx="4.3" ry="5.7"/><circle cx="-1" cy="-2" r="1.45" fill="#fff"/></g>
    <g id="cheeks" fill="#ff9b89" stroke="none"><ellipse cx="23" cy="55" rx="6.3" ry="3.6"/><ellipse cx="77" cy="55" rx="6.3" ry="3.6"/></g>
    <g id="smile" stroke="#653548" stroke-width="2.4" stroke-linecap="round" fill="none">
      <path d="M43 58q3 4 7-1 4 5 7 1M50 57v-3"/><path d="M46 53q0-2 4-2t4 2l-4 3Z" fill="#653548"/>
    </g>
    <g id="gift" stroke-linejoin="round">
      <path d="M0 2Q-14-14-15-4T0 2Q14-14 15-4T0 2" stroke="#ffbe40" stroke-width="4.5" fill="none"/>
      <rect x="-16" y="2" width="32" height="27" rx="3" fill="#239777"/>
      <rect x="-18" y="2" width="36" height="9" rx="3" fill="#44c39a"/>
      <path d="M-3 2h6v27h-6Z" fill="#ffdc66"/>
    </g>
    <path id="crown" d="M50 10L62 34L90 36L70 56L75 85L50 72L25 85L30 56L10 36L38 34Z"/>
  </defs>
  <symbol id="i-star" viewBox="0 0 100 100">
    <use href="#crown" fill="#ffcf49" stroke="#cf801f" stroke-width="7" stroke-linejoin="round"/>
  </symbol>
  <symbol id="i-santa" viewBox="0 0 144 120">
    <g stroke-linejoin="round" stroke-linecap="round">
      <path d="M26 100Q5 99 6 51Q17 52 20 47L14 37L26 29L35 39Q37 18 49 21Q61 1 76 4Q105 5 112 34L110 58L106 66L123 55Q139 58 133 71Q130 87 126 94Q140 85 140 102L124 115H21Z" fill="#fff" stroke="#fff" stroke-width="5"/>
      <path d="M39 91L33 109M101 91L107 109M17 109H119Q136 109 136 96" fill="none" stroke="#91492c" stroke-width="9"/>
      <path d="M39 91L33 108M101 91L107 108M17 108H119Q136 108 136 96" fill="none" stroke="#ffc044" stroke-width="5"/>
      <use href="#gift" transform="translate(27 40) rotate(-14) scale(.94)"/>
      <path d="M26 72L34 48H59L68 79" fill="#ffb62f" stroke="#ae5120" stroke-width="2.8"/>
      <path d="M46 49L47 68" stroke="#fff4cb" stroke-width="6"/>
      <path d="M39 80Q38 56 59 51Q92 43 105 80" fill="#d8293d" stroke="#8b2734" stroke-width="3"/>
      <path d="M48 39Q37 48 50 57Q48 70 64 71Q75 88 91 74Q108 76 109 58Q121 46 105 32Z" fill="#fffdf4" stroke="#a44e3b" stroke-width="2.6"/>
      <path d="M55 32Q48 59 81 61Q109 60 105 33Z" fill="#ffc291"/>
      <path d="M44 27Q55 3 78 5Q99 6 108 32L52 35L57 23Z" fill="#f14548" stroke="#932d33" stroke-width="3"/>
      <path d="M55 31L61 21" stroke="#d62d40" stroke-width="4"/>
      <circle cx="42" cy="26" r="7.5" fill="#fffdf2" stroke="#bd6a49" stroke-width="2"/>
      <path d="M52 29Q73 21 104 27Q115 30 109 40Q78 35 53 41Q44 37 52 29" fill="#fffdf4" stroke="#b85738" stroke-width="2.6"/>
      <ellipse cx="65" cy="52" rx="6" ry="3.5" fill="#fc8680"/>
      <ellipse cx="101" cy="51" rx="4" ry="3" fill="#fc8680"/>
      <use href="#eye" transform="translate(72 46) scale(.74)"/><use href="#eye" transform="translate(96 45) scale(.74)"/>
      <path d="M78 59Q88 70 94 58" fill="#9b3834" stroke="#9b3834" stroke-width="2"/>
      <path d="M86 55Q74 49 66 59Q76 65 86 58Q99 63 105 57Q95 49 86 55" fill="#fffdf4"/>
      <ellipse cx="86" cy="53" rx="6.3" ry="4.6" fill="#f87356"/>
      <path d="M8 57Q21 54 35 62Q59 80 83 80H97Q110 80 115 65Q117 54 126 57Q136 61 130 70Q126 98 105 99H39Q9 99 8 57Z" fill="#e2343f" stroke="#842d34" stroke-width="3.5"/>
      <path d="M10 56Q27 55 35 63Q53 78 82 79H97Q113 79 116 65Q119 52 129 60Q132 63 129 67" fill="none" stroke="#ffcc57" stroke-width="6"/>
      <path d="M24 76Q27 88 41 90H79" fill="none" stroke="#ff7771" stroke-width="4"/>
      <use href="#crown" transform="translate(31 68) scale(.23)" fill="#fff198"/>
    </g>
  </symbol>
  <symbol id="i-house" viewBox="0 0 132 116">
    <g stroke-linecap="round" stroke-linejoin="round">
      <path d="M15 104V61L4 57L8 48L61 9L72 10L88 24V11H109V42L127 54L122 62H115V105Z" fill="#fff" stroke="#fff" stroke-width="6"/>
      <path d="M87 38V13H107V49" fill="#b94e3d" stroke="#783c33" stroke-width="3"/>
      <rect x="83" y="9" width="28" height="10" rx="4" fill="#fff" stroke="#b57d63" stroke-width="2.5"/>
      <path d="M16 52L66 17L116 52V100Q116 105 111 105H20Q16 105 16 100Z" fill="#ffce83" stroke="#834731" stroke-width="3.6"/>
      <path d="M18 62H114M18 81H114M19 98H114" stroke="#e9a35b" stroke-width="3"/>
      <path d="M15 59L66 23L117 59" fill="none" stroke="#ad5d32" stroke-width="9"/>
      <path d="M11 60Q3 60 6 51L60 10Q66 5 72 10L126 51Q129 58 120 60L66 23Z" fill="#e44645" stroke="#8e3835" stroke-width="3"/>
      <path d="M7 49L58 10Q66 3 74 10L125 49Q127 55 120 53L111 46Q104 52 101 40L66 15L40 35Q36 46 30 42L13 54Q5 57 7 49" fill="#fffdfa" stroke="#f2ac7a" stroke-width="1.6"/>
      <g stroke="#884835" stroke-width="3">
        <circle cx="66" cy="43" r="9" fill="#fff6b1"/>
        <rect x="26" y="62" width="23" height="23" rx="3" fill="#fff8b5"/>
        <rect x="87" y="62" width="19" height="23" rx="3" fill="#fff8b5"/>
        <path d="M56 104V70Q68 56 80 70V104" fill="#177c65"/>
      </g>
      <path d="M37.5 63V84M27 73H48M96.5 63V84M88 73H105M66 35V51M58 43H74" stroke="#d2863c" stroke-width="2.7"/>
      <circle cx="68" cy="75" r="5.7" fill="none" stroke="#bedd76" stroke-width="3.4"/>
      <path d="M63 68L73 72V68L63 72Z" stroke="#e23a43" stroke-width="2"/>
      <circle cx="75" cy="89" r="2.3" fill="#ffda66"/>
      <path d="M11 104Q21 96 34 102Q46 98 53 104M80 104Q96 97 100 103Q114 97 122 104" fill="#fff" stroke="#fff" stroke-width="8"/>
      <path d="M54 105H81" stroke="#8e5241" stroke-width="5"/>
    </g>
  </symbol>
  <symbol id="i-tree" viewBox="0 0 100 110">
    <g stroke-linejoin="round">
      <rect x="42" y="77" width="16" height="26" rx="4" fill="#967157"/>
      <path d="M50 14L10 84Q7 93 50 93T90 84Z" fill="#337965"/>
      <path d="M50 18L13 79Q25 84 32 78Q43 90 55 80Q65 87 72 78Q82 81 87 79Z" fill="#fffef9"/>
      <path d="M50 11L17 66Q13 74 50 74T83 66Z" fill="#398d75"/>
      <path d="M50 10L20 59Q30 62 34 58Q42 68 50 61Q61 67 66 58Q74 62 80 59Z" fill="#fffef9"/>
      <path d="M46 12Q50 4 54 12L74 45Q76 52 50 52T26 45Z" fill="#52a48a"/>
      <path d="M45 11Q50 2 55 11L72 39Q64 43 59 38Q50 48 41 38Q34 43 28 39Z" fill="#fffef9"/>
    </g>
  </symbol>
  <symbol id="i-penguin" viewBox="0 0 100 100">
    <g stroke-linejoin="round" stroke-width="3">
      <path d="M25 90Q17 96 37 96L46 91M75 90Q83 96 63 96L54 91" stroke="#a64e1c" fill="#ffba32"/>
      <path d="M25 51Q17 49 8 72Q7 84 23 74Q25 95 50 93Q75 95 77 74Q93 84 92 72Q83 49 75 51" fill="#244584" stroke="#182d69"/>
      <ellipse cx="50" cy="80" rx="19" ry="11" fill="#e2f6ff"/>
      <path d="M22 63H78L74 72L82 81L72 85L64 73Q43 79 23 71Z" fill="#fa4b51" stroke="#872040"/>
      <path d="M14 46Q13 20 37 14L36 6L47 11L58 4L57 13Q86 17 86 48Q86 68 50 68Q14 68 14 46Z" fill="#346896" stroke="#102b69"/>
      <path d="M19 49Q21 20 41 30L50 36L59 30Q79 20 81 49Q82 65 50 66Q18 65 19 49" fill="#fffdf0"/>
      <path d="M14 44Q12 10 49 11Q88 11 86 44" fill="none" stroke="#a32638" stroke-width="5"/>
      <g fill="#f45958" stroke="#8e2937"><rect x="6" y="35" width="14" height="22" rx="7"/><rect x="80" y="35" width="14" height="22" rx="7"/></g>
      <use href="#eye" x="34" y="45"/><use href="#eye" x="66" y="45"/>
      <use href="#cheeks" transform="translate(5 0) scale(.9 1)"/>
      <path d="M41 54Q50 46 59 54L50 60Z" fill="#ffca31" stroke="#b15a19" stroke-width="1.9"/>
    </g>
  </symbol>
  <symbol id="i-bear" viewBox="0 0 100 100">
    <g stroke="#34476b" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">
      <path d="M23 54Q9 73 18 85Q24 93 50 93T82 85Q91 73 77 54" fill="#dbeaf7"/>
      <path d="M22 54Q48 60 76 53L77 68L86 82L72 88L62 73Q40 78 21 70Z" fill="#ea4742" stroke="#a3303a"/>
      <path d="M24 63Q48 70 74 61M71 80L79 76" fill="none" stroke="#ffd972" stroke-width="4"/>
      <path d="M22 30C1 25 10 -1 28 7Q34 10 35 16M78 30C99 25 90 -1 72 7Q66 10 65 16" fill="#fffcf1"/>
      <g fill="#ffa99b" stroke="none"><circle cx="22" cy="17" r="6"/><circle cx="78" cy="17" r="6"/></g>
      <path d="M11 44Q12 10 50 10T89 44Q91 66 50 66T11 44Z" fill="#fffdf6"/>
      <use href="#eye" x="32" y="37"/><use href="#eye" x="68" y="37"/>
      <use href="#cheeks" y="-9"/>
      <ellipse cx="50" cy="49" rx="15" ry="12" fill="#dce9f1" stroke="none"/>
      <path d="M43 44C43 40 57 40 57 44Q50 54 43 44Z" fill="#273449" stroke="#273449" stroke-width="2.8"/>
      <path d="M50 49V52M43 52Q47 57 50 52Q53 57 57 52" fill="none" stroke-width="2.6"/>
      <g fill="#fffdf6">
        <rect x="17" y="74" width="25" height="21" rx="10"/>
        <rect x="58" y="74" width="25" height="21" rx="10"/>
      </g>
      <path d="M26 90v4M33 90v4M67 90v4M74 90v4" stroke-width="2.6"/>
    </g>
  </symbol>
  <symbol id="i-rabbit" viewBox="0 0 100 100">
    <g stroke="#64438b" stroke-width="3" stroke-linejoin="round">
      <path d="M29 69Q14 89 32 92Q37 95 47 91H53Q64 95 68 92Q86 89 71 69Z" fill="#fbfcff"/>
      <path d="M25 62H75L72 76L84 84L75 91L61 80Q43 84 28 78Z" fill="#58b8f5" stroke="#355292"/>
      <path d="M26 35Q8 4 24 4Q36 2 42 29H58Q63 2 76 4Q92 5 74 35Q87 45 85 58Q81 74 50 74Q19 74 15 58Q13 45 26 35Z" fill="#fff"/>
      <path d="M30 31Q19 11 25 11Q30 9 36 29M70 31Q81 11 75 11Q70 9 64 29" fill="#f394b7" stroke="none"/>
      <use href="#eye" x="34" y="51"/><use href="#eye" x="66" y="51"/>
      <use href="#cheeks" transform="translate(5 5) scale(.9 1)"/>
      <use href="#smile" transform="translate(0 5)" stroke="none"/>
    </g>
  </symbol>`;
  document.body.insertAdjacentHTML('afterbegin',
    '<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden">' +
    defs + art + '</svg>');
})();
