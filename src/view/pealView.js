// What you sound like. Every melody the player made on the way here is hung on one long stave. Ditto, who can only repeat,
// strikes each note; Pim runs beneath, and five worlds fill with colour. It ends where the story began, on the cliff.
import { M, clamp, damp, lerp, smooth, hash2 } from '../core/math.js';
import { Stage, camAt } from '../cine/stage.js';
import { ORDER, getLevel, WORLDS } from '../levels/index.js';
import { DAWN } from './env.js';
const at = M.trs, SPB = 3.3, X0 = 18, Y0 = 14.5, DY = .47, STEPS = 32, END = X0 + STEPS * SPB + 1.5;
export const BPM = [0, 112, 100, 126, 108, 130];
const y = d => Y0 + d * DY;
// the five great bells, seen from the cliff: [x, z, size, light]
const BELLS = [[49.3, -12, 1, [1, .78, .36]], [63.8, -22, 1.15, [.35, .95, .9]], [52.2, -26, 1.2, [1, .45, .16]], [87, -38, 1.6, [.72, .5, 1]], [53.7, -46, 1.7, [.55, .72, 1]]];

// Four runs become eight bars. Rhythm is kept as short, middling and long; notes on the strong beats lean to the chord.
export function score(tunes, chords) {
  const out = []; tunes.forEach((t, k) => { let s = k * 32; (t || []).forEach(([b, d], i) => {
    if (i) { const g = b - t[i - 1][0]; s += g <= .75 ? 2 : g <= 1.5 ? 4 : 6; } if (s >= k * 32 + 28) return; let q = clamp(Math.round(d), 0, 11);
    if (s % 8 === 0) { const c = chords[(s >> 4) % chords.length], fit = n => [0, 2, 4].includes(((n - c) % 7 + 7) % 7); if (!fit(q)) q = fit(q - 1) && q > 0 ? q - 1 : q < 11 ? q + 1 : q - 1; }
    out.push({ s, d: q, k }); }); });
  out.forEach((n, i) => { n.len = clamp((out[i + 1]?.s ?? n.s + 6) - n.s, 2, 8); }); return out;
}

export class PealView {
  // o: { chords(w), start(w, notes, bpm), theme(), say(title, line), end() }
  constructor(r, save, o) {
    this.r = r; this.o = o; this.save = save; this.i = 0; this.t = 0; this.st = [];
    this.parts = [1, 2, 3, 4, 5].map(w => { const ids = ORDER.slice(w * 4 - 4, w * 4); return { w, ids, n: score(ids.map(id => save.tunes[id]), o.chords(w)).map(q => ({ ...q, x: X0 + q.s / 4 * SPB, age: 9 })) }; });
  }
  stage(i) { return this.st[i] ||= i < 6 ? new Stage(this.r, i, l => l.ground(END + 40), { seed: 80 + i }) : new Stage(this.r, 1, l => l.ground(34).gap(60), { seed: 9, env: DAWN, clear: (x, z) => x > 30 && x < 62 - z * 1.15 }); }
  go(i) { for (let k = 1; k < i; k++) { this.st[k]?.free(); this.st[k] = null; } this.i = i; this.t = 0; this.k = 0; this.said = -1; const s = this.stage(i); s.cols = []; s.shocks = []; this.r.fx.flash = i > 1 && i < 6 ? .5 : 0; if (i < 6) { const p = this.parts[i - 1]; this.cx = X0 + 1; this.o.start(p.w, p.n, BPM[p.w]); } else { this.o.say(''); this.o.theme(); } }
  skip() { if (this.i < 6) this.go(6); else this.t = Math.max(this.t, 17); }
  frame(dt) {
    this.t += dt;
    if (!this.i) { // the sets are built behind a line of text, one to a frame
      const n = this.st.filter(Boolean).length; if (this.t > .5 && n < 6) this.stage(n + 1); if (!this.said) { this.said = 1; this.o.say('', 'This is what you sounded like.'); } if (n === 6 && this.t > 3.6) this.go(1); const g = this.r.gl; g.bindFramebuffer(g.FRAMEBUFFER, null); g.clearColor(.03, .024, .045, 1); g.clear(g.COLOR_BUFFER_BIT); return null;
    }
    return this.i < 6 ? this.run(dt) : this.cliff(dt);
  }
  run(dt) {
    const P = this.parts[this.i - 1], s = this.st[this.i], r = this.r, bps = BPM[P.w] / 60, c = this.o.clock(); if (c !== undefined) { const e = c + .25 / bps - this.t; this.t += Math.abs(e) > .25 ? e : e * Math.min(1, dt * 5); }
    const beat = this.t * bps - .25, px = X0 + Math.min(beat, STEPS + 1) * SPB - .5, N = P.n, t = this.t;
    if (beat > STEPS + 1.9) { this.go(this.i + 1); return this.frame(0); }
    const tune = clamp(Math.floor((beat + .3) / 8), 0, 3); if (tune !== this.said && beat < STEPS) { this.said = tune; const id = P.ids[tune], d = this.save.done[id]; this.o.say(getLevel(id).name, tune ? '' : WORLDS[P.w - 1].name, d?.time); }
    while (this.k < N.length && beat >= N[this.k].s / 4) { const q = N[this.k++]; q.age = 0; s.shocks.push({ x: q.x, y: y(q.d), r: 0, k: .45, s: 5 }); r.waveSrc.push([q.x, y(q.d), 1, 2]); s.fx.glow(q.x, y(q.d) - .3, 12, [3, 2.2, 1], { v: 3, s: .11, l: .8 }); s.cols.push({ x: q.x, y: y(q.d) - 1, r: 0, to: 9, v: 16 }); if (s.cols.length > 9) s.cols.shift(); }
    if (beat >= STEPS && !this.rung) { this.rung = 1; s.ring(END, 15.6, 200, 60); } if (beat < 1) this.rung = 0;
    for (const d of [2, 4, 6, 8, 10]) s.D('staveLine', at(this.cx, y(d), -.25, 0, 0, 0, 110, 1, 1));
    for (const q of N) { q.age += dt; if (Math.abs(q.x - this.cx) > 26) continue; const sw = Math.sin(q.age * 13) * .75 * Math.exp(-q.age * 1.7), g = Math.exp(-q.age * 2); s.D('smallBell', at(q.x, y(q.d) + .42, 0, 0, .3, sw, 1.2 + g * .3), [1 + g * .5, 1 + g * .4, 1], [0, -1, 0, 0]); s.D('noteStem', at(q.x, y(q.d) + .35, 0)); if (g > .05) r.light(q.x, y(q.d), .6, 6, [1, .75, .36], g * 2.6, .3); }
    s.bell(END, 12, -1.6, this.rung ? Math.sin((beat - STEPS) * 5) * .5 : Math.sin(t) * .02, 0, 1, this.rung ? 3 : 1);
    // creatures along the way hop on the beat once the tune has reached them
    for (let i = 0; i < 13; i++) { const x = X0 + 5 + i * 8.6 + hash2(i, P.w) * 3, z = -2.2 + hash2(i, 5) * .9; if (Math.abs(x - this.cx) > 24) continue; const awake = smooth(x - 2, x + 5, px), hop = Math.abs(Math.sin(beat * Math.PI)) * awake; this.critter(s, P.w, x, 12 + hop * .75, z, i, t, awake, 1 - (1 - hop) * .18 * awake); }
    s.pim.update(dt, { x: px, y: 12.52, vx: beat < STEPS + .8 ? SPB * bps : 0, vy: 0, g: 1, face: 1, anim: beat < STEPS + .8 ? 'run' : 'arms' }); s.pim.draw(r);
    // Ditto bounces from bell to bell like the ball over the words of a song
    const a = N[this.k - 1], b = N[this.k]; let dx, dy; if (!b) { dx = lerp(a?.x ?? px, END - 2, smooth(a ? a.s / 4 : 0, STEPS, beat)); dy = 16.5; } else { const t0 = a ? a.s / 4 : -1, k = clamp((beat - t0) / (b.s / 4 - t0)), xa = a ? a.x : X0 - 3, ya = a ? y(a.d) : 15; dx = lerp(xa, b.x, k); dy = lerp(ya, y(b.d), k) + .75 + Math.sin(k * Math.PI) * Math.min(1.6, .5 + (b.s / 4 - t0) * .7); }
    s.ditto.talk = .5; s.ditto.update(dt, dx, dy); s.ditto.x = dx; s.ditto.y = dy; s.ditto.draw(r, .5, 1.5);
    const nar = clamp(1.4 / (r.w / r.h || 1.78), 1, 1.8), sway = Math.sin(t * .4); this.cx = damp(this.cx, Math.min(px + 3.4, END - 1), 5, dt); const cam = { pos: [this.cx - 1.6 + sway * .6, 15.6 + sway * .25, 16.4 * nar], look: [this.cx, 14.35, 0], fov: .68, roll: sway * .006, nar };
    const out = s.frame(dt, cam, { hush: 1, dof: .8, dofR: 7 }); r.tide = px + 4.5; out.o.keep = .9; out.o.push = [px, 12, 0, .6]; r.fx.fade = clamp(1 - t * 5); return out;
  }
  critter(s, w, x, y0, z, i, t, k, sq) {
    const e = i % 2, eyes = (m, dx, dy, dz) => { for (const q of [-1, 1]) s.D('eyeDark', M.mul(m, at(q * dx, dy, dz, 0, 0, 0, 1, .25 + k * .75, 1))); };
    if (w === 2 && e) { s.D('jelly', at(x, y0 + 1.4, z, 0, t * .4, 0, 1 / sq, sq, 1 / sq)); s.r.light(x, y0 + 1.4, z + .8, 4, [.3, .95, 1], .8 * k, .2); return; } if (w === 4 && e) { s.D('orbiter', at(x, y0 + 1.6, z, t, t * 1.4, 0)); s.r.light(x, y0 + 1.6, z + .8, 4, [.75, .45, 1], .8 * k, .2); return; }
    if (w === 3) { s.D('cinder', at(x, y0 + .5, z, 0, .3, 0, 1 / sq, sq, 1 / sq)); s.r.light(x, y0 + .8, z + .7, 4, [1, .42, .1], .9, .2); return; } if (w === 5 && e) { const m = at(x, y0, z, 0, .2, 0, 1 / sq, sq, 1 / sq); s.D('warden', m); s.D('clockHand', M.mul(m, at(0, .62, .34, 0, 0, Math.PI - t * 3 * k, .3)), [.3, .3, .4, 0]); return; }
    if (e) { const m = at(x, y0 + .5, z, 0, .3, 0, 1 / sq, sq, 1 / sq); s.D('hopperBody', m); eyes(m, .08, .08, .43); for (const q of [-1, 1]) s.D('hopperLeg', M.mul(m, at(q * .25, -.42, 0, 0, 0, q * .3))); return; } const m = at(x, y0, z, 0, .3, 0, 1 / sq, sq, 1 / sq); s.D('mute', m); eyes(m, .08, .53, .49);
  }
  cliff(dt) {
    const s = this.st[6] || this.stage(6), r = this.r, t = this.t, cam = camAt([[0, [28.4, 13.6, 7.6], [31.2, 13.7, -1], .56], [6.6, [28.4, 14.6, 12], [33.4, 15.4, -5], .64], [18, [30, 15.4, 17.5], [39, 11.9, -8], .74]], t); cam.wide = 1.3;
    s.pim.update(dt, { x: 32, y: 12.52, vx: 0, vy: 0, g: 1, face: 1, yaw: t < 5 ? .5 : 1.1, anim: t > 11.4 && t < 14.5 ? 'arms' : 'idle' }); s.pim.draw(r); s.ditto.update(dt, 32.9, 13.7 + (t > 11.4 ? Math.abs(Math.sin(t * 5)) * .3 : 0)); s.ditto.draw(r); s.sord.update(dt, { x: 29.6, y: 13.05, face: 1, anim: 'idle', yaw: .8 }); s.sord.draw(r); r.light(29.6, 14.6, 1.3, 7, [1, .8, .5], .5, .2);
    if (t > 7.2 && !this.titled) { this.titled = 1; this.o.title(); } if (t > 11.4 && !this.landed) { this.landed = 1; s.shocks.push({ x: 32, y: 13, r: 0, k: 1, s: 12 }); s.fx.glow(32, 13.4, 60, [4, 2.8, 1.2], { v: 8, l: 2, s: .15 }); this.o.rung(); } if (t > 17 && !this.over) { this.over = 1; this.o.end(); }
    BELLS.forEach(([x, z, k, c], i) => { const y = s.scen.Y(x, z) - .4, a = t - 1.2 - i * 1.15; s.bell(x, y, z, a > 0 ? Math.sin(a * 2.3) * .42 : 0, 0, k, 0); r.light(x, y + 3.2 * k, z + 2.4, 13 * k, c, a > 0 ? 2.2 + 2 * Math.exp(-(a % 2.73)) : .6, .7); });
    const out = s.frame(dt, cam, { hush: 0, dof: 1, dofR: 6 }); r.fx.fade = clamp(1 - t / 1.2); r.fx.fadeC = [0, 0, 0]; return out;
  }
  free() { for (const s of this.st) s?.free(); this.st = []; this.r.fx.fade = 0; }
}
