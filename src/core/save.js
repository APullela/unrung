const KEY = 'unrung.save.1';
export const DEFAULTS = { master: .8, music: .7, sfx: .8, quality: 'auto', shake: true, timer: false, hearts: 'normal', hush: true, hum: 'key' };
const fresh = () => ({ done: {}, seen: {}, tunes: {}, echo: {}, song: null, songs: {}, last: '1-1', opts: { ...DEFAULTS } });
export const save = (() => { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s?.done) return { ...fresh(), ...s, opts: { ...DEFAULTS, ...s.opts } }; } catch { /* storage unavailable or damaged: start fresh */ } return fresh(); })();
export const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode: play on without saving */ } };
export const erase = () => { const o = save.opts; Object.assign(save, fresh(), { opts: o }); persist(); };
