// Solver bot: explores the real simulation until it reaches the goal, proving that a level can be finished.
// Usage: node tools/solve.mjs [level ids...] [--time=60] [--save]
import { Sim } from '../src/sim/sim.js';
import { getLevel, ORDER } from '../src/levels/index.js';
import { rng } from '../src/core/math.js';
import { writeFileSync, mkdirSync } from 'node:fs';

function distField(l) {
  const W = l.w * 2, H = l.h * 2, D = new Float32Array(W * H).fill(1e9), q = [[Math.floor(l.goalAt.x * 2), Math.floor(l.goalAt.y * 2)]];
  D[q[0][1] * W + q[0][0]] = 0;
  for (let i = 0; i < q.length; i++) { const [x, y] = q[i], d = D[y * W + x]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const j = Y * W + X, k = l.grid[j]; if (k === 1 || k === 3 || D[j] < 1e9) continue; D[j] = d + 1; q.push([X, Y]); } }
  return (x, y) => { const X = Math.floor(x * 2), Y = Math.floor(y * 2); return X < 0 || Y < 0 || X >= W || Y >= H ? 1e9 : D[Y * W + X]; };
}
const save = s => ({ s: s.save(), hist: s.hist.slice(), lc: s.lastCheck, ts: s.ts, has: new Set(s.has), full: s.full, hT: s.histT });
const load = (s, c) => { s.load(c.s); s.hist = c.hist.slice(); s.lastCheck = c.lc; s.ts = c.ts; s.has = new Set(c.has); s.full = c.full; s.histT = c.hT; s.rewinding = false; s.tape = null; };

export function solve(id, { time = 60, seed = 1, hp = 4 } = {}) {
  const l = getLevel(id), s = new Sim(l, { quiet: true, hp }), R = rng(seed), dist = distField(l), t0 = Date.now();
  const cells = new Map(); let best = 1e9, bestAt = null, steps = 0;
  const key = () => { const p = s.p; let c = ''; for (const k in s.ch) if (s.ch[k]) c += k; return `${Math.floor(p.x / 1.5)},${Math.floor(p.y / 1.5)},${p.g},${s.has.size},${c},${s.of('ghost').length ? 1 : 0},${s.boss ? s.boss.hp + s.boss.st + p.hp : ''}`; };
  const score = () => dist(s.p.x, s.p.y) + (s.boss ? (s.boss.dead ? 0 : 500 + s.boss.hp * 100 - s.p.hp * 12) : 0) - (s.of('ghost').length ? 15 : 0) - s.has.size * 5;
  const add = trail => { const k = key(), c = cells.get(k), sc = score(); if (c && (c.sc <= sc && c.t <= s.t)) return; if (c) { c.st = save(s); c.sc = sc; c.t = s.t; c.trail = trail; return; } cells.set(k, { st: save(s), sc, n: 0, t: s.t, trail }); if (sc < best) { best = sc; bestAt = { x: +s.p.x.toFixed(1), y: +s.p.y.toFixed(1), hp: s.p.hp, boss: s.boss?.hp, ch: { ...s.ch } }; } };
  if (dist(s.p.x, s.p.y) >= 1e9) return { ok: false, id, why: 'the goal is sealed off from the start' };
  add(null);
  const macro = () => {
    const h = s.has, m = { x: R() < .72 ? 1 : R() < .55 ? -1 : 0, y: R() < .55 ? 0 : R() < .7 ? 1 : -1, n: 6 + Math.floor(R() * 26), jump: R() < .6, act: '' };
    const o = ['', '', '', 'hum']; for (const a of ['dash', 'dash', 'grapple', 'grapple', 'flip', 'pound', 'slow']) if (h.has(a)) o.push(a);
    if (h.has('rewind') && R() < .06) { m.act = 'rew'; m.n = 60 + Math.floor(R() * 70); m.jump = false; } else m.act = o[Math.floor(R() * o.length)];
    if (R() < .04) { m.n = 70 + Math.floor(R() * 60); m.x = 0; m.jump = false; m.act = ''; }
    if (s.boss && R() < .3) { m.x = Math.sign(s.boss.x - s.p.x) * (s.boss.open ? 1 : -1); if (s.boss.open && h.has('hum')) m.act = R() < .6 ? 'hum' : 'dash'; }
    return m;
  };
  while ((Date.now() - t0) / 1000 < time) {
    const list = [...cells.values()]; let pick = null, pv = 1e9;
    for (let i = 0; i < 24; i++) { const c = list[Math.floor((R() < .5 ? 1 - R() ** 2 * Math.min(1, 150 / list.length) : R()) * (list.length - 1))], v = c.sc + c.n * 9 + R() * 30; if (v < pv) { pv = v; pick = c; } }
    pick.n++; load(s, pick.st); let trail = pick.trail;
    for (let k = 0; k < 7; k++) {
      const m = macro(), d0 = s.deaths; trail = [m, trail];
      for (let i = 0; i < m.n; i++) {
        s.step({ x: m.x, y: m.y, jump: m.jump, jumpP: m.jump && i === 0, dashP: m.act === 'dash' && i === 2, humP: (m.act === 'hum' || m.act === 'pound') && i === 3, grapP: m.act === 'grapple' && i === 1, flipP: m.act === 'flip' && i === 1, slow: m.act === 'slow', rew: m.act === 'rew' }); steps++;
        if (s.done) { const out = []; for (let q = trail; q; q = q[1]) out.push(q[0]); return { ok: true, id, secs: (Date.now() - t0) / 1000, t: s.t, deaths: s.deaths, hp: s.p.hp, steps, trail: out.reverse() }; }
        if (s.dead > 0) break;
      }
      if (s.dead > 0 || s.deaths > d0) break;
      if (s.rewinding) s.step({ x: 0, y: 0 });
      add(trail);
    }
  }
  return { ok: false, id, best, bestAt, cells: cells.size, steps };
}
if (process.argv[1]?.endsWith('solve.mjs')) {
  const a = process.argv.slice(2), ids = a.filter(x => !x.startsWith('--')), time = +(a.find(x => x.startsWith('--time='))?.slice(7) || 60); let bad = 0;
  for (const id of ids.length ? ids : ORDER) { const r = solve(id, { time }); if (!r.ok) bad++; const { trail, ...q } = r; console.log(r.ok ? 'PASS' : 'FAIL', JSON.stringify(q)); if (r.ok && a.includes('--save')) { mkdirSync('tests/routes', { recursive: true }); writeFileSync(`tests/routes/${id}.json`, JSON.stringify(trail.map(m => [m.x, m.y, m.n, m.jump ? 1 : 0, m.act]))); } }
  process.exit(bad ? 1 : 0);
}
