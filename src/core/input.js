// Keyboard, gamepad and touch, merged into one state per simulation step.
export const DEFAULT_KEYS = { left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], jump: ['Space', 'KeyZ'], dash: ['KeyX', 'ShiftLeft'], hum: ['KeyC', 'KeyJ'], grap: ['KeyE', 'KeyK'], flip: ['KeyV', 'KeyL'], slow: ['KeyQ', 'KeyI'], rew: ['KeyR', 'KeyU'] };
export class Input {
  constructor() {
    this.keys = structuredClone(DEFAULT_KEYS); this.down = new Set(); this.hit = new Set(); this.pad = {}; this.touch = {}; this.last = matchMedia('(pointer:coarse)').matches ? 'touch' : 'key'; this.any = 0; this.on = {};
    addEventListener('keydown', e => { if (e.target instanceof HTMLInputElement) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && document.body.dataset.scene !== 'title') e.preventDefault(); if (!e.repeat) { this.down.add(e.code); this.hit.add(e.code); this.any++; this.last = 'key'; this.on.key?.(e); } });
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch') this.last = 'touch'; else if (this.last === 'touch') this.last = 'key'; }, true);
    addEventListener('keyup', e => this.down.delete(e.code)); addEventListener('blur', () => this.down.clear()); document.addEventListener('visibilitychange', () => this.down.clear());
  }
  act(a) { return this.keys[a].some(k => this.down.has(k)) || !!this.pad[a] || !!this.touch[a]; }
  pollPad() {
    const g = [...(navigator.getGamepads?.() || [])].find(Boolean), was = this.pad; if (!g) { this.pad = {}; return; } const b = i => g.buttons[i]?.pressed, x = g.axes[0] || 0, y = g.axes[1] || 0;
    this.pad = { left: x < -.4 || b(14), right: x > .4 || b(15), up: y < -.5 || b(12), down: y > .5 || b(13), jump: b(0), dash: b(2) || b(7), hum: b(1), grap: b(3) || b(5), flip: b(4), slow: b(6), rew: b(10) || b(11), start: b(9), back: b(8) };
    for (const k in this.pad) if (this.pad[k] && !was[k]) { this.last = 'pad'; this.any++; this.on.pad?.(k); }
  }
  // Snapshot for one simulation step; presses are edge-triggered and consumed
  sample() {
    const s = { x: (this.act('right') ? 1 : 0) - (this.act('left') ? 1 : 0), y: (this.act('up') ? 1 : 0) - (this.act('down') ? 1 : 0), jump: this.act('jump'), slow: this.act('slow'), rew: this.act('rew') }, P = this.prev || {};
    for (const a of ['jump', 'dash', 'hum', 'grap', 'flip']) { const n = this.act(a) || this.keys[a].some(k => this.hit.has(k)); s[a + 'P'] = n && !P[a]; P[a] = this.act(a); } this.prev = P; this.hit.clear(); return s;
  }
}
