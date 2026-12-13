// Game maths for the slots (variable-ways cascading reels) and the slots-bingo game.
// Used by the page and by sim.js (node) to measure return-to-player.
(function (G) {
  'use strict';
  const R = Math.random;

  function picker(tbl) {
    const vals = [], cum = [];
    let t = 0;
    for (const [v, w] of tbl) { if (w <= 0) continue; t += w; vals.push(v); cum.push(t); }
    return () => { const x = R() * t; let i = 0; while (cum[i] <= x) i++; return vals[i]; };
  }

  // ---------- Ways slot ----------
  // cfg.weights: {sym: weight}. 'W' wild (reels 2-5 + top reel), 'S' scatter (main reels).
  function prepSlot(cfg) {
    if (cfg._p) return cfg;
    const all = Object.entries(cfg.weights);
    const wildPick = cfg.wildMults ? picker(cfg.wildMults) : null;
    const wrap = p => () => { const s = p(); return s === 'W' && wildPick ? (m => m > 1 ? 'W' + m : 'W')(wildPick()) : s; };
    cfg._p = {
      edge: wrap(picker(all.filter(([s]) => s !== 'W'))),
      mid: wrap(picker(all)),
      top: wrap(picker(all.filter(([s]) => s !== 'S'))),
      fsMid: wrap(picker(all.map(([s, w]) => [s, s === 'W' ? w * (cfg.fsWildBoost || 1) : w]))),
      h: picker(cfg.heights),
    };
    cfg.paySyms = Object.keys(cfg.pays);
    return cfg;
  }

  function cell(cfg, c, fs) {
    const p = cfg._p;
    if (c === 0 || c === 5) return p.edge();
    return fs ? p.fsMid() : p.mid();
  }

  function newGrid(cfg, fs) {
    const cols = [];
    for (let c = 0; c < 6; c++) {
      const h = cfg._p.h(), col = [];
      for (let i = 0; i < h; i++) col.push(cell(cfg, c, fs));
      cols.push(col);
    }
    const top = [0, 1, 2, 3].map(() => cfg._p.top());
    return { cols, top };
  }

  const wv = s => s[0] === 'W' ? (s.length > 1 ? +s.slice(1) : 1) : 0;

  function colCount(g, c) { return g.cols[c].length + (c >= 1 && c <= 4 ? 1 : 0); }
  function waysOf(g) { let w = 1; for (let c = 0; c < 6; c++) w *= colCount(g, c); return w; }

  function evaluate(cfg, g) {
    const wins = [], hit = new Set();
    for (const s of cfg.paySyms) {
      const pay = cfg.pays[s];
      let ways = 1, len = 0;
      const pos = [];
      for (let c = 0; c < 6; c++) {
        let cnt = 0;
        const p = [];
        const scan = (x, key) => {
          if (x === s) { cnt += 1; p.push(key); }
          else if (x[0] === 'W') { cnt += wv(x); p.push(key); }
        };
        if (c >= 1 && c <= 4) scan(g.top[c - 1], 't:' + (c - 1));
        const col = g.cols[c];
        for (let i = 0; i < col.length; i++) scan(col[i], c + ':' + i);
        if (!cnt) break;
        ways *= cnt; len++;
        for (const k of p) pos.push(k);
      }
      if (pay[len]) {
        wins.push({ s, len, ways, amt: pay[len] * ways * cfg.k, pos });
        for (const k of pos) hit.add(k);
      }
    }
    return { wins, hit };
  }

  function cascade(cfg, g, hit, fs) {
    const newCounts = [];
    for (let c = 0; c < 6; c++) {
      const keep = g.cols[c].filter((_, i) => !hit.has(c + ':' + i));
      const n = g.cols[c].length - keep.length;
      const fresh = [];
      for (let i = 0; i < n; i++) fresh.push(cell(cfg, c, fs));
      g.cols[c] = fresh.concat(keep);
      newCounts.push(n);
    }
    const keepT = g.top.filter((_, j) => !hit.has('t:' + j));
    const nt = 4 - keepT.length;
    for (let j = 0; j < nt; j++) keepT.push(cfg._p.top());
    g.top = keepT;
    return { newCounts, newTop: nt };
  }

  const clone = g => ({ cols: g.cols.map(c => c.slice()), top: g.top.slice() });

  // fs: null for a base spin, or {mult} for a free spin (mult updated in place when persistent)
  function spinRound(cfg, fs) {
    prepSlot(cfg);
    const g = newGrid(cfg, !!fs);
    const init = clone(g);
    const steps = [];
    const persist = fs && (fs.persist ?? cfg.fsPersist);
    let mult = persist ? fs.mult : fs && fs.start ? fs.start : 1;
    let total = 0;
    const inc = fs ? (fs.inc ?? cfg.multFs) : cfg.multBase;
    for (let guard = 0; guard < 60; guard++) {
      const ev = evaluate(cfg, g);
      if (!ev.wins.length) break;
      let base = 0;
      for (const w of ev.wins) base += w.amt;
      const win = base * mult;
      total += win;
      const nc = cascade(cfg, g, ev.hit, !!fs);
      steps.push({ wins: ev.wins, hit: [...ev.hit], mult, win, grid: clone(g), newCounts: nc.newCounts, newTop: nc.newTop, ways: waysOf(g) });
      mult += inc;
    }
    if (persist) fs.mult = mult;
    let scat = 0;
    for (const col of g.cols) for (const x of col) if (x === 'S') scat++;
    let fsAward = 0;
    if (!fs && scat >= cfg.scatMin) fsAward = cfg.fsBase + (scat - cfg.scatMin) * cfg.fsExtra;
    if (fs && scat >= cfg.scatMin - 1) fsAward = cfg.fsRetrig;
    return { init, steps, total, scat, fsAward, ways: waysOf(init), mult };
  }

  // ---------- Slots-bingo ----------
  function prepBingo(cfg) {
    if (!cfg._p) cfg._p = picker(cfg.reel);
    return cfg;
  }

  function newCard() {
    const cols = [];
    for (let c = 0; c < 5; c++) {
      const nums = [];
      for (let n = 1; n <= 15; n++) nums.push(c * 15 + n);
      for (let i = nums.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [nums[i], nums[j]] = [nums[j], nums[i]]; }
      cols.push(nums.slice(0, 5).sort((a, b) => a - b));
    }
    // grid[r][c]
    return [0, 1, 2, 3, 4].map(r => cols.map(col => col[r]));
  }

  function lineList() {
    const L = [];
    for (let r = 0; r < 5; r++) L.push([0, 1, 2, 3, 4].map(c => r * 5 + c));
    for (let c = 0; c < 5; c++) L.push([0, 1, 2, 3, 4].map(r => r * 5 + c));
    L.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]);
    return L;
  }
  const LINES = lineList();

  function countLines(m) { let n = 0; for (const l of LINES) if (l.every(i => m[i])) n++; return n; }

  // Reel stop for each column: {t:'n', n}, {t:'J'}, {t:'SJ'}, {t:'FS'}, {t:'D'}, {t:'C', v}
  function spinBingo(cfg) {
    prepBingo(cfg);
    return [0, 1, 2, 3, 4].map(c => {
      const t = cfg._p();
      if (t === 'n') return { t, n: c * 15 + 1 + Math.floor(R() * 15) };
      if (t === 'C') return { t, v: cfg.coins[Math.floor(R() * cfg.coins.length)] };
      return { t };
    });
  }

  // Pick the cell that adds the most completed lines, then the one closest to completing lines.
  function bestCell(m, allowed) {
    let best = -1, score = -1;
    for (const i of allowed) {
      if (m[i]) continue;
      let s = 0;
      for (const l of LINES) {
        if (!l.includes(i)) continue;
        const k = l.filter(j => m[j]).length;
        s += k === 4 ? 1000 : k * k + 1;
      }
      s += Math.random() * 0.01;
      if (s > score) { score = s; best = i; }
    }
    return best;
  }

  // Apply a spin to marked state, placing jokers greedily. Returns coin win and free spins.
  function applyAuto(card, m, stops) {
    let coin = 0, free = 0;
    const jokers = [];
    stops.forEach((s, c) => {
      if (s.t === 'n') { for (let r = 0; r < 5; r++) if (card[r][c] === s.n) m[r * 5 + c] = true; }
      else if (s.t === 'J') jokers.push([0, 1, 2, 3, 4].map(r => r * 5 + c));
      else if (s.t === 'SJ') jokers.push(null);
      else if (s.t === 'C') coin += s.v;
      else if (s.t === 'FS') free++;
    });
    jokers.sort((a, b) => (a ? 0 : 1) - (b ? 0 : 1));
    for (const j of jokers) {
      const allowed = j || [...Array(25).keys()];
      const i = bestCell(m, allowed);
      if (i >= 0) m[i] = true;
    }
    return { coin, free };
  }

  function prize(cfg, lines) { return cfg.ladder[Math.min(lines, 12)] * cfg.k; }

  // Fair-ish price of one extra spin, in units of bet: expected prize gain from one more spin, plus margin.
  function extraPrice(cfg, card, m, samples) {
    prepBingo(cfg);
    const cur = prize(cfg, countLines(m));
    let ev = 0;
    for (let s = 0; s < samples; s++) {
      const mm = m.slice();
      const r = applyAuto(card, mm, spinBingo(cfg));
      ev += prize(cfg, countLines(mm)) - cur + r.coin;
    }
    ev /= samples;
    return Math.max(cfg.minExtra, ev * cfg.extraMargin);
  }

  const api = { prepSlot, spinRound, waysOf, colCount, newCard, spinBingo, applyAuto, countLines, prize, extraPrice, bestCell, LINES, prepBingo };
  G.Engine = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
