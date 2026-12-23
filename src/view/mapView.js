// World map: five floating islands, one bell for each level. Rung bells give their island its colour back.
import { M, V, damp, clamp, lerp, smooth } from '../core/math.js';
import { Stage } from '../cine/stage.js';
import { ENV, mixEnv } from './env.js';
import { WORLDS, ORDER, getLevel } from '../levels/index.js';
import { save } from '../core/save.js';
import { mesh } from './models.js';
import { pulse } from '../core/pulse.js';
const at = M.trs, PROPS = { 1: [['tree', -6, -3, .5], ['tree', 6.5, -3.4, .62], ['bellflower', 0, -2.4, .5], ['fern', 4, -1.6, 1], ['tree', 1.5, -4.2, .42]], 2: [['gothic', 0, -3.4, .42], ['column', -6.6, -3, .4], ['column', 6.4, -3, .34], ['coral', -3.4, -1.8, .8], ['kelp', 4.4, -2.6, .7]], 3: [['stack', -5.6, -3.4, .42], ['stack', 5.8, -3.8, .52], ['gear', 1, -3.4, .6], ['pipe', 3.2, -3, .36]], 4: [['ringBig', 0, -5, .7], ['moon', 3, -4.4, 1.1], ['shard', -6, -2.6, 1], ['glowShard', 5.6, -2, 1.3]], 5: [['tower', 4.6, -3.6, .46], ['tower', -5.6, -3.6, .36], ['lamp', 0, -2.2, .9], ['deadTree', 7.4, -2.6, .42]] };
export class MapView {
  constructor(r) { this.r = r; this.st = new Stage(r, 4, l => { l.ground(12); for (let i = 0; i < 5; i++) { l.up([0, 1.5, -1, 2, 1.5][i]).ground(18).gap(12); } l.ground(6); }, { seed: 77, bare: true }); this.nodes = ORDER.map((id, k) => { const w = Math.floor(k / 4), j = k % 4; return { id, w, x: 12 + w * 30 + 2.6 + j * 4.3, y: 12 + [0, 1.5, .5, 2.5, 4][w] }; }); this.sel = Math.max(0, ORDER.indexOf(save.last)); const n = this.nodes[this.sel]; this.px = n.x; this.py = n.y; this.env = ENV[n.w + 1]; this.cx = n.x; this.cy = n.y; this.t = 0; }
  open(i) { return i === 0 || !!save.done[ORDER[i - 1]] || this.all; }
  move(d) { const k = clamp(this.sel + d, 0, 19); if (k === this.sel || !this.open(k)) return false; this.sel = k; return true; }
  info() { const n = this.nodes[this.sel], L = getLevel(n.id), W = WORLDS[n.w], d = save.done[n.id]; return { id: n.id, name: L.name, world: W.name, line: W.line, d, L }; }
  frame(dt) {
    const s = this.st, n = this.nodes[this.sel], W = n.w; this.t += dt; const dx = n.x - this.px, v = clamp(dx * 5, -13, 13); this.px += v * dt; const w = clamp((this.px - 12) / 30, 0, 4.99), i = Math.floor(w), local = this.px - 12 - i * 30, Y = [12, 13.5, 12.5, 14.5, 16]; let gy = Y[i], air = 0; if (local > 18 && i < 4) { const q = (local - 18) / 12; gy = lerp(Y[i], Y[i + 1], q) + Math.sin(q * Math.PI) * 3; air = 1; } this.py = gy; this.vy = (gy - (this.lpy ?? gy)) / Math.max(dt, .001); this.lpy = gy;
    const T = mixEnv(this.env, ENV[W + 1], 1 - Math.exp(-3 * dt)); T.id = W + 1; this.env = T; T.fogD = .008;
    s.pim.update(dt, { x: this.px, y: gy + .52, vx: Math.abs(v) > .5 ? v : 0, vy: air ? this.vy : 0, g: 1, face: Math.sign(v) || 1, yaw: Math.abs(v) > .5 ? undefined : .25, groove: save.done[n.id] ? pulse.k : 0, anim: air ? (this.vy > 0 ? 'rise' : 'fall') : Math.abs(v) > .6 ? 'run' : 'idle' }); s.pim.draw(this.r); s.ditto.update(dt, n.x + .8, n.y + 2.3); s.ditto.draw(this.r);
    s.cols = []; for (let k = 0; k < 5; k++) { const c = this.nodes.slice(k * 4, k * 4 + 4).filter(q => save.done[q.id]).length; if (c) s.cols.push({ x: 12 + k * 30 + 9, y: Y[k] + 1, r: 4 + c * 4.4, to: 4 + c * 4.4 }); for (const [m, x, z, sc] of PROPS[k + 1]) s.D(m, at(21 + k * 30 + x, Y[k] + (m === 'moon' ? 5.5 + Math.sin(this.t * .6) * .3 : m === 'ringBig' ? 4 : m === 'gear' ? 1 : -.1), z, 0, m === 'moon' ? this.t * .2 : .1, m === 'gear' ? this.t * .3 : 0, sc)); s.D('island', at(21 + k * 30, Y[k] - 13.5, -2, 0, 0, 0, 5, 4, 2)); }
    this.nodes.forEach((q, k) => { const done = !!save.done[q.id], op = this.open(k), on = k === this.sel, sw = on ? Math.sin(this.t * 3) * .22 : done ? lerp(Math.sin(this.t * 1.4 + k) * .05, pulse.lean(k * .09) * .16, pulse.k) : 0; if (Math.abs(q.x - this.cx) > 34) return; const pat = done ? 0 : op ? .5 : 1, tint = op ? (on ? [1.3, 1.2, 1] : null) : [.3, .3, .34]; if (q.id[2] === 'B') { s.D('arch', at(q.x, q.y, -1.8, 0, 0, 0, .56)); s.D('greatBell', at(q.x, q.y + 2.85, -1.85, 0, 0, sw, .5), tint, [0, done ? -2 : 2, pat, 0]); } else { s.D('post', at(q.x, q.y, -.9, 0, 0, 0, .8)); s.D('smallBell', at(q.x, q.y + 1.65, -.6, 0, 0, sw, .85), tint, [0, done ? -k - 1 : k, pat, 0]); } if (op) this.r.light(q.x, q.y + 1.5, .3, on ? 7 : 4, [1, .75, .38], on ? 2 : done ? .8 : .35, .2); if (on) this.r.part(q.x, q.y + 1.3, -.2, 1.5 + Math.sin(this.t * 4) * .1, .7, .48, .18, .5); });
    const wx = 21 + W * 30; this.cx = damp(this.cx, lerp(n.x, wx, .55), 3, dt); this.cy = damp(this.cy, n.y + 1.5, 3, dt); const nar = clamp(1.4 / (this.r.w / this.r.h || 1.78), 1, 2.1), cam = { pos: [this.cx + Math.sin(this.t * .2) * .8, this.cy + 3.6 * nar - (nar - 1) * 3, 19 * nar], look: [this.cx, this.cy + .1 - (nar - 1) * 3, 0], fov: .72, nar }; const out = s.frame(dt, cam, { hush: .92, env: T, dof: 1.6, dofR: 6 }); return out;
  }
  free() { this.st.free(); }
}
void V; void smooth; void mesh;
