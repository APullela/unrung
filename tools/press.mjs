// Makes the pictures used by the README and link previews, from the real game: node tools/press.mjs [name ...]
import { open } from './shoot.mjs'; import { readFileSync, writeFileSync, statSync } from 'node:fs';
const want = process.argv.slice(2), on = n => !want.length || want.includes(n), route = id => JSON.parse(readFileSync(`tests/routes/${id}.json`));
const total = id => route(id).reduce((a, m) => a + m[2], 0), kb = f => (statSync(f).size / 1024).toFixed(0) + ' KB';
const go = (id, at) => `UNRUNG.it=null;UNRUNG.go('play','${id}');UNRUNG.replay(${JSON.stringify(route(id))},${Math.floor(total(id) * at)});`;
const quiet = `for(const s of ['#hint','#cap','#level','#gift'])document.querySelector(s).style.display='none';`;

// An animated WebP is single WebP frames in one RIFF file, so the browser does the encoding and this only does the boxing.
function animate(frames, w, h, ms) {
  const u24 = v => Buffer.from([v & 255, v >> 8 & 255, v >> 16 & 255]), chunk = (id, d) => { const s = Buffer.alloc(8); s.write(id, 0); s.writeUInt32LE(d.length, 4); return Buffer.concat([s, d, Buffer.alloc(d.length & 1)]); };
  const body = f => { let o = 12; while (o < f.length) { const id = f.toString('latin1', o, o + 4), n = f.readUInt32LE(o + 4); if (id === 'VP8 ' || id === 'VP8L') return f.subarray(o, o + 8 + n + (n & 1)); o += 8 + n + (n & 1); } throw new Error('no image data'); };
  const parts = [chunk('VP8X', Buffer.concat([Buffer.from([2, 0, 0, 0]), u24(w - 1), u24(h - 1)])), chunk('ANIM', Buffer.from([0, 0, 0, 0, 0, 0])), ...frames.map(f => chunk('ANMF', Buffer.concat([u24(0), u24(0), u24(w - 1), u24(h - 1), u24(ms), Buffer.from([2]), body(f)])))];
  const d = Buffer.concat([Buffer.from('WEBP'), ...parts]), head = Buffer.alloc(8); head.write('RIFF', 0); head.writeUInt32LE(d.length, 4); return Buffer.concat([head, d]);
}
async function film(b, file, n, step, w, h, q = .72, ms = 50) {
  await b.ev(`window.__c=Object.assign(document.createElement('canvas'),{width:${w},height:${h}});window.__g=async()=>{const x=__c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(document.querySelector('#gl'),0,0,${w},${h});return __c.toDataURL('image/webp',${q}).split(',')[1]};return 1`);
  const f = []; for (let i = 0; i < n; i++) f.push(Buffer.from(await b.ev(`${step(i)};return await __g()`), 'base64')); writeFileSync(file, animate(f, w, h, ms)); console.log(file, n, 'frames', kb(file));
}
const b = await open({ w: 1600, h: 900 }); await b.ev(`UNRUNG.r.setQuality('ultra');return 1`); await b.sleep(400);
const still = async (n, e) => { if (!on(n)) return; await b.ev(e + ';return UNRUNG.err||""'); await b.sleep(120); await b.shot(`media/${n}.jpg`); console.log(`media/${n}.jpg`, kb(`media/${n}.jpg`)); };
const WORLDS = [['wood', '1-2', .7], ['canticle', '2-2', .32], ['cinderworks', '3-B', .5], ['orrery', '4-B', .35], ['hour', '5-2', .7]];
for (const [n, id, at] of WORLDS) await still(n, go(id, at) + quiet);
if (on('ring')) { // the first bell of the first level, exactly as it plays
  const R = JSON.stringify(route('1-1')), start = `UNRUNG.it=null;UNRUNG.go('play','1-1');`, n = await b.ev(`${start}let n=0;while(n<9000&&!UNRUNG.sim.ents.some(e=>e.type==='check'&&e.rung)){UNRUNG.replay(${R},5);n+=5}return n`);
  await b.ev(`${start}${quiet}UNRUNG.replay(${R},${n - 66});return 1`); await film(b, 'media/ring.webp', 72, () => `UNRUNG.replay(${R},3)`, 800, 450);
}
await still('sing', `UNRUNG.audio.start();UNRUNG.go('sing',1);UNRUNG.run(30);for(const d of [2,4,6,4,7,9,7,6,4,2]){UNRUNG.sing.put(d);UNRUNG.run(16)}document.querySelector('#songname').textContent='The Barefoot Whistle';document.querySelector('#songinfo').textContent='Listening';UNRUNG.run(6)`);
b.close();
if (on('card')) { const c = await open({ w: 1200, h: 630 }); await c.ev(`UNRUNG.r.setQuality('ultra');UNRUNG.go('title');UNRUNG.run(300);document.querySelector('#menu').style.display='none';document.querySelector('#press').style.display='none';document.querySelector('#shade').style.display='none';return 1`); await c.sleep(1800); await c.shot('media/card.jpg'); console.log('media/card.jpg', kb('media/card.jpg')); c.close(); }
if (on('logo')) { // the title in the game's own lettering, on nothing
  const c = await open({ w: 1500, h: 470 }); await c.ev(`document.body.innerHTML='<div id="logo" style="--u:26px;left:36px;top:24px;font-size:420px">'+document.querySelector('#logo').innerHTML+'</div>';for(const q of [document.documentElement,document.body])q.style.background='transparent';document.head.append(Object.assign(document.createElement('style'),{textContent:'#logo *,#logo *::before,#logo *::after{animation:none!important}#logo b{text-shadow:'+[...Array(20)].flatMap((q,i)=>[0,.03,.06].map(d=>(Math.cos(i*.314)*.034).toFixed(4)+'em '+(Math.sin(i*.314)*.034+d).toFixed(4)+'em 0 #0d0b12')).join(',')+'}'}));await document.fonts.ready;return 1`);
  await c.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } }); await c.sleep(300); await c.shot('media/logo.png'); console.log('media/logo.png', kb('media/logo.png')); c.close();
}
setTimeout(() => process.exit(0), 900);
