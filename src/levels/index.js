import { w1 } from './world1.js'; import { w2 } from './world2.js'; import { w3 } from './world3.js'; import { w4 } from './world4.js'; import { w5 } from './world5.js';
export const WORLDS = [
  { id: 1, name: 'Foundling Wood', law: 'Growth', levels: w1, line: 'Where every seed waits for permission' },
  { id: 2, name: 'Drowned Canticle', law: 'Tide', levels: w2, line: 'A choir that sank without finishing' },
  { id: 3, name: 'The Cinderworks', law: 'Fire', levels: w3, line: 'It still burns. It has forgotten why' },
  { id: 4, name: 'Weightless Orrery', law: 'Weight', levels: w4, line: 'Down is only an opinion here' },
  { id: 5, name: 'The Stopped Hour', law: 'Time', levels: w5, line: 'One minute to midnight, for eleven years' },
];
const cache = {};
export const getLevel = id => cache[id] ||= WORLDS[id[0] - 1].levels[id[2] === 'B' ? 3 : id[2] - 1]();
export const ORDER = WORLDS.flatMap(w => ['1', '2', '3', 'B'].map(n => `${w.id}-${n}`));
export const nextLevel = id => ORDER[ORDER.indexOf(id) + 1] || null;
