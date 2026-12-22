// Destructible terrain on a half-unit grid, plus a cellular fluid that flows through it.
// Grids are copy-on-write, so a snapshot only needs to keep a reference.
export const CELL = 0.5;
export const EMPTY = 0, ROCK = 1, BRITTLE = 2, METAL = 3, CRYSTAL = 4;

export class Terrain {
  constructor(w, h) { this.w = w * 2; this.h = h * 2; this.g = new Uint8Array(this.w * this.h); this.version = 0; this.dirty = []; }
  at(cx, cy) {
    if (cx < 0 || cx >= this.w) return ROCK;     // side walls are solid
    if (cy < 0) return EMPTY;                    // open pits
    if (cy >= this.h) cy = this.h - 1;           // roofs go on for ever, and so does open sky
    return this.g[cy * this.w + cx];
  }
  solidAt(x, y) { return this.at(Math.floor(x / CELL), Math.floor(y / CELL)) !== EMPTY; }
  fill(x0, y0, x1, y1, v) {
    const a = Math.max(0, Math.round(x0 * 2)), b = Math.min(this.w, Math.round(x1 * 2));
    for (let y = Math.max(0, Math.round(y0 * 2)); y < Math.min(this.h, Math.round(y1 * 2)); y++) this.g.fill(v, y * this.w + a, Math.max(y * this.w + a, y * this.w + b));
  }
  // Does a box overlap any solid cell?
  hits(x0, y0, x1, y1) {
    const e = 1e-6, a = Math.floor((x0 + e) / CELL), b = Math.floor((x1 - e) / CELL), c = Math.floor((y0 + e) / CELL), d = Math.floor((y1 - e) / CELL);
    for (let y = c; y <= d; y++) for (let x = a; x <= b; x++) if (this.at(x, y)) return true;
    return false;
  }
  // Remove cells of the given kinds inside a circle. Returns the cells removed.
  carve(x, y, r, kinds) {
    const out = []; let g = null;
    for (let cy = Math.max(0, Math.floor((y - r) * 2)); cy <= Math.min(this.h - 1, Math.floor((y + r) * 2)); cy++)
      for (let cx = Math.max(0, Math.floor((x - r) * 2)); cx <= Math.min(this.w - 1, Math.floor((x + r) * 2)); cx++) {
        const i = cy * this.w + cx, k = this.g[i];
        if (!k || !kinds.includes(k)) continue;
        const dx = cx * .5 + .25 - x, dy = cy * .5 + .25 - y;
        if (dx * dx + dy * dy > r * r) continue;
        g ||= this.g.slice(); g[i] = EMPTY; out.push({ x: cx * .5 + .25, y: cy * .5 + .25, k });
      }
    if (g) { this.g = g; this.version++; this.mark(x - r, y - r, x + r, y + r); }
    return out;
  }
  // Remove a whole connected body of crystal, starting near a point.
  shatter(x, y, r) {
    const first = this.carve(x, y, r, [CRYSTAL]); if (!first.length) return first;
    const out = [...first], q = first.map(c => [Math.floor(c.x * 2), Math.floor(c.y * 2)]);
    while (q.length) {
      const [cx, cy] = q.pop();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = cx + dx, Y = cy + dy; if (X < 0 || Y < 0 || X >= this.w || Y >= this.h) continue;
        const i = Y * this.w + X; if (this.g[i] !== CRYSTAL) continue;
        this.g[i] = EMPTY; q.push([X, Y]); out.push({ x: X * .5 + .25, y: Y * .5 + .25, k: CRYSTAL });
      }
    }
    for (const c of out) this.mark(c.x, c.y, c.x, c.y);
    return out;
  }
  mark(x0, y0, x1, y1) { if (this.track) this.dirty.push([x0, y0, x1, y1]); }
  setGrid(g) { if (g !== this.g) { this.g = g; this.version++; if (this.track) this.dirty.push(null); } }
}

// Mass-based cellular fluid in a rectangle of the terrain. Mass is conserved except for tiny evaporation.
export class Flow {
  constructor(terrain, x0, y0, x1, y1, kind = 'water') {
    this.t = terrain; this.kind = kind;
    this.cx = Math.round(x0 * 2); this.cy = Math.round(y0 * 2); this.w = Math.round((x1 - x0) * 2); this.h = Math.round((y1 - y0) * 2);
    this.m = new Float32Array(this.w * this.h); this.n = new Float32Array(this.w * this.h); this.awake = false; this.still = 0; this.ver = -1;
  }
  fill(x0, y0, x1, y1) {
    for (let y = Math.round(y0 * 2) - this.cy; y < Math.round(y1 * 2) - this.cy; y++) for (let x = Math.round(x0 * 2) - this.cx; x < Math.round(x1 * 2) - this.cx; x++)
      if (x >= 0 && y >= 0 && x < this.w && y < this.h && !this.solid(x, y)) this.m[y * this.w + x] = 1;
  }
  solid(x, y) { return this.t.at(x + this.cx, y + this.cy) !== EMPTY || this.gate && this.gate((x + this.cx) * .5 + .25, (y + this.cy) * .5 + .25); }
  massAt(x, y) { const cx = Math.floor(x * 2) - this.cx, cy = Math.floor(y * 2) - this.cy; return cx < 0 || cy < 0 || cx >= this.w || cy >= this.h ? 0 : this.m[cy * this.w + cx]; }
  step() {
    if (this.ver !== this.t.version) { this.ver = this.t.version; this.awake = true; this.still = 0; }
    if (!this.awake) return;
    this.kept = null;
    const { w, h, m, n } = this, MAX = 1, COMP = .04; let moved = 0; n.set(m);
    const stable = total => total <= MAX ? MAX : total < 2 * MAX + COMP ? (MAX * MAX + total * COMP) / (MAX + COMP) : (total + COMP) / 2;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; let r = m[i]; if (r < .0005 || this.solid(x, y)) continue;
      const push = (j, f) => { f = Math.max(0, Math.min(f, r)); if (f < .0002) return; n[i] -= f; n[j] += f; r -= f; moved += f; };
      if (y > 0) { if (!this.solid(x, y - 1)) push(i - w, stable(r + m[i - w]) - m[i - w]); } else { n[i] -= r; continue; }
      if (r <= 0) continue;
      if (x > 0 && !this.solid(x - 1, y)) push(i - 1, (m[i] - m[i - 1]) / 4);
      if (x < w - 1 && !this.solid(x + 1, y)) push(i + 1, (m[i] - m[i + 1]) / 4);
      if (y < h - 1 && !this.solid(x, y + 1)) push(i + w, r - stable(r + m[i + w]));
    }
    this.m = n; this.n = m;
    if (moved < .02) { if (++this.still > 60) this.awake = false; } else this.still = 0;
  }
  save() { return { m: this.awake ? this.m.slice() : (this.kept ||= this.m.slice()), awake: this.awake, ver: this.ver }; }
  load(s) { this.m.set(s.m); this.awake = true; this.still = 0; this.ver = -1; this.kept = null; }
}
