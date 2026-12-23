// Boot, scene flow and the main loop.
import { Renderer } from './gfx/renderer.js';
import { Sim, DT } from './sim/sim.js';
import { getLevel, ORDER, WORLDS, nextLevel } from './levels/index.js';
import { LevelView } from './view/levelView.js';
import { MapView } from './view/mapView.js';
import { Input } from './core/input.js';
import { pulse } from './core/pulse.js';
import { Audio, RunRecorder, scaleOf, THEME } from './audio/audio.js';
import { UI, time } from './ui/ui.js';
import { save, persist, erase } from './core/save.js';
import { Director } from './cine/director.js';
import { echoLevel } from './levels/echo.js';
import { encode, decode, nameOf, MIN } from './levels/song.js';
import { Voice } from './audio/voice.js';
import { Pace } from './core/pace.js';
import { SingView } from './view/singView.js';
import { PealView } from './view/pealView.js';
import { CINE_AFTER } from './cine/scenes.js';
import { Stage } from './cine/stage.js';
import { clamp, damp, lerp, smooth, M } from './core/math.js';

const $ = s => document.querySelector(s), dev = new URLSearchParams(location.search).has('dev');
const G = window.UNRUNG = { ready: false, save }; const voice = G.voice = new Voice(); let r, input, ui, audio, dir, scene = 'boot', sim, view, map, sing, rec, acc = 0, last = 0, paused = false, busy = false, lead = null, listenT = 0, restored = 0, peal = null, held = 0;

function applyOpt(k) { const o = save.opts; if (k === 'quality' || !k) { const q = o.quality === 'auto' ? G.autoQ || (matchMedia('(pointer:coarse)').matches ? 'medium' : 'high') : o.quality; r.dyn = 1; if (r.qname !== q) { r.setQuality(q); lead = null; if (view) view.mapDirty = 1; if (r.stage) { const s = r.stage; r.stage = null; void s; } } } for (const v of ['master', 'music', 'sfx']) audio.setVol(v, o[v]); r.calm = !o.shake; if (view) { view.noShake = !o.shake; view.hushAmt = o.hush ? 1 : 0; } if (k === 'hum' && scene === 'play') humAlong(); }
async function go(f) { if (busy) return; busy = true; await ui.veil(true); try { await f(); } finally { await ui.veil(false); busy = false; } }

// ---- title: the camera visits each world in turn; its bell rings and the colour comes back ----
const L = { st: {}, w: 1, t: 0 };
const lstage = w => L.st[w] ||= new Stage(r, w, l => w === 1 ? l.ground(36).gap(44) : l.ground(80), { seed: w === 1 ? 9 : 40 + w });
function toTitle() { dropLevel(); map?.free(); map = null; scene = 'title'; ui.scene('title'); L.w = 1; L.t = 0; L.rung = 0; audio.layer = .5; audio.boss = 0; audio.play('title'); lstage(1); if (audio.c) titleMenu(); else { $('#press').textContent = input.last === 'touch' ? 'Touch to begin' : 'Press any key'; $('#press').hidden = false; } }
function titleMenu() { if (scene !== 'title' || ui.open) return; $('#press').hidden = true; const old = Object.keys(save.done).length || save.seen.opening; const items = [...(gift ? [{ t: `Walk “${nameOf(gift.notes)}”`, go: () => walk(gift) }] : []), { t: old ? 'Continue' : 'Start', go: begin }, { t: 'Sing a level', go: () => go(() => toSing()) }, ...(save.done['5-B'] ? [{ t: 'Ring your peal', go: () => go(toPeal) }] : []), ...(old ? [{ t: 'Watch the opening', go: () => go(() => cine('opening', toTitle)) }] : []), { t: 'Options', go: () => ui.options(applyOpt) }, { t: 'Controls', go: () => ui.controls() }]; ui.show({ light: true, back: false, cls: items.length > 5 ? 'many' : '', items }); }
let gift = null; // a song that arrived in the link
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
function toMap(id) { dropLevel(); dropTitle(); if (id) save.last = id; persist(); map?.free(); map = new MapView(r); map.all = G.all; scene = 'map'; ui.scene('map'); r.fx.fade = 0; audio.layer = .7; audio.boss = 0; audio.play('map'); audio.shade(); mapText(); }
function mapText() { const i = map.info(), op = map.open(map.sel), n = Object.values(save.done), m = n.reduce((a, d) => a + (d.motes?.length || 0), 0); $('#mapworld').textContent = i.world; $('#mapname').textContent = i.name; $('#mapinfo').textContent = i.d ? `Best ${time(i.d.time)}    Notes ${i.d.notes}/${i.L.noteTotal}${i.L.isBoss ? '' : `    Motes ${i.d.motes.length}/3`}` : ''; $('#mapcount').textContent = `${n.length}/20 bells    ${m}/45 motes`; $('#mapkeys').innerHTML = `<button data-m="play">${ui.key('Enter')} Play</button>${save.tunes[i.id] ? `<button data-m="echo">${ui.key('E', 'Y')} Echo</button>` : ''}<button data-m="sing">${ui.key('C', 'X')} Sing</button><button data-m="opt">${ui.key('O', 'Start')} Options</button><button data-m="back">${ui.key('Esc')} Title</button>`; void op; }
const mapPlay = () => { if (busy || !map?.open(map.sel)) return; audio.sfx({ t: 'uiGo' }); const id = map.info().id; go(() => startLevel(id)); };
const mapMove = d => { if (map?.move(d)) { audio.sfx({ t: 'ui' }); mapText(); } else audio.sfx({ t: 'uiNo' }); };

// ---- play ----
function dropLevel() { voice.stop(); if (input) input.touch.hum = false; if (sing) { sing.free(); sing = null; } if (peal) { peal.free(); peal = G.peal = null; } if (view) { view.free(); view = null; sim = null; ui.boss(null); } }
// An echo is a level grown from a saved melody. A worker proves it can be finished before it opens.
const echoKit = w => [...new Set([...getLevel(w + '-B').abilities, ...(w > 3 ? ['dash', 'grapple'] : [])])], echoes = {}; let prover = null;
const makeEcho = (src, seed) => echoes['E' + src] = echoLevel(src, getLevel(src).name, save.tunes[src], seed, echoKit(+src[0]));
function echo(src) {
  const notes = save.tunes[src]; if (!notes || busy) return; const key = JSON.stringify(notes).length + ':' + notes.map(n => n[1]).join(''), e = save.echo[src]; if (e?.key === key) { makeEcho(src, e.seed); go(() => startLevel('E' + src)); return; }
  prove(src, notes, 1, seed => { save.echo[src] = { key, seed }; persist(); makeEcho(src, seed); go(() => startLevel('E' + src)); });
}
function prove(src, notes, from, ok) {
  prover?.terminate(); const stop = () => { prover?.terminate(); prover = null; }, no = () => { stop(); ui.close(); audio.sfx({ t: 'uiNo' }); if (scene === 'title') titleMenu(); }; ui.show({ title: 'Ditto is learning it', cls: 'mid', back: stop, items: [{ t: 'Never mind', go: () => ui.back() }] });
  prover = new Worker(new URL('./sim/prove.js', import.meta.url), { type: 'module' }); prover.onmessage = ({ data }) => { if (data.seed < 0) return no(); stop(); ui.close(); ok(data.seed); }; prover.onerror = no;
  prover.postMessage({ src, notes, abilities: echoKit(+src[0]), from });
}

// ---- singing: the player's own tune, by voice or by hand, becomes a level that can be sent to a friend ----
const reached = w => w === 1 || !!save.done[`${w - 1}-B`] || !!G.all; let say = '';
function toSing(w) { dropLevel(); dropTitle(); map?.free(); map = null; scene = 'sing'; ui.scene('sing'); audio.stop(); audio.at(0); audio.shade(); w ||= save.song?.w || 1; if (!reached(w)) w = 1; r.fx.fade = 0; sing = G.sing = new SingView(r, w, scaleOf(w)); sing.load(save.song?.notes); say = ''; singText(); }
function singText() {
  const n = sing.n.length; $('#songname').textContent = n >= MIN ? nameOf(sing.tune()) : 'Sing to Ditto'; $('#songinfo').textContent = say || (voice.on ? 'Listening' : n >= MIN ? '' : n ? (n === MIN - 1 ? 'One more note' : `${MIN - n} more notes`) : 'Five notes or more make a level');
  const pad = input.last === 'pad', kb = q => `<kbd>${q}</kbd>`, K = (m, k, p, t, c = '') => `<button data-m="${m}" class="${c}">${input.last === 'touch' ? '' : kb(pad ? p : k)} ${t}</button>`;
  $('#songkeys').innerHTML = (navigator.mediaDevices ? K('voice', 'V', 'LB', voice.on ? 'Stop' : 'Use your voice', voice.on ? 'on' : '') : '') + (input.last === 'touch' ? '' : `<button>${pad ? kb('↑') + kb('↓') + kb('A') : kb('A') + ' to ' + kb('L')} Play</button>`) + K('undo', 'X', 'X', 'Take back', n ? '' : 'dim') + K('hear', 'Space', 'Y', 'Hear it', n ? '' : 'dim') + (reached(2) ? K('world', 'Tab', 'LT', WORLDS[sing.w - 1].name) : '') + K('walk', 'Enter', 'Start', 'Walk it', n >= MIN ? '' : 'dim') + K('back', 'Esc', 'B', 'Back');
}
const keepSong = () => { save.song = { w: sing.w, notes: sing.tune() }; persist(); };
function singNote(d) { if (voice.on) endVoice(); say = ''; if (sing.put(d)) { audio.chime(sing.w, d); keepSong(); } else audio.sfx({ t: 'uiNo' }); singText(); }
async function singVoice() {
  if (voice.on) return endVoice(); say = 'Waiting for the microphone'; singText(); const S = sing; try { await voice.start(audio.c, (t, m, rms) => { if (sing !== S) return; const e = S.heard(t, m, rms); if (e === 'note') singText(); if (e === 'done') endVoice(); }); if (sing !== S) { voice.stop(); return; } S.listen(); voice.record(); say = ''; } catch { say = 'No microphone here. The keys still play'; audio.sfx({ t: 'uiNo' }); } singText();
}
// Ditto repeats the player's own voice, quicker and higher, while the bells ring along
function endVoice() { const d = voice.take(), t0 = voice.t0 || 0, S = sing; S.hush(); voice.stop(); if (S.n.length) { keepSong(); if (d) { const k = 1.5; audio.repeat(d, k); S.play(S.n.map(q => (q.t - t0) / k), i => audio.chime(S.w, S.n[i].d, .12)); } } singText(); }
function singHear() { if (!sing.n.length) return; const b = sing.tune(); sing.play(b.map(q => .15 + q[0] * .4), i => audio.chime(sing.w, sing.n[i].d)); }
function singDo(k) {
  if (k === 'voice') singVoice(); else if (k === 'undo') { if (voice.on) endVoice(); if (sing.undo()) { audio.sfx({ t: 'uiBack' }); keepSong(); } singText(); } else if (k === 'hear') singHear(); else if (k === 'back') go(() => toMap()); else if (k === 'walk') { if (voice.on) endVoice(); if (sing.n.length < MIN) audio.sfx({ t: 'uiNo' }); else walk({ w: sing.w, seed: 1, notes: sing.tune() }); }
  else if (k === 'world') { let w = sing.w; do w = w % 5 + 1; while (!reached(w)); keepSong(); save.song.w = w; go(() => toSing(w)); }
}
function walk(s) {
  if (busy) return; const src = s.w + '-S'; prove(src, s.notes, s.seed, seed => { const song = { w: s.w, seed, notes: s.notes }, l = echoLevel(src, '', s.notes, seed, echoKit(s.w), true); l.id = 'S'; l.name = nameOf(s.notes); l.song = song; echoes.S = l; if (gift) { gift = null; history.replaceState(null, '', location.pathname + location.search); } go(() => startLevel('S')); });
}
// Hum with a real voice: any clear, held note counts as holding the button
function humAlong() { voice.stop(); input.touch.hum = false; if (save.opts.hum !== 'voice' || !sim.has.has('hum') && !sim.level.song) return; let on = 0, S = sim; voice.start(audio.c, (t, m, rms) => { if (sim !== S) return; on = m !== null && rms > .022 ? on + 1 : 0; input.touch.hum = on > 2 && !paused; }).catch(() => { save.opts.hum = 'key'; persist(); }); }
function startLevel(id) { dropTitle(); map?.free(); map = null; dropLevel(); const lv = echoes[id] || getLevel(id), o = save.opts; if (id !== 'S') save.last = id.replace('E', ''); persist(); sim = new Sim(lv, { hp: o.hearts === 'gentle' ? 8 : 4, assist: o.hearts === 'safe' }); view = new LevelView(r, sim); view.noShake = !o.shake; view.hushAmt = o.hush ? 1 : 0; rec = new RunRecorder(); for (const e of sim.of('mote')) if (save.done[id]?.motes?.includes(e.i)) { e.got = 1; sim.motes++; } scene = 'play'; paused = false; acc = 0; r.fx.fade = 0; ui.scene('play'); ui.level(lv, WORLDS[lv.world - 1].name); ui.touchFor(sim.has); audio.boss = 0; audio.layer = .3; restored = 0; audio.play(String(lv.world)); G.sim = sim; G.view = view; G.won = 0; if (o.hum === 'voice' && audio.c) humAlong(); }
function onEvent(e) {
  view.handle(e); audio.sfx(e, sim); if (['jump', 'note', 'hum', 'dash', 'land', 'bounce', 'flip', 'grapple'].includes(e.t) && e.y !== undefined) rec.hit(sim.t, e.y);
  switch (e.t) { case 'talk': ui.talk(e.lines, audio); break; case 'ability': if (e.a === 'hum' && save.opts.hum === 'voice') humAlong(); ui.gift(e.a); ui.touchFor(sim.has); restored += .2; break; case 'check': restored += .22; break; case 'bell': restored += .06; break; case 'bossIntro': ui.boss(e); audio.boss = 1; audio.sfx({ t: 'roar' }, sim); break; case 'bossDie': audio.boss = 0; restored = .9; break; case 'goal': G.won = 1; audio.layer = 1; break; }
}
function finishEcho() {
  if (sim.level.song) return finishSong();
  const src = sim.level.id.slice(1), e = save.echo[src], best = e.best && e.best < sim.t; if (!best) e.best = sim.t; persist(); G.fin = src; scene = 'complete';
  ui.complete(sim.level, [['Time', time(sim.t)], ['Best', time(e.best)], ['Notes', `${sim.notes}/${sim.level.noteTotal}`], ['Falls', sim.deaths]], save.tunes[src], [{ t: 'Back to the map', go: () => go(() => toMap(src)) }, { t: 'Again', go: () => go(() => startLevel('E' + src)) }, { t: 'Hear it', go: hear }]); hear();
}
function finishSong() {
  const s = sim.level.song, code = encode(s), old = save.songs[code]; if (!old || sim.t < old) { const k = Object.keys(save.songs); if (!old && k.length > 40) delete save.songs[k[0]]; save.songs[code] = +sim.t.toFixed(2); } persist(); G.fin = null; scene = 'complete';
  const link = { t: 'Send it to a friend', go: async () => { const url = `${location.origin}${location.pathname}#${code}`; try { await navigator.clipboard.writeText(url); link.t = 'Link copied'; } catch { link.t = url; } ui.redraw(); } };
  ui.complete(sim.level, [['Time', time(sim.t)], ['Best', time(save.songs[code])], ['Notes', `${sim.notes}/${sim.level.noteTotal}`], ['Falls', sim.deaths]], s.notes, [{ t: 'Sing another', go: () => go(() => toSing(s.w)) }, link, { t: 'Again', go: () => go(() => startLevel('S')) }, { t: 'Hear it', go: () => hearSong(s) }, { t: 'Back to the map', go: () => go(() => toMap()) }]); hearSong(s);
}
const hearSong = s => { audio.melody(s.notes, { world: s.w, delay: .5, band: true }); ui.playTune(s.notes, .5); };
function finishLevel() {
  if (sim.level.isEcho) return finishEcho(); const id = sim.level.id, notes = rec.finish(), old = save.done[id], motes = [...new Set([...(old?.motes || []), ...sim.of('mote').filter(m => m.got).map(m => m.i)])]; const first = !old; save.done[id] = { time: Math.min(old?.time ?? 1e9, sim.t), notes: Math.max(old?.notes || 0, sim.notes), motes }; save.tunes[id] = notes; persist(); G.first = first; G.fin = id; scene = 'complete';
  const acts = [{ t: 'Onward', go: onward }, { t: 'Again', go: () => { const id = G.fin; go(() => startLevel(id)); } }, { t: 'Hear it', go: hear }, ...(CINE_AFTER[id] ? [] : [{ t: 'Walk it', go: () => echo(id) }])];
  ui.complete(sim.level, [['Time', time(sim.t)], ['Notes', `${sim.notes}/${sim.level.noteTotal}`], ...(sim.level.isBoss ? [] : [['Motes', `${motes.length}/3`]]), ['Falls', sim.deaths]], notes, acts); hear();
}
const hear = () => { const n = save.tunes[G.fin]; audio.melody(n, { world: +G.fin[0], delay: .5, band: true }); ui.playTune(n, .5); };
function playFrame(dt) {
  if (!paused) {
    if (view.hitStop > 0) view.hitStop -= dt; else { acc = Math.min(acc + dt, .1); while (acc >= DT) { acc -= DT; for (const e of sim.ents) { e.lx = e.x; e.ly = e.y; } const p = sim.p; p.lx = p.x; p.ly = p.y; sim.step(scene === 'play' ? input.sample() : undefined); if (sim.p !== p && !sim.rewinding && Math.hypot(sim.p.x - p.x, sim.p.y - p.y) < 2) { sim.p.lx = p.x; sim.p.ly = p.y; } for (const e of sim.events.splice(0)) onEvent(e); } }
    view.fdt = dt; view.update(dt, clamp(acc / DT)); if (scene === 'play') ui.hud(sim, view, dt); if (G.won) { G.won += dt; if (G.won > 4.4 && scene === 'play') finishLevel(); } listenT -= dt; if (listenT < 0) { listenT = .15; audio.listen(sim); const prog = sim.p.x / sim.level.w; audio.layer = damp(audio.layer, clamp(.32 + restored + prog * .3), 1.5, .15); }
    if (sim.p.anim === 'run' && sim.p.ground) { G.stepT = (G.stepT || 0) - dt; if (G.stepT <= 0) { G.stepT = .145; audio.sfx({ t: 'step' }, sim); } }
  } else view.fdt = 0;
  return view.draw(clamp(acc / DT));
}
function pause(on) { if (scene !== 'play' || G.won || busy) return; paused = on; if (on) { audio.shade(500); const id = sim.level.id; ui.show({ title: 'Paused', cls: 'mid', back: () => pause(false), items: [{ t: 'Resume', go: () => ui.back() }, { t: 'Restart', go: () => go(() => startLevel(id)) }, { t: 'Options', go: () => ui.options(applyOpt) }, sim.level.song ? { t: 'Back to the stave', go: () => go(() => toSing(sim.level.song.w)) } : { t: 'Leave for the map', go: () => go(() => toMap(id.replace('E', ''))) }] }); } else input.hit.clear(); }

// ---- cutscenes ----
function cine(id, after) { dropLevel(); dropTitle(); map?.free(); map = null; scene = 'cine'; ui.scene('cine'); dir.play(id, () => { save.seen[id] = 1; persist(); go(after); }, ORDER.map(k => save.tunes[k]).filter(Boolean)); }
function onward() { const id = G.fin, c = CINE_AFTER[id], nx = nextLevel(id); go(() => { const then = () => { if (id === '5-B') toPeal(); else toMap(nx || id); }; if (c) cine(c, then); else then(); }); }
// ---- the finale: the twenty melodies this player made on the way here, rung in order ----
function toPeal() {
  dropLevel(); dropTitle(); map?.free(); map = null; scene = 'peal'; held = 0; ui.scene('peal'); audio.stop(); audio.slow = 1; audio.shade();
  peal = G.peal = new PealView(r, save, { chords: w => audio.chords(w), start: (w, n, bpm) => audio.peal(w, n, bpm), clock: () => audio.clock(), say: (name, line, t) => ui.roll(name, line, t && time(t)), title: () => ui.card(true), rung: () => { $('#card').className = 'rung'; audio.home(); }, end: theEnd,
    theme: () => { audio.stop(); audio.melody(THEME, { world: 1, bpm: 92.3, delay: 1, vol: .34, band: [[0, 0, 4], [4, 2, 4], [8, 5, 4], [12, 4, 4]] }); } });
}
function pealFrame(dt) { if (dir.skipping && !ui.open) { held += dt; if (held > .7) { held = 0; dir.skipping = false; peal.skip(); } } else held = Math.max(0, held - dt * 2); ui.skip(clamp(held / .7)); return peal.frame(dt); }
function theEnd() {
  const d = ORDER.map(k => save.done[k]).filter(Boolean), sum = f => d.reduce((a, q) => a + f(q), 0); $('#skip').hidden = true; $('#card').className = 'rung up';
  ui.show({ light: true, back: false, cls: 'mid low', body: `<div id="stats"><p>Bells <span>${d.length}/20</span></p><p>Motes <span>${sum(q => q.motes.length)}/45</span></p><p>Time <span>${time(sum(q => q.time))}</span></p></div>`, items: [{ t: 'Back to the map', go: () => go(() => toMap('5-B')) }, { t: 'Ring it again', go: () => go(toPeal) }] });
}
function begin() { if (save.seen.opening) go(() => toMap()); else go(() => cine('opening', () => startLevel('1-1'))); }

// ---- loop ----
const pace = G.pace = new Pace(), QS = ['low', 'medium', 'high', 'ultra'];
function cheaper() { const i = QS.indexOf(r.qname); if ((r.dyn || 1) > .75) r.dyn = (r.dyn || 1) * .87; else if (i > 0) { G.autoQ = QS[i - 1]; r.dyn = 1; r.setQuality(G.autoQ); if (view) view.mapDirty = 1; r.stage = null; } }
function frame(dt) { let f = null; if (scene === 'title') f = titleFrame(dt); else if (scene === 'map') f = map.frame(dt); else if (scene === 'sing') f = sing.frame(dt); else if (scene === 'play' || scene === 'complete') f = playFrame(dt); else if (scene === 'cine') f = dir.frame(dt); else if (scene === 'peal') f = pealFrame(dt); if (f) r.render(f.cam, f.env, f.statics, f.o); }
function loop(now) {
  requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; if (document.hidden || r.gl.isContextLost()) return; input.pollPad(); const dt = clamp(raw, .001, .05);
  const want = save.opts.quality === 'auto' && !busy && !paused ? pace.frame(raw * 1000) : 0, t = performance.now(); if (want > 0) for (let i = 0; i < want; i++) cheaper();
  pulse.tick(dt, audio.beat(), audio.bpm, .35 + audio.layer * .75);
  try { frame(dt); } catch (e) { console.error(e); G.err = String(e.stack || e); } if (want === 'time') { const js = performance.now() - t; r.probe(gpu => pace.timed(js + gpu)); }
}

async function boot() {
  const t0 = performance.now(), T = G.bootT = {}, mark = k => { T[k] = Math.round(performance.now() - t0); };
  r = G.r = new Renderer($('#gl')); mark('started'); await r.ready(() => new Promise(f => setTimeout(f, 8))); mark('shaders'); input = G.input = new Input(); audio = G.audio = new Audio(); audio.small = matchMedia('(pointer:coarse)').matches; audio.build(); ui = G.ui = new UI(input); dir = G.dir = new Director(r, audio, ui); Object.assign(audio.vol, { master: save.opts.master, music: save.opts.music, sfx: save.opts.sfx }); applyOpt();
  ui.sound = t => audio.sfx({ t }); ui.onErase = () => { erase(); go(toTitle); }; $('#pausebtn').onclick = () => pause(true); $('#mapkeys').onclick = e => { const k = e.target.closest('button')?.dataset.m; if (k === 'play') mapPlay(); if (k === 'echo') echo(map.info().id); if (k === 'sing') go(() => toSing()); if (k === 'opt') ui.options(applyOpt); if (k === 'back') go(toTitle); };
  $('#songkeys').onclick = e => { const k = e.target.closest('button')?.dataset.m; if (k && !busy) singDo(k); }; const inLink = () => { gift = decode(location.hash.slice(1)); if (scene === 'title' && ui.open) { ui.close(); titleMenu(); } }; addEventListener('hashchange', inLink);
  const PIANO = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote', 'Backslash'], DIGIT = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'], SINGKEY = { KeyV: 'voice', KeyX: 'undo', Backspace: 'undo', Space: 'hear', Tab: 'world', Enter: 'walk', Escape: 'back' };
  const wake = () => { if (audio.c) audio.c.resume(); else audio.start(); if (scene === 'title' && !ui.open && !busy) { audio.sfx({ t: 'uiGo' }); titleMenu(); return true; } };
  const NAV = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Enter: 'ok', Space: 'ok', KeyZ: 'ok', Escape: 'back', Backspace: 'back' };
  const mapKey = k => { if (k === 'right') mapMove(1); else if (k === 'left') mapMove(-1); else if (k === 'up') mapMove(4); else if (k === 'down') mapMove(-4); else if (k === 'ok') mapPlay(); else if (k === 'back') go(toTitle); };
  input.on.key = e => { if (['MetaLeft', 'MetaRight', 'ControlLeft', 'AltLeft'].includes(e.code)) return; if (wake() || busy) return; const k = NAV[e.code]; if (ui.open) { if (k) { e.preventDefault(); ui.menuKey(k); } } else if (scene === 'play' && (e.code === 'Escape' || e.code === 'KeyP')) { e.preventDefault(); pause(true); } else if (scene === 'sing') { const d = Math.max(PIANO.indexOf(e.code), DIGIT.indexOf(e.code)); if (d >= 0) singNote(d); else if (SINGKEY[e.code]) { e.preventDefault(); singDo(SINGKEY[e.code]); } } else if (scene === 'map') { if (e.code === 'KeyE') echo(map.info().id); else if (e.code === 'KeyC') go(() => toSing()); else if (e.code === 'KeyO') ui.options(applyOpt); else if (k) mapKey(k); } else if ((scene === 'cine' || scene === 'peal') && ['Escape', 'Enter', 'Space'].includes(e.code)) dir.skipping = true; };
  addEventListener('keyup', () => { dir.skipping = false; }); $('#skip').onpointerdown = () => { dir.skipping = true; }; addEventListener('pointerup', () => { dir.skipping = false; }); addEventListener('pointerdown', wake);
  $('#gl').addEventListener('pointerdown', e => { if (scene === 'sing' && !ui.open && !busy) { if (e.pointerType === 'touch') input.last = 'touch'; singNote(clamp(sing.degAt(e.clientX, e.clientY), 0, 11)); } }); $('#gl').addEventListener('pointermove', e => { if (scene === 'sing' && r.vp) sing.cur = clamp(sing.degAt(e.clientX, e.clientY), 0, 11); });
  $('#gl').addEventListener('click', e => { if (scene !== 'map' || ui.open) return; let b = -1, bd = 90; map.nodes.forEach((n, i) => { const q = r.project(n.x, n.y + 1.4), d = Math.hypot(q[0] * innerWidth - e.clientX, q[1] * innerHeight - e.clientY); if (d < bd) { bd = d; b = i; } }); if (b === map.sel) mapPlay(); else if (b >= 0) mapMove(b - map.sel); else mapMove(e.clientX > innerWidth / 2 ? 1 : -1); });
  input.on.pad = b => { if (wake() || busy) return; const k = { jump: 'ok', hum: 'back', up: 'up', down: 'down', left: 'left', right: 'right' }[b]; if (ui.open) { if (k) ui.menuKey(k); else if (b === 'start') ui.menuKey('back'); } else if (scene === 'sing') { if (b === 'up' || b === 'down') { sing.cur = clamp(sing.cur + (b === 'up' ? 1 : -1), 0, 11); audio.chime(sing.w, sing.cur, .1); } else if (b === 'jump') singNote(sing.cur); else { const q = { dash: 'undo', grap: 'hear', flip: 'voice', slow: 'world', start: 'walk', hum: 'back' }[b]; if (q) singDo(q); } } else if (scene === 'map') { if (b === 'grap') echo(map.info().id); else if (b === 'dash') go(() => toSing()); else if (b === 'start') ui.options(applyOpt); else if (k) mapKey(k); } else if (scene === 'play' && b === 'start') pause(true); else if ((scene === 'cine' || scene === 'peal') && b === 'start') { dir.skipping = true; setTimeout(() => { dir.skipping = false; }, 900); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { audio.c?.suspend(); if (scene === 'play' && !ui.open) pause(true); } else audio.c?.resume(); }); $('#gl').addEventListener('webglcontextlost', e => { e.preventDefault(); $('#bootmsg').textContent = 'The graphics card reset. Reload to carry on; your progress is saved.'; $('#boot').classList.remove('off'); });
  gift = decode(location.hash.slice(1)); toTitle(); // a stage per world is prepared while the page is idle
  let k = 2; const pre = () => { if (scene === 'title' && k <= 5) { lstage(k++); setTimeout(pre, 350); } }; if (!dev) setTimeout(pre, 1500);
  // development handle, used by the screenshot rig and tests
  Object.assign(G, { ready: true, pulse, go: (s, a) => { if (s === 'title') toTitle(); if (s === 'map') toMap(a); if (s === 'play') startLevel(a); if (s === 'cine') cine(a, () => toMap()); if (s === 'sing') toSing(a); if (s === 'peal') toPeal(); }, frame, run: (n, inp) => { if (scene !== 'play' || !inp) for (let i = 0; i < n; i++) frame(1 / 60); else { const keep = input.sample; input.sample = () => { const q = { ...inp }; inp.jumpP = inp.dashP = inp.humP = inp.grapP = inp.flipP = false; return q; }; for (let i = 0; i < n; i++) frame(1 / 60); input.sample = keep; } }, tp: (x, y) => { const p = sim.p; p.x = x; p.y = y; p.vx = p.vy = 0; view.pim.init = false; view.cam.x = x; view.cam.y = y + 1.5; G.run(50, { x: 0, y: 0 }); }, replay: (route, stops) => { // steps a recorded route through the real play loop, rendering only near the stop
    const it = G.it ||= (function* () { for (const [x, y, n, j, a] of route) { for (let i = 0; i < n; i++) yield { x, y, jump: !!j, jumpP: !!j && i === 0, dashP: a === 'dash' && i === 2, humP: (a === 'hum' || a === 'pound') && i === 3, grapP: a === 'grapple' && i === 1, flipP: a === 'flip' && i === 1, slow: a === 'slow', rew: a === 'rew' }; if (sim.rewinding) yield { x: 0, y: 0 }; } })(); const keep = input.sample; input.sample = () => it.next().value || { x: 0, y: 0 }; const N = stops; for (let i = 0; i < N; i++) { if (i > N - 8) frame(1 / 60); else { playFrame(1 / 60); r.discard(); } } input.sample = keep; const p = sim.p; return [sim.level.id, +p.x.toFixed(1), +p.y.toFixed(1), p.hp, p.anim, sim.done, scene, G.err || '']; }, seek: (shot, t) => { while (dir.i < shot) dir.next(); while (dir.S && dir.i === shot && dir.t < t - .3) { dir.frame(1 / 30); r.discard(); } while (dir.S && dir.i === shot && dir.t < t) frame(1 / 60); } }); Object.defineProperties(G, { scene: { get: () => scene }, mapv: { get: () => map } });
  mark('title'); $('#boot').classList.add('off'); last = performance.now(); if (!dev) requestAnimationFrame(loop);
}
requestAnimationFrame(() => setTimeout(() => boot().catch(e => { console.error(e); $('#bootmsg').textContent = e.message + ' Try a current version of Chrome, Edge, Firefox or Safari.'; }), 30));
void lerp;
