(() => {
  'use strict';

  // 格子位置從左上角的 0 起算，逐排由左往右。eg 依 wish 的動物順序列出其中一組解。
  const levels = [
    // 1. 三隻動物，各找一個喜歡的景物。
    {
      n:3, land:{carrot:0,tree:2,pond:8},
      wish:{
        rabbit:['carrot'], bear:['tree'], frog:['pond']
      },
      eg:[1,5,7]
    },
    // 2. 一隻動物有兩個願望。兔子和熊都想靠近蘋果樹。
    {
      n:3, land:{carrot:0,tree:2,pond:7},
      wish:{
        rabbit:['carrot','tree'], bear:['tree'], frog:['pond']
      },
      eg:[1,5,4]
    },
    // 3. 貓加入。試著在胡蘿蔔和花朵之間找到能相鄰的兩格。
    {
      n:4, land:{carrot:5,tree:0,pond:15,flower:11},
      wish:{
        rabbit:['carrot','cat'], bear:['tree'], frog:['pond'],
        cat:['flower']
      },
      eg:[9,1,14,10]
    },
    // 4. 青蛙要同時當熊和貓的鄰居，貓還得挨著兔子。
    {
      n:4, land:{carrot:4,tree:7,pond:6},
      wish:{
        rabbit:['carrot','cat'], bear:['tree','frog'], frog:['pond'],
        cat:['frog']
      },
      eg:[5,3,2,1]
    },
    // 5. 狐狸加入。熊和青蛙都要靠近狐狸，貓要把兔子和熊連起來。
    {
      n:4, land:{carrot:1,tree:11,pond:14,flower:8},
      wish:{
        rabbit:['carrot','cat'], bear:['tree','fox'], frog:['pond','fox'],
        cat:['bear'], fox:['flower']
      },
      eg:[2,10,13,6,9]
    },
    // 6. 熊貓加入。先讓熊、熊貓、貓與狐狸圍成方塊，再找兔子和青蛙的位置。
    {
      n:4, land:{carrot:4,tree:10,pond:13,flower:3},
      wish:{
        rabbit:['carrot','cat'], bear:['tree','panda'], frog:['pond','panda'],
        cat:['fox'], fox:['flower','bear'], panda:['cat']
      },
      eg:[0,6,9,1,2,5]
    },
    // 7. 四隻動物要住在熊貓旁邊，得替牠預留四面都能蓋家的空地。
    {
      n:5, land:{carrot:10,tree:17,pond:2,flower:8},
      wish:{
        rabbit:['carrot','panda'], bear:['tree','cat'], frog:['pond','panda'],
        cat:['panda'], fox:['flower','bear'], panda:['fox']
      },
      eg:[5,12,1,11,7,6]
    },
    // 8. 小雞加入。熊一邊靠樹，另外三邊都要留給動物。
    {
      n:5, land:{carrot:18,tree:6,pond:4,flower:14},
      wish:{
        rabbit:['carrot','panda'], bear:['tree','cat'], frog:['pond','chick'],
        cat:['rabbit','fox'], fox:['flower'], panda:['bear'], chick:['bear']
      },
      eg:[13,7,3,8,9,12,2]
    },
    // 9. 先找青蛙、狐狸、熊貓、小雞能圍出的方塊，再檢查兩邊要接的鄰居。
    {
      n:5, land:{carrot:10,tree:2,pond:8,flower:17},
      wish:{
        rabbit:['carrot'], bear:['tree','chick'], frog:['pond'],
        cat:['panda','rabbit'], fox:['flower','frog'], panda:['fox'], chick:['frog','panda']
      },
      eg:[15,1,7,16,12,11,6]
    },
    // 10. 貓的三面要留給青蛙、熊貓與小雞，熊貓還要透過無尾熊接到兔子。
    {
      n:5, land:{carrot:13,tree:22,pond:11,flower:2},
      wish:{
        rabbit:['carrot','bear'], bear:['tree'], frog:['pond'], cat:['panda','frog'],
        fox:['flower','frog'], panda:['koala'], chick:['cat'], koala:['rabbit']
      },
      eg:[18,23,6,7,1,12,8,17]
    }
  ];

  if (typeof module !== 'undefined' && module.exports) module.exports = levels;
  else window.VillageLevels = levels;
})();
