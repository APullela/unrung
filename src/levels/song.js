// A song is a world, a seed and a tune. It travels as a short code that fits in a link, and the same code always grows
// the same level. Codes come from other people, so anything that does not fit the pattern exactly is refused.
import { clamp } from '../core/math.js';
const P = 'abcdefghijkl';
export const MIN = 5, MAX = 20;
export const encode = ({ w, seed, notes }) => `${w}${seed.toString(36)}-` + notes.map(([b, d], i) => P[d] + (i < notes.length - 1 ? clamp(Math.round((notes[i + 1][0] - b) * 2), 1, 4) : '')).join('');
export function decode(code) {
  const m = /^([1-5])([0-9a-z]{1,2})-((?:[a-l][1-4]){4,19}[a-l])$/.exec(code || ''); if (!m) return null; let b = 0;
  const notes = m[3].match(/[a-l][1-4]?/g).map(q => { const n = [b, P.indexOf(q[0])]; b += (+q[1] || 2) / 2; return n; }); return { w: +m[1], seed: parseInt(m[2], 36) || 1, notes };
}
const HOW = ['Crooked', 'Sleepy', 'Brass', 'Little', 'Wandering', 'Stubborn', 'Moonlit', 'Hollow', 'Merry', 'Salted', 'Borrowed', 'Unlikely', 'Patient', 'Barefoot', 'Second', 'Lopsided'];
const WHAT = ['Kettle', 'Lantern', 'Goose', 'Staircase', 'Umbrella', 'Orchard', 'Button', 'Ferry', 'Candle', 'Whistle', 'Acorn', 'Postman', 'Teapot', 'Harbour', 'Hedgehog', 'Clockmaker'];
// Every tune has its own name, worked out from its notes
export function nameOf(notes) { let h = 7; notes.forEach(([b, d], i) => { h = (h * 33 + d * 5 + Math.round((b - (notes[i - 1]?.[0] ?? 0)) * 2)) >>> 0; }); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995) >>> 0; return `The ${HOW[(h >>> 4) & 15]} ${WHAT[(h >>> 11) & 15]}`; }
