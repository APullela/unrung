// Particle effects. Simulated on the CPU, drawn in one instanced batch.
import { TAU, clamp } from '../core/math.js';
const R = Math.random, rr = (a, b) => a + R() * (b - a);
export class Fx {
  constructor() { this.a = []; }
  add(o) { if (this.a.length < 5200) this.a.push(Object.assign({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: .1, s1: 0, c: [1, 1, 1], a: 1, l: 1, t: 0, g: 0, d: 0, sh: 0, r: 0, vr: 0, as: 1, w: 0 }, o)); }
  burst(n, x, y, o) { for (let i = 0; i < n; i++) { const a = o.ang !== undefined ? o.ang + rr(-1, 1) * (o.spread ?? .6) : R() * TAU, v = rr(o.v0 ?? 1, o.v ?? 5); this.add({ ...o, x: x + rr(-1, 1) * (o.jit ?? .1), y: y + rr(-1, 1) * (o.jity ?? o.jit ?? .1), z: rr(-.6, .8), vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: rr(-1, 1) * v * .35, s: o.s * rr(.6, 1.3), l: o.l * rr(.6, 1.25), r: R() * TAU, vr: rr(-1, 1) * (o.vr ?? 0) }); } }
  sparks(x, y, n = 14, c = [4, 2.4, .8], v = 8, g = 14) { this.burst(n, x, y, { sh: 1, s: .07, c, v, v0: v * .25, l: .55, g, stretch: 1 }); }
  dust(x, y, n = 6, c = [.5, .45, .38], o = {}) { this.burst(n, x, y, { sh: 2, s: .32, s1: .8, c, a: .5, v: 1.8, l: .8, d: 2.5, g: -.6, vr: 1, ...o }); }
  glow(x, y, n = 10, c = [3, 2.2, 1], o = {}) { this.burst(n, x, y, { s: .16, c, v: 3, l: .8, d: 2, ...o }); }
  ring(x, y, s1, c = [2, 1.5, .8], l = .5, z = .4) { this.add({ x, y, z, s: .2, s1, c, l, sh: 4, a: .9 }); }
  update(dt, r, wdt = dt) {
    const A = this.a; let k = 0;
    for (let i = 0; i < A.length; i++) { const p = A[i], h = p.own ? dt : wdt; p.t += h; if (p.t >= p.l) continue; p.vy -= p.g * h; if (p.d) { const q = Math.exp(-p.d * h); p.vx *= q; p.vy *= q; p.vz *= q; } if (p.w) { p.vx += Math.sin(p.t * 2.3 + p.r) * p.w * h; } p.x += p.vx * h; p.y += p.vy * h; p.z += p.vz * h; p.r += p.vr * h; A[k++] = p;
      const t = p.t / p.l, s = p.s1 ? p.s + (p.s1 - p.s) * (1 - (1 - t) ** 2) : p.s * (p.sh === 2 ? 1 : 1 - t * .7), al = p.a * clamp(Math.min(t * 12, (1 - t) * (p.sh === 2 ? 1.2 : 2.5))); let rot = p.r, as = p.as; if (p.stretch) { const v = Math.hypot(p.vx, p.vy); rot = Math.atan2(p.vy, p.vx); as = 1 + v * .55; } r.part(p.x, p.y, p.z, s, p.c[0], p.c[1], p.c[2], al, rot, p.sh, as); }
    A.length = k;
  }
}
// Drifting motes, leaves, bubbles, embers, stars or frozen snow that wrap round the camera; no state needed.
export function ambient(r, world, cam, t, k = 1) {
  const n = Math.floor((world === 5 ? 260 : 150) * k), W = 46, H = 30, D = 22, cx = cam[0], cy = cam[1];
  for (let i = 0; i < n; i++) {
    const a = i * 12.9898, h = Math.sin(a) * 43758.5453, r1 = h - Math.floor(h), h2 = Math.sin(a * 1.7 + 3) * 24634.6345, r2 = h2 - Math.floor(h2), h3 = Math.sin(a * 2.3 + 7) * 13758.77, r3 = h3 - Math.floor(h3);
    let vx = .2, vy = 0, s = .05, c, al = .8, sh = 0, rot = 0, as = 1; const tw = .5 + .5 * Math.sin(t * (1 + r1 * 2) + i);
    if (world === 1) { if (i % 5 === 0) { vx = .7; vy = -.8 - r1 * .6; sh = 3; s = .1 + r2 * .06; c = [.5 + r1 * .4, .45, .1]; rot = t * (1 + r2 * 2) + i; } else { vx = .15; vy = .12; s = .05 + r2 * .05; c = [2.6, 2.2, .7]; al = tw; } }
    else if (world === 2) { if (i % 3 === 0) { vy = .8 + r1; vx = 0; sh = 6; s = .05 + r2 * .07; c = [.5, .9, .9]; al = .5; } else { vy = .06; s = .04 + r2 * .04; c = [.5, 1.6, 1.5]; al = tw * .7; } }
    else if (world === 3) { vy = 1.3 + r1 * 1.6; vx = .5 * Math.sin(t * .6 + i); s = .035 + r2 * .04; c = [4.5, 1.5, .25]; al = tw; sh = 1; }
    else if (world === 4) { vx = .1; vy = .25 * (i % 2 ? 1 : -1); s = .04 + r2 * .05; c = i % 4 ? [1.3, 1, 2.4] : [2.4, 1.8, .9]; al = tw; }
    else { vx = 0; vy = -.02; sh = 5; s = .035 + r2 * .05; c = [.9, 1, 1.25]; al = .75; }
    const wrap = (v, o, S) => ((v - o) % S + S * 1.5) % S - S / 2 + o; const x = wrap(r1 * W + t * vx + Math.sin(t * .5 + i) * .4 * (world === 5 ? .05 : 1), cx, W), y = wrap(r2 * H + t * vy, cy, H), z = -14 + r3 * D; r.part(x, y, z, s, c[0], c[1], c[2], al, rot, sh + .3, as);
  }
}
