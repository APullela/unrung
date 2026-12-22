// Worker: tries takes on an echo until one is proven finishable, so the main thread never waits.
import { echoLevel } from '../levels/echo.js';
import { solve } from './solver.js';
// The bot gets only the simple moves: if it can finish with those, a player who knows more can too.
const SIMPLE = ['hum', 'climb', 'double', 'dash', 'grapple'];
onmessage = ({ data: { src, name, notes, abilities, from } }) => {
  for (let seed = from; seed < from + 40; seed++) { const r = solve(echoLevel(src, name, notes, seed, abilities.filter(a => SIMPLE.includes(a))), { time: 2.5 }); if (r.ok) { postMessage({ seed, par: r.t }); return; } }
  postMessage({ seed: -1 });
};
