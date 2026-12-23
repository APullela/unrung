// Procedurally animated characters: poses are targets, joints are springs, and cloth is simulated.
import { pulse } from '../core/pulse.js';
import { M, damp, lerp, clamp, TAU, angDiff } from '../core/math.js';
import { mesh } from './models.js';
const J = { hip: 0, lean: 0, twist: 0, lL: 0, lR: 0, kL: 0, kR: 0, aL: 0, aR: 0, sL: .25, sR: .25, head: 0, nod: 0, sq: 0, bob: 0, spin: 0 };

export class PimRig {
  constructor(o = {}) { this.j = { ...J }; this.t = Math.random() * 10; this.yaw = .5; this.bell = 0; this.bellV = 0; this.phase = 0; this.sq = 0; this.sv = 0; this.scarf = Array.from({ length: 11 }, (_, i) => ({ x: -i * .1, y: 0, z: 0, px: 0, py: 0 })); this.init = false; this.ghost = o.ghost; this.up = 0; this.blink = 2; this.glow = 0; this.face = 1; this.ys = 0; }
  // s: {x,y,vx,vy,g,face,anim,animT}
  update(dt, s) {
    this.t += dt; this.s = s; const j = this.j, T = { ...J }, g = s.g || 1, sp = Math.abs(s.vx || 0), t = this.t, up = (s.vy || 0) * g; this.phase += sp * dt * 2.15; const c = Math.cos(this.phase), n = Math.sin(this.phase); let k = 16;
    switch (s.anim) {
      case 'run': { const a = clamp(sp / 7.6, .35, 1.1); T.lL = n * 1.05 * a; T.lR = -n * 1.05 * a; T.kL = Math.max(0, -c) * 1.3 * a; T.kR = Math.max(0, c) * 1.3 * a; T.aL = -n * 1.1 * a; T.aR = n * 1.1 * a; T.lean = .2 * a; T.bob = Math.abs(c) * .06 * a; T.twist = n * .16; T.head = -.08; k = 30; break; }
      case 'rise': T.lL = .75; T.lR = -.35; T.kL = 1.1; T.kR = .5; T.aL = 2.3; T.aR = 2.0; T.sL = T.sR = .55; T.lean = .06; T.nod = -.25; break;
      case 'fall': T.lL = .35; T.lR = -.3; T.kL = .4; T.kR = .7; T.aL = 2.7 + Math.sin(t * 19) * .25; T.aR = 2.6 - Math.sin(t * 19) * .25; T.sL = T.sR = .8; T.nod = .3; T.lean = -.05; break;
      case 'dash': T.lean = 1.25; T.aL = -2.2; T.aR = -2.4; T.lL = -.25; T.lR = -.5; T.kL = .2; T.nod = -.8; k = 60; break;
      case 'slide': T.lean = -.12; T.aL = 2.2; T.aR = 1.2; T.lL = .6; T.lR = .1; T.kL = 1; T.kR = .6; T.head = -.7; break;
      case 'climb': { const q = Math.sin((s.animT || t) * 14); T.aL = 2 + q * .6; T.aR = 2 - q * .6; T.lL = .8 - q * .5; T.lR = .8 + q * .5; T.kL = 1.1; T.kR = 1.1; T.nod = -.4; k = 30; break; }
      case 'pound': T.lL = 1.2; T.lR = 1.1; T.kL = 1.6; T.kR = 1.6; T.aL = 2.9; T.aR = 2.9; T.nod = .4; T.spin = (s.animT || 0) < .16 ? (s.animT / .16) * TAU : 0; k = 50; break;
      case 'swing': T.aL = 3; T.aR = 2.9; T.lL = clamp(s.vx * .06, -.8, .8) + .25; T.lR = clamp(s.vx * .06, -.8, .8) - .15; T.kL = .7; T.kR = .4; T.lean = clamp(-s.vx * .03, -.4, .4); break;
      case 'swim': { const q = Math.sin(t * 8); T.lean = clamp(sp * .17 - up * .05, .1, 1.3); T.lL = q * .55; T.lR = -q * .55; T.kL = .4; T.kR = .4; T.aL = 1.6 + Math.sin(t * 4) * 1.1; T.aR = 1.6 - Math.sin(t * 4) * 1.1; T.nod = -.4; break; }
      case 'float': { T.lean = Math.sin(t * .9) * .35 + clamp((s.vx || 0) * .05, -.4, .4); T.aL = 1.3 + Math.sin(t * 1.3) * .3; T.aR = 1.5 + Math.cos(t * 1.1) * .3; T.sL = T.sR = .7; T.lL = .3 + Math.sin(t * 1.7) * .2; T.lR = -.2 + Math.cos(t * 1.4) * .2; T.kL = .5; T.kR = .7; k = 5; break; }
      case 'hurt': T.lean = -.6; T.aL = 1.9; T.aR = 2.3; T.lL = .8; T.lR = .5; T.nod = -.5; k = 40; break;
      case 'crouch': T.sq = -.2; T.lL = .9; T.lR = .7; T.kL = 1.6; T.kR = 1.4; T.nod = .35; break;
      // cutscene poses
      case 'sleep': T.lean = 1.35; T.hip = -.24; T.nod = .5; T.aL = .8; T.aR = .4; T.lL = .3; T.kL = .7; k = 3; break;
      case 'sit': T.hip = -.2; T.lL = 1.5; T.lR = 1.4; T.kL = .2; T.kR = .15; T.lean = -.08; T.aL = -.25; T.aR = -.3; T.nod = Math.sin(t * .6) * .1; k = 5; break;
      case 'look': T.nod = -.55; T.aL = .1; T.aR = .1; T.bob = Math.sin(t * 1.6) * .008; k = 5; break;
      case 'sad': T.nod = .55; T.lean = .12; T.aL = .12; T.aR = .12; T.sq = -.04; k = 4; break;
      case 'reach': T.aR = 1.75; T.sR = .1; T.nod = -.2; T.lean = .12; T.aL = -.15; k = 6; break;
      case 'arms': T.aL = 2.75; T.aR = 2.75; T.sL = T.sR = .7; T.nod = -.5; T.lean = -.08; k = 7; break;
      case 'ringing': T.aL = 1.1; T.aR = 1.1; T.sL = T.sR = 1.2; T.nod = -.6 + Math.sin(t * 7) * .06; T.lean = Math.sin(t * 7) * .14; T.bob = .12; k = 8; break;
      default: T.bob = Math.sin(t * 2.1) * .012; T.sL = .22 + Math.sin(t * 2.1) * .03; T.sR = T.sL; T.nod = Math.sin(t * .7) * .06; T.head = Math.sin(t * .43) > .8 ? .8 : 0; k = 12;
        if (s.groove > .02) { const G = s.groove, h = pulse.hit(0, 4.5) * G, l = pulse.lean() * G; T.nod += h * .24 - .05 * G; T.bob -= h * .035; T.lean += l * .07; T.twist = l * .16; T.sL += h * .12; T.sR += h * .12; T.kL = T.kR = h * .16; k = 26; } // it is hard to stand still
    }
    if (s.hum > 0) { T.aL = 1.5; T.aR = 1.5; T.sL = T.sR = 1; T.nod = -.3; k = 40; }
    for (const q in T) j[q] = q === 'spin' ? T.spin : damp(j[q], T[q], k, dt);
    const face = s.face || 1; this.face = face; const wantYaw = s.yaw !== undefined ? s.yaw : face > 0 ? .95 : -.95; this.yaw += angDiff(this.yaw, wantYaw) * (1 - Math.exp(-14 * dt));
    // bell swings against acceleration
    const ax = ((s.vx || 0) - (this.vx || 0)) / Math.max(dt, .001), ay = ((s.vy || 0) - (this.vy || 0)) / Math.max(dt, .001); this.vx = s.vx || 0; this.vy = s.vy || 0; this.bellV += (-this.bell * 190 - this.bellV * 7 - clamp(ax, -160, 160) * .45) * dt; this.bell = clamp(this.bell + this.bellV * dt, -.5, .5);
    this.sv += (-this.sq * 420 - this.sv * 22 + clamp(ay * g, -500, 500) * .035) * dt; this.sq = clamp(this.sq + this.sv * dt, -.28, .25);
    this.up = damp(this.up, g < 0 ? Math.PI : 0, 16, dt); this.blink -= dt; if (this.blink < -.13) this.blink = 1.5 + Math.random() * 3.5; this.glow = damp(this.glow, s.hum > 0 ? 1 : 0, 10, dt);
    // smooth over terrain steps
    this.ys = damp(this.ys - (s.stepped || 0), 0, 18, dt); this.x = s.x; this.y = s.y + this.ys;
    // scarf: verlet rope from the neck
    const sc = this.scarf, nx = this.x - face * .1, ny = this.y + (.02 - .02) * g + .02; if (!this.init || Math.hypot(sc[0].x - nx, sc[0].y - ny) > 4) { sc.forEach((p, i) => { p.x = p.px = nx - face * i * .1; p.y = p.py = ny - i * .03; }); this.init = true; }
    sc[0].x = nx; sc[0].y = ny; const still = s.world === 5 && 0; for (let i = 1; i < sc.length; i++) { const p = sc[i], vx = (p.x - p.px) * .93, vy = (p.y - p.py) * .93; p.px = p.x; p.py = p.y; p.x += vx + (-face * 1.2 * (1 + Math.sin(t * 3 + i * .8) * .8)) * dt * dt * 9; p.y += vy + (-13 * g + Math.sin(t * 6 - i * .9) * 9 * (.3 + sp * .13)) * dt * dt; }
    for (let q = 0; q < 6; q++) for (let i = 1; i < sc.length; i++) { const a = sc[i - 1], b = sc[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .001, f = (d - .105) / d * (i === 1 ? 1 : .5); if (i > 1) { a.x += dx * f; a.y += dy * f; } b.x -= dx * f; b.y -= dy * f; }
  }
  draw(r, o = {}) {
    const j = this.j, s = this.s, g = s.g || 1, z = o.z ?? 0, k = (o.scale || 1) * 1.12, flash = (o.flash || 0) * .6, tint = o.tint, dis = o.dissolve || 0, ex = [dis, -1, 0, flash], exB = [dis, -1, o.patina ?? .55, flash]; const D = (n, m, t = tint, e = ex) => r.draw(mesh(r, n), m, t, e);
    const sy = 1 + this.sq + j.sq, sx = 1 / Math.sqrt(sy), f = Math.sign(this.yaw) || 1;
    let R = M.mul(M.trs(this.x, this.y + j.hip * g, z, 0, 0, this.up), M.trs(0, 0, 0, 0, 0, -(j.lean * .55 + j.spin) * f)); R = M.mul(R, M.trs(0, -.52 * sy, 0, 0, (g < 0 ? -1 : 1) * this.yaw + j.twist, 0, k * sx, k * sy, k * sx)); R = M.mul(R, M.trs(0, .52 + j.bob, 0)); // model faces +z, yaw turns it to face travel
    this.R = R; const at = (P, ...a) => M.mul(P, M.trs(...a));
    D('pimBody', at(R, 0, -.3, 0)); for (const [sd, l, kn] of [[-1, j.lL, j.kL], [1, j.lR, j.kR]]) { const L = at(R, sd * .085, -.27, 0, -l + kn * .35, 0, 0, 1, 1 - kn * .14, 1); D('pimLeg', M.mul(L, M.trs(0, 0, 0, 0, -Math.PI / 2, 0, 1.12, 1.25, 1.12))); }
    for (const [sd, a, sp] of [[-1, j.aL, j.sL], [1, j.aR, j.sR]]) D('pimArm', at(R, sd * .135, -.06, 0, -a, 0, sd * sp));
    const H = at(R, 0, .1, .015, j.nod + j.lean * .2, j.head, 0); this.H = H; D('pimHead', H); const bl = this.blink < 0 ? .12 : 1, e = 1 + this.glow * 1.6; for (const sd of [-1, 1]) D('pimEye', at(H, sd * .078, -.035, .183, 0, sd * .32, 0, 1, bl, 1), [e, e, e, e]);
    D('pimBell', at(H, 0, .035, 0, this.bell * .35 + .02, 0, -this.bell * f, 1), o.bellTint || tint, exB);
    const sc = this.scarf; if (!o.noScarf) { const Q = q => { const i = Math.min(sc.length - 2, Math.floor(q)), f = q - i, A = sc[Math.max(0, i - 1)], B = sc[i], C = sc[i + 1], E = sc[Math.min(sc.length - 1, i + 2)], c = k => .5 * (2 * B[k] + (C[k] - A[k]) * f + (2 * A[k] - 5 * B[k] + 4 * C[k] - E[k]) * f * f + (3 * B[k] - A[k] - 3 * C[k] + E[k]) * f ** 3); return [c('x'), c('y')]; }; let a = Q(0); const N = 30; for (let i = 1; i <= N; i++) { const b = Q(i / N * (sc.length - 1)), q = i / N; D('scarf', M.trs((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z - .02 + Math.sin(this.t * 4 + q * 9) * .05 * q, .3 * Math.sin(this.t * 5 + q * 7) * q, 0, Math.atan2(b[1] - a[1], b[0] - a[0]), Math.hypot(b[0] - a[0], b[1] - a[1]) + .012, 1.05 - q * .35, 1)); a = b; } }
    D('scarf', at(R, 0, -.015, 0, 0, 0, 0, .34, .7, 8.4)); if (!o.noLight) r.light(this.x, this.y + .2, z + .9, 5.5, [1, .72, .38], .75 + this.glow * 2.2, .26);
  }
}
export class DittoRig {
  constructor() { this.x = 0; this.y = 0; this.vx = 0; this.vy = 0; this.t = 0; this.init = false; this.talk = 0; }
  update(dt, tx, ty) { this.t += dt; const t = this.t; tx += Math.sin(t * 1.3) * .35; ty += Math.sin(t * 2.1) * .22; if (!this.init || Math.hypot(tx - this.x, ty - this.y) > 14) { this.x = tx; this.y = ty; this.init = true; } this.vx += ((tx - this.x) * 26 - this.vx * 6.5) * dt; this.vy += ((ty - this.y) * 26 - this.vy * 6.5) * dt; this.x += this.vx * dt; this.y += this.vy * dt; this.talk = Math.max(0, this.talk - dt * 2); }
  draw(r, z = .5, k = 1) { const t = this.t, s = k * (1 + this.talk * .5 + Math.sin(t * 9) * .04 + pulse.hit(0, 5) * .28), e = 1 + this.talk * 2; r.draw(mesh(r, 'dittoCore'), M.trs(this.x, this.y, z, 0, 0, 0, s), [e, e, e, e]); for (const [sd, a] of [[-1, .5], [1, .5], [-1, 1.9], [1, 1.9]]) r.draw(mesh(r, 'dittoWing'), M.trs(this.x + sd * .05, this.y, z, 0, sd * (.35 + Math.sin(t * 34) * .7), -sd * a, s * (a > 1 ? .7 : 1.1)), [1, 1, 1, e]); r.part(this.x, this.y, z + .05, .5 * s, 1.1, .75, .3, .55); r.light(this.x, this.y, z, 6, [1, .74, .34], .8 + this.talk * 1.4, .16); }
}
export class SordineRig {
  constructor() { this.t = 0; this.lean = 0; this.arms = [0, 0]; this.nod = 0; this.yaw = 0; this.spread = 0; }
  update(dt, s) { this.t += dt; this.s = s; const P = { idle: [.25, .25, .1], cast: [1.7, 1.7, -.2], point: [.2, 1.6, 0], hold: [1.1, 1.1, .3], sad: [.5, .5, .55], open: [1.3, 1.3, -.15], tired: [.1, .1, .5], fall: [2.6, 2.6, -.3] }[s.anim] || [.25, .25, .1]; for (let i = 0; i < 2; i++) this.arms[i] = damp(this.arms[i], P[i], 6, dt); this.nod = damp(this.nod, P[2], 5, dt); this.lean = damp(this.lean, clamp((s.vx || 0) * -.05, -.4, .4), 5, dt); this.yaw += angDiff(this.yaw, s.yaw ?? (s.face > 0 ? .7 : -.7)) * (1 - Math.exp(-6 * dt)); }
  draw(r, o = {}) { const s = this.s, k = o.scale || 1, t = this.t, z = o.z ?? 0, ex = [o.dissolve || 0, -1, 0, o.flash || 0], D = (n, m, c) => r.draw(mesh(r, n), m, c || o.tint, ex); const R = M.mul(M.trs(s.x, s.y + Math.sin(t * 1.4) * .06, z, 0, 0, this.lean, k), M.trs(0, 0, 0, 0, this.yaw, 0)), at = (P, ...a) => M.mul(P, M.trs(...a)); D('robe', at(R, 0, -.85, 0, Math.sin(t) * .03, 0, 0)); const H = at(R, 0, .88, .02, this.nod, Math.sin(t * .6) * .08, 0); D('sordHair', H); D('mask', at(H, 0, 0, .06)); D('halo', at(H, 0, .05, -.22, 0, 0, Math.sin(t * .4) * .12), o.haloTint); this.arms.forEach((a, i) => { const sd = i ? 1 : -1; D('hand', at(R, sd * (.38 + Math.sin(a) * .22), .25 - Math.cos(a) * .42 + Math.sin(t * 1.6 + i) * .04, .22 + Math.sin(a) * .3, -a * .6, 0, sd * -.35, 1.25)); }); }
}
