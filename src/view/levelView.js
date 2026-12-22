// Draws a running Sim: terrain chunks, water, every entity, effects and the camera.
import { M, V, clamp, damp, lerp, smooth, TAU, hash2 } from '../core/math.js';
import { CH, chunkGeo, lightMap } from './terrainMesh.js';
import { buildScenery } from './scenery.js';
import { ENV } from './env.js';
import { mesh } from './models.js';
import { PimRig, DittoRig, SordineRig } from './rigs.js';
import { Fx, ambient } from './fx.js';
import { CELL, CRYSTAL } from '../sim/terrain.js';

const KEYC = { 1: [1, .85, .4], 2: [.35, 1, .9], 3: [1, .5, .15], 4: [.75, .5, 1], 5: [.7, .85, 1.3] };
export class LevelView {
  constructor(r, sim) {
    this.r = r; this.sim = sim; this.world = sim.level.world; this.env = ENV[this.world]; this.fx = new Fx(); this.pim = new PimRig(); this.ditto = new DittoRig(); this.t = 0; this.shake = 0; this.cam = { x: sim.p.x, y: sim.p.y + 1.5, d: 14.5 }; this.cols = []; this.shocks = []; this.e = new Map(); this.springs = new Map(); this.flash = 0; this.fadeIn = 1; this.hitStop = 0; this.lastPush = 0; this.trail = [];
    this.scen = buildScenery(r, this.world, { path: sim.level.path, w: sim.level.w, caves: sim.level.caves, terrain: sim.terrain, seed: sim.level.seed }); this.chunks = new Map(); this.crystals = null; this.rebuild(null); sim.terrain.dirty.length = 0; this.restored = 0; this.sys = 0;
    this.pim.update(1 / 60, this.pState(1)); this.hushAmt = sim.opts.hush ?? 1; this.led = sim.level.id !== '1-1'; this.tide = this.tideTo = this.led ? sim.p.x + 13 : -60; // the first level starts wholly in the Hush, and nothing follows Pim until its first bell has rung
    const T = sim.terrain; this.pt = { w: T.w, h: T.h, a: new Uint8Array(T.w * T.h), s: [T.w * CELL, T.h * CELL], dirty: 1 }; this.blobs = []; r.silence();
  }
  free() { this.scen.free(); for (const c of this.chunks.values()) if (c) { this.r.freeStatics(c.s); this.r.freeMesh(c.m); } this.r.terr = (this.r.free(this.r.terr), null); this.r.free(this.pt.t); }
  pState(a) { const p = this.sim.p; return { x: lerp(p.lx ?? p.x, p.x, a), y: lerp(p.ly ?? p.y, p.y, a), vx: p.vx - (p.rideV || 0), vy: p.vy, g: p.g, face: p.face, anim: p.anim, animT: p.animT, hum: p.humT > .35 ? 1 : 0, stepped: 0 }; }
  rebuild(rects) {
    const T = this.sim.terrain, r = this.r, set = new Set(); if (!rects) for (let y = 0; y < T.h; y += CH) for (let x = 0; x < T.w; x += CH) set.add(x + ',' + y); else for (const q of rects) { if (!q) return this.rebuild(null); for (let y = Math.floor((q[1] * 2 - 4) / CH); y <= Math.floor((q[3] * 2 + 4) / CH); y++) for (let x = Math.floor((q[0] * 2 - 4) / CH); x <= Math.floor((q[2] * 2 + 4) / CH); x++) if (x >= 0 && y >= 0 && x * CH < T.w && y * CH < T.h) set.add(x * CH + ',' + y * CH); }
    for (const k of set) { const old = this.chunks.get(k); if (old) { r.freeStatics(old.s); r.freeMesh(old.m); } const [x, y] = k.split(',').map(Number), g = chunkGeo(T, x, y); if (!g) { this.chunks.set(k, null); continue; } const m = r.mesh(g), s = r.statics(m, [{ m: M.id() }]); s.x0 = x * CELL; s.x1 = (x + CH) * CELL; s.y0 = y * CELL; s.y1 = (y + CH) * CELL; this.chunks.set(k, { m, s }); }
    this.cryst = []; for (let i = 0; i < T.g.length; i++) if (T.g[i] === CRYSTAL) { const x = i % T.w, y = Math.floor(i / T.w), h = hash2(x, y); this.cryst.push([x * .5 + .25, y * .5 + .25, h]); } this.mapDirty = 1;
  }

  // ---- events from the simulation become light, particles and shake ----
  handle(ev) {
    const fx = this.fx, r = this.r, { x, y } = ev, K = KEYC[this.world], hot = K.map(v => v * 3);
    const shock = (k = 1, s = 9) => this.shocks.push({ x, y, r: 0, k, s }); const wave = (rad, k) => r.waveSrc.push([x, y, rad, k]);
    switch (ev.t) {
      case 'jump': fx.dust(x, y - .5, ev.k === 2 ? 0 : 5); if (ev.k === 2) { fx.ring(x, y - .4, .9, hot, .35); fx.glow(x, y - .4, 9, hot, { v: 4, s: .11 }); wave(.6, .5); } if (ev.k === 1) fx.sparks(x + ev.side * .3, y - .2, 6, hot, 4); break;
      case 'land': fx.dust(x, y + .1, Math.min(14, 3 + ev.v * .7), undefined, { v: 1.5 + ev.v * .14 }); if (ev.v > 15) this.shake = Math.max(this.shake, .18); wave(.8, Math.min(.6, ev.v * .03)); break;
      case 'dash': fx.ring(x, y, 1.3, hot, .3); fx.sparks(x, y, 12, hot, 9, 0); this.shake = Math.max(this.shake, .16); this.hitStop = Math.max(this.hitStop, .025); wave(.7, .9); break;
      case 'hum': if (ev.src === 'foe') break; wave(1.1, ev.src === 'pound' ? 3 : 2.6); shock(.8); fx.ring(x, y, ev.r, [.8, .55, .25], .42); fx.glow(x, y, 16, [3, 2.1, .9], { v: 9, d: 3, s: .1 }); break;
      case 'poundStart': fx.ring(x, y, .8, hot, .25); break;
      case 'blast': { this.shake = Math.max(this.shake, ev.src === 'p' ? .5 : .4); shock(1.2, 12); wave(1.6, 3); fx.glow(x, y, 14, [6, 2.6, .7], { v: 8, s: .4, l: .4 }); fx.sparks(x, y, 26, [6, 3, .9], 13); fx.dust(x, y, 16, [.4, .32, .26], { v: 5, s: .5, s1: 1.7, l: 1.3 }); for (const c of ev.cells.slice(0, 60)) fx.add({ x: c.x, y: c.y, z: Math.random(), vx: (c.x - x) * 4 + Math.random() * 3 - 1.5, vy: (c.y - y) * 4 + 5 + Math.random() * 4, g: 26, s: .16, sh: 2, c: [.35, .25, .17], a: 1, l: 1 }); break; }
      case 'shatter': shock(1); wave(1, 2.4); this.shake = Math.max(this.shake, .3); { const near = this.cryst.filter(c => this.sim.terrain.at(Math.floor(c[0] * 2), Math.floor(c[1] * 2)) !== CRYSTAL); for (const c of near.slice(0, 150)) fx.burst(3, c[0], c[1], { sh: 1, stretch: 1, s: .09, c: [1.4, 2.2, 3], v: 7, g: 16, l: .9, jit: .2 }); } break;
      case 'note': this.paint(x, y, 5.5); fx.glow(x, y, 9, [3, 2.2, .7], { v: 3, s: .1 }); fx.ring(x, y, .7, [2.4, 1.7, .5], .3); wave(.5, .5); break;
      case 'mote': this.paint(x, y, 11); fx.glow(x, y, 40, [1, 3, 2.6], { v: 6, s: .16, l: 1.3 }); shock(.8); wave(1, 2); break;
      case 'heart': this.paint(x, y, 6); fx.glow(x, y, 14, [3, .9, .6]); break;
      case 'check': this.cols.push({ x, y, r: 0, to: 30 }); this.tideTo = Math.max(this.tideTo, x + 18); this.led = 1; fx.glow(x, y, 30, hot, { v: 6, l: 1.2 }); fx.ring(x, y, 3, hot, .8); shock(1); wave(1.4, 3); break;
      case 'goal': this.cols.push({ x, y, r: 0, to: 140, v: 26 }); fx.glow(x, y, 90, [4, 2.8, 1.1], { v: 11, l: 2, s: .2 }); shock(1.6, 14); shock(1, 7); wave(2, 3); this.shake = .5; this.flash = .35; this.won = 1; break;
      case 'ability': this.cols.push({ x, y, r: 0, to: 18 }); fx.glow(x, y, 70, [4, 3, 1.4], { v: 8, l: 1.6 }); shock(1.3); wave(1.6, 3); this.flash = .22; break;
      case 'bell': this.paint(x, y, 13); shock(.6); wave(1, 2); fx.ring(x, y - .3, 2, hot, .6); fx.glow(x, y - .3, 12, hot); break;
      case 'hurt': this.shake = .55; this.flash = .1; this.hitStop = .07; fx.sparks(x, y, 20, [4, 1.2, .8], 9); break;
      case 'die': fx.glow(x, y, 50, [2.4, 1.7, .9], { v: 7, l: 1.4 }); shock(1); this.deadFx = 1; break;
      case 'respawn': this.pim.init = false; this.deadFx = 0; fx.glow(x, y, 20, hot); break;
      case 'kill': fx.dust(x, y, 12, [.12, .1, .16], { v: 5, s: .35, s1: 1 }); fx.glow(x, y, 16, hot, { v: 6 }); this.hitStop = Math.max(this.hitStop, .05); this.shake = Math.max(this.shake, .25); wave(.8, 1.2); this.paint(x, y, 8); break;
      case 'hit': case 'stun': fx.sparks(x, y, 10, hot, 6); break;
      case 'pop': fx.glow(x, y, 7, ev.k === 'slag' ? [4, 1.6, .4] : [1.4, .9, 2.4], { v: 3, s: .12 }); break;
      case 'splashIn': case 'splashOut': { const n = 8 + ev.v * 1.6; fx.burst(n, x, y + .3, { sh: 6, s: .08, c: [.7, 1.1, 1.1], v: 3 + ev.v * .4, ang: Math.PI / 2, spread: .7, g: 16, l: .7 }); this.splash(x, ev.t === 'splashIn' ? -ev.v * .16 : ev.v * .1); break; }
      case 'bounce': this.shake = Math.max(this.shake, .2); fx.ring(x, y, 1.6, [3, 1.2, .8], .35); fx.dust(x, y, 8); wave(.8, 1.3); break;
      case 'crumble': fx.dust(x, y - .2, 6); break; case 'crumbleOff': fx.dust(x, y - .2, 14, undefined, { v: 3 }); break;
      case 'grapple': fx.sparks(x, y, 12, hot, 5); this.lineT = 0; wave(.5, .8); break;
      case 'flip': case 'invert': shock(1.1); wave(1.4, 1.8); fx.ring(x, y, 2.2, [1.6, 1, 2.8], .5); fx.glow(x, y, 20, [1.4, .9, 2.8], { v: 6 }); this.shake = Math.max(this.shake, .2); break;
      case 'quench': this.shake = .8; for (let i = 0; i < 50; i++) fx.add({ x: x + (Math.random() - .5) * ev.w, y, z: Math.random() * 2 - 1.5, vy: 2 + Math.random() * 5, s: .5, s1: 2.2, sh: 2, c: [.75, .8, .85], a: .6, l: 2 + Math.random() }); this.mapDirty = 1; break;
      case 'slam': this.shake = Math.max(this.shake, .8); shock(1.4, 12); wave(1.8, 3); fx.dust(x, y, 26, [.42, .36, .3], { v: 7, s: .6, s1: 2, l: 1.4 }); fx.sparks(x, y, 20, hot, 11); break;
      case 'roar': this.shake = Math.max(this.shake, .3); shock(.8); break; case 'choke': fx.glow(x, y, 24, [3.4, 2.4, .8], { v: 6 }); break;
      case 'bossHit': this.hitStop = .09; this.shake = .6; shock(1.2); wave(1.6, 3); fx.sparks(x, y, 44, [5, 3.4, 1.4], 15); this.flash = .08; break;
      case 'bossPhase': this.shake = 1; shock(1.8, 14); break;
      case 'bossDie': this.shake = 1.4; this.hitStop = .35; this.flash = .5; this.bossGone = { ...ev, t: 0 }; this.cols.push({ x, y, r: 0, to: 60, v: 16 }); for (let i = 0; i < 4; i++) fx.glow(x, y, 50, i % 2 ? hot : [4, 3, 1.4], { v: 9 + i * 4, l: 2.4, s: .24, jit: 1.4 }); shock(2, 14); wave(2.4, 3); break;
      case 'clang': fx.sparks(x + (this.sim.p.x - x) * .4, y, 14, [3, 3, 3], 8); break;
      case 'echoOn': fx.burst(10, x, y - .1, { s: .1, c: [3, 2.2, 1], v: 1, l: .7, jit: ev.w / 2, jity: .1 }); break;
      case 'ghostEnd': fx.glow(x, y, 26, [1.2, 1.8, 3], { v: 3 }); break;
      case 'rewindOff': shock(1.2); wave(1.4, 2.5); fx.glow(x, y, 24, [1.2, 1.8, 3]); break;
    }
  }
  // Notes, bells and freed creatures leave colour that never dries. Each spreads like a drop on wet paper.
  paint(x, y, to) { this.blobs.push({ x, y, r: 0, to }); }
  grow(dt) {
    if (!this.blobs.length) return; const { w, h, a } = this.pt;
    for (const b of this.blobs) {
      b.r = Math.min(b.to, b.r + 11 * dt * (1.12 - b.r / b.to)); const R = b.r / CELL, X = b.x / CELL - .5, Y = b.y / CELL - .5, soft = Math.min(R, 3.2 / CELL);
      for (let j = Math.max(0, Math.ceil(Y - R)); j <= Math.min(h - 1, Y + R); j++) for (let i = Math.max(0, Math.ceil(X - R)); i <= Math.min(w - 1, X + R); i++) { const v = Math.min(1, (R - Math.hypot(i - X, j - Y)) / soft) * 255; if (v > a[j * w + i]) a[j * w + i] = v; }
    }
    this.blobs = this.blobs.filter(b => b.r < b.to); this.pt.dirty = 1;
  }
  splash(x, v) { for (const [e, S] of this.springs) if (x > e.x && x < e.x + e.w) { const i = clamp(Math.floor((x - e.x) * 4), 1, S.h.length - 2); for (let k = -2; k <= 2; k++) if (S.v[i + k] !== undefined) S.v[i + k] += v * (3 - Math.abs(k)); } }

  update(dt, alpha, sdt) {
    const s = this.sim, p = s.p; this.t += dt; const wdt = dt * (s.rewinding ? -1 : s.ts); this.wt = (this.wt || 0) + wdt * (this.world === 5 ? .12 : 1);
    if (s.terrain.dirty.length) { this.rebuild(s.terrain.dirty.splice(0)); }
    const st = this.pState(alpha); if (p.stepped) { st.stepped = this.lastStep === s.t ? 0 : p.stepped; this.lastStep = s.t; } this.pim.update(dt, st);
    this.ditto.update(dt, st.x - p.face * 1.1, st.y + 1.15 * p.g);
    this.shake = Math.max(0, this.shake - dt * 1.9); this.flash = Math.max(0, this.flash - dt * 1.4);
    for (const c of this.cols) c.r = Math.min(c.to, c.r + (c.v || 13) * dt * (1 - c.r / c.to * .6)); for (const q of this.shocks) { q.r += q.s * 1.6 * dt; q.k -= dt * 1.7; } this.shocks = this.shocks.filter(q => q.k > 0).slice(-4);
    if (this.led) this.tideTo = Math.max(this.tideTo, p.x - 2.5); this.grow(dt); if (s.boss && s.boss.st !== 'sleep') { const A = s.level.arena; this.tideTo = Math.max(this.tideTo, lerp(A.x0 + 6, A.x1 + 8, 1 - s.boss.hp / s.boss.max)); } this.tide = damp(this.tide, this.tideTo, this.tideTo - this.tide > 60 ? 6 : 1.7, dt); // a beaten boss gives the arena its colour back blow by blow
    if (this.bossGone) this.bossGone.t += dt;
    // running dust, wall sparks and dash trail
    if (p.anim === 'run' && Math.abs(p.vx) > 6 && Math.random() < dt * 9) this.fx.dust(p.x - p.face * .2, p.y - .5 * p.g, 1, undefined, { v: .7, s: .16, s1: .45 }); if (p.anim === 'slide' && Math.random() < dt * 24) this.fx.dust(p.x + p.wall * .3, p.y + .1, 1, undefined, { v: .6, s: .1, s1: .35 }); if (p.dashT > 0) this.fx.glow(st.x, st.y, 2, KEYC[this.world].map(v => v * 2.4), { v: .8, s: .24, l: .35 }); if (p.pound) this.fx.sparks(st.x, st.y + .4, 2, [4, 2.4, .9], 3, 0); if (p.swim && Math.random() < dt * 7) this.fx.add({ x: st.x, y: st.y + .4, z: .2, vy: 1.4, s: .06, sh: 6, c: [.6, 1, 1], a: .7, l: 1.2, w: 3 });
    // water springs
    for (const e of s.of('pool')) { let S = this.springs.get(e); if (!S || S.id !== e.id) { const same = [...this.springs].find(([k]) => k.id === e.id); if (same) { S = same[1]; this.springs.delete(same[0]); } else S = { h: new Float32Array(Math.ceil(e.w * 4) + 1), v: new Float32Array(Math.ceil(e.w * 4) + 1), id: e.id }; this.springs.set(e, S); } const { h, v } = S, k = Math.min(dt, .02); for (let n = 0; n < 2; n++) { for (let i = 0; i < h.length; i++) { const l = h[i - 1] ?? h[i], q = h[i + 1] ?? h[i]; v[i] += ((l + q - 2 * h[i]) * 420 - h[i] * 16 - v[i] * 1.6) * k * .5; } for (let i = 0; i < h.length; i++) h[i] = clamp(h[i] + v[i] * k * .5, -.8, .8); } }
    // camera: leads the player, eases, and frames boss arenas
    const c = this.cam, look = clamp(p.vx * .34 + p.face * 1.1, -4.2, 4.2); let tx = st.x + look, ty = st.y + 1.5 * (p.g > 0 ? 1 : -.4) + clamp(p.vy * .09, -2, 1.2), td = 14.5;
    if (s.boss && s.boss.st !== 'sleep') { const A = s.level.arena; tx = clamp(lerp(st.x, s.boss.x, .35), A.x0 + 9, A.x1 - 9); ty = lerp(st.y, A.y + (A.top - A.y) * .42, .72); td = 23; if (s.boss.dead) { td = 17; tx = st.x; } } if (this.focusOn) { tx = this.focusOn.x; ty = this.focusOn.y; td = this.focusOn.d || 13; }
    if (p.float || p.hook >= 0) td += 2.5; c.lx = damp(c.lx ?? 0, tx - st.x, 2.6, dt); c.x = damp(c.x, st.x + c.lx, 9, dt); if (this.focusOn) c.x = damp(c.x, tx, 3, dt); c.y = damp(c.y, ty, Math.abs(ty - c.y) > 4 ? 7 : 3.6, dt); c.d = damp(c.d, td, 1.8, dt); const hw = Math.min(s.level.w / 2, c.d * .377 * (this.r.w / this.r.h || 1.78) + 1.4); c.x = clamp(c.x, hw, s.level.w - hw); // never look past the ends of the level
  }
  camera() { const c = this.cam, q = this.shake * this.shake * (this.noShake ? .15 : 1), n = f => Math.sin(this.t * f) * .6 + Math.sin(this.t * f * 1.73 + 2) * .4, sx = n(47) * q * .6, sy = n(53) * q * .6; const sway = Math.sin(this.t * .23) * .5; return { pos: [c.x + sx + sway - (c.lx || 0) * .28, c.y + sy + 1.7 + Math.sin(this.t * .31) * .2, c.d], look: [c.x + sx, c.y + sy + .1, 0], fov: .72, roll: n(39) * q * .02 }; }

  draw(alpha) {
    const { r, sim: s } = this, p = s.p, t = this.t, K = KEYC[this.world], cam = this.camera(), D = (n, m, tint, ex) => r.draw(mesh(r, n), m, tint, ex), at = M.trs; const P = e => [lerp(e.lx ?? e.x, e.x, alpha), lerp(e.ly ?? e.y, e.y, alpha)];
    if (this.mapDirty || (this.mt = (this.mt || 0) + 1) % 12 === 0 && s.of('pool').some(q => q.ch)) { r.terrainTex(s.terrain.w, s.terrain.h, lightMap(s)); this.mapDirty = 0; }
    r.time = this.wt; const view = 24, vis = (x, pad = 0) => Math.abs(x - this.cam.x) < view + pad;
    for (const c of this.cryst) if (vis(c[0])) { const h = c[2]; for (let z = -2; z <= 0; z++) D('gift', at(c[0], c[1] - .1, z * 1.1 + .3 + h * .4, h * 3 + z, h * 9, h * 5, 1.5, 1.25, 1.5), [.4, .85, 1.25, .55]); if (h > .8) r.light(c[0], c[1], .6, 4, [.35, .75, 1], .5, .3); }
    const pl = this.pim, hum = p.humT > .3; if (!(this.deadFx || s.dead > 0 && !p.inv)) { if (!(p.inv > 0 && p.hurtT <= 0 && Math.floor(t * 16) % 2)) pl.draw(r, { flash: p.hurtT > 0 ? .8 : 0 }); } this.ditto.draw(r); if (hum) r.light(pl.x, pl.y, .5, 9, [1, .74, .36], 3 * p.humT, .5);
    // grapple line
    if (p.hook >= 0) { const h = s.ents.find(e => e.id === p.hook); if (h) { const dx = h.x - pl.x, dy = h.y - pl.y, l = Math.hypot(dx, dy), n = Math.ceil(l / .5); for (let i = 0; i < n; i++) D('chain', at(pl.x + dx * i / n, pl.y + .2 + (dy - .2) * i / n, .1, 0, 0, Math.atan2(dy, dx) - Math.PI / 2, 1, l / n / .5, 1), [2.2, 1.6, 1]); } }
    for (const e of s.ents) {
      if (e.dead) continue; const [x, y] = P(e); if (!vis(x, (e.w || 0) + (e.r || 0) + 2)) continue; const sq = 1 - (e.sq || 0) * .4, wx = 1 + (e.sq || 0) * .3, fl = e.inv > 0 ? .9 : 0, ex = [0, -1, 0, fl], f = e.dir > 0 ? 1 : -1, stun = e.stun > 0;
      switch (e.type) {
        case 'note': if (!e.got) { const b = Math.sin(t * 2.4 + e.x) * .08; D('note', at(x, y + b, .1, 0, t * 2 + e.x, .15)); r.part(x, y + b, .1, .42, 1.1, .75, .2, .3); if (Math.abs(x - p.x) < 9) r.light(x, y + b, .3, 2.4, [1, .75, .25], .3, .1); } break;
        case 'mote': if (!e.got) { D('mote', at(x, y + Math.sin(t * 1.6) * .1, 0, t * .7, t * 1.1, 0)); r.part(x, y, .1, 1.1, .3, 1.1, .95, .5); r.light(x, y, .4, 6, [.3, 1, .85], 1.3, .25); } break;
        case 'heart': if (!e.got) D('heart', at(x, y, 0, 0, 0, 0, 1 + Math.sin(t * 5) * .1)); break;
        case 'check': { const k = this.anim(e, e.rung ? 1 : 0), sw = e.rung ? Math.sin(t * 5) * .5 * Math.exp(-(this.age(e, 'rung') || 0) * .7) : 0; D('post', at(x, y - .55, -.6)); D('smallBell', at(x, y + 1.52, -.15, 0, 0, sw), [1, 1, 1], [0, 2, 1 - k, 0]); if (k > .05) { r.light(x, y + 1.2, .3, 8, [1, .74, .35], k * 1.5, .3); r.part(x, y + 1.1, .2, 1.3 * k, .7, .45, .15, .35); } break; }
        case 'goal': { const a = this.won ? this.wonT = (this.wonT || 0) + 1 / 60 : 0, sw = a ? Math.sin(a * 3.4) * .55 * Math.exp(-a * .22) : Math.sin(t * .6) * .02; D('arch', at(x, y - 1.6, -1.4)); D('greatBell', at(x, y + 3.35, -1.5, 0, 0, sw, .92), null, [0, 3, this.won ? Math.max(0, .9 - a) : .9, 0]); r.light(x, y + 1.6, -.2, 12, [1, .75, .38], this.won ? 3.5 : .9, .5); break; }
        case 'shrine': D('shrine', at(x, y, -.7)); if (!e.got) { D('gift', at(x, y + .75 + Math.sin(t * 2) * .1, -.85, 0, t, 0, 1.3), K.map(v => v * 1.2)); r.part(x, y + .85, -.6, 1.3, K[0], K[1], K[2], .6); r.light(x, y + .9, .1, 9, K, 2.2, .3); } break;
        case 'spike': { const n = this.world === 5 ? 'iceSpike' : this.world === 3 || this.world === 4 ? 'spikeIron' : 'thorn', up = !(e.y > (s.level.path.find(q => q[0] >= e.x)?.[1] ?? 0) + 4); for (let i = 0; i + .5 <= e.w + .01; i++) D(n, at(x + i + .5, up ? y : y + e.h, -.4, up ? 0 : Math.PI, i * 1.7, 0, 1.05, e.h / .62, 1)); break; }
        case 'plank': D('plank1', at(x, y, 0, 0, 0, 0, e.w, 1, 1)); for (const q of [-1, 1]) for (let i = 0; i < 5; i++) D('chain', at(x + q * (e.w / 2 - .2), y + i * .5, -1, 0, 0, 0, .8), [.6, .55, .5]); break;
        case 'mover': D('slab', at(x, y, 0, 0, 0, 0, e.w, 1, 1)); r.light(x, y - .4, .6, 3.5, K, .4, .12); D('gearSmall', at(x, y - .42, .4, 0, 0, t * 1.6, .55)); break;
        case 'crumble': if (!e.off) { const j = e.fall ? Math.sin(t * 70) * .04 : 0; D('crumb', at(x + j, y - (e.fall || 0) * .12, 0, 0, 0, 0, e.w, 1, 1), [1.6, 1.3, 1]); } break;
        case 'echo': { const on = !e.off, a = on ? clamp(e.on * 2) : 0; D('outline', at(x, y, 0, 0, 0, 0, e.w, 1, 1), [1, 1, 1, .5 + Math.sin(t * 2 + e.x) * .25]); if (on) { D('echoM', at(x, y, 0, 0, 0, 0, e.w, 1, 1), null, [e.on < 1 ? (1 - e.on) * .7 : 0, 0, 0, 0]); r.light(x, y, .5, 6, [1, .78, .36], a * 1.5, .4); } break; }
        case 'bounce': D('cap', at(x, y - .5, 0, 0, 0, 0, e.w / 2 * wx, .62 + sq * .38, wx)); break;
        case 'hook': { const d = Math.hypot(x - p.x, y - p.y), near = s.has.has('grapple') && d < 8.5; D('hookRing', at(x, y, 0, 0, Math.sin(t * .8 + x) * .5, 0), near ? [1.4, 1.2, 1] : null); for (let i = 0; i < 8; i++) D('chain', at(x, y + .9 + i * .5, 0)); r.light(x, y, .4, 5, [1, .75, .35], near ? 1.4 : .5, .2); if (near) r.part(x, y, .1, .75 + Math.sin(t * 6) * .08, 1.6, 1.1, .4, .6, 0, 4); break; }
        case 'grind': D('grind', at(x, y, 0, 0, 0, -this.wt * (this.world === 5 ? 60 : 9), e.r / .95)); r.light(x, y, .5, 3.6, [1, .5, .2], .8, .25); if (Math.random() < .2) this.fx.sparks(x, y - e.r * .8, 1, [4, 2, .6], 3); break;
        case 'belt': for (let i = 0; i < e.w * 2; i++) D('roller', at(x + i * .5 + .25, y - .08, 0, 0, 0, -this.wt * e.v * 5)); break;
        case 'bell': { const a = e.sw ? Math.sin(e.swT * 9) * .5 * Math.exp(-e.swT * 1.1) : Math.sin(t + x) * .03, on = s.ch[e.ch]; for (let i = 0; i < 9; i++) D('chain', at(x, y + .42 + i * .5, -.1)); D('smallBell', at(x, y + .32, -.1, 0, 0, a, 1.15), on ? [1.5, 1.3, 1] : null, [0, 1, on ? 0 : .8, 0]); r.light(x, y, .5, 6, K, on ? 1.6 : .6, .25); break; }
        case 'plate': D('plateM', at(x, y - (e.on ? .1 : 0), 0, 0, 0, 0, e.w / 1.6, 1, 1), [1, 1, 1, e.on ? 3 : .5]); if (e.on) r.light(x, y + .3, .5, 5, [1, .8, .4], 1.5, .4); break;
        case 'door': { const k = e.k; if (k > .02) { const hz = e.w > e.h; if (hz) D('door', at(x + e.w * (1 - k), y, 0, 0, 0, 0, e.w * k, 1, 1)); else for (let i = 0; i < Math.ceil(e.h); i++) if (i >= e.h * (1 - k) - .5) D('door', at(x, y + i, 0, 0, 0, 0, 1, Math.min(1, e.h - i), 1)); } break; }
        case 'block': D('blockM', at(x, y, 0, 0, 0, 0, e.r * 2)); break;
        case 'well': D('moon', at(x, y, -.6, .3, this.wt * .2, 0, e.s || 1.2)); r.light(x, y, 1.6, e.r * 1.3, [.6, .4, 1], 1.1, .22); for (let i = 0; i < 3; i++) { const q = (t * .45 + i / 3) % 1; r.part(x, y, .1, e.r * (1 - q), .5, .35, 1, q * .22, 0, 4); } for (let i = 0; i < 14; i++) { const q = (t * .35 + i * .37) % 1, a = i * 2.4 + t * 1.3 + q * 3, d = e.r * (1 - q); r.part(x + Math.cos(a) * d, y + Math.sin(a) * d, .3, .06, 1.6, 1.1, 2.6, q); } break;
        case 'ghost': { let G = this.ghosts ||= new Map(), g = G.get(e.id); if (!g) { g = new PimRig(); G.set(e.id, g); } g.update(1 / 60, { x, y, vx: ((e.x - (e.lx ?? e.x)) * 60), vy: 0, g: e.g || 1, face: e.face || 1, anim: e.anim || 'idle' }); g.draw(r, { tint: [.5, .9, 1.9, 1.4], dissolve: .34, noLight: 1 }); r.light(x, y, .6, 6, [.35, .6, 1.2], 1.4, .3); break; }
        // enemies
        case 'mute': { const w = Math.sin(e.t * 7), g = e.g || (s.gravityAt(x, y) < 0 ? -1 : 1); const m = M.mul(at(x, y - .42 * g, 0, g < 0 ? Math.PI : 0, 0, w * .06), at(0, 0, 0, 0, f * g * (stun ? t * 6 : .7), 0, wx * (1 + w * .04), sq * (1 - w * .06), wx)); D('mute', m, null, ex); for (const q of [-1, 1]) D('eyeDark', M.mul(m, at(q * .08, .53, .49, 0, 0, 0, 1, stun ? .2 : 1, 1)), null, ex); break; }
        case 'hopper': { const air = Math.abs(e.vy) > 1, m = at(x, y, 0, 0, f * .6, 0, wx, sq * (air ? 1.12 : 1 - .12 * Math.abs(Math.sin(e.t * 5))), wx); D('hopperBody', m, null, ex); for (const q of [-1, 1]) { D('eyeDark', M.mul(m, at(q * .08, .08, .43)), null, ex); D('hopperLeg', M.mul(m, at(q * .25, -.42, 0, air ? .8 : 0, 0, q * .3))); } break; }
        case 'flit': { const m = at(x, y, 0, 0, f * .7, clamp(e.vx * -.06, -.4, .4)); D('flitBody', m, null, ex); const w = Math.sin(t * 24) * .8; for (const q of [-1, 1]) { D('eyeDark', M.mul(m, at(q * .06, .06, .31, 0, 0, 0, .8))); D('flitWing', M.mul(m, at(q * .15, .1, -.05, .3, 0, q * (-1.1 + w)))); } break; }
        case 'spitter': { const g = e.g || 1; D('spitter', at(x, y - .6 * g, 0, g < 0 ? Math.PI : 0, 0, -f * .16, wx, sq, wx), null, ex); r.light(x, y + .4 * g, .5, 3.5, [1, .5, .25], .7, .15); break; }
        case 'jelly': { const q = 1 + Math.sin(e.t * 3.7) * .12; D('jelly', at(x, y, 0, 0, e.t * .4, 0, q, 2 - q, q), null, ex); r.light(x, y, .3, 5, [.3, .95, 1], 1.2, .3); break; }
        case 'eel': for (let i = 7; i >= 0; i--) { const q = i * .34, X = x - f * q, Y = y + Math.sin(e.t * 6 - i * .75) * .16 * (.4 + i * .14); if (i) D('eelSeg', at(X, Y, 0, 0, 0, 0, 1 - i * .09), null, ex); else D('eelHead', at(X, Y, 0, 0, f > 0 ? 0 : Math.PI, 0), null, ex); } r.light(x, y, .5, 4, [.3, 1, .85], .7, .2); break;
        case 'cinder': { const q = e.lit ? 1 + Math.sin(e.lit * 60) * .08 + (1 - e.lit) * .15 : 1; D('cinder', at(x, y + Math.abs(Math.sin(e.t * 6)) * .08, 0, 0, f * .6, -x * 1.5 * 0, q), null, [0, -1, 0, e.lit ? .5 + .5 * Math.sin(e.lit * 50) : fl]); r.light(x, y, .5, 5, [1, .42, .1], e.lit ? 2.6 : 1.2, .3); if (Math.random() < .15) this.fx.add({ x, y: y + .3, z: 0, vy: 1.6, vx: Math.random() - .5, s: .06, c: [4, 1.4, .3], l: .8 }); break; }
        case 'orbiter': D('orbiter', at(x, y, 0, t, t * 1.4, 0), null, ex); r.light(x, y, .4, 4, [.75, .45, 1], 1.1, .25); break;
        case 'warden': { const w = e.wind ? .3 : e.lunge > 0 ? -.55 : 0, m = at(x, y - .75, 0, 0, f * .7, -f * -w + Math.sin(e.t * 5) * .04, wx, sq, wx); D('warden', m, null, ex); D('clockHand', M.mul(m, at(0, .62, .34, 0, 0, Math.PI - e.t * (e.wind ? 14 : 1), .3)), [.3, .3, .4, 0]); for (const q of [-1, 1]) D('clockHand', M.mul(m, at(q * .48, .55, .1, e.lunge > 0 ? 1.6 : .5, 0, q * -.3, .95))); r.light(x, y, .7, 4, [.8, .85, 1.2], e.wind ? 2.4 : .7, .2); break; }
        case 'shot': { const n = { ink: 'ink', slag: 'slag', hand: 'clockHand', star: 'orbiter', bubble: 'jelly', hush: 'ink' }[e.k] || 'ink', a = Math.atan2(e.vy, e.vx); D(n, at(x, y, 0, 0, n === 'orbiter' ? t * 5 : 0, n === 'clockHand' ? a - Math.PI / 2 : 0, n === 'jelly' ? .5 : n === 'orbiter' ? .55 : 1), e.k === 'hush' ? [.5, .5, .7] : null); const c = e.k === 'slag' ? [1, .45, .1] : e.k === 'hand' ? [.6, .75, 1.2] : [.6, .35, 1]; r.light(x, y, .4, 3.6, c, 1.3, .2); if (Math.random() < .5) this.fx.add({ x, y, z: 0, s: .12, c: c.map(v => v * 2), l: .4 }); break; }
        case 'wave': D('waveM', at(x, y, 0, e.g < 0 ? Math.PI : 0, 0, -Math.sign(e.vx) * .25, 1.1 + Math.sin(t * 40) * .1), K.map(v => v * 1.4)); r.light(x, y, .5, 4, K, 1.6, .3); if (Math.random() < .5) this.fx.dust(x, y - .3, 1); break;
        case 'boss': this.drawBoss(e, x, y, D, at, t); break;
      }
    }
    // gravity rooms and rising air
    for (const z of s.zones) { if (z.ch && !!s.ch[z.ch] === !!z.inv) continue; if (z.x1 < this.cam.x - view || z.x0 > this.cam.x + view) continue; const n = Math.min(90, (z.x1 - z.x0) * (z.y1 - z.y0) * .16), W = z.x1 - z.x0, H = z.y1 - z.y0, vx = (z.ax || 0) * .3, vy = (z.ay || 0) * .22 + (z.g === -1 ? 3 : 0); for (let i = 0; i < n; i++) { const a = hash2(i, 3), b = hash2(i, 9), sp = .6 + hash2(i, 5); const X = z.x0 + (((a * W + t * vx * sp) % W) + W) % W, Y = z.y0 + (((b * H + t * vy * sp + (z.g === 0 ? Math.sin(t * .5 + i) : 0)) % H) + H) % H; const str = Math.abs(vy) + Math.abs(vx) > 1; r.part(X, Y, a * 3 - 1.5, str ? .045 : .07, .8, .75, 1.5, .55, Math.abs(vx) > Math.abs(vy) ? 0 : Math.PI / 2, str ? 1 : 0, str ? 6 : 1); } }
    if (this.bossGone && this.bossGone.t < 1.6) { const b = s.ents.find(e => e.type === 'boss'); if (b) this.drawBoss(b, b.x, b.y, (n, m, c, ex) => r.draw(mesh(r, n), m, c, [this.bossGone.t / 1.6 * .85 + .01, -1, 0, 1 - this.bossGone.t]), at, t); }
    this.water(); ambient(r, this.world, [this.cam.x, this.cam.y], this.wt * 1, 1); this.fx.update(this.fdt || 1 / 60, r, (this.fdt || 1 / 60) * Math.max(.1, s.ts));
    r.cols = this.cols.map((c, i) => [c.x, c.y, c.r, i * 7.3]); r.shocks = this.shocks; r.tide = this.tide; if (this.pt.dirty) { r.paintTex(this.pt, this.pt.w, this.pt.h, this.pt.a); this.pt.dirty = 0; } r.paint = this.pt; const F = r.fx; F.hush = this.hushAmt; F.slow = damp(F.slow, p.slowing ? 1 : 0, 9, 1 / 60); F.rew = damp(F.rew, s.rewinding ? 1 : 0, 12, 1 / 60); F.flash = this.flash; F.ab = this.shake * this.shake * .006; F.dof = [this.cam.d, 9, .7]; F.mist = .1; F.gi = 1.1;
    return { cam, env: this.env, statics: this.visible(), o: { focus: [this.cam.x, this.cam.y, 0], push: [pl.x, pl.y - .4, 0, clamp(Math.abs(p.vx) * .07 + .2, 0, .7)], shadowR: 26, waveSteps: 4, keep: .9 } };
  }
  visible() { const o = [...this.scen.statics]; for (const c of this.chunks.values()) if (c && Math.abs((c.s.x0 + c.s.x1) / 2 - this.cam.x) < 40 && Math.abs((c.s.y0 + c.s.y1) / 2 - this.cam.y) < 34) o.push(c.s); return o; }
  anim(e, to) { let q = this.e.get(e.id) || {}; q.k = damp(q.k ?? to, to, 4, 1 / 60); this.e.set(e.id, q); return q.k; }
  age(e, f) { const q = this.e.get(e.id) || {}; if (e[f] && q[f] === undefined) q[f] = this.t; this.e.set(e.id, q); return this.t - (q[f] ?? this.t); }

  water() {
    const v = [], ix = [], q = (a, b, c, d) => { const n = v.length / 7; v.push(...a, ...b, ...c, ...d); ix.push(n, n + 1, n + 2, n, n + 2, n + 3); }, zf = 1.02, zb = -5.1, T = this.sim.terrain;
    const col = (xa, xb, ya, yb, bot, w) => { q([xa, bot, zf, 0, 0, w, ya - bot], [xb, bot, zf, 0, 0, w, yb - bot], [xb, yb, zf, 1, 0, w, 0], [xa, ya, zf, 1, 0, w, 0]); q([xa, ya, zf, 1, 1, w, 0], [xb, yb, zf, 1, 1, w, 0], [xb, yb, zb, 1, 1, w, 1], [xa, ya, zb, 1, 1, w, 1]); };
    for (const [e, S] of this.springs) { if (e.stone || e.x > this.cam.x + 26 || e.x + e.w < this.cam.x - 26 || !this.sim.ents.includes(e)) continue; const n = S.h.length - 1, w = e.kind === 'lava' ? 0 : 1; for (let i = 0; i < n; i++) { const xa = e.x + i / 4, xb = Math.min(e.x + e.w, xa + .25); if (xa < this.cam.x - 24 || xa > this.cam.x + 24 || T.solidAt(xa + .12, e.top - .1) && T.solidAt(xa + .12, e.top - .6)) continue; const bot = Math.max(e.y, e.top - 30); col(xa, xb, e.top + S.h[i], e.top + S.h[i + 1], bot, w); } if (!w) for (let X = Math.max(e.x + 1, this.cam.x - 20); X < Math.min(e.x + e.w, this.cam.x + 20); X += 4.5) this.r.light(X, e.top + .4, .6, 8, [1, .36, .08], 1.3, .01); }
    for (const f of this.sim.flows) { const w = f.kind === 'lava' ? 0 : 1; for (let x = 0; x < f.w; x++) { const X = (f.cx + x) * .5; if (Math.abs(X - this.cam.x) > 25) continue; let y = 0; while (y < f.h) { if (f.m[y * f.w + x] < .03) { y++; continue; } const y0 = y; let top = 0; while (y < f.h && f.m[y * f.w + x] >= .03) { top = Math.min(1, f.m[y * f.w + x]); y++; } const bot = (f.cy + y0) * .5, Yt = (f.cy + y - 1 + top) * .5, nb = dx => { const m = f.m[(y - 1) * f.w + x + dx]; return x + dx >= 0 && x + dx < f.w && m > .03 && m < 1.2 ? (Yt + (f.cy + y - 1 + Math.min(1, m)) * .5) / 2 : Yt; }; col(X, X + .25, nb(-1), Yt, bot, w); col(X + .25, X + .5, Yt, nb(1), bot, w); if (Math.random() < .004 && top < .7) this.fx.burst(1, X, Yt, { sh: 6, s: .06, c: [.7, 1.1, 1.1], v: 2, g: 10, l: .5 }); } } }
    if (ix.length) this.r.waterMesh(new Float32Array(v), new Uint32Array(ix));
  }

  drawBoss(b, x, y, D, at, t) {
    const r = this.r, fl = b.inv > .3 ? 1 : 0, f = b.dir > 0 ? 1 : -1, ex = [0, -1, 0, fl], op = b.open; if (op) { r.light(x, y, 2, 9, [1, .8, .35], 1.6 + Math.sin(t * 9), .8); if (Math.random() < .3) this.fx.glow(x, y + b.hh, 1, [3, 2.2, .8], { jit: b.hw, v: 1.5 }); }
    const sq = 1 - (b.sq || 0) * .12;
    if (b.kind === 'thrum') { const run = b.st === 'charge', bob = run ? Math.abs(Math.sin(t * 13)) * .18 : Math.sin(t * 2) * .04, R = at(x, y - .15 + bob, 0, 0, 0, b.st === 'paw' ? f * -.1 : run ? f * -.06 : op ? Math.sin(t * 3) * .07 : 0, 1, sq, 1), F = M.mul(R, at(0, 0, 0, 0, f > 0 ? -.35 : Math.PI + .35, 0)); D('thrumShell', M.mul(F, at(0, .25, 0)), op ? [1.3, 1.15, 1] : null, ex); const H = M.mul(F, at(1.55, op ? -.35 : -.05 + Math.sin(t * 2.4) * .05, 0, 0, 0, op ? -.35 + Math.sin(t * 5) * .1 : run ? -.2 : 0)); D('thrumHead', H, null, ex); for (const q of [-1, 1]) D('bossEye', M.mul(H, at(.96, .16, q * .22, 0, Math.PI / 2, 0, 1, op ? .3 : 1, 1)), [1, .8, .5, op ? .5 : 1.4]); for (let i = 0; i < 4; i++) D('thrumLeg', M.mul(F, at(i < 2 ? 1 : -1, -.35, i % 2 ? .85 : -.85, 0, 0, run ? Math.sin(t * 13 + i * 1.9) * .75 : b.st === 'paw' && i === 1 ? Math.sin(t * 16) * .6 : 0)), null, ex); }
    else if (b.kind === 'undertow') { const tail = this.tail ||= []; if (!tail.length) for (let i = 0; i < 90; i++) tail.push([x, y]); tail.unshift([x, y]); tail.length = 90; for (let i = 9; i > 0; i--) { const q = tail[Math.min(89, i * 6)], X = lerp(x - f * i * .95, q[0], b.st === 'lunge' ? .3 : .55), Y = lerp(y, q[1], .8) + Math.sin(t * 3 - i * .7) * .3 * (i / 6), k = 1.12 - i * .09; D('underSeg', at(X, Y, 0, 0, f > 0 ? 0 : Math.PI, 0, k), null, ex); if (i % 3 === 1) for (const w of [-1, 1]) D('underFin', M.mul(at(X, Y, 0, 0, f > 0 ? 0 : Math.PI, 0, k), at(0, .1, w * .4, w * (1.3 + Math.sin(t * 4 + i) * .3), 0, .6))); } const H = at(x, y, 0, 0, f > 0 ? -.3 : Math.PI + .3, op ? .2 : 0, 1, sq * (b.st === 'lunge' ? .9 : 1), 1); D('underHead', H, op ? [1.4, 1.3, 1.1] : null, ex); for (const q of [-1, 1]) D('bossEye', M.mul(H, at(.72, .5, q * .62, 0, q > 0 ? .3 : Math.PI - .3, 0, 1.7)), [.7, 1.4, 1, 1.4]); const lx = x + f * (1.9 + Math.sin(t * 2) * .2), ly = y + 1.7 + Math.sin(t * 2.7) * .2; for (let i = 0; i < 9; i++) { const q = i / 8; D('dittoCore', at(lerp(x + f * .4, lx, q), lerp(y + .8, ly, Math.sin(q * 1.57)), 0, 0, 0, 0, .3), [.3, .8, .7, .3]); } D('dittoCore', at(lx, ly, 0, 0, 0, 0, 2.2), [.5, 1.6, 1.3, op ? 3 : 1]); r.light(lx, ly, .5, 11, [.35, 1, .8], op ? 4 : 1.8, .4); }
    else if (b.kind === 'slagjaw') { const br = Math.sin(t * 2.2) * .03, inh = b.st === 'inhale', R = at(x, y - .1, 0, 0, f * .55, op ? Math.sin(t * 11) * .04 : 0, 1 + br, sq * (1 - br), 1 + br); D('slagBody', R, op ? [1.25, 1.1, 1] : null, [0, 4, .2, fl]); D('slagLid', M.mul(R, at(0, 1.85 + (op ? .5 + Math.sin(t * 14) * .1 : b.st === 'spit' ? .25 : 0), 0, 0, 0, op ? .4 : 0)), null, ex); for (const q of [-1, 1]) D('bossEye', M.mul(R, at(q * .55, .85, 1.62, 0, q * .3, q * .3, 1.9, op ? .6 : 1.6, 1)), [1, .8, .4, 1.6]); const up = b.st === 'slamup' ? (b.stT < .65 ? smooth(0, .5, b.stT) * 3.4 : -.6) : 0; for (const q of [-1, 1]) D('slagFist', at(x + q * 2.75, y - .9 + up + Math.sin(t * 2 + q) * .12, .6, 0, q > 0 ? 0 : Math.PI, 0, 1.1), null, ex); r.light(x + f * .8, y - .3, 2.4, 11, [1, .42, .1], inh || op ? 4.5 : 2.2, .8); if (inh) for (let i = 0; i < 3; i++) { const a = Math.random() * TAU, d = 5 + Math.random() * 5; this.fx.add({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * .5, vx: -Math.cos(a) * d * 2, vy: -Math.sin(a) * d, s: .09, sh: 1, stretch: 1, c: [4, 1.6, .4], l: .5 }); } }
    else if (b.kind === 'astrolabe') { const jam = b.st === 'jam', k = jam ? .15 : 1; this.ra = (this.ra || 0) + k / 60; const a = this.ra; for (const [i, R] of [2.05, 1.75, 1.45].entries()) D('astroRing', at(x, y, 0, a * (1 + i * .4) + i, a * (.7 - i * .3), i, R), null, ex); D('astroCore', at(x, y, 0, clamp((y - this.sim.p.y) * .08, -.6, .6), clamp((this.sim.p.x - x) * .08, -.9, .9), 0, sq), jam ? [1.6, 1.3, 1] : null, ex); if (!jam) for (let i = 0; i < b.arms; i++) { const q = b.a + i * TAU / b.arms; D('astroArm', at(x, y, 0, 0, 0, q), null, ex); r.light(x + Math.cos(q) * 4.2, y + Math.sin(q) * 4.2, .4, 5, [.8, .5, 1.1], 1.8, .3); } r.light(x, y, 1.7, 10, [.8, .55, 1.2], jam ? 3.4 : 1.8, .7); }
    else { const g = this.sord ||= new SordineRig(); g.update(1 / 60, { x, y: y - .1, vx: (x - (this.lsx ?? x)) * 60, face: f, anim: op ? 'tired' : b.st === 'hands' ? 'point' : b.st === 'fall' ? 'fall' : b.st === 'think' ? 'idle' : 'cast' }); this.lsx = x; g.draw(r, { scale: 1.15, flash: fl, haloTint: op ? [.7, .7, .8] : [1.5, 1.3, 1], dissolve: this.bossGone ? clamp(this.bossGone.t / 1.6) * .8 : 0 }); r.light(x, y + .6, .9, 10, op ? [1, .8, .4] : [.6, .75, 1.3], 2, .5); if (Math.random() < .4) this.fx.add({ x: x + Math.random() - .5, y: y - 1, z: -.2, vy: -.4, s: .3, s1: .8, sh: 2, c: [.05, .06, .12], a: .5, l: 1.4 }); }
  }
}
