// Start on weak devices: how light the game has to be (0 normal, 3 lightest), what it does when the tablet takes the picture away, and a loading line that never stands still in silence.
import {MEM} from '../js/mem.js';
import {NET} from '../js/net.js';
const $ = i => document.getElementById(i), LS = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { return null; } };
export const BOOT = {lv:0, ready:false, lost:false};
const read = () => Math.min(3, Math.max(+LS('wt_g2') || 0, +(/wtgm(\d)/.exec(window.name || '')?.[1] || 0))), write = n => { LS('wt_g2', n); try { window.name = 'wtgm' + n; } catch (e) {} };
// the mark of this build: a page changed for a newer one was not killed
const BUILD = 'a468ed0dae';
export function start(lite) { BOOT.lv = read(); BOOT.lite = lite;
  // a page that ended without saying goodbye was killed for its memory: next time lighter
  if (lite) { const [t, bd, wh] = (LS('wt_ld') || '0').split('|'); if (LS('wt_bd') !== BUILD) { LS('wt_bd', BUILD); LS('wt_kn', null); BOOT.lv = Math.min(BOOT.lv, 1); write(BOOT.lv); } if (+t && bd === BUILD && Date.now() - t < 9e5) { BOOT.killed = true; BOOT.at = wh || ''; LS('wt_kn', (+LS('wt_kn') || 0) + 1); LS('wt_kw', wh || ''); if (BOOT.lv < 3) write(++BOOT.lv); } BOOT.kills = +LS('wt_kn') || 0; BOOT.last = LS('wt_kw') || '';
    // a long quiet ride without a single stop in this build: the next start may try a better picture. What was taken away after a stop stays away
    setTimeout(() => { if (!BOOT.lost && BOOT.lv > 0 && !BOOT.kills) write(BOOT.lv - 1); }, 72e4); const t0 = Date.now(), on = BOOT.mark = () => LS('wt_ld', Date.now() + '|' + BUILD + '|' + (BOOT.where?.() || 'загрузка') + ', ' + Math.round((Date.now() - t0) / 6e4) + ' мин, облегчение ' + BOOT.lv), off = () => LS('wt_ld', null); on(); addEventListener('pagehide', off); document.addEventListener('visibilitychange', () => document.hidden ? off() : on()); setInterval(() => { if (!document.hidden && !BOOT.lost) on(); }, 20000); }
  MEM.lv = Math.min(2, BOOT.lv); MEM.lite = lite; NET.on = () => { moved = performance.now(); if (NET.all && !BOOT.ready) line(); }; watch(); return BOOT.lv; }
let shown = 0, moved = performance.now(), text = '';
const mb = n => (n / 1048576).toFixed(1).replace('.', ',');
function line() { const k = Math.min(1, NET.got / NET.all); bar(.03 + .42 * k); if (k < 1) $('lt').textContent = `Загружаю Ватертаун: ${mb(NET.got)} из ${mb(NET.all)} МБ`; else $('lt').textContent = text || 'Строю город…'; }
function bar(k) { if (k <= shown) return; shown = k; $('bar').firstElementChild.style.width = Math.round(k * 100) + '%'; }
export function prog(k, t) { moved = performance.now(); $('lh').hidden = true; bar(k); if (t) $('lt').textContent = text = t; }
function watch() { const h = setInterval(() => { if (BOOT.ready || BOOT.lost) { clearInterval(h); return; } if (performance.now() - moved > 20000) hint(NET.busy ? 'Интернет отвечает медленно, жду файлы.' : 'Этот шаг идёт дольше обычного.', 'Загрузить заново', () => again()); }, 1000); }
function hint(t, b, f) { const e = $('lh'); if (!e.hidden && e.firstElementChild.textContent === t) return; e.hidden = false; e.replaceChildren(Object.assign(document.createElement('span'), {textContent:t}), Object.assign(document.createElement('button'), {textContent:b, onclick:f})); }
const again = () => { LS('wt_ld', null); location.reload(); };
export function lost(e, keep) { e.preventDefault(); if (BOOT.lost) return; BOOT.lost = true; keep(); const n = BOOT.lv; write(Math.min(3, n + 1)); LS('wt_kn', (+LS('wt_kn') || 0) + 1); LS('wt_kw', 'видео, ' + (BOOT.where?.() || 'загрузка') + ', облегчение ' + n); LS('wt_ld', null); $('load').hidden = false; $('load').style.opacity = 1; $('lt').textContent = n < 3 ? 'Не хватило видеопамяти, запускаю облегчённую графику…' : 'Устройству не хватает видеопамяти. Закройте другие приложения и вкладки и попробуйте ещё раз.'; hint(n < 3 ? 'Если игра не перезапустилась сама:' : '', 'Запустить ещё раз', again); if (n < 3) setTimeout(again, 700); }
export const done = () => { BOOT.ready = true; $('lh').hidden = true; };
