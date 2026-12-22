// A set for cutscenes, the landing page and the map: terrain, scenery and actors without a running simulation.
import { M, V, lerp, clamp, ease, damp } from '../core/math.js';
import { Terrain } from '../sim/terrain.js';
import { Level } from '../levels/dsl.js';
import { CH, chunkGeo, lightMap } from '../view/terrainMesh.js';
import { buildScenery } from '../view/scenery.js';
import { ENV } from '../view/env.js';
import { mesh } from '../view/models.js';
import { PimRig, DittoRig, SordineRig } from '../view/rigs.js';
import { Fx, ambient } from '../view/fx.js';

export class Stage {
  constructor(r, world, shape, o = {}) {
    this.r = r; this.world = world; this.env = o.env || ENV[world]; const L = new Level({ id: 'stage', name: '', world, seed: o.seed || world * 5 + 1, h: 40 }); L.ops = []; L.x = 0; L.path = [[0, L.y]]; shape(L); const y = L.y; L.done(); this.L = L; this.y0 = 12; this.endY = y;
    const T = this.T = new Terrain(L.w, L.h); T.g.set(L.grid); this.scen = buildScenery(r, world, { path: L.path, w: L.w, caves: L.caves, terrain: o.bare ? null : T, seed: L.seed, clear: o.clear }); this.chunks = []; for (let cy = 0; cy < T.h; cy += CH) for (let cx = 0; cx < T.w; cx += CH) { const g = chunkGeo(T, cx, cy); if (g) { const m = r.mesh(g), s = r.statics(m, [{ m: M.id() }]); s.x0 = cx / 2; s.x1 = (cx + CH) / 2; this.chunks.push({ m, s }); } } this.fakeSim = { terrain: T, of: () => [] };
    this.statics = [...this.scen.statics, ...this.chunks.map(c => c.s)]; this.fx = new Fx(); this.pim = new PimRig(); this.ditto = new DittoRig(); this.sord = new SordineRig(); this.cols = []; this.shocks = []; this.t = 0; this.bound = false;
  }
  bind() { this.r.terrainTex(this.T.w, this.T.h, lightMap(this.fakeSim)); this.r.silence(); }
  D(n, m, tint, ex) { this.r.draw(mesh(this.r, n), m, tint, ex); }
  bell(x, y, z = -1.4, sw = 0, patina = .3, k = 1, glow = 1) { const at = M.trs; this.D('arch', at(x, y, z, 0, 0, 0, k)); this.D('greatBell', at(x, y + 5 * k, z - .1, 0, 0, sw, .92 * k), null, [0, patina < .4 ? -3 : 3, patina, 0]); if (glow) this.r.light(x, y + 3.2 * k, z + 1.6, 13 * k, [1, .75, .38], glow, .5); }
  wren(x, y, t, k = 1) { const at = M.trs, g = [2.6, 1.9, .9, 1], b = Math.sin(t * 2) * .06; if (k <= .02) return; const ex = [1 - k, -1, 0, .35]; this.D('robe', at(x, y + .5 + b, 0, 0, .3, Math.sin(t * 1.3) * .05, .62), g, ex); this.D('pimHead', at(x, y + 1.18 * .95 + b, .02, 0, .2, 0, .95), [60, 44, 22, 1], ex); this.D('sordHair', at(x, y + 1.16 + b, -.03, .1, .2, 0, .8), [30, 20, 8, 1], ex); this.r.light(x, y + .8, .6, 9, [1, .78, .4], 2.6 * k, .4); if (Math.random() < .5 * k) this.fx.add({ x: x + Math.random() - .5, y: y + Math.random() * 1.3, z: Math.random() - .3, vy: .5, s: .06, c: [3, 2.2, 1], l: 1.6 }); }
  // draw actors and set the frame's colour state; returns render arguments
  frame(dt, cam, o = {}) {
    const r = this.r; this.t += dt; if (r.stage !== this) { r.stage = this; this.bind(); } r.time = o.time ?? this.t; for (const c of this.cols) c.r = Math.min(c.to, c.r + (c.v || 12) * dt); for (const q of this.shocks) { q.r += q.s * 1.6 * dt; q.k -= dt * 1.4; } this.shocks = this.shocks.filter(q => q.k > 0);
    ambient(r, this.world, [cam.look[0], cam.look[1]], this.t * (this.world === 5 ? .12 : 1)); this.fx.update(dt, r); r.cols = this.cols.map((c, i) => [c.x, c.y, c.r, i * 5.1]); r.shocks = this.shocks; const F = r.fx; F.hush = o.hush ?? 0; F.slow = 0; F.rew = 0; F.flash = damp(F.flash, 0, 3, dt); F.ab = .0012; F.mist = .1; F.gi = 1.1; const d = V.len(V.sub(cam.pos, cam.focus || cam.look)); F.dof = [d, o.dofR ?? Math.max(1.6, d * .22), o.dof ?? 1.3];
    return { cam, env: o.env || this.env, statics: this.statics, o: { focus: [cam.look[0], cam.look[1], 0], shadowR: o.shadowR || 24, waveSteps: 4 } };
  }
  ring(x, y, to = 90, v = 16) { this.cols.push({ x, y, r: 0, to, v }); this.shocks.push({ x, y, r: 0, k: 1.6, s: 12 }); this.r.waveSrc.push([x, y, 1.8, 3]); this.fx.glow(x, y, 80, [4, 2.8, 1.2], { v: 10, l: 2, s: .2 }); this.fx.ring(x, y, 5, [2, 1.4, .7], .9); this.r.fx.flash = .3; }
  free() { this.scen.free(); for (const c of this.chunks) { this.r.freeStatics(c.s); this.r.freeMesh(c.m); } if (this.r.stage === this) this.r.stage = null; }
}
// Keyframed camera. Each key: [t, pos, look, fov, 'cut'?]
export function camAt(keys, t) { let i = 0; while (i < keys.length - 1 && keys[i + 1][0] <= t) i++; const a = keys[i], b = keys[i + 1]; const f = (k, l) => ({ pos: k, look: l }); if (!b || b[4]) return { ...f(a[1], a[2]), fov: a[3] || .7 }; const k = clamp((t - a[0]) / (b[0] - a[0])), e = b[5] ? k : k * k * (3 - 2 * k); return { ...f(V.lerp(a[1], b[1], e), V.lerp(a[2], b[2], e)), fov: lerp(a[3] || .7, b[3] || .7, e) }; }
export const track = (keys, t) => { let i = 0; while (i < keys.length - 1 && keys[i + 1][0] <= t) i++; const a = keys[i], b = keys[i + 1]; if (!b) return a[1]; return typeof a[1] === 'number' ? lerp(a[1], b[1], clamp((t - a[0]) / (b[0] - a[0]))) : a[1]; };
