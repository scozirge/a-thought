// 山林色塊動物頭像。使用和原畫相同的墨綠、橘黃、奶油白，保留手繪的不對稱線條。
const ink='#204d2b', grass='#328455', sun='#fac75e', orange='#f47733', paper='#fffaf0'
const cocoa='#995439', peach='#ffac8e', honey='#ffe294', sage='#b6db8b'
const shape=(d,c)=>`<path d="${d}" fill="${c}"/>`
const brush=(d,c=ink,w=4.2)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`
const oval=(x,y,rx,ry,c)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}"/>`
const dot=(x,y,r,c=ink)=>oval(x,y,r,r,c)
const spots=(x,y,gap,r,c)=>dot(x-gap,y,r,c)+dot(x+gap,y-1,r,c)
const tongue=(x,y)=>`<g transform="translate(${x} ${y})">`+
  shape('M-7 0Q-8 17 0 17Q8 17 7 0Z',peach)+brush('M-7 0Q-8 17 0 17Q8 17 7 0',ink,3.8)+'</g>'

module.exports={
  // 垂耳狗
  3:shape('M27 21C36 9 81 9 92 21C107 40 122 76 94 85Q58 96 22 85C-3 75 14 38 27 21Z',sun)+
    shape('M41 14C19 1 0 31 4 54Q11 69 24 54Q35 38 41 14ZM78 14C101 0 120 31 115 53Q108 69 95 53Q86 41 78 14Z',cocoa)+
    shape('M56 14Q61 9 65 14L70 48C100 64 78 87 60 86C40 87 21 65 52 48Z',paper)+
    brush('M32 46Q38 35 45 45M76 46Q83 35 89 45')+tongue(61,65)+
    shape('M51 53Q60 49 70 53Q73 59 61 64Q51 61 51 53Z',ink)+brush('M46 64Q51 73 61 63Q69 73 76 64'),
  // 青蛇，盤起的尾巴和分叉信子
  5:shape('M52 55C28 44 3 67 16 81C27 94 90 98 107 72Q117 55 110 48Q99 41 97 59Q95 70 75 69Z',ink)+
    shape('M43 47C51 66 38 77 32 83Q57 94 80 80L74 48Z',sage)+
    brush('M47 68L74 66M43 77L76 75',grass,3)+
    shape('M16 39C8 20 27 8 57 8C89 5 107 22 98 43C89 67 24 67 16 39Z',grass)+
    spots(57,30,24,8,paper)+spots(58,31,24,4)+brush('M47 45Q57 50 68 44',paper)+
    brush('M57 48Q55 59 64 62L71 62M64 62L66 69',orange,4.3)+
    shape('M48 13L57 9L66 13L57 22Z',sun),
  // 圓耳鼠
  9:dot(26,28,22,ink)+dot(93,27,22,ink)+dot(26,28,13,peach)+dot(93,27,13,peach)+
    shape('M18 56C23 17 88 7 101 55C109 82 79 93 59 93Q6 89 18 56Z',ink)+
    shape('M26 61C29 43 49 36 60 50C72 33 95 46 94 64C91 89 34 95 26 61Z',paper)+
    spots(60,58,18,4.6)+oval(60,69,7,5,orange)+brush('M60 74L60 79M51 77Q56 83 60 79Q65 84 70 77',ink,3.1)+
    brush('M21 62L7 58M21 70L6 75M99 61L113 56M98 70L114 74',ink,3.8),
  // 牛角與斑紋
  10:shape('M25 41Q-4 30 15 5Q16 20 39 20L82 21Q101 19 104 4Q124 30 91 42Z',sun)+
    shape('M34 30Q10 23 4 39Q18 56 35 41M86 29Q110 22 116 38Q103 55 86 40',ink)+
    shape('M27 28Q60 4 93 28Q116 84 61 92Q4 85 27 28Z',ink)+
    shape('M32 30Q51 13 74 21C64 30 82 55 94 44Q100 87 59 87Q20 83 32 30Z',paper)+
    oval(60,70,36,20,peach)+dot(41,43,5)+dot(81,39,5,paper)+
    brush('M49 64L47 69M70 64L72 69M54 79Q60 82 66 78'),
  // 老虎的額紋和八字鬍
  11:spots(60,25,33,18,orange)+spots(60,25,33,10,ink)+
    shape('M11 55C8 6 105 -5 109 54C114 104 4 105 11 55Z',orange)+
    shape('M41 16L46 31L37 19M55 13Q61 9 66 13L60 34ZM79 15L74 30L86 18M12 46L30 52L12 56M13 64L30 62L17 72M108 44L91 52L109 54M109 61L90 62L104 71',ink)+
    oval(60,73,27,17,paper)+brush('M32 39L48 46M88 38L72 46')+spots(60,49,19,4.6)+
    shape('M51 59Q59 55 69 59Q70 64 60 69Q50 65 51 59Z',ink)+
    brush('M46 72Q51 79 60 68Q69 80 74 72M21 71L7 77M99 71L112 76'),
  // 龍角、鬚、鱗冠
  12:brush('M44 32L26 8M34 19L18 19M77 32L92 7M85 18L102 17',sun,8)+
    shape('M33 32L11 24Q9 41 24 47L11 51L25 63L16 73L41 79L79 77L107 72L96 61L109 50L98 45Q112 38 111 25L88 31Q59 6 33 32Z',ink)+
    shape('M28 53C22 15 92 8 93 51L90 68Q56 93 31 66Z',grass)+
    shape('M42 22L56 4L63 13L76 5L71 24L58 34Z',orange)+
    brush('M35 37Q40 44 51 44M85 36Q80 44 69 44',paper,5)+spots(60,49,16,5,ink)+
    oval(60,72,31,19,sage)+brush('M50 64L48 67M69 64L71 67M48 78Q60 85 72 77')+
    brush('M36 69Q24 63 17 78Q9 89 5 75M84 69Q97 62 103 78Q110 88 115 74',orange,3.8),
  // 馬的鬃毛與長鼻
  13:shape('M26 35Q13 21 20 5Q33 4 43 20L75 21Q86 4 98 5Q105 19 92 35Q100 54 84 77Q65 96 35 78Q20 57 26 35Z',cocoa)+
    shape('M47 25L70 24L65 65L51 66Z',paper)+
    shape('M31 32Q29 12 74 8L64 17L90 20Q75 38 51 37L54 30Z',ink)+
    brush('M39 44L39 51M80 43L80 50',ink,5)+oval(59,71,31,21,sun)+
    spots(59,66,13,4.2)+brush('M47 79Q60 85 72 77',ink,3.7),
  // 羊毛和螺旋角
  14:shape('M28 66Q8 67 13 45Q5 25 30 22Q38 2 54 11Q67 0 80 16Q102 10 104 32Q119 47 104 65Q99 84 77 81Q59 104 41 82Q23 87 28 66Z',paper)+
    oval(60,57,36,33,ink)+
    brush('M25 59C5 68 -3 22 24 26C42 29 31 53 22 45M95 59C117 63 121 23 97 26C79 29 87 54 98 45',sun,10)+
    dot(44,27,14,paper)+dot(60,20,16,paper)+dot(76,27,13,paper)+
    brush('M37 51Q44 59 50 50M70 51Q77 59 83 50M53 72Q60 80 67 71',paper,4)+
    shape('M54 63Q60 60 66 63L60 69Z',peach),
  // 猴子的桃心臉
  15:spots(60,54,40,16,cocoa)+spots(60,54,40,9,sun)+
    shape('M20 54Q19 25 48 17L44 9L58 13L70 5L71 16C110 25 117 92 60 92Q17 93 20 54Z',cocoa)+
    shape('M60 39Q34 16 30 47Q28 59 36 61C17 92 103 94 85 60C104 29 76 18 60 39Z',honey)+
    dot(45,49,5)+brush('M70 50Q75 42 81 49M53 67Q63 76 74 63')+spots(60,57,3.5,2.1),
  // 公雞冠與喙
  16:shape('M35 35C9 25 31 3 46 20C39 -3 73 0 65 20C81 1 103 21 81 35Z',orange)+
    shape('M17 73Q12 10 75 27Q101 32 103 68L94 82L22 82Z',sun)+
    shape('M26 58Q28 24 60 32C101 22 115 88 62 86Q20 88 26 58Z',paper)+
    brush('M34 44L49 49M85 43L72 49')+spots(60,53,18,4)+
    shape('M59 66C28 79 58 106 60 84C67 104 89 80 59 66Z',orange)+
    shape('M43 62L60 55L77 62L59 77Z',sun)+brush('M45 63L60 66L75 62',ink,3.3)
}
