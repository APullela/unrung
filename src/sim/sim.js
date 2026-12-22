// The whole game world as plain data, advanced in fixed steps. No DOM, no GPU: the solver bot runs this in Node.
import { clamp } from '../core/math.js';
import { Terrain, Flow, CRYSTAL, BRITTLE } from './terrain.js';
import { newPlayer, stepPlayer, hurt } from './player.js';
import { stepEnt, initEnt, onHum } from './entities.js';
import { stepBoss, initBoss, humBoss } from './bosses.js';

export const DT = 1 / 60;
export const ABILITIES = ['hum', 'climb', 'double', 'dash', 'grapple', 'pound', 'flip', 'slow', 'rewind'];
const NOIN = { x: 0, y: 0 };

export class Sim {
  constructor(level, opts = {}) {
    this.level = level; this.opts = opts; this.quiet = !!opts.quiet;
    this.terrain = new Terrain(level.w, level.h); this.terrain.g.set(level.grid); this.terrain.track = !this.quiet;
    this.t = 0; this.wt = 0; this.ts = 1; this.seed = 7; this.ch = {}; this.events = []; this.hums = [];
    this.has = new Set(opts.abilities || level.abilities);
    this.ents = level.ents.map((e, i) => initEnt({ id: i, ...e }));
    this.nextId = this.ents.length;
    this.boss = null;
    for (const e of this.ents) if (e.type === 'boss') { initBoss(e, this); this.boss = e; }
    this.zones = level.zones || [];
    this.flows = (level.flows || []).map(f => { const F = new Flow(this.terrain, f.x0, f.y0, f.x1, f.y1, f.kind); for (const r of f.fills) F.fill(...r); F.gate = (x, y) => this.doorAt(x, y); return F; });
    this.spawn = { x: level.spawn.x, y: level.spawn.y, g: 1 };
    this.p = newPlayer(this.spawn.x, this.spawn.y);
    this.p.max = this.p.hp = opts.hp || 4;
    this.deaths = 0; this.notes = 0; this.motes = 0; this.done = false; this.dead = 0;
    this.hist = []; this.histT = 0; this.rewinding = false; this.cut = null;
    this.byType = {}; this.index();
  }
  index() { const b = this.byType = {}; for (const e of this.ents) (b[e.type] ||= []).push(e); }
  of(t) { return this.byType[t] || []; }
  rand() { this.seed = Math.imul(this.seed ^ this.seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((this.seed ^ this.seed >>> 14) >>> 0) / 4294967296; }
  emit(t, o) { if (!this.quiet) this.events.push({ t, ...o }); }
  spawnEnt(e) { e = initEnt({ id: this.nextId++, ...e }); this.ents.push(e); (this.byType[e.type] ||= []).push(e); return e; }

  // ---- queries -------------------------------------------------------
  doorAt(x, y) { for (const d of this.of('door')) if (d.k > .15 && x > d.x && x < d.x + d.w && y > d.y && y < d.y + d.h) return true; return false; }
  solidBox(x0, y0, x1, y1) {
    if (this.terrain.hits(x0, y0, x1, y1)) return true;
    for (const d of this.of('door')) if (d.k > .15 && x1 > d.x && x0 < d.x + d.w && y1 > d.y && y0 < d.y + d.h) return true;
    for (const d of this.of('block')) if (x1 > d.x - d.r && x0 < d.x + d.r && y1 > d.y - d.r && y0 < d.y + d.r) return true;
    return false;
  }
  los(x0, y0, x1, y1) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 3); for (let i = 1; i < n; i++) if (this.terrain.solidAt(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n)) return false; return true; }
  // Fluid at a point: {kind, depth} or null. Depth is measured up to the surface.
  fluid(x, y) {
    for (const q of this.of('pool')) if (x > q.x && x < q.x + q.w && y > q.y && y < q.top) return { kind: q.kind, depth: q.top - y, cx: q.cx || 0, cy: q.cy || 0 };
    for (const f of this.flows) if (f.massAt(x, y) > .45) { let d = .25; while (d < 3 && f.massAt(x, y + d) > .45) d += .5; return { kind: f.kind, depth: d, cx: 0, cy: 0 }; }
    return null;
  }
  gravityAt(x, y, base = 1) { for (const z of this.zones) if (z.g !== undefined && x > z.x0 && x < z.x1 && y > z.y0 && y < z.y1 && (!z.ch || !!this.ch[z.ch] !== !!z.inv)) return z.g; return base; }
  force(x, y) {
    let ax = 0, ay = 0, lift = 0;
    for (const z of this.zones) if ((z.ax || z.ay) && x > z.x0 && x < z.x1 && y > z.y0 && y < z.y1 && (!z.ch || this.ch[z.ch])) { ax += z.ax || 0; ay += z.ay || 0; lift = 1; }
    for (const w of this.of('well')) { const dx = w.x - x, dy = w.y - y, d = Math.hypot(dx, dy); if (d < w.r && d > .05) { const f = w.f * (1 - d / w.r) ** .6; ax += dx / d * f; ay += dy / d * f; lift = 1; } }
    return { ax, ay, lift };
  }

  // Move a box centred on (x,y). Returns contact flags. One-way platforms hold only bodies falling onto them.
  move(b, dx, dy, hw, hh, g = 1, step = 0, drop = false) {
    const hit = { l: 0, r: 0, u: 0, d: 0, ride: null };
    const S = (x, y) => this.solidBox(x - hw, y - hh, x + hw, y + hh);
    let n = Math.max(1, Math.ceil(Math.abs(dx) / .24)), s = dx / n;
    for (let i = 0; i < n && s; i++) {
      if (!S(b.x + s, b.y)) { b.x += s; continue; }
      if (step && !S(b.x + s, b.y + step * g) && !S(b.x, b.y + step * g)) { b.x += s; b.y += step * g; b.stepped = (b.stepped || 0) + step * g; continue; }
      const dir = Math.sign(s); let k = Math.abs(s); while (k > .004) { k /= 2; if (!S(b.x + dir * k, b.y)) b.x += dir * k; }
      if (dir > 0) hit.r = 1; else hit.l = 1; break;
    }
    n = Math.max(1, Math.ceil(Math.abs(dy) / .24)); s = dy / n;
    for (let i = 0; i < n && s; i++) {
      const falling = s * g < 0;
      if (falling && !drop) {
        const foot = b.y - hh * g, pl = this.platUnder(b.x, hw, foot, foot + s, g);
        if (pl) { b.y = pl.sy + hh * g; hit.ride = pl; if (g > 0) hit.d = 1; else hit.u = 1; break; }
      }
      if (!S(b.x, b.y + s)) { b.y += s; continue; }
      const dir = Math.sign(s); let k = Math.abs(s); while (k > .002) { k /= 2; if (!S(b.x, b.y + dir * k)) b.y += dir * k; }
      if (dir > 0) hit.u = 1; else hit.d = 1; break;
    }
    return hit;
  }
  platUnder(x, hw, y0, y1, g) {
    for (const t of ['plank', 'mover', 'crumble', 'echo']) for (const e of this.of(t)) {
      if (e.off || x + hw < e.x - e.w / 2 || x - hw > e.x + e.w / 2) continue;
      const s = g > 0 ? e.y : e.y - .3; // top face, or underside when gravity is flipped
      if (g > 0 ? y0 >= s - .06 - Math.max(0, e.dy || 0) && y1 <= s + .001 : y0 <= s + .06 - Math.min(0, e.dy || 0) && y1 >= s - .001) { e.sy = s; return e; }
    }
    return null;
  }

  // ---- actions -------------------------------------------------------
  hum(x, y, r, src) {
    this.hums.push({ x, y, r: 0, max: r, src, id: ++this.nextId }); this.emit('hum', { x, y, r, src });
  }
  blast(x, y, r, kinds = [BRITTLE], src) {
    const cells = this.terrain.carve(x, y, r, kinds); this.emit('blast', { x, y, r, cells, src }); return cells;
  }
  setCh(name, v, at) { if (!!this.ch[name] === !!v) return; this.ch[name] = !!v; this.emit('ch', { name, v, ...at }); }
  checkpoint(e) { this.spawn = { x: e.x, y: e.y + .6, g: e.g || 1 }; }

  // ---- snapshots -----------------------------------------------------
  save() {
    return { t: this.t, wt: this.wt, seed: this.seed, p: { ...this.p }, ents: this.ents.map(e => ({ ...e })), g: this.terrain.g, ch: { ...this.ch }, hums: this.hums.map(h => ({ ...h })),
      flows: this.flows.map(f => f.save()), nextId: this.nextId, spawn: this.spawn, deaths: this.deaths, dead: this.dead, done: this.done, notes: this.notes, motes: this.motes };
  }
  load(s, keep = false) {
    const got = keep ? new Set(this.ents.filter(e => e.got).map(e => e.id)) : null;
    const rung = keep ? new Set(this.ents.filter(e => e.rung).map(e => e.id)) : null;
    if (!keep) { this.t = s.t; this.spawn = s.spawn; this.deaths = s.deaths; this.dead = s.dead; this.done = s.done; this.notes = s.notes; this.motes = s.motes; }
    this.wt = s.wt; this.seed = s.seed; this.p = { ...s.p }; this.ents = s.ents.map(e => ({ ...e })); this.ch = { ...s.ch }; this.hums = s.hums.map(h => ({ ...h }));
    this.terrain.setGrid(s.g); this.flows.forEach((f, i) => f.load(s.flows[i])); this.nextId = Math.max(this.nextId, s.nextId);
    if (keep) for (const e of this.ents) { if (got.has(e.id)) e.got = 1; if (rung.has(e.id)) e.rung = 1; }
    this.index(); this.boss = this.of('boss')[0] || null;
  }

  // ---- main step -----------------------------------------------------
  step(inp = NOIN) {
    if (this.done) { this.t += DT; return; }
    this.t += DT;
    const p = this.p;
    if (this.dead > 0) { this.dead -= DT; if (this.dead <= 0) this.respawn(); return; }
    if (this.has.has('rewind') && this.doRewind(inp)) return;
    // time slow: the world drags, Pim does not
    const wantSlow = inp.slow && this.has.has('slow') && p.slowE > (p.slowing ? 0 : .4);
    if (wantSlow !== !!p.slowing) { p.slowing = wantSlow ? 1 : 0; this.emit(wantSlow ? 'slowOn' : 'slowOff', p); }
    p.slowE = clamp(p.slowE + (p.slowing ? -DT : DT * .8), 0, 3);
    this.ts += ((p.slowing ? .28 : 1) - this.ts) * .2;
    const wdt = DT * this.ts; this.wt += wdt;

    const px = p.x;
    for (const e of this.ents) if (!e.dead && (e.always || Math.abs((e.cx0 ?? e.x) - px) < 30 + (e.w || 0))) stepEnt(e, this, wdt);
    if (this.boss && !this.boss.dead) stepBoss(this.boss, this, wdt);
    for (const f of this.flows) f.step();
    this.quench();
    stepPlayer(p, inp, this, DT);

    for (const h of this.hums) {
      const r0 = h.r; h.r = Math.min(h.max, h.r + 22 * DT);
      for (const c of this.terrain.shatter(h.x, h.y, h.r).slice(0, 1)) this.emit('shatter', { x: c.x, y: c.y, r: h.r });
      for (const e of this.ents) if (!e.dead) { const d = Math.hypot(e.x - h.x, e.y - h.y) - (e.hr || .4); if (d <= h.r && d > r0 - .4 && e.lastHum !== h.id) { e.lastHum = h.id; if (e.type === 'boss') humBoss(e, this, h); else onHum(e, this, h); } }
      if (h.r >= h.max) h.end = 1;
    }
    if (this.hums.length) this.hums = this.hums.filter(h => !h.end);
    if (this.ents.some(e => e.dead && e.temp)) { this.ents = this.ents.filter(e => !(e.dead && e.temp)); this.index(); }
    // fell out of the world
    if (p.y < -2 || p.y > this.level.h + 8) this.hazard();
    if (this.has.has('rewind')) { this.histT ^= 1; if (this.histT) { this.hist.push(this.save()); if (this.hist.length > 150) this.hist.shift(); } }
  }
  // Running water over lava turns the lava to stone.
  quench() {
    for (const q of this.of('pool')) if (q.kind === 'lava' && !q.stone) for (const f of this.flows) if (f.kind === 'water' && f.awake) {
      let n = 0; for (let x = q.x + .25; x < q.x + q.w; x += .5) if (f.massAt(x, q.top + .2) > .3) n++;
      if (n > 2) { q.stone = 1; const g = this.terrain.g.slice(), W = this.terrain.w; for (let cy = Math.round(q.y * 2); cy < Math.round(q.top * 2); cy++) for (let cx = Math.round(q.x * 2); cx < Math.round((q.x + q.w) * 2); cx++) if (!g[cy * W + cx]) g[cy * W + cx] = 1; this.terrain.setGrid(g); this.emit('quench', { x: q.x + q.w / 2, y: q.top, w: q.w }); q.top = q.y - 1; }
    }
  }
  doRewind(inp) {
    const p = this.p;
    if (!inp.rew || !this.hist.length || (!this.rewinding && this.hist.length < 20)) {
      if (this.rewinding) { // let go: the erased future plays on as an Echo
        this.rewinding = false; for (const e of this.of('ghost')) e.dead = 1;
        this.spawnEnt({ type: 'ghost', x: p.x, y: p.y, path: this.tape.reverse(), i: 0, temp: 1, always: 1 }); this.emit('rewindOff', p); this.tape = null; this.hist.length = 0;
        return false;
      }
      return false;
    }
    if (!this.rewinding) { this.rewinding = true; this.tape = []; this.emit('rewindOn', p); }
    for (let i = 0; i < 1 && this.hist.length; i++) { const hp = this.p.hp; this.tape.push({ x: this.p.x, y: this.p.y, f: this.p.face, a: this.p.anim, g: this.p.g, h: this.p.humT > .5 ? 1 : 0 }); this.load(this.hist.pop(), true); this.p.hp = Math.max(1, Math.min(hp, this.p.hp)); }
    return true;
  }
  hazard() { // spikes, lava, pits: lose one heart and return to safe ground
    const p = this.p; if (this.dead > 0) return; if (p.inv > 0 && p.y > -2 && p.y < this.level.h + 8) return;
    if (!this.opts.assist) p.hp--; this.emit('hurt', { x: p.x, y: p.y, hazard: 1 });
    this.dead = .55; this.full = p.hp <= 0; if (this.full) { this.emit('die', p); this.dead = 1.1; }
  }
  respawn() {
    const p = this.p, s = this.full ? this.spawn : p.sx !== undefined && !this.boss ? { x: p.sx, y: p.sy, g: p.sg } : this.spawn, n = newPlayer(s.x, s.y);
    n.hp = this.full ? p.max : p.hp; n.max = p.max; n.face = p.face; n.inv = 1.2; n.flipped = s.g < 0 ? 1 : 0; n.g = s.g; this.p = n; this.dead = 0; this.hist.length = 0;
    if (this.full) { this.deaths++; if (this.boss && !this.boss.dead) { this.ents = this.ents.filter(e => !e.temp && e.type !== 'boss'); this.index(); const b = { id: this.nextId++, ...this.level.ents.find(e => e.type === 'boss') }; initBoss(b, this); this.ents.push(b); this.index(); this.boss = b; this.terrain.setGrid(this.terrain.g.map((v, i) => v || this.level.grid[i])); } }
    this.full = false; this.emit('respawn', n);
  }
}
export { hurt, CRYSTAL };
