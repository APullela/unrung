import { Renderer } from './gfx/renderer.js';
import { Sim } from './sim/sim.js';
import { getLevel } from './levels/index.js';
import { LevelView } from './view/levelView.js';
import { Input } from './core/input.js';
const U = window.UNRUNG = { ready: false }; const r = U.r = new Renderer(document.getElementById('gl')); const input = new Input();
U.load = id => { U.view?.free(); U.sim = new Sim(getLevel(id)); U.view = new LevelView(r, U.sim); };
U.frame = (dt, inp) => { const s = U.sim, v = U.view; for (const e of s.ents) { e.lx = e.x; e.ly = e.y; } s.p.lx = s.p.x; s.p.ly = s.p.y; s.step(inp || input.sample()); for (const e of s.events.splice(0)) v.handle(e); v.update(dt, 1); const f = v.draw(1); r.render(f.cam, f.env, f.statics, f.o); };
U.run = (n, inp) => { for (let i = 0; i < n; i++) U.frame(1 / 60, inp); };
U.tp = (x, y) => { const p = U.sim.p; p.x = x; p.y = y; p.vx = p.vy = 0; U.view.pim.init = false; U.view.cam.x = x; U.view.cam.y = y + 1.5; U.run(50, { x: 0, y: 0 }); };
U.load('1-1'); U.ready = true; if (!location.search.includes('dev')) { const loop = () => { U.frame(1 / 60); requestAnimationFrame(loop); }; loop(); }
