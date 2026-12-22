// Platforms, switches, pickups and small enemies.
import { approach, clamp, TAU } from '../core/math.js';
import { hurt } from './player.js';

const FOES = {
  mute: { hw: .45, hh: .42, hp: 1, soft: 1 }, hopper: { hw: .5, hh: .5, hp: 1, soft: 1 }, flit: { hw: .42, hh: .38, hp: 1, soft: 1 },
  spitter: { hw: .5, hh: .6, hp: 2, soft: 1 }, jelly: { hw: .5, hh: .45, hp: 1, spiky: 1 }, eel: { hw: .8, hh: .3, hp: 2 },
  cinder: { hw: .42, hh: .42, hp: 1, soft: 1 }, orbiter: { hw: .4, hh: .4, hp: 1, spiky: 1, armor: 1 }, warden: { hw: .5, hh: .75, hp: 3 },
  shot: { hw: .22, hh: .22, hp: 1 }, wave: { hw: .35, hh: .4, hp: 1, spiky: 1, armor: 1 },
};
export function initEnt(e) {
  const F = FOES[e.type]; if (F) Object.assign(e, { foe: 1, hw: F.hw, hh: F.hh, hp: e.hp || F.hp, soft: F.soft, spiky: F.spiky, armor: F.armor, stun: 0, dir: e.dir || -1, t: e.t || 0, vx: e.vx || 0, vy: e.vy || 0, x0: e.x, y0: e.y });
  if (e.type === 'mover' || e.type === 'grind' && e.px) { e.cx0 = e.x + (e.px || 0) / 2; e.x0 = e.x; e.y0 = e.y; e.dx = e.dy = 0; }
  if (e.type === 'pool') { e.top0 = e.top; e.always = 1; }
  if (e.type === 'door') { e.k = e.open ? 0 : 1; e.always = 1; }
  if (e.type === 'plate' || e.type === 'bell') e.always = 1;
  if (e.type === 'echo') e.off = 1;
  if (e.type === 'block') { e.vy = 0; e.r = e.r || .5; e.always = 1; }
  return e;
}

export function hitEnt(e, s, how, dir) {
  if (e.dead || e.inv > 0) return;
  if (e.type === 'shot') { e.dead = 1; s.emit('pop', { x: e.x, y: e.y, k: 'shot' }); return; }
  e.hp -= how === 'pound' ? 3 : 1; e.sq = 1; e.inv = .15;
  if (e.hp <= 0) { e.dead = 1; s.emit('kill', { x: e.x, y: e.y, k: e.type, dir }); if (e.type === 'cinder') s.blast(e.x, e.y, 2, [2], 'cinder'); }
  else { e.vx = dir * 6; e.stun = Math.max(e.stun, .5); s.emit('hit', { x: e.x, y: e.y, k: e.type }); }
}

export function onHum(e, s, h) {
  switch (e.type) {
    case 'echo': if (h.src !== 'foe') { e.off = 0; e.on = e.hold || 4; s.emit('echoOn', e); } break;
    case 'bell': if (h.src !== 'foe') { e.sw = 1; e.swT = 0; s.emit('bell', e); if (e.ch) { if (e.timed) { e.timer = e.timed; s.setCh(e.ch, 1, e); } else s.setCh(e.ch, !s.ch[e.ch], e); } } break;
    case 'cinder': if (h.src !== 'foe') e.lit = e.lit || .7; break;
    case 'shot': if (h.src === 'p') { e.vx = (e.x - h.x) * 3; e.vy = (e.y - h.y) * 3; } break;
    default: if (e.foe && !e.armor && h.src !== 'foe') { e.stun = 2.6; s.emit('stun', { x: e.x, y: e.y }); }
  }
}

const walk = (e, s, dt, sp, g) => {
  e.vy -= 38 * g * dt; e.vy = clamp(e.vy, -18, 18);
  const r = s.move(e, e.dir * sp * dt, e.vy * dt, e.hw, e.hh, g, .5), down = g > 0 ? r.d : r.u;
  if (down) e.vy = 0; if (r.l) e.dir = 1; if (r.r) e.dir = -1;
  if (down && !s.solidBox(e.x + e.dir * (e.hw + .1) - .1, e.y - (e.hh + .4) * g - .3, e.x + e.dir * (e.hw + .1) + .1, e.y - (e.hh + .4) * g + .3) && !s.platUnder(e.x + e.dir * (e.hw + .2), .05, e.y - e.hh * g, e.y - (e.hh + .1) * g, g)) e.dir *= -1;
  return down;
};
const shoot = (s, x, y, vx, vy, o = {}) => s.spawnEnt({ type: 'shot', x, y, vx, vy, temp: 1, life: 4, ...o });
export { shoot };

export function stepEnt(e, s, dt) {
  const p = s.p; if (e.inv > 0) e.inv -= dt; if (e.sq > 0) e.sq = Math.max(0, e.sq - dt * 3);
  if (e.foe) {
    e.t += dt;
    if (e.stun > 0) { e.stun -= dt; if (!['flit', 'jelly', 'eel'].includes(e.type)) { const g = s.gravityAt(e.x, e.y, e.g || 1) || 1; e.vy -= 38 * g * dt; const r = s.move(e, e.vx * dt, e.vy * dt, e.hw, e.hh, g); if (r.d || r.u) e.vy = 0; e.vx *= .9; } return; }
  }
  const dx = p.x - e.x, dy = p.y - e.y, near = Math.abs(dx) < 11 && Math.abs(dy) < 6;
  switch (e.type) {
    case 'mover': {
      if (!e.ch || s.ch[e.ch]) e.mt = (e.mt || 0) + dt; const k = (1 - Math.cos(((e.mt || 0) / (e.per || 4) + (e.ph || 0)) * TAU)) / 2;
      const nx = e.x0 + (e.px || 0) * k, ny = e.y0 + (e.py || 0) * k; e.dx = nx - e.x; e.dy = ny - e.y; e.x = nx; e.y = ny; break;
    }
    case 'grind': if (e.px || e.py) { e.mt = (e.mt || 0) + dt; const k = (1 - Math.cos((e.mt / (e.per || 4) + (e.ph || 0)) * TAU)) / 2; e.x = e.x0 + (e.px || 0) * k; e.y = (e.y0 ?? e.y) + (e.py || 0) * k; } break;
    case 'crumble': if (e.fall) { e.fall += dt; if (e.fall > .55 && !e.off) { e.off = 1; s.emit('crumbleOff', e); } if (e.fall > 3.2) { e.fall = 0; e.off = 0; } } break;
    case 'echo': if (e.on > 0) { e.on -= dt; if (e.on <= 0) e.off = 1; } break;
    case 'bell': if (e.sw) { e.swT += dt; if (e.swT > 4) e.sw = 0; } if (e.timer > 0) { e.timer -= dt; if (e.timer <= 0) s.setCh(e.ch, 0, e); } break;
    case 'plate': {
      let on = Math.abs(p.x - e.x) < e.w / 2 + .2 && Math.abs(p.y - .52 * p.g - e.y) < .3;
      for (const b of s.of('block')) if (Math.abs(b.x - e.x) < e.w / 2 + b.r && Math.abs(b.y - b.r - e.y) < .3) on = true;
      for (const b of s.of('ghost')) if (!b.dead && Math.abs(b.x - e.x) < e.w / 2 + .2 && Math.abs(b.y - .52 - e.y) < .4) on = true;
      if (on !== !!e.on) { e.on = on ? 1 : 0; s.emit(on ? 'plateOn' : 'plateOff', e); } s.setCh(e.ch, on, e); break;
    }
    case 'door': { const open = !!s.ch[e.ch] !== !!e.open; const was = e.k; e.k = approach(e.k, open ? 0 : 1, dt * (open ? 3 : 2)); if (e.k > .15 && was <= .15) { if (p.x + .3 > e.x && p.x - .3 < e.x + e.w && p.y + .52 > e.y && p.y - .52 < e.y + e.h) e.k = .15; } if (e.k !== was) for (const f of s.flows) { f.awake = true; f.still = 0; } break; }
    case 'pool': if (e.ch) { const to = s.ch[e.ch] ? e.alt : e.top0; e.top = approach(e.top, to, dt * (e.rate || 2.6)); } break;
    case 'block': { // pushable weight
      const g = s.gravityAt(e.x, e.y, e.g || 1) || 1; e.vy = clamp(e.vy - 38 * g * dt, -16, 16); let push = 0;
      if (Math.abs(dy) < e.r + .3 && Math.abs(dx) < e.r + .42 && p.ground) push = p.ix === -Math.sign(dx) ? p.ix * 3 : 0;
      const L = s.byType.block; s.byType.block = L.filter(b => b !== e); const r = s.move(e, push * dt, e.vy * dt, e.r, e.r, g, 0); s.byType.block = L; if (r.d || r.u) e.vy = 0; break;
    }
    case 'ghost': { const q = e.path[e.i]; if (!q) { e.dead = 1; s.emit('ghostEnd', { x: e.x, y: e.y }); break; } e.x = q.x; e.y = q.y; e.face = q.f; e.anim = q.a; e.g = q.g; if (q.h && !e.hh0) s.hum(e.x, e.y, 5.2, 'echo'); e.hh0 = q.h; e.hf = (e.hf || 0) + 1; if (e.hf % 2 === 0) e.i++; break; }
    // ---- enemies ----
    case 'mute': walk(e, s, dt, 1.7, s.gravityAt(e.x, e.y, e.g || 1) || 1); break;
    case 'hopper': {
      const g = s.gravityAt(e.x, e.y, e.g || 1) || 1; e.vy -= 30 * g * dt; const r = s.move(e, e.vx * dt, e.vy * dt, e.hw, e.hh, g), down = g > 0 ? r.d : r.u;
      if (r.l || r.r) e.vx *= -1; if (down) { e.vy = 0; e.vx = 0; e.w8 = (e.w8 || 0) + dt; if (e.w8 > .75) { e.w8 = 0; e.dir = near ? Math.sign(dx) || 1 : -e.dir; if (Math.abs(e.x + e.dir * 3 - e.x0) > 7) e.dir = Math.sign(e.x0 - e.x) || 1; const tx = e.x + e.dir * 3.2; if (s.solidBox(tx - .2, e.y - 2.5, tx + .2, e.y + .4)) e.vx = e.dir * 4.2; e.vy = 12.5 * g; s.emit('hop', e); } } break;
    }
    case 'flit': { const chase = near && Math.hypot(dx, dy) < 7; e.x0 += 0; const tx = chase ? p.x : e.x0 + Math.sin(e.t * .9) * 2.5, ty = chase ? p.y + .3 : e.y0 + Math.sin(e.t * 1.7) * .8, l = Math.hypot(tx - e.x, ty - e.y) || 1, sp = chase ? 3.1 : 2; e.vx += ((tx - e.x) / l * sp - e.vx) * dt * 2.5; e.vy += ((ty - e.y) / l * sp - e.vy) * dt * 2.5; if (Math.hypot(e.x - e.x0, e.y - e.y0) > 10) e.vx = Math.sign(e.x0 - e.x) * 3; const r = s.move(e, e.vx * dt, e.vy * dt, e.hw, e.hh); if (r.l || r.r) e.vx *= -.6; if (r.u || r.d) e.vy *= -.6; if (e.vx) e.dir = Math.sign(e.vx); break; }
    case 'spitter': e.dir = Math.sign(dx) || 1; e.cd = (e.cd ?? 1) - (near ? dt : 0); if (e.cd <= 0) { e.cd = 2.1; const T = .85, G = 16; const g = e.g || 1; shoot(s, e.x, e.y + .5 * g, clamp(dx / T, -9, 9), clamp((dy - .5 * g) / T + G * g * T / 2, -12, 12), { gr: G * g, k: e.k || 'ink' }); e.sq = 1; s.emit('spit', e); } break;
    case 'jelly': e.y = e.y0 + Math.sin(e.t * TAU / (e.per || 3.4)) * (e.amp || 1.4); e.x = e.x0 + Math.sin(e.t * .6) * .4; break;
    case 'eel': { const span = e.span || 6; e.x += e.dir * (e.sp || 3.4) * dt; e.y = e.y0 + Math.sin(e.t * 2) * .35; if (Math.abs(e.x - e.x0) > span) e.dir = -Math.sign(e.x - e.x0); if (s.terrain.solidAt(e.x + e.dir, e.y)) e.dir *= -1; break; }
    case 'cinder': { if (!e.lit) { walk(e, s, dt, near ? 2.6 : 1.3, 1); if (Math.hypot(dx, dy) < 2.4) { e.lit = .85; s.emit('fuse', e); } } else { e.lit -= dt; if (e.lit <= 0) { e.dead = 1; s.blast(e.x, e.y, 2.3, [2], 'cinder'); s.emit('kill', { x: e.x, y: e.y, k: 'cinder' }); if (Math.hypot(dx, dy) < 2) hurt(s, Math.sign(dx) || 1); } } break; }
    case 'orbiter': { const a = e.t * (e.sp || 1.5) + (e.ph || 0); e.x = e.x0 + Math.cos(a) * (e.rad || 2.5); e.y = e.y0 + Math.sin(a) * (e.rad || 2.5); break; }
    case 'warden': { const g = 1; if (near && Math.abs(dy) < 2) e.dir = Math.sign(dx) || 1; e.cd = (e.cd ?? 1.4) - dt; if (e.lunge > 0) { e.lunge -= dt; const q = e.dir; walk(e, s, dt, 9, g); if (q !== e.dir) e.lunge = 0; } else if (near && e.cd < 0) { e.wind = (e.wind || 0) + dt; if (e.wind > .55) { e.wind = 0; e.cd = 1.8; e.lunge = .38; s.emit('lunge', e); } } else walk(e, s, dt, 1.2, g); break; }
    case 'shot': e.life -= dt; e.vy -= (e.gr || 0) * dt; e.x += e.vx * dt; e.y += e.vy * dt; if (e.life <= 0) e.dead = 1; else if (!e.ghosty && s.terrain.solidAt(e.x, e.y)) { e.dead = 1; if (e.bomb) s.blast(e.x, e.y, e.bomb, [2], 'bomb'); s.emit('pop', { x: e.x, y: e.y, k: e.k }); } break;
    case 'wave': { e.life -= dt; const g = e.g || 1; e.x += e.vx * dt; e.vy -= 40 * g * dt; const r = s.move(e, 0, e.vy * dt, .2, .4, g); if (r.d || r.u) e.vy = 0; if (e.life <= 0 || s.terrain.solidAt(e.x + Math.sign(e.vx) * .3, e.y + .3 * g)) e.dead = 1; break; }
  }
}
