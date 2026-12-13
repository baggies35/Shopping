// node sim.js [spins]  — measures return-to-player for every game with k=1
const E = require('./engine.js');
const { SLOTS, BINGO } = require('./games.js');
const N = +process.argv[2] || 200000;

function feature(cfg, spins) {
  const fs = { mult: 1 };
  let left = spins, win = 0, n = 0;
  while (left > 0 && n < 300) {
    left--; n++;
    const r = E.spinRound(cfg, fs);
    win += r.total;
    left += r.fsAward;
    if (win >= cfg.maxWin) return cfg.maxWin;
  }
  return win;
}

for (const [id, cfg] of Object.entries(SLOTS)) {
  const K=cfg.k; delete cfg._p;
  let base = 0, fsw = 0, hits = 0, trig = 0, big = 0;
  for (let i = 0; i < N; i++) {
    const r = E.spinRound(cfg, null);
    base += r.total; if (r.total > 0) hits++;
    if (r.fsAward) { trig++; fsw += feature(cfg, r.fsAward); }
  }
  let buy = 0; const B = 4000;
  for (let i = 0; i < B; i++) buy += feature(cfg, cfg.fsBase);
  const rtp = (base + fsw) / N;
  const k = 1;
  console.log(id, { rtpK1: rtp.toFixed(3), baseShare: (base / (base + fsw)).toFixed(2), hit: (hits / N).toFixed(3), fsEvery: Math.round(N / trig), kFor96: k.toFixed(4), buyAvgX_atK: (buy / B * k).toFixed(1) });
}

for (const [id, cfg] of Object.entries(BINGO)) {
  delete cfg._p;
  let tot = 0, cs = 0; const dist = Array(13).fill(0); const M = N / 4;
  for (let g = 0; g < M; g++) {
    const card = E.newCard(); const m = Array(25).fill(false);
    let left = cfg.spins, coin = 0;
    while (left-- > 0) { const r = E.applyAuto(card, m, E.spinBingo(cfg)); coin += r.coin; left += r.free; }
    const L = E.countLines(m); dist[L]++;
    tot += E.prize(cfg, L); cs += coin;
  }
  const rtp = tot / M;
  console.log(id, { ladderK1: rtp.toFixed(3), coin: (cs/M).toFixed(3), kFor93: ((0.93 - cs/M) / rtp).toFixed(4), dist: dist.map(d => (d / M * 100).toFixed(1)).join(' ') });
}
