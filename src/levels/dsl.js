// A small cursor language for building levels. The cursor sits on the ground surface; `ground`, `gap`, `up`, `slope`
// move it along, and `put` places things relative to it. Operations are recorded, then rasterised in `done`.
import { ROCK, BRITTLE, METAL, CRYSTAL, EMPTY } from '../sim/terrain.js';
import { rng } from '../core/math.js';
export const MAT = { rock: ROCK, brittle: BRITTLE, metal: METAL, crystal: CRYSTAL, air: EMPTY };

export class Level {
  constructor(o) {
    Object.assign(this, { h: 44, abilities: [], ...o }); this.x = 0; this.y = o.y0 ?? 12; this.ops = []; this.ents = []; this.zones = []; this.flows = []; this.roofH = 0; this.moteN = 0; this.path = [[0, this.y]]; this.caves = [];
    this.R = rng(o.seed || 1); this.mat = 'rock';
    this.ops.push([0, 0, 6, this.h, 'rock']); this.x = 6; // left edge cliff
  }
  // ---- terrain ----
  span(w, floor = true) {
    this.path.push([this.x, this.y], [this.x + w, this.y]); if (this.roofH) this.caves.push([this.x, this.x + w, this.y, this.y + this.roofH]);
    if (floor) this.ops.push([this.x, 0, this.x + w, this.y, this.mat]);
    if (this.roofH) for (let i = 0; i < w; i += 1) this.ops.push([this.x + i, this.y + this.roofH + Math.floor(this.R() * 3) / 2, this.x + Math.min(w, i + 1), this.h, 'rock']);
    this.x += w; return this;
  }
  ground(w) { return this.span(w); }
  gap(w, o = {}) {
    const x = this.x;
    if (o.floor !== undefined) this.ops.push([x, 0, x + w, this.y - o.floor, this.mat]);
    if (o.spikes) this.ents.push({ type: 'spike', x, y: this.y - o.floor, w, h: .6 });
    if (o.water !== undefined) this.ents.push({ type: 'pool', kind: 'water', x, y: this.y - (o.floor ?? 12), w, top: this.y - o.water, ...(o.pool || {}) });
    if (o.lava !== undefined) this.ents.push({ type: 'pool', kind: 'lava', x, y: this.y - (o.floor ?? 12), w, top: this.y - o.lava, ...(o.pool || {}) });
    return this.span(w, false);
  }
  up(d) { this.y += d; return this; }
  down(d) { this.y -= d; return this; }
  slope(w, dy) { const n = Math.abs(dy) * 2, s = Math.sign(dy) / 2; for (let i = 0; i < n; i++) { this.y += s; this.span(w / n); } return this; }
  roof(h) { this.roofH = h; return this; }
  rect(dx, dy, w, h, m = 'rock') { this.ops.push([this.x + dx, this.y + dy, this.x + dx + w, this.y + dy + h, m]); return this; }
  // ---- things ----
  put(type, dx = 0, dy = 0, o = {}) { this.ents.push({ type, x: this.x + dx, y: this.y + dy, ...o }); return this; }
  foe(type, dx, dy = .5, o) { return this.put(type, dx, dy, o); }
  plank(dx, dy, w = 3) { return this.put('plank', dx, dy, { w }); }
  mover(dx, dy, px, py, per = 4, w = 3, o) { return this.put('mover', dx, dy, { px, py, per, w, ...o }); }
  crumble(dx, dy, w = 2) { return this.put('crumble', dx, dy, { w }); }
  echo(dx, dy, w = 2.5, hold = 4) { return this.put('echo', dx, dy, { w, hold }); }
  cap(dx, dy = 0, v = 21, w = 2) { return this.put('bounce', dx, dy + .5, { v, w }); }
  spikes(dx, w, dy = 0, h = .6) { return this.put('spike', dx, dy, { w, h }); }
  hook(dx, dy) { return this.put('hook', dx, dy); }
  notes(n, dx, dy, w = 4, arc = 0) { for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : .5; this.put('note', dx + w * t, dy + arc * 4 * t * (1 - t)); } return this; }
  column(n, dx, dy, h) { for (let i = 0; i < n; i++) this.put('note', dx, dy + h * i / Math.max(1, n - 1)); return this; }
  mote(dx, dy) { return this.put('mote', dx, dy, { i: this.moteN++ }); }
  check(dx = 0) { return this.put('check', dx, .55); }
  shrine(dx, gives) { return this.put('shrine', dx, 1, { gives }); }
  hint(dx, keys, text) { return this.put('hint', dx, 2, { keys, text }); }
  talk(dx, ...lines) { return this.put('talk', dx, 1, { lines }); }
  door(dx, dy, h, ch, o) { return this.put('door', dx, dy, { w: 1, h, ch, ...o }); }
  bell(dx, dy, ch, o) { return this.put('bell', dx, dy, { ch, ...o }); }
  plate(dx, ch, dy = 0) { return this.put('plate', dx, dy, { ch, w: 1.6 }); }
  belt(dx, w, v, dy = 0) { return this.put('belt', dx, dy, { w, v }); }
  zone(dx, dy, w, h, o) { this.zones.push({ x0: this.x + dx, y0: this.y + dy, x1: this.x + dx + w, y1: this.y + dy + h, ...o }); return this; }
  well(dx, dy, r, f, o) { return this.put('well', dx, dy, { r, f, ...o }); }
  flow(dx, dy, w, h, kind, ...fills) { this.flows.push({ x0: this.x + dx, y0: this.y + dy, x1: this.x + dx + w, y1: this.y + dy + h, kind, fills: fills.map(f => [this.x + f[0], this.y + f[1], this.x + f[0] + f[2], this.y + f[1] + f[3]]) }); return this; }
  start(w = 6) { this.spawn = { x: this.x + 2, y: this.y + .6 }; return this.ground(w); }
  goal(w = 9) { this.put('goal', w / 2, 1.6); this.ground(w); return this; }
  boss(kind, w, top, floorMat) {
    const m = this.mat; if (floorMat) this.mat = floorMat;
    this.arena = { x0: this.x, x1: this.x + w, y: this.y, top: this.y + top };
    this.put('door', -1, 0, { w: 1, h: 7, ch: 'arena', open: 1 }); this.rect(-1, 7, 1, this.h, 'rock');
    this.ground(w); this.mat = m; this.ops.push([this.x, this.y, this.x + 1, this.h, 'rock']); this.put('door', 0, 0, { w: 1, h: 3, ch: 'boss' }); this.ops.push([this.x, this.y, this.x + 1, this.y + 3, 'air']); this.ground(1);
    this.bossKind = kind; return this;
  }
  done() {
    this.ops.push([this.x, 0, this.x + 6, this.h, 'rock']); this.w = Math.ceil(this.x + 6);
    const W = this.w * 2, H = this.h * 2, g = new Uint8Array(W * H);
    for (const [a, b, c, d, m] of this.ops) { const v = MAT[m]; for (let y = Math.max(0, Math.round(b * 2)); y < Math.min(H, Math.round(d * 2)); y++) for (let x = Math.max(0, Math.round(a * 2)); x < Math.min(W, Math.round(c * 2)); x++) g[y * W + x] = v; }
    this.grid = g; const gl = this.ents.find(e => e.type === 'goal'); this.goalAt = gl && { x: gl.x, y: gl.y };
    this.noteTotal = this.ents.filter(e => e.type === 'note').length; delete this.ops; delete this.R; return this;
  }
}
