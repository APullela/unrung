// Pim's movement. Everything is written relative to local gravity (p.g = 1 down, -1 up) so ceilings feel like floors.
import { approach, clamp } from '../core/math.js';
import { hitEnt } from './entities.js';
import { hitBoss } from './bosses.js';

export const HW = .3, HH = .52;
export const RUN = 7.6, JUMP = 14.6, GRAV = 42, DJUMP = 13, DASHV = 21, HUMR = 5.2;

export const newPlayer = (x, y) => ({
  x, y, vx: 0, vy: 0, g: 1, flipped: 0, face: 1, ground: 0, coyote: 0, buf: 0, dj: 1, dashes: 1, dashT: 0, dashCd: 0, ddx: 0, ddy: 0,
  wall: 0, wallT: 0, lock: 0, stam: 1.1, climbing: 0, pound: 0, humT: 0, hook: -1, rope: 0, inv: 0, hp: 4, max: 4, swim: 0, slowE: 3, slowing: 0,
  flips: 1, anim: 'idle', animT: 0, hurtT: 0, ride: -1, stepped: 0, jumping: 0, float: 0, landV: 0, sx: undefined, sy: 0, sg: 1, safeT: 0,
});

export function hurt(s, dx = 0) {
  const p = s.p; if (p.inv > 0 || s.dead > 0 || p.dashT > 0) return false;
  if (!s.opts.assist) p.hp--; p.inv = 1.3; p.hurtT = .28; p.vx = dx * 8; p.vy = 8 * p.g; p.hook = -1; p.pound = 0; s.emit('hurt', { x: p.x, y: p.y });
  if (p.hp <= 0) { s.dead = 1.1; s.full = true; s.emit('die', p); }
  return true;
}
const setAnim = (p, a) => { if (p.anim !== a) { p.anim = a; p.animT = 0; } };

export function stepPlayer(p, inp, s, dt) {
  const has = a => s.has.has(a);
  p.animT += dt; for (const k of ['inv', 'humT', 'dashCd', 'coyote', 'buf', 'lock', 'hurtT', 'wallT']) if (p[k] > 0) p[k] -= dt;
  const ix = p.hurtT > 0 ? 0 : clamp(Math.round(inp.x || 0), -1, 1), iy = clamp(Math.round(inp.y || 0), -1, 1);
  p.ix = ix; if (inp.jumpP) p.buf = .12;
  const zone = s.gravityAt(p.x, p.y, p.flipped ? -1 : 1); p.float = zone === 0 ? 1 : 0;
  const g = zone || (p.flipped ? -1 : 1);
  if (g !== p.g) { p.g = g; p.ground = 0; s.emit('flip', { x: p.x, y: p.y, g }); }
  const up = iy * g; // input relative to gravity

  // gravity flip
  if (inp.flipP && has('flip') && p.flips > 0 && zone !== 0) { p.flipped ^= 1; p.flips--; p.vy *= .3; p.hook = -1; p.pound = 0; p.ground = 0; p.coyote = 0; p.g = s.gravityAt(p.x, p.y, p.flipped ? -1 : 1) || p.g; s.emit('flip', { x: p.x, y: p.y, g: p.g }); }

  // hum, or ground pound when holding down in the air
  if (inp.humP) {
    if (has('pound') && !p.ground && !p.swim && !p.float && up < 0) { if (!p.pound) { p.pound = 1; p.poundT = 0; p.vx = 0; p.hook = -1; s.emit('poundStart', p); } }
    else if (has('hum') && p.humT <= 0) { p.humT = .65; s.hum(p.x, p.y, HUMR, 'p'); }
  }
  // dash
  if (inp.dashP && has('dash') && p.dashes > 0 && p.dashCd <= 0) {
    let dx = ix, dy = iy; if (!dx && !dy) dx = p.face; const l = Math.hypot(dx, dy);
    p.ddx = dx / l; p.ddy = dy / l; p.dashT = .16; p.dashCd = .3; p.dashes--; p.hook = -1; p.pound = 0; p.climbing = 0; if (dx) p.face = dx; s.emit('dash', { x: p.x, y: p.y, dx: p.ddx, dy: p.ddy });
  }
  // grapple
  if (inp.grapP && has('grapple')) {
    if (p.hook >= 0) p.hook = -1; else {
      let best = null, bs = 1e9;
      for (const h of s.of('hook')) { const dx = h.x - p.x, dy = h.y - p.y, d = Math.hypot(dx, dy); if (d > 8.5 || dy * g < -.5) continue; const sc = d - 2.5 * Math.sign(dx) * (ix || p.face); if (sc < bs && s.los(p.x, p.y, h.x, h.y)) { bs = sc; best = h; } }
      if (best) { p.hook = best.id; p.rope = Math.max(2, Math.hypot(best.x - p.x, best.y - p.y) * .92); p.pound = 0; p.dj = 1; p.dashes = 1; s.emit('grapple', { x: best.x, y: best.y }); } else s.emit('grappleMiss', p);
    }
  }

  const fl = s.fluid(p.x, p.y - .1 * g), F = s.force(p.x, p.y);
  if (fl && fl.kind === 'lava') { s.hazard(); return; }
  const inWater = !!fl; if (inWater !== !!p.swim) { p.swim = inWater ? 1 : 0; s.emit(inWater ? 'splashIn' : 'splashOut', { x: p.x, y: p.y, v: Math.abs(p.vy) }); if (inWater) { p.vy *= .45; p.pound = 0; p.hook = -1; } }

  const slowGrav = p.jumping && Math.abs(p.vy) < 2.2 ? .55 : 1;
  if (p.dashT > 0) {
    p.dashT -= dt; p.vx = p.ddx * DASHV; p.vy = p.ddy * DASHV * .85;
    if (p.dashT <= 0) { p.vx *= .5; p.vy *= .45; }
    if (p.buf > 0 && p.coyote > 0) { p.dashT = 0; p.vx = p.ddx * DASHV * .72; }
  } else if (p.pound) {
    p.poundT += dt; p.vx = 0; p.vy = p.poundT < .16 ? 1.5 * g : -26 * g;
    if (up > 0) p.pound = 0;
  } else if (p.hook >= 0) {
    const h = s.ents.find(e => e.id === p.hook);
    if (!h) p.hook = -1; else {
      p.rope = clamp(p.rope - up * 5 * dt, 1.6, 8.5); p.vy -= GRAV * .62 * g * dt; p.vx += ix * 15 * dt;
      const nx = p.x + p.vx * dt - h.x, ny = p.y + p.vy * dt - h.y, d = Math.hypot(nx, ny);
      if (d > p.rope) { const ux = nx / d, uy = ny / d, rv = p.vx * ux + p.vy * uy; if (rv > 0) { p.vx -= rv * ux; p.vy -= rv * uy; } const pull = Math.min((d - p.rope) * 12, 14); p.vx -= ux * pull * dt * 14; p.vy -= uy * pull * dt * 14; }
      const sp = Math.hypot(p.vx, p.vy); if (sp > 17) { p.vx *= 17 / sp; p.vy *= 17 / sp; }
      if (ix) p.face = ix;
      if (p.buf > 0) { p.buf = 0; p.hook = -1; p.vy = Math.max(p.vy * g, 0) * .75 * g + 9.5 * g; p.vx *= 1.12; p.jumping = 0; p.dj = 1; s.emit('jump', { x: p.x, y: p.y, k: 2 }); }
    }
  } else if (p.float) {
    p.vx = approach(p.vx, ix * 6.2, (ix ? 16 : 2.5) * dt); p.vy = approach(p.vy, iy * 6.2, (iy ? 16 : 2.5) * dt); if (ix) p.face = ix; p.dashes = 1; p.dj = 1; p.flips = 1;
  } else if (p.swim) {
    p.vx = approach(p.vx, ix * 6.2, 28 * dt); const surf = fl.depth < .55;
    p.vy = approach(p.vy, up ? iy * 5.8 : (surf ? 0 : 1.2 * g), 26 * dt); p.dashes = 1; p.dj = 1; p.stam = 1.1; if (ix) p.face = ix; p.flips = 1;
    if (p.buf > 0) { if (surf || fl.depth < 1.1) { p.vy = JUMP * .95 * g; p.buf = 0; p.jumping = 1; s.emit('jump', { x: p.x, y: p.y, k: 0 }); } else { p.vy = Math.max(p.vy * g, 7.5) * g; p.buf = 0; s.emit('stroke', p); } }
    p.vx += fl.cx * dt; p.vy += fl.cy * dt;
  } else {
    // running and air control
    if (p.lock <= 0) { const a = p.ground ? (ix ? 75 : 60) : (ix ? 52 : 22), over = Math.abs(p.vx) > RUN && Math.sign(p.vx) === ix; p.vx = approach(p.vx, ix * RUN, (over ? 9 : a) * dt); if (ix) p.face = ix; }
    // walls: slide, climb, wall jump
    const side = has('climb') && !p.ground ? (s.solidBox(p.x + HW, p.y - .3, p.x + HW + .1, p.y + .35) ? 1 : s.solidBox(p.x - HW - .1, p.y - .3, p.x - HW, p.y + .35) ? -1 : 0) : 0;
    p.wall = side; if (side) p.wallT = .1; if (side) p.wside = side; p.climbing = 0;
    let vu = p.vy * g;
    vu -= GRAV * (vu < 0 ? 1.12 : slowGrav) * dt;
    if (p.jumping && !inp.jump && vu > 5) { vu = 5; p.jumping = 0; }
    if (side && ix === side && p.lock <= 0) {
      p.jumping = 0;
      if (up > 0 && p.stam > 0) { vu = Math.max(vu, 4.6); p.stam -= dt; p.climbing = 1; }
      else if (vu < -2.6) vu = -2.6;
    }
    vu = Math.max(vu, -19); p.vy = vu * g;
    if (p.buf > 0) {
      if (p.ground || p.coyote > 0) { p.vy = JUMP * g; p.jumping = 1; p.buf = p.coyote = 0; p.ground = 0; if (p.rideV) p.vx += p.rideV * .6; s.emit('jump', { x: p.x, y: p.y, k: 0 }); }
      else if (p.wallT > 0) { p.vx = -p.wside * 8.4; p.vy = 13.4 * g; p.lock = .15; p.jumping = 1; p.buf = p.wallT = 0; p.face = -p.wside; p.stam = Math.max(p.stam, .25); s.emit('jump', { x: p.x, y: p.y, k: 1, side: p.wside }); }
      else if (has('double') && p.dj > 0) { p.dj--; p.vy = DJUMP * g; p.jumping = 1; p.buf = 0; s.emit('jump', { x: p.x, y: p.y, k: 2 }); }
    }
  }
  if (F.lift && p.dashT <= 0) { p.vx += F.ax * dt; p.vy += F.ay * dt; const m = 17; p.vx = clamp(p.vx, -m, m); p.vy = clamp(p.vy, -19, m); }

  // carried by platforms and conveyors
  let cx = 0, cy = 0; p.rideV = 0;
  if (p.ground && p.ride >= 0) { const e = s.ents.find(q => q.id === p.ride); if (e && !e.off) { cx = e.dx || 0; cy = e.dy || 0; p.rideV = cx / dt; } }
  for (const c of s.of('belt')) if (p.ground && p.x > c.x && p.x < c.x + c.w && Math.abs(p.y - HH * g - c.y) < .3) { cx += c.v * dt * s.ts; p.rideV = c.v; }

  p.stepped = 0; const was = p.ground, vyIn = p.vy;
  if (cx || cy) s.move(p, cx, 0, HW, HH, g, 0);
  if (cy) p.y += cy;
  const hit = s.move(p, p.vx * dt, p.vy * dt, HW, HH, g, p.ground || p.dashT > 0 ? .5 : 0, up < 0 && !p.pound && p.ride >= 0 && p.animT > .05 && anyDrop(s, p));
  if (hit.l || hit.r) { p.vx = p.dashT > 0 ? p.vx : 0; }
  const down = g > 0 ? hit.d : hit.u, head = g > 0 ? hit.u : hit.d;
  if (head) { // slip round corners instead of bonking
    let slid = false; for (const o of [.12, .24, .36]) for (const d of [o, -o]) if (!slid && vyIn * g > 3 && !s.solidBox(p.x + d - HW, p.y - HH + .1 * g, p.x + d + HW, p.y + HH + .1 * g)) { p.x += d; slid = true; }
    if (!slid) p.vy = 0;
  }
  // stay stuck to ground on small downward steps
  const f0 = g > 0 ? p.y - HH - .56 : p.y + HH;
  if (!down && was && p.vy * g <= 0 && p.dashT <= 0 && !p.jumping && !p.float && !p.swim && p.ride < 0 && s.solidBox(p.x - HW, f0, p.x + HW, f0 + .56) && !s.solidBox(p.x - HW, p.y - .5 * g - HH, p.x + HW, p.y - .5 * g + HH)) { p.y -= .5 * g; p.stepped -= .5 * g; p.ground = 1; }
  else p.ground = down ? 1 : 0;
  p.ride = hit.ride ? hit.ride.id : -1;
  if (hit.ride && hit.ride.type === 'crumble' && !hit.ride.fall) { hit.ride.fall = .001; s.emit('crumble', hit.ride); }
  if (p.ground) {
    if (!was && vyIn * g < -4) { p.landV = -vyIn * g; s.emit('land', { x: p.x, y: p.y - HH * g, v: p.landV, g }); }
    if (p.pound) { p.pound = 0; p.humT = .3; const y = p.y - HH * g; s.blast(p.x, y - .35 * g, 1.9, [2], 'p'); s.hum(p.x, p.y, 3.2, 'pound'); p.ground = 0; p.vy = 5 * g; }
    p.vy = p.pound ? p.vy : Math.max(p.vy * g, 0) * g; p.coyote = .1; p.dj = 1; p.stam = 1.1; p.flips = 1; if (p.dashT <= 0) p.dashes = 1; p.jumping = 0;
    // remember safe ground, well inside a ledge
    if ((p.safeT += dt) > .25 && p.ride < 0 && s.terrain.hits(p.x - .8, p.y - (HH + .2) * g - .05, p.x - .7, p.y - (HH + .2) * g + .05) && s.terrain.hits(p.x + .7, p.y - (HH + .2) * g - .05, p.x + .8, p.y - (HH + .2) * g + .05) && !s.of('spike').some(k => Math.abs(k.x + k.w / 2 - p.x) < k.w / 2 + 1 && Math.abs(k.y - p.y) < 2)) { p.sx = p.x; p.sy = p.y; p.sg = g; p.safeT = 0; }
  } else p.safeT = 0;
  if (p.wall && p.vy * g < 0) { p.dashes = Math.max(p.dashes, 1); }
  if (p.hook >= 0 && p.ground) p.rope = Math.max(1.6, p.rope - 3 * dt);

  touch(p, s, vyIn);

  const m = Math.abs(p.vx - (p.rideV || 0));
  setAnim(p, p.hurtT > 0 ? 'hurt' : p.dashT > 0 ? 'dash' : p.pound ? 'pound' : p.hook >= 0 ? 'swing' : p.float ? 'float' : p.swim ? 'swim' : p.climbing ? 'climb' : p.wall && !p.ground && ix === p.wall && p.vy * g < 0 ? 'slide' : !p.ground ? (p.vy * g > 0 ? 'rise' : 'fall') : m > .8 ? 'run' : iy < 0 ? 'crouch' : 'idle');
}
const anyDrop = (s, p) => { const e = s.ents.find(q => q.id === p.ride); return !!e && !s.terrain.hits(p.x - HW, p.y - HH - .2, p.x + HW, p.y - HH); };

function touch(p, s, vyIn) {
  const g = p.g, over = (e, w, h) => Math.abs(e.x - p.x) < w + HW && Math.abs(e.y - p.y) < h + HH;
  for (const e of s.ents) {
    if (e.dead || e.off || Math.abs(e.x - p.x) > 24) continue;
    switch (e.type) {
      case 'note': if (!e.got && over(e, .35, .35)) { e.got = 1; s.notes++; s.emit('note', { x: e.x, y: e.y, n: s.notes, deg: e.deg }); } break;
      case 'mote': if (!e.got && over(e, .5, .5)) { e.got = 1; s.motes++; s.emit('mote', { x: e.x, y: e.y, i: e.i }); } break;
      case 'heart': if (!e.got && p.hp < p.max && over(e, .4, .4)) { e.got = 1; p.hp++; s.emit('heart', e); } break;
      case 'check': if (over(e, .7, 1.1) && (!e.rung || s.lastCheck !== e.id)) { const first = !e.rung; e.rung = 1; s.lastCheck = e.id; s.checkpoint(e); p.hp = p.max; if (first) s.emit('check', { x: e.x, y: e.y + 1, id: e.id }); } break;
      case 'shrine': if (!e.got && over(e, .7, 1.2)) { e.got = 1; s.has.add(e.gives); s.emit('ability', { x: e.x, y: e.y, a: e.gives }); } break;
      case 'goal': if (!s.done && over(e, 1, 1.6) && (!s.boss || s.boss.dead)) { s.done = true; s.emit('goal', { x: e.x, y: e.y + 1.4 }); } break;
      case 'talk': if (!e.got && Math.abs(e.x - p.x) < (e.r || 2) && Math.abs(e.y - p.y) < 6) { e.got = 1; s.emit('talk', { lines: e.lines }); } break;
      case 'trig': if (!s.ch[e.ch] && Math.abs(e.x - p.x) < 1) s.setCh(e.ch, 1, e); break;
      case 'spike': if (p.x + HW - .08 > e.x && p.x - HW + .08 < e.x + e.w && p.y + HH - .06 > e.y && p.y - HH + .06 < e.y + e.h) { s.hazard(); return; } break;
      case 'grind': if (Math.hypot(e.x - p.x, e.y - p.y) < e.r + .28) hurt(s, Math.sign(p.x - e.x) || 1); break;
      case 'bounce': if (Math.abs(e.x - p.x) < e.w / 2 + .2 && Math.abs(p.y - HH * g - e.y) < .35 && vyIn * (e.g || 1) <= 0.01 && p.g === (e.g || 1)) { p.vy = (e.v || 21) * g; p.ground = 0; p.jumping = 0; p.pound = 0; p.dj = 1; p.dashes = 1; p.coyote = 0; e.sq = 1; s.emit('bounce', { x: e.x, y: e.y }); } break;
      default:
        if (e.foe && !(e.stun > 0 && e.type !== 'boss' && e.soft) && over(e, e.hw * .85, e.hh * .85)) {
          const above = (p.y - e.y) * g > e.hh * .35 && vyIn * g < -.5;
          if (p.dashT > 0 && !e.armor) { hitEnt(e, s, 'dash', Math.sign(p.vx)); if (e.type !== 'shot') p.dashes = 1; }
          else if ((above || p.pound) && !e.spiky) { hitEnt(e, s, p.pound ? 'pound' : 'stomp', 0); if (!p.pound) { p.vy = 12.5 * g; p.jumping = 0; } p.dj = 1; p.dashes = 1; }
          else if (!(e.stun > 0)) { if (hurt(s, Math.sign(p.x - e.x) || 1) && e.type === 'shot') e.dead = 1; }
        } else if (e.type === 'boss') hitBoss(e, s, p, vyIn);
    }
  }
}
