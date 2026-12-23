// Builds the band away from the picture. Answers requests for rooms and places in between pieces.
import { forge, room, place } from './forge.js';
const send = z => postMessage(z, z.ch.map(c => c.buffer)), gap = new MessageChannel(); let next; gap.port1.onmessage = () => next(); const breathe = () => new Promise(f => { next = f; gap.port2.postMessage(0); });
onmessage = ({ data }) => { if (data.rooms) for (const n of ['hall', 'room']) send({ room: n, ch: room(n, data.rooms, data.small), rate: data.rooms }); if (data.place) send({ place: data.place, ...place(data.place) }); };
for (const z of forge()) { send(z); await breathe(); } postMessage({ done: true });
