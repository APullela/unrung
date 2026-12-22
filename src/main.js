// Boot, scene flow and the main loop.
import { Renderer } from './gfx/renderer.js';
import { Sim, DT } from './sim/sim.js';
import { getLevel, ORDER, WORLDS, nextLevel } from './levels/index.js';
import { LevelView } from './view/levelView.js';
import { MapView } from './view/mapView.js';
import { Input } from './core/input.js';
import { Audio, RunRecorder } from './audio/audio.js';
import { UI, time } from './ui/ui.js';
import { save, persist, erase } from './core/save.js';
import { Director } from './cine/director.js';
import { CINE_AFTER } from './cine/scenes.js';
import { Stage } from './cine/stage.js';
import { clamp, damp, lerp, smooth, M } from './core/math.js';

const $ = s => document.querySelector(s), dev = new URLSearchParams(location.search).has('dev');
const G = window.UNRUNG = { ready: false, save }; let r, input, ui, audio, dir, scene = 'boot', sim, view, map, rec, acc = 0, last = 0, paused = false, busy = false, lead = null, listenT = 0, restored = 0;

function applyOpt(k) { const o = save.opts; if (k === 'quality' || !k) { const q = o.quality === 'auto' ? G.autoQ || 'high' : o.quality; r.dyn = 1; if (r.qname !== q) { r.setQuality(q); lead = null; if (view) view.mapDirty = 1; if (r.stage) { const s = r.stage; r.stage = null; void s; } } } for (const v of ['master', 'music', 'sfx']) audio.setVol(v, o[v]); if (view) { view.noShake = !o.shake; view.hushAmt = o.hush ? 1 : 0; } }
async function go(f) { if (busy) return; busy = true; await ui.veil(true); try { await f(); } finally { await ui.veil(false); busy = false; } }

// ---- landing ----
const L = { st: {}, w: 1, k: 0, y: 0, hush: 1 };
const lstage = w => L.st[w] ||= new Stage(r, w, l => w === 1 ? l.ground(36).gap(44) : l.ground(80), { seed: w === 1 ? 9 : 40 + w });
function toTitle() { dropLevel(); map?.free(); map = null; scene = 'title'; ui.scene('title'); $('#play').textContent = $('#play2').textContent = Object.keys(save.done).length || save.seen.opening ? 'Continue' : 'Begin'; audio.layer = .5; audio.boss = 0; audio.play('title'); lstage(1); }
function dropTitle() { for (const k in L.st) { L.st[k].free(); delete L.st[k]; } }
function titleFrame(dt) {
  const T = $('#title'), h = innerHeight, y = T.scrollTop / h, secs = [...T.children]; let i = clamp(Math.round(y), 0, secs.length - 1); secs.forEach((s, k) => s.classList.toggle('seen', Math.abs(k - y) < .62)); const w = +secs[i].dataset.w, s = lstage(w), edge = Math.abs(y - Math.round(y)); if (w !== L.w) { L.w = w; L.hush = 1; L.rung = 0; L.tw = 0; } L.tw = (L.tw || 0) + dt; const next = secs[i + (y > i ? 1 : -1)], cut = next && +next.dataset.w !== w ? smooth(.36, .5, edge) : 0;
  const t = L.tw, a = t * .1; let cam; if (i === 0) { cam = { pos: [30.6 + Math.sin(a) * .8, 14.6 + y * 2, 9.2 + Math.sin(a * .7) * .5], look: [32.2 + Math.sin(a) * .3, 14.4 + y, -2], fov: .66, focus: [33.4, 13, 0] }; }
  else { const side = secs[i].classList.contains('right') ? 1 : -1; cam = { pos: [35 + side * 3.6 + (y - i) * 7, 15.4 + Math.sin(a) * .3, 14.5], look: [35 + side * 3.8 + (y - i) * 4, 15 - (y - i), 0], fov: .68 }; }
  if (!L.rung && t > (i === 0 ? 3.2 : .75)) { L.rung = 1; s.cols = []; s.cols.push({ x: i === 0 ? 40 : 35, y: 15, r: 0, to: 150, v: i === 0 ? 7 : 17 }); if (i) { s.shocks.push({ x: 35, y: 15.6, r: 0, k: 1, s: 12 }); audio.c && audio.bell(146.8 * [1, 1.125, 1.25, 1.333, 1.5][w - 1], audio.c.currentTime, .22, 4); } } if (!L.rung) s.cols = [];
  if (i === 0) { s.pim.update(dt, { x: 34.6, y: 12.5, vx: 0, vy: 0, g: 1, face: 1, yaw: .35, anim: 'sit' }); s.pim.draw(r, { scale: 1.12 }); s.ditto.update(dt, 35.9 + Math.sin(t * .5) * .6, 13.8); s.ditto.draw(r); } else { s.bell(35, 12, -1.4, L.rung ? Math.sin((t - .75) * 2.6) * .4 * Math.exp(-(t - .75) * .13) : 0, L.rung ? clamp(1.8 - t) : 1, 1, L.rung ? 2.2 : .5); s.pim.update(dt, { x: 32.4, y: 12.52, vx: 0, vy: 0, g: 1, face: 1, yaw: .6, anim: t > .8 && t < 4 ? 'arms' : 'look' }); s.pim.draw(r); s.ditto.update(dt, 31.4, 14); s.ditto.draw(r); if (w === 4) for (let q = 0; q < 2; q++) s.D('moon', M.trs(29 + q * 13, 18.5 + Math.sin(t + q) * .4, -3, .3, t * .2, 0, 1.1)); }
  r.fx.fade = Math.max(cut, clamp(1 - L.tw * 1.6)); r.fx.fadeC = [.006, .008, .016]; return s.frame(dt, cam, { hush: 1, dofR: 4.5, dof: 2 });
}

// ---- map ----
function toMap(id) { dropLevel(); dropTitle(); if (id) save.last = id; persist(); map?.free(); map = new MapView(r); map.all = G.all; scene = 'map'; ui.scene('map'); r.fx.fade = 0; audio.layer = .7; audio.boss = 0; audio.play('map'); audio.lp && audio.lp.frequency.setTargetAtTime(20000, audio.c.currentTime, .1); mapText(); }
function mapText() { const i = map.info(), op = map.open(map.sel), n = Object.values(save.done), m = n.reduce((a, d) => a + (d.motes?.length || 0), 0); $('#mapworld').textContent = `${i.world}. ${i.line}`; $('#mapname').textContent = i.name; $('#mapinfo').textContent = i.d ? `Best ${time(i.d.time)}   Notes ${i.d.notes}/${i.L.noteTotal}${i.L.isBoss ? '' : `   Motes ${i.d.motes.length}/3`}` : i.L.isBoss ? 'Something is guarding this bell' : 'Not yet rung'; $('#mapcount').textContent = `${n.length} of 20 bells rung, ${m} of 45 motes`; $('#mapgo').disabled = !op; $('#mapkeys').innerHTML = 'Arrow keys to walk, Enter to play'; }
const mapMove = d => { if (map?.move(d)) { audio.sfx({ t: 'ui' }); mapText(); } else audio.sfx({ t: 'uiNo' }); };

// ---- play ----
function dropLevel() { if (view) { view.free(); view = null; sim = null; ui.boss(null); } }
function startLevel(id) { dropTitle(); map?.free(); map = null; dropLevel(); const lv = getLevel(id), o = save.opts; save.last = id; persist(); sim = new Sim(lv, { hp: o.hearts === 'gentle' ? 8 : 4, assist: o.hearts === 'safe' }); view = new LevelView(r, sim); view.noShake = !o.shake; view.hushAmt = o.hush ? 1 : 0; rec = new RunRecorder(); for (const e of sim.of('mote')) if (save.done[id]?.motes?.includes(e.i)) { e.got = 1; sim.motes++; } scene = 'play'; paused = false; acc = 0; r.fx.fade = 0; ui.scene('play'); ui.level(lv, WORLDS[lv.world - 1].name); ui.touchFor(sim.has); audio.boss = 0; audio.layer = .3; restored = 0; audio.play(String(lv.world)); G.sim = sim; G.view = view; G.won = 0; }
function onEvent(e) {
  view.handle(e); audio.sfx(e, sim); if (['jump', 'note', 'hum', 'dash', 'land', 'bounce', 'flip', 'grapple'].includes(e.t) && e.y !== undefined) rec.hit(sim.t, e.y);
  switch (e.t) { case 'talk': ui.talk(e.lines, audio); break; case 'ability': ui.gift(e.a); ui.touchFor(sim.has); restored += .2; break; case 'check': restored += .22; break; case 'bell': restored += .06; break; case 'bossIntro': ui.boss(e); audio.boss = 1; audio.sfx({ t: 'roar' }, sim); break; case 'bossDie': audio.boss = 0; restored = .9; break; case 'goal': G.won = 1; audio.layer = 1; break; }
}
function finishLevel() {
  const id = sim.level.id, notes = rec.finish(), old = save.done[id], motes = [...new Set([...(old?.motes || []), ...sim.of('mote').filter(m => m.got).map(m => m.i)])]; const first = !old; save.done[id] = { time: Math.min(old?.time ?? 1e9, sim.t), notes: Math.max(old?.notes || 0, sim.notes), motes }; save.tunes[id] = notes; persist(); G.first = first; G.fin = id; scene = 'complete';
  ui.complete(sim.level, sim.boss ? 'The great bell is rung' : 'The bell is rung', [['Time', time(sim.t)], ['Notes', `${sim.notes}/${sim.level.noteTotal}`], ['Motes', sim.level.isBoss ? 'None here' : `${motes.length}/3`], ['Falls', sim.deaths]], notes); hear();
}
const hear = () => { const n = save.tunes[G.fin]; audio.melody(n, { world: +G.fin[0], delay: .5 }); ui.playTune(n, .5); };
function playFrame(dt) {
  if (!paused) {
    if (view.hitStop > 0) view.hitStop -= dt; else { acc = Math.min(acc + dt, .1); while (acc >= DT) { acc -= DT; for (const e of sim.ents) { e.lx = e.x; e.ly = e.y; } const p = sim.p; p.lx = p.x; p.ly = p.y; sim.step(scene === 'play' ? input.sample() : undefined); if (sim.p !== p && !sim.rewinding && Math.hypot(sim.p.x - p.x, sim.p.y - p.y) < 2) { sim.p.lx = p.x; sim.p.ly = p.y; } for (const e of sim.events.splice(0)) onEvent(e); } }
    view.fdt = dt; view.update(dt, clamp(acc / DT)); if (scene === 'play') ui.hud(sim, view, dt); if (G.won) { G.won += dt; if (G.won > 4.4 && scene === 'play') finishLevel(); } listenT -= dt; if (listenT < 0) { listenT = .15; audio.listen(sim); const prog = sim.p.x / sim.level.w; audio.layer = damp(audio.layer, clamp(.32 + restored + prog * .3), 1.5, .15); }
    if (sim.p.anim === 'run' && sim.p.ground) { G.stepT = (G.stepT || 0) - dt; if (G.stepT <= 0) { G.stepT = .145; audio.sfx({ t: 'step' }, sim); } }
  } else view.fdt = 0;
  return view.draw(clamp(acc / DT));
}
async function pause(on) { if (scene !== 'play' || G.won) return; paused = on; if (on) { $('#pause').showModal(); audio.lp?.frequency.setTargetAtTime(500, audio.c.currentTime, .1); } else { $('#pause').close(); input.hit.clear(); } }

// ---- cutscenes ----
function cine(id, after) { dropLevel(); dropTitle(); map?.free(); map = null; scene = 'cine'; ui.scene('cine'); dir.play(id, () => { save.seen[id] = 1; persist(); go(after); }, ORDER.map(k => save.tunes[k]).filter(Boolean)); }
function onward() { $('#done').close(); const id = G.fin, c = CINE_AFTER[id], nx = nextLevel(id); go(() => { const then = () => { if (id === '5-B') { toMap(id); const d = Object.values(save.done), m = d.reduce((a, q) => a + q.motes.length, 0); $('#endstats').textContent = `You rang ${d.length} of 20 bells in ${time(d.reduce((a, q) => a + q.time, 0))} and found ${m} of 45 motes.`; $('#end').showModal(); } else toMap(nx || id); }; if (c) cine(c, then); else then(); }); }
function begin() { audio.start(); audio.sfx({ t: 'uiGo' }); if (save.seen.opening) go(() => toMap()); else go(() => cine('opening', () => startLevel('1-1'))); }

// ---- loop ----
let slowN = 0, frames = 0; const QS = ['low', 'medium', 'high', 'ultra'];
function frame(dt) { let f = null; if (scene === 'title') f = titleFrame(dt); else if (scene === 'map') f = map.frame(dt); else if (scene === 'play' || scene === 'complete') f = playFrame(dt); else if (scene === 'cine') f = dir.frame(dt); if (f) r.render(f.cam, f.env, f.statics, f.o); }
function loop(now) {
  requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; if (document.hidden || r.gl.isContextLost()) return; input.pollPad(); const dt = clamp(raw, .001, .05);
  if (save.opts.quality === 'auto' && !busy && !paused && ++frames > 90) { slowN = damp(slowN, raw > .0215 ? 1 : 0, 1.2, dt); if (slowN > .75) { const i = QS.indexOf(r.qname); if ((r.dyn || 1) > .75) r.dyn = (r.dyn || 1) * .87; else if (i > 0) { r.dyn = 1; G.autoQ = QS[i - 1]; r.setQuality(G.autoQ); if (view) view.mapDirty = 1; r.stage = null; } slowN = 0; frames = 0; } }
  try { frame(dt); } catch (e) { console.error(e); G.err = String(e.stack || e); }
}

function boot() {
  r = G.r = new Renderer($('#gl')); input = G.input = new Input(); audio = G.audio = new Audio(); ui = G.ui = new UI(input); dir = G.dir = new Director(r, audio, ui); Object.assign(audio.vol, { master: save.opts.master, music: save.opts.music, sfx: save.opts.sfx }); applyOpt();
  $('#play').onclick = $('#play2').onclick = begin; $('#toOpening').onclick = () => { audio.start(); go(() => cine('opening', toTitle)); }; const opts = () => { audio.start(); ui.options(applyOpt); }; $('#toOptions').onclick = opts; $('#mapgo').onclick = () => { if (map.open(map.sel)) { audio.sfx({ t: 'uiGo' }); const id = map.info().id; go(() => startLevel(id)); } }; $('#pausebtn').onclick = () => pause(true);
  Object.assign(ui.act, { title: () => go(toTitle), options: opts, resume: () => pause(false), retry: () => { $('#pause').close(); const id = sim.level.id; go(() => startLevel(id)); }, tomap: () => { $('#pause').close(); const id = sim.level.id; go(() => toMap(id)); }, next: onward, again: () => { $('#done').close(); const id = G.fin; go(() => startLevel(id)); }, hear, closeopt: () => $('#options').close(), erase: () => { if (confirm('Erase all progress? This cannot be undone.')) { erase(); $('#options').close(); go(toTitle); } }, endclose: () => $('#end').close() });
  $('#pause').addEventListener('cancel', e => { e.preventDefault(); pause(false); }); $('#done').addEventListener('cancel', e => { e.preventDefault(); onward(); });
  input.on.key = e => { audio.c && audio.c.resume(); const open = document.querySelector('dialog[open]'); if (scene === 'play' && (e.code === 'Escape' || e.code === 'KeyP') && !open) { e.preventDefault(); pause(true); } else if (scene === 'map' && !open && !busy) { if (e.code === 'ArrowRight' || e.code === 'KeyD') mapMove(1); else if (e.code === 'ArrowLeft' || e.code === 'KeyA') mapMove(-1); else if (e.code === 'ArrowUp') mapMove(4); else if (e.code === 'ArrowDown') mapMove(-4); else if ((e.code === 'Enter' || e.code === 'Space') && !$('#mapgo').disabled && document.activeElement?.tagName !== 'BUTTON') $('#mapgo').click(); else if (e.code === 'Escape') go(toTitle); } else if (scene === 'cine' && ['Escape', 'Enter', 'Space'].includes(e.code)) dir.skipping = true; };
  addEventListener('keyup', () => { dir.skipping = false; }); const sk = $('#skip'); sk.onpointerdown = () => { dir.skipping = true; }; addEventListener('pointerup', () => { dir.skipping = false; }); addEventListener('pointerdown', () => audio.c?.resume());
  input.on.pad = k => { const d = document.querySelector('dialog[open]'); if (d) { const b = [...d.querySelectorAll('button')], i = b.indexOf(document.activeElement); if (k === 'jump') (b[i] || b[0]).click(); if (k === 'down' || k === 'right') b[(i + 1) % b.length].focus(); if (k === 'up' || k === 'left') b[(i - 1 + b.length) % b.length].focus(); if (k === 'start' && scene === 'play') pause(false); return; } if (scene === 'title' && (k === 'jump' || k === 'start')) begin(); else if (scene === 'map') { if (k === 'right') mapMove(1); if (k === 'left') mapMove(-1); if (k === 'jump') $('#mapgo').click(); if (k === 'hum') go(toTitle); } else if (scene === 'play' && k === 'start') pause(true); else if (scene === 'cine' && k === 'start') { dir.skipping = true; setTimeout(() => { dir.skipping = false; }, 900); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { audio.c?.suspend(); if (scene === 'play') pause(true); } else audio.c?.resume(); }); $('#gl').addEventListener('webglcontextlost', e => { e.preventDefault(); $('#bootmsg').textContent = 'The graphics card reset. Reload to carry on; your progress is saved.'; $('#boot').classList.remove('off'); });
  toTitle(); // a stage per world is prepared while the page is idle
  let k = 2; const pre = () => { if (scene === 'title' && k <= 5) { lstage(k++); setTimeout(pre, 350); } }; if (!dev) setTimeout(pre, 1500);
  // development handle, used by the screenshot rig and tests
  Object.assign(G, { ready: true, go: (s, a) => { if (s === 'title') toTitle(); if (s === 'map') toMap(a); if (s === 'play') startLevel(a); if (s === 'cine') cine(a, () => toMap()); }, frame, run: (n, inp) => { if (scene !== 'play' || !inp) for (let i = 0; i < n; i++) frame(1 / 60); else { const keep = input.sample; input.sample = () => { const q = { ...inp }; inp.jumpP = inp.dashP = inp.humP = inp.grapP = inp.flipP = false; return q; }; for (let i = 0; i < n; i++) frame(1 / 60); input.sample = keep; } }, tp: (x, y) => { const p = sim.p; p.x = x; p.y = y; p.vx = p.vy = 0; view.pim.init = false; view.cam.x = x; view.cam.y = y + 1.5; G.run(50, { x: 0, y: 0 }); }, replay: (route, stops) => { // steps a recorded route through the real play loop, rendering only near the stop
    const it = G.it ||= (function* () { for (const [x, y, n, j, a] of route) for (let i = 0; i < n; i++) yield { x, y, jump: !!j, jumpP: !!j && i === 0, dashP: a === 'dash' && i === 2, humP: (a === 'hum' || a === 'pound') && i === 3, grapP: a === 'grapple' && i === 1, flipP: a === 'flip' && i === 1, slow: a === 'slow', rew: a === 'rew' }; })(); const keep = input.sample; input.sample = () => it.next().value || { x: 0, y: 0 }; const N = stops; for (let i = 0; i < N; i++) { if (i > N - 8) frame(1 / 60); else { playFrame(1 / 60); r.discard(); } } input.sample = keep; const p = sim.p; return [sim.level.id, +p.x.toFixed(1), +p.y.toFixed(1), p.hp, p.anim, sim.done, scene, G.err || '']; }, seek: (shot, t) => { while (dir.i < shot) dir.next(); while (dir.S && dir.i === shot && dir.t < t - .3) { dir.frame(1 / 30); r.discard(); } while (dir.S && dir.i === shot && dir.t < t) frame(1 / 60); } }); Object.defineProperties(G, { scene: { get: () => scene }, mapv: { get: () => map } });
  $('#boot').classList.add('off'); last = performance.now(); if (!dev) requestAnimationFrame(loop);
}
requestAnimationFrame(() => setTimeout(() => { try { boot(); } catch (e) { console.error(e); $('#bootmsg').textContent = e.message + ' Try a current version of Chrome, Edge, Firefox or Safari.'; } }, 30));
void lerp;
