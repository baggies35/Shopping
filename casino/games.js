// Maths settings for each game. k values are tuned by sim.js to hit the target return.
(function (G) {
  const lows = { A: [0, 0, 0, .25, .5, .75, 1.25], K: [0, 0, 0, .25, .4, .6, 1], Q: [0, 0, 0, .2, .3, .5, .75], J: [0, 0, 0, .15, .25, .4, .6], T: [0, 0, 0, .1, .2, .3, .5] };
  const heightsStd = [[2, 10], [3, 22], [4, 26], [5, 22], [6, 13], [7, 7]];

  const SLOTS = {
    thunder: {
      k: 0.1627, buy: 95, scatMin: 4, fsBase: 12, fsExtra: 2, fsRetrig: 5, maxWin: 10000,
      multBase: 0, multFs: 1, fsPersist: true, heights: heightsStd,
      weights: { P1: 3, P2: 4, P3: 5, P4: 6, P5: 7, A: 10, K: 10, Q: 11, J: 12, T: 13, W: 2.2, S: 1.55 },
      pays: { P1: [0, 0, .5, 1.5, 3, 6, 15], P2: [0, 0, 0, 1, 2, 4, 8], P3: [0, 0, 0, .75, 1.5, 3, 6], P4: [0, 0, 0, .5, 1, 2, 4], P5: [0, 0, 0, .4, .75, 1.5, 3], ...lows },
    },
    catch: {
      k: 0.1832, buy: 60, scatMin: 4, fsBase: 10, fsExtra: 2, fsRetrig: 5, maxWin: 5000,
      multBase: 0, multFs: 1, fsPersist: false, fsWildBoost: 5, heights: heightsStd,
      weights: { P1: 3, P2: 4, P3: 5, P4: 6, P5: 7, A: 10, K: 10, Q: 11, J: 12, T: 13, W: 2, S: 1.7 },
      pays: { P1: [0, 0, .5, 1.25, 2.5, 5, 12], P2: [0, 0, 0, 1, 2, 4, 8], P3: [0, 0, 0, .75, 1.5, 3, 6], P4: [0, 0, 0, .5, 1, 2, 4], P5: [0, 0, 0, .4, .75, 1.5, 3], ...lows },
    },
    sugar: {
      k: 0.1092, buy: 43, scatMin: 4, fsBase: 10, fsExtra: 2, fsRetrig: 5, maxWin: 5000,
      multBase: 1, multFs: 1, fsPersist: true, heights: heightsStd,
      weights: { P1: 3, P2: 4, P3: 5, P4: 6, P5: 7, A: 10, K: 10, Q: 11, J: 12, T: 13, W: 1.8, S: 1.7 },
      pays: { P1: [0, 0, .5, 1.25, 2.5, 5, 10], P2: [0, 0, 0, 1, 2, 4, 8], P3: [0, 0, 0, .75, 1.5, 3, 6], P4: [0, 0, 0, .5, 1, 2, 4], P5: [0, 0, 0, .4, .75, 1.5, 3], ...lows },
    },
    pharaoh: {
      k: 0.1562, buy: 51, scatMin: 4, fsBase: 12, fsExtra: 3, fsRetrig: 5, maxWin: 20000,
      multBase: 0, multFs: 0, fsPersist: false, heights: heightsStd, fsWildBoost: 4,
      wildMults: [[1, 60], [2, 25], [3, 10], [5, 5]],
      weights: { P1: 3, P2: 4, P3: 5, P4: 6, P5: 7, A: 10, K: 10, Q: 11, J: 12, T: 13, W: 2.2, S: 1.5 },
      pays: { P1: [0, 0, .5, 1.5, 3, 6, 15], P2: [0, 0, 0, 1, 2, 4, 8], P3: [0, 0, 0, .75, 1.5, 3, 6], P4: [0, 0, 0, .5, 1, 2, 4], P5: [0, 0, 0, .4, .75, 1.5, 3], ...lows },
    },
    legion: {
      k: 0.189, buy: 63, scatMin: 4, fsBase: 12, fsExtra: 2, fsRetrig: 4, maxWin: 15000,
      multBase: 0, multFs: 1, fsPersist: true, heights: heightsStd,
      choices: [
        { id: 'legion', name: 'Legion', spins: 25, inc: 2, persist: false, start: 1, text: 'Multiplier +2 every cascade, resets each spin' },
        { id: 'centurion', name: 'Centurion', spins: 9, inc: 1, persist: true, start: 1, text: 'Multiplier +1 every cascade, never resets' },
        { id: 'emperor', name: 'Emperor', spins: 6, inc: 2, persist: true, start: 3, text: 'Starts at x3, +2 every cascade, never resets' },
      ],
      weights: { P1: 3, P2: 4, P3: 5, P4: 6, P5: 7, A: 10, K: 10, Q: 11, J: 12, T: 13, W: 2.2, S: 1.6 },
      pays: { P1: [0, 0, .5, 1.5, 3, 6, 15], P2: [0, 0, 0, 1, 2, 4, 8], P3: [0, 0, 0, .75, 1.5, 3, 6], P4: [0, 0, 0, .5, 1, 2, 4], P5: [0, 0, 0, .4, .75, 1.5, 3], ...lows },
    },
  };

  const BINGO = {
    classic: {
      k: 0.53, spins: 10, maxExtra: 8, minExtra: 0.02, extraMargin: 1.12,
      reel: [['n', 74], ['J', 9], ['SJ', 2], ['FS', 3], ['D', 8], ['C', 4]],
      coins: [0.01, 0.02, 0.05, 0.1],
      ladder: [0, 0, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 250, 1000],
    },
    gold: {
      k: 0.3, spins: 8, maxExtra: 8, minExtra: 0.02, extraMargin: 1.12,
      reel: [['n', 66], ['J', 12], ['SJ', 4], ['FS', 3], ['D', 11], ['C', 4]],
      coins: [0.02, 0.05, 0.1, 0.2],
      ladder: [0, 0, 0.1, 0.4, 1, 2, 5, 15, 40, 100, 300, 1000, 5000],
    },
  };

  G.GAMES = { SLOTS, BINGO };
  if (typeof module !== 'undefined') module.exports = { SLOTS, BINGO };
})(typeof window !== 'undefined' ? window : globalThis);
