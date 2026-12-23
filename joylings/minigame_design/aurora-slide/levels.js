// # 是松樹，* 是小屋，F／P／B 依序是聖誕老公公、企鵝和北極熊。
// 每兩個字元記錄一步，數字按這一關出現的角色依序從 0 編號，URDL 表示上右下左。
(function () {
  'use strict';
  const levels = [
    {
      minimum: 2, limit: 4, answer: '0R0U',
      grid: [
        '..#.#.',
        '....*.',
        '#..#..',
        '..#...',
        '.F...#',
        '...#..'
      ]
    },
    {
      minimum: 3, limit: 5, answer: '0U0L0D',
      grid: [
        '.#....',
        '.#.#..',
        '..*.#F',
        '..#...',
        '#.....',
        '.....#'
      ]
    },
    {
      minimum: 4, limit: 6, answer: '0D0L0U0R',
      grid: [
        '..#....',
        '.#.*#..',
        '.#..#.F',
        '.......',
        '....##.',
        '.....#.',
        '.#.....'
      ]
    },
    {
      minimum: 5, limit: 7, answer: '0U0L0D1L0U',
      grid: [
        '..#...P',
        '...*...',
        '.......',
        '#....#.',
        '..##...',
        '..#..##',
        '...#F..'
      ]
    },
    {
      minimum: 6, limit: 8, answer: '0U1L1D1L1D0D',
      grid: [
        '.......P',
        '.#..F...',
        '...#..#.',
        '#....#.#',
        '..#.....',
        '.#...#..',
        '....*...',
        '#.#.....'
      ]
    },
    {
      minimum: 7, limit: 8, answer: '1D1L0D1R0U0L0D',
      grid: [
        '..#.#..#',
        '..#...F.',
        '........',
        '..#.....',
        '.#.##...',
        '...#.*.P',
        '........',
        '#.....##'
      ]
    },
    {
      firstRole: 'B',
      minimum: 3, limit: 5, answer: '1D1D0R',
      grid: [
        '..#.#.',
        '....B#',
        '#..#..',
        'F..*..',
        '#.....',
        '.#...#'
      ]
    },
    {
      firstRole: 'B',
      minimum: 4, limit: 6, answer: '1D1R0R0D',
      grid: [
        '.#.....',
        '#...B#.',
        'F......',
        '#......',
        '......#',
        '.#..*..',
        '....#..'
      ]
    },
    {
      firstRole: 'P',
      minimum: 4, limit: 6, answer: '1D0R2R0U',
      otherAnswers: ['2R1D0R0U', '1D2R0R0U'],
      grid: [
        '.#....#',
        '..#B...',
        '....*..',
        '.#...P#',
        '#.#....',
        'F......',
        '#....#.'
      ]
    },
    {
      firstRole: 'P',
      minimum: 10, limit: 11, answer: '1U1R0R0D0L2U0R0D2L0U',
      grid: [
        '....F...',
        '.##.##.#',
        '#..#...#',
        '.#....P.',
        '...*B.#.',
        '........',
        '#..##...',
        '....#...'
      ]
    }
  ];
  if (typeof module !== 'undefined') module.exports = levels;
  else window.AuroraLevels = levels;
})();
