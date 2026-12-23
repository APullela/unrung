// WebGL2 renderer: shadowed HDR forward pass, refraction pass, 2D light simulation, post chain.
import { pulse } from '../core/pulse.js';
import { M, V, clamp } from '../core/math.js';
import * as S from './shaders.js';

const FLOATS = 20; // per instance: 3 rows, tint, extra
export const QUALITY = {
  low: { px: 0.75, scale: .6, msaa: 0, shadow: 1024, ssao: 0, dof: 0, gi: [256, 144], casc: 4, rays: 0 },
  medium: { px: 1.35, scale: .8, msaa: 0, shadow: 1536, ssao: 1, dof: 0, gi: [384, 216], casc: 5, rays: 1 },
  high: { px: 2.1, scale: 1, msaa: 2, shadow: 2048, ssao: 1, dof: 1, gi: [512, 288], casc: 5, rays: 1 },
  ultra: { px: 3.7, scale: 1, msaa: 4, shadow: 4096, ssao: 1, dof: 1, gi: [768, 432], casc: 6, rays: 1 },
};

export class Renderer {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('This game needs WebGL 2.');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('This game needs floating point render targets.');
    gl.getExtension('OES_texture_float_linear');
    this.canvas = canvas; this.P = {}; this.empty = gl.createVertexArray(); gl.bindVertexArray(this.empty); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(4), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 1, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); this.batches = new Map(); this.parts = new Float32Array(12 * 9000); this.nParts = 0;
    const p = (n, v, f) => this.P[n] = this.program(v, f, n);
    p('surf', S.surfVS(), S.surfFS); p('depth', S.surfVS(1), S.depthFS); p('surfD', S.surfVS(), S.surfDisFS); p('depthD', S.surfVS(1), S.depthDisFS); p('sky', S.skyVS, S.skyFS); p('water', S.waterVS, S.waterFS); p('part', S.partVS, S.partFS);
    p('emit', S.emitVS, S.emitFS); for (const n of ['occ', 'rc', 'wave', 'ssao', 'blur', 'down', 'up', 'rays', 'dof', 'comp', 'fxaa']) p(n, S.FSQ, S[n + 'FS']);
    this.partBuf = gl.createBuffer(); this.partVAO = this.quadVAO(this.partBuf, 3); this.emitBuf = gl.createBuffer(); this.emitVAO = this.quadVAO(this.emitBuf, 2);
    this.white = this.tex(1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255])); this.black = this.tex(1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    this.lights = []; this.waveSrc = []; this.shocks = []; this.cols = []; this.waters = []; this.time = 0; this.gir = [0, 0, 48, 27]; this.stats = {};
    this.fx = { hush: 0, fade: 0, fadeC: [0, 0, 0], ab: 0, vig: .45, mist: .3, sat: 1, flash: 0, slow: 0, rew: 0, exp: 1, dof: [22, 7, 2.2], gi: 1 };
    this.setQuality('high');
  }
  // Only starts the work. Asking a program how it went makes the browser wait for it, so all of them are started first and asked later.
  program(vs, fs, name) {
    const gl = this.gl, pr = gl.createProgram(), sh = []; for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(pr, s); sh.push(s); } gl.linkProgram(pr); return { pr, sh, name, u: null };
  }
  async ready(breathe) {
    const gl = this.gl, x = gl.getExtension('KHR_parallel_shader_compile'), all = Object.values(this.P); if (x) while (!gl.isContextLost() && all.some(p => !gl.getProgramParameter(p.pr, x.COMPLETION_STATUS_KHR))) await breathe();
    let t = performance.now(); for (const p of all) { this.collect(p); if (performance.now() - t > 40) { await breathe(); t = performance.now(); } }
  }
  collect(p) {
    const gl = this.gl, { pr, name } = p; if (!gl.getProgramParameter(pr, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(name + ': ' + (p.sh.map(s => gl.getShaderInfoLog(s)).filter(Boolean).join(' ') || gl.getProgramInfoLog(pr))); for (const s of p.sh) gl.deleteShader(s); p.sh = null;
    const u = p.u = {}; for (let i = 0; i < gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(pr, i), n = a.name.replace('[0]', ''); u[n] = { l: gl.getUniformLocation(pr, a.name), t: a.type, n: a.size }; }
    let unit = 0; for (const n in u) if (u[n].t === gl.SAMPLER_2D || u[n].t === gl.SAMPLER_2D_SHADOW) u[n].unit = unit++;
  }
  use(name, vals) {
    const gl = this.gl, p = this.P[name]; gl.useProgram(p.pr); this.cur = p;
    for (const o of [this.common, vals]) if (o) for (const k in o) this.set(k, o[k]); return p;
  }
  set(k, v) {
    const gl = this.gl, u = this.cur.u[k]; if (!u || v === undefined) return;
    switch (u.t) {
      case gl.FLOAT: gl.uniform1f(u.l, v); break; case gl.INT: gl.uniform1i(u.l, v); break;
      case gl.FLOAT_VEC2: gl.uniform2fv(u.l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(u.l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(u.l, v); break;
      case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.l, false, v); break;
      default: gl.activeTexture(gl.TEXTURE0 + u.unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(u.l, u.unit);
    }
  }
  tex(w, h, ifmt, fmt, type, data = null, filter) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, data);
    const f = filter ?? gl.LINEAR; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t;
  }
  target(w, h, ifmt = this.gl.RGBA16F, depth = null) {
    const gl = this.gl, hf = ifmt === gl.RGBA16F || ifmt === gl.R11F_G11F_B10F, t = this.tex(w, h, ifmt, ifmt === gl.R11F_G11F_B10F ? gl.RGB : ifmt === gl.R8 ? gl.RED : gl.RGBA, hf ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE), f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return { t, f, w, h };
  }
  free(...ts) { const gl = this.gl; for (const t of ts.flat()) if (t) { if (t.f) gl.deleteFramebuffer(t.f); if (t.t) gl.deleteTexture(t.t); if (t instanceof WebGLTexture) gl.deleteTexture(t); if (t instanceof WebGLRenderbuffer) gl.deleteRenderbuffer(t); if (t instanceof WebGLFramebuffer) gl.deleteFramebuffer(t); } }
  setQuality(q) { this.qname = q; this.q = QUALITY[q]; this.w = 0; this.makeFixed(); }
  makeFixed() {
    const gl = this.gl, q = this.q; this.free(this.gi, this.wave, this.emitRT, this.shTex, this.shFB);
    const [gw, gh] = q.gi; this.gi = [this.target(gw, gh), this.target(gw, gh)]; this.emitRT = this.target(gw, gh); this.wave = [this.target(gw, gh), this.target(gw, gh)]; this.wi = 0; this.waveOrg = null;
    this.shTex = this.tex(q.shadow, q.shadow, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    this.shFB = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFB); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shTex, 0); gl.drawBuffers([gl.NONE]);
  }
  resize() {
    const gl = this.gl, c = this.canvas, dpr = Math.min(window.devicePixelRatio || 1, 2), W = Math.max(2, Math.round(c.clientWidth * dpr)), H = Math.max(2, Math.round(c.clientHeight * dpr)), k = Math.min(this.q.scale, Math.sqrt(this.q.px * 1e6 / (W * H))) * (this.dyn || 1); // pixel budget, then dynamic resolution
    const w = Math.max(2, Math.round(W * k)), h = Math.max(2, Math.round(H * k));
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } if (w === this.w && h === this.h) return; this.w = w; this.h = h;
    this.free(this.main, this.copy, this.dA, this.dB, this.ao, this.dofT, this.ldr, this.bloom, this.rays, this.msFB, this.msC, this.msD);
    const D = () => this.tex(w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null, gl.NEAREST); this.dA = D(); this.dB = D();
    this.main = this.target(w, h, gl.RGBA16F, this.dA); this.copy = this.target(w, h, gl.RGBA16F, this.dB); this.dofT = this.target(w, h); this.ldr = this.target(w, h, gl.RGBA8);
    const h2 = [Math.ceil(w / 2), Math.ceil(h / 2)]; this.ao = [this.target(...h2, gl.R8), this.target(...h2, gl.R8)]; this.rays = this.target(...h2);
    this.bloom = []; for (let i = 0, a = h2[0], b = h2[1]; i < 6 && b > 4; i++) { this.bloom.push(this.target(a, b)); a = Math.ceil(a / 2); b = Math.ceil(b / 2); }
    this.msFB = this.msC = this.msD = null; if (this.q.msaa) {
      this.msFB = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.msFB); this.msC = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.msC); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.q.msaa, gl.RGBA16F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.msC);
      this.msD = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.msD); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.q.msaa, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.msD);
    }
  }

  // ---- geometry ----
  mesh(g) { // g: {v: ArrayBuffer (24 bytes/vertex), i: Uint32Array, r: bound radius}
    const gl = this.gl, m = { n: g.i.length, r: g.r || 1e9, c: g.c, vb: gl.createBuffer(), ib: gl.createBuffer(), vao: gl.createVertexArray() }; gl.bindVertexArray(m.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bufferData(gl.ARRAY_BUFFER, g.v, gl.STATIC_DRAW); this.vlayout(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.i, gl.STATIC_DRAW);
    for (let i = 4; i < 9; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null); return m;
  }
  vlayout() { const gl = this.gl; gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 24, 12); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 24, 16); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 24, 20); }
  freeMesh(m) { const gl = this.gl; gl.deleteBuffer(m.vb); gl.deleteBuffer(m.ib); gl.deleteVertexArray(m.vao); if (m.dyn) gl.deleteBuffer(m.dyn); this.batches.delete(m); }
  static pack(a, o, m, tint, extra) { a[o] = m[0]; a[o + 1] = m[4]; a[o + 2] = m[8]; a[o + 3] = m[12]; a[o + 4] = m[1]; a[o + 5] = m[5]; a[o + 6] = m[9]; a[o + 7] = m[13]; a[o + 8] = m[2]; a[o + 9] = m[6]; a[o + 10] = m[10]; a[o + 11] = m[14]; a[o + 12] = tint ? tint[0] : 1; a[o + 13] = tint ? tint[1] : 1; a[o + 14] = tint ? tint[2] : 1; a[o + 15] = tint ? tint[3] ?? 1 : 1; a[o + 16] = extra ? extra[0] || 0 : 0; a[o + 17] = extra ? extra[1] || 0 : 0; a[o + 18] = extra ? extra[2] || 0 : 0; a[o + 19] = extra ? extra[3] || 0 : 0; }
  // Queue one copy of a mesh for this frame. extra = [dissolve, seed/rim, patina, whiteFlash]
  draw(mesh, m, tint, extra) { let b = this.batches.get(mesh); if (!b) this.batches.set(mesh, b = { a: new Float32Array(FLOATS * 8), n: 0 }); if ((b.n + 1) * FLOATS > b.a.length) { const n = new Float32Array(b.a.length * 2); n.set(b.a); b.a = n; } if (extra && extra[0] > 0) b.dis = 1; Renderer.pack(b.a, b.n++ * FLOATS, m, tint, extra); }
  // Persistent instances. list: [{m, tint, extra}]
  statics(mesh, list, cast = true) { const a = new Float32Array(FLOATS * list.length); let x0 = 1e9, x1 = -1e9; list.forEach((q, i) => { Renderer.pack(a, i * FLOATS, q.m, q.tint, q.extra); x0 = Math.min(x0, q.m[12]); x1 = Math.max(x1, q.m[12]); }); const gl = this.gl, b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); return { mesh, buf: b, n: list.length, x0: x0 - mesh.r, x1: x1 + mesh.r, z: list[0]?.m[14] || 0, cast }; }
  freeStatics(s) { this.gl.deleteBuffer(s.buf); }
  bindInst(buf) { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (let i = 0; i < 5; i++) gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, FLOATS * 4, i * 16); }
  drawGeo(statics, shadow, vals) {
    const gl = this.gl; let tris = 0, dis = 0; this.use(shadow ? 'depth' : 'surf', vals);
    const one = (m, b) => { gl.bindVertexArray(m.vao); this.bindInst(m.dyn); gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0, b.n); tris += m.n / 3 * b.n; };
    for (const s of statics) { if (!s || !s.n || shadow && !s.cast) continue; const pad = shadow ? 30 : 24 + Math.abs(s.z) * 1.1; if (s.x1 < this.camPos[0] - pad || s.x0 > this.camPos[0] + pad) continue; gl.bindVertexArray(s.mesh.vao); this.bindInst(s.buf); gl.drawElementsInstanced(gl.TRIANGLES, s.mesh.n, gl.UNSIGNED_INT, 0, s.n); tris += s.mesh.n / 3 * s.n; }
    if (!shadow) this.set('uKeep', this.keep || 0);
    for (const [m, b] of this.batches) { if (!b.n) continue; gl.bindVertexArray(m.vao); if (!m.dyn) m.dyn = gl.createBuffer(); if (!b.up) { gl.bindBuffer(gl.ARRAY_BUFFER, m.dyn); gl.bufferData(gl.ARRAY_BUFFER, b.a.subarray(0, b.n * FLOATS), gl.DYNAMIC_DRAW); b.up = 1; } if (b.dis) dis = 1; else one(m, b); }
    if (dis) { this.use(shadow ? 'depthD' : 'surfD', vals); if (!shadow) this.set('uKeep', this.keep || 0); for (const [m, b] of this.batches) if (b.n && b.dis) one(m, b); }
    gl.bindVertexArray(null); if (!shadow) this.stats.tris = tris;
  }
  quadVAO(buf, n) { const gl = this.gl, v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (let i = 0; i < n; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, n * 16, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null); return v; }
  part(x, y, z, size, r, g, b, a, rot = 0, shape = 0, asp = 1) { if (this.nParts >= 9000) return; const p = this.parts, o = this.nParts++ * 12; p[o] = x; p[o + 1] = y; p[o + 2] = z; p[o + 3] = size; p[o + 4] = r; p[o + 5] = g; p[o + 6] = b; p[o + 7] = a; p[o + 8] = rot; p[o + 9] = shape; p[o + 10] = asp; }
  // One call lights both the 3D scene and the 2D global illumination. src = emitter radius in the play plane.
  light(x, y, z, r, c, k = 1, src = .3) { this.lights.push({ x, y, z, r, c, k, src }); }
  terrainTex(w, h, data) { const gl = this.gl; gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); if (!this.terr || this.tw !== w || this.th !== h) { this.free(this.terr); this.terr = this.tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, data); this.tw = w; this.th = h; } else { gl.bindTexture(gl.TEXTURE_2D, this.terr); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data); } }
  // Colour that stays: one byte per half unit of the level
  paintTex(q, w, h, data) { const gl = this.gl; gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); if (!q.t) q.t = this.tex(w, h, gl.R8, gl.RED, gl.UNSIGNED_BYTE, data); else { gl.bindTexture(gl.TEXTURE_2D, q.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RED, gl.UNSIGNED_BYTE, data); } }
  // Dynamic water and lava mesh: float data [x,y,z, isTop, normalUp, kind(1 water,0 lava), depth]
  waterMesh(verts, idx) { const gl = this.gl; if (!this.wvao) { this.wvao = gl.createVertexArray(); this.wvb = gl.createBuffer(); this.wib = gl.createBuffer(); gl.bindVertexArray(this.wvao); gl.bindBuffer(gl.ARRAY_BUFFER, this.wvb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.wib); gl.bindVertexArray(null); } gl.bindVertexArray(this.wvao); gl.bindBuffer(gl.ARRAY_BUFFER, this.wvb); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.DYNAMIC_DRAW); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.DYNAMIC_DRAW); this.wn = idx.length; gl.bindVertexArray(null); }

  pass(rt, name, vals, blend) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, rt ? rt.f : null); gl.viewport(0, 0, rt ? rt.w : this.canvas.width, rt ? rt.h : this.canvas.height); gl.disable(gl.DEPTH_TEST); if (blend) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); } else gl.disable(gl.BLEND); this.use(name, vals); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); }

  // Every scene starts in silence, with no ripples or wet paint left over from the last one
  silence() { const gl = this.gl; for (const w of this.wave) { gl.bindFramebuffer(gl.FRAMEBUFFER, w.f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } this.waveSrc.length = 0; this.waveOrg = null; }

  lightSim(steps) {
    const gl = this.gl, [gw, gh] = this.q.gi; if (!this.terr || !this.fx.gi) return;
    const hw = this.gir[2], hh = this.gir[3], sx = hw / gw, sy = hh / gh, org = [Math.round((this.focus[0] - hw / 2) / sx) * sx, Math.round((this.focus[1] - hh / 2) / sy) * sy];
    let shift = this.waveOrg ? [(org[0] - this.waveOrg[0]) / hw, (org[1] - this.waveOrg[1]) / hh] : [0, 0]; this.waveOrg = org; this.gir[0] = org[0]; this.gir[1] = org[1]; const ts = [this.tw, this.th];
    const near = this.waveSrc.slice(0, 6), src = new Float32Array(24); near.forEach((s, i) => src.set(s, i * 4));
    for (let i = 0; i < Math.max(steps, 1); i++) { this.pass(this.wave[1 - this.wi], 'wave', { uW: this.wave[this.wi].t, uTerr: this.terr, uGIR: this.gir, uTS: ts, uShift: i ? [0, 0] : shift, uPx: [1 / gw, 1 / gh], uSrc: src, uNS: i ? 0 : near.length, uDamp: .987 }); this.wi = 1 - this.wi; } this.waveSrc.length = 0;
    this.gf = (this.gf || 0) + 1; if (this.giTex && this.gf % 2 && this.gi.some(g => g.t === this.giTex) && !shift.some(v => Math.abs(v) > .1)) return; // bounced light refreshes at 30 Hz
    this.pass(this.emitRT, 'occ', { uTerr: this.terr, uWave: this.wave[this.wi].t, uGIR: this.gir, uTS: ts, uFluidC: this.common.uWaterGlow || [0, .02, .03] });
    const L = this.lights.filter(l => Math.abs(l.z) < 2.5), a = new Float32Array(L.length * 8); L.forEach((l, i) => a.set([l.x, l.y, l.src, 0, l.c[0] * l.k, l.c[1] * l.k, l.c[2] * l.k, 0], i * 8));
    if (L.length) { gl.bindBuffer(gl.ARRAY_BUFFER, this.emitBuf); gl.bufferData(gl.ARRAY_BUFFER, a, gl.DYNAMIC_DRAW); this.use('emit', { uGIR: this.gir }); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); gl.bindVertexArray(this.emitVAO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, L.length); }
    const N = this.q.casc; let k = 0; for (let l = N - 1; l >= 0; l--) { this.pass(this.gi[k], 'rc', { uEm: this.emitRT.t, uPrev: this.gi[1 - k].t, uL: l, uN: N, uSz: [gw, gh], uSkyAmb: this.common.uGISky || [.05, .06, .08] }); k = 1 - k; } this.giTex = this.gi[1 - k].t;
  }

  // cam: {pos, look, fov, roll}; env: palette uniforms; statics: persistent batches
  render(cam, env, statics, o = {}) {
    const gl = this.gl; this.resize(); const w = this.w, h = this.h, asp = w / h, near = .5, far = 260, fx = this.fx;
    const roll = cam.roll || 0, view = M.look(cam.pos, cam.look, [Math.sin(roll), Math.cos(roll), 0]), proj = M.persp(cam.wide ? 2 * Math.atan(Math.tan((cam.fov || .7) / 2) * Math.max(1, cam.wide / asp)) : cam.fov || .7, asp, near, far); proj[9] -= cam.shift || 0; const vp = M.mul(proj, view), ivp = M.inv(vp); this.vp = vp; this.camPos = cam.pos; this.focus = o.focus || cam.look;
    const sd = V.norm(env.sunDir), kd = V.norm(env.key), fo = this.focus, R = o.shadowR || 30, le = V.add(fo, V.mul(kd, 60)), lv = M.look(le, fo, Math.abs(kd[1]) > .95 ? [1, 0, 0] : [0, 1, 0]), svp = M.mul(M.ortho(-R, R, -R, R, 1, 130), lv); { const t = R * 2 / this.q.shadow; const s = M.pt(svp, [0, 0, 0]); svp[12] += (Math.round(s[0] / t * R) * t / R - s[0]); svp[13] += (Math.round(s[1] / t * R) * t / R - s[1]); }
    this.common = { uTime: this.time, uVP: vp, uIVP: ivp, uCam: cam.pos, uSunDir: sd, uKeyDir: kd, uSunCol: env.sun, uSkyTop: env.top, uSkyHor: env.hor, uSkyBot: env.bot, uWorld: env.id, uAmbUp: env.ambUp, uAmbDn: env.ambDn, uTopCol: env.moss, uRockA: env.rockA, uRockB: env.rockB, uFogCol: env.fog, uFog: [env.fogD / (cam.nar || 1), env.fogY ?? 6], uRim: env.rim, uWind: env.wind ?? 1, uPush: o.push || [0, -999, 0, 0], uWaterA: env.waterA, uWaterB: env.waterB, uNF: [near, far], uRes: [w, h], uGIR: this.gir, uWaterGlow: env.waterGlow, uGISky: env.giSky };
    const cols = new Float32Array(40); this.cols.slice(-10).forEach((c, i) => cols.set(c, i * 4)); const life = { uHush: fx.hush, uTide: this.tide ?? -999, uCols: cols, uNC: Math.min(10, this.cols.length), uPaint: this.paint?.t || this.black, uPtS: this.paint?.s || [1, 1], uBeat: [pulse.b % 1024, pulse.k] };
    this.lightSim(o.waveSteps ?? 2);
    const pl = this.lights.map(l => ({ l, d: Math.hypot(l.x - fo[0], l.y - fo[1], l.z * .5) - l.r * .5 })).sort((a, b) => a.d - b.d).slice(0, 20), LP = new Float32Array(80), LC = new Float32Array(80); pl.forEach(({ l }, i) => { LP.set([l.x, l.y, l.z, l.r], i * 4); LC.set([l.c[0] * l.k, l.c[1] * l.k, l.c[2] * l.k, 0], i * 4); });
    const lit = { ...life, uTerr: this.terr || this.black, uTS: this.terr ? [this.tw, this.th] : [1, 1], uNL: pl.length, uLP: LP, uLC: LC, uGI: this.giTex || this.black, uWave: this.wave[this.wi].t, uGIK: this.giTex && this.terr && fx.gi ? fx.gi : 0 };
    // shadows
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFB); gl.viewport(0, 0, this.q.shadow, this.q.shadow); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); this.drawGeo(statics, true, { ...life, uWave: this.wave[this.wi].t, uVP: svp }); gl.disable(gl.POLYGON_OFFSET_FILL);
    // opaque
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.msFB || this.main.f); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.CULL_FACE); this.keep = o.keep || 0; this.drawGeo(statics, false, { ...lit, uKeep: 0, uShadow: this.shTex, uSVP: svp, uShOn: 1 }); this.use('sky'); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const blit = (a, b, bits) => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, a); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, bits, gl.NEAREST); }, CD = gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT;
    if (this.msFB) blit(this.msFB, this.main.f, CD);
    if (this.wn) { blit(this.main.f, this.copy.f, CD); gl.bindFramebuffer(gl.FRAMEBUFFER, this.main.f); this.use('water', { ...lit, uScene: this.copy.t }); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(this.wvao); gl.drawElements(gl.TRIANGLES, this.wn, gl.UNSIGNED_INT, 0); }
    // particles, soft against a copy of depth
    if (this.nParts) { blit(this.main.f, this.copy.f, gl.DEPTH_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, this.main.f); gl.bindBuffer(gl.ARRAY_BUFFER, this.partBuf); gl.bufferData(gl.ARRAY_BUFFER, this.parts.subarray(0, this.nParts * 12), gl.DYNAMIC_DRAW); this.use('part', { uDepth: this.dB, uRight: [view[0], view[4], view[8]], uUp: [view[1], view[5], view[9]] }); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(this.partVAO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.nParts); gl.depthMask(true); }
    // post
    const D = this.dA, half = [1 / this.ao[0].w, 1 / this.ao[0].h]; let scene = this.main.t;
    if (this.q.ssao) { this.pass(this.ao[0], 'ssao', { uDepth: D, uIP: M.inv(proj), uPx: half, uPS: proj[5] * .5 }); this.pass(this.ao[1], 'blur', { uT: this.ao[0].t, uDepth: D, uD: [half[0], 0] }); this.pass(this.ao[0], 'blur', { uT: this.ao[1].t, uDepth: D, uD: [0, half[1]] }); }
    if (this.q.dof && fx.dof[2] > 0) { this.pass(this.dofT, 'dof', { uT: scene, uDepth: D, uPx: [h / 1080 / w, h / 1080 / h], uDof: fx.dof }); scene = this.dofT.t; }
    const sp = M.pt(vp, V.add(cam.pos, V.mul(sd, 100))), sunV = sp[3] > 0 ? [sp[0] / sp[3] * .5 + .5, sp[1] / sp[3] * .5 + .5] : null, sk = sunV ? clamp(1.6 - Math.hypot(sunV[0] - .5, sunV[1] - .5)) * (env.rays ?? 1) : 0; const doRays = this.q.rays && sk > .01;
    if (doRays) this.pass(this.rays, 'rays', { uT: this.main.t, uDepth: D, uSun: [...sunV, sk * .55] });
    const B = this.bloom; B.forEach((b, i) => this.pass(b, 'down', { uT: i ? B[i - 1].t : scene, uPx: i ? [1 / B[i - 1].w, 1 / B[i - 1].h] : [1 / w, 1 / h], uTh: i ? 0 : 1.05 })); for (let i = B.length - 2; i >= 0; i--) this.pass(B[i], 'up', { uT: B[i + 1].t, uPx: [1 / B[i + 1].w, 1 / B[i + 1].h], uK: .72 }, true);
    const sh = new Float32Array(16); this.shocks.slice(0, 4).forEach((s, i) => { const q = M.pt(vp, [s.x, s.y, 0]); sh.set([q[0] / q[3] * .5 + .5, q[1] / q[3] * .5 + .5, s.r * proj[5] * .5 / q[3], s.k], i * 4); });
    this.pass(this.ldr, 'comp', { uInk: env.ink || [1.15, .8], uBoil: this.calm ? 0 : 1, ...life, uNar: cam.nar || 1, uT: scene, uAO: this.q.ssao ? this.ao[0].t : this.white, uBloom: B[0].t, uRays: doRays ? this.rays.t : this.black, uDepth: D, uGI: this.giTex || this.black, uWave: this.wave[this.wi].t, uFade: fx.fade, uFadeC: fx.fadeC, uAb: fx.ab, uVig: fx.vig, uMist: this.terr && fx.gi ? fx.mist : 0, uSat: fx.sat, uFlash: fx.flash, uSlow: fx.slow, uRew: fx.rew, uExp: fx.exp * (env.exp ?? 1), uShG: env.shG, uHiG: env.hiG, uShock: sh, uAsp: [asp, 1] });
    this.pass(null, 'fxaa', { uT: this.ldr.t, uPx: [1 / w, 1 / h] });
    this.discard();
  }
  // How long the graphics card needs for what it has just been given, told to f in milliseconds.
  probe(f) {
    const gl = this.gl, s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t = performance.now(), ch = new MessageChannel(); if (!s) return; gl.flush();
    ch.port1.onmessage = () => { const d = performance.now() - t; if (!gl.isContextLost() && d < 120 && gl.clientWaitSync(s, 0, 0) === gl.TIMEOUT_EXPIRED) { ch.port2.postMessage(0); return; } gl.deleteSync(s); ch.port1.close(); f(d); }; ch.port2.postMessage(0);
  }
  discard() { this.tide = this.paint = null; this.lights.length = 0; this.nParts = 0; this.wn = 0; for (const b of this.batches.values()) { b.n = 0; b.up = 0; b.dis = 0; } }
  project(x, y, z = 0) { const q = M.pt(this.vp, [x, y, z]); return [q[0] / q[3] * .5 + .5, .5 - q[1] / q[3] * .5, q[3]]; }
}
