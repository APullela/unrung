// Every instrument in the band is made here from arithmetic when the game starts. There are no recordings.
// Each one is a list of zones: a note number, one or two channels, and whether it loops.
import { rng } from '../core/math.js';
const TAU = Math.PI * 2, hz = m => 440 * 2 ** ((m - 69) / 12), SR = 44100, PR = 32000;

function ifft(re, im) {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  const C = new Float64Array(n >> 1), S = new Float64Array(n >> 1); for (let i = 0; i < n >> 1; i++) { C[i] = Math.cos(TAU * i / n); S[i] = Math.sin(TAU * i / n); }
  for (let len = 2; len <= n; len <<= 1) { const h = len >> 1, q = n / len; for (let i = 0; i < n; i += len) for (let k = 0; k < h; k++) { const a = i + k, b = a + h, c = C[k * q], s = S[k * q], xr = re[b] * c - im[b] * s, xi = re[b] * s + im[b] * c; re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi; } }
}
const level = (chs, peak) => { let p = 1e-9; for (const c of chs) for (const v of c) p = Math.max(p, Math.abs(v)); for (const c of chs) for (let i = 0; i < c.length; i++) c[i] *= peak / p; return chs; };
const loud = (chs, rms) => { let s = 0, n = 0; for (const c of chs) { for (const v of c) s += v * v; n += c.length; } const k = rms / Math.sqrt(s / n + 1e-12); for (const c of chs) for (let i = 0; i < c.length; i++) c[i] *= k; return chs; };

// A whole section on one note. Each overtone is a soft band of frequencies and not a line, so it shimmers the way many
// players do, and because the sound is built from its spectrum it repeats without a seam. (Nasca's PADsynth method.)
function section(m, { amp, cents = 30, grow = 1, air, stereo = true, seed = 1, n = 65536 }) {
  const f0 = hz(m), mag = new Float64Array(n >> 1), R = rng(seed * 131 + m); for (let h = 1; h * f0 < PR * .47; h++) { const f = h * f0, a = amp(h, f); if (a < 2e-5) continue; const w = Math.max(.7, (2 ** (cents / 1200) - 1) * f0 * h ** grow / PR * n * .5), c = f / PR * n; for (let i = Math.max(1, Math.floor(c - 3.4 * w)); i <= c + 3.4 * w && i < mag.length; i++) { const x = (i - c) / w; mag[i] += a / Math.sqrt(w) * Math.exp(-x * x); } }
  if (air) for (let i = 1; i < mag.length; i++) mag[i] += air(i / n * PR) * .012;
  return loud((stereo ? [0, 1] : [0]).map(() => { const re = new Float64Array(n), im = new Float64Array(n); for (let i = 1; i < mag.length; i++) if (mag[i]) { const p = R() * TAU; re[i] = mag[i] * Math.cos(p); im[i] = mag[i] * Math.sin(p); } ifft(re, im); return Float32Array.from(re); }), .16);
}
const bump = (f, c, w) => { const x = (f - c) / w; return 1 / (1 + x * x); }, vowel = F => f => F.reduce((s, [c, w, a]) => s + a * bump(f, c, w), 0);
const AH = vowel([[790, 95, 1], [1180, 110, .62], [2850, 170, .3], [3800, 200, .2], [4950, 260, .09]]), OO = vowel([[340, 70, 1], [760, 90, .34], [2650, 200, .07], [3500, 240, .05]]);

// A string set moving: a burst of noise runs round a loop as long as one vibration and loses a little brightness each time (Karplus and Strong).
function string(m, secs, { soft = .5, hold = 3, pick = .17, body = [], tick = 0, seed = 1 }) {
  const f = hz(m), N = Math.floor(SR * secs), y = new Float32Array(N), R = rng(seed * 77 + m), P = SR / f - soft, n0 = Math.floor(P - .3), fr = P - n0, ap = (1 - fr) / (1 + fr), g = 10 ** (-3 / (f * hold)), d = new Float64Array(n0), br = .25 + .6 * Math.min(1, f / 900); let lp = 0;
  for (let i = 0; i < n0; i++) { lp += ((R() * 2 - 1) - lp) * br; d[i] = lp; } const e = d.slice(), k = Math.max(1, Math.round(n0 * pick)); let mean = 0; for (let i = 0; i < n0; i++) { d[i] = e[i] - e[(i - k + n0) % n0]; mean += d[i] / n0; } for (let i = 0; i < n0; i++) d[i] -= mean;
  let i = 0, x1 = 0, a1 = 0, b1 = 0; for (let n = 0; n < N; n++) { const x = d[i], lo = ((1 - soft) * x + soft * x1) * g; x1 = x; const o = ap * lo + a1 - ap * b1; a1 = lo; b1 = o; d[i] = o; y[n] = x; i = i + 1 === n0 ? 0 : i + 1; }
  let o = y; for (const [c, q, a] of body) { const r = Math.exp(-Math.PI * c / q / SR), k1 = 2 * r * Math.cos(TAU * c / SR), z = new Float32Array(N); let p = 0, s = 0; for (let n = 0; n < N; n++) { const v = y[n] * (1 - r) * 2 + k1 * p - r * r * s; s = p; p = v; z[n] = v; } if (o === y) o = y.slice(); for (let n = 0; n < N; n++) o[n] += z[n] * a; }
  if (tick) for (let n = 0; n < 260; n++) o[n] += (R() * 2 - 1) * tick * Math.exp(-n / 60); fade(o); return level([o], .5);
}
const fade = o => { const n = o.length, k = Math.min(n, 2600); for (let i = 0; i < k; i++) o[n - 1 - i] *= i / k; for (let i = 0; i < 24; i++) o[i] *= i / 24; return o; };

// Something struck: a sum of ringing overtones [ratio, strength, seconds to fade]. With `split` every overtone is a close pair that beats, as cast metal does.
function struck(m, secs, parts, { split = 0, noise = [], seed = 1, stereo = split > 0, peak = .5 } = {}) {
  const f0 = hz(m), N = Math.floor(SR * secs), out = stereo ? [new Float32Array(N), new Float32Array(N)] : [new Float32Array(N)], R = rng(seed * 57 + m);
  const ring = (c, f, a, t60, ph) => { if (f > SR * .46) return; const w = TAU * f / SR, r = 10 ** (-3 / (t60 * SR)), k = 2 * r * Math.cos(w), r2 = r * r; let y1 = Math.sin(ph) * a, y2 = Math.sin(ph - w) * a / r; for (let n = 0; n < N; n++) { const v = k * y1 - r2 * y2; y2 = y1; y1 = v; c[n] += v; } };
  parts.forEach(([q, a, t], i) => { const f = f0 * q, s = split * (.5 + R()) * (i % 3 === 1 ? 1.6 : 1), pan = i % 2 ? .75 : .25; if (stereo) { ring(out[0], f * (1 - s), a * (1.25 - pan), t, R() * TAU); ring(out[1], f * (1 + s), a * (.25 + pan), t * (.9 + R() * .2), R() * TAU); ring(out[i % 2], f * (1 + s * .4), a * .35, t * .8, R() * TAU); } else ring(out[0], f, a, t, R() * .6); });
  for (const [c, q, a, t] of noise) out.forEach(o => hiss(o, c, q, a, t, R)); out.forEach(fade); return level(out, peak);
}
function hiss(o, c, q, a, t60, R, at = 0, rise = 0) { const r = Math.exp(-Math.PI * c / q / SR), k = 2 * r * Math.cos(TAU * c / SR), g = 10 ** (-3 / (t60 * SR)); let y1 = 0, y2 = 0, e = 1; const n1 = Math.min(o.length, Math.floor(at * SR + t60 * SR * 1.2)), up = rise * SR; for (let n = Math.floor(at * SR), i = 0; n < n1; n++, i++) { const v = (R() * 2 - 1) * (1 - r) + k * y1 - r * r * y2; y2 = y1; y1 = v; if (i > up) e *= g; o[n] += v * a * (i < up ? (i / up) ** 2 : e) * 3; } }
// A skin: the pitch drops as the drum settles
function skin(f, secs, { drop = 1.6, fall = .035, ring = [[1, 1], [1.59, .5], [2.14, .32], [2.65, .2]], t60 = .4, slap = [], drive = 1, peak = .8, seed = 1 }) {
  const N = Math.floor(SR * secs), o = new Float32Array(N), R = rng(seed); for (const [q, a] of ring) { let p = 0; const t = t60 / q ** .8; for (let n = 0; n < N; n++) { const s = n / SR; p += TAU * f * q * (1 + (drop - 1) * Math.exp(-s / fall)) / SR; o[n] += Math.sin(p) * a * 10 ** (-3 * s / t); } } for (const [c, q, a, t] of slap) hiss(o, c, q, a, t, R); if (drive > 1) for (let n = 0; n < N; n++) o[n] = Math.tanh(o[n] * drive) / Math.tanh(drive); fade(o); return level([o], peak);
}
const only = (secs, f, peak = .5, seed = 3) => { const o = new Float32Array(Math.floor(SR * secs)); f(o, rng(seed)); fade(o); return level([o], peak); };

const BELL = [[.5, .42, 7], [1, .7, 4.6], [1.19, .55, 3.6], [1.5, .2, 2.2], [2, 1, 2.8], [2.51, .3, 1.5], [2.66, .24, 1.4], [3.01, .5, 1.3], [4.02, .3, .8], [4.17, .34, .8], [5.43, .24, .5], [6.79, .17, .34], [8.21, .12, .24], [9.7, .08, .18]];
const HAND = [[1, 1, 3.4], [2, .16, 1.6], [3, .52, 1.4], [4.1, .1, .8], [5.42, .24, .5], [6.7, .08, .4], [8.08, .13, .26], [10.4, .07, .16]], TINE = [[1, 1, 1.9], [2.01, .1, 1], [2.76, .12, .5], [5.4, .3, .34], [8.93, .16, .16], [13.3, .07, .08]];
const Z = (lo, hi, by) => { const a = []; for (let m = lo; m <= hi; m += by) a.push(m); return a; };
// name: [notes to make, how, does it loop, sample rate]
export const BAND = {
  tine: [Z(60, 96, 6), m => struck(m, 1.7, TINE, { noise: [[5200, 1.2, .16, .03]] })],
  harp: [Z(40, 94, 6), m => string(m, 2.6 - (m - 40) * .018, { soft: .34, hold: 3.6 - (m - 40) * .035, pick: .21, body: [[210, 5, .5], [430, 6, .35]], tick: .05 })],
  warm: [Z(43, 79, 9), m => section(m, { amp: (h, f) => h ** -1.7 / (1 + (f / 2600) ** 2), cents: 26, grow: .9 }), 1],
  strings: [Z(38, 86, 8), m => section(m, { amp: (h, f) => h ** -1.05 / (1 + (f / 5600) ** 4) * (.55 + .7 * bump(f, 290, 90) + .5 * bump(f, 520, 130) + .95 * bump(f, 2700, 1100)), cents: 34, grow: .95, air: f => .25 * bump(f, 4200, 2600) }), 1],
  flute: [Z(64, 92, 7), m => section(m, { amp: (h, f) => [0, 1, .42, .2, .075, .05, .022, .014, .008][h] || 0, cents: 7, grow: .6, stereo: false, air: f => .5 * bump(f, hz(m) * 2, 420) + .32 * bump(f, 5200, 2800) }), 1],
  bass: [Z(26, 56, 6), m => string(m, 2, { soft: .42, hold: 2.4, pick: .3, body: [[95, 4, .7], [190, 5, .6], [720, 3, .3]], tick: .12 })],
  hand: [Z(58, 90, 8), m => struck(m, 2.5, HAND, { split: .0007, noise: [[3400, 1.5, .12, .02]] })],
  bell: [Z(40, 73, 11), m => struck(m, 5, BELL, { split: .0011, noise: [[2300, 1.2, .2, .04], [5200, 1.4, .1, .02]] })],
  choir: [Z(50, 85, 5), m => section(m, { amp: (h, f) => h ** -.95 * AH(f), cents: 30, grow: .8, air: f => .5 * AH(f) + .2 * bump(f, 6400, 2600) }), 1],
  hum: [Z(46, 76, 6), m => section(m, { amp: (h, f) => h ** -.8 * OO(f), cents: 26, grow: .8, air: f => .3 * OO(f) }), 1],
  marimba: [Z(40, 82, 6), m => struck(m, 1.2, [[1, 1, .9 - (m - 40) * .008], [3.93, .34, .22], [9.6, .14, .07], [15.2, .06, .04]], { noise: [[1700, 1, .2, .02]] })],
  horn: [Z(40, 72, 8), m => section(m, { amp: (h, f) => h ** -.55 / (1 + (f / 1150) ** 3.2), cents: 12, grow: .7, stereo: false }), 1],
  dark: [Z(31, 61, 10), m => section(m, { amp: (h, f) => h ** -.9 / (1 + (f / 620) ** 3), cents: 40 }), 1],
  glass: [Z(62, 94, 8), m => section(m, { amp: (h, f) => [0, 1, .3, .16, .09, .02, .05, 0, .03][h] || 0, cents: 5, grow: .5, stereo: false, air: f => .16 * bump(f, 7200, 3000) }), 1],
  air: [Z(48, 84, 12), m => section(m, { amp: (h, f) => ({ 1: 1, 2: .5, 3: .34, 4: .1, 5: .16, 8: .1, 12: .05 })[h] || 0, cents: 58, grow: .7, air: f => .3 * bump(f, 5200, 3000) }), 1],
  // One throat instead of a section: the four vowels that everybody in the story speaks with
  ...Object.fromEntries(Object.entries({ ah: [[790, 95, 1], [1220, 110, .6], [2850, 170, .26], [3800, 200, .14]], eh: [[540, 80, 1], [1840, 130, .42], [2550, 160, .3], [3700, 200, .12]], ee: [[310, 60, 1], [2230, 130, .34], [2980, 170, .3], [3800, 220, .14]], oh: [[450, 75, 1], [840, 95, .5], [2700, 180, .1], [3500, 240, .06]] }).map(([k, F]) => { const V = vowel(F); return [k, [Z(48, 84, 4), m => section(m, { amp: (h, f) => h ** -.55 * V(f), cents: 5, grow: .4, stereo: false, n: 16384, air: f => .5 * V(f) + .15 * bump(f, 6200, 2400), seed: k.charCodeAt(0) }), 1]]; })),
  spic: [Z(43, 85, 6), m => { const [a] = section(m, { amp: (h, f) => h ** -.95 / (1 + (f / 5200) ** 4) * (.6 + .6 * bump(f, 320, 110) + 1.1 * bump(f, 2600, 1100)), cents: 20, stereo: false, n: 32768, seed: 5 }), o = new Float32Array(PR * .42), R = rng(m); for (let i = 0; i < o.length; i++) { const t = i / PR; o[i] = (a[i] + (R() * 2 - 1) * .12 * Math.exp(-t * 60)) * Math.min(1, t / .006) * Math.exp(-t * 9); } return level([o], .5); }, 0, PR],
};
// The drums are single sounds, played as they are
export const DRUMS = {
  kick: () => skin(52, .6, { drop: 3.4, fall: .022, t60: .42, slap: [[2600, .8, .14, .012]], drive: 1.6 }), taiko: () => skin(68, 1.3, { drop: 1.5, fall: .05, t60: .95, ring: [[1, 1], [1.5, .5], [1.98, .4], [2.44, .3], [3.2, .16]], slap: [[420, 1, .5, .06], [1900, .8, .2, .02]], drive: 1.3, seed: 4 }), tom: () => skin(112, .8, { drop: 1.5, fall: .04, t60: .5, slap: [[900, 1, .25, .03]], seed: 5 }),
  dum: () => skin(98, .7, { drop: 1.25, fall: .03, t60: .5, ring: [[1, 1], [2.02, .34], [3.05, .12]], slap: [[700, 1.2, .2, .03]], seed: 6 }), tek: () => skin(330, .25, { drop: 1.1, fall: .01, t60: .13, slap: [[2400, 1.4, .6, .05]], seed: 7 }), block: () => struck(84, .3, [[1, 1, .13], [1.62, .6, .09], [2.9, .3, .05]], { noise: [[2100, 1, .2, .01]], peak: .6 }), block2: () => struck(79, .3, [[1, 1, .15], [1.55, .6, .1], [3.1, .3, .05]], { noise: [[1500, 1, .2, .01]], peak: .6, seed: 2 }),
  shake: () => only(.16, (o, R) => hiss(o, 7600, 1.1, 1, .09, R, 0, .018)), hat: () => only(.12, (o, R) => { hiss(o, 9200, 1.6, 1, .06, R); hiss(o, 6300, 3, .5, .05, R); }), ride: () => { const [a] = struck(86, 1.4, [[1, .5, .9], [1.34, .6, .8], [1.87, .5, .8], [2.41, .6, .6], [3.13, .6, .5], [4.07, .5, .4], [5.3, .4, .3]], { noise: [[8200, .8, .5, .5]] }); return [a]; },
  snare: () => only(.4, (o, R) => { hiss(o, 2300, .7, 1, .17, R); hiss(o, 5600, .8, .7, .13, R); const [s] = skin(185, .4, { drop: 1.3, fall: .012, t60: .13 }); for (let i = 0; i < s.length; i++) o[i] += s[i] * .5; }), brush: () => only(.34, (o, R) => { hiss(o, 3600, .6, 1, .2, R, 0, .03); }), clap: () => only(.36, (o, R) => { for (const t of [0, .011, .021]) hiss(o, 1500, 1.4, .7, .02, R, t); hiss(o, 1700, 1, 1, .14, R, .03); }),
  anvil: () => struck(91, 1.5, [[1, 1, 1.1], [1.48, .8, .9], [2.17, .7, .7], [2.93, .6, .5], [3.86, .4, .4], [5.1, .3, .24]], { split: .002, noise: [[4400, 1, .5, .02]] }), pipe: () => struck(67, .8, [[1, 1, .5], [2.32, .7, .4], [4.1, .5, .24], [6.2, .3, .14]], { noise: [[1800, 1, .3, .02]], seed: 3 }),
  tick: () => struck(98, .09, [[1, 1, .03], [1.7, .7, .02]], { noise: [[4800, 1.6, .7, .012]], peak: .5 }), tock: () => struck(93, .1, [[1, 1, .035], [1.6, .7, .025]], { noise: [[3300, 1.4, .7, .014]], peak: .5, seed: 2 }), ratchet: () => only(.3, (o, R) => { for (let i = 0; i < 6; i++) hiss(o, 3600 + i * 130, 3, .7 - i * .08, .02, R, i * .037); }),
  drop: () => only(.5, o => { let p = 0; for (let n = 0; n < o.length; n++) { const t = n / SR; p += TAU * (620 + 900 * (1 - Math.exp(-t * 34))) / SR; o[n] = Math.sin(p) * Math.exp(-t * 17) * Math.min(1, t / .003); } }), pulse: () => skin(41, 1.4, { drop: 1.2, fall: .1, t60: 1, ring: [[1, 1], [2, .3], [3, .12]], drive: 1.8 }),
  swell: () => only(2.6, (o, R) => { hiss(o, 6200, .5, 1, .5, R, 0, 2.1); hiss(o, 9800, .8, .6, .4, R, 0, 2.2); }, .6), crash: () => only(2.8, (o, R) => { hiss(o, 5400, .4, 1, 1.9, R); hiss(o, 9600, .7, .8, 1.4, R); const [s] = struck(80, 2.6, [[1, .4, 1.6], [1.41, .5, 1.5], [2.09, .5, 1.3], [2.77, .5, 1.1], [3.9, .4, .8]]); for (let i = 0; i < s.length; i++) o[i] += s[i] * .25; }, .7),
};
export const ORDER = ['tine', 'harp', 'warm', 'strings', 'bass', '*', 'hand', 'bell', 'ah', 'eh', 'ee', 'oh', 'flute', 'marimba', 'hum', 'choir', 'horn', 'dark', 'glass', 'air', 'spic'];
// Makes the whole band piece by piece, most wanted first
export function* forge(which = ORDER) {
  for (const n of which) if (n === '*') for (const k in DRUMS) yield { drum: k, ch: DRUMS[k](), rate: SR }; else { const [notes, make, loop = 0, rate = loop ? PR : SR] = BAND[n]; for (const m of notes) yield { name: n, m, ch: make(m), loop, rate }; }
}

// Rooms. Separate early echoes, then a tail in which every part of the spectrum dies at its own speed: treble first, as in air.
// Phones get a smaller hall: a long one costs more than the whole band.
const ROOMS = { hall: [2.8, .02, [3, 2.9, 2.3, 1.35, .6], 1], small: [1.2, .014, [1.3, 1.3, 1.1, .8, .4], .7], room: [.45, .003, [.42, .45, .42, .34, .22], .45] };
export function room(name, rate, small) {
  const [secs, gap, T, size] = ROOMS[small && name === 'hall' ? 'small' : name], N = Math.floor(rate * secs), cut = [250, 1000, 3000, 7000].map(f => 1 - Math.exp(-TAU * f / rate)); return [0, 1].map(k => {
    const o = new Float32Array(N), R = rng(k * 97 + name.length * 13 + 5), l = [0, 0, 0, 0], g = T.map(t => 10 ** (-3 / (t * rate))), e = [1, 1, 1, 1, 1], n0 = Math.floor(gap * rate), up = .03 * size * rate;
    for (let n = n0, i = 0; n < N; n++, i++) { let x = R() * 2 - 1, below = 0, s = 0; for (let j = 0; j < 4; j++) { l[j] += (x - l[j]) * cut[j]; s += (l[j] - below) * e[j] * (j ? 1 : 1.5); below = l[j]; e[j] *= g[j]; } s += (x - below) * e[4] * .7; e[4] *= g[4]; o[n] = s * Math.min(1, (i / up) ** 1.5); }
    for (let j = 0; j < 11; j++) { const at = Math.floor((gap * .5 + (.004 + j * .0063 + R() * .006) * size) * rate); if (at < N) o[at] += (R() < .5 ? -1 : 1) * .9 * .84 ** j; } const f = Math.floor(rate * .05); for (let i = 0; i < f; i++) o[N - 1 - i] *= i / f; return o;
  });
}
// The sound of simply being somewhere: eight seconds of air that joins up with itself. Every swell fits the loop a whole number of times.
const PLACES = {
  1: { air: [[[520, 380], 1, .55, 2], [[3800, 2600], .5, .8, 3], [[7200, 2500], .16, .9, 3]] }, // leaves
  2: { air: [[[170, 150], 1, .4, 1], [[620, 260], .34, .7, 3], [[1500, 700], .1, .8, 5]], blip: [70, (R, t) => Math.sin(TAU * (260 + 520 * R.f) * t * (1 + t * 9)) * Math.exp(-t * 46) * .5, .09] }, // water in stone
  3: { air: [[[70, 60], 1, .3, 2], [[260, 200], .42, .5, 5], [[1300, 900], .06, .5, 7]], blip: [260, (R, t) => (R() * 2 - 1) * Math.exp(-t * (300 + 900 * R.f)) * .8, .012] }, // a furnace, crackling
  4: { air: [[[165, 5], .7, .5, 1], [[247, 6], .5, .6, 2], [[659, 9], .16, .8, 3], [[5200, 2400], .1, .8, 2]] }, // a hum with a fifth in it, and high thin air
  5: { air: [[[420, 60], .9, .9, 2], [[560, 50], .6, .95, 3], [[230, 160], .8, .4, 1], [[6400, 3000], .16, .6, 5]] }, // wind that has found a gap
};
export function place(w) {
  const n = 262144, { air, blip } = PLACES[w], chs = [0, 1].map(k => { const o = new Float32Array(n), R = rng(w * 31 + k * 7); for (const [[f, wd], a, depth, turns] of air) { const re = new Float64Array(n), im = new Float64Array(n); let e = 0; for (let i = 1; i < n >> 1; i++) { const x = (i / n * PR - f) / wd; if (x < -7 || x > 7) continue; const m = Math.exp(-x * x * .5), p = R() * TAU; re[i] = m * Math.cos(p); im[i] = m * Math.sin(p); e += m * m; } ifft(re, im); const g = a / Math.sqrt(e), ph = (w + f) % 7 + k * .7; for (let i = 0; i < n; i++) { const u = i / n * TAU; o[i] += re[i] * g * (1 - depth * (.5 + .32 * Math.sin(u * turns + ph) + .18 * Math.sin(u * (turns * 2 + 1) + ph * 2))); } } return o; });
  if (blip) { const R = rng(w * 7), L = Math.floor(blip[2] * PR); for (let j = 0; j < blip[0]; j++) { const at = Math.floor(R() * n), pan = R(), a = .25 + R() ** 3; R.f = R(); for (let i = 0; i < L; i++) { const v = blip[1](R, i / PR) * a * Math.min(1, i / 20); chs[0][(at + i) % n] += v * (1 - pan); chs[1][(at + i) % n] += v * pan; } } }
  return { ch: loud(chs, .1), rate: PR };
}
