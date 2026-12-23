// Reads the music without playing it, and checks every instrument the way a tuner would.
import test from 'node:test'; import assert from 'node:assert/strict';
import { SONGS, THEME, IN_FOUR, layout, players, harmony, deg, chordAt } from '../src/audio/score.js'; import { BAND, DRUMS, forge, place, room } from '../src/audio/forge.js';
const mod = (a, n) => ((a % n) + n) % n, pieces = [...Object.entries(SONGS), ...Object.keys(IN_FOUR).map(w => [w + ' in four', { ...SONGS[w], ...IN_FOUR[w], form: 'A' }])];

test('every part can be played by the instrument it is given to', () => {
  for (const [name, s] of pieces) for (const boss of [0, 1]) for (const L of [.2, .5, 1]) for (let i = 0; i < layout(s).steps; i++) for (const q of players(s, i, L, boss)) {
    assert.ok(q.v > 0 && q.v <= 1 && q.off >= 0, `${name} step ${i}: loudness`); if (q.drum) { assert.ok(DRUMS[q.drum], `${name}: no drum called ${q.drum}`); continue; }
    const zones = BAND[q.p]?.[0]; assert.ok(zones, `${name}: no player called ${q.p}`); assert.ok(q.len > 0 && Number.isInteger(q.m), `${name} step ${i}`); assert.ok(q.m >= zones[0] - 12 && q.m <= zones[zones.length - 1] + 7, `${name}: ${q.p} is asked for note ${q.m}, but is built from ${zones[0]} to ${zones[zones.length - 1]}`);
  }
});
test('nobody holds a note against another a semitone away', () => {
  for (const [name, s] of pieces) { let rub = 0, all = 0; const live = []; for (let i = 0; i < layout(s).steps; i++) { for (let j = live.length; j--;) if (live[j].end <= i) live.splice(j, 1); for (const q of players(s, i, 1, 0)) { if (q.drum) continue; all++; for (const o of live) if ([1, 13].includes(Math.abs(o.m - q.m)) && Math.min(q.len, o.end - i) >= 3) rub++; live.push({ m: q.m, end: i + q.len }); } } assert.ok(rub <= all * .004, `${name}: ${rub} clashes in ${all} notes`); }
});
test('the theme stops one step above home, in every world', () => {
  assert.equal(THEME[THEME.length - 1][1] % 7, 1); for (const [name, s] of Object.entries(SONGS)) { const { bars, lead } = layout(s); let last = null; for (const [at, n] of [...lead].sort((a, b) => a[0] - b[0])) { const q = bars[Math.floor(at / s.bar)]; if (q.sec === 'T' && q.n % 4 === 3) last = n; } if (s.form.includes('T')) assert.equal(mod(last.d, 7), 1, name); }
});
test('the band grows as the sound comes back, and a boss brings everybody', () => {
  for (const w of [1, 2, 3, 4, 5]) { const s = SONGS[w], n = (L, b) => { let k = 0; for (let i = 0; i < layout(s).steps; i++) k += players(s, i, L, b).length; return k; }, a = [.1, .35, .6, 1].map(L => n(L, 0)); assert.ok(a[0] > 0 && a[0] < a[1] && a[1] < a[2] && a[2] <= a[3], `world ${w}: ${a}`); assert.ok(n(.1, 1) > a[3], `world ${w} boss`); }
});
test('a tune it has never seen gets chords that hold it', () => {
  const tune = [[0, 0], [1, 2], [2, 4], [3, 7], [4, 5], [5, 3], [6, 1], [7, 5], [8, 4], [9, 6], [10, 8], [11, 4], [12, 7], [13, 4], [14, 2], [15, 0]]; for (const w of [1, 2, 3, 4, 5]) { const s = SONGS[w], h = harmony(tune, s); let hit = 0; for (const [b, d] of tune) { const ch = h.find(q => b >= q[0] && b < q[0] + q[2])[1]; hit += [0, 2, 4].includes(mod(d - ch, 7)); } assert.ok(hit >= tune.length * .6, `world ${w}: ${hit} of ${tune.length}`); for (const [, ch] of h) assert.notEqual(deg(0, s.sc, ch + 4) - deg(0, s.sc, ch), 6); } assert.equal(typeof chordAt(SONGS[1], 5000), 'number');
});
test('instruments are in tune, finite, and loop without a seam', () => {
  const cents = (x, sr, f, at) => { const W = Math.min(16384, x.length - at - 2000), k = Math.max(1, Math.min(8, Math.floor(1500 / (sr / f)))), c = sr / f * k, ac = L => { let s = 0; for (let i = 0; i < W; i++) s += x[at + i] * x[at + i + L]; return s; }; let b = 0, bl = 0; for (let L = Math.floor(c * .94); L <= Math.ceil(c * 1.06); L++) { const v = ac(L); if (v > b) { b = v; bl = L; } } const y0 = ac(bl - 1), y2 = ac(bl + 1); return 1200 * Math.log2(sr / ((bl + (y0 - y2) / (2 * (y0 - 2 * b + y2))) / k) / f); };
  for (const z of forge()) { const n = z.name ? `${z.name} ${z.m}` : z.drum, x = z.ch[0]; let peak = 0, step = 0; for (const c of z.ch) for (let i = 0; i < c.length; i++) { if (!(Math.abs(c[i]) < 1.5)) assert.fail(`${n}: bad sample`); peak = Math.max(peak, Math.abs(c[i])); if (i) step = Math.max(step, Math.abs(c[i] - c[i - 1])); } assert.ok(peak > .05, n); if (z.loop) for (const c of z.ch) assert.ok(Math.abs(c[0] - c[c.length - 1]) <= step * 1.05, `${n}: seam`); if (z.name && z.name !== 'bell') { const e = cents(x, z.rate, 440 * 2 ** ((z.m - 69) / 12), z.loop ? 100 : Math.floor(z.rate * .03)); assert.ok(Math.abs(e) < 5, `${n} is ${e.toFixed(1)} cents out`); } }
  for (const w of [1, 2, 3, 4, 5]) for (const c of place(w).ch) assert.ok(c.every(Number.isFinite), `place ${w}`); for (const r of ['hall', 'room']) for (const small of [false, true]) assert.ok(room(r, 48000, small).every(c => c.every(Number.isFinite) && c.some(v => Math.abs(v) > .1)), r);
});
