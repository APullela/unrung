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
import { echoLevel } from './levels/echo.js';
import { CINE_AFTER } from './cine/scenes.js';
import { Stage } from './cine/stage.js';
import { clamp, damp, lerp, smooth, M } from './core/math.js';

const $ = s => document.querySelector(s), dev = new URLSearchParams(location.search).has('dev');
const G = window.UNRUNG = { ready: false, save }; let r, input, ui, audio, dir, scene = 'boot', sim, view, map, rec, acc = 0, last = 0, paused = false, busy = false, lead = null, listenT = 0, restored = 0;

function applyOpt(k) { const o = save.opts; if (k === 'quality' || !k) { const q = o.quality === 'auto' ? G.autoQ || 'high' : o.quality; r.dyn = 1; if (r.qname !== q) { r.setQuality(q); lead = null; if (view) view.mapDirty = 1; if (r.stage) { const s = r.stage; r.stage = null; void s; } } } for (const v of ['master', 'music', 'sfx']) audio.setVol(v, o[v]); r.calm = !o.shake; if (view) { view.noShake = !o.shake; view.hushAmt = o.hush ? 1 : 0; } }
async function go(f) { if (busy) return; busy = true; await ui.veil(true); try { await f(); } finally { await ui.veil(false); busy = false; } }

// ---- title: the camera visits each world in turn; its bell rings and the colour comes back ----
const L = { st: {}, w: 1, t: 0 };
const lstage = w => L.st[w] ||= new Stage(r, w, l => w === 1 ? l.ground(36).gap(44) : l.ground(80), { seed: w === 1 ? 9 : 40 + w });
function toTitle() { dropLevel(); map?.free(); map = null; scene = 'title'; ui.scene('title'); L.w = 1; L.t = 0; L.rung = 0; audio.layer = .5; audio.boss = 0; audio.play('title'); lstage(1); if (audio.c) titleMenu(); else $('#press').hidden = false; }
function titleMenu() { if (scene !== 'title' || ui.open) return; $('#press').hidden = true; const old = Object.keys(save.done).length || save.seen.opening; ui.show({ light: true, back: false, items: [{ t: old ? 'Continue' : 'Start', go: begin }, ...(old ? [{ t: 'Watch the opening', go: () => go(() => cine('opening', toTitle)) }] : []), { t: 'Options', go: () => ui.options(applyOpt) }, { t: 'Controls', go: () => ui.controls() }] }); }
function dropTitle() { for (const k in L.st) { L.st[k].free(); delete L.st[k]; } }
function titleFrame(dt) {
  L.t += dt; const len = L.w === 1 ? 14 : 9; if (L.t > len) { L.w = L.w % 5 + 1; L.t = 0; L.rung = 0; } const w = L.w, t = L.t, s = lstage(w); let cam;
  if (w === 1) cam = { pos: [31.2 + t * .09, 14.1, 7.8 - t * .05], look: [32.4 + t * .05, 14, -2], fov: .66, focus: [33.4, 13, 0] }; else cam = { pos: [31 + t * .28, 14.6, 12.6 - t * .16], look: [31.4 + t * .2, 14.6, 0], fov: .68 };
  if (innerWidth < innerHeight) { const x = w === 1 ? 34.6 : 34; cam.pos = [x, 15.4, 10]; cam.look = [x, 14.6, 0]; cam.fov = .8; }
  if (!L.rung) s.cols = []; if (!L.rung && t > (w === 1 ? 2.6 : 1.4)) { L.rung = 1; s.cols.push({ x: w === 1 ? 40 : 35, y: 15, r: 0, to: 150, v: w === 1 ? 9 : 17 }); if (w > 1) { s.shocks.push({ x: 35, y: 15.6, r: 0, k: 1, s: 12 }); audio.c && audio.bell(146.8 * [1, 1.125, 1.25, 1.333, 1.5][w - 1], audio.c.currentTime, .16, 4); } }
  if (w === 1) { s.pim.update(dt, { x: 34.6, y: 12.5, vx: 0, vy: 0, g: 1, face: 1, yaw: .35, anim: 'sit' }); s.pim.draw(r, { scale: 1.12 }); s.ditto.update(dt, 35.9 + Math.sin(t * .5) * .6, 13.8); s.ditto.draw(r); }
  else { const q = t - 1.4; s.bell(35, 12, -1.4, L.rung ? Math.sin(q * 2.6) * .4 * Math.exp(-q * .13) : 0, L.rung ? clamp(1 - q) : 1, 1, L.rung ? 1.6 : .5); s.pim.update(dt, { x: 32.4, y: 12.52, vx: 0, vy: 0, g: 1, face: 1, yaw: .6, anim: q > 0 && q < 3 ? 'arms' : 'look' }); s.pim.draw(r); s.ditto.update(dt, 31.4, 14); s.ditto.draw(r); if (w === 4) for (let k = 0; k < 2; k++) s.D('moon', M.trs(29 + k * 13, 18.5 + Math.sin(t + k) * .4, -3, .3, t * .2, 0, 1.1)); }
  r.fx.fade = Math.max(clamp(1 - t * 2.4), clamp(1 - (len - t) * 2.4)); r.fx.fadeC = [.047, .039, .063]; return s.frame(dt, cam, { hush: 1 });
}

// ---- map ----
function toMap(id) { dropLevel(); dropTitle(); if (id) save.last = id; persist(); map?.free(); map = new MapView(r); map.all = G.all; scene = 'map'; ui.scene('map'); r.fx.fade = 0; audio.layer = .7; audio.boss = 0; audio.play('map'); audio.lp && audio.lp.frequency.setTargetAtTime(20000, audio.c.currentTime, .1); mapText(); }
function mapText() { const i = map.info(), op = map.open(map.sel), n = Object.values(save.done), m = n.reduce((a, d) => a + (d.motes?.length || 0), 0); $('#mapworld').textContent = i.world; $('#mapname').textContent = i.name; $('#mapinfo').textContent = i.d ? `Best ${time(i.d.time)}    Notes ${i.d.notes}/${i.L.noteTotal}${i.L.isBoss ? '' : `    Motes ${i.d.motes.length}/3`}` : ''; $('#mapcount').textContent = `${n.length}/20 bells    ${m}/45 motes`; $('#mapkeys').innerHTML = `<button data-m="play">${ui.key('Enter')} Play</button>${save.tunes[i.id] ? `<button data-m="echo">${ui.key('E')} Echo</button>` : ''}<button data-m="opt">${ui.key('O')} Options</button><button data-m="back">${ui.key('Esc')} Title</button>`; void op; }
const mapPlay = () => { if (busy || !map?.open(map.sel)) return; audio.sfx({ t: 'uiGo' }); const id = map.info().id; go(() => startLevel(id)); };
const mapMove = d => { if (map?.move(d)) { audio.sfx({ t: 'ui' }); mapText(); } else audio.sfx({ t: 'uiNo' }); };

// ---- play ----
function dropLevel() { if (view) { view.free(); view = null; sim = null; ui.boss(null); } }
// An echo is a level grown from a saved melody. A worker proves it can be finished before it opens.
const echoKit = w => [...new Set([...getLevel(w + '-B').abilities, ...(w > 3 ? ['dash', 'grapple'] : [])])], echoes = {}; let prover = null;
const makeEcho = (src, seed) => echoes['E' + src] = echoLevel(src, getLevel(src).name, save.tunes[src], seed, echoKit(+src[0]));
function echo(src) {
  const notes = save.tunes[src]; if (!notes || busy) return; const key = JSON.stringify(notes).length + ':' + notes.map(n => n[1]).join(''), e = save.echo[src]; if (e?.key === key) { makeEcho(src, e.seed); go(() => startLevel('E' + src)); return; }
  prover?.terminate(); const stop = () => { prover?.terminate(); prover = null; }; ui.show({ title: 'Listening', cls: 'mid', back: stop, items: [{ t: 'Never mind', go: () => ui.back() }] });
  prover = new Worker(new URL('./sim/prove.js', import.meta.url), { type: 'module' }); prover.onmessage = ({ data }) => { stop(); ui.close(); if (data.seed < 0) { audio.sfx({ t: 'uiNo' }); return; } save.echo[src] = { key, seed: data.seed }; persist(); makeEcho(src, data.seed); go(() => startLevel('E' + src)); }; prover.onerror = () => { stop(); ui.close(); audio.sfx({ t: 'uiNo' }); };
  prover.postMessage({ src, name: getLevel(src).name, notes, abilities: echoKit(+src[0]), from: 1 });
}
function startLevel(id) { dropTitle(); map?.free(); map = null; dropLevel(); const lv = echoes[id] || getLevel(id), o = save.opts; save.last = id.replace('E', ''); persist(); sim = new Sim(lv, { hp: o.hearts === 'gentle' ? 8 : 4, assist: o.hearts === 'safe' }); view = new LevelView(r, sim); view.noShake = !o.shake; view.hushAmt = o.hush ? 1 : 0; rec = new RunRecorder(); for (const e of sim.of('mote')) if (save.done[id]?.motes?.includes(e.i)) { e.got = 1; sim.motes++; } scene = 'play'; paused = false; acc = 0; r.fx.fade = 0; ui.scene('play'); ui.level(lv, WORLDS[lv.world - 1].name); ui.touchFor(sim.has); audio.boss = 0; audio.layer = .3; restored = 0; audio.play(String(lv.world)); G.sim = sim; G.view = view; G.won = 0; }
function onEvent(e) {
  view.handle(e); audio.sfx(e, sim); if (['jump', 'note', 'hum', 'dash', 'land', 'bounce', 'flip', 'grapple'].includes(e.t) && e.y !== undefined) rec.hit(sim.t, e.y);
  switch (e.t) { case 'talk': ui.talk(e.lines, audio); break; case 'ability': ui.gift(e.a); ui.touchFor(sim.has); restored += .2; break; case 'check': restored += .22; break; case 'bell': restored += .06; break; case 'bossIntro': ui.boss(e); audio.boss = 1; audio.sfx({ t: 'roar' }, sim); break; case 'bossDie': audio.boss = 0; restored = .9; break; case 'goal': G.won = 1; audio.layer = 1; break; }
}
function finishEcho() {
  const src = sim.level.id.slice(1), e = save.echo[src], best = e.best && e.best < sim.t; if (!best) e.best = sim.t; persist(); G.fin = src; scene = 'complete';
  ui.complete(sim.level, [['Time', time(sim.t)], ['Best', time(e.best)], ['Notes', `${sim.notes}/${sim.level.noteTotal}`], ['Falls', sim.deaths]], save.tunes[src], [{ t: 'Back to the map', go: () => go(() => toMap(src)) }, { t: 'Again', go: () => go(() => startLevel('E' + src)) }, { t: 'Hear it', go: hear }]); hear();
}
function finishLevel() {
  if (sim.level.isEcho) return finishEcho(); const id = sim.level.id, notes = rec.finish(), old = save.done[id], motes = [...new Set([...(old?.motes || []), ...sim.of('mote').filter(m => m.got).map(m => m.i)])]; const first = !old; save.done[id] = { time: Math.min(old?.time ?? 1e9, sim.t), notes: Math.max(old?.notes || 0, sim.notes), motes }; save.tunes[id] = notes; persist(); G.first = first; G.fin = id; scene = 'complete';
  const acts = [{ t: 'Onward', go: onward }, { t: 'Again', go: () => { const id = G.fin; go(() => startLevel(id)); } }, { t: 'Hear it', go: hear }, ...(CINE_AFTER[id] ? [] : [{ t: 'Walk it', go: () => echo(id) }])];
  ui.complete(sim.level, [['Time', time(sim.t)], ['Notes', `${sim.notes}/${sim.level.noteTotal}`], ...(sim.level.isBoss ? [] : [['Motes', `${motes.length}/3`]]), ['Falls', sim.deaths]], notes, acts); hear();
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
function pause(on) { if (scene !== 'play' || G.won || busy) return; paused = on; if (on) { audio.lp?.frequency.setTargetAtTime(500, audio.c.currentTime, .1); const id = sim.level.id; ui.show({ title: 'Paused', cls: 'mid', back: () => pause(false), items: [{ t: 'Resume', go: () => ui.back() }, { t: 'Restart', go: () => go(() => startLevel(id)) }, { t: 'Options', go: () => ui.options(applyOpt) }, { t: 'Leave for the map', go: () => go(() => toMap(id.replace('E', ''))) }] }); } else input.hit.clear(); }

// ---- cutscenes ----
function cine(id, after) { dropLevel(); dropTitle(); map?.free(); map = null; scene = 'cine'; ui.scene('cine'); dir.play(id, () => { save.seen[id] = 1; persist(); go(after); }, ORDER.map(k => save.tunes[k]).filter(Boolean)); }
function onward() { const id = G.fin, c = CINE_AFTER[id], nx = nextLevel(id); go(() => { const then = () => { if (id === '5-B') { toMap(id); const d = Object.values(save.done), m = d.reduce((a, q) => a + q.motes.length, 0); ui.show({ title: 'The End', cls: 'mid', body: `<div id="stats"><p>Bells <span>${d.length}/20</span></p><p>Motes <span>${m}/45</span></p><p>Time <span>${time(d.reduce((a, q) => a + q.time, 0))}</span></p></div>`, items: [{ t: 'Back to the map', go: () => ui.back() }] }); } else toMap(nx || id); }; if (c) cine(c, then); else then(); }); }
function begin() { if (save.seen.opening) go(() => toMap()); else go(() => cine('opening', () => startLevel('1-1'))); }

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
  ui.sound = t => audio.sfx({ t }); ui.onErase = () => { erase(); go(toTitle); }; $('#pausebtn').onclick = () => pause(true); $('#mapkeys').onclick = e => { const k = e.target.closest('button')?.dataset.m; if (k === 'play') mapPlay(); if (k === 'echo') echo(map.info().id); if (k === 'opt') ui.options(applyOpt); if (k === 'back') go(toTitle); };
  const wake = () => { if (audio.c) audio.c.resume(); else audio.start(); if (scene === 'title' && !ui.open && !busy) { audio.sfx({ t: 'uiGo' }); titleMenu(); return true; } };
  const NAV = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Enter: 'ok', Space: 'ok', KeyZ: 'ok', Escape: 'back', Backspace: 'back' };
  const mapKey = k => { if (k === 'right') mapMove(1); else if (k === 'left') mapMove(-1); else if (k === 'up') mapMove(4); else if (k === 'down') mapMove(-4); else if (k === 'ok') mapPlay(); else if (k === 'back') go(toTitle); };
  input.on.key = e => { if (['MetaLeft', 'MetaRight', 'ControlLeft', 'AltLeft'].includes(e.code)) return; if (wake() || busy) return; const k = NAV[e.code]; if (ui.open) { if (k) { e.preventDefault(); ui.menuKey(k); } } else if (scene === 'play' && (e.code === 'Escape' || e.code === 'KeyP')) { e.preventDefault(); pause(true); } else if (scene === 'map') { if (e.code === 'KeyE') echo(map.info().id); else if (e.code === 'KeyO') ui.options(applyOpt); else if (k) mapKey(k); } else if (scene === 'cine' && ['Escape', 'Enter', 'Space'].includes(e.code)) dir.skipping = true; };
  addEventListener('keyup', () => { dir.skipping = false; }); $('#skip').onpointerdown = () => { dir.skipping = true; }; addEventListener('pointerup', () => { dir.skipping = false; }); addEventListener('pointerdown', wake);
  $('#gl').addEventListener('click', e => { if (scene !== 'map' || ui.open) return; let b = -1, bd = 90; map.nodes.forEach((n, i) => { const q = r.project(n.x, n.y + 1.4), d = Math.hypot(q[0] * innerWidth - e.clientX, q[1] * innerHeight - e.clientY); if (d < bd) { bd = d; b = i; } }); if (b === map.sel) mapPlay(); else if (b >= 0) mapMove(b - map.sel); else mapMove(e.clientX > innerWidth / 2 ? 1 : -1); });
  input.on.pad = b => { if (wake() || busy) return; const k = { jump: 'ok', hum: 'back', up: 'up', down: 'down', left: 'left', right: 'right' }[b]; if (ui.open) { if (k) ui.menuKey(k); else if (b === 'start') ui.menuKey('back'); } else if (scene === 'map') { if (b === 'grap') echo(map.info().id); else if (k) mapKey(k); } else if (scene === 'play' && b === 'start') pause(true); else if (scene === 'cine' && b === 'start') { dir.skipping = true; setTimeout(() => { dir.skipping = false; }, 900); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { audio.c?.suspend(); if (scene === 'play' && !ui.open) pause(true); } else audio.c?.resume(); }); $('#gl').addEventListener('webglcontextlost', e => { e.preventDefault(); $('#bootmsg').textContent = 'The graphics card reset. Reload to carry on; your progress is saved.'; $('#boot').classList.remove('off'); });
  toTitle(); // a stage per world is prepared while the page is idle
  let k = 2; const pre = () => { if (scene === 'title' && k <= 5) { lstage(k++); setTimeout(pre, 350); } }; if (!dev) setTimeout(pre, 1500);
  // development handle, used by the screenshot rig and tests
  Object.assign(G, { ready: true, go: (s, a) => { if (s === 'title') toTitle(); if (s === 'map') toMap(a); if (s === 'play') startLevel(a); if (s === 'cine') cine(a, () => toMap()); }, frame, run: (n, inp) => { if (scene !== 'play' || !inp) for (let i = 0; i < n; i++) frame(1 / 60); else { const keep = input.sample; input.sample = () => { const q = { ...inp }; inp.jumpP = inp.dashP = inp.humP = inp.grapP = inp.flipP = false; return q; }; for (let i = 0; i < n; i++) frame(1 / 60); input.sample = keep; } }, tp: (x, y) => { const p = sim.p; p.x = x; p.y = y; p.vx = p.vy = 0; view.pim.init = false; view.cam.x = x; view.cam.y = y + 1.5; G.run(50, { x: 0, y: 0 }); }, replay: (route, stops) => { // steps a recorded route through the real play loop, rendering only near the stop
    const it = G.it ||= (function* () { for (const [x, y, n, j, a] of route) for (let i = 0; i < n; i++) yield { x, y, jump: !!j, jumpP: !!j && i === 0, dashP: a === 'dash' && i === 2, humP: (a === 'hum' || a === 'pound') && i === 3, grapP: a === 'grapple' && i === 1, flipP: a === 'flip' && i === 1, slow: a === 'slow', rew: a === 'rew' }; })(); const keep = input.sample; input.sample = () => it.next().value || { x: 0, y: 0 }; const N = stops; for (let i = 0; i < N; i++) { if (i > N - 8) frame(1 / 60); else { playFrame(1 / 60); r.discard(); } } input.sample = keep; const p = sim.p; return [sim.level.id, +p.x.toFixed(1), +p.y.toFixed(1), p.hp, p.anim, sim.done, scene, G.err || '']; }, seek: (shot, t) => { while (dir.i < shot) dir.next(); while (dir.S && dir.i === shot && dir.t < t - .3) { dir.frame(1 / 30); r.discard(); } while (dir.S && dir.i === shot && dir.t < t) frame(1 / 60); } }); Object.defineProperties(G, { scene: { get: () => scene }, mapv: { get: () => map } });
  $('#boot').classList.add('off'); last = performance.now(); if (!dev) requestAnimationFrame(loop);
}
requestAnimationFrame(() => setTimeout(() => { try { boot(); } catch (e) { console.error(e); $('#bootmsg').textContent = e.message + ' Try a current version of Chrome, Edge, Firefox or Safari.'; } }, 30));
void lerp;
