// Contact sheet of screenshots: node tools/sheet.mjs shots/dir out.jpg name1 name2 ...
import { open } from './shoot.mjs'; import { writeFileSync, rmSync } from 'node:fs';
const [dir, out, ...n] = process.argv.slice(2), cols = 2, rows = Math.ceil(n.length / cols);
writeFileSync(`${dir}/_${process.pid}.html`, `<body style="margin:0;background:#000;display:grid;grid-template-columns:1fr 1fr;gap:4px">${n.map(x => `<img style="width:100%" src="${x}.jpg">`).join('')}<script>addEventListener('load',()=>window.UNRUNG={ready:true})</script>`);
const b = await open({ w: 1600, h: rows * 454, url: `${dir}/_${process.pid}.html` }); await b.shot(`${dir}/${out}`); b.close(); rmSync(`${dir}/_${process.pid}.html`); setTimeout(() => process.exit(0), 900);
