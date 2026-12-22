// Five bosses. Each is a small state machine over plain fields so rewind and the solver can snapshot it.
import { approach, clamp, TAU } from '../core/math.js';
import { hurt } from './player.js';
import { shoot } from './entities.js';

const SPEC = {
  thrum: { hp: 6, hw: 1.9, hh: 1.5, name: 'Old Thrum', sub: 'the drum that forgot its beat' },
  undertow: { hp: 6, hw: 1.7, hh: .9, name: 'The Undertow', sub: 'cantor of the drowned' },
  slagjaw: { hp: 7, hw: 2, hh: 2.3, name: 'Slagjaw', sub: 'furnace without a master' },
  astrolabe: { hp: 8, hw: 1.6, hh: 1.6, name: 'The Astrolabe', sub: 'measurer of falling things' },
  sordine: { hp: 9, hw: .6, hh: 1.1, name: 'Sordine', sub: 'keeper of the last note' },
};
export const bossSpec = k => SPEC[k];
export function initBoss(e, s) {
  const S = SPEC[e.kind]; Object.assign(e, { hp: S.hp, max: S.hp, hw: S.hw, hh: S.hh, hr: Math.max(S.hw, S.hh), st: 'sleep', stT: 0, n: 0, vx: 0, vy: 0, dir: -1, open: 0, inv: 0, x0: e.x, y0: e.y, cx0: e.x, a: 0, ph: 0, always: 1 });
}
const go = (b, st) => { b.st = st; b.stT = 0; b.n++; b.fx = 0; };
const phase = b => b.hp > b.max * .66 ? 0 : b.hp > b.max * .33 ? 1 : 2;

export function damage(b, s, n = 1) {
  if (b.inv > 0 || b.dead || !b.open) return false;
  b.hp -= n; b.inv = .5; b.sq = 1; s.emit('bossHit', { x: b.x, y: b.y, hp: b.hp });
  const p2 = phase(b); if (p2 !== b.ph) { b.ph = p2; s.emit('bossPhase', { x: b.x, y: b.y, ph: p2 }); }
  if (b.hp <= 0) { b.dead = 1; b.open = 0; for (const e of s.ents) if (e.temp) e.dead = 1; s.emit('bossDie', { x: b.x, y: b.y, kind: b.kind }); s.setCh('boss', 1, b); }
  return true;
}
// Hum from Pim (or from Pim's Echo) reaching the boss.
export function humBoss(b, s, h) {
  if (h.src === 'foe' || b.st === 'sleep') return;
  if (b.open) { if (damage(b, s)) { b.opens = (b.opens || 0) + 1; if (b.opens >= 2) { b.opens = 0; b.stT = 99; } } }
  else s.emit('clang', { x: b.x, y: b.y });
}
export function hitBoss(b, s, p, vyIn) {
  if (b.st === 'sleep' || b.dead) return;
  const g = p.g, ox = Math.abs(b.x - p.x), oy = Math.abs(b.y - p.y); if (ox > b.hw * .88 + .3 || oy > b.hh * .88 + .52) return;
  if (b.open && (p.dashT > 0 || p.pound || (p.y - b.y) * g > b.hh * .3 && vyIn * g < -.5)) {
    if (damage(b, s, p.pound ? 2 : 1)) { p.pound = 0; p.vy = 13 * g; p.vx = Math.sign(p.x - b.x) * 7; p.dashT = 0; p.dashes = 1; p.dj = 1; p.inv = Math.max(p.inv, .6); b.opens = (b.opens || 0) + 1; if (b.opens >= 2) { b.opens = 0; b.stT = 99; } }
  } else if (!b.open && b.inv <= 0) hurt(s, Math.sign(p.x - b.x) || 1);
}
const wave = (s, x, y, v, g = 1) => s.spawnEnt({ type: 'wave', x, y, vx: v, temp: 1, life: 2.4, g });

export function stepBoss(b, s, dt) {
  const p = s.p, A = s.level.arena; b.stT += dt; if (b.inv > 0) b.inv -= dt; if (b.sq > 0) b.sq = Math.max(0, b.sq - dt * 3);
  if (b.st === 'sleep') { if (p.x > A.x0 + 3) { s.checkpoint({ x: A.x0 + 3.5, y: A.y + .1 }); s.setCh('arena', 1, b); go(b, 'intro'); s.emit('bossIntro', { ...SPEC[b.kind], x: b.x, y: b.y }); } return; }
  if (b.st === 'intro') { if (b.stT > 2.2) go(b, 'think'); return; }
  const t = b.stT, sp = 1 + b.ph * .22, dx = p.x - b.x, mid = (A.x0 + A.x1) / 2;
  ({ thrum, undertow, slagjaw, astrolabe, sordine })[b.kind](b, s, dt, { p, A, t, sp, dx, mid });
}

function ground(b, s, dt, vx) { b.vy -= 40 * dt; const r = s.move(b, vx * dt, b.vy * dt, b.hw, b.hh, 1, .5); if (r.d) b.vy = 0; return r; }

function thrum(b, s, dt, { p, A, t, sp, dx }) {
  switch (b.st) {
    case 'think': b.open = 0; ground(b, s, dt, 0); b.dir = Math.sign(dx) || 1; if (t > .8 / sp) go(b, b.n % 3 === 1 ? 'crouch' : 'paw'); break;
    case 'paw': ground(b, s, dt, 0); if (t > .7 / sp) { go(b, 'charge'); s.emit('roar', b); } break;
    case 'charge': { const r = ground(b, s, dt, b.dir * 10 * sp); if (r.l || r.r || b.dir > 0 && b.x > A.x1 - b.hw - .1 || b.dir < 0 && b.x < A.x0 + b.hw + .1) { go(b, 'dizzy'); b.open = 1; s.emit('slam', { x: b.x + b.dir * 2, y: b.y, r: 3 }); } break; }
    case 'dizzy': ground(b, s, dt, 0); if (t > 3.4) { b.open = 0; b.opens = 0; go(b, 'think'); } break;
    case 'crouch': ground(b, s, dt, 0); if (t > .5) { go(b, 'leap'); b.vy = 19; b.vx = clamp(dx / .95, -9, 9); s.emit('roar', b); } break;
    case 'leap': { const r = ground(b, s, dt, b.vx); if (r.d && t > .2) { s.emit('slam', { x: b.x, y: b.y - 1.4, r: 4 }); wave(s, b.x + 1, b.y - 1, 9 * sp); wave(s, b.x - 1, b.y - 1, -9 * sp); go(b, b.ph > 0 && b.hop !== 1 ? 'crouch' : 'think'); b.hop = b.hop === 1 ? 0 : 1; } break; }
  }
}

function undertow(b, s, dt, { p, A, t, sp, dx, mid }) {
  const lanes = [A.y + 1.4, A.y + 4.2, A.y + 7];
  switch (b.st) {
    case 'think': b.open = 0; b.dir = b.x < mid ? 1 : -1; { const ly = lanes.reduce((q, y) => Math.abs(y - p.y) < Math.abs(q - p.y) ? y : q); b.y = approach(b.y, ly, 8 * sp * dt); b.x = approach(b.x, b.dir > 0 ? A.x0 + 2 : A.x1 - 2, 9 * dt); } if (t > 1.5 / sp) { go(b, 'tell'); s.emit('roar', b); } break;
    case 'tell': b.x -= b.dir * dt * .8; if (t > .55) go(b, 'lunge'); break;
    case 'lunge': b.x += b.dir * 17 * sp * dt; b.y += Math.sin(t * 9) * dt * 1.5; if (b.dir > 0 ? b.x > A.x1 - 2 : b.x < A.x0 + 2) { b.x = clamp(b.x, A.x0 + 2, A.x1 - 2); b.runs = (b.runs || 0) + 1; s.emit('slam', { x: b.x, y: b.y, r: 2 }); if (b.runs >= 2) { b.runs = 0; go(b, 'gasp'); b.open = 1; } else go(b, 'think'); } break;
    case 'gasp': b.y = approach(b.y, A.y + 3, 4 * dt); b.x = approach(b.x, mid, 3 * dt); if (t > 4.2) { b.open = 0; b.opens = 0; go(b, b.ph ? 'spiral' : 'think'); } break;
    case 'spiral': b.open = 0; b.x = approach(b.x, mid, 10 * dt); b.y = approach(b.y, A.y + 4.5, 8 * dt); if (t > .7 && Math.floor(t * 5) !== b.fx) { b.fx = Math.floor(t * 5); for (let i = 0; i < 2 + b.ph; i++) { const a = t * 1.6 + i * TAU / (2 + b.ph); shoot(s, b.x + Math.cos(a), b.y + Math.sin(a), Math.cos(a) * 5, Math.sin(a) * 5, { k: 'bubble' }); } } if (t > 3.2) go(b, 'think'); break;
  }
}

function slagjaw(b, s, dt, { p, A, t, sp, dx, mid }) {
  switch (b.st) {
    case 'think': b.open = 0; b.dir = Math.sign(dx) || 1; ground(b, s, dt, clamp(dx, -1, 1) * 1.6); if (t > 1 / sp) go(b, ['spit', 'slamup', 'inhale'][(b.cyc = (b.cyc || 0) + 1) % 3]); break;
    case 'spit': ground(b, s, dt, 0); { const every = .42 / sp, k = Math.floor((t - .5) / every); if (t > .5 && k !== b.fx && k < 3 + b.ph) { b.fx = k; const T = 1.05, G = 18; shoot(s, b.x + b.dir * 1.6, b.y + .9, clamp(dx / T + (k - 1) * 1.7, -13, 13), clamp((p.y - b.y - .9) / T + G * T / 2, 2, 15), { gr: G, bomb: 1.5, k: 'slag' }); s.emit('spit', b); } if (t > 2.3) go(b, 'think'); } break;
    case 'slamup': ground(b, s, dt, 0); if (t > .65 && !b.fx) { b.fx = 1; s.emit('slam', { x: b.x + b.dir * 2.4, y: b.y - 2, r: 4 }); wave(s, b.x + 2.4, b.y - 1.8, 8.5 * sp); wave(s, b.x - 2.4, b.y - 1.8, -8.5 * sp); } if (t > 1.3) go(b, 'think'); break;
    case 'inhale': ground(b, s, dt, 0); { const d = Math.abs(dx); if (d < 13 && t < 1.7) p.vx -= Math.sign(dx) * 26 * dt; } if (t > 1.8) { go(b, 'choke'); b.open = 1; s.emit('choke', b); } break;
    case 'choke': ground(b, s, dt, 0); if (t > 4) { b.open = 0; b.opens = 0; go(b, 'think'); } break;
  }
}

function astrolabe(b, s, dt, { p, A, t, sp, mid }) {
  b.a += dt * (.7 + b.ph * .22) * (b.st === 'jam' ? .15 : 1); b.arms = 2 + (b.ph > 1 ? 1 : 0);
  const cy = (A.y + A.top) / 2; b.x = approach(b.x, mid + Math.sin(b.a * .7) * 4 * (b.ph > 0 ? 1 : 0), 4 * dt);
  if (b.st !== 'jam') for (let i = 0; i < b.arms; i++) { const a = b.a + i * TAU / b.arms; for (const r of [2.6, 3.6, 4.4]) if (Math.hypot(b.x + Math.cos(a) * r - p.x, b.y + Math.sin(a) * r - p.y) < .62) hurt(s, Math.sign(p.x - b.x) || 1); }
  switch (b.st) {
    case 'think': b.open = 0; b.y = approach(b.y, cy, 5 * dt); if (t > 1.6 / sp) go(b, (b.cyc = (b.cyc || 0) + 1) % 2 ? 'rain' : 'invert'); break;
    case 'rain': if (Math.floor(t * 3.2 * sp) !== b.fx && t < 2.8) { b.fx = Math.floor(t * 3.2 * sp); const top = b.fx % 2, x = p.x + (s.rand() - .5) * 7; shoot(s, clamp(x, A.x0 + 1, A.x1 - 1), top ? A.top - 1 : A.y + 1, 0, 0, { gr: top ? 9 : -9, k: 'star' }); } if (t > 3.4) { go(b, 'jam'); b.open = 1; b.side = b.side === 1 ? -1 : 1; s.emit('choke', b); } break;
    case 'invert': if (t > .9 && !b.fx) { b.fx = 1; p.flipped ^= 1; s.emit('invert', b); wave(s, b.x, A.y + .6, 8); wave(s, b.x, A.y + .6, -8); wave(s, b.x, A.top - .6, 8, -1); wave(s, b.x, A.top - .6, -8, -1); } if (t > 2.2) go(b, 'rain'); break;
    case 'jam': b.y = approach(b.y, b.side > 0 ? A.y + 2 : A.top - 2, 7 * dt); if (t > 4.2) { b.open = 0; b.opens = 0; go(b, 'think'); } break;
  }
}

function sordine(b, s, dt, { p, A, t, sp, dx, mid }) {
  const fly = (x, y, v) => { b.x = approach(b.x, x, v * dt); b.y = approach(b.y, y, v * dt); };
  b.dir = Math.sign(dx) || 1;
  switch (b.st) {
    case 'think': b.open = 0; fly(mid + Math.sin(b.n * 2.4) * 8, A.y + 4.5, 9); if (t > 1.1 / sp) go(b, ['hands', 'ring', 'fall', 'silence'][(b.cyc = (b.cyc ?? -1) + 1) % 4]); break;
    case 'hands': { const k = Math.floor((t - .4) * 4.5 * sp); if (t > .4 && k !== b.fx && k < 5 + b.ph * 2) { b.fx = k; const a = Math.atan2(p.y - b.y, dx) + (k % 3 - 1) * .24, v = 9.5; shoot(s, b.x, b.y, Math.cos(a) * v, Math.sin(a) * v, { k: 'hand', ghosty: 1, life: 3 }); s.emit('spit', b); } if (t > 2.2) go(b, 'think'); break; }
    case 'ring': { const N = 12 + b.ph * 3; fly(mid, A.y + 5, 9); if (t > .9 && b.fx < 1 + b.ph) { if (t > .9 + b.fx * .7) { const o = b.fx * .13; b.fx++; for (let i = 0; i < N; i++) { const a = (i / N + o) * TAU; shoot(s, b.x, b.y, Math.cos(a) * 6, Math.sin(a) * 6, { k: 'hush', ghosty: 1, life: 3.4 }); } s.emit('foeRing', b); } } if (t > 3) go(b, 'tired'); break; }
    case 'fall': if (t < .7) fly(p.x, A.y + 7, 16); else if (!b.fx) { b.y -= 26 * dt; if (s.solidBox(b.x - b.hw, b.y - b.hh, b.x + b.hw, b.y + b.hh) || b.y < A.y + b.hh) { b.y = Math.max(b.y, A.y + b.hh); b.fx = 1; b.stT = 1; s.emit('slam', { x: b.x, y: b.y - 1, r: 4 }); wave(s, b.x + .6, A.y + .6, 9.5 * sp); wave(s, b.x - .6, A.y + .6, -9.5 * sp); } } else if (t > 1.5) go(b, 'tired'); break;
    case 'silence': fly(mid, A.y + 3, 10); if (t > .8) { const k = Math.floor((t - .8) * 7); if (k !== b.fx && k < 20) { b.fx = k; const a = k * 2.4; shoot(s, b.x, b.y, Math.cos(a) * 5, Math.sin(a) * 5, { k: 'hush', ghosty: 1, life: 3.5 }); } } if (t > 4) go(b, 'tired'); break;
    case 'tired': if (!b.open) { b.open = 1; s.emit('choke', b); } fly(b.x, A.y + 1.6, 6); if (t > 3) { b.open = 0; b.opens = 0; go(b, 'think'); } break;
  }
}
