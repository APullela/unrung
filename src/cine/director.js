// Plays a scene: cuts between sets, runs action cues, shows captions, drives fades.
import { Stage, camAt } from './stage.js';
import { SCENES } from './scenes.js';
import { clamp } from '../core/math.js';
export class Director {
  constructor(r, audio, ui) { this.r = r; this.audio = audio; this.ui = ui; }
  play(id, done, melodies) {
    this.S = SCENES[id]; this.id = id; this.done = done; this.mel = melodies; this.sets = new Map(); this.i = -1; this.t = 0; this.hold = 0; this.r.wn = 0; this.ui.cine(true, this.S.title); this.next();
  }
  set(shot) { const k = shot.set[0] + ':' + shot.set[2]; let s = this.sets.get(k); if (!s) { s = new Stage(this.r, shot.set[0], shot.set[1], { seed: shot.set[2] }); this.sets.set(k, s); s.cue = (n, a) => this.cue(n, a, s); } return s; }
  cue(n, a) {
    const A = this.audio; if (!A.c) return; const t = A.c.currentTime + .02;
    switch (n) {
      case 'bell': A.bell(146.8 * [1, 1.125, 1.25, 1.333, 1.5, 1.875][a], t, .6, 5); A.bell(587 * [1, 1.125, 1.25, 1.333, 1.5, 1.875][a], t + .01, .12, 3); break;
      case 'goal': A.sfx({ t: 'goal' }); break; case 'laugh': A.laugh(t); break; case 'toll': A.toll(a, t); break;
      case 'hush': A.stop(); A.at(0); A.hiss(t, 3.4, .35, { f: 2600, f1: 90, q: .5 }); A.osc('sine', 120, t, 3, .4, { f1: 26 }); A.note('strings', 74, t, 1.2, .12, { a: .1, rel: 1.6 }); break;
      case 'thud': A.hit('dum', t, .5, { rate: .8 }); A.hit('block', t, .22, { rate: .5 }); break; // a bell that has never been rung
      case 'ditto': [7, 11, 14].forEach((k, i) => { A.note('hand', 74 + k, t + i * .1, .5, .16); A.note('tine', 74 + k, t + i * .1, .5, .16); }); break;
      case 'melodies': { A.bell(73.4, t, .8, 9); A.bell(146.8, t, .9, 9); A.bell(293.7, t + .02, .5, 8); [50, 57, 62, 66].forEach(m => A.note('hum', m, t + .4, 17, .08, { a: 3, rel: 2.5 })); let d = 1.2; (this.mel?.length ? this.mel : [[[0, 0], [1, 2], [2, 4], [3, 7]]]).slice(0, 6).forEach((m, i) => { A.melody(m, { world: 1, bpm: 200, inst: ['tine', 'glass', 'harp', 'flute', 'tine', 'choir'][i], delay: d, vol: [.3, .16, .34, .15, .3, .12][i] }); d += 2.6; }); break; }
      case 'midnight': for (let i = 0; i < 6; i++) A.hit(i % 2 ? 'tock' : 'tick', t + i * .5, .3 + i * .03); A.bell(73.4, t + 3, .8, 8); A.bell(146.8, t + 3, .5, 8); break; // and went on
    }
  }
  next() {
    this.i++; if (this.i >= this.S.shots.length) return this.finish(); const s = this.shot = this.S.shots[this.i], old = this.st; this.st = this.set(s); if (old !== this.st) { this.st.cols = []; this.st.pim.init = false; this.st.ditto.init = false; this.st.t = this.i * 7; } this.t = 0; this.fired = new Set(); this.said = -1; this.st.hushNow = undefined; const song = s.song !== undefined ? s.song : this.i === 0 ? this.S.song : undefined; if (song === null) this.audio.stop(); else if (song !== undefined) { this.audio.layer = .5; this.audio.boss = 0; this.audio.play(song); } this.audio.at(s.set[0]); this.audio.airing(s.hush ? .25 : 1);
  }
  frame(dt) {
    if (!this.S) return null; if (this.skipping) { this.hold += dt; if (this.hold > .7) { this.finish(); return null; } } else this.hold = Math.max(0, this.hold - dt * 2); this.ui.skip(clamp(this.hold / .7)); this.t += dt; if (this.t >= this.shot.t) { this.next(); if (!this.S) return null; }
    const s = this.shot, t = this.t, st = this.st, once = k => { if (t >= k && !this.fired.has(k + '|' + s.act)) { (this.pend ||= []).push(k); return true; } return false; }; s.act?.(st, t, dt, once); for (const k of this.pend || []) this.fired.add(k + '|' + s.act); this.pend = null;
    let line = null; s.say?.forEach((l, i) => { if (t >= l[0] && t < l[0] + (l[3] || 3)) { line = l; if (i > this.said) { this.said = i; if (l[1]) this.audio.voice(l[1], l[2]); } } }); this.ui.caption(line ? line[1] : null, line ? line[2] : null); this.ui.card(s.card && t > s.card[0] ? s.card[1] : null);
    const cam = camAt(s.cam, t); cam.focus = [cam.look[0], cam.look[1], 0]; cam.wide = 1.5; cam.shift = innerWidth < innerHeight ? .06 : .08; // the picture sits a little above the middle of the screen, between its bars
    const last = this.i === this.S.shots.length - 1, edge = this.i === 0 ? 1.6 : .35; this.r.fx.fade = clamp(Math.max(1 - t / edge, 1 - (s.t - t) / (last ? 1.8 : .35))); this.r.fx.fadeC = [0, 0, 0]; const out = st.frame(dt, cam, { hush: st.hushNow ?? s.hush }); this.audio.acoustics = null; return out;
  }
  finish() { const d = this.done; this.S = null; this.skipping = false; this.hold = 0; this.r.fx.fade = 0; for (const s of this.sets?.values() || []) s.free(); this.sets = null; this.st = null; this.ui.caption(null); this.ui.card(null); this.ui.cine(false); this.ui.skip(0); d?.(); }
}
