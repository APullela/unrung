// The music. Harmony, tunes, bass, patterns and form are written here as data, and players() says what every instrument does at
// any sixteenth. Nothing in this file makes a sound, so tests can read it like a score.
import { clamp, hash2 } from '../core/math.js';
export const SC = { lydian: [0, 2, 4, 6, 7, 9, 11], major: [0, 2, 4, 5, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10], phryg: [0, 1, 3, 5, 7, 8, 10], minor: [0, 2, 3, 5, 7, 8, 10] };
export const deg = (root, sc, d) => { const s = SC[sc], n = s.length, o = Math.floor(d / n); return root + s[((d % n) + n) % n] + o * 12; };
// The theme always stops one step above home. Only the ending plays the last note. [beat, step of the scale, length]
export const THEME = [[0, 4, 1.5], [1.5, 5, .5], [2, 7, 2], [4, 6, 1], [5, 4, 1], [6, 2, 2], [8, 4, 1.5], [9.5, 5, .5], [10, 9, 2], [12, 8, 1], [13, 4, 1], [14, 1, 2]];
const THEME3 = [[0, 4, 1.5], [1.5, 5, .5], [2, 7, 1], [3, 6, 1], [4, 4, 1], [5, 2, 1], [6, 4, 1.5], [7.5, 5, .5], [8, 9, 1], [9, 8, 1], [10, 4, 1], [11, 1, 1]];

// A: eight bars without a tune. T: the theme's four chords. B: the world's own tune and its chords. Chords are steps of the scale.
// Arps name notes of the chord from the bottom up, then loudness, how full the band must be before they join, and an octave. Bass: r root, f fifth, o octave, a the step that leads into the next chord. Drums: X loud, x, o soft.
export const SONGS = {
  title: { bpm: 62, root: 62, sc: 'major', bar: 16, form: 'TATB', gain: .95, A: [0, 5, 3, 4, 0, 5, 3, 4], T: [0, 2, 3, 4], B: [5, 3, 0, 4, 5, 3, 1, 4], lead: ['tine', 12, .46], tune: [[0, 9, 2], [2, 7, 1], [3, 5, 1], [4, 7, 2], [6, 5, 2], [8, 4, 1.5], [9.5, 2, .5], [10, 4, 2], [12, 1, 4], [16, 9, 2], [18, 11, 1], [19, 9, 1], [20, 7, 2], [22, 8, 1], [23, 7, 1], [24, 8, 1.5], [25.5, 7, .5], [26, 5, 2], [28, 6, 2], [30, 4, 2]],
    pad: [['warm', .1, 0], ['strings', .07, .2]], arps: [['harp', '0...2...3...4...', .5, 0, -1], ['harp', '......5.......6.', .32, .3]], bass: ['bass', 'r...............', .2, .3], drums: {} },
  map: { bpm: 74, root: 60, sc: 'lydian', bar: 16, form: 'ATB', gain: .8, A: [0, 1, 0, 4, 5, 1, 2, 4], T: [0, 2, 5, 4], B: [5, 1, 0, 4, 5, 1, 2, 4], lead: ['flute', 12, .21], tune: [[0, 5, 1], [1, 7, 1], [2, 9, 2], [4, 8, 1.5], [5.5, 7, .5], [6, 5, 2], [8, 4, 1], [9, 7, 1], [10, 9, 2], [12, 8, 3], [15, 6, 1], [16, 9, 1], [17, 7, 1], [18, 5, 2], [20, 3, 1], [21, 5, 1], [22, 8, 2], [24, 9, 1], [25, 8, 1], [26, 6, 2], [28, 4, 4]],
    pad: [['warm', .095, 0], ['strings', .06, .4]], arps: [['harp', '0.2.3.4.5.4.3.2.', .42, 0], ['tine', '..........6...5.', .32, .5]], bass: ['bass', 'r.......f.....a.', .27, .2], drums: { shake: ['..o...o...o...o.', .26, .4], dum: ['x.........o.....', .3, .4] } },
  1: { bpm: 96, root: 62, sc: 'lydian', bar: 16, swing: .22, form: 'ABTAB', gain: .8, A: [0, 2, 5, 1, 0, 2, 1, 4], T: [0, 2, 5, 4], B: [0, 1, 5, 4, 0, 1, 2, 4], lead: ['flute', 12, .21], tune: [[0, 4, 1], [1, 2, .5], [1.5, 4, .5], [2, 7, 1.5], [3.5, 6, .5], [4, 5, 1], [5, 3, .5], [5.5, 5, .5], [6, 8, 2], [8, 9, 1], [9, 7, .5], [9.5, 5, .5], [10, 7, 1], [11, 5, 1], [12, 6, 1.5], [13.5, 5, .5], [14, 4, 2], [16, 4, 1], [17, 2, .5], [17.5, 4, .5], [18, 7, 1.5], [19.5, 8, .5], [20, 10, 1], [21, 8, .5], [21.5, 7, .5], [22, 8, 2], [24, 9, 1], [25, 6, 1], [26, 4, 1], [27, 6, 1], [28, 8, 3]],
    pad: [['warm', .085, 0], ['strings', .06, .6]], arps: [['harp', '0.2.3.4.5.4.3.2.', .42, .1, -1], ['marimba', '0..2..3.0..2..4.', .4, .5, -1], ['tine', '..........6...5.', .28, .62]], bass: ['bass', 'r.....f...o...a.', .26, .35],
    drums: { dum: ['X.....x...x.....', .34, .5], tek: ['....x..o....x.o.', .3, .55], shake: ['o.x.o.x.o.x.o.xo', .32, .5], block: ['..........o..x..', .22, .7] } },
  2: { bpm: 84, root: 57, sc: 'dorian', bar: 12, form: 'ATBAB', gain: .8, A: [0, 3, 0, 3, 2, 6, 3, 4], T: [0, 2, 3, 4], B: [2, 6, 3, 0, 2, 6, 3, 3], lead: ['choir', 12, .17], tune: [[0, 4, 2], [2, 5, 1], [3, 6, 2], [5, 4, 1], [6, 5, 1.5], [7.5, 4, .5], [8, 3, 1], [9, 4, 3], [12, 4, 1], [13, 6, 1], [14, 9, 1], [15, 8, 2], [17, 6, 1], [18, 7, 1.5], [19.5, 6, .5], [20, 5, 1], [21, 5, 1], [22, 3, 2]],
    pad: [['hum', .085, 0], ['warm', .07, .2]], arps: [['harp', '0.2.3.5.4.3.', .42, .1], ['hand', '......5.....', .22, .3], ['hand', '............6.........4.', .2, .5]], bass: ['bass', 'r.......f...', .3, .35], toll: ['bell', 4, .24, .55],
    drums: { dum: ['X.......o...', .3, .5], brush: ['....x...x..o', .18, .5], drop: ['~', .14, .1] } },
  3: { bpm: 122, root: 52, sc: 'phryg', bar: 16, form: 'ABATB', gain: .78, A: [0, 0, 1, 1, 0, 0, 5, 1], T: [0, 0, 2, 1], B: [3, 3, 0, 0, 5, 6, 1, 1], lead: ['horn', 0, .29], tune: [[0, 3, 1.5], [1.5, 5, 1.5], [3, 6, 1], [4, 7, 3], [7, 5, 1], [8, 4, 1.5], [9.5, 2, 1.5], [11, 3, 1], [12, 4, 4], [16, 5, 1.5], [17.5, 7, 1.5], [19, 6, 1], [20, 8, 1.5], [21.5, 6, 1.5], [23, 5, 1], [24, 5, 2], [26, 3, 2], [28, 1, 4]],
    pad: [['dark', .12, 0], ['strings', .07, .3]], arps: [['marimba', '0..3..2.0..4..3.', .58, .1], ['spic', '0.0.3.0.2.0.3.2.', .38, .45]], bass: ['bass', 'r..r..r.r..r..a.', .26, .3],
    drums: { kick: ['X..x..x.X..x..x.', .25, .45], anvil: ['....X.......X..o', .17, .5], hat: ['x.o.x.o.x.o.x.oo', .2, .55], pipe: ['..........x.....', .18, .3], tom: ['.............xx.', .2, .75] } },
  4: { bpm: 84, root: 64, sc: 'lydian', bar: 16, form: 'ABATB', gain: .74, A: [0, 1, 0, 1, 5, 2, 1, 4], T: [0, 2, 5, 4], B: [5, 5, 1, 1, 2, 2, 4, 4], lead: ['glass', 0, .25], tune: [[0, 9, 3], [3, 8, 1], [4, 4, 4], [8, 10, 3], [11, 8, 1], [12, 5, 4], [16, 11, 2], [18, 9, 2], [20, 6, 4], [24, 8, 2], [26, 11, 2], [28, 8, 4]],
    pad: [['air', .1, 0], ['hum', .075, .35]], arps: [['tine', '0.3.5.4.6.', .36, .1], ['harp', '0.......4.....2.', .42, .3, -1], ['hand', '...................6..........5.', .22, .5, -1]], bass: ['bass', 'r.........f.....', .3, .35],
    drums: { pulse: ['X.........o.....', .19, .4], tick: ['..o...o.....o.o.', .16, .5], block: ['.......o........', .16, .6], swell: ['=4', .1, .5] } },
  5: { bpm: 120, root: 57, sc: 'minor', bar: 16, form: 'ABTAB', gain: .8, A: [0, 0, 5, 5, 3, 3, 4, 4], T: [0, 0, 2, 4], B: [5, 6, 0, 0, 5, 6, 2, 4], lead: ['strings', 12, .17], tune: [[0, 5, 1], [1, 4, 1], [2, 5, 1], [3, 7, 1], [4, 8, 2], [6, 6, 2], [8, 7, 3], [11, 4, 1], [12, 4, 1], [13, 2, 1], [14, 4, 2], [16, 5, 1], [17, 4, 1], [18, 5, 1], [19, 9, 1], [20, 10, 2], [22, 8, 2], [24, 9, 2], [26, 7, 1], [27, 6, 1], [28, 4, 4]],
    pad: [['dark', .13, 0], ['hum', .075, .25]], arps: [['spic', '0.3.2.3.4.3.2.3.', .38, .1], ['tine', '....5.....6...4.', .36, .3]], bass: ['bass', 'r.....r.r.....a.', .25, .35], toll: ['bell', 4, .26, .4],
    drums: { tick: ['x.......x.......', .2, 0], tock: ['....x.......x...', .17, 0], kick: ['X.........x.....', .22, .5], brush: ['....x.......x..o', .2, .55], ratchet: ['=8', .1, .5] } },
};
// What a boss adds, on top of the world's own harmony and tune
const BOSS = { spic: '0030020300300232', bass: 'r.rrr.rrr.rrr.ra', drums: { taiko: ['X..x..x.X.x.x...', .34], tom: ['.............xxx', .26], snare: ['....X.......X...', .28], hat: ['x.o.x.o.x.o.x.oo', .18], crash: ['=8', .24] } };

const VOL = { X: 1, x: .7, o: .42 }, cache = new WeakMap(), mod = (a, n) => ((a % n) + n) % n;
const open = (m, five) => { const r = m - 12 * Math.ceil((m - 48) / 12); return [r, r + five]; }; // a bare fifth, low down
const tone = (s, ch, k) => ch + [0, 2, 4][mod(k, 3)] + 7 * Math.floor(k / 3); // the k-th note of a chord, counted upwards, as a step of the scale

// A minor chord takes its seventh and a major one its ninth: a ninth over a minor chord grinds against the third.
// Four voices for every chord, chosen so that each moves as little as possible from the last one
function voicing(s, ch, prev, lead) {
  const iv = d => deg(0, s.sc, ch + d) - deg(0, s.sc, ch), colour = (iv(2) === 3 ? [6, 4, 7] : iv(8) === 14 ? [8, 5, 7] : [5, 7]).map(d => ch + d), pcs = d => mod(deg(s.root, s.sc, d), 12), clash = d => lead.some(l => { const q = mod(l - pcs(d), 12); return q === 1 || q === 11; });
  const set = [ch, ch + 2, ch + 4, colour.find(d => !clash(d)) ?? ch + 7].map(pcs), put = pc => [36, 48, 60].map(b => b + pc).filter(m => m >= 47 && m <= 71); let best = null, bc = 1e9;
  for (const a of put(set[0])) for (const b of put(set[1])) for (const c of put(set[2])) for (const d of put(set[3])) { const v = [a, b, c, d].sort((x, y) => x - y); let cost = 0; for (let i = 0; i < 4; i++) { cost += Math.abs(v[i] - (prev ? prev[i] : [50, 55, 60, 65][i])); if (i && v[i] - v[i - 1] < (v[i] < 55 ? 5 : 2)) cost += 9; if (i && v[i] - v[i - 1] > 11) cost += 5; } if (prev && v.every((q, i) => q === prev[i])) cost += 2; if (cost < bc) { bc = cost; best = v; } }
  return best;
}
// Lays a song out bar by bar once, and remembers it
export function layout(s) {
  if (cache.has(s)) return cache.get(s); const B = s.bar, per = B / 4, bars = [], lead = new Map(); let prev = null;
  [...s.form].forEach((sec, k) => { for (let n = 0; n < 8; n++) { const at = bars.length, src = sec === 'T' ? (per === 3 ? THEME3 : THEME) : sec === 'B' ? s.tune : [], beat = sec === 'T' ? (n % 4) * per : n * per, notes = src.filter(q => q[0] >= beat && q[0] < beat + per); for (const [b, d, l] of notes) lead.set(at * B + Math.round((b - beat) * 4), { d, l: l * 4, up: sec === 'T' && n > 3 }); const ch = sec === 'T' ? s.T[n % 4] : s[sec][n]; bars.push({ ch, sec, n, k, long: notes.filter(q => q[2] >= 1).map(q => mod(deg(s.root, s.sc, q[1]), 12)) }); } });
  bars.forEach((b, i) => { prev = b.v = voicing(s, b.ch, prev, b.long); b.next = bars[(i + 1) % bars.length].ch; }); const r = { bars, lead, steps: bars.length * B }; cache.set(s, r); return r;
}

// Who plays what on step i. L is how full the band is (0 to 1), boss brings in the drums and brass. Each answer: { p: player, m: note, len: steps, v: loudness, off: lateness in steps, drum }
export function players(s, i, L = 1, boss = 0) {
  const F = layout(s), B = s.bar, st = mod(i, F.steps), bar = Math.floor(st / B), b = st % B, q = F.bars[bar], out = [], last = q.n === 7, on = at => clamp((L - at) / .12 + (at <= 0 ? 1 : 0)), beat = b % 4 === 0 ? (b === 0 ? 1 : .88) : b % 2 === 0 ? .76 : .62, late = s.swing && b % 4 === 2 ? s.swing * 2 : 0, N = d => deg(s.root, s.sc, d);
  const add = (p, m, len, v, off = 0) => { if (v > .004) out.push({ p, m, len, v, off: off + late }); }, hit = (drum, v, off = 0) => { if (v > .004) out.push({ drum, v, off: off + late }); };
  if (boss) L = 1;
  if (b === 0) for (const [p, v, at] of s.pad) (p === 'dark' ? open(N(q.ch), N(q.ch + 4) - N(q.ch)) : q.v).forEach((m, k) => add(p, m, B * 1.02, v * on(at), p === 'strings' ? k * .12 : 0));
  // arps thin out under a tune, and break into the next section
  for (const [p, pat, v, at, oct = 0] of s.arps) { const c = pat[(pat.length % B ? st : b + (pat.length > B ? bar % (pat.length / B) * B : 0)) % pat.length]; if (c === '.' || !c) continue; const thin = q.sec === 'A' ? 1 : b % 4 && hash2(b, 7) > .72 ? 0 : .78; add(p, N(tone(s, q.ch, +c) + oct * 7), Math.min(p === 'spic' ? 2 : 6, B - b), v * on(at) * thin * beat); }
  if (s.bass) { const pat = boss && B === 16 ? BOSS.bass : s.bass[1], c = pat[b % pat.length]; if (c !== '.') { const root = N(q.ch), base = root - 12 * Math.ceil((root - 45) / 12), nx = N(q.next), nb = nx - 12 * Math.ceil((nx - 45) / 12), five = N(q.ch + 4) - N(q.ch); add('bass', c === 'r' ? base : c === 'f' ? (base + five > 47 ? base + five - 12 : base + five) : c === 'o' ? base + 12 : N(q.next + (nb > base ? -1 : 1)) - (nx - nb), Math.min(c === 'r' ? 6 : 3, B - b), s.bass[2] * on(s.bass[3]) * beat); } }
  if (s.toll && b === 0 && q.n % s.toll[1] === 0) add(s.toll[0], s.root - 12 * Math.ceil((s.root - 56) / 12), 40, s.toll[2] * on(s.toll[3]));
  const l = F.lead.get(st), hush = boss ? 1 : on(.3); if (l && hush > 0) {
    const [p, up, v] = s.lead, m = N(l.d) + up, two = l.up && L > .6; add(p, m, l.l, v * hush * (b % 4 ? .92 : 1));
    if (two || q.sec === 'B' && L > .75 && q.n > 3) { let h = null; for (let k = 3; k <= 9 && h === null; k++) if ([0, 2, 4].some(t => mod(N(q.ch + t) - (m - k), 12) === 0)) h = m - k; if (h !== null) add(p === 'strings' ? 'choir' : p === 'choir' ? 'flute' : 'strings', h, l.l, .065 * hush); }
    if (boss) { add('horn', m - 12 * Math.max(0, Math.ceil((m - 74) / 12)), l.l, .2); add('strings', m + (m < 72 ? 12 : m > 86 ? -12 : 0), l.l, .12); }
  }
  for (const d in s.drums) { const [pat, v, at] = s.drums[d], g = v * on(at); if (g <= 0) continue; if (pat === '~') { if (hash2(st, 3) > .93) hit(d, g * (.5 + hash2(st, 9) * .5), hash2(st, 5) * .5); } else if (pat[0] === '=') { const n = +pat.slice(1); if (q.n % n === n - 1 && b === (d === 'swell' ? B - 10 : B - 4)) hit(d, g); } else { const c = pat[b % pat.length]; if (VOL[c]) hit(d, g * VOL[c] * (last && b > B - 5 && d !== 'shake' ? 1.15 : 1)); } }
  if (last && L > .6 && b >= B - 4 && !boss) { const f = s.drums.tom ? 'tom' : s.drums.dum ? 'dum' : s.drums.kick ? 'taiko' : 'pulse'; if (s.drums.dum || s.drums.kick) hit(f, .16 + (b - B + 4) * .04); } // a small roll into the next section
  if (boss) {
    const c = BOSS.spic[b]; if (c) add('spic', N(tone(s, q.ch, +c)) + (s.root < 55 ? 12 : 0) - (s.root > 58 ? 12 : 0), 1, .2 * beat); if (b === 0 && q.n % 2 === 0 || b === 6 && q.n % 4 === 3) [0, 1, 2].forEach(k => add('horn', N(tone(s, q.ch, k)) - (s.root > 58 ? 12 : 0), b ? 2 : 5, .12));
    for (const d in BOSS.drums) { const [pat, v] = BOSS.drums[d]; if (pat[0] === '=') { if (q.n === 0 && b === 0) hit(d, v); } else if (VOL[pat[b]] && (d !== 'tom' || q.n % 2)) hit(d, v * VOL[pat[b]]); }
  }
  return out;
}
// World 2 dances in three. For the finale it has to march in four with the others.
export const IN_FOUR = { 2: { bar: 16, arps: [['harp', '0.2.3.5.4.3.2.3.', .18, .1], ['hand', '......5.......4.', .09, .3]], bass: ['bass', 'r.......f.....a.', .3, .35], drums: { dum: ['X.......o...x...', .3, .5], brush: ['....x.......x..o', .1, .5] } } };
export const chordAt = (s, i) => { const F = layout(s); return F.bars[Math.floor(mod(i, F.steps) / s.bar)].ch; };
// Finds a chord for every four beats of a tune it has never seen: the triad that holds the most of what is sung there.
export function harmony(notes, s, span = 4) {
  const end = notes[notes.length - 1][0] + 2, out = []; for (let b = 0; b < end; b += span) {
    let best = 0, top = -9; for (let ch = 0; ch < 7; ch++) { if (deg(0, s.sc, ch + 4) - deg(0, s.sc, ch) === 6) continue; let v = (b === 0 || b + span >= end) && ch === 0 ? .7 : 0; if (out.length && out[out.length - 1][1] === ch) v -= .3; notes.forEach(([at, d], i) => { const l = Math.min(b + span, notes[i + 1]?.[0] ?? end) - Math.max(b, at); if (l > 0) { const k = mod(d - ch, 7); v += l * (k === 0 || k === 2 || k === 4 ? 1 : k === 6 ? .3 : -.2); } }); if (v > top) { top = v; best = ch; } }
    out.push([b, best, Math.min(span, end - b)]);
  } return out;
}
