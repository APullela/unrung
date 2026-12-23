// What everything in the game sounds like when it happens. Anything with a pitch takes it from the chord that is
// sounding at that moment, so running, jumping and ringing are always part of the music.
import { SONGS, deg } from './score.js';
import { clamp } from '../core/math.js';
const hz = m => 440 * 2 ** ((m - 69) / 12), rnd = (a, b) => a + Math.random() * (b - a), any = a => a[Math.floor(Math.random() * a.length)];
// footsteps: [drum, loudness, speed] on moss, wet stone, iron, glass and frost
const GROUND = { 1: [['brush', .1, 1.3], ['dum', .05, 1.7]], 2: [['tek', .035, .7], ['drop', .035, .55]], 3: [['pipe', .035, 1.6], ['tek', .05, .62]], 4: [['tick', .08, .7], ['block', .035, 1.9]], 5: [['shake', .13, .55], ['brush', .08, .75]] };

// The mixing desk for effects, in decibels, set by measuring each one (tools/listen.mjs) against the music
const DB = { step: 10, jump: 14, land: 10, dash: 10, hum: 1, shatter: 6, slam: 2, blast: 2, poundStart: 10, note: 4, mote: 2, heart: 6, check: 4, goal: 1.5, ability: 2, bell: 4, hurt: 6, die: 1, respawn: 3, kill: 8, hit: 12, stun: 12, pop: 15, hop: 14, splashIn: 7, splashOut: 7, stroke: 10, bounce: 8, crumble: 8, crumbleOff: 8, grapple: 10, grappleMiss: 10, flip: 6, invert: 6, ch: 8, plateOn: 8, slowOff: 10, rewindOn: 5, rewindOff: 4, ghostEnd: 10, spit: 10, fuse: 10, lunge: 13, roar: 3, bossPhase: -3, choke: 4, clang: 7, bossHit: 2, echoOn: 2, ui: 8, uiNo: 6, uiBack: 5 };

export function effect(A, ev, sim) {
  const c = A.c, t = c.currentTime + .001, w = sim?.level.world || 1, s = !sim && A.song?.root ? A.song : SONGS[w], N = d => deg(s.root + (s.root < 58 ? 12 : 0), s.sc, d), K = (k, low) => A.tone(w, k, low), at = q => GROUND[w][q] || GROUND[w][0];
  // where it happened: to the left or right of Pim, and fainter with distance
  let v0 = 10 ** ((DB[ev.t] || 0) / 20), to = A.sfxB; if (sim && ev.x !== undefined) { const dx = ev.x - sim.p.x, far = clamp(1.25 - Math.abs(dx) / 22); if (far <= 0) return; v0 *= far; if (Math.abs(dx) > .6 && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(dx / 15, -.85, .85); p.connect(to); to = p; } } const out = A.gain(v0, to);
  const n = (p, m, v, dt = 0, dur = .4, o) => A.note(p, m, t + dt, dur, v, { out, ...o }), d = (q, v, dt = 0, rate = 1) => A.hit(q, t + dt, v, { out, rate }), O = (ty, f, dt, dur, v, o) => A.osc(ty, f, t + dt, dur, v, { out, ...o }), H = (dt, dur, v, o) => A.hiss(t + dt, dur, v, { out, ...o });
  // quick successes climb the chord, and a pause brings it back down
  const climb = () => { A.hop = t - (A.hopT || 0) < 1.15 ? Math.min(A.hop + 1, 7) : 0; A.hopT = t; return A.hop; };
  switch (ev.t) {
    case 'step': { A.foot = !A.foot; for (const [q, v, r] of GROUND[w]) d(q, v * rnd(.7, 1.15) * (A.foot ? 1 : .82), 0, r * rnd(.9, 1.12)); break; }
    case 'jump': { const two = ev.k === 2, k = climb(); n('harp', K(k + (two ? 1 : 0), 67), two ? .2 : .16, 0, .5); d('dum', two ? .06 : .13, 0, two ? 2 : 1.7); O('sine', two ? 420 : 260, 0, .15, .07, { f1: two ? 900 : 540 }); if (two) { n('hand', K(k + 3, 67), .07, .02); d('shake', .12, 0, 1.2); } break; }
    case 'land': { const v = clamp((ev.v || 4) / 20); if (v < .1) break; d('dum', .06 + v * .34, 0, 1.3 - v * .45); d(at(0)[0], .06 + v * .2, 0, at(0)[2] * .85); if (v > .7) d('taiko', (v - .6) * .7); break; }
    case 'dash': H(0, .26, .17, { f: 700, f1: 4600, q: .9 }); [0, 1, 2].forEach(i => n('spic', K(i + 1, 67), .13, i * .035, .1)); d('shake', .16, .02, .9); break;
    case 'hum': if (ev.src === 'foe') break; { const v = ev.src === 'pound' ? .55 : 1, m = K(0, 50); [[0, .3], [12, .2], [K(2, 50) - m, .2], [K(1, 50) - m + 12, .1]].forEach(([k, a], i) => n('hum', m + k, a * v, i * .012, .62, { a: .05, rel: .7, bend: -1.5 })); O('sine', hz(m), 0, 1, .16 * v, { a: .04 }); n('glass', K(3, 62) + 12, .06 * v, .06, .5, { a: .1 }); n('hand', K(0, 74), .05 * v, .03); break; }
    case 'shatter': d('crash', .16, 0, 1.9); for (let i = 0; i < 13; i++) n('tine', K(i % 6 + 3, 74) + any([0, 0, 12]), rnd(.05, .13), rnd(0, .38)); H(0, .35, .2, { f: 5600, type: 'highpass' }); d('snare', .16, 0, 1.6); break;
    case 'blast': case 'slam': d('taiko', .8, 0, .8); d('kick', .6, 0, .62); O('sine', 84, 0, .6, .4, { f1: 27 }); H(0, .5, .32, { f: 760, f1: 120, q: .5 }); d('tom', .2, .05, .6); break;
    case 'poundStart': H(0, .2, .1, { f: 2600, f1: 480 }); n('spic', K(0, 55), .2, 0, .1); O('sine', 700, 0, .22, .07, { f1: 190 }); break;
    case 'note': { const o = [0, 2, 4, 7, 9, 11], m = N(7 + o[(ev.deg ?? ev.n) % 6] + (ev.deg > 5 ? 12 : 0)); n('tine', m, .36); n('hand', m + 12, .1, .012); n('harp', m - 12, .14, 0, .6); break; }
    case 'mote': A.duck(4, .9); [0, 1, 2, 3, 4, 5].forEach((k, i) => n('hand', K(k, 74), .22, i * .075)); [0, 1, 2].forEach(k => n('choir', K(k, 67), .1, .1, .9, { a: .3, rel: .8 })); n('bell', K(0, 50), .16); d('swell', .05, 0, 2.6); break;
    case 'heart': n('harp', K(1, 67), .24); n('harp', K(2, 67), .24, .09); n('hum', K(0, 60), .12, 0, .5, { a: .06 }); break;
    case 'check': A.duck(5, 1.2); n('bell', N(0) - 12, .55); n('hand', N(0) + 12, .16); n('hand', N(4) + 12, .16, .2); [0, 1, 2, 3].forEach(k => n('strings', K(k, 60), .1, .05, 1.3, { a: .35, rel: .9 })); n('choir', K(3, 62), .09, .1, 1.2, { a: .4, rel: .8 }); break;
    case 'goal': A.duck(7, 2.8); n('bell', N(-14), .8); n('bell', N(-7), .7, .015); n('hand', N(7), .22, .02); d('taiko', .5, 0, .8); d('crash', .3); [4, 7, 9, 11, 14, 16, 18].forEach((k, i) => n('hand', N(k), .19, .6 + i * .13)); [0, 2, 4, 7].forEach((k, i) => { n('strings', N(k), .12, .06 + i * .02, 3, { a: .5, rel: 1.4 }); n('choir', N(k), .09, .3, 2.8, { a: .7, rel: 1.4 }); }); [-7, -3, 0].forEach(k => n('horn', N(k), .13, .05, 2.4, { a: .16, rel: .9 })); break;
    case 'ability': A.duck(8, 3); d('swell', .22, 0, 2.2); [0, 2, 4, 7, 9, 11, 14].forEach((k, i) => { n('tine', N(k), .26, .75 + i * .085); n('hand', N(k) + 12, .09, .76 + i * .085); }); [0, 2, 4, 7].forEach(k => { n('choir', N(k), .11, .7, 2.4, { a: .5, rel: 1.3 }); n('strings', N(k), .09, .7, 2.4, { a: .4, rel: 1.3 }); }); n('bell', N(-7), .5, .75); d('taiko', .4, .75, .7); break;
    case 'bell': { const m = K(ev.id % 5, 50); n('bell', m, .55); n('hand', m + 12, .13, .008); n('hum', m, .1, .05, .9, { a: .3, rel: 1 }); break; }
    case 'hurt': A.duck(7, .3); A.dip(700, .4); d('snare', .34, 0, 1.15); d('taiko', .42, 0, 1.2); n('horn', N(1) - 12, .24, 0, .16); n('horn', N(1) - 11, .24, 0, .16); O('square', 300, 0, .2, .06, { f1: 90, lp: 1300 }); n('hand', N(2) + 1, .12, .02); break;
    case 'die': A.duck(12, 1); A.dip(260, 1.3); d('taiko', .6, 0, .62); [7, 4, 2, 0, -3].forEach((k, i) => { n('tine', N(k), .2, i * .12); n('hum', N(k) - 12, .12, i * .12, .2, { a: .03, rel: .3 }); }); H(0, 1, .12, { f: 1500, f1: 160, q: .6 }); break;
    case 'respawn': d('swell', .1, 0, 3.4); n('hand', N(0), .16, .5); n('hand', N(4), .14, .58); n('hum', N(0) - 12, .12, .3, .4, { a: .2 }); break;
    case 'kill': { const k = climb(); d('clap', .16, 0, 1.4); d('dum', .34, 0, .85); H(0, .16, .12, { f: 1100, f1: 260 }); n('hand', K(k, 74), .22, .02); n('harp', K(k, 62), .18, .02); break; }
    case 'hit': case 'stun': d('block', .28, 0, rnd(.9, 1.1)); n('tine', K(1, 74), .12); break; case 'pop': O('sine', 480, 0, .08, .13, { f1: 960 }); d('block2', .1, 0, 1.7); break; case 'hop': d('dum', .08, 0, 1.9); O('sine', 300, 0, .1, .05, { f1: 520 }); break;
    case 'splashIn': case 'splashOut': { const v = Math.min(1, (ev.v || 4) / 14); H(0, .5, .08 + v * .2, { f: 1500, f1: 360, q: .6 }); d('snare', .1 + v * .14, 0, .62); for (let i = 0; i < 6; i++) d('drop', rnd(.05, .16), rnd(.04, .5), rnd(.7, 1.9)); break; } case 'stroke': H(0, .28, .08, { f: 620, f1: 250 }); d('drop', .07, .05, rnd(.5, .8)); break;
    case 'bounce': { const k = climb(); d('dum', .4, 0, 1.15); O('sine', 165, 0, .34, .2, { f1: 640 }); [0, 1, 2].forEach(i => n('marimba', K(k + i, 62), .26 - i * .04, i * .045)); break; }
    case 'crumble': H(0, .35, .12, { f: 420, q: .6 }); for (let i = 0; i < 6; i++) d(any(['block2', 'tek']), rnd(.05, .13), rnd(0, .34), rnd(.45, .8)); break; case 'crumbleOff': H(0, .5, .16, { f: 260, q: .5 }); d('tom', .2, 0, .55); for (let i = 0; i < 7; i++) d('block2', rnd(.06, .14), rnd(0, .4), rnd(.35, .6)); break;
    case 'grapple': d('tek', .3, 0, 1.3); H(0, .12, .12, { f: 1800, f1: 5200 }); n('harp', K(2, 62), .3, .04, .8); n('harp', K(4, 62), .16, .07, .8); break; case 'grappleMiss': d('tek', .12, 0, .8); H(0, .1, .06, { f: 3000, f1: 1400 }); break;
    case 'flip': case 'invert': { const up = ev.g < 0; O('sine', 200, 0, .55, .12, { f1: up ? 820 : 66 }); [0, 1, 2, 3].forEach(i => n('glass', K(up ? i : 3 - i, 67), .1, i * .06, .4, { a: .04, bend: up ? -5 : 5 })); d('swell', .05, 0, 4); break; }
    case 'quench': H(0, 3, .36, { f: 4800, f1: 700, q: .4 }); d('crash', .24, 0, .6); d('taiko', .5, 0, .5); O('sine', 60, 0, 1.6, .3, { f1: 30 }); break;
    case 'ch': if (ev.v) { H(0, .35, .06, { f: 320, q: 2 }); d('pipe', .12, 0, .5); d('ratchet', .1, .03, .6); } break; case 'plateOn': d('tock', .4, 0, .5); d('dum', .22, 0, .7); n('harp', K(0, 50), .16, .02); break;
    case 'slowOn': O('sine', 620, 0, .7, .14, { f1: 130 }); d('pulse', .4); for (let i = 0; i < 5; i++) d('tick', .16 - i * .02, .05 + i * i * .035, 1 - i * .12); break; case 'slowOff': O('sine', 150, 0, .35, .1, { f1: 560 }); for (let i = 0; i < 5; i++) d('tick', .08 + i * .02, .32 - (4 - i) ** 2 * .02, .6 + i * .1); break;
    case 'rewindOn': d('swell', .22, 0, 2.6); H(0, .8, .14, { f: 500, f1: 5200 }); [9, 7, 4, 2, 0].forEach((k, i) => n('glass', N(k), .1, i * .07, .12, { a: .03 })); d('ratchet', .2, .05, 1.4); break; case 'rewindOff': n('bell', K(0, 50), .3); n('hand', K(0, 74), .1); break; case 'ghostEnd': n('glass', K(2, 74), .08, 0, .3, { bend: 2 }); break;
    case 'spit': O('sine', 260, 0, .15, .12, { f1: 640 }); d('drop', .16, 0, .6); break; case 'fuse': H(0, .7, .1, { f: 6000, q: 2 }); d('tick', .12, 0, 1.4); break; case 'lunge': H(0, .22, .14, { f: 1500, f1: 3800 }); n('horn', N(-7), .14, 0, .14); break;
    case 'roar': roar(A, n, d, O, H, N, w); break; case 'choke': n('bell', K(1, 50), .4); H(0, .5, .08, { f: 800 }); n('horn', N(-3), .16, 0, .3, { bend: 3 }); break;
    case 'clang': d('anvil', .3, 0, rnd(.75, 1.1)); d('pipe', .16, 0, 1.3); break;
    case 'bossHit': A.duck(4, .35); d('taiko', .8, 0, .9); d('anvil', .2, 0, .8); d('crash', .18, 0, 1.3); n('bell', N(-7), .5); n('hand', K(3, 67), .22, .02); [0, 1, 2].forEach(k => n('horn', K(k, 50), .15, .02, .3)); O('sine', 140, 0, .3, .3, { f1: 40 }); break;
    case 'bossPhase': roar(A, n, d, O, H, N, w); n('bell', N(-14), .7); for (let i = 0; i < 10; i++) d('taiko', .16 + i * .045, .15 + i * .075, .9); break;
    case 'bossDie': A.duck(9, 3); d('taiko', 1, 0, .55); d('crash', .5, 0, .8); O('sine', 80, 0, 2.2, .45, { f1: 24 }); H(0, 2, .32, { f: 900, f1: 90, q: .4 }); for (let i = 0; i < 9; i++) d(any(['tom', 'taiko', 'block2']), rnd(.12, .34), .15 + i * .13, rnd(.5, .9)); [0, 4, 7, 11].forEach((k, i) => { n('bell', N(k) - 12, .42, .5 + i * .22); n('hand', N(k) + 12, .16, .52 + i * .22); }); [0, 2, 4, 7].forEach(k => n('choir', N(k), .12, 1.1, 2.6, { a: .8, rel: 1.6 })); break;
    case 'echoOn': n('hum', K(2, 72), .12, 0, .3, { a: .04 }); break; case 'foeRing': n('horn', N(-7), .16, 0, .5); n('horn', N(-7) + 1, .13, .02, .5); n('dark', N(-14), .2, 0, .6, { a: .05 }); break;
    case 'ui': d('tick', .16, 0, 1.1); n('tine', N(7), .09); break; case 'uiGo': d('tock', .16); [0, 2, 4, 7].forEach((k, i) => n('hand', N(k + 7), .15, i * .045)); n('harp', N(0), .2, 0, .8); break; case 'uiNo': d('dum', .3, 0, .8); d('block2', .2, .02, .8); break; case 'uiBack': d('tick', .14, 0, .85); n('tine', N(4), .1); n('tine', N(0), .1, .06); break;
  }
}
// Each keeper of a bell has its own throat: wood, water, iron, glass, clockwork
function roar(A, n, d, O, H, N, w) {
  A.duck(5, .8); d('taiko', .6, 0, .6); for (const k of [-13, 0, 11]) O('sawtooth', 72, 0, .95, .1, { f1: 46, det: k * 3, lp: 560, a: .06 }); H(0, .8, .16, { f: 300, q: .7 }); const low = N(-14);
  if (w === 1) for (let i = 0; i < 9; i++) { n('marimba', low + 12 + [0, 1, 6][i % 3], .2, i * .045, .1); d('block2', .16, i * .06, .4 + i * .03); }
  else if (w === 2) [0, 1, 6, 11].forEach(k => n('choir', low + 24 + k, .12, 0, .9, { a: .12, bend: 4, rel: .6 }));
  else if (w === 3) { [0, 6, 13].forEach(k => n('horn', low + 12 + k, .22, 0, .8, { bend: -4 })); d('anvil', .2, .02, .5); H(0, 1, .14, { f: 2600, f1: 700, q: .4 }); }
  else if (w === 4) [0, 1, 6, 7].forEach((k, i) => n('glass', low + 24 + k, .14, i * .04, .9, { a: .1, bend: -7 }));
  else { d('ratchet', .5, 0, .5); d('ratchet', .4, .3, .4); n('bell', low + 1, .4); n('bell', low + 7, .3, .05); }
}
// Things that live far away and are heard only now and then
export function creature(A, w) {
  const t = A.c.currentTime + .05, L = A.air.gain.value / .24, p = A.c.createStereoPanner?.(), out = A.gain(L, p || A.far); if (p) { p.pan.value = rnd(-.9, .9); p.connect(A.far); } const s = SONGS[w], N = k => deg(s.root + (s.root < 58 ? 12 : 0), s.sc, k), n = (q, m, v, dt, dur = .3, o) => A.note(q, m, t + dt, dur, v, { out, ...o }), d = (q, v, dt, rate) => A.hit(q, t + dt, v, { out, rate });
  const pip = (f, f1, dt, dur, v) => A.osc('sine', f, t + dt, dur, v, { f1, a: dur * .3, out });
  if (w === 1) { const k = Math.random(), f = rnd(2300, 3400); if (k < .3) { pip(hz(N(11)), hz(N(11)) * .98, 0, .2, .09); pip(hz(N(9)), hz(N(9)) * .97, .26, .3, .09); } else if (k < .65) for (let i = 0; i < 4 + rnd(0, 6); i++) pip(f * (i % 2 ? 1.18 : 1), f * (i % 2 ? 1.05 : 1.14), i * .075, .06, .05); else for (let i = 0; i < 3; i++) pip(f * 1.3, f * .86, i * .19, .13, .05); }
  else if (w === 2) { if (Math.random() < .86) for (let i = 0; i < rnd(1, 3); i++) d('drop', rnd(.14, .34), i * rnd(.1, .4), rnd(.65, 1.7)); else n('hum', N(any([0, 2, 4])) - 12, .1, 0, 1.6, { a: .7, rel: 1.4, bend: -2 }); }
  else if (w === 3) { const k = Math.random(); if (k < .5) { const r = rnd(.45, .62); d('anvil', .12, 0, r); if (k < .3) d('anvil', .08, .46, r); } else if (k < .8) A.hiss(t, rnd(.6, 1.3), .05, { f: 3400, f1: 2200, q: .5, a: .12, out }); else d('taiko', .2, 0, .5); }
  else if (w === 4) { const k = any([0, 2, 4, 6, 8, 9]); n('tine', N(k + 7), .12, 0); if (Math.random() < .4) n('glass', N(k), .1, .1, 1.2, { a: .5, rel: 1.4 }); }
  else { const k = Math.random(); if (k < .5) for (let i = 0; i < 4; i++) d(i % 2 ? 'tock' : 'tick', .1, i * .5, .7); else if (k < .85) d('ratchet', .12, 0, rnd(.5, .8)); else n('bell', s.root - 12, .2, 0, 6); }
}
