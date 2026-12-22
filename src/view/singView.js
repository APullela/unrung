// The page where a song is made. Notes hang as bells on a stave drawn across a landscape, and colour follows the tune.
import { M, clamp, damp } from '../core/math.js';
import { Stage } from '../cine/stage.js';
import { Ear, rhythm, fitScale } from '../audio/voice.js';
import { MAX } from '../levels/song.js';
const X0 = 24, DX = 1.28, Y0 = 14.2, DY = .47, at = M.trs;
export class SingView {
  constructor(r, w, scale) { this.r = r; this.w = w; this.scale = scale; this.st = new Stage(r, w, l => l.ground(74), { seed: 60 + w }); this.st.env = { ...this.st.env, fogD: this.st.env.fogD * 1.6 }; this.n = []; this.t = 0; this.cx = X0 + 6; this.px = X0 - 2.4; this.front = 0; this.pb = null; this.cur = 4; this.live = null; }
  y(d) { return Y0 + d * DY; }
  x(i) { return X0 + i * DX; }
  load(notes, bpm = 150) { this.n = (notes || []).map(([b, d]) => ({ d, y: d, t: b * 60 / bpm, sw: 0, m: null })); }
  put(d, t = this.t, m = null) { if (this.n.length >= MAX) return false; this.n.push({ d, y: d, t, sw: 1, m, age: 0 }); this.pb = null; this.hit(this.n.length - 1); return true; }
  undo() { this.pb = null; return this.n.pop(); }
  hit(i) { const q = this.n[i], x = this.x(i), y = this.y(q.d); q.sw = 1; q.age = 0; this.st.shocks.push({ x, y, r: 0, k: .5, s: 5 }); this.r.waveSrc.push([x, y, .9, 2]); this.st.fx.glow(x, y - .3, 10, [3, 2.2, 1], { v: 2.6, s: .1, l: .7 }); }
  tune() { const b = rhythm(this.n.map(q => q.t)); return this.n.map((q, i) => [b[i], q.d]); }
  // voice: the whole take is fitted to the scale again after each note, so early guesses settle as the key becomes clear
  listen() { this.n = []; this.ear = new Ear(); this.pb = null; this.quiet = 0; }
  heard(t, m) { this.live = m; if (this.ear?.push(t, m) && this.n.length < MAX) { const e = this.ear.notes; this.put(5, e[e.length - 1].t0, e[e.length - 1].m); this.refit(); this.quiet = t; return 'note'; } if (m !== null) this.quiet = t; return this.n.length >= MAX || this.n.length && t - this.quiet > 2.4 ? 'done' : ''; }
  refit() { const e = this.ear.notes; this.n.forEach((q, i) => { q.m = e[i].m; }); const D = fitScale(this.n.map(q => q.m), this.scale); this.n.forEach((q, i) => { q.d = D[i]; }); this.base = this.n[0].m; this.baseD = D[0]; }
  hush() { if (this.ear && this.n.length) this.refit(); this.ear = null; this.live = null; }
  // play it back; each bell reports as it rings
  play(times, each) { this.pb = { t: 0, times, each, k: 0 }; }
  degAt(px, py) { const q = d => this.r.project(this.x(this.n.length), this.y(d))[1] * innerHeight, a = q(0), b = q(11); return Math.round((py - a) / (b - a) * 11); }
  frame(dt) {
    const s = this.st, n = this.n, N = n.length; this.t += dt; const P = this.pb; let k = N - 1;
    if (P) { P.t += dt; while (P.k < P.times.length && P.t >= P.times[P.k]) { this.hit(P.k); P.each?.(P.k); P.k++; } k = Math.max(0, P.k - 1); if (P.k >= P.times.length && P.t > (P.times[P.times.length - 1] || 0) + 1.1) this.pb = null; }
    // colour spreads along the stave as one wide wash whose edge keeps pace with the newest bell
    const want = N ? 42 + this.x(P ? k : N - 1) - X0 + 7.5 : 36; this.front = damp(this.front || 34, want, 3.4, dt); s.cols = [{ x: X0 - 42, y: 15, r: this.front, to: this.front }];
    for (const d of [2, 4, 6, 8, 10]) s.D('staveLine', at(this.cx, this.y(d), -.25, 0, 0, 0, 90, 1, 1));
    for (let i = 0; i < N; i++) { const q = n[i], x = this.x(i); q.age = (q.age ?? 9) + dt; q.y = damp(q.y, q.d, 9, dt); if (Math.abs(x - this.cx) > 24) continue; const sw = Math.sin(q.age * 13) * .75 * Math.exp(-q.age * 1.9), g = Math.exp(-q.age * 2.2); s.D('smallBell', at(x, this.y(q.y) + .42, 0, 0, .3, sw, 1.2 + g * .25), [1 + g * .5, 1 + g * .4, 1], [0, -2, 0, 0]); s.D('noteStem', at(x, this.y(q.y) + .35, 0)); if (g > .05) this.r.light(x, this.y(q.y), .6, 5, [1, .75, .36], g * 2.4, .3); }
    const cx = clamp(this.x(P ? k : N) - 1.4, X0 + (innerWidth > innerHeight ? 7.4 : 0), X0 + MAX * DX - 4); this.cx = damp(this.cx, cx, 2.6, dt);
    const tx = this.x(Math.max(0, k)) - (N ? 1.1 : 2), dx = tx - this.px, v = clamp(dx * 4, -7, 7); this.px += v * dt; s.pim.update(dt, { x: this.px, y: 12.52, vx: Math.abs(v) > .4 ? v : 0, vy: 0, g: 1, face: Math.sign(v) || 1, yaw: Math.abs(v) > .4 ? undefined : .5, anim: Math.abs(v) > .4 ? 'run' : P ? 'arms' : 'look' }); s.pim.draw(this.r);
    let dxy; if (P && N) dxy = [this.x(k) + .25, this.y(n[k].d) + .75]; else if (this.ear) { const d = this.live === null ? this.liveD ?? 5 : this.base === undefined || !N ? 5 : clamp((this.live - this.base) * 7 / 12 + this.baseD, -1.5, 12.5); this.liveD = d; dxy = [this.x(N) + .1, this.y(d)]; s.ditto.talk = this.live === null ? s.ditto.talk : .5; } else dxy = [this.x(N) + .1, this.y(this.cur)];
    s.ditto.update(dt, dxy[0], dxy[1]); s.ditto.draw(this.r, .5, 1.5); if (!P) this.r.part(this.x(N), dxy[1], .1, .62 + Math.sin(this.t * 5) * .05, .9, .65, .25, .55, 0, 4);
    const nar = clamp(1.4 / (this.r.w / this.r.h || 1.78), 1, 1.9), cam = { pos: [this.cx + Math.sin(this.t * .2) * .4, 16.6, 17.2 * nar], look: [this.cx, 15.7, 0], fov: .66, nar }; const out = s.frame(dt, cam, { hush: 1, dof: .9, dofR: 7 }); out.o.keep = .9; return out;
  }
  free() { this.st.free(); }
}
