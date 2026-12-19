{
'use strict';

/* ================== Утилиты ================== */
// Шесть уровней ответа во всех режимах. steps — 5 порогов в км (или в долях задания)
const TIERS = [['Верно!', 'ok'], ['Близко!', 'near'], ['Довольно близко', 'near2'], ['Далеко', 'far'], ['Очень далеко', 'far2'], ['Не верно', 'bad']];
function answerTier(v, steps) { let i = steps.findIndex(s => v <= s); if (i < 0) i = 5; return { t: TIERS[i][0], cls: TIERS[i][1], i }; }
const ZONE_STEPS = [0, 300, 800, 2000, 4500];
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rnd = a => a[Math.floor(Math.random() * a.length)];
const wrnd = a => { let t = a.reduce((s, b) => s + b[5], 0) * Math.random(); for (const b of a) { if ((t -= b[5]) <= 0) return b; } return a[a.length - 1]; };
const fmtInt = n => Math.round(n).toLocaleString('ru-RU');
const LS = {
  get(k, d) { try { const v = localStorage.getItem('gg_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('gg_' + k, JSON.stringify(v)); } catch { /* нет хранилища */ } },
};
const regionName = (() => {
  // Браузеры берут названия из разных версий справочника: где-то Китай — «Континентальный Китай»,
  // США — «Соединенные Штаты». Для таких стран — свои привычные названия.
  const FIX = { cn: 'Китай', us: 'США', gb: 'Великобритания', ae: 'ОАЭ', kr: 'Южная Корея', kp: 'КНДР', cd: 'ДР Конго', cg: 'Республика Конго',
    cz: 'Чехия', mk: 'Северная Македония', ps: 'Палестина', va: 'Ватикан', hk: 'Гонконг', mo: 'Макао', tw: 'Тайвань', mm: 'Мьянма',
    ci: 'Кот-д’Ивуар', sz: 'Эсватини', cv: 'Кабо-Верде', tl: 'Восточный Тимор', bo: 'Боливия', ve: 'Венесуэла', ir: 'Иран', ru: 'Россия',
    sy: 'Сирия', la: 'Лаос', md: 'Молдова', tz: 'Танзания', vn: 'Вьетнам', fm: 'Микронезия', sb: 'Соломоновы Острова', mh: 'Маршалловы Острова',
    kn: 'Сент-Китс и Невис', vc: 'Сент-Винсент и Гренадины', ag: 'Антигуа и Барбуда', ba: 'Босния и Герцеговина', tt: 'Тринидад и Тобаго',
    st: 'Сан-Томе и Принсипи', do: 'Доминиканская Республика', cf: 'ЦАР', za: 'ЮАР', bn: 'Бруней', mf: 'Сен-Мартен', vg: 'Британские Виргинские острова' };
  const tidy = n => String(n || '').replace(/\s*\([^)]*\)/g, '').replace(/^континентальный\s+/i, '').replace(/\s+континентальный$/i, '').replace(/^\S/, c => c.toUpperCase()).trim();
  try { const dn = new Intl.DisplayNames(['ru'], { type: 'region' }); return cc => { try { if (!cc) return ''; const k = cc.toLowerCase(); return FIX[k] || tidy(dn.of(cc.toUpperCase())); } catch { return ''; } }; }
  catch { return cc => FIX[String(cc || '').toLowerCase()] || ''; }
})();

let toastT;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3200);
}

function haversine(a, b) {
  const R = 6371, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
// Точка на расстоянии km в направлении brg (градусы)
function destination(p, km, brg) {
  const R = 6371, r = Math.PI / 180, d = km / R, t = brg * r;
  const la = p.lat * r, lo = p.lng * r;
  const la2 = Math.asin(Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(t));
  const lo2 = lo + Math.atan2(Math.sin(t) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * Math.sin(la2));
  return { lat: la2 / r, lng: ((lo2 / r + 540) % 360) - 180 };
}
// Направление (в градусах) из точки a на точку b — чтобы камера смотрела на достопримечательность
function bearing(a, b) {
  const r = Math.PI / 180, la1 = a.lat * r, la2 = b.lat * r, dl = (b.lng - a.lng) * r;
  const y = Math.sin(dl) * Math.cos(la2), x = Math.cos(la1) * Math.sin(la2) - Math.sin(la1) * Math.cos(la2) * Math.cos(dl);
  return (Math.atan2(y, x) / r + 360) % 360;
}
const offsetKm = (p, km) => destination(p, Math.random() * km, Math.random() * 360);
const scoreFor = km => Math.round(5000 * Math.exp(-km / 1492.7));
// Внутри города счёт строже: шкала зависит от размера области
const scoreCity = (km, r) => km < 0.025 ? 5000 : Math.round(5000 * Math.exp(-km / Math.max(.25, r / 4)));
const fmtDist = km => km < 1 ? `${Math.round(km * 1000)} м` : km < 100 ? `${km.toFixed(1).replace('.', ',')} км` : `${fmtInt(km)} км`;
const fmtTime = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/* ================== Данные ================== */
const G = window.GEO;
const DIFFS = [
  { id: 'landmarks', name: 'Достопримечательности', lvl: 1, desc: 'Знаменитые места мира: башни, соборы, площади. Узнать можно с одного взгляда.' },
  { id: 'easy', name: 'Легко', lvl: 2, desc: 'Центры крупных известных городов с вывесками и узнаваемыми улицами.' },
  { id: 'medium', name: 'Средне', lvl: 3.5, desc: 'Небольшие города, пригороды и трассы. Придётся читать знаки и язык.' },
  { id: 'geographer', name: 'Географ', lvl: 5, desc: 'Степи, пустыни, леса и далёкие деревни. Для настоящих знатоков.' },
  { id: 'standard', name: 'Стандарт', lvl: 3, desc: 'Смесь лёгкого и среднего — классическая игра.' },
];
const diffName = id => DIFFS.find(d => d.id === id)?.name || id;
const CONT = {};
for (const [name, list] of Object.entries(G.continents)) list.split(' ').forEach(cc => { CONT[cc] = name; });

function continentOf(loc) {
  const cc = (loc.cc || '').toLowerCase();
  if (cc === 'ru') return loc.lng < 60 ? 'Европа' : 'Азия';
  if (cc === 'tr') return (loc.lng < 29.5 && loc.lat > 40.5) ? 'Европа' : 'Азия';
  if (cc === 'eg' && loc.lng > 32.5 && loc.lat > 28) return 'Африка';
  if (CONT[cc]) return CONT[cc];
  // Грубая оценка по координатам
  const { lat, lng } = loc;
  if (lat < -60) return 'Антарктида';
  if (lng < -30) return (lat > 12 || (lat > 7 && lng < -77)) ? 'Северная Америка' : 'Южная Америка';
  if (lng > 110 && lat < 0) return 'Океания';
  if (lat > 36 && lng < 45) return 'Европа';
  if (lng < 52 && lat < 36 && !(lng > 34 && lat > 12)) return 'Африка';
  return 'Азия';
}

const HINTS = [
  { id: 'ns', t: 'Север или юг', d: 'Закрыть неверное полушарие' },
  { id: 'ew', t: 'Запад или восток', d: 'Закрыть западное или восточное полушарие' },
  { id: 'cont', t: 'Часть света', d: 'Узнать материк и приблизить карту' },
  { id: 'circle', t: 'Зона поиска', d: 'Круг радиусом 1500 км, где-то внутри — ответ' },
  { id: 'letter', t: 'Первая буква страны', d: 'С какой буквы начинается страна' },
];

const HINTS_CITY = [
  { id: 'ns', t: 'Север или юг города', d: 'Закрыть ненужную половину города' },
  { id: 'ew', t: 'Запад или восток города', d: 'Закрыть западную или восточную половину' },
  { id: 'cont', t: 'Район', d: 'Узнать название района' },
  { id: 'circle', t: 'Зона поиска', d: 'Небольшой круг, где-то внутри — ответ' },
  { id: 'letter', t: 'Расстояние от центра', d: 'Кольцо: на таком расстоянии от центра' },
];
const hintList = () => S.city ? HINTS_CITY : HINTS;
const TIPS_CITY = [
  'Загадывай улицы, дворы, парки и площади внутри выбранной области.',
  'Полегче — центр и известные места, посложнее — спальные районы и окраины.',
  'Точка должна быть на улице, где проезжала машина Google.',
];
const TIPS = {
  landmarks: ['Выбирай знаменитые места: башни, соборы, мосты, площади.', 'Пользуйся поиском: например, «Колизей» или «Тауэрский мост».', 'Ставь точку прямо у достопримечательности, чтобы её было видно с панорамы.'],
  easy: ['Большие известные города, центральные улицы.', 'Хорошо, когда видны вывески, флаги, узнаваемая архитектура.', 'Не загадывай пустыни, леса, поля и горные трассы — там нечего узнавать.'],
  medium: ['Небольшие города, пригороды, трассы между городами.', 'Деревня или поле — можно, если видны дорожные знаки и столбы.', 'Избегай совсем пустых мест без единой подсказки.'],
  geographer: ['Глушь: степи, пустыни, леса, далёкие деревни.', 'Чем меньше вывесок, тем лучше.', 'Не загадывай столицы и туристические места — слишком просто.'],
  standard: ['Смесь лёгкого и среднего: города, пригороды, трассы у деревень.', 'Можно и центр небольшого города.', 'Без глухих лесов, пустынь и бескрайних полей.'],
};

/* ================== Регионы ================== */
const REGIONS = [
  ['world', 'Весь мир'], ['ru', 'Россия'], ['Европа', 'Европа'], ['Азия', 'Азия'], ['Африка', 'Африка'],
  ['Северная Америка', 'Северная Америка'], ['Южная Америка', 'Южная Америка'], ['Океания', 'Океания'],
];
const regionLabel = id => (REGIONS.find(r => r[0] === id) || REGIONS[0])[1];

/* ================== Передвижение ================== */
const MOVES = {
  move: { name: 'Можно ходить', note: 'Гуляй по улицам, крути головой, приближай — как в обычной игре.' },
  nm: { name: 'Без движения', note: 'Можно крутить головой и приближать, но ходить нельзя.' },
  nmpz: { name: 'Застывший кадр', note: 'Одна неподвижная картинка: ни ходить, ни вертеться, ни приближать. Самый хардкор.' },
};

/* ================== Факты о странах ================== */
const C = window.COUNTRIES;
const countryName = cc => C.names[cc] || regionName(cc);
function factFor(cc) {
  cc = (cc || '').toLowerCase();
  if (!cc) return '';
  const T = window.TRIVIA || { trivia: {} };
  return `${countryName(cc)}. ${T.trivia[cc] || C.facts[cc] || ''}`.trim();
}

/* ================== Состояние ================== */
const cfg = {
  diff: LS.get('diff', 'standard'),
  unlimR: LS.get('unlimR', false),
  unlimT: LS.get('unlimT', false),
  key: LS.get('key', '') || (window.GEO_CONFIG?.googleKey || ''),
  kind: LS.get('kind', 'pano'),       // pano | flag | capital
  region: LS.get('region', 'world'),  // world | ru | название части света
  move: LS.get('move', 'move'),       // move | nm | nmpz
  qDiff: LS.get('qDiff', 'normal'),   // сложность викторины
  qTime: LS.get('qTime', 20),
  drawMode: LS.get('drawMode', 'memory'), // memory — по памяти, peek — сначала показать и запомнить
  peekSec: Math.min(1.6, Math.max(.5, +LS.get('peekSec', 1) || 1)),
  drawRel: LS.get('drawRel', 'solo'), // solo — одна страна, rel — нарисовать рядом с соседней // «Нарисуй страну»: shape — контур, flag — флаг
  artWhat: LS.get('artWhat', 'paint'),
  factSet: LS.get('factSet', 't3'),     // «Факты»: t3 — 3 правды и 1 ложь, l3 — 3 лжи и 1 правда
  factPick: LS.get('factPick', 'one'),  // one — найти ту одну, three — отметить те три
  factTopic: LS.get('factTopic', 'all'),
  topMode: LS.get('topMode', 'place'),   // «Топ»: place — по местам, any — любые (игра скажет место), all — все сразу // all | c — страны | t — города | p — места и природа
  clothWhat: LS.get('clothWhat', 'nat'),
  faConts: LS.get('faConts', ['world']), // «Все флаги»: world или список континентов
  faMin: LS.get('faMin', 15),            // «Все флаги»: минут на всю игру (от 4) // «Страна по картине»: paint — картины, book — книги
  shapeAns: LS.get('shapeAns', 'opts'), // «Страна по контуру»: opts — 4 варианта, type — пишешь сам         // секунд на ответ в викторине
  lTime: LS.get('lTime', 45),         // секунд на ответ в «Месте по языку»
};
if (!DIFFS.some(d => d.id === cfg.diff)) cfg.diff = 'standard';

const S = {
  mode: 'standard',      // standard | friend
  preset: null,          // места, загаданные другом
  creator: '',
  challengeDiff: null,
  challengeTime: null,
  city: null,            // {lat, lng, r, name} — задание внутри одного города
  challengeMove: 'move',
  rounds: [],
  total: 0,
  idx: -1,
  loc: null,
  guess: null,
  deadline: 0,
  timer: 0,
  hintsUsed: [],         // подсказки этого раунда (для статистики)
  hintsSpent: [],        // подсказки, потраченные за всю игру
  used: [],
  busy: false,
};
const roundLimit = () => S.preset ? S.preset.length : (cfg.unlimR ? Infinity : 4);
const timeLimit = () => S.preset ? S.challengeTime : (cfg.unlimT ? 0 : 150);
const curDiff = () => S.preset ? S.challengeDiff : cfg.diff;

/* ================== Экраны ================== */
const maps = {};
window.ggMaps = maps; // для автотестов
function show(id) {
  $$('.screen').forEach(s => { s.hidden = s.id !== id; });
  if (id !== 'fa') document.dispatchEvent(new Event('fa-leave'));
  document.body.classList.toggle('in-game', ['game', 'result', 'circles', 'lang', 'mq'].includes(id));
  window.scrollTo(0, 0);
  requestAnimationFrame(() => Object.values(maps).forEach(m => m.invalidateSize()));
}

/* ================== Google Maps ================== */
let gm = null, googleBroken = false, sv = null, pano = null, prevPano = null;
const useKey = () => !!gm && !googleBroken;

function updateBadge() {
  const b = $('#modeBadge');
  if (panoBlocked) { b.textContent = 'Артефакт: без панорам'; b.classList.remove('on'); }
  else if (useKey()) { b.textContent = 'Google Street View'; b.classList.add('on'); }
  else { b.textContent = cfg.key && !googleBroken ? 'Подключаем Google…' : 'Без ключа'; b.classList.remove('on'); }
}

const googleReady = new Promise(res => {
  if (!cfg.key) { res(false); return; }
  window.__ggReady = () => { gm = google.maps; sv = new gm.StreetViewService(); updateBadge(); res(true); };
  window.gm_authFailure = () => {
    googleBroken = true; updateBadge(); res(false);
    toast('Ключ Google не принят — играем без ключа');
    if (!$('#game').hidden && S.loc) showPano(S.loc);
  };
  const s = document.createElement('script');
  s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(cfg.key)}&libraries=geometry&language=ru&loading=async&callback=__ggReady`;
  s.async = true;
  s.onerror = () => { googleBroken = true; updateBadge(); res(false); };
  document.head.appendChild(s);
  setTimeout(() => res(!!gm), 9000);
});

const PANO_OPTS = () => ({
  addressControl: false, showRoadLabels: false, linksControl: true, panControl: true, zoomControl: true,
  fullscreenControl: false, motionTracking: false, motionTrackingControl: false, enableCloseButton: false,
  clickToGo: true, imageDateControl: false, disableDefaultUI: false,
});

// Проверка: можно ли вообще загрузить Google (внутри артефакта Claude — нельзя)
let panoBlocked = false;
const googleReachable = Promise.race([
  fetch('https://maps.google.com/favicon.ico', { mode: 'no-cors', cache: 'no-store' }).then(() => true, () => false),
  new Promise(r => setTimeout(() => r(true), 4000)),
]).then(ok => { panoBlocked = !ok; if (panoBlocked) { dropTiles(); updateBadge(); } return ok; });
const BLOCK_MSG = `<div class="blocked"><b>Панорамы здесь не открываются</b>
  <p>Внутри артефакта Claude браузер блокирует Google Street View — так устроена защита артефактов. Карта, подсказки и очки работают, но чтобы видеть улицы, откройте сайт по обычной ссылке (например, на GitHub Pages).</p></div>`;

const embedUrl = (lat, lng, h = 0, pano = '') =>
  `https://maps.google.com/maps?layer=c${pano ? '&panoid=' + encodeURIComponent(pano) : ''}&cbll=${lat},${lng}&cbp=12,${Math.round(h)},0,0,0&source=embed&output=svembed&hl=ru`;

// Проверка панорамы без ключа: тот же сервис Google, через который ищет панорамы сама карта.
// Берём только официальные панорамы Google (тип 2) с соседними точками — по ним можно ходить.
// Пользовательские фото-сферы, офисы и кабинеты (тип 10) сюда не попадают.
const SV_RPC = 'https://maps.googleapis.com/$rpc/google.internal.maps.mapsjs.v1.MapsJsInternalService/SingleImageSearch';
let freeBroken = false;
async function freePano(lat, lng, radius) {
  const body = JSON.stringify([['apiv3'], [[null, null, lat, lng], Math.round(radius)], [null, ['en', 'US'], null, null, null, null, null, null, [2], null, [[[2, true, 2]]]], [[1, 2, 3, 4, 8, 6]]]);
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 7000);
  try {
    const r = await fetch(SV_RPC, { method: 'POST', headers: { 'content-type': 'application/json+protobuf' }, body, signal: ctl.signal });
    if (!r.ok) throw new Error('sv ' + r.status);
    const d = (await r.json())?.[1];
    if (!d) return null;                                   // рядом нет официальной панорамы
    const id = d[1]?.[1], ll = d[5]?.[0]?.[1]?.[0], links = d[5]?.[0]?.[3]?.[0] || [];
    if (d[1]?.[0] !== 2 || !id || !ll || !/google/i.test(JSON.stringify(d[4] || ''))) return null;
    if (links.filter(x => x?.[0]?.[0] === 2).length < 2) return null;   // одиночная точка — ходить некуда
    // соседняя точка — чтобы смотреть вдоль улицы, а не в стену
    const nb = links.find(x => x?.[0]?.[1] && x[0][1] !== id && x[2]?.[0]);
    return { pano: id, lat: ll[2], lng: ll[3], next: nb ? { lat: nb[2][0][2], lng: nb[2][0][3] } : null };
  } finally { clearTimeout(to); }
}
// Ищем всё шире; null — не нашли, исключение — сервис недоступен
async function freePanoNear(lat, lng, radii) {
  for (const r of radii) { const f = await freePano(lat, lng, r); if (f) return f; }
  return null;
}

/* ================== OpenStreetMap Nominatim ================== */
let nomLast = 0;
async function nominatim(path) {
  const wait = Math.max(0, nomLast + 1100 - Date.now());
  nomLast = Date.now() + wait;
  if (wait) await new Promise(r => setTimeout(r, wait));
  const ac = new AbortController(); const to = setTimeout(() => ac.abort(), 6000);
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/${path}&accept-language=ru`, { signal: ac.signal });
    if (!r.ok) throw new Error(r.status);
    return await r.json();
  } finally { clearTimeout(to); }
}
const reverse = (lat, lng, zoom) => nominatim(`reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=${zoom}&addressdetails=1`);

async function ensureInfo(loc) {
  if (loc.country && loc.cc) return loc;
  try {
    const r = await reverse(loc.lat, loc.lng, 10);
    const a = r?.address || {};
    if (a.country_code) loc.cc = a.country_code;
    loc.country = a.country || regionName(loc.cc);
    if (!loc.name) loc.name = a.city || a.town || a.village || a.municipality || a.county || a.state || '';
  } catch { loc.country = loc.country || regionName(loc.cc); }
  return loc;
}

/* ================== Генерация мест ================== */
const curRegion = () => (S.preset || S.mode === 'friend') ? 'world' : cfg.region;
function inRegion(cc, lat, lng) {
  const r = curRegion();
  if (r === 'world') return true;
  if (r === 'ru') return cc === 'ru';
  return continentOf({ cc, lat, lng }) === r;
}
function regionLists() {
  const f = a => a.filter(p => inRegion(p[2], p[0], p[1]));
  const fb = a => a.filter(b => inRegion(b[0], (b[1] + b[3]) / 2, (b[2] + b[4]) / 2));
  const any = f([...G.landmarks, ...G.easy, ...G.medium, ...G.geographer]);
  const pick = a => { const x = f(a); return x.length >= 3 ? x : (any.length ? any : a); };
  return {
    // без ключа нельзя проверить панораму — места среди леса и гор не берём
    landmarks: pick(useKey() || !freeBroken ? G.landmarks : G.landmarks.filter(l => !l[6])), easy: pick(G.easy), medium: pick(G.medium), geographer: pick(G.geographer),
    boxMedium: fb(G.boxMedium), boxGeographer: fb(G.boxGeographer),
  };
}
function poolFor(diff) {
  const R = regionLists();
  if (diff === 'standard') return [...R.easy, ...R.medium];
  return R[diff] || R.easy;
}
function tooClose(loc, used) { return used.some(u => haversine(u, loc) < 50); }

function pickCurated(diff, used) {
  const pool = poolFor(diff);
  let free = pool.filter(p => !used.some(u => haversine(u, { lat: p[0], lng: p[1] }) < 5));
  if (!free.length) free = pool;
  const p = rnd(free);
  if (diff === 'landmarks' && p[4] !== undefined) {
    // встаём на улицу рядом и смотрим на памятник
    const view = { lat: p[4], lng: p[5] }, tgt = { lat: p[0], lng: p[1] };
    const same = haversine(view, tgt) < .03;
    return { lat: view.lat, lng: view.lng, cc: p[2], name: p[3], country: regionName(p[2]), heading: same ? Math.random() * 360 : bearing(view, tgt), landmark: true, target: tgt };
  }
  return { lat: p[0], lng: p[1], cc: p[2], name: p[3], country: regionName(p[2]), heading: Math.random() * 360, landmark: diff === 'landmarks' };
}

async function genKeyOnce(diff) {
  const kind = diff === 'standard' ? (Math.random() < .5 ? 'easy' : 'medium') : diff;
  let target, radius, cc = null, name = null, lm = false, look = null;
  const R = regionLists();
  if (kind === 'landmarks') {
    const c = rnd(R.landmarks); target = { lat: c[4] ?? c[0], lng: c[5] ?? c[1] }; look = { lat: c[0], lng: c[1] }; radius = 150; cc = c[2]; name = c[3]; lm = true;
  } else if (kind === 'easy') {
    const c = rnd(R.easy); target = offsetKm({ lat: c[0], lng: c[1] }, 2.5); radius = 800; cc = c[2];
  } else if (kind === 'medium') {
    if (Math.random() < .4 || !R.boxMedium.length) { const c = rnd(R.medium); target = offsetKm({ lat: c[0], lng: c[1] }, 8); radius = 3000; cc = c[2]; }
    else { const b = wrnd(R.boxMedium); target = { lat: b[1] + Math.random() * (b[3] - b[1]), lng: b[2] + Math.random() * (b[4] - b[2]) }; radius = 15000; cc = b[0]; }
  } else {
    if (Math.random() < .3 || !R.boxGeographer.length) { const c = rnd(R.geographer); target = offsetKm({ lat: c[0], lng: c[1] }, 25); radius = 10000; cc = c[2]; }
    else { const b = wrnd(R.boxGeographer); target = { lat: b[1] + Math.random() * (b[3] - b[1]), lng: b[2] + Math.random() * (b[4] - b[2]) }; radius = 50000; cc = b[0]; }
  }
  // у достопримечательности ищем только совсем рядом — иначе её не будет видно
  const data = await findOfficialPano(target, radius, !lm);
  const ll = data.location.latLng;
  if (lm && haversine({ lat: ll.lat(), lng: ll.lng() }, look) > .6) throw new Error('landmark not visible');
  const heading = lm ? gm.geometry.spherical.computeHeading(ll, new gm.LatLng(look.lat, look.lng)) : Math.random() * 360;
  return { lat: ll.lat(), lng: ll.lng(), pano: data.location.pano, heading, cc, name: lm ? name : null, landmark: lm, country: lm ? regionName(cc) : null };
}

// Ищем только «настоящие» панорамы Google (снятые машиной), по которым можно ходить.
// Пользовательские сферы (голубые кружки на картах Google) отбрасываем.
function isOfficial(data) {
  return /google/i.test(data?.copyright || '') && (data?.links?.length || 0) > 0;
}
async function findOfficialPano(location, radius, wide = true) {
  const SRC = gm.StreetViewSource;
  const source = SRC.GOOGLE || SRC.OUTDOOR;
  const tries = [
    { radius, preference: gm.StreetViewPreference.NEAREST },
    { radius: radius * 2, preference: gm.StreetViewPreference.NEAREST },
    ...(wide ? [{ radius: radius * 3, preference: gm.StreetViewPreference.BEST }] : []),
  ];
  for (const t of tries) {
    try {
      const { data } = await sv.getPanorama({ location, source, ...t });
      if (isOfficial(data)) return data;
    } catch { /* здесь нет панорам — пробуем шире */ }
  }
  throw new Error('no official pano');
}

async function genLocation(diff, used) {
  await googleReady;
  if (useKey()) {
    for (let i = 0; i < 25; i++) {
      try { const loc = await genKeyOnce(diff); if (!tooClose(loc, used)) return loc; } catch { /* пробуем снова */ }
    }
    // запасные места тоже проверяем: только настоящая панорама, по которой можно ходить
    for (let i = 0; i < 12; i++) {
      const loc = pickCurated(diff, used);
      try {
        const data = await findOfficialPano(loc, loc.landmark ? 200 : 1500, !loc.landmark);
        const ll = data.location.latLng;
        const tgt = loc.target || loc;
        return { ...loc, lat: ll.lat(), lng: ll.lng(), pano: data.location.pano, heading: loc.landmark ? bearing({ lat: ll.lat(), lng: ll.lng() }, tgt) : loc.heading };
      } catch { /* следующее место */ }
    }
  } else if (!freeBroken) {
    // без ключа: каждое место проверяем — только официальная панорама Google, по которой можно ходить
    for (let i = 0; i < 15; i++) {
      const loc = pickCurated(diff, used);
      try {
        const f = await freePanoNear(loc.lat, loc.lng, loc.landmark ? [60, 150, 300] : [300, 1500, 5000]);
        if (!f) continue;
        const tgt = loc.target;
        if (loc.landmark && tgt && haversine(f, tgt) > 1) continue;   // памятника отсюда не видно
        return { ...loc, lat: f.lat, lng: f.lng, pano: f.pano, heading: tgt ? bearing(f, tgt) : loc.heading };
      } catch (e) { freeBroken = true; break; }   // сервис не отвечает — показываем как раньше
    }
  }
  return pickCurated(diff, used);
}

/* ================== Карты Leaflet ================== */
const TILE = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTR = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
// Векторная карта стран — запасной фон, если тайлы OpenStreetMap недоступны (например, в артефакте Claude)
let tilesBroken = false;
const tileLayers = [];
// Склеиваем контуры, пересекающие 180-й меридиан (Россия, Фиджи), чтобы не было линий через всю карту
const unwrapRing = ring => { let off = 0; return ring.map((c, i) => { if (i) { const d = c[0] - ring[i - 1][0]; if (d > 180) off -= 360; else if (d < -180) off += 360; } return [c[0] + off, c[1]]; }); };
const worldData = fetch('data/world.json').then(r => r.json()).then(t => {
  const g = topojson.feature(t, t.objects.countries);
  g.features = g.features.filter(f => f.geometry && f.id !== '010'); // без Антарктиды — она рисуется с артефактами в Меркаторе
  g.features.forEach(f => {
    const geo = f.geometry;
    if (geo.type === 'Polygon') geo.coordinates = geo.coordinates.map(unwrapRing);
    else if (geo.type === 'MultiPolygon') geo.coordinates = geo.coordinates.map(p => p.map(unwrapRing));
  });
  return g;
}).catch(() => null);
const WORLD_STYLE = { color: '#4c8c00', weight: 1, fillColor: '#e9f7c8', fillOpacity: 1, interactive: false };
function dropTiles() {
  if (tilesBroken) return;
  tilesBroken = true;
  tileLayers.forEach(t => t.remove());
}
function makeMap(id, opts = {}) {
  const m = L.map(id, { worldCopyJump: true, minZoom: 1, zoomControl: true, ...opts }).setView([25, 10], 1);
  m.createPane('world').style.zIndex = 150;
  worldData.then(g => {
    if (!g) return;
    for (const dx of [-360, 0, 360]) {
      L.geoJSON(g, { pane: 'world', style: WORLD_STYLE, coordsToLatLng: c => L.latLng(c[1], c[0] + dx) }).addTo(m);
    }
  });
  if (!tilesBroken) {
    const t = L.tileLayer(TILE, { maxZoom: 19, attribution: ATTR });
    t.on('tileerror', dropTiles);
    t.addTo(m);
    tileLayers.push(t);
  }
  maps[id] = m;
  return m;
}
const pinIcon = (cls = '', txt = '') => L.divIcon({
  className: 'pin ' + cls, html: `<span>${txt ? `<i>${esc(txt)}</i>` : ''}</span>`, iconSize: [30, 40], iconAnchor: [15, 38],
});

/* ================== Главная и настройки ================== */
function renderLevels() {
  $('#levelList').innerHTML = DIFFS.map(d => `
    <div class="lvl"><b>${esc(d.name)}</b><p>${esc(d.desc)}</p><div class="meter" aria-label="Сложность ${d.lvl} из 5"><span style="width:${d.lvl * 20}%"></span></div></div>`).join('');
  $('#diffGrid').innerHTML = DIFFS.map(d => `
    <label class="diff"><input type="radio" name="diff" value="${d.id}" ${d.id === cfg.diff ? 'checked' : ''}>
      <span class="stars" aria-hidden="true">${'●'.repeat(Math.round(d.lvl))}${'○'.repeat(5 - Math.round(d.lvl))}</span>
      <b>${esc(d.name)}</b><small>${esc(d.desc)}</small></label>`).join('');
}

function openSetup(mode, kind) {
  S.mode = mode;
  S.preset = null;
  S.city = null;
  if (kind) { cfg.kind = kind; LS.set('kind', kind); }
  if (mode === 'friend') cfg.kind = 'pano';
  $$('input[name=drawMode]').forEach(r => { r.checked = r.value === cfg.drawMode; });
  $$('input[name=drawRel]').forEach(r => { r.checked = r.value === cfg.drawRel; });
  $('#peekSec').value = cfg.peekSec;
  if (mode === 'circles') { $('#unlimR').checked = cfg.unlimR; $('#unlimT').checked = cfg.unlimT; refreshSetup(); show('setup'); return; }
  $$('input[name=kind]').forEach(r => { r.checked = r.value === cfg.kind; });
  $$('input[name=shapeAns]').forEach(r => { r.checked = r.value === cfg.shapeAns; });
  $$('input[name=move]').forEach(r => { r.checked = r.value === cfg.move; });
  $('#unlimR').checked = cfg.unlimR;
  $('#unlimT').checked = cfg.unlimT;
  refreshSetup();
  show('setup');
}

function refreshSetup() {
  const drawM = S.mode === 'draw' || S.mode === 'flagdraw';
  $('#drawWhatBlock').hidden = !drawM;
  $('#peekRow').hidden = cfg.drawMode !== 'peek';
  $('#drawRelRow').hidden = S.mode !== 'draw';
  $('#factBlock').hidden = S.mode !== 'facts';
  $('#topBlock').hidden = S.mode !== 'top';
  $('#unlimT').closest('.toggle').hidden = drawM || S.mode === 'size' || S.mode === 'facts' || S.mode === 'top';
  const faM = S.mode === 'flagall' || S.mode === 'capall';
  $('#faBlock').hidden = !faM;
  $('#unlimR').closest('.toggle').hidden = faM;
  if (faM) {
    const capM = S.mode === 'capall';
    $('#setupTitle').textContent = capM ? 'Все столицы' : 'Все флаги';
    $('#setupSub').textContent = capM
      ? 'Перед тобой сразу все страны выбранных частей света — флаг и название, и никакой карты. Под каждым флагом впиши столицу этой страны. Порядок любой: нажимай на любую карточку. Застрял — возьми подсказку.'
      : 'Перед тобой сразу все флаги выбранных частей света — и никакой карты. Пиши названия стран в строку: угаданный флаг сразу подпишется. Порядок любой. Застрял — нажми на флаг и возьми подсказку.';
    ['#kindBlock', '#diffBlock', '#qDiffBlock', '#regionBlock', '#moveBlock', '#qTimeRow', '#shapeAnsBlock', '#artWhatBlock', '#clothWhatBlock', '#drawWhatBlock'].forEach(x => { $(x).hidden = true; });
    renderFaSetup();
    $('#unlimTHint').textContent = 'Иначе — сколько минут выберешь ниже';
    $('#faTimeRow').hidden = cfg.unlimT;
    $('#startBtn').textContent = 'Начать';
    return;
  }
  if (S.mode === 'top') {
    $('#setupTitle').textContent = 'Топ';
    $('#setupSub').textContent = 'Тебе дадут задание вроде «Топ-10 самых больших стран мира». Впиши страны или города, которые входят в этот топ. Карты нет. После ответа увидишь весь топ по местам и сами числа.';
    $('#topBlock').hidden = false;
    $$('input[name=topMode]').forEach(x => { x.checked = x.value === cfg.topMode; });
    ['#kindBlock', '#diffBlock', '#regionBlock', '#moveBlock', '#qTimeRow', '#shapeAnsBlock', '#artWhatBlock', '#clothWhatBlock', '#drawWhatBlock', '#faBlock'].forEach(x => { $(x).hidden = true; });
    $('#qDiffBlock').hidden = false; renderQDiffs();
    $('#unlimR').closest('.toggle').hidden = false;
    $('#unlimRTitle').textContent = 'Безлимит топов';
    $('#unlimRHint').textContent = 'Обычно — 5 топов';
    $('#startBtn').textContent = 'Начать';
    return;
  }
  if (S.mode === 'facts') {
    $('#setupTitle').textContent = 'Факты';
    $('#setupSub').textContent = 'Четыре факта о странах, городах и достопримечательностях. Выбери, какой будет набор — три правды и одна ложь или три лжи и одна правда — и что ищешь: ту одну или те три. После ответа увидишь, где правда, а где ложь, и как на самом деле.';
    ['#kindBlock', '#diffBlock', '#qDiffBlock', '#regionBlock', '#moveBlock', '#qTimeRow', '#shapeAnsBlock', '#artWhatBlock', '#clothWhatBlock', '#drawWhatBlock', '#faBlock'].forEach(x => { $(x).hidden = true; });
    $$('input[name=factSet]').forEach(x => { x.checked = x.value === cfg.factSet; });
    $$('input[name=factPick]').forEach(x => { x.checked = x.value === cfg.factPick; });
    $$('input[name=factTopic]').forEach(x => { x.checked = x.value === cfg.factTopic; });
    const t3 = cfg.factSet === 't3';
    $('#factPickOne').textContent = t3 ? 'Ту самую ложь' : 'Ту самую правду';
    $('#factPickThree').textContent = t3 ? 'Все 3 правды' : 'Все 3 лжи';
    $('#qDiffBlock').hidden = false; renderQDiffs();
    $('#unlimR').closest('.toggle').hidden = false;
    $('#unlimRTitle').textContent = 'Безлимит вопросов';
    $('#unlimRHint').textContent = 'Обычно — 10 вопросов';
    $('#startBtn').textContent = 'Начать';
    return;
  }
  if (drawM || S.mode === 'size') {
    const dr = drawM, fl = S.mode === 'flagdraw';
    $('#setupTitle').textContent = fl ? 'Нарисуй флаг' : dr ? 'Нарисуй страну' : 'Размер страны';
    $('#setupSub').textContent = dr
      ? (fl ? 'Тебе назовут страну — нарисуй её флаг: полосы, заливка, круги, звёзды и треугольники нужного цвета. Игра сравнит каждый уголок с настоящим флагом. Если не помнишь — возьми подсказку (цвета, узор или подглядеть) или нажми «Не знаю». После каждого флага — интересный факт о нём.' : 'Тебе назовут страну — нарисуй её контур как можно похожее: по памяти или сначала запомни настоящий контур за выбранные секунды. Размер и место на холсте не важны: игра сама наложит рисунок на настоящую форму и покажет сходство.')
      : 'Две страны в одном масштабе, как на глобусе — без искажений карты. Растяни вторую страну так, чтобы её размер был настоящим по сравнению с первой. На сложных уровнях вторая страна повёрнута, а подсказки с числом нет.';
    ['#kindBlock', '#diffBlock', '#regionBlock', '#moveBlock', '#qTimeRow', '#shapeAnsBlock', '#artWhatBlock', '#clothWhatBlock'].forEach(x => { $(x).hidden = true; });
    $('#qDiffBlock').hidden = false; renderQDiffs();
    $('#unlimRTitle').textContent = fl ? 'Безлимит флагов' : dr ? 'Безлимит рисунков' : 'Безлимит вопросов';
    $('#unlimRHint').textContent = fl ? 'Обычно — 8 флагов' : dr ? 'Обычно — 5 рисунков' : 'Обычно — 10 вопросов';
    $('#startBtn').textContent = dr ? 'Рисовать' : 'Начать';
    return;
  }
  if (S.mode === 'circles') {
    $('#setupTitle').textContent = 'Сколько в круге?';
    $('#setupSub').textContent = 'Рисуй круги на карте мира так, чтобы выполнить задание: собрать жителей, города, столицы или страны. Задания не повторяются, пока не пройдёшь все.';
    ['#kindBlock', '#diffBlock', '#qDiffBlock', '#regionBlock', '#moveBlock', '#qTimeRow'].forEach(x => { $(x).hidden = true; });
    $('#unlimRTitle').textContent = 'Безлимит заданий';
    $('#unlimRHint').textContent = 'Обычно — 5 заданий';
    $('#unlimTHint').textContent = 'Обычно — 3:00 на задание';
    $('#startBtn').textContent = 'Начать';
    return;
  }
  const friend = S.mode === 'friend';
  const quiz = !friend && cfg.kind !== 'pano';
  if (quiz && cfg.region === 'ru' && !mapKind()) cfg.region = 'world';
  const lang = quiz && cfg.kind === 'lang';
  const fruit = quiz && cfg.kind === 'fruit';
  const car = quiz && cfg.kind === 'car';
  const people = quiz && cfg.kind === 'people';
  const food = quiz && cfg.kind === 'food';
  const street = quiz && cfg.kind === 'street';
  const dog = quiz && cfg.kind === 'dog';
  const sweet = quiz && cfg.kind === 'sweet';
  const animal = quiz && cfg.kind === 'animal';
  const holiday = quiz && cfg.kind === 'holiday';
  const art = quiz && cfg.kind === 'art';
  const book = art && cfg.artWhat === 'book';
  $('#artWhatBlock').hidden = !art;
  const cloth = quiz && cfg.kind === 'cloth';
  const beauty = quiz && cfg.kind === 'beauty';
  const instr = quiz && cfg.kind === 'instr', money = quiz && cfg.kind === 'money', famous = quiz && cfg.kind === 'famous';
  const clothTyp = cloth && cfg.clothWhat === 'typ';
  $('#clothWhatBlock').hidden = !cloth;
  $$('input[name=clothWhat]').forEach(x => { x.checked = x.value === cfg.clothWhat; });
  $$('input[name=artWhat]').forEach(x => { x.checked = x.value === cfg.artWhat; });
  const shape = quiz && cfg.kind === 'shape';
  $('#shapeAnsBlock').hidden = !shape;
  $('#setupTitle').textContent = friend ? 'Загадать другу' : lang ? 'Место по языку' : fruit ? 'Экзотический фрукт' : car ? 'Страна марки' : people ? 'Народы мира' : food ? 'Страна по еде' : street ? 'Страна по улице' : dog ? 'Угадай породу' : sweet ? 'Страна по сладости' : animal ? 'Страна по животному' : holiday ? 'Страна по празднику' : beauty ? 'Страна по красоте' : instr ? 'Страна по инструменту' : money ? 'Страна по деньгам' : famous ? 'Знаменитые люди' : cloth ? (clothTyp ? 'Страна по типичной одежде' : 'Страна по национальному костюму') : art ? (book ? 'Страна по книге' : 'Страна по картине') : shape ? 'Страна по контуру' : quiz ? (cfg.kind === 'flag' ? 'Флаги стран' : 'Столицы мира') : 'Стандартная игра';
  $('#setupSub').textContent = friend
    ? 'Выбери сложность — игра будет подсказывать, какие места подходят. Потом выберешь места на карте.'
    : shape ? 'Тебе покажут только очертания страны. На лёгких уровнях — настоящие границы вместе с соседями, на сложных — упрощённая фигура, а в Экстриме — гладкая форма совсем без углов. Карты нет — только фигура.'
    : holiday ? 'Тебе назовут праздник и коротко расскажут, как его отмечают (без названия страны). Если есть фото праздника — покажут и его. Отметь на карте, где его празднуют. После ответа узнаешь, когда он бывает, и интересный факт.'
    : instr ? 'Тебе покажут фото музыкального инструмента и его название (на Экстриме — без названия). Отметь страну, откуда он родом. После ответа узнаешь, как он звучит, и интересный факт.'
    : money ? 'Тебе покажут купюры или монеты. На лёгких уровнях подпишут название валюты. Отметь страну, чьи это деньги. После ответа — что нарисовано на купюрах и интересный факт.'
    : famous ? 'Тебе покажут портрет знаменитого человека, его имя и чем он прославился — без названия страны. Отметь на карте, откуда он. После ответа — интересный факт.'
    : beauty ? 'Тебе покажут фото самого красивого, но типичного для страны вида: лавандовые поля, рисовые террасы, фьорды, скалы с замками… Отметь страну на карте. После ответа узнаешь, что это за место, и интересный факт.'
    : clothTyp ? 'Тебе покажут нарисованного человечка в типичной одежде, в которой ходят по улицам: спортивный костюм гопника, носки с сандалиями, длинный пуховик до пят, футболка сборной… Отметь страну на карте. После ответа — что это за наряд и интересный факт.'
    : cloth ? 'Тебе покажут нарисованного человечка в национальном костюме: кимоно, килт, сари, вышиванка, мариньер с беретом и багетом… Отметь страну на карте. После ответа — название наряда и интересный факт.'
    : book ? 'Тебе покажут обложку книги. Отметь на карте страну, откуда писатель. Важна родина автора, а не где он писал: «Маленького принца» француз написал в Нью-Йорке! Напишешь имя автора — получишь +1500. После ответа — автор, год, о чём книга и что ещё он написал.'
    : art ? 'Тебе покажут знаменитую картину. Отметь на карте страну, откуда художник. Важна родина автора, а не где он писал: голландец Ван Гог работал во Франции! Напишешь имя художника — получишь +1500. После ответа — название, художник, год, смысл картины и другие его работы.'
    : sweet ? 'Тебе покажут шоколадку, конфету или жвачку и её бренд. Отметь на карте страну, где этот бренд придумали. Чем выше сложность, тем больше подвохов: KitKat — не из Швейцарии, Kinder — не из Германии, а Mars и Twix — не из США! После ответа узнаешь город, год и чей бренд сейчас.'
    : animal ? 'Тебе покажут фото дикого животного. Отметь на карте страну, где оно живёт в природе. На карте после ответа — все страны, где оно водится, и места, где его больше всего. На Экстриме названия животного не будет — только фото.'
    : dog ? 'Два этапа. Сначала по фото узнай породу собаки — выбери из вариантов, а на Экстриме напиши сам. Потом откроется карта: отметь страну, где эту породу вывели. Фото и названия — из Википедии, после ответа — интересный факт о породе.'
    : street ? 'Тебе покажут фото типичного жилого района: хрущёвки и сталинки в России, угловые османовские дома в Париже, узкие дома на каналах Амстердама, белый баухаус Тель-Авива… Узнай страну по домам и отметь её на карте. Только типичные дома и улицы — без дверей, подъездов и достопримечательностей.'
    : food ? 'Тебе покажут фото блюда. Отметь на карте страну, откуда оно. После ответа узнаешь название, какой народ его ест, из чего оно и что ещё едят у этого народа.'
    : people ? 'Тебе покажут фото народа — по одежде, лицам и обстановке отметь на карте, где он живёт. После ответа узнаешь, что это за народ и на каком языке он говорит. Идея — по мотивам игры EthnoGuessr; названия и фото — из Википедии.'
    : car ? 'Тебе покажут машину и её марку. Отметь на карте страну, где эту марку основали. После ответа — год основания, город и интересный факт.'
    : fruit ? 'Тебе покажут фото необычного фрукта. Отметь на карте, где он растёт. Если хочешь, напиши его название или кому он родственник — получишь бонус.'
    : lang ? 'Тебе покажут слово на одном из языков мира. Отметь на карте, где живут люди, которые на нём говорят. После ответа узнаешь, что это за язык и как переводится слово.'
    : quiz ? (cfg.kind === 'flag' ? 'Угадай страну по флагу. После каждого ответа — интересный факт о стране.' : 'Угадай столицу по фото города. После ответа — факт о самом городе.')
      : 'Выбери сложность, регион и правила. Места игра подберёт сама.';
  $('#kindBlock').hidden = friend;
  $('#diffBlock').hidden = quiz;
  $('#qDiffBlock').hidden = !quiz;
  if (quiz) renderQDiffs();
  $('#qTimeRow').hidden = !quiz || cfg.unlimT;
  $('#qTime').value = qSeconds();
  $('#regionBlock').hidden = friend;
  $('#moveBlock').hidden = quiz;
  $('#regionPills').innerHTML = REGIONS.filter(r => !(quiz && r[0] === 'ru' && !mapKind())).map(r => `
    <label><input type="radio" name="region" value="${esc(r[0])}" ${r[0] === cfg.region ? 'checked' : ''}><span>${esc(r[1])}</span></label>`).join('');
  $('#moveNote').textContent = MOVES[cfg.move].note + (cfg.move === 'nm' && !useKey() ? ' Без ключа Google работает как «Застывший кадр».' : '');
  $('#unlimRTitle').textContent = friend ? 'Безлимит мест' : quiz ? 'Безлимит вопросов' : 'Безлимит раундов';
  $('#unlimRHint').textContent = friend ? 'Обычно — 5 мест' : lang ? 'Обычно — 10 слов' : fruit ? 'Обычно — 10 фруктов' : car ? 'Обычно — 10 марок' : people ? 'Обычно — 10 народов' : food ? 'Обычно — 10 блюд' : street ? 'Обычно — 10 городов' : dog ? 'Обычно — 10 пород' : sweet ? 'Обычно — 10 сладостей' : holiday ? 'Обычно — 10 праздников' : book ? 'Обычно — 10 книг' : art ? 'Обычно — 10 картин' : animal ? 'Обычно — 10 животных' : quiz ? 'Обычно — 10 вопросов' : 'Обычно — 4 раунда';
  if (lang) $('#unlimRTitle').textContent = 'Безлимит слов';
  if (fruit) $('#unlimRTitle').textContent = 'Безлимит фруктов';
  if (food) $('#unlimRTitle').textContent = 'Безлимит блюд';
  if (street) $('#unlimRTitle').textContent = 'Безлимит городов';
  if (dog) $('#unlimRTitle').textContent = 'Безлимит пород';
  if (sweet) $('#unlimRTitle').textContent = 'Безлимит сладостей';
  if (animal) $('#unlimRTitle').textContent = 'Безлимит животных';
  if (holiday) $('#unlimRTitle').textContent = 'Безлимит праздников';
  if (art) $('#unlimRTitle').textContent = book ? 'Безлимит книг' : 'Безлимит картин';
  if (people) $('#unlimRTitle').textContent = 'Безлимит народов';
  if (car) $('#unlimRTitle').textContent = 'Безлимит марок';
  $('#unlimTHint').textContent = quiz ? 'Иначе — сколько секунд выберешь ниже' : 'Обычно — 2:30 на раунд';
  $('#startBtn').textContent = friend ? 'Выбрать места' : quiz ? 'Начать викторину' : 'Начать игру';
}

/* ================== Игра ================== */
let gmap, guessMarker, hintLayer;

let warnedNoKey = false;
function startGame() {
  googleReady.then(() => {
    if (!useKey() && !panoBlocked && !warnedNoKey) {
      warnedNoKey = true;
      toast('Без ключа Google названия улиц на стрелках скрыть нельзя — добавь ключ в «Настройках»');
    }
  });
  S.rounds = []; S.total = 0; S.idx = -1; S.used = []; S.hintsSpent = [];
  show('game');
  if (!gmap) {
    gmap = makeMap('gmap');
    hintLayer = L.layerGroup().addTo(gmap);
    gmap.on('click', e => placeGuess(e.latlng.wrap()));
  }
  nextRound();
}

let cityLayer;
function cityBounds(c) {
  const dLat = c.r / 111, dLng = c.r / (111 * Math.cos(c.lat * Math.PI / 180));
  return L.latLngBounds([c.lat - dLat, c.lng - dLng], [c.lat + dLat, c.lng + dLng]);
}
function resetGuessView() {
  if (!cityLayer) cityLayer = L.layerGroup().addTo(gmap);
  cityLayer.clearLayers();
  gmap.invalidateSize();
  if (S.city) {
    const b = cityBounds(S.city);
    gmap.setMinZoom(Math.max(1, gmap.getBoundsZoom(b) - 2));
    gmap.setMaxBounds(b.pad(1.5));
    gmap.fitBounds(b);
    L.circle([S.city.lat, S.city.lng], { radius: S.city.r * 1000, color: '#1d3a00', weight: 2, dashArray: '6 8', fill: false, interactive: false }).addTo(cityLayer);
  } else {
    gmap.setMaxBounds(null);
    gmap.setMinZoom(1);
    gmap.setView([25, 10], 1);
  }
}

function placeGuess(ll) {
  S.guess = { lat: ll.lat, lng: ll.lng };
  if (!guessMarker) guessMarker = L.marker(ll, { icon: pinIcon() }).addTo(gmap);
  else guessMarker.setLatLng(ll);
  const b = $('#guessBtn'); b.disabled = false; b.textContent = 'Угадать!';
}

async function nextRound() {
  if (S.busy) return;
  S.busy = true;
  S.idx++;
  const limit = roundLimit();
  if (S.idx >= limit) { S.busy = false; showFinal(); return; }
  show('game');
  $('#loading').hidden = false;
  $('#loadingText').textContent = S.city ? `Гуляем по городу ${S.city.name || ''}…`.replace(' …', '…') : S.idx === 0 ? 'Ищем место на планете…' : 'Летим в новое место…';
  // Сброс раунда
  S.guess = null; S.hintsUsed = [];
  if (guessMarker) { guessMarker.remove(); guessMarker = null; }
  hintLayer.clearLayers();
  resetGuessView();
  $('#guessBtn').disabled = true; $('#guessBtn').textContent = 'Поставь точку на карте';
  $('#hintLog').innerHTML = ''; $('#hintMenu').hidden = true; $('#hintsToggle').setAttribute('aria-expanded', 'false');
  renderHints();
  $('#guessBox').classList.remove('open', 'big');
  $('#mapGrow').setAttribute('aria-pressed', 'false');

  let loc;
  try {
    if (S.preset) {
      const p = S.preset[S.idx];
      loc = { lat: p[0], lng: p[1], heading: p[2] || 0, cc: p[3] || null, name: p[4] || null, district: p[4] || null };
      await googleReady;
      if (useKey()) {
        try { const data = await findOfficialPano({ lat: loc.lat, lng: loc.lng }, 100); loc.pano = data.location.pano; } catch { /* покажем по координатам */ }
      } else {
        // место от друга: ищем рядом настоящую панораму Google, а не фото из кабинета
        try { const f = await freePanoNear(loc.lat, loc.lng, [50, 150, 400]); if (f) Object.assign(loc, { lat: f.lat, lng: f.lng, pano: f.pano }); } catch { /* как есть */ }
      }
      await googleReachable;
    } else {
      await googleReachable;
      loc = await genLocation(curDiff(), S.used);
    }
    await Promise.race([ensureInfo(loc), new Promise(r => setTimeout(r, 3500))]);
  } catch (e) {
    console.error(e);
    loc = pickCurated(curDiff(), S.used);
  }
  S.loc = loc;
  S.used.push(loc);
  $('#hudRound').textContent = `${S.idx + 1}${limit === Infinity ? '' : ' / ' + limit}`;
  $('#hudScore').textContent = fmtInt(S.total);
  showPano(loc);
  setTimeout(() => { $('#loading').hidden = true; }, useKey() ? 300 : 1200);
  startTimer();
  S.busy = false;
}

let warnedNm = false;
function curMove() {
  const m = S.preset ? (S.challengeMove || 'move') : cfg.move;
  if (m === 'nm' && !useKey()) {
    if (!warnedNm && !panoBlocked) { warnedNm = true; toast('Без ключа Google «Без движения» работает как «Застывший кадр»'); }
    return 'nmpz';
  }
  return m;
}
const moveOpts = m => ({
  linksControl: m === 'move', clickToGo: m === 'move', keyboardShortcuts: m === 'move',
  panControl: m !== 'nmpz', zoomControl: m !== 'nmpz', scrollwheel: m !== 'nmpz', disableDoubleClickZoom: m !== 'move',
});

function showPano(loc) {
  const div = $('#pano'), fr = $('#panoFrame');
  const m = curMove();
  $('#panoLock').hidden = m !== 'nmpz';
  $('#toStart').hidden = m === 'nmpz';
  if (useKey()) {
    fr.hidden = true; fr.src = 'about:blank'; div.hidden = false;
    div.querySelector('.blocked')?.remove();
    if (!pano) pano = new gm.StreetViewPanorama(div, PANO_OPTS());
    pano.setOptions(moveOpts(m));
    if (loc.pano) pano.setPano(loc.pano);
    else {
      pano.setPosition({ lat: loc.lat, lng: loc.lng });
      findOfficialPano({ lat: loc.lat, lng: loc.lng }, 100, false).then(d => { if (S.loc === loc) { loc.pano = d.location.pano; pano.setPano(loc.pano); } }).catch(() => {});
    }
    pano.setPov({ heading: loc.heading || 0, pitch: 0 });
    pano.setZoom(0);
    pano.setVisible(true);
  } else if (panoBlocked) {
    fr.hidden = true; div.hidden = false;
    div.innerHTML = BLOCK_MSG;
  } else {
    div.hidden = true; fr.hidden = false;
    fr.src = embedUrl(loc.lat, loc.lng, loc.heading, loc.pano);
  }
}

function startTimer() {
  clearInterval(S.timer);
  const lim = timeLimit();
  const el = $('#timer');
  el.classList.remove('low');
  if (!lim) { el.textContent = '∞ без лимита'; el.classList.add('inf'); return; }
  el.classList.remove('inf');
  S.deadline = Date.now() + lim * 1000;
  const tick = () => {
    const left = Math.max(0, (S.deadline - Date.now()) / 1000);
    el.textContent = fmtTime(Math.ceil(left));
    el.classList.toggle('low', left <= 15);
    if (left <= 0) { clearInterval(S.timer); submitGuess(true); }
  };
  tick();
  S.timer = setInterval(tick, 250);
}

/* ---------- Подсказки ---------- */
function renderHints() {
  const left = hintList().length - S.hintsSpent.length;
  $('#hintsLeft').textContent = left;
  $('#hintMenu').innerHTML = hintList().map(h => `
    <button type="button" data-hint="${h.id}" ${S.hintsSpent.includes(h.id) ? 'disabled' : ''}>
      <b>${esc(h.t)}</b><small>${esc(h.d)}</small></button>`).join('');
}

const SHADE = { color: '#1d3a00', weight: 0, fillColor: '#1d3a00', fillOpacity: .6, interactive: false };
function useHint(id) {
  if (S.hintsSpent.includes(id) || !S.loc) return;
  const loc = S.loc;
  let text = '';
  if (S.city) text = cityHint(id, loc);
  else if (id === 'ns') {
    const north = loc.lat >= 0;
    hintLayer.addLayer(L.rectangle(north ? [[-89, -1080], [0, 1080]] : [[0, -1080], [89, 1080]], SHADE));
    text = north ? 'Место в Северном полушарии' : 'Место в Южном полушарии';
  } else if (id === 'ew') {
    const east = loc.lng >= 0;
    for (let k = -3; k <= 3; k++) {
      const w = east ? -180 + 360 * k : 360 * k;
      hintLayer.addLayer(L.rectangle([[-89, w], [89, w + 180]], SHADE));
    }
    text = east ? 'Место в Восточном полушарии' : 'Место в Западном полушарии';
  } else if (id === 'cont') {
    const c = continentOf(loc);
    text = `Часть света: ${c}`;
    const b = G.continentBounds[c];
    if (b) {
      hintLayer.addLayer(L.rectangle(b, { color: '#ffd23f', weight: 3, dashArray: '8 8', fill: false, interactive: false }));
      gmap.fitBounds(b);
    }
  } else if (id === 'circle') {
    const R = 1500;
    const center = destination(loc, Math.random() * R * .6, Math.random() * 360);
    const c = L.circle(center, { radius: R * 1000, color: '#ffd23f', weight: 3, fillColor: '#8cd317', fillOpacity: .15, interactive: false });
    hintLayer.addLayer(c);
    gmap.fitBounds(c.getBounds());
    text = 'Ответ где-то внутри жёлтого круга (1500 км)';
  } else if (id === 'letter') {
    const name = loc.country || regionName(loc.cc);
    text = name ? `Страна начинается на «${name[0].toUpperCase()}»` : 'Страну определить не удалось';
  }
  S.hintsUsed.push(id);
  S.hintsSpent.push(id);
  const li = document.createElement('li'); li.textContent = text; $('#hintLog').appendChild(li);
  renderHints();
  $('#hintMenu').hidden = true;
  $('#hintsToggle').setAttribute('aria-expanded', 'false');
  if (window.matchMedia('(max-width:700px)').matches && id !== 'letter') openMobileMap(true);
}

function cityHint(id, loc) {
  const c = S.city;
  const ext = c.r * 3, dLat = ext / 111, dLng = ext / (111 * Math.cos(c.lat * Math.PI / 180));
  if (id === 'ns') {
    const north = loc.lat >= c.lat;
    hintLayer.addLayer(L.rectangle(north ? [[c.lat - dLat, c.lng - dLng], [c.lat, c.lng + dLng]] : [[c.lat, c.lng - dLng], [c.lat + dLat, c.lng + dLng]], SHADE));
    return north ? 'Место в северной половине города' : 'Место в южной половине города';
  }
  if (id === 'ew') {
    const east = loc.lng >= c.lng;
    hintLayer.addLayer(L.rectangle(east ? [[c.lat - dLat, c.lng - dLng], [c.lat + dLat, c.lng]] : [[c.lat - dLat, c.lng], [c.lat + dLat, c.lng + dLng]], SHADE));
    return east ? 'Место в восточной половине города' : 'Место в западной половине города';
  }
  if (id === 'cont') return loc.district ? `Район: ${loc.district}` : 'Название района неизвестно';
  if (id === 'circle') {
    const R = Math.max(.3, c.r / 4);
    const center = destination(loc, Math.random() * R * .6, Math.random() * 360);
    const circ = L.circle(center, { radius: R * 1000, color: '#ffd23f', weight: 3, fillColor: '#8cd317', fillOpacity: .15, interactive: false });
    hintLayer.addLayer(circ);
    gmap.fitBounds(circ.getBounds());
    return `Ответ внутри жёлтого круга (${fmtDist(R)})`;
  }
  const d = haversine(c, loc);
  hintLayer.addLayer(L.circle([c.lat, c.lng], { radius: Math.max(50, d * 1000), color: '#ffd23f', weight: 4, dashArray: '10 8', fill: false, interactive: false }));
  return `Примерно ${fmtDist(d)} от центра города — где-то на жёлтом кольце`;
}

/* ---------- Ответ ---------- */
function submitGuess(timeout = false) {
  if (!S.loc || $('#game').hidden) return;
  clearInterval(S.timer);
  const loc = S.loc;
  const g = S.guess;
  const dist = g ? haversine(g, loc) : null;
  const score = g ? (S.city ? scoreCity(dist, S.city.r) : scoreFor(dist)) : 0;
  const r = { loc, guess: g, dist, score, hints: S.hintsUsed.length, timeout: timeout && !g };
  S.rounds.push(r);
  S.total += score;
  S.loc = null;
  if (pano) pano.setVisible(false);
  $('#panoFrame').src = 'about:blank';
  showResult(r);
}

let rmap, rLayer;
function showResult(r) {
  show('result');
  if (!rmap) { rmap = makeMap('rmap'); rLayer = L.layerGroup().addTo(rmap); }
  rLayer.clearLayers();
  const a = [r.loc.lat, r.loc.lng];
  L.marker(a, { icon: pinIcon('actual') }).addTo(rLayer);
  if (r.guess) {
    // Рисуем линию по кратчайшему пути через линию перемены дат
    let gl = r.guess.lng;
    if (gl - r.loc.lng > 180) gl -= 360; else if (r.loc.lng - gl > 180) gl += 360;
    const g = [r.guess.lat, gl];
    L.marker(g, { icon: pinIcon() }).addTo(rLayer);
    L.polyline([g, a], { color: '#1d3a00', weight: 4, dashArray: '10 10' }).addTo(rLayer);
    setTimeout(() => { rmap.invalidateSize(); rmap.fitBounds([g, a], { padding: [60, 60], maxZoom: S.city ? 17 : 14 }); }, 60);
  } else {
    setTimeout(() => { rmap.invalidateSize(); rmap.setView(a, S.city ? 14 : 4); }, 60);
  }
  const limit = roundLimit();
  $('#rRound').textContent = `Раунд ${S.idx + 1}${limit === Infinity ? '' : ' из ' + limit}`;
  $('#rScore').textContent = fmtInt(r.score);
  $('#rBar').style.width = '0';
  setTimeout(() => { $('#rBar').style.width = (r.score / 50) + '%'; }, 80);
  const rt = r.guess ? answerTier(r.dist, S.city ? [.1, .4, 1.5, 4, 10] : [25, 200, 750, 2000, 5000]) : null;
  $('#rTier').textContent = rt ? rt.t : (r.timeout ? 'Время вышло' : 'Без ответа');
  $('#rTier').className = 'r-tier ' + (rt ? rt.cls : 'bad');
  $('#rDist').textContent = r.guess
    ? `Твоя точка в ${fmtDist(r.dist)} от правильного места`
    : (r.timeout ? 'Время вышло, точка не поставлена' : 'Точка не поставлена');
  const place = [r.loc.name, r.loc.country].filter(Boolean).join(', ');
  $('#rPlace').textContent = place ? `Это было: ${place}` : '';
  const fact = S.city ? '' : factFor(r.loc.cc);
  $('#rFact').hidden = !fact;
  $('#rFact').innerHTML = fact ? `<b>Знаешь ли ты?</b> ${esc(fact)}` : '';
  const last = S.idx + 1 >= limit;
  $('#nextBtn').textContent = last ? 'Итоги игры' : 'Следующий раунд';
  $('#endBtn').hidden = !(limit === Infinity);
}

let fmap, fLayer;
function verdict(p) {
  if (p >= .9) return 'Легенда географии! Ты будто живёшь на всех континентах сразу.';
  if (p >= .7) return 'Отличный результат — настоящий путешественник.';
  if (p >= .5) return 'Хорошо! Ещё пара игр — и будешь узнавать страны по столбам.';
  if (p >= .25) return 'Неплохо для начала. Присматривайся к знакам и сторонам движения.';
  return 'Планета большая! Попробуй подсказки — они здорово помогают.';
}
function showFinal() {
  clearInterval(S.timer);
  show('final');
  const n = S.rounds.length;
  const max = n * 5000;
  $('#fScore').textContent = fmtInt(S.total);
  $('#fMax').textContent = fmtInt(max);
  $('#fSub').textContent = `Итоги · ${S.city ? 'город ' + (S.city.name || '') : diffName(curDiff())} · ${n} ${plural(n, 'раунд', 'раунда', 'раундов')}`;
  $('#fVerdict').textContent = n ? verdict(S.total / max) : 'Ни одного раунда не сыграно.';
  $('#roundList').innerHTML = S.rounds.map((r, i) => `
    <li><span class="n">${i + 1}</span>
      <span>${esc([r.loc.name, r.loc.country].filter(Boolean).join(', ') || 'Место ' + (i + 1))}
      <small>${r.guess ? fmtDist(r.dist) : 'без ответа'}${r.hints ? ` · подсказок: ${r.hints}` : ''}</small></span>
      <span class="pts">${fmtInt(r.score)}</span></li>`).join('');
  if (!fmap) { fmap = makeMap('fmap'); fLayer = L.layerGroup().addTo(fmap); }
  fLayer.clearLayers();
  const pts = [];
  S.rounds.forEach((r, i) => {
    const a = [r.loc.lat, r.loc.lng]; pts.push(a);
    L.marker(a, { icon: pinIcon('actual pin-num', String(i + 1)) }).addTo(fLayer);
    if (r.guess) {
      let gl = r.guess.lng;
      if (gl - r.loc.lng > 180) gl -= 360; else if (r.loc.lng - gl > 180) gl += 360;
      const g = [r.guess.lat, gl]; pts.push(g);
      L.marker(g, { icon: pinIcon('pin-num', String(i + 1)) }).addTo(fLayer);
      L.polyline([g, a], { color: '#1d3a00', weight: 3, dashArray: '8 8' }).addTo(fLayer);
    }
  });
  setTimeout(() => { fmap.invalidateSize(); if (pts.length) fmap.fitBounds(pts, { padding: [40, 40], maxZoom: S.city ? 16 : 6 }); }, 60);
  $('#againBtn').textContent = S.preset ? 'Сыграть задание ещё раз' : 'Играть ещё';
}
const plural = (n, a, b, c) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? a : (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) ? b : c; };

function openMobileMap(open) {
  $('#guessBox').classList.toggle('open', open);
  if (open) setTimeout(() => gmap.invalidateSize(), 50);
}

/* ================== Викторина: флаги и столицы ================== */
const T = window.TRIVIA || { trivia: {}, cities: {}, wikiTitle: {}, kids: [], easy: [], aliases: {} };
const QDIFFS = [
  { id: 'kids', name: 'Для малышей', desc: 'Самые известные страны, 3 непохожих варианта', lvl: 1 },
  { id: 'easy', name: 'Легко', desc: 'Известные страны, 4 варианта', lvl: 2 },
  { id: 'normal', name: 'Нормально', desc: 'Страны средней известности, 4 варианта', lvl: 3 },
  { id: 'hard', name: 'Сложно', desc: 'Малоизвестные страны, все варианты с одного континента', lvl: 4 },
  { id: 'extreme', name: 'Экстрим', desc: 'Малоизвестные страны, ответ пишешь сам', lvl: 5 },
];
const Q = { kind: 'flag', pool: [], order: [], idx: -1, score: 0, mistakes: [], timer: 0, answered: false, limit: 10, region: 'world', diff: 'normal', seq: 0 };
const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const flagSrc = cc => `flags/${cc}.svg`;
const mapKind = () => ['lang', 'fruit', 'car', 'people', 'food', 'street', 'dog', 'sweet', 'animal', 'holiday', 'art', 'cloth', 'beauty', 'instr', 'money', 'famous'].includes(cfg.kind);
const timeKey = () => mapKind() ? 'lTime' : 'qTime';
const qSeconds = () => Math.min(600, Math.max(5, Math.round(+cfg[timeKey()]) || (mapKind() ? 45 : 20)));

function renderQDiffs() {
  const LD = { kids: 'Самые известные языки: английский, китайский, японский…', easy: 'Известные языки разных стран', normal: 'Языки поменьше: от эстонского до зулу', hard: 'Языки народов без своих стран: баскский, маори, кечуа…', extreme: 'Редкие языки: айнский, ненецкий, чаморро…' };
  const HD = { kids: 'Известные страны, настоящие границы и соседи вокруг', easy: 'Настоящие границы с соседями, страны известнее', normal: 'Точный контур без соседей', hard: 'Упрощённый контур, без мелких островов, страны малоизвестные', extreme: 'Гладкая фигура без углов, только главный кусок страны' };
  const GD = { kids: 'Самые известные: лабрадор, мопс, такса — из 3 непохожих', easy: 'Известные породы, 4 варианта', normal: 'Шарпей, басенджи, бигль, борзая…', hard: 'Редкие породы, варианты похожие друг на друга', extreme: 'Самые редкие породы, название пишешь сам' };
  const WD = { kids: 'Snickers, Nutella, Haribo, Toblerone… — без подвохов', easy: 'Известные бренды и первые подвохи: KitKat, Mars, Kinder', normal: 'Больше подвохов: Skittles, Milka, PEZ, Mentos…', hard: 'Много подвохов и американских брендов, которые не из США', extreme: 'Сплошные подвохи и редкие бренды со всего мира' };
  const AD = { kids: 'Кенгуру, панда, коала, жираф, тигр…', easy: 'Плюс утконос, капибара, комодский варан, як…', normal: 'Окапи, квокка, аксолотль, сайгак, долгопят…', hard: 'Редкие: гелада, нарвал, зубр, викунья, саола…', extreme: 'Самые редкие, и названия животного не будет' };
  const HOD = { kids: 'Праздник Весны, Хэллоуин, Масленица, Холи…', easy: 'Плюс Сонгкран, Томатина, Навруз, Наадам…', normal: 'Чхусок, Обон, Синтерклас, Фальяс, Инти Райми…', hard: 'Ночь Бёрнса, Тимкат, Понгал, Джанкану…', extreme: 'Самые редкие праздники со всего мира' };
  const ITD = { kids: 'Балалайка, волынка, ситар, укулеле, диджериду…', easy: 'Плюс кото, эрху, джембе, банджо, табла…', normal: 'Кора, чаранго, дудук, домбра, морин хуур…', hard: 'Кантеле, никельхарпа, ханг, цимбалы…', extreme: 'Самые редкие инструменты, без названия' };
  const MOD = { kids: 'Рубль, доллар, евро, иена, юань — с названием', easy: 'Плюс франк, злотый, реал, гривна, старые марка и лира — с названием', normal: 'Кроны, тенге, лира, рэнд — без названия', hard: 'Вона, бат, шекель, дирхам — без названия', extreme: 'Ариари, кина, сомони, гурд и ещё сотня — без названия' };
  const FMD = { kids: 'Гагарин, Эйнштейн, Моцарт, Пеле, Месси…', easy: 'Плюс Чаплин, Колумб, Мандела, Боб Марли…', normal: 'Нобель, Гауди, Амундсен, Хокусай…', hard: 'Сибелиус, Седжон, Авиценна, Тенцинг…', extreme: 'Самые сложные' };
  const BTD = { kids: 'Пирамиды, Тадж-Махал, Фудзи, Гранд-Каньон, лаванда…', easy: 'Плюс Санторини, Хоббитон, Каппадокия, Мачу-Пикчу…', normal: 'Хальштат, Метеоры, Чефчауэн, Шоколадные холмы…', hard: 'Сан-Марино, Плитвице, Иссык-Куль, Регистан…', extreme: 'Самые неожиданные виды: Радужная гора, сеноты, Чарын…' };
  const CLD = cfg.clothWhat === 'typ'
    ? { kids: 'Гопник, джентльмен с зонтом, футболка сборной Бразилии', easy: 'Плюс матроска, носки с сандалиями, всё оранжевое…', normal: 'Сарариман, свитер с узором, гавайская рубашка…', hard: 'Длинный пуховик, пижама на улице, панамская шляпа…', extreme: 'Самые хитрые наряды' }
    : { kids: 'Кимоно, килт, сари, сомбреро, вышиванка…', easy: 'Плюс ханбок, ципао, гаучо, аозай…', normal: 'Бунад, чоха, дээл, гхо, кенте…', hard: 'Ак-калпак, матьо, гакти саамов, уасо…', extreme: 'Самые редкие костюмы' };
  const PTD = cfg.artWhat === 'book'
    ? { kids: 'Гарри Поттер, Пиноккио, Винни-Пух, Пеппи…', easy: 'Плюс Маленький принц, Дон Кихот, Хайди…', normal: 'Старик и море, Книга джунглей, Бэмби…', hard: 'Плюс Повесть о Гэндзи, Швейк, Камо грядеши…', extreme: 'Самые редкие книги разных стран' }
    : { kids: 'Мона Лиза, Звёздная ночь, Крик, Богатыри… Название картины видно', easy: 'Известные картины, название видно', normal: 'Без названия: Ночной дозор, Поцелуй, Менины…', hard: 'Без названия, много подвохов', extreme: 'Самые сложные картины разных стран, без названия' };
  const SD = { kids: 'Самые узнаваемые: Россия, Франция, Нидерланды, Япония…', easy: 'Плюс Германия, Испания, Корея, Мексика, Сингапур…', normal: 'Плюс Польша, Швеция, Вена, Тбилиси, Ханой…', hard: 'Плюс Минск, Белград, Ташкент, Лагос, Лима…', extreme: 'Только сложные: Болгария, Иран, Индонезия, Чили…' };
  const ED = { kids: 'Пицца, суши, борщ, тако, плов…', easy: 'Фо, кимчи, гуляш, фейжоада, бешбармак…', normal: 'Инджера, джоллоф, асадо, ренданг, тажин…', hard: 'Бууз, момо, фуфу, амок, хоровац…', extreme: 'Хаукарль, строганина, балют, лютефиск…' };
  const PD = { kids: 'Японцы, масаи, инуиты, маори…', easy: 'Известные народы: казахи, тибетцы, зулусы…', normal: 'Грузины, якуты, сомалийцы, баски, кечуа…', hard: 'Буряты, навахо, йоруба, тувинцы…', extreme: 'Ненцы, айны, нивхи, лакота, гагаузы…' };
  const CD = { kids: 'Самые известные: Toyota, BMW, Ferrari, Лада…', easy: 'Известные марки: Audi, Honda, Volvo, УАЗ…', normal: 'Citroën, Subaru, Aston Martin, BYD, Dacia…', hard: 'Редкие: Koenigsegg, Tatra, Proton, Togg…', extreme: 'Самые редкие: Rimac, VinFast, Laraki, Spyker…' };
  const FD = { kids: 'Знакомые фрукты: манго, ананас, киви, кокос…', easy: 'Знакомые и не очень: личи, маракуйя, фейхоа', normal: 'Личи, папайя, рамбутан, дуриан, джекфрут…', hard: 'Тропические диковинки: мангостин, кивано, черимойя…', extreme: 'Совсем редкие: купуасу, акки, нони, чудо-ягода…' };
  const DWD = { kids: 'Самые известные страны, мягкая оценка', easy: 'Известные страны', normal: 'Страны средней известности', hard: 'Малоизвестные страны, строже оценка', extreme: 'Самые малоизвестные, очень строгая оценка' };
  const DWF = { kids: 'Известные флаги; в палитре только нужные цвета', easy: 'Известные флаги; в палитре нужные цвета и пара лишних', normal: 'Флаги средней известности, все цвета', hard: 'Малоизвестные флаги, строже оценка', extreme: 'Самые малоизвестные флаги, очень строгая оценка' };
  const ZD = { kids: 'Известные страны, разница в размере заметная', easy: 'Известные страны и подсказка с числом', normal: 'Страны средней известности', hard: 'Малоизвестные; вторая страна повёрнута, без числа', extreme: 'Похожие по размеру, повёрнуты, без числа' };
  const FTD = { kids: 'Самые известные факты, ложь заметная', easy: 'Известные факты', normal: 'Факты посложнее', hard: 'Для знатоков, ложь похожа на правду', extreme: 'Самые хитрые факты' };
  const TPD = { kids: 'Самые большие страны, самые населённые…', easy: 'Маленькие страны Европы, туризм, экономика…', normal: 'Площади континентов, северные столицы, небоскрёбы…', hard: 'Нефть, вино, чай, автомобили…', extreme: 'Места с 11-го по 20-е, ЮНЕСКО и самое сложное' };
  const MD = S.mode === 'flagdraw' ? DWF : S.mode === 'draw' ? DWD : S.mode === 'size' ? ZD : S.mode === 'facts' ? FTD : S.mode === 'top' ? TPD : null;
  $('#qDiffGrid').innerHTML = QDIFFS.map(d => ({ ...d, desc: MD ? MD[d.id] : cfg.kind === 'lang' ? LD[d.id] : cfg.kind === 'fruit' ? FD[d.id] : cfg.kind === 'car' ? CD[d.id] : cfg.kind === 'people' ? PD[d.id] : cfg.kind === 'food' ? ED[d.id] : cfg.kind === 'street' ? SD[d.id] : cfg.kind === 'dog' ? GD[d.id] : cfg.kind === 'sweet' ? WD[d.id] : cfg.kind === 'animal' ? AD[d.id] : cfg.kind === 'holiday' ? HOD[d.id] : cfg.kind === 'art' ? PTD[d.id] : cfg.kind === 'cloth' ? CLD[d.id] : cfg.kind === 'beauty' ? BTD[d.id] : cfg.kind === 'instr' ? ITD[d.id] : cfg.kind === 'money' ? MOD[d.id] : cfg.kind === 'famous' ? FMD[d.id] : cfg.kind === 'shape' ? HD[d.id] : d.desc })).map(d => `
    <label class="diff"><input type="radio" name="qdiff" value="${d.id}" ${d.id === cfg.qDiff ? 'checked' : ''}>
      <span class="stars" aria-hidden="true">${'●'.repeat(d.lvl)}${'○'.repeat(5 - d.lvl)}</span>
      <b>${esc(d.name)}</b><small>${esc(d.desc)}</small></label>`).join('');
}

/* --- Фото столиц из Википедии (загружаются во время игры) --- */
// Берём английскую статью: там у столиц обычно коллаж или панорама. Из картинок статьи выбираем
// виды города (skyline, panorama, montage, view…), а карты, гербы, флаги и схемы отбрасываем.
const PHOTO_GOOD = /skyline|panoram|montage|collage|cityscape|city[ _-]?view|view[ _-]of|aerial|downtown|overview|from[ _-]above|by[ _-]night|at[ _-]night|центр|вид[ _]на|панорам/i;
const PHOTO_BAD = /flag|coat[ _-]of[ _-]arms|emblem|seal[ _.]|logo|\bmap\b|_map|map_|locator|location|plan[ _.]|diagram|chart|population|climate|signature|portrait|герб|флаг|карта|\.svg|\.gif|\.tif/i;
// Старые снимки, гравюры и картины — непохожи на нынешний город
const PHOTO_OLD = /(^|[^0-9])(1[5-8]\d\d|19[0-7]\d)([^0-9]|$)|engraving|lithograph|painting|drawing|illustration|sketch|ancient|circa|postcard|photochrom|gravure|гравюр|картин|рисун/i;
// Виды, по которым не понять город: только море, небо, пустыня
const PHOTO_DULL = /sea|ocean|coast|beach|bay|harbou?r|port[ _]|sunset|sunrise|море|пляж|залив/i;
const wikiCache = {}, ruCache = {};
function wikiGet(url) {
  const ctl = new AbortController();
  const to = setTimeout(() => ctl.abort(), 7000);
  return fetch(url, { signal: ctl.signal }).then(r => r.ok ? r.json() : null).catch(() => null).finally(() => clearTimeout(to));
}
const wikiPath = t => encodeURIComponent(t.replace(/ /g, '_'));
// Википедия отдаёт уменьшенные копии только стандартных размеров — нестандартные (320px, 640px…) округляем вниз
const THUMB_STEPS = [120, 250, 330, 500, 960, 1280];
const stdThumb = src => !src ? src : src.replace(/\/(\d+)px-/, (m, w) => { w = +w; if (THUMB_STEPS.includes(w)) return m; const s = THUMB_STEPS.filter(x => x <= w).pop() || 120; return '/' + s + 'px-'; });
const bigThumb = (src, w) => stdThumb(src && /\/\d+px-/.test(src) && w > 960 ? src.replace(/\/\d+px-/, '/960px-') : src);
// Открывается ли Википедия вообще (в артефакте Claude внешние сайты заблокированы)
let wikiReach = null;
const wikiReachable = () => wikiReach || (wikiReach = wikiGet('https://en.wikipedia.org/w/api.php?action=query&meta=siteinfo&format=json&formatversion=2&origin=*').then(d => !!d));
const SITE_URL = 'https://abbotvin.github.io/geogadai/';
function photoMissing(el) {
  wikiReachable().then(ok => {
    el.innerHTML = ok ? 'Фото не загрузилось' : `Фото из Википедии здесь заблокированы — так устроены артефакты Claude. <a href="${SITE_URL}" target="_blank" rel="noopener">Открой игру на сайте</a> — там фото работают.`;
    el.hidden = false;
  });
}
function photoCands(cc) {
  if (wikiCache[cc]) return wikiCache[cc];
  wikiCache[cc] = (async () => {
    const title = T.enTitle && T.enTitle[cc];
    const out = [];
    const add = u => { if (u && !PHOTO_BAD.test(decodeURIComponent(u)) && !out.includes(u)) out.push(stdThumb(u.startsWith('//') ? 'https:' + u : u)); };
    if (title) {
      const [sum, media] = await Promise.all([
        wikiGet('https://en.wikipedia.org/api/rest_v1/page/summary/' + wikiPath(title)),
        wikiGet('https://en.wikipedia.org/api/rest_v1/page/media-list/' + wikiPath(title)),
      ]);
      const lead = sum && (sum.thumbnail?.source ? bigThumb(sum.thumbnail.source, sum.originalimage?.width || 0) : sum.originalimage?.source);
      const leadOk = lead && !PHOTO_OLD.test(decodeURIComponent(lead));
      // 1) главная картинка английской статьи — у столиц это почти всегда современный коллаж или вид города
      if (leadOk) { add(lead); if (lead !== sum.thumbnail?.source) add(sum.thumbnail?.source); }
      // 2) главная картинка русской статьи
      const ru = await ruSummary(C.capitals[cc]);
      if (ru?.thumb && !PHOTO_OLD.test(decodeURIComponent(ru.thumb))) add(ru.thumb);
      // 3) запасной вариант — современный вид города из самой статьи
      if (!out.length) {
        const views = (media?.items || []).filter(it => it.type === 'image' && it.srcset?.length).map((it, i) => {
          const txt = decodeURIComponent(it.title || '') + ' ' + (it.caption?.text || '');
          if (PHOTO_BAD.test(txt) || PHOTO_OLD.test(txt) || PHOTO_DULL.test(txt) || !PHOTO_GOOD.test(txt)) return null;
          return { src: it.srcset[it.srcset.length - 1].src, i };
        }).filter(Boolean);
        views.slice(0, 2).forEach(v => add(v.src));
      }
    }
    if (!out.length) {
      const ru = await ruSummary(C.capitals[cc]);
      if (ru?.thumb) add(ru.thumb);
    }
    return out;
  })();
  return wikiCache[cc];
}
// Русская статья — для факта о городе (если его нет в нашем списке) и как запасное фото
function ruSummary(name) {
  if (ruCache[name]) return ruCache[name];
  const titles = [...new Set([T.wikiTitle[name] || name, `${name} (город)`])];
  ruCache[name] = (async () => {
    for (const t of titles) {
      const j = await wikiGet('https://ru.wikipedia.org/api/rest_v1/page/summary/' + wikiPath(t));
      if (!j || j.type === 'disambiguation') continue;
      const first = (j.extract || '').split(/(?<=[.!?])\s+(?=[А-ЯЁA-Z])/)[0].replace(/\s*\([^)]*\)/g, '').trim();
      const text = first.length > 230 ? first.slice(0, 227).replace(/\s\S*$/, '') + '…' : first;
      return { text, thumb: j.thumbnail ? bigThumb(j.thumbnail.source, j.originalimage?.width || 0) : null };
    }
    return { text: '', thumb: null };
  })();
  return ruCache[name];
}
function preloadImg(src) {
  return new Promise(res => {
    if (!src) return res(false);
    const im = new Image();
    const to = setTimeout(() => res(false), 8000);
    im.onload = () => { clearTimeout(to); res(true); };
    im.onerror = () => { clearTimeout(to); res(false); };
    im.src = src;
  });
}
const photoFor = cc => photoCands(cc).then(async list => {
  for (const src of list) if (await preloadImg(src)) return src;
  return null;
});
function prefetchNext() {
  if (Q.kind !== 'capital') return;
  const cc = Q.order[(Q.idx + 1) % Q.order.length];
  if (cc) photoFor(cc);
}

/* --- Проверка ответа в «Экстриме» --- */
const norm = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]/g, '');
function lev(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
function answersFor(cc) {
  if (Q.kind !== 'capital') {
    const list = [countryName(cc), ...(T.aliases[cc] || [])];
    try { list.push(new Intl.DisplayNames(['ru'], { type: 'region' }).of(cc.toUpperCase())); } catch (e) { /* нет Intl */ }
    return list;
  }
  const cap = C.capitals[cc];
  return [cap, ...(T.aliases[cap] || [])];
}
function isRightTyped(text, cc) {
  const t = norm(text);
  if (!t) return false;
  return answersFor(cc).some(a => {
    const n = norm(a);
    if (n === t) return true;
    const d = lev(t, n);
    return (n.length > 5 && d <= 1) || (n.length > 9 && d <= 2);
  });
}

// 0 — знают все, 3 — самые малоизвестные
const tierCache = {};
function tierOf(cc) {
  const kind = Q.kind === 'capital' ? 'capital' : 'flag';
  const key = kind + cc;
  if (tierCache[key] === undefined) {
    const t = (T.tiers?.[kind] || []).findIndex(list => list.split(' ').includes(cc));
    tierCache[key] = t < 0 ? 3 : t;
  }
  return tierCache[key];
}

function startQuiz() {
  loadCircData().catch(() => {});
  Q.kind = cfg.kind;
  Q.diff = cfg.qDiff;
  Q.region = cfg.region === 'ru' ? 'world' : cfg.region;
  const all = Object.keys(C.capitals).concat(Q.kind !== 'capital' ? ['il'] : []);
  const inReg = cc => Q.region === 'world' || C.region(cc).includes(Q.region);
  const region = all.filter(inReg);
  // Какие уровни известности берём для каждой сложности
  const LEVELS = { kids: [0], easy: [0, 1], normal: [1, 2], hard: [2, 3], extreme: [2, 3] }[Q.diff] || [0, 1, 2, 3];
  let pool = region.filter(cc => LEVELS.includes(tierOf(cc)));
  // В маленькой части света может не хватить стран — добавляем ближайшие уровни
  for (let d = 1; pool.length < 6 && d <= 3; d++) {
    const more = region.filter(cc => !pool.includes(cc) && LEVELS.some(l => Math.abs(tierOf(cc) - l) === d));
    pool = pool.concat(more);
  }
  if (Q.kind === 'shape') {
    loadCircData().then(D => {
      const has = cc => shapeSize(D, cc) >= .6;   // совсем крошечные страны по контуру не узнать
      const f = a => a.filter(has);
      Q.D = D;
      Q.pool = f(pool).length >= 4 ? f(pool) : f(region); Q.region_all = f(region); Q.all = f(all);
      Q.order = shuffle(Q.pool); Q.limit = cfg.unlimR ? Infinity : Math.min(10, Q.pool.length);
      Q.idx = -1; Q.score = 0; Q.mistakes = []; Q.done = 0; Q.reveals = 0;
      $('#qPlay').hidden = false; $('#qEnd').hidden = true;
      show('quiz'); nextQ();
    }).catch(() => toast('Контуры стран не загрузились. Попробуй ещё раз.'));
    return;
  }
  Q.pool = pool;
  Q.region_all = region;
  Q.all = all;
  Q.order = shuffle(Q.pool);
  Q.limit = cfg.unlimR ? Infinity : Math.min(10, Q.pool.length);
  Q.idx = -1; Q.score = 0; Q.mistakes = []; Q.done = 0; Q.reveals = 0;
  $('#qPlay').hidden = false; $('#qEnd').hidden = true;
  show('quiz');
  nextQ();
}

// «Отпечаток» формы страны: маска 40×40 после выравнивания по центру и площади — чтобы находить похожие контуры
const shapeSigs = {};
function shapeSig(D, cc) {
  if (shapeSigs[cc] !== undefined) return shapeSigs[cc];
  const g = countryGeom(D, cc, .1, 1.4);
  if (!g) return (shapeSigs[cc] = null);
  const rings = []; g.parts.forEach(rs => rs.forEach((r, i) => rings.push([r, i ? -1 : 1])));
  const st = shapeStats(rings), k = 1 / Math.sqrt(st.A), N = 40, S = N / 2 / 2.6;
  const cv = shapeSig.cv || (shapeSig.cv = document.createElement('canvas')); cv.width = cv.height = N;
  const x = cv.getContext('2d', { willReadFrequently: true });
  x.clearRect(0, 0, N, N); x.beginPath();
  rings.forEach(([r]) => { r.forEach((p, i) => { const X = N / 2 + (p[0] - st.c[0]) * k * S, Y = N / 2 + (p[1] - st.c[1]) * k * S; i ? x.lineTo(X, Y) : x.moveTo(X, Y); }); x.closePath(); });
  x.fill('evenodd');
  const d = x.getImageData(0, 0, N, N).data, m = new Uint8Array(N * N);
  let n = 0, mx = 0, my = 0;
  for (let i = 0; i < m.length; i++) { m[i] = d[i * 4 + 3] > 127; if (m[i]) { n++; mx += i % N; my += (i / N) | 0; } }
  mx /= n || 1; my /= n || 1;
  let xx = 0, yy = 0, xy = 0;
  for (let i = 0; i < m.length; i++) if (m[i]) { const X = i % N - mx, Y = ((i / N) | 0) - my; xx += X * X; yy += Y * Y; xy += X * Y; }
  // вытянутость и наклон фигуры (по моментам инерции)
  const tr = (xx + yy) / 2, df = Math.sqrt(((xx - yy) / 2) ** 2 + xy * xy);
  const el = Math.sqrt((tr + df) / Math.max(1e-6, tr - df)), ang = .5 * Math.atan2(2 * xy, xx - yy);
  return (shapeSigs[cc] = { m, el, ang });
}
// насколько две формы непохожи: 0 — одинаковые
function shapeDist(a, b) {
  let I = 0, U = 0; for (let i = 0; i < a.m.length; i++) { if (a.m[i] && b.m[i]) I++; if (a.m[i] || b.m[i]) U++; }
  const iou = U ? I / U : 0;
  let da = Math.abs(a.ang - b.ang); da = Math.min(da, Math.PI - da);
  const stretch = Math.min(1, (Math.min(a.el, b.el) - 1) / 1.2);   // наклон важен только у вытянутых фигур
  return (1 - iou) + .6 * Math.abs(Math.log(a.el / b.el)) + .5 * da * stretch;
}
// Варианты для «Страны по контуру»: самые похожие по форме, с бонусом своему континенту (для Европы — побольше)
function similarShapes(cc, n) {
  const me = Q.D && shapeSig(Q.D, cc);
  if (!me) return null;
  const cont = C.region(cc);
  const lbl = countryName(cc);
  const scored = Q.all.filter(c => c !== cc && countryName(c) !== lbl).map(c => {
    const sg = shapeSig(Q.D, c); if (!sg) return null;
    const same = C.region(c).some(r => cont.includes(r));
    return [c, shapeDist(me, sg) - (same ? (cont.includes('Европа') ? .15 : .08) : 0)];
  }).filter(Boolean).sort((a, b) => a[1] - b[1]).map(v => v[0]);
  // малышам — похожие, но не самые-самые; остальным — из самых похожих
  const band = Q.diff === 'kids' ? scored.slice(2, 9) : Q.diff === 'easy' ? scored.slice(0, 7) : Q.diff === 'normal' ? scored.slice(0, 5) : scored.slice(0, 4);
  return shuffle(band).slice(0, n);
}

function pickOptions(cc) {
  if (Q.kind === 'shape') { const o = similarShapes(cc, Q.diff === 'kids' ? 2 : 3); if (o && o.length) return shuffle([cc, ...o]); }
  const label = c => Q.kind !== 'capital' ? countryName(c) : C.capitals[c];
  const ok = c => c !== cc && C.capitals[c] && label(c) !== label(cc);
  const take = (list, n) => shuffle(list.filter(ok)).slice(0, n);
  let others;
  if (Q.diff === 'kids') {
    // три варианта, остальные — с других континентов, чтобы было легко отличить
    const far = c => !C.region(c).some(r => C.region(cc).includes(r));
    others = take(Q.all.filter(c => tierOf(c) === 0 && far(c)), 2);
    if (others.length < 2) others = others.concat(take(Q.all.filter(c => tierOf(c) <= 1 && !others.includes(c)), 2 - others.length));
  } else if (Q.diff === 'easy') {
    others = take(Q.all.filter(c => tierOf(c) <= 1), 3);
  } else if (Q.diff === 'hard') {
    const cont = C.region(cc)[0];
    others = take(Q.all.filter(c => C.region(c).includes(cont)), 3);
    if (others.length < 3) others = others.concat(take(Q.all.filter(c => !others.includes(c)), 3 - others.length));
  } else {
    const src = Q.region_all.length >= 4 ? Q.region_all : Q.all;
    others = take(src, 3);
  }
  return shuffle([cc, ...others]);
}

function quizRelist() {
  const LEVELS = { kids: [0], easy: [0, 1], normal: [1, 2], hard: [2, 3], extreme: [2, 3] }[Q.diff] || [0, 1, 2, 3];
  const region = Q.region_all;
  let pool = region.filter(cc => LEVELS.includes(tierOf(cc)));
  for (let d = 1; pool.length < 6 && d <= 3; d++) pool = pool.concat(region.filter(cc => !pool.includes(cc) && LEVELS.some(l => Math.abs(tierOf(cc) - l) === d)));
  if (pool.length >= 4) Q.pool = pool;
  Q.order = relist(Q.order, Q.idx, shuffle(Q.pool));
}
function nextQ() {
  clearInterval(Q.timer);
  Q.idx++;
  if (Q.idx >= Q.limit) { endQuiz(); return; }
  if (Q.idx > 0 && Q.idx % Q.order.length === 0) Q.order = shuffle(Q.pool);
  const cc = Q.order[Q.idx % Q.order.length];
  const seq = ++Q.seq;
  Q.cc = cc; Q.answered = true; // до показа вопроса отвечать нельзя
  Q.typed = Q.kind === 'shape' ? cfg.shapeAns === 'type' : Q.diff === 'extreme';
  Q.opts = Q.typed ? [] : pickOptions(cc);
  const label = c => Q.kind !== 'capital' ? countryName(c) : C.capitals[c];
  $('#qProg').textContent = `${Q.idx + 1}${Q.limit === Infinity ? '' : ' / ' + Q.limit}`;
  $('#qScore').textContent = Q.score;
  $('#qFact').hidden = true; $('#qNext').hidden = true;
  $('#qHint').hidden = true;
  $('#qReveal').hidden = true;
  Q.revealed = false;
  $('#qOpts').hidden = Q.typed;
  $('#qForm').hidden = !Q.typed;
  $('#qOpts').innerHTML = Q.opts.map((c, i) => `<button class="q-opt" type="button" data-i="${i}" disabled>${esc(label(c))}</button>`).join('');
  $('#qOpts').classList.toggle('three', Q.opts.length === 3);
  $('#qInput').value = ''; $('#qInput').disabled = true;
  $('#qInput').placeholder = Q.kind !== 'capital' ? 'Название страны' : 'Название столицы';
  $$('#qForm button').forEach(b => { b.disabled = true; });
  const el = $('#qTimer');
  el.classList.remove('low');
  el.textContent = cfg.unlimT ? '∞' : fmtTime(qSeconds());

  const begin = () => {
    if (seq !== Q.seq) return;
    Q.answered = false;
    $$('#qOpts .q-opt').forEach(b => { b.disabled = false; });
    $('#qInput').disabled = false;
    $$('#qForm button').forEach(b => { b.disabled = false; });
    if (Q.typed) $('#qInput').focus({ preventScroll: true });
    prefetchNext();
    if (cfg.unlimT) return;
    const deadline = Date.now() + qSeconds() * 1000;
    const tick = () => {
      const left = Math.max(0, (deadline - Date.now()) / 1000);
      el.textContent = fmtTime(Math.ceil(left));
      el.classList.toggle('low', left <= 5);
      if (left <= 0) Q.typed ? answerTyped($('#qInput').value, true) : answerQ(-1);
    };
    tick();
    Q.timer = setInterval(tick, 250);
  };

  $('#qShape').toggleAttribute('hidden', Q.kind !== 'shape');   // у svg нет свойства hidden
  if (Q.kind === 'shape') {
    $('#qAsk').textContent = Q.typed ? 'Напиши, какая это страна' : 'Какая это страна?';
    $('#qFlag').hidden = true; $('#qName').hidden = true; $('#qPhotoWrap').hidden = true;
    $('#qShape').innerHTML = '';
    loadCircData().then(D => { if (seq === Q.seq) { drawShape(D, cc, Q.diff); begin(); } })
      .catch(e => { console.error(e); toast('Контуры стран не загрузились. Попробуй ещё раз.'); begin(); });
    return;
  }
  if (Q.kind === 'flag') {
    $('#qAsk').textContent = Q.typed ? 'Напиши, чей это флаг' : 'Чей это флаг?';
    $('#qFlag').src = flagSrc(cc); $('#qFlag').hidden = false;
    $('#qName').hidden = true; $('#qPhotoWrap').hidden = true;
    begin();
    return;
  }
  // Столицы: показываем фото города, если оно загрузилось
  $('#qFlag').hidden = true;
  $('#qPhotoWrap').hidden = true;
  $('#qName').hidden = true;
  $('#qAsk').textContent = 'Загружаю фото города…';
  $('#qCard').classList.add('loading');
  const cap = C.capitals[cc];
  const giveUp = new Promise(res => setTimeout(() => res(null), 6000));
  Promise.race([photoFor(cc), giveUp]).then(src => {
    if (seq !== Q.seq) return;
    $('#qCard').classList.remove('loading');
    if (src) {
      $('#qPhoto').src = src;
      $('#qPhotoWrap').hidden = false;
      $('#qAsk').textContent = Q.typed ? 'Напиши, какая это столица' : 'Какая это столица?';
      if (Q.diff === 'kids') { $('#qHint').textContent = 'Подсказка: это ' + countryName(cc); $('#qHint').hidden = false; }
      else $('#qReveal').hidden = false;
    } else {
      wikiReachable().then(ok => { if (!ok && !Q.wikiWarned) { Q.wikiWarned = true; toast('Фото городов из Википедии здесь заблокированы. Открой игру на сайте abbotvin.github.io/geogadai'); } });
      $('#qAsk').textContent = Q.typed ? 'Напиши столицу страны' : 'Какая столица у страны';
      $('#qName').textContent = countryName(cc); $('#qName').hidden = false;
    }
    begin();
  });
}

function quizFact(cc) {
  if (Q.kind !== 'capital') return T.trivia[cc] || C.facts[cc] || '';
  const cap = C.capitals[cc];
  return T.cities[cap] || '';
}
function revealCountry() {
  if (Q.answered || Q.kind !== 'capital') return;
  Q.revealed = true;
  Q.reveals = (Q.reveals || 0) + 1;
  $('#qReveal').hidden = true;
  $('#qHint').textContent = 'Это столица страны: ' + countryName(Q.cc);
  $('#qHint').hidden = false;
  if (Q.typed) $('#qInput').focus({ preventScroll: true });
}
/* ---------- Страна по контуру ---------- */
// Какой видна страна на каждой сложности: nb — соседи вокруг, tol — упрощение (доля размера), smooth — сглаживание, isl — какие острова оставить
const SHAPE_STYLE = {
  kids: { nb: 1, tol: 0, smooth: 0, isl: .004 }, easy: { nb: 1, tol: 0, smooth: 0, isl: .004 },
  normal: { nb: 0, tol: 0, smooth: 0, isl: .01 }, hard: { nb: 0, tol: .02, smooth: 0, isl: .06 },
  extreme: { nb: 0, tol: .035, smooth: 4, isl: 1 }, reveal: { nb: 1, tol: 0, smooth: 0, isl: .002 },
};
const ringArea = r => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]); return Math.abs(a / 2); };
// Средняя долгота кольца по кругу — чтобы страны через линию перемены дат (Россия, Фиджи) не разваливались
const lngCenter = r => { let x = 0, y = 0; r.forEach(p => { x += Math.cos(p[0] * Math.PI / 180); y += Math.sin(p[0] * Math.PI / 180); }); return Math.atan2(y, x) * 180 / Math.PI; };
const mainPoly = ps => ps.reduce((m, p) => ringArea(p.rings[0]) > ringArea(m.rings[0]) ? p : m);
// Размер страны в градусах (по самому большому куску) — чтобы не загадывать точки размером с пиксель
function shapeSize(D, cc) {
  const ps = D.polys.filter(p => pc(p) === cc);
  if (!ps.length) return 0;
  const b = mainPoly(ps).bbox;
  return Math.max(b[2] - b[0], b[3] - b[1]);
}
function dpSimplify(pts, tol) {
  if (pts.length < 4 || !tol) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(); let mx = 0, idx = -1;
    const [x1, y1] = pts[a], [x2, y2] = pts[b], dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy);
    for (let i = a + 1; i < b; i++) {
      const dd = L ? Math.abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / L : Math.hypot(pts[i][0] - x1, pts[i][1] - y1);
      if (dd > mx) { mx = dd; idx = i; }
    }
    if (mx > tol && idx > 0) { keep[idx] = 1; st.push([a, idx], [idx, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
function chaikin(pts, n) {
  for (let k = 0; k < n; k++) {
    const out = [];
    for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; out.push([p[0] * .75 + q[0] * .25, p[1] * .75 + q[1] * .25], [p[0] * .25 + q[0] * .75, p[1] * .25 + q[1] * .75]); }
    pts = out;
  }
  return pts;
}
function drawShape(D, cc, mode) {
  const st = SHAPE_STYLE[mode] || SHAPE_STYLE.normal, svg = $('#qShape');
  const mine = D.polys.filter(p => pc(p) === cc);
  if (!mine.length) { svg.innerHTML = ''; return; }
  const main = mainPoly(mine);
  const lng0 = main.bbox[2] - main.bbox[0] > 180 ? lngCenter(main.rings[0]) : (main.bbox[0] + main.bbox[2]) / 2, lat0 = (main.bbox[1] + main.bbox[3]) / 2;
  const k = Math.cos(Math.max(-70, Math.min(70, lat0)) * Math.PI / 180);
  const wrap = x => { let d = x - lng0; while (d > 180) d -= 360; while (d < -180) d += 360; return d; };
  const proj = r => r.map(([x, y]) => [wrap(x) * k, -y]);
  const big = ringArea(proj(main.rings[0]));
  const mpr = proj(main.rings[0]), size = Math.max(Math.max(...mpr.map(p => p[0])) - Math.min(...mpr.map(p => p[0])), Math.max(...mpr.map(p => p[1])) - Math.min(...mpr.map(p => p[1])));
  const cen = r => [r.reduce((a, p) => a + p[0], 0) / r.length, r.reduce((a, p) => a + p[1], 0) / r.length];
  const c0 = cen(proj(main.rings[0]));
  // острова меньше порога не рисуем; на сложных уровнях убираем и далёкие владения (как Аляска у США)
  let parts = mine.map(p => p.rings.map(proj)).filter(rs => ringArea(rs[0]) >= big * st.isl - 1e-12);
  if (!st.nb) parts = parts.filter(rs => { const c = cen(rs[0]); return Math.hypot(c[0] - c0[0], c[1] - c0[1]) < size * 1.5; });
  const tol = st.tol * size;
  parts = parts.map(rs => (st.smooth ? [rs[0]] : rs).map(r => {
    let q = dpSimplify(r, tol);
    if (st.smooth) q = chaikin(q.slice(0, -1), st.smooth);
    return q;
  }).filter(r => r.length > 2)).filter(rs => rs.length);
  let w = Infinity, e = -Infinity, s = Infinity, n = -Infinity;
  parts.forEach(rs => rs[0].forEach(([x, y]) => { if (x < w) w = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y; }));
  const pad = Math.max(e - w, n - s) * (st.nb ? .3 : .06);
  w -= pad; e += pad; s -= pad; n += pad;
  const path = rs => rs.map(r => 'M' + r.map(p => p[0].toFixed(3) + ' ' + p[1].toFixed(3)).join('L') + 'Z').join('');
  let html = '';
  if (st.nb) {
    // соседи — всё, что попадает в рамку
    D.polys.forEach(p => {
      if (pc(p) === cc) return;
      const b = p.bbox, x1 = wrap(b[0]) * k, x2 = wrap(b[2]) * k;
      if (-b[1] < s || -b[3] > n) return;
      if (x1 <= x2 ? (x2 < w || x1 > e) : false) return;
      const rr = p.rings.map(proj);
      if (rr[0].some((q, i) => i && Math.abs(q[0] - rr[0][i - 1][0]) > 90 * k)) return;   // кусок за краем карты
      html += `<path class="nb" d="${path(rr)}"/>`;
    });
  }
  html += `<path class="me${st.smooth ? ' blob' : ''}" d="${path(parts.flat(1))}"/>`;
  svg.setAttribute('viewBox', `${w} ${s} ${e - w} ${n - s}`);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  svg.classList.toggle('with-nb', !!st.nb);
  svg.innerHTML = html;
}

// Насколько далеко чужой ответ: расстояние между столицами
async function quizTier(chosen, right) {
  const done = Q.done;
  let D; try { D = await loadCircData(); } catch { return; }
  const cap = cc => D.cities.find(c => c.cc === cc && c.cap);
  const a = cap(chosen), b = cap(right), el = $('#qHead');
  if (!a || !b || !el || Q.done !== done) return;
  const km = haversine(a, b), t = answerTier(km, [0, 700, 1800, 4000, 8000]);
  el.innerHTML = `${t.t} <small class="q-tier">Ты выбрал ${esc(countryName(chosen))} — это в ${fmtDist(km)} от правильной страны.</small>`;
  el.className = 'tier-' + t.cls;
}
function showQuizFact(head, cc) {
  if (Q.kind === 'shape') loadCircData().then(D => { if (Q.cc === cc) drawShape(D, cc, 'reveal'); }).catch(() => {});
  $('#qReveal').hidden = true;
  const name = Q.kind !== 'capital' ? countryName(cc) : `${C.capitals[cc]} (${countryName(cc)})`;
  const fact = quizFact(cc);
  const box = $('#qFact');
  box.innerHTML = `${head} Это <b class="plain">${esc(name)}</b>.${fact ? ' ' + esc(fact) : ''}`;
  box.hidden = false;
  if (!fact && Q.kind === 'capital') {
    const seq = Q.seq;
    ruSummary(C.capitals[cc]).then(w => { if (seq === Q.seq && w.text) box.insertAdjacentText('beforeend', ' ' + w.text); });
  }
  $('#qNext').hidden = false;
  $('#qNext').textContent = Q.idx + 1 >= Q.limit ? 'Итоги' : 'Дальше';
  $('#qNext').focus({ preventScroll: true });
}

function answerQ(i) {
  if (Q.answered || Q.typed) return;
  Q.answered = true;
  clearInterval(Q.timer);
  const right = Q.opts.indexOf(Q.cc);
  $$('#qOpts .q-opt').forEach((b, k) => {
    b.disabled = true;
    if (k === right) b.classList.add('right');
    else if (k === i) b.classList.add('wrong');
  });
  Q.done++;
  sfx(i === right ? 'ok' : 'bad');
  if (i === right) Q.score++;
  else Q.mistakes.push({ cc: Q.cc, chosen: i >= 0 ? Q.opts[i] : null });
  $('#qScore').textContent = Q.score;
  showQuizFact(`<b id="qHead">${i === right ? (Q.revealed ? 'Верно, с подсказкой!' : 'Верно!') : i < 0 ? 'Время вышло.' : 'Не верно.'}</b>`, Q.cc);
  if (i >= 0 && i !== right) quizTier(Q.opts[i], Q.cc);
}

function answerTyped(text, timeUp) {
  if (Q.answered || !Q.typed) return;
  Q.answered = true;
  clearInterval(Q.timer);
  const typed = String(text || '').trim();
  const ok = isRightTyped(typed, Q.cc);
  sfx(ok ? 'ok' : 'bad');
  $('#qInput').disabled = true;
  $$('#qForm button').forEach(b => { b.disabled = true; });
  $('#qInput').classList.toggle('right', ok);
  $('#qInput').classList.toggle('wrong', !ok);
  Q.done++;
  if (ok) Q.score++;
  else Q.mistakes.push({ cc: Q.cc, typed: typed || null, timeUp });
  $('#qScore').textContent = Q.score;
  const head = ok ? (Q.revealed ? 'Верно, с подсказкой!' : 'Верно!') : !typed ? (timeUp ? 'Время вышло.' : 'Ничего, запомним.') : 'Не верно.';
  showQuizFact(`<b id="qHead">${head}</b>`, Q.cc);
  // если написал другую страну (или её столицу) — скажем, насколько это далеко
  if (typed && !ok) { const other = Object.keys(C.capitals).find(c => c !== Q.cc && isRightTyped(typed, c)); if (other) quizTier(other, Q.cc); }
}

function endQuiz() {
  sfx('end');
  clearInterval(Q.timer);
  Q.seq++;
  const n = Q.done;
  $('#qPlay').hidden = true; $('#qEnd').hidden = false;
  const dn = (QDIFFS.find(d => d.id === Q.diff) || QDIFFS[2]).name;
  $('#qEndSub').textContent = `${Q.kind === 'flag' ? 'Флаги' : Q.kind === 'shape' ? 'Контуры' : 'Столицы'} · ${regionLabel(Q.region)} · ${dn}`;
  $('#qEndScore').textContent = Q.score;
  $('#qEndMax').textContent = n + (Q.reveals ? ` · подсказок: ${Q.reveals}` : '');
  const pct = n ? Q.score / n : 0;
  $('#qEndVerdict').textContent = !n ? 'Ни одного вопроса не отвечено.'
    : pct === 1 ? 'Идеально! Ни одной ошибки.'
      : pct >= .7 ? 'Отличный результат!'
        : pct >= .4 ? 'Неплохо — ещё пара попыток, и будет лучше.'
          : 'Есть куда расти. Посмотри ошибки ниже и попробуй ещё раз.';
  $('#qMistakesTitle').hidden = !Q.mistakes.length;
  const lbl = c => Q.kind !== 'capital' ? countryName(c) : C.capitals[c];
  $('#qMistakes').innerHTML = Q.mistakes.map(m => {
    const yours = m.chosen ? 'Твой ответ: ' + esc(lbl(m.chosen))
      : m.typed ? 'Ты написал: «' + esc(m.typed) + '»'
        : m.timeUp === false ? 'Пропущено' : 'Время вышло';
    return `
    <li><img src="${flagSrc(m.cc)}" alt=""><span><b>${esc(countryName(m.cc))}</b> — ${esc(C.capitals[m.cc] || '')}
      <small>${yours}</small></span></li>`;
  }).join('');
}

/* ================== Место по языку ================== */
const LG = { list: [], idx: -1, score: 0, results: [], guess: null, locked: true, timer: 0, cur: null, diff: 'normal', streak: 0, best: 0, hints: {}, newWords: 0 };
let lmap, lLayer, lPin;
const lLimit = () => cfg.unlimR ? Infinity : 10;
const LANG_LEVELS = { kids: [0], easy: [0, 1], normal: [1, 2], hard: [2, 3], extreme: [3, 4] };

function langMakeList() {
  const all = window.LANGS || [];
  const lv = LANG_LEVELS[LG.diff] || [0, 1, 2, 3, 4];
  // Языки не повторяются, пока не пройдены все языки этой сложности
  const key = 'langSeen_' + LG.diff;
  const pool = regionPool(all.filter(l => lv.includes(l.lvl)), langZones);
  let seen = LS.get(key, []);
  let fresh = pool.filter(l => !seen.includes(l.id));
  if (fresh.length < Math.min(10, pool.length)) { seen = []; fresh = pool; LS.set(key, []); }
  const list = shuffle(fresh).concat(shuffle(pool.filter(l => !fresh.includes(l))));
  LG.key = key;
  return list;
}
function startLang() {
  LG.diff = cfg.qDiff;
  LG.list = langMakeList();
  LG.idx = -1; LG.score = 0; LG.results = []; LG.streak = 0; LG.best = 0; LG.newWords = 0;
  show('lang');
  if (!lmap) {
    lmap = makeMap('lmap', { worldCopyJump: true, zoomControl: false });
    L.control.zoom({ position: 'topright' }).addTo(lmap);
    lLayer = L.layerGroup().addTo(lmap);
    lmap.on('click', e => {
      if (LG.locked) return;
      LG.guess = e.latlng;
      if (lPin) lPin.setLatLng(e.latlng); else lPin = L.marker(e.latlng, { icon: pinIcon('') }).addTo(lmap);
      $('#lGo').disabled = false;
    });
  }
  setTimeout(() => lmap.invalidateSize(), 50);
  loadCircData().catch(() => {});
  nextLang();
}

function nextLang() {
  clearInterval(LG.timer);
  LG.idx++;
  if (LG.idx >= lLimit()) { endLang(); return; }
  const lang = LG.list[LG.idx % LG.list.length];
  // Сначала слова, которых ещё нет в словаре и с новым переводом в этой игре
  const known = LS.get('langDict', {})[lang.id] || [];
  const used = LG.usedTr || (LG.usedTr = new Set());
  if (LG.idx === 0) used.clear();
  const ws = lang.words.filter(w => [...w[0]].length >= 3).length >= 4 ? lang.words.filter(w => [...w[0]].length >= 3) : lang.words;
  const tiers = [ws.filter(w => !known.includes(w[0]) && !used.has(normTr(w[2]))), ws.filter(w => !used.has(normTr(w[2]))), ws];
  const cand = tiers.find(t => t.length);
  const word = cand[Math.floor(Math.random() * cand.length)];
  used.add(normTr(word[2]));
  LG.cur = { lang, word };
  LS.set(LG.key, [...new Set([...LS.get(LG.key, []), lang.id])]); encMark('lang', lang.id);
  LG.guess = null; LG.locked = false;
  lLayer.clearLayers();
  if (lPin) { lPin.remove(); lPin = null; }
  lmap.setView([30, 20], 2);
  $('#lProg').textContent = `${LG.idx + 1}${lLimit() === Infinity ? '' : ' / ' + lLimit()}`;
  $('#lScore').textContent = LG.score;
  $('#lWord').textContent = word[0];
  // Чтение показываем, если слово записано не латиницей и не кириллицей
  const exotic = word[1] && !/^[\p{Script=Latin}\p{Script=Cyrillic}\s'’!¡?.,-]+$/u.test(word[0]);
  $('#lTr').textContent = exotic ? `читается: «${word[1]}»` : '';
  $('#lTr').hidden = !exotic;
  $('#lGo').disabled = true;
  LG.hints = {};
  $('#lHintFam').disabled = false; $('#lHintCont').disabled = false;
  $('#lHintText').hidden = true; $('#lHintText').textContent = '';
  $('#lSay').hidden = !voiceFor(lang.id);
  $('#lAsk').hidden = false; $('#lRes').hidden = true; $('#lEnd').hidden = true;
  $('#lLegend').hidden = true;
  const el = $('#lTimer');
  el.classList.remove('low');
  if (cfg.unlimT) { el.textContent = '∞'; return; }
  const secs = qSeconds();
  const deadline = Date.now() + secs * 1000;
  const tick = () => {
    const left = Math.max(0, (deadline - Date.now()) / 1000);
    el.textContent = fmtTime(Math.ceil(left));
    el.classList.toggle('low', left <= 5);
    if (left <= 0) { clearInterval(LG.timer); answerLang(true); }
  };
  tick();
  LG.timer = setInterval(tick, 250);
}

const pc = p => p.cc || p.tcc;
// Где говорят на языке: целые страны (если язык там государственный) и отдельные области
function langZones(lang) {
  const st = (window.LANG_STATES || {})[lang.id];
  const states = {};
  if (st) st[0].split(' ').forEach(x => { const [cc, sh] = x.split(':'); states[cc] = sh ? +sh : 1; });
  const areas = (!st || st[1] ? lang.pts : []).concat(lang.extraAreas || []);
  return { states, areas };
}
// Расстояние (км) от точки до зоны языка: 0 — внутри
function langDistance(D, g, z) {
  let best = Infinity, near = null;
  const lng = K.normLng(g.lng);
  for (const [lat, lo, r] of z.areas) {
    const d = Math.max(0, haversine(g, { lat, lng: lo }) - r);
    if (d < best) { best = d; near = L.latLng(lat, lo); }
  }
  const polys = D.polys.filter(p => pc(p) && z.states[pc(p)] !== undefined);
  for (const p of polys) {
    if (K.inPoly(lng, g.lat, p)) return { km: 0, near: null };
  }
  if (best > 0) {
    for (const p of polys) {
      const ring = p.rings[0];
      const step = Math.max(1, Math.floor(ring.length / 400));
      for (let i = 0; i < ring.length; i += step) {
        const d = K.dist(g.lat, lng, ring[i][1], ring[i][0]);
        if (d < best) { best = d; near = L.latLng(ring[i][1], ring[i][0]); }
      }
    }
  }
  return { km: best, near };
}
// Красивые слои: страны закрашены по доле говорящих, поверх — тепловая карта по городам
// Кольцо без скачка через линию перемены дат (Чукотка, Фиджи): долготы идут непрерывно
const unwrapLL = r => { let prev = null, off = 0; return r.map(([x, y]) => { if (prev !== null) { const d = x + off - prev; if (d > 180) off -= 360; else if (d < -180) off += 360; } prev = x + off; return [y, x + off]; }); };
const shareColor = sh => sh >= .7 ? '#ff7a45' : sh >= .4 ? '#ffa552' : sh >= .2 ? '#ffc76b' : '#ffe39a';
function drawLangLayers(D, z, layer = lLayer, areaW = 0) {
  const bb = L.latLngBounds([]);
  const polys = D.polys.filter(p => pc(p) && z.states[pc(p)] !== undefined);
  for (const p of polys) {
    const sh = z.states[pc(p)];
    const latlngs = p.rings.map(unwrapLL);
    const poly = L.polygon(latlngs, { color: '#c2410c', weight: 1, opacity: .7, fillColor: shareColor(sh), fillOpacity: .25 + sh * .35, interactive: false }).addTo(layer);
    // для огромных стран с островами (США, Франция) берём только крупные куски
    if (Math.abs(p.bbox[2] - p.bbox[0]) * Math.abs(p.bbox[3] - p.bbox[1]) > 0.5) bb.extend(poly.getBounds());
  }
  const heat = [];
  // Области малых народов — мягкое пятно, к центру краснее
  for (const [lat, lng, r] of z.areas) {
    [1, .8, .6, .4, .22].forEach((f, i) => {
      L.circle([lat, lng], { radius: r * f * 1000, stroke: false, fillColor: ['#ffe39a', '#ffc76b', '#ffa552', '#ff7a45', '#e2483d'][i], fillOpacity: .28, interactive: false }).addTo(layer);
    });
    bb.extend(L.latLng(lat, lng).toBounds(r * 2000));
    for (let k = 0; k < 24; k++) {
      const a = Math.random() * 2 * Math.PI, d = Math.sqrt(Math.random()) * r * .8;
      const [la, lo] = K.dest(lat, lng, d, a * 180 / Math.PI);
      heat.push([la, lo, .25 * (1 - d / r)]);
    }
  }
  // Города: чем больше людей говорит на языке, тем краснее
  for (const c of D.cities) {
    let w = 0;
    if (z.states[c.cc] !== undefined) w = z.states[c.cc];
    if ((areaW || w === 0) && z.areas.some(([lat, lng, r]) => K.dist(lat, lng, c.lat, c.lng) <= r)) w = Math.max(w, areaW || .8);
    if (w) heat.push([c.lat, c.lng, w * Math.min(1, Math.sqrt(c.pop / 3e6))]);
  }
  if (L.heatLayer && heat.length) {
    L.heatLayer(heat, { radius: 22, blur: 18, minOpacity: .25, max: .6, maxZoom: 7,
      gradient: { .2: '#ffe680', .45: '#ffb347', .7: '#ff6a3d', 1: '#c0121c' } }).addTo(layer);
  }
  return bb;
}

// ---- Учебные помощники ----
const langInfo = id => (window.LANG_INFO || {})[id] || null;
const VOICE_CODE = { no: 'nb', tl: 'fil', zh: 'zh-CN', he: 'he', fa: 'fa', jv: 'jv', ms: 'ms' };
function voiceFor(id) {
  if (!('speechSynthesis' in window)) return null;
  const code = (VOICE_CODE[id] || id).toLowerCase();
  if (code.length > 3 && !code.includes('-')) return null;
  const vs = speechSynthesis.getVoices();
  return vs.find(v => v.lang.toLowerCase().replace('_', '-') === code)
    || vs.find(v => v.lang.toLowerCase().replace('_', '-').split('-')[0] === code.split('-')[0]) || null;
}
if ('speechSynthesis' in window) speechSynthesis.addEventListener?.('voiceschanged', () => {
  if (LG.cur && !$('#lang').hidden) $('#lSay').hidden = !voiceFor(LG.cur.lang.id);
});
function sayWord(text, id) {
  const v = voiceFor(id);
  if (!v) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = v; u.lang = v.lang; u.rate = .85;
  speechSynthesis.speak(u);
}
// Государственные языки по странам: cc -> [[lang, share], ...]
let stateLangs = null;
function langsOfCountry(cc) {
  if (!stateLangs) {
    stateLangs = {};
    const byId = Object.fromEntries((window.LANGS || []).map(l => [l.id, l]));
    for (const [id, st] of Object.entries(window.LANG_STATES || {})) {
      if (!byId[id]) continue;
      st[0].split(' ').forEach(x => { const [c, sh] = x.split(':'); (stateLangs[c] ||= []).push([byId[id], sh ? +sh : 1]); });
    }
    Object.values(stateLangs).forEach(a => a.sort((x, y) => y[1] - x[1]));
  }
  return stateLangs[cc] || [];
}
function inArea(g, pts) { return pts.some(([lat, lng, r]) => haversine(g, { lat, lng }) <= r); }
// Части света, где живёт язык
function langContinents(D, lang) {
  const set = new Set();
  const z = langZones(lang);
  const add = cc => C.region(cc).slice(0, 1).forEach(r => set.add(r));
  Object.entries(z.states).filter(([, sh]) => sh >= .5).forEach(([cc]) => add(cc));
  if (!set.size) Object.keys(z.states).slice(0, 1).forEach(add);
  for (const [lat, lng] of lang.pts) {
    const p = D.polys.find(p => pc(p) && K.inPoly(K.normLng(lng), lat, p));
    if (p) { add(pc(p)); continue; }
    // точка в море между островами — берём ближайший город
    let best = Infinity, cc = null;
    for (const c of D.cities) { const d = K.dist(lat, lng, c.lat, c.lng); if (d < best) { best = d; cc = c.cc; } }
    if (cc && best < 1500) add(cc);
  }
  return [...set];
}
const firstSentence = t => (t || '').split(/(?<=[.!?])\s/)[0];
// Что говорят там, куда нажал игрок
function whereClicked(D, g, lang) {
  const lng = K.normLng(g.lng);
  const poly = D.polys.find(p => pc(p) && K.inPoly(lng, g.lat, p));
  const local = (window.LANGS || []).filter(l => l !== lang && inArea(g, langZones(l).areas));
  const parts = [];
  if (!poly) {
    if (!local.length) return '🌊 Ты нажал в море — там живут только рыбы и моряки.';
    parts.push('Ты нажал у берега, недалеко отсюда говорят');
  } else {
    const cc = pc(poly);
    const name = countryName(cc);
    const langs = langsOfCountry(cc).filter(([l]) => l !== lang);
    const main = langs.filter(([, sh]) => sh >= .5);
    if (main.length) {
      const l = main[0][0];
      const inf = langInfo(l.id);
      let t = `Ты нажал в стране <b>${esc(name)}</b>. Главный язык там — <b>${esc(l.name.toLowerCase())}</b>`;
      if (main.length > 1) t += ` (а ещё ${esc(main.slice(1, 3).map(([x]) => x.name.toLowerCase()).join(', '))})`;
      t += `. ${esc(firstSentence(l.about))}`;
      if (inf) t += ` Всего на нём говорят ${esc(inf[1])} человек.`;
      const w = l.words[Math.floor(Math.random() * l.words.length)];
      if (w) t += ` Например: «${esc(w[0])}» — ${esc(w[2])}.`;
      parts.push(t);
    } else if ((window.COUNTRY_SPEECH || {})[cc]) {
      parts.push(`Ты нажал в стране <b>${esc(name)}</b>. Там говорят ${esc(window.COUNTRY_SPEECH[cc])}.`);
    } else if (langs.length) {
      parts.push(`Ты нажал в стране <b>${esc(name)}</b>. Там говорят на языках: ${esc(langs.slice(0, 3).map(([x]) => x.name.toLowerCase()).join(', '))}.`);
    } else {
      parts.push(`Ты нажал в стране <b>${esc(name)}</b>.`);
    }
  }
  if (local.length) {
    parts.push(`${poly ? 'А в этом месте живут и малые народы' : ''}${poly ? ': ' : ' '}` + local.slice(0, 3).map(l => `<b>${esc(l.name.toLowerCase())}</b> (${esc(firstSentence(l.about).replace(/\.$/, '').replace(/^./, c => c.toLowerCase()))})`).join('; ') + '.');
  }
  return '📍 ' + parts.join(' ');
}
// То же слово на других языках
const normTr = t => t.toLowerCase().split(/[—(;,]/)[0].replace(/[!?.«»"]/g, '').trim();
function sameWordElsewhere(lang, word) {
  const key = normTr(word[2]);
  if (!key) return [];
  const out = [];
  for (const l of window.LANGS || []) {
    if (l === lang) continue;
    const w = l.words.find(w => normTr(w[2]) === key);
    if (w) out.push([l, w]);
  }
  return shuffle(out).slice(0, 8);
}
// Личный словарь
function addToDict(lang, word) {
  const d = LS.get('langDict', {});
  const arr = d[lang.id] || [];
  if (arr.includes(word[0])) return false;
  arr.push(word[0]); d[lang.id] = arr; LS.set('langDict', d);
  return true;
}
function dictHtml() {
  const d = LS.get('langDict', {});
  const byId = Object.fromEntries((window.LANGS || []).map(l => [l.id, l]));
  const rows = Object.entries(d).filter(([id]) => byId[id]).sort((a, b) => byId[a[0]].name.localeCompare(byId[b[0]].name, 'ru'));
  if (!rows.length) return '<p class="note">Пока пусто — отвечай на слова, и они появятся здесь.</p>';
  return rows.map(([id, ws]) => {
    const l = byId[id];
    return `<div class="l-dict-lang"><b>${esc(l.name)}</b>${ws.map(w0 => {
      const w = l.words.find(x => x[0] === w0);
      return w ? `<span>${esc(w[0])} — ${esc(w[2])}</span>` : '';
    }).join('')}</div>`;
  }).join('');
}
function useLangHint(kind) {
  if (LG.locked || LG.hints[kind] || !LG.cur) return;
  const { lang } = LG.cur;
  const box = $('#lHintText');
  const showText = t => {
    LG.hints[kind] = true;
    $(kind === 'fam' ? '#lHintFam' : '#lHintCont').disabled = true;
    const lines = [];
    if (LG.hints.fam) lines.push(`Семья: ${langInfo(lang.id)?.[0] || 'язык-изолят'}.`);
    if (LG.hints.cont) lines.push(LG.contText);
    box.textContent = lines.join(' ');
    box.hidden = false;
  };
  if (kind === 'fam') { showText(); return; }
  loadCircData().then(D => {
    const cs = langContinents(D, lang);
    LG.contText = cs.length ? `Часть света: ${cs.join(', ')}.` : 'Часть света: не знаю — ищи сам!';
    if (!LG.locked) showText();
  }).catch(() => toast('Карта стран не загрузилась.'));
}

async function answerLang(timeUp) {
  if (LG.locked) return;
  LG.locked = true;
  clearInterval(LG.timer);
  $('#lGo').disabled = true;
  let D;
  try { D = await loadCircData(); } catch (e) { LG.locked = false; $('#lGo').disabled = !LG.guess; toast('Карта стран не загрузилась. Попробуй ещё раз.'); return; }
  const { lang, word } = LG.cur;
  const g = LG.guess;
  const z = langZones(lang);
  const res = g ? langDistance(D, g, z) : { km: Infinity, near: null };
  const km = res.km;
  const nh = Object.keys(LG.hints).length;
  const pts = g ? Math.max(0, Math.round(km === 0 ? 5000 : 5000 * Math.exp(-km / 900)) - nh * 1000) : 0;
  LG.score += pts; sfxPts(pts, g ? km : Infinity);
  LG.streak = g && km === 0 ? LG.streak + 1 : 0;
  LG.best = Math.max(LG.best, LG.streak);
  const isNew = addToDict(lang, word);
  if (isNew) LG.newWords++;
  LG.results.push({ lang, word, pts, km: g ? km : null });
  const bb = drawLangLayers(D, z);
  if (g && res.near && km > 0) L.polyline([g, res.near], { color: '#1d3a00', weight: 2, dashArray: '6 6', interactive: false }).addTo(lLayer);
  if (g) bb.extend(g);
  if (bb.isValid()) lmap.flyToBounds(bb.pad(.15), { ...langPad(), duration: .6, maxZoom: 6 });
  const tr6 = answerTier(km, ZONE_STEPS);
  const verdict = !g ? (timeUp ? 'Время вышло' : 'Без ответа') : tr6.t;
  $('#lResTitle').textContent = verdict + (LG.streak >= 2 ? ` 🔥 ${LG.streak} подряд` : '');
  $('#lResTitle').className = 'c-res-title ' + (g ? tr6.cls : 'bad');
  const stNames = Object.entries(z.states).filter(([, sh]) => sh >= .5).map(([cc]) => countryName(cc));
  const minor = Object.entries(z.states).filter(([, sh]) => sh < .5).sort((a, b) => b[1] - a[1]).map(([cc]) => countryName(cc));
  const where = (stNames.length ? `<br><b>Основной язык в странах:</b> ${esc(stNames.slice(0, 12).join(', '))}${stNames.length > 12 ? ` и ещё ${stNames.length - 12}` : ''}.` : '')
    + (minor.length ? `<br><b>Ещё говорят понемногу:</b> ${esc(minor.slice(0, 10).join(', '))}${minor.length > 10 ? ` и ещё ${minor.length - 10}` : ''}.` : '');
  const inf = langInfo(lang.id);
  $('#lInfo').innerHTML = `<b>Слово:</b> «${esc(word[0])}»${word[1] && word[1] !== word[0] ? ` (${esc(word[1])})` : ''} — <b>${esc(word[2])}</b>${isNew ? ' <span class="l-new">новое в словаре</span>' : ''}`
    + `<br><b>Язык:</b> ${esc(lang.name)}. ${esc(lang.about)}${where}`
    + (inf ? `<br><b>Семья:</b> ${esc(inf[0])}. <b>Говорят:</b> ${esc(inf[1])} человек.` : '');
  $('#lFact').innerHTML = inf ? `💡 ${esc(inf[2])}` : '';
  $('#lFact').hidden = !inf;
  $('#lWhere').innerHTML = g && km > 0 ? whereClicked(D, g, lang) : '';
  $('#lWhere').hidden = !(g && km > 0);
  $('#lWords').innerHTML = `<h4>Словарик: ${esc(lang.name.toLowerCase())}${voiceFor(lang.id) ? ' <small>нажми на слово — услышишь</small>' : ''}</h4><div>`
    + lang.words.map((w, i) => `<button type="button" class="l-wchip${w === word ? ' cur' : ''}" data-i="${i}"><b>${esc(w[0])}</b>${w[1] && w[1] !== w[0] ? ` <i>${esc(w[1])}</i>` : ''} — ${esc(w[2])}</button>`).join('') + '</div>';
  const same = sameWordElsewhere(lang, word);
  $('#lOther').innerHTML = same.length ? `<b>«${esc(normTr(word[2]))}» на других языках:</b> ` + same.map(([l, w]) => `${esc(l.name.toLowerCase())} — <i>${esc(w[0])}</i>`).join(', ') + '.' : '';
  $('#lOther').hidden = !same.length;
  $('#lPts').textContent = pts.toLocaleString('ru-RU');
  $('#lDist').textContent = (!g ? '' : km === 0 ? '— ты попал в зону языка' : `— до зоны языка ${Math.round(km).toLocaleString('ru-RU')} км`) + (g && nh ? ` (−${nh * 1000} за подсказки)` : '');
  $('#lScore').textContent = LG.score;
  $('#lNext').textContent = LG.idx + 1 >= lLimit() ? 'Итоги' : 'Следующее слово';
  $('#lAsk').hidden = true; $('#lRes').hidden = false;
  $('#lLegend').hidden = false;
  $('#lNext').focus({ preventScroll: true });
}
function langPad() {
  const mobile = innerWidth <= 700;
  return mobile ? { paddingTopLeft: [20, 20], paddingBottomRight: [20, $('#lang .c-panel').offsetHeight + 10] } : { paddingTopLeft: [410, 20], paddingBottomRight: [20, 20] };
}

function endLang() {
  sfx('end');
  clearInterval(LG.timer);
  LG.locked = true;
  $('#lAsk').hidden = true; $('#lRes').hidden = true; $('#lEnd').hidden = false;
  const dn = (QDIFFS.find(d => d.id === LG.diff) || QDIFFS[2]).name;
  $('#lEndSub').textContent = `Итог · ${dn}`;
  $('#lEndScore').textContent = LG.score.toLocaleString('ru-RU');
  $('#lList').innerHTML = LG.results.map(r => `<li class="${r.km === 0 ? 'ok' : 'bad'}"><span>«${esc(r.word[0])}» — ${esc(r.lang.name.toLowerCase())}, ${esc(r.word[2])} <small class="tier-${r.km == null ? 'bad' : answerTier(r.km, ZONE_STEPS).cls}">· ${r.km == null ? 'без ответа' : answerTier(r.km, ZONE_STEPS).t.replace('!', '').toLowerCase()}</small></span><b>${r.pts.toLocaleString('ru-RU')}</b></li>`).join('')
    || '<li><span>Ни одного слова не отгадано.</span></li>';
  const total = Object.values(LS.get('langDict', {})).reduce((a, w) => a + w.length, 0);
  $('#lDictSum').innerHTML = `📚 Новых слов за игру: <b>${LG.newWords}</b> · всего в твоём словаре: <b>${total}</b>${LG.best >= 2 ? ` · лучшая серия: <b>${LG.best}</b> 🔥` : ''}`;
  $('#lDictList').innerHTML = dictHtml();
}

/* ================== Карта-викторина: экзотический фрукт (и другие режимы по фото) ================== */
const MQ = { kind: 'fruit', list: [], idx: -1, score: 0, results: [], guess: null, locked: true, timer: 0, cur: null, diff: 'normal', hint: false, contText: '' };
let mqmap, mqLayer, mqPin;
const MQ_LEVELS = { kids: [0], easy: [0, 1], normal: [1, 2], hard: [2, 3], extreme: [3] };
const mqLimit = () => cfg.unlimR ? Infinity : 10;
const mqImgCache = {};
function mqImage(title) {
  if (!mqImgCache[title]) {
    // pageimages сам отдаёт готовую уменьшенную копию (или оригинал, если он меньше)
    mqImgCache[title] = wikiGet('https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&redirects=1&prop=pageimages&piprop=thumbnail&pithumbsize=960&titles=' + encodeURIComponent(title)).then(async d => {
      let src = d?.query?.pages?.[0]?.thumbnail?.source;
      if (src && !/flag|map|locat|coat|emblem|\.svg|\.png/i.test(decodeURIComponent(src))) return stdThumb(src);
      const sum = await wikiGet('https://en.wikipedia.org/api/rest_v1/page/summary/' + wikiPath(title));
      src = sum?.thumbnail?.source;
      if (src && !/flag|map|locat|coat|emblem|\.svg/i.test(decodeURIComponent(src))) return stdThumb(src);
      const m = await wikiGet('https://en.wikipedia.org/api/rest_v1/page/media-list/' + wikiPath(title));
      const it = (m?.items || []).find(i => i.type === 'image' && /\.jpe?g$/i.test(i.title || '') && !PHOTO_BAD.test(i.title) && !/flag|map/i.test(i.title));
      // забракованную картинку (флаг, карту, логотип) не возвращаем
      const u = it?.srcset?.[it.srcset.length - 1]?.src;
      if (u) return stdThumb(u.startsWith('//') ? 'https:' + u : u);
      // название статьи не совпало — ищем похожую статью поиском
      const sr = await wikiGet('https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&generator=search&gsrlimit=1&gsrsearch=' + encodeURIComponent(title) + '&prop=pageimages&piprop=thumbnail&pithumbsize=960');
      const s2 = sr?.query?.pages?.[0]?.thumbnail?.source;
      return s2 && !/flag|map|locat|coat|emblem|\.svg/i.test(decodeURIComponent(s2)) ? stdThumb(s2) : null;
    });
  }
  return mqImgCache[title];
}
// Современное фото человека из народа с Wikimedia Commons
// Не люди или не то время: картины, предметы, транспорт, здания
const PEOPLE_BAD = /painting|drawing|engraving|lithograph|illustration|postcard|statue|sculpture|doll|mannequin|museum|stamp|coin|banknote|\bmap\b|flag|icon|logo|cartoon|anime|game|bus\b|tram|train|\bcar\b|truck|building|church|mosque|temple|cathedral|house|hall\b|street|market|restaurant|food|dish|grave|tomb|monument|memorial|statue|bust\b|painted|\b1[5-9]\d\d\b/i;
// Жуть и жесть: смерть, война, насилие, болезни, нагота, кровь, бедствия — такие фото не показываем никогда
const GRIM = /dead|death|died|dying|corpse|cadaver|bod(y|ies)\b|funeral|burial|buried|cremat|coffin|massacre|genocide|holocaust|pogrom|atrocit|victim|kill|murder|execut|hang(ed|ing)\b|lynch|behead|\bwars?\b|warfare|battle|combat|wound|injur|blood|bleed|\bgore\b|skull|skelet|\bbones?\b|mumm(y|ies|ified)|disease|sick|\bill\b|illness|lepro|leper|epidemic|ebola|cholera|aids\b|hiv\b|famine|starv|malnutri|hunger|emaciat|refugee|displaced|camp\b|prison|prisoner|jail|captive|slave|torture|abuse|riot|protest|clash|violence|attack|terror|\\bbombs?\\b|bombing|explos|soldier|army|militar|militia|rebel|guerr?ill|troops|weapon|\\bguns?\\b|gunman|rifle|pistol|knife|machete|spear|sword|sacrific|slaughter|butcher|carcass|hunt|cruel|circumcis|scarific|mutilat|amput|deform|disab|wheelchair|naked|nude|nudity|topless|bare[- ]?breast|breast|nipple|genital|erotic|sexy|bikini|underwear|lingerie|beggar|begging|poverty|slum|homeless|drunk|alcohol|drug|addict|crime|criminal|police|arrest|accident|disaster|earthquake|flood|tsunami|\\bruins?\\b|burn|fire\b|\\bcry\\b|crying|tears|grief|mourn|scream|horror|scary|creepy|ghost|demon|devil|witch|zombie|surgery|hospital|patient|syringe|vaccin|medical|autopsy|insect|spider|snake|worm|parasite/i;
const SEX_RE = { m: /\b(man|men|boy|boys|gentleman|elder|father|husband|warrior|herder|shepherd|horseman|groom)\b/i, w: /\b(woman|women|girl|girls|lady|ladies|mother|wife|bride)\b/i };
function commonsSearch(q, w = 500) {
  const key = 'q:' + w + q;
  if (!mqImgCache[key]) {
    mqImgCache[key] = wikiGet('https://commons.wikimedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&generator=search&gsrnamespace=6&gsrlimit=40&prop=imageinfo&iiprop=url|extmetadata&iiextmetadatafilter=DateTimeOriginal|Categories&iiurlwidth=' + w + '&gsrsearch=' + encodeURIComponent(q + ' filetype:bitmap'))
      .then(d => (d?.query?.pages || []).sort((a, b) => (a.index || 0) - (b.index || 0)));
  }
  return mqImgCache[key];
}
// Ищем фото мужчины (sex = 'm') или женщины ('w') из народа: в названии файла должны быть и народ, и человек
async function commonsPerson(p, sex) {
  const key = 'p:' + p.id + sex;
  if (mqImgCache[key]) return mqImgCache[key];
  const words = sex === 'm' ? ['man', 'men', 'boy'] : ['woman', 'women', 'girl'];
  const adj = p.adj, adjRe = new RegExp('\\b' + adj.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(s|es)?\\b', 'i');
  const good = (pg, needAdj) => {
    const ii = pg.imageinfo?.[0], t = pg.title.replace(/^File:/, '').replace(/_/g, ' ');
    if (!ii?.thumburl || !/\.jpe?g$/i.test(t)) return false;
    if (needAdj && !adjRe.test(t)) return false;
    if (!SEX_RE[sex].test(t)) return false;
    if (sex === 'm' && SEX_RE.w.test(t) && !/\b(and|&)\b/i.test(t)) return false;
    const cats = ii.extmetadata?.Categories?.value || '';
    if (PEOPLE_BAD.test(t) || GRIM.test(t) || GRIM.test(cats) || /paintings|drawings|sculptures|statues|postcards|engravings|black[- ]and[- ]white|monochrome|historical|archive/i.test(cats)) return false;
    if (/[^a-z]?(bw|b&w|sepia|grayscale|greyscale)[^a-z]/i.test(' ' + t + ' ')) return false;
    const y = +(String(ii.extmetadata?.DateTimeOriginal?.value || '').match(/(19|20)\d\d/) || [0])[0];
    return y ? y >= 1990 : !/\b1[5-9]\d\d\b/.test(t);
  };
  const score = pg => (/portrait|traditional|costume|dress|national|clothing|festival/i.test(pg.title) ? 2 : 0) + (/\b20[12]\d\b/.test(pg.title) ? 1 : 0);
  const tries = [
    [`intitle:"${adj}" intitle:${words[0]}`, true],
    [`intitle:"${adj}" intitle:${words[2]}`, true],
    [`intitle:"${adj}" intitle:${words[1]}`, true],
    [`incategory:"${p.wiki}" intitle:${words[0]}`, false],
    [`"${adj} ${words[0]}" portrait`, true],
  ];
  mqImgCache[key] = (async () => {
    for (const [q, needAdj] of tries) {
      const ok = (await commonsSearch(q)).filter(pg => good(pg, needAdj)).sort((a, b) => score(b) - score(a));
      // берём только самые «портретные» — нарядная одежда, портрет, праздник
      if (ok.length) { const best = score(ok[0]), top = ok.filter(pg => score(pg) >= best).slice(0, 4); return top[Math.floor(Math.random() * top.length)].imageinfo[0].thumburl; }
    }
    return null;
  })();
  return mqImgCache[key];
}
// Фото жилья: главное фото статьи Википедии о типе домов или районе (его выбирают редакторы).
// Схемы, планы, карты, рисунки и гербы отбрасываем.
const STREET_BAD = /\.svg|\.gif|\bmap\b|karte|carte|plan\b|plan_|grundriss|scheme|schema|schem|diagram|drawing|sketch|logo|flag|coat|emblem|wappen|herb|locator|location|interior|door|deur|t[üu]r\b|tuer|entr[ae]n|portiek|portal|eingang|hallway|stair|treppe|lobby|porch|gate|hinterhof|innenhof|courtyard|detail|close-?up|window|fenster|balcon|plaque|sign|innen|portrait|\b1[5-8]\d\d\b/i;
function wikiLead(lang, title) {
  const key = 'w:' + lang + ':' + title;
  if (!mqImgCache[key]) {
    mqImgCache[key] = wikiGet(`https://${lang}.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&redirects=1&prop=pageimages&piprop=thumbnail|name&pithumbsize=960&titles=` + encodeURIComponent(title))
      .then(d => { const pg = d?.query?.pages?.[0], src = pg?.thumbnail?.source; return src && !STREET_BAD.test(decodeURIComponent(src) + ' ' + (pg.pageimage || '')) ? src : null; });
  }
  return mqImgCache[key];
}
async function streetPhoto(item) {
  // сначала вариант этой игры, потом остальные варианты страны
  const order = [item.var, ...item.vars.filter(v => v !== item.var)];
  for (const v of order) {
    const u = await wikiLead(v.lang, v.title);
    // одно и то же фото дважды за игру не показываем
    if (u && (MQ.usedPhotos || []).some(x => x === u && MQ.cur !== item)) continue;
    if (u && await preloadImg(u)) { item.shown = v; (MQ.usedPhotos = MQ.usedPhotos || []).push(u); return [u]; }
  }
  return [];
}
const MONEY_LOCAL = ['rub', 'usd'];
async function mqPhotos(item) {
  if (MQ.kind === 'street') return streetPhoto(item);
  if (MQ.kind === 'cloth') return item.figs.map(f => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(window.clothSVG(f)));
  if (MQ.kind === 'people') {
    const [m, w] = await Promise.all([commonsPerson(item, 'm'), commonsPerson(item, 'w')]);
    const got = [...new Set([m, w].filter(Boolean))];
    if (got.length) return got;
    // запасное фото из статьи — только если в имени файла нет ничего жуткого и это не картина
    const u = await mqImage(mqK().photo(item));
    const nm = u ? decodeURIComponent(u) : '';
    return u && !GRIM.test(nm) && !PEOPLE_BAD.test(nm) ? [u] : [];
  }
  // купюры, на которых название страны размыто заранее, лежат на сайте
  if (MQ.kind === 'money' && MONEY_LOCAL.includes(item.id)) return ['data/money/' + item.id + '.jpg'];
  const u = await mqImage(mqK().photo(item));
  if (u && ['dog', 'animal', 'holiday'].includes(MQ.kind) && GRIM.test(decodeURIComponent(u))) return [];
  return u ? [u] : [];
}
// Описание режимов
const MQ_KINDS = {
  fruit: {
    data: () => window.FRUITS || [],
    progLbl: 'Фрукт',
    ask: 'Где растёт этот фрукт?',
    help: 'Нажми на карту там, где он растёт. Если хочешь, напиши название или кому он родственник — за это дадут бонус.',
    placeholder: 'Название или родственник (не обязательно)',
    zone: f => ({ states: Object.fromEntries(f.cc.split(' ').filter(Boolean).map(c => [c, 1])), areas: f.pts }),
    photo: f => f.wiki,
    cap: () => '',
  },
  car: {
    data: () => window.CARS || [],
    progLbl: 'Марка',
    ask: 'В какой стране основали эту марку?',
    help: 'Нажми на карте на страну, где появилась эта марка.',
    placeholder: '',
    zone: c => ({ states: { [c.cc]: 1 }, areas: [] }),
    photo: c => c.wiki,
    cap: c => c.name,
  },
};
MQ_KINDS.people = {
  data: () => (window.PEOPLES || []).filter(p => (window.LANGS || []).some(l => l.id === p.lang)),
  progLbl: 'Народ',
  ask: 'Где живёт этот народ?',
  help: 'Посмотри на одежду, лица и место на фото и нажми на карту там, где, по-твоему, живёт этот народ.',
  placeholder: '',
  zone: p => {
    if (p.cc) return { states: Object.fromEntries(p.cc.split(' ').filter(Boolean).map(c => [c, 1])), areas: p.pts || [] };
    if (p.pts) return { states: {}, areas: p.pts };
    const z = langZones(window.LANGS.find(l => l.id === p.lang));
    const st = Object.entries(z.states).sort((a, b) => b[1] - a[1]);
    const main = st.filter(([, sh]) => sh >= .5);
    return { states: Object.fromEntries((main.length ? main : st.slice(0, 1)).map(([c]) => [c, 1])), areas: z.areas };
  },
  photo: p => p.wiki,
  cap: () => '',
};
MQ_KINDS.food = {
  data: () => window.FOODS || [],
  progLbl: 'Блюдо',
  ask: 'Из какой страны это блюдо?',
  help: 'Нажми на карте на страну (или край), откуда это блюдо.',
  placeholder: '',
  zone: f => ({ states: Object.fromEntries(f.cc.split(' ').filter(Boolean).map(c => [c, 1])), areas: f.pts || [] }),
  photo: f => f.wiki,
  cap: () => '',
};
MQ_KINDS.street = {
  data: () => window.STREETS || [],
  progLbl: 'Город',
  ask: 'В какой стране этот район?',
  help: 'Посмотри на дома, балконы, крыши, машины и вывески и нажми на карте на страну.',
  placeholder: '',
  zone: s => ({ states: { [s.cc]: 1 }, areas: [] }),
  photo: s => s.wiki,
  cap: () => '',
};
const mqK = () => MQ_KINDS[MQ.kind];

MQ_KINDS.dog = {
  data: () => window.DOGS || [],
  progLbl: 'Порода',
  ask: 'Что это за порода?',
  help: 'Выбери породу. Потом откроется карта — отметишь, где её вывели.',
  placeholder: '',
  zone: d => {
    // Слои: родина породы — ярко, соседние «исторические» страны — светлее, место выведения — красное пятно
    const h = (window.DOG_HOME || {})[d.id] || {};
    const states = {};
    (h.x || '').split(' ').filter(Boolean).forEach(c => { states[c] = .3; });
    d.cc.split(' ').forEach((c, i) => { states[c] = i ? .55 : .75; });
    return { states, areas: h.a || [] };
  },
  photo: d => d.wiki,
  cap: () => '',
};
// Варианты пород: на сложных уровнях — из той же группы (похожие)
MQ_KINDS.sweet = {
  data: () => window.SWEETS || [],
  progLbl: 'Сладость',
  ask: 'Из какой страны этот бренд?',
  help: 'Нажми на карте на страну, где этот бренд придумали. Осторожно: бывают подвохи!',
  placeholder: '',
  // ярко — страна, где бренд придумали, красное пятно — его город, бледно — страна нынешнего владельца
  zone: w => ({ states: { ...(w.ownerCc && w.ownerCc !== w.cc ? { [w.ownerCc]: .3 } : {}), [w.cc]: .75 }, areas: [[w.pt[0], w.pt[1], 60]] }),
  photo: w => w.wiki,
  cap: w => w.name,
};
MQ_KINDS.animal = {
  data: () => window.ANIMALS || [],
  progLbl: 'Животное',
  ask: 'Где живёт это животное?',
  help: 'Нажми на карте на страну, где это животное живёт в природе.',
  placeholder: '',
  zone: a => {
    const states = {};
    a.x.split(' ').filter(Boolean).forEach(c => { states[c] = .3; });
    a.cc.split(' ').forEach((c, i) => { states[c] = i ? .6 : .8; });
    return { states, areas: a.areas };
  },
  photo: a => a.wiki,
  cap: a => MQ.diff === 'extreme' ? '' : a.name,
};
MQ_KINDS.holiday = {
  data: () => window.HOLIDAYS || [],
  progLbl: 'Праздник',
  ask: 'Где отмечают этот праздник?',
  help: 'Прочитай, как его празднуют, и нажми на карте на страну, где его отмечают.',
  placeholder: '',
  zone: h => {
    const states = {};
    h.x.split(' ').filter(Boolean).forEach(c => { states[c] = .3; });
    h.cc.split(' ').forEach((c, i) => { states[c] = i ? .6 : .8; });
    return { states, areas: h.areas };
  },
  photo: h => h.wiki,
  cap: h => h.name,
};
// общая зона «главные страны ярко, где тоже — бледно»
const ccZone = o => {
  const states = {};
  (o.x || '').split(' ').filter(Boolean).forEach(x => { states[x] = .3; });
  o.cc.split(' ').forEach(x => { states[x] = .8; });
  return { states, areas: [] };
};
MQ_KINDS.instr = {
  data: () => window.INSTRUMENTS || [],
  progLbl: 'Инструмент',
  ask: 'Откуда этот инструмент?',
  help: 'Нажми на карте на страну, где этот инструмент родом.',
  placeholder: '',
  zone: ccZone,
  photo: o => o.wiki,
  cap: o => MQ.diff === 'extreme' ? '' : o.name,
};
MQ_KINDS.money = {
  data: () => window.MONEY || [],
  progLbl: 'Валюта',
  ask: 'Чьи это деньги?',
  help: 'Рассмотри купюры и монеты и нажми на карте на страну.',
  placeholder: '',
  zone: ccZone,
  photo: o => o.wiki,
  cap: o => ['kids', 'easy'].includes(MQ.diff) ? o.name : '',
};
MQ_KINDS.famous = {
  data: () => window.FAMOUS || [],
  progLbl: 'Человек',
  ask: 'Откуда этот человек?',
  help: 'Нажми на карте на страну, откуда этот знаменитый человек.',
  placeholder: '',
  zone: ccZone,
  photo: o => o.wiki,
  cap: o => o.name,
  text: o => o.text,
};
MQ_KINDS.beauty = {
  data: () => window.BEAUTY || [],
  progLbl: 'Вид',
  ask: 'В какой стране такая красота?',
  help: 'Рассмотри природу, дома и небо на фото и нажми на карте на страну.',
  placeholder: '',
  zone: b => ({ states: { [b.cc]: 1 }, areas: [[b.pt[0], b.pt[1], 60]] }),
  photo: b => b.wiki,
  cap: () => '',
};
MQ_KINDS.cloth = {
  data: () => (window.CLOTHES || []).filter(c => c.what === MQ.clothWhat),
  get progLbl() { return 'Наряд'; },
  get ask() { return MQ.clothWhat === 'typ' ? 'В какой стране так ходят?' : 'Чей это национальный костюм?'; },
  get help() { return 'Рассмотри одежду, шапку и то, что человечек держит в руках, и нажми на карте на страну.'; },
  placeholder: '',
  zone: c => {
    const states = {};
    c.x.split(' ').filter(Boolean).forEach(x => { states[x] = .3; });
    c.cc.split(' ').forEach((x, i) => { states[x] = i ? .6 : .8; });
    return { states, areas: c.areas || [] };
  },
  photo: () => '',
  cap: () => '',
};
MQ_KINDS.art = {
  data: () => MQ.artWhat === 'book' ? window.BOOKS || [] : window.PAINTINGS || [],
  get progLbl() { return MQ.artWhat === 'book' ? 'Книга' : 'Картина'; },
  get ask() { return MQ.artWhat === 'book' ? 'Из какой страны писатель?' : 'Из какой страны художник?'; },
  get help() { return 'Нажми на карте на страну, откуда ' + (MQ.artWhat === 'book' ? 'писатель' : 'художник') + '. Важна родина автора, а не где он работал! Можно ещё написать имя автора — за это +1500.'; },
  placeholder: 'Автор (не обязательно)',
  // ярко — страна(ы) автора (засчитываются), бледно — где создана, если в другой стране
  zone: a => {
    const au = artAuthors(a), states = {};
    if (!au.includes(a.cc)) states[a.cc] = .3;
    au.forEach((c, i) => { states[c] = i ? .6 : .8; });
    return { states, areas: au.includes(a.cc) ? [[a.pt[0], a.pt[1], 50]] : [] };
  },
  photo: a => a.wiki,
  cap: a => MQ.artWhat === 'book' || ['kids', 'easy'].includes(MQ.diff) ? a.name : '',
};
// Страны автора картины/книги: nat (через пробел), если работа создана не на родине, иначе cc
const artAuthors = a => (a.nat || a.cc).split(' ').filter(Boolean);
// Бонус за имя автора: любое значимое слово из имени (фамилия, имя)
const ART_STOP = new Set(['старший', 'младший', 'братья', 'народные', 'сказки', 'неизвестный', 'византийский', 'мастер', 'ашанти', 'ван', 'фон', 'дер', 'дела', 'санти']);
function authorText(a, text) {
  const t = String(text || '').toLowerCase().replace(/ё/g, 'е');
  if (!norm(t)) return null;
  const words = s => s.toLowerCase().replace(/ё/g, 'е').replace(/\(.*?\)/g, ' ').split(/[^a-zа-я]+/).filter(w => w.length >= 3 && !ART_STOP.has(w));
  const au = words(a.author);
  if (!au.length) return 'miss';
  const full = norm(a.author.replace(/\(.*?\)/g, ''));
  if (norm(t) === full || (norm(t).length >= 6 && lev(norm(t), full) <= 2)) return 'name';
  const ok = words(t).some(w => au.some(x => w === x || (x.length >= 5 && lev(w, x) <= (x.length > 7 ? 2 : 1))));
  // «Ван Гог», «да Винчи» — короткие фамилии с частицей пишем целиком
  if (ok || (/\b(ван|да|де|фон) /.test(a.author.toLowerCase()) && t.replace(/[^a-zа-я]/g, '').includes(norm(a.author.toLowerCase().match(/(?:ван|да|де|фон) [а-я]+/)[0])))) return 'name';
  return 'miss';
}
// Порядок в «сладостях»: чем сложнее, тем больше подвохов и американских брендов
function sweetOrder(list, diff) {
  const fUS = { kids: .1, easy: .2, normal: .3, hard: .4, extreme: .5 }[diff] ?? .3;
  const fTrap = { kids: 0, easy: .3, normal: .45, hard: .6, extreme: .65 }[diff] ?? .4;
  // четыре группы: американские / нет × подвох / нет; у каждой своя доля, внутри группы — поровну
  const cell = x => (x.cc === 'us' ? 'u' : 'o') + (x.trap ? 't' : 'f');
  const cnt = {}; list.forEach(x => { cnt[cell(x)] = (cnt[cell(x)] || 0) + 1; });
  const share = c => (c[0] === 'u' ? fUS : 1 - fUS) * (c[1] === 't' ? fTrap : 1 - fTrap);
  return list.map(x => [Math.pow(Math.random(), cnt[cell(x)] / Math.max(share(cell(x)), 1e-6)), x])
    .sort((a, b) => b[0] - a[0]).map(e => e[1]);
}
function dogOptions(item) {
  const all = (window.DOGS || []).filter(d => d !== item && d.name !== item.name);
  const n = MQ.diff === 'kids' ? 2 : 3;
  let pick;
  if (MQ.diff === 'kids') pick = shuffle(all.filter(d => d.lvl === 0 && d.group !== item.group)).slice(0, n);
  else if (MQ.diff === 'easy') pick = shuffle(all.filter(d => d.lvl <= 1)).slice(0, n);
  else if (MQ.diff === 'normal') pick = [...shuffle(all.filter(d => d.group === item.group)).slice(0, 1), ...shuffle(all.filter(d => d.group !== item.group && d.lvl <= 2)).slice(0, 2)];
  else pick = shuffle(all.filter(d => d.group === item.group)).slice(0, n);
  if (pick.length < n) pick = pick.concat(shuffle(all.filter(d => !pick.includes(d))).slice(0, n - pick.length));
  return shuffle([item, ...pick]);
}
function dogTyped(item, text) {
  const t = norm(text); if (!t) return false;
  return [item.name, ...item.alt].map(norm).filter(Boolean).some(n => n === t || (t.length >= 4 && lev(t, n) <= (n.length > 7 ? 2 : 1)));
}
function dogStage1(ok, chosen) {
  if (MQ.locked || MQ.stage !== 1) return;
  const item = MQ.cur;
  MQ.stage = 2; MQ.dogOk = ok;
  $$('#mqOpts button').forEach(b => { b.disabled = true; const d = (window.DOGS || []).find(x => x.id === b.dataset.id); if (d === item) b.classList.add('right'); else if (d && d === chosen) b.classList.add('wrong'); });
  $('#mqTypeForm').hidden = true;
  $('#mqStage').hidden = false;
  $('#mqStage').innerHTML = ok ? `✅ Верно! Это <b>${esc(item.name)}</b>. <b>+2000</b>` : `${chosen === undefined ? '🤷' : '❌'} Это <b>${esc(item.name)}</b>.` + (chosen ? ` А не ${esc(chosen.name)}.` : '');
  $('#mqQ').textContent = 'Где вывели эту породу?';
  $('#mqCap').textContent = item.name; $('#mqCap').hidden = false;
  $('#mqHelp').textContent = 'Нажми на карте на страну, откуда эта порода родом.';
  setTimeout(() => { if (MQ.cur === item) $('#mqOpts').hidden = true; }, 1200);
  $('#mqHint').hidden = false; $('#mqGo').hidden = false;
  if (innerWidth <= 700) $('#mqStage').scrollIntoView({ block: 'nearest' });
}

// Часть света для режимов с картой: страна с весом ≥ .5 на континенте или центр района в его рамке
const RU_BOX = [[41, 19], [82, 180]];
function zoneInRegion(z, reg) {
  if (!reg || reg === 'world') return true;
  const list = reg === 'ru' ? ['ru'] : (G.continents[reg] || '').split(' ');
  const strong = Object.entries(z.states).filter(([, w]) => w >= .5).map(e => e[0]);
  if (strong.some(c => list.includes(c))) return true;
  if (strong.length) return false;
  const bx = reg === 'ru' ? RU_BOX : G.continentBounds[reg];
  return !!bx && z.areas.some(([la, lo]) => la >= bx[0][0] && la <= bx[1][0] && lo >= bx[0][1] && lo <= bx[1][1]);
}
function regionPool(pool, zoneOf) {
  const reg = cfg.region;
  if (!reg || reg === 'world') return pool;
  const f = pool.filter(x => { try { return zoneInRegion(zoneOf(x), reg); } catch { return true; } });
  if (f.length >= 3) return f;
  toast(`В части света «${regionLabel(reg)}» на этой сложности почти ничего нет — играем по всему миру.`);
  return pool;
}
// список заданий для текущей сложности (нужен и при смене сложности посреди игры)
function mqMakeList(keep) {
  const kind = MQ.kind;
  const lv = MQ_LEVELS[MQ.diff] || [0, 1, 2, 3];
  let pool = regionPool(mqK().data().filter(x => lv.includes(x.lvl) && (kind !== 'street' || (MQ.streetPano ? x.pts.length : x.vars.length))), x => mqK().zone(x));
  { const bad = probBad(kind), ok = pool.filter(x => !bad.includes(x.id)); if (ok.length >= 5) pool = ok; }
  const key = 'mqSeen_' + kind + (kind === 'art' ? MQ.artWhat : kind === 'cloth' ? MQ.clothWhat : '') + '_' + MQ.diff;
  let seen = LS.get(key, []);
  let fresh = pool.filter(x => !seen.includes(x.id));
  if (fresh.length < Math.min(10, pool.length)) { fresh = pool; LS.set(key, []); }
  let list = shuffle(fresh).concat(shuffle(pool.filter(x => !fresh.includes(x))));
  if (kind === 'sweet') list = sweetOrder(fresh, MQ.diff).concat(sweetOrder(pool.filter(x => !fresh.includes(x)), MQ.diff));
  MQ.key = key;
  // у каждой страны 3 города — в каждой новой игре берём следующий
  if (kind === 'street') {
    const turn = LS.get('streetTurn', {});
    list.forEach(s => {
      if (keep && keep.has(s.id)) return;   // уже показанные города не трогаем
      const list = MQ.streetPano ? s.pts : s.vars, i = (turn[s.cc] || 0) % list.length;
      if (MQ.streetPano) { s.pt = list[i]; s.var = null; s.shown = { cap: list[i][2] }; } else { s.pt = null; s.var = s.shown = list[i]; }
      s.name = countryName(s.cc); turn[s.cc] = i + 1;
    });
    LS.set('streetTurn', turn);
  }
  return list;
}
async function startMQ(kind) {
  // для улиц нужно знать заранее, откроются ли панорамы Google
  MQ.kind = kind;
  MQ.diff = cfg.qDiff;
  MQ.artWhat = cfg.artWhat;
  MQ.clothWhat = cfg.clothWhat;
  MQ.streetPano = false;   // только фото типичных домов, без панорам
  MQ.list = mqMakeList();
  MQ.idx = -1; MQ.score = 0; MQ.results = []; MQ.usedPhotos = [];
  show('mq');
  if (!mqmap) {
    mqmap = makeMap('mqmap', { worldCopyJump: true, zoomControl: false });
    L.control.zoom({ position: 'topright' }).addTo(mqmap);
    mqLayer = L.layerGroup().addTo(mqmap);
    mqmap.on('click', e => {
      if (MQ.locked || MQ.stage === 1) return;
      MQ.guess = e.latlng;
      if (mqPin) mqPin.setLatLng(e.latlng); else mqPin = L.marker(e.latlng, { icon: pinIcon('') }).addTo(mqmap);
      $('#mqGo').disabled = false;
    });
    window.ggMaps = Object.assign(window.ggMaps || {}, { mqmap });
  }
  setTimeout(() => mqmap.invalidateSize(), 50);
  loadCircData().catch(() => {});
  nextMQ();
}

function nextMQ() {
  clearInterval(MQ.timer);
  MQ.idx++;
  if (MQ.idx >= mqLimit() || !MQ.list.length) { endMQ(); return; }
  const item = MQ.list[MQ.idx % MQ.list.length];
  const k = mqK();
  MQ.cur = item;
  LS.set(MQ.key, [...new Set([...LS.get(MQ.key, []), item.id])]); encMark(MQ.kind, item.id);
  MQ.guess = null; MQ.locked = false; MQ.hint = false;
  mqLayer.clearLayers();
  $('#mqLegend').hidden = true;
  if (mqPin) { mqPin.remove(); mqPin = null; }
  mqmap.setView([20, 15], 2);
  $('#mqProgLbl').textContent = k.progLbl;
  $('#mqProg').textContent = `${MQ.idx + 1}${mqLimit() === Infinity ? '' : ' / ' + mqLimit()}`;
  $('#mqScore').textContent = MQ.score;
  $('#mqQ').textContent = k.ask;
  $('#mqHelp').textContent = k.help;
  const cap = k.cap(item);
  $('#mqCap').textContent = cap; $('#mqCap').hidden = !cap;
  const mqTxt = MQ.kind === 'holiday' ? item.text : k.text ? k.text(item) : '';
  $('#mqText').textContent = mqTxt; $('#mqText').hidden = !mqTxt;
  $('#mq .mq-photo').hidden = MQ.kind === 'holiday';
  $('#mqInput').hidden = !k.placeholder;
  $('#mqInput').placeholder = k.placeholder || '';
  $('#mqInput').value = '';
  $('#mqHint').disabled = false;
  $('#mqHintText').hidden = true;
  // «Угадай породу»: сначала порода (варианты или ввод), потом карта
  MQ.stage = MQ.kind === 'dog' ? 1 : 0; MQ.dogOk = false;
  $('#mqStage').hidden = true; $('#mqOpts').hidden = true; $('#mqTypeForm').hidden = true;
  $('#mqHint').hidden = MQ.stage === 1; $('#mqGo').hidden = MQ.stage === 1;
  if (MQ.stage === 1) {
    if (MQ.diff === 'extreme') { $('#mqTypeForm').hidden = false; $('#mqTypeIn').value = ''; }
    else {
      $('#mqOpts').hidden = false;
      $('#mqOpts').innerHTML = dogOptions(item).map(d => `<button class="q-opt" type="button" data-id="${esc(d.id)}">${esc(d.name)}</button>`).join('');
    }
  }
  // фото
  const imgs = [$('#mqPhoto'), $('#mqPhoto2')];
  imgs.forEach(im => { im.removeAttribute('src'); im.style.visibility = 'hidden'; im.hidden = true; });
  imgs[0].hidden = false;
  $('#mq .mq-photo').classList.remove('two');
  $('#mq .mq-photo').classList.toggle('cloth', MQ.kind === 'cloth');
  $('#mqPhotoNote').hidden = true;
  const want = item.id;
  const fr = $('#mqPano'), fig = $('#mq .mq-photo');
  fr.hidden = true; fr.src = 'about:blank'; fig.classList.remove('pano');
  if (MQ.kind === 'street' && MQ.streetPano) {
    // настоящая уличная панорама Google: проверенная точка, смотрим вдоль улицы
    imgs[0].hidden = true; fig.classList.add('pano'); fr.hidden = false;
    (async () => {
      const order = [item.pt, ...item.pts.filter(p => p !== item.pt)];
      for (const pt of order) {
        let f = null;
        try { f = await freePanoNear(pt[0], pt[1], [100, 250, 500]); } catch { break; }
        if (MQ.cur?.id !== want) return;
        if (!f) continue;
        const h = (f.next ? bearing(f, f.next) : Math.random() * 360) + (Math.random() < .5 ? -1 : 1) * (25 + Math.random() * 35);
        item.shown = { cap: pt[2] };
        fr.src = embedUrl(f.lat, f.lng, (h + 360) % 360, f.pano);
        return;
      }
      if (MQ.cur?.id === want) { fr.hidden = true; fig.classList.remove('pano'); $('#mqPhotoNote').hidden = false; }
    })();
  } else
  // показываем только те фото, что реально загрузились (битые не оставляют пустых рамок)
  mqPhotos(item).then(list => Promise.all(list.map(u => preloadImg(u).then(ok => ok && u)))).then(list => {
    if (MQ.cur?.id !== want) return;
    list = list.filter(Boolean);
    if (!list.length) { if (MQ.kind !== 'holiday') photoMissing($('#mqPhotoNote')); return; }
    $('#mq .mq-photo').hidden = false;
    list.forEach((src, i) => {
      const im = imgs[i];
      im.hidden = false;
      im.onload = () => { im.style.visibility = ''; };
      im.src = src;
    });
    $('#mq .mq-photo').classList.toggle('two', list.length > 1);
  });
  // заранее грузим следующее фото
  const nx = MQ.list[(MQ.idx + 1) % MQ.list.length];
  if (nx && !(MQ.kind === 'street' && MQ.streetPano)) mqPhotos(nx).then(us => us.forEach(u => { new Image().src = u; }));
  $('#mqGo').disabled = true;
  $('#mqAsk').hidden = false; $('#mqRes').hidden = true; $('#mqEnd').hidden = true;
  const el = $('#mqTimer');
  el.classList.remove('low');
  if (cfg.unlimT) { el.textContent = '∞'; return; }
  const deadline = Date.now() + qSeconds() * 1000;
  const tick = () => {
    const left = Math.max(0, (deadline - Date.now()) / 1000);
    el.textContent = fmtTime(Math.ceil(left));
    el.classList.toggle('low', left <= 5);
    if (left <= 0) { clearInterval(MQ.timer); answerMQ(true); }
  };
  tick();
  MQ.timer = setInterval(tick, 250);
}

function zoneContinents(D, z) {
  const set = new Set();
  Object.keys(z.states).filter(cc => z.states[cc] >= .5).forEach(cc => C.region(cc).slice(0, 1).forEach(r => set.add(r)));
  for (const [lat, lng] of z.areas) {
    const p = D.polys.find(p => pc(p) && K.inPoly(K.normLng(lng), lat, p));
    let cc = p && pc(p);
    if (!cc) { let best = Infinity; for (const c of D.cities) { const d = K.dist(lat, lng, c.lat, c.lng); if (d < best) { best = d; cc = c.cc; } } }
    if (cc) C.region(cc).slice(0, 1).forEach(r => set.add(r));
  }
  return [...set];
}
function useMQHint() {
  if (MQ.locked || MQ.hint || !MQ.cur) return;
  loadCircData().then(D => {
    if (MQ.locked) return;
    const cs = zoneContinents(D, mqK().zone(MQ.cur));
    MQ.hint = true;
    $('#mqHint').disabled = true;
    $('#mqHintText').textContent = cs.length ? `Часть света: ${cs.join(', ')}.` : 'Часть света: не знаю — ищи сам!';
    $('#mqHintText').hidden = false;
  }).catch(() => toast('Карта стран не загрузилась.'));
}

// Проверка написанного: название или родство
function fruitText(f, text) {
  const t = norm(text);
  if (!t) return null;
  const names = [f.name, ...f.alt].flatMap(n => [n, n.replace(/\(.*?\)/g, '')]).map(norm).filter(Boolean);
  if (names.some(n => n === t || (t.length >= 4 && (lev(t, n) <= (n.length > 6 ? 2 : 1) || (n.length >= 5 && t.includes(n)))))) return 'name';
  const raw = String(text).toLowerCase().replace(/ё/g, 'е');
  if (f.keys.some(k => raw.includes(k.replace(/ё/g, 'е')))) return 'rel';
  return 'miss';
}
function drawZone(D, z, color) {
  const bb = L.latLngBounds([]);
  for (const p of D.polys.filter(p => pc(p) && z.states[pc(p)] !== undefined)) {
    const poly = L.polygon(p.rings.map(unwrapLL), { color, weight: 1.5, opacity: .9, fillColor: color, fillOpacity: .35, interactive: false }).addTo(mqLayer);
    if (Math.abs(p.bbox[2] - p.bbox[0]) * Math.abs(p.bbox[3] - p.bbox[1]) > 0.5) bb.extend(poly.getBounds());
  }
  for (const [lat, lng, r] of z.areas) {
    [1, .7, .4].forEach(f => L.circle([lat, lng], { radius: r * f * 1000, stroke: f === 1, color, weight: 1.5, fillColor: color, fillOpacity: .18, interactive: false }).addTo(mqLayer));
    bb.extend(L.latLng(lat, lng).toBounds(r * 2000));
  }
  return bb;
}

async function answerMQ(timeUp) {
  if (MQ.locked) return;
  MQ.locked = true;
  clearInterval(MQ.timer);
  $('#mqGo').disabled = true;
  let D;
  try { D = await loadCircData(); } catch (e) { MQ.locked = false; $('#mqGo').disabled = !MQ.guess; toast('Карта стран не загрузилась. Попробуй ещё раз.'); return; }
  const item = MQ.cur, k = mqK(), g = MQ.guess;
  const z = k.zone(item);
  // светлые «исторические» страны пород рисуются, но в цель не засчитываются
  const layered = ['dog', 'sweet', 'animal', 'holiday', 'art', 'cloth'].includes(MQ.kind);
  // инструменты, деньги и люди: правильные страны просто зелёные, без слоёв
  const flat = ['instr', 'money', 'famous'].includes(MQ.kind);
  const zs = layered || flat ? { states: Object.fromEntries(Object.entries(z.states).filter(([, w]) => w >= .5)), areas: z.areas } : z;
  const res = g ? langDistance(D, g, zs) : { km: Infinity, near: null };
  const km = res.km;
  let pts = g ? Math.round(km === 0 ? 5000 : 5000 * Math.exp(-km / 1000)) : 0;
  if (MQ.kind === 'dog') { if (MQ.stage === 1) { MQ.stage = 2; MQ.dogOk = false; } pts = Math.round(pts * .6) + (MQ.dogOk ? 2000 : 0); }
  if (MQ.hint && g) pts = Math.max(0, pts - 1000);
  // бонус за название / родство
  const typed = $('#mqInput').value.trim();
  const tr = MQ.kind === 'fruit' ? fruitText(item, typed) : MQ.kind === 'art' ? authorText(item, typed) : null;
  const bonus = tr === 'name' ? 1500 : tr === 'rel' ? 1000 : 0;
  pts += bonus;
  MQ.score += pts; sfxPts(pts, g ? km : Infinity);
  MQ.results.push({ item, name: item.name, pts, km: g ? km : null, tr, dogOk: MQ.dogOk });
  const bb = layered ? drawLangLayers(D, z, mqLayer, 1) : drawZone(D, flat ? zs : z, '#4c8c00');
  const LEG = { dog: ['родина', 'где вывели'], sweet: ['чей бренд сейчас', 'где придумали'], animal: ['встречается', 'больше всего'], holiday: ['тоже отмечают', 'главное место'], art: ['где создана', 'страна автора'], cloth: ['тоже так ходят', 'чей наряд'], instr: ['тоже играют', 'родина'], money: ['тоже ходит', 'чьи деньги'], famous: ['', 'родина'] }[MQ.kind];
  if (LEG) { $('#mqLegend').firstElementChild.textContent = LEG[0]; $('#mqLegend').lastElementChild.textContent = LEG[1]; }
  $('#mqLegend').hidden = !layered;
  if (g && res.near && km > 0) L.polyline([g, res.near], { color: '#1d3a00', weight: 2, dashArray: '6 6', interactive: false }).addTo(mqLayer);
  if (g) bb.extend(g);
  if (bb.isValid()) mqmap.flyToBounds(bb.pad(.15), { ...mqPad(), duration: .6, maxZoom: 6 });
  const tr6 = answerTier(km, ZONE_STEPS);
  $('#mqResTitle').textContent = !g ? (timeUp ? 'Время вышло' : 'Без ответа') : tr6.t;
  $('#mqResTitle').className = 'c-res-title ' + (g ? tr6.cls : 'bad');
  $('#mqPts').textContent = pts.toLocaleString('ru-RU');
  $('#mqDist').textContent = (!g ? '' : km === 0 ? '— точно в цель' : `— до места ${Math.round(km).toLocaleString('ru-RU')} км`)
    + (MQ.hint && g ? ' (−1000 за подсказку)' : '');
  // Что написал игрок
  let typedHtml = '';
  if (typed) {
    typedHtml = MQ.kind === 'art' ? (tr === 'name' ? `✍️ «${esc(typed)}» — верно, это автор! <b>+1500</b>` : `✍️ «${esc(typed)}» — нет, автор: ${esc(item.author)}.`)
      : tr === 'name' ? `✍️ «${esc(typed)}» — верно, это название! <b>+1500</b>`
      : tr === 'rel' ? `✍️ «${esc(typed)}» — верно, это его родня! <b>+1000</b>`
      : `✍️ «${esc(typed)}» — не угадал ни название, ни родство.`;
  }
  $('#mqGuess').innerHTML = typedHtml; $('#mqGuess').hidden = !typedHtml;
  if (MQ.kind === 'people') {
    const lang = window.LANGS.find(l => l.id === item.lang), inf = langInfo(item.lang);
    let near = '';
    if (g && km > 0) {
      const ds = MQ_KINDS.people.data().filter(p => p !== item).map(p => [p, langDistance(D, g, MQ_KINDS.people.zone(p)).km]).sort((a, b) => a[1] - b[1]);
      const inside = ds.filter(x => x[1] === 0).slice(0, 3);
      near = inside.length ? `📍 Там, где ты поставил метку, живут: <b>${inside.map(x => esc(x[0].name)).join(', ')}</b>.`
        : ds[0] && ds[0][1] < 1500 ? `📍 Ближе всего к твоей метке живут <b>${esc(ds[0][0].name)}</b> (≈${Math.round(ds[0][1])} км).` : '📍 Рядом с твоей меткой нет народов из игры.';
    }
    $('#mqGuess').innerHTML = near; $('#mqGuess').hidden = !near;
    $('#mqInfo').innerHTML = `<b>Это:</b> ${esc(item.name)}<br><b>Язык:</b> ${esc(lang.name)}. ${esc(lang.about)}${inf ? `<br><b>Семья:</b> ${esc(inf[0])}.` : ''}`;
    $('#mqFact').textContent = inf ? '💡 ' + inf[2] : '';
  } else if (MQ.kind === 'food') {
    let clicked = '';
    if (g && km > 0) {
      const poly = D.polys.find(p => pc(p) && K.inPoly(K.normLng(g.lng), g.lat, p));
      if (!poly) clicked = '🌊 Ты нажал в море — там едят разве что рыбу.';
      else {
        const there = (window.FOODS || []).filter(f => f.cc.split(' ').includes(pc(poly)));
        clicked = `📍 Ты выбрал: <b>${esc(countryName(pc(poly)))}</b>.` + (there.length ? ` Там едят, например: ${esc(there.slice(0, 3).map(f => f.name.toLowerCase()).join(', '))}.` : '');
      }
    }
    $('#mqGuess').innerHTML = clicked; $('#mqGuess').hidden = !clicked;
    const cs = Object.keys(z.states).map(countryName);
    $('#mqInfo').innerHTML = `<b>Это:</b> ${esc(item.name)}<br><b>Кто ест:</b> ${esc(item.people)}${cs.length ? ` (${esc(cs.join(', '))})` : ''}<br><b>Что это:</b> ${esc(item.desc)}`;
    $('#mqFact').textContent = `🍽️ Ещё у этого народа едят: ${item.other}.`;
  } else if (MQ.kind === 'street') {
    let clicked = '';
    if (g && km > 0) {
      const poly = D.polys.find(p => pc(p) && K.inPoly(K.normLng(g.lng), g.lat, p));
      const o = poly && (window.STREETS || []).find(x => x.cc === pc(poly));
      clicked = !poly ? '🌊 Ты нажал в море.' : `📍 Ты выбрал: <b>${esc(countryName(pc(poly)))}</b>.` + (o ? ` Там обычно так: ${esc(o.desc)}` : '');
    }
    $('#mqGuess').innerHTML = clicked; $('#mqGuess').hidden = !clicked;
    const v = item.shown || item.var, others = item.vars.filter(x => x !== v).map(x => x.cap);
    $('#mqInfo').innerHTML = `<b>Это:</b> ${esc(countryName(item.cc))}<br><b>${MQ.streetPano ? "Где" : "На фото"}:</b> ${esc(v.cap)}<br><b>Как узнать:</b> ${esc(item.desc)}`;
    $('#mqFact').textContent = others.length ? `🏙️ В следующих играх эту страну покажут иначе: ${others.join('; ')}.` : '';
  } else if (MQ.kind === 'dog') {
    let clicked = '';
    if (g && km > 0) {
      const poly = D.polys.find(p => pc(p) && K.inPoly(K.normLng(g.lng), g.lat, p));
      const there = poly && (window.DOGS || []).filter(d => d.cc.split(' ').includes(pc(poly)));
      clicked = !poly ? '🌊 Ты нажал в море.' : `📍 Ты выбрал: <b>${esc(countryName(pc(poly)))}</b>.` + (there && there.length ? ` Оттуда, например: ${esc(there.slice(0, 3).map(d => d.name.toLowerCase()).join(', '))}.` : '');
    }
    $('#mqGuess').innerHTML = clicked; $('#mqGuess').hidden = !clicked;
    $('#mqInfo').innerHTML = `<b>Порода:</b> ${esc(item.name)} ${MQ.dogOk ? '✅' : '❌'}<br><b>Родина:</b> ${esc(item.cc.split(' ').map(countryName).join(', '))}`;
    $('#mqFact').textContent = '🐕 ' + item.fact;
  } else if (MQ.kind === 'sweet') {
    let clicked = '';
    if (g && km > 0) {
      const poly = D.polys.find(p => pc(p) && K.inPoly(K.normLng(g.lng), g.lat, p));
      const there = poly && (window.SWEETS || []).filter(w => w.cc === pc(poly));
      clicked = !poly ? '🌊 Ты нажал в море.' : `📍 Ты выбрал: <b>${esc(countryName(pc(poly)))}</b>.` + (there && there.length ? ` Оттуда, например: ${esc(there.slice(0, 4).map(w => w.name).join(', '))}.` : ' Знаменитых сладостей оттуда в игре нет.');
    }
    $('#mqGuess').innerHTML = clicked; $('#mqGuess').hidden = !clicked;
    $('#mqInfo').innerHTML = `${item.trap ? '<b class="mq-trap">😈 Подвох!</b><br>' : ''}<b>${esc(item.name)}</b> — из страны <b>${esc(countryName(item.cc))}</b>.<br>${item.year ? `Появился в ${item.year} году, ` : 'Родом: '}${esc(item.city)}.<br><b>Чей бренд сейчас:</b> ${esc(item.owner)}${item.ownerCc && item.ownerCc !== item.cc ? ` (${esc(countryName(item.ownerCc))})` : ''}`;
    $('#mqFact').textContent = '🍫 ' + item.fact;
  } else if (MQ.kind === 'holiday') {
    let clicked = '';
    if (g && km > 0) {
      const poly = D.polys.find(p => pc(p) && K.inPoly(K.normLng(g.lng), g.lat, p));
      const there = poly && (window.HOLIDAYS || []).filter(h => h !== item && h.cc.split(' ').includes(pc(poly)));
      const also = poly && item.x.split(' ').includes(pc(poly));
      clicked = !poly ? '🌊 Ты нажал в море.' : `📍 Ты выбрал: <b>${esc(countryName(pc(poly)))}</b>.` + (also ? ' Там его тоже отмечают, но меньше — не засчитано.' : there && there.length ? ` Там отмечают, например: ${esc(there.slice(0, 3).map(h => h.name).join(', '))}.` : '');
    }
    $('#mqGuess').innerHTML = clicked; $('#mqGuess').hidden = !clicked;
    $('#mqInfo').innerHTML = `<b>${esc(item.name)}</b> — ${esc(item.cc.split(' ').map(countryName).join(', '))}${item.x ? `<br><small>Ещё отмечают: ${esc(item.x.split(' ').map(countryName).join(', '))}</small>` : ''}<br><b>Когда:</b> ${esc(item.when)}`;
    $('#mqFact').textContent = '🎉 ' + item.fact;
  } else if (['instr', 'money', 'famous'].includes(MQ.kind)) {
    let clicked = '';
    if (g && km > 0) {
      const poly = D.polys.find(p => pc(p) && K.inPoly(K.normLng(g.lng), g.lat, p));
      const there = poly && mqK().data().filter(o => o !== item && o.cc.split(' ').includes(pc(poly)));
      clicked = !poly ? '🌊 Ты нажал в море.' : `📍 Ты выбрал: <b>${esc(countryName(pc(poly)))}</b>.` + ((item.x || '').split(' ').includes(pc(poly)) ? (MQ.kind === 'money' ? ' Там эти деньги тоже в ходу, но они не оттуда.' : ' Там на нём тоже играют, но он не оттуда.') : there && there.length ? ` Оттуда, например: ${esc(there.slice(0, 3).map(o => o.name).join(', '))}.` : '');
    }
    $('#mqGuess').innerHTML = clicked; $('#mqGuess').hidden = !clicked;
    const lbl = MQ.kind === 'money' ? 'Что нарисовано' : MQ.kind === 'instr' ? 'Как звучит' : 'Чем знаменит';
    $('#mqInfo').innerHTML = `<b>${esc(item.name)}</b> — ${esc(item.cc.split(' ').map(countryName).join(', '))}.<br><b>${lbl}:</b> ${esc(item.text)}`;
    $('#mqFact').textContent = '💡 ' + item.fact;
  } else if (MQ.kind === 'beauty') {
    let clicked = '';
    if (g && km > 0) {
      const poly = D.polys.find(p => pc(p) && K.inPoly(K.normLng(g.lng), g.lat, p));
      const there = poly && mqK().data().filter(b => b !== item && b.cc === pc(poly));
      clicked = !poly ? '🌊 Ты нажал в море.' : `📍 Ты выбрал: <b>${esc(countryName(pc(poly)))}</b>.` + (there && there.length ? ` Там красиво, например: ${esc(there.slice(0, 2).map(b => b.name).join('; '))}.` : '');
    }
    $('#mqGuess').innerHTML = clicked; $('#mqGuess').hidden = !clicked;
    $('#mqInfo').innerHTML = `<b>${esc(item.name)}</b> — ${esc(countryName(item.cc))}.<br>${esc(item.text)}`;
    $('#mqFact').textContent = '💡 ' + item.fact;
  } else if (MQ.kind === 'cloth') {
    let clicked = '';
    if (g && km > 0) {
      const poly = D.polys.find(p => pc(p) && K.inPoly(K.normLng(g.lng), g.lat, p));
      const there = poly && mqK().data().filter(c => c !== item && c.cc.split(' ').includes(pc(poly)));
      clicked = !poly ? '🌊 Ты нажал в море — там разве что в купальнике.' : `📍 Ты выбрал: <b>${esc(countryName(pc(poly)))}</b>.` + (item.x.split(' ').includes(pc(poly)) ? ' Там тоже так одеваются, но это не родина наряда.' : there && there.length ? ` Там носят: ${esc(there.slice(0, 2).map(c => c.name.toLowerCase()).join('; '))}.` : '');
    }
    $('#mqGuess').innerHTML = clicked; $('#mqGuess').hidden = !clicked;
    $('#mqInfo').innerHTML = `<b>${esc(item.name)}</b> — ${esc(item.cc.split(' ').map(countryName).join(', '))}.<br>${esc(item.desc)}`;
    $('#mqFact').textContent = '💡 ' + item.fact;
  } else if (MQ.kind === 'art') {
    let clicked = '';
    const bk = MQ.artWhat === 'book';
    if (g && km > 0) {
      const poly = D.polys.find(p => pc(p) && K.inPoly(K.normLng(g.lng), g.lat, p));
      const there = poly && mqK().data().filter(a => a !== item && artAuthors(a).includes(pc(poly)));
      clicked = !poly ? '🌊 Ты нажал в море.' : `📍 Ты выбрал: <b>${esc(countryName(pc(poly)))}</b>.` + (item.nat && item.cc === pc(poly) ? ` Здесь ${bk ? 'книгу написали' : 'картину создали'}, но сам автор из другой страны!` : there && there.length ? ` Оттуда, например, авторы: ${esc([...new Set(there.map(a => a.author))].slice(0, 3).join(', '))}.` : '');
    }
    if (typed) clicked = [$('#mqGuess').innerHTML, clicked].filter(Boolean).join('<br>');
    $('#mqGuess').innerHTML = clicked; $('#mqGuess').hidden = !clicked;
    const au = artAuthors(item);
    $('#mqInfo').innerHTML = `${item.nat ? '<b class="mq-trap">😈 Подвох!</b> Работа создана не на родине автора.<br>' : ''}<b>«${esc(item.name)}»</b><br><b>${bk ? 'Писатель' : 'Художник'}:</b> ${esc(item.author)} — <b>${esc(au.map(countryName).join(' / '))}</b><br><b>${bk ? 'Написана' : 'Написана'}:</b> ${esc(item.year)}, ${esc(item.city)} — ${esc(countryName(item.cc))}<br><b>${bk ? 'О чём' : 'Смысл'}:</b> ${esc(item.about)}`;
    $('#mqFact').textContent = (bk ? '📚 Другие книги: ' : '🖼️ Другие работы: ') + item.other;
  } else if (MQ.kind === 'animal') {
    let clicked = '';
    if (g && km > 0) {
      const poly = D.polys.find(p => pc(p) && K.inPoly(K.normLng(g.lng), g.lat, p));
      const there = poly && (window.ANIMALS || []).filter(a => a !== item && a.cc.split(' ').includes(pc(poly)));
      const rare = poly && item.x.split(' ').includes(pc(poly));
      clicked = !poly ? '🌊 Ты нажал в море.' : `📍 Ты выбрал: <b>${esc(countryName(pc(poly)))}</b>.` + (rare ? ' Там оно тоже встречается, но очень редко — не засчитано.' : there && there.length ? ` Там живут, например: ${esc(there.slice(0, 3).map(a => a.name.toLowerCase()).join(', '))}.` : '');
    }
    $('#mqGuess').innerHTML = clicked; $('#mqGuess').hidden = !clicked;
    const cs = item.cc.split(' ').map(countryName);
    $('#mqInfo').innerHTML = `<b>Это:</b> ${esc(item.name)}<br><b>Где живёт:</b> ${esc(cs.join(', '))}${item.x ? `<br><small>Реже — ${esc(item.x.split(' ').map(countryName).join(', '))}</small>` : ''}`;
    $('#mqFact').textContent = '🐾 ' + item.fact;
  } else if (MQ.kind === 'car') {
    let clicked = '';
    if (g && km > 0) {
      const poly = D.polys.find(p => pc(p) && K.inPoly(K.normLng(g.lng), g.lat, p));
      clicked = poly ? `Ты выбрал: <b>${esc(countryName(pc(poly)))}</b>.` : 'Ты нажал в море.';
      const other = poly && (window.CARS || []).filter(c => c.cc === pc(poly)).map(c => c.name);
      if (other && other.length) clicked += ` Оттуда, например, ${esc(other.slice(0, 4).join(', '))}.`;
      else if (poly) clicked += ' Своих известных автомарок там нет.';
    }
    $('#mqGuess').innerHTML = clicked; $('#mqGuess').hidden = !clicked;
    $('#mqInfo').innerHTML = `<b>${esc(item.name)}</b> — марка из страны <b>${esc(countryName(item.cc))}</b>.<br>Основана в ${item.year} году, ${esc(item.city)}.`;
    $('#mqFact').textContent = '💡 ' + item.fact;
  } else {
  const where = Object.keys(z.states).map(countryName);
  $('#mqInfo').innerHTML = `<b>Это:</b> ${esc(item.name)}${item.alt[0] && /[a-z]/i.test(item.alt[0]) ? ` <i>(${esc(item.alt.filter(a => /[a-z]/i.test(a))[0])})</i>` : ''}`
    + `<br><b>Родство:</b> ${esc(item.rel)}`
    + (where.length ? `<br><b>Растёт:</b> ${esc(where.slice(0, 10).join(', '))}${where.length > 10 ? ' и др.' : ''}${z.areas.length ? ' и в отмеченных районах' : ''}.` : '');
  $('#mqFact').textContent = '💡 ' + item.fact;
  }
  $('#mqScore').textContent = MQ.score;
  $('#mqNext').textContent = MQ.idx + 1 >= mqLimit() ? 'Итоги' : 'Дальше';
  $('#mqAsk').hidden = true; $('#mqRes').hidden = false;
  // запоминаем найденные фрукты
  if (g && km === 0 && MQ.kind === 'fruit') LS.set('fruitSeen', [...new Set([...LS.get('fruitSeen', []), item.id])]);
  $('#mqNext').focus({ preventScroll: true });
}
function mqPad() {
  return innerWidth <= 700 ? { paddingTopLeft: [20, 20], paddingBottomRight: [20, $('#mq .c-panel').offsetHeight + 10] } : { paddingTopLeft: [410, 20], paddingBottomRight: [20, 20] };
}
function endMQ() {
  sfx('end');
  clearInterval(MQ.timer);
  MQ.locked = true;
  $('#mqAsk').hidden = true; $('#mqRes').hidden = true; $('#mqEnd').hidden = false;
  const dn = (QDIFFS.find(d => d.id === MQ.diff) || QDIFFS[2]).name;
  $('#mqEndSub').textContent = `Итог · ${dn}`;
  $('#mqEndScore').textContent = MQ.score.toLocaleString('ru-RU');
  const names = MQ.results.filter(r => r.tr === 'name').length, rels = MQ.results.filter(r => r.tr === 'rel').length;
  const total = (window.FRUITS || []).length;
  if (MQ.kind === 'street') $('#mqSum').innerHTML = `🏙️ Угадано стран: <b>${MQ.results.filter(r => r.km === 0).length}</b> из ${MQ.results.length}<br><small>Фото — из статей Википедии о типичном жилье.</small>`;
  else if (MQ.kind === 'food') $('#mqSum').innerHTML = `🍽️ Угадано блюд: <b>${MQ.results.filter(r => r.km === 0).length}</b> из ${MQ.results.length}`;
  else if (MQ.kind === 'people') $('#mqSum').innerHTML = `🧭 Угадано народов: <b>${MQ.results.filter(r => r.km === 0).length}</b> из ${MQ.results.length}<br><small>Идея — по мотивам игры EthnoGuessr. Названия и фото — из Википедии.</small>`;
  else if (MQ.kind === 'dog') $('#mqSum').innerHTML = `🐕 Узнано пород: <b>${MQ.results.filter(r => r.dogOk).length}</b> из ${MQ.results.length} · родина угадана: <b>${MQ.results.filter(r => r.km === 0).length}</b><br><small>Фото и названия — из Википедии.</small>`;
  else if (MQ.kind === 'sweet') $('#mqSum').innerHTML = `🍫 Угадано стран: <b>${MQ.results.filter(r => r.km === 0).length}</b> из ${MQ.results.length} · подвохов разгадано: <b>${MQ.results.filter(r => r.km === 0 && r.item.trap).length}</b> из ${MQ.results.filter(r => r.item.trap).length}<br><small>Фото — из Википедии.</small>`;
  else if (MQ.kind === 'holiday') $('#mqSum').innerHTML = `🎉 Угадано праздников: <b>${MQ.results.filter(r => r.km === 0).length}</b> из ${MQ.results.length}`;
  else if (MQ.kind === 'art') $('#mqSum').innerHTML = `${MQ.artWhat === 'book' ? '📚 Угадано книг' : '🖼️ Угадано картин'}: <b>${MQ.results.filter(r => r.km === 0).length}</b> из ${MQ.results.length}${MQ.results.some(r => r.item.nat) ? ` · подвохов разгадано: <b>${MQ.results.filter(r => r.km === 0 && r.item.nat).length}</b> из ${MQ.results.filter(r => r.item.nat).length}` : ''} · авторов названо: <b>${names}</b><br><small>${MQ.artWhat === 'book' ? 'Обложки' : 'Картины'} — из Википедии.</small>`;
  else if (['instr', 'money', 'famous'].includes(MQ.kind)) $('#mqSum').innerHTML = `${{ instr: '🎻 Угадано инструментов', money: '💰 Угадано валют', famous: '⭐ Угадано людей' }[MQ.kind]}: <b>${MQ.results.filter(r => r.km === 0).length}</b> из ${MQ.results.length}<br><small>Фото — из Википедии.</small>`;
  else if (MQ.kind === 'beauty') $('#mqSum').innerHTML = `🏞️ Угадано видов: <b>${MQ.results.filter(r => r.km === 0).length}</b> из ${MQ.results.length}<br><small>Фото — из Википедии.</small>`;
  else if (MQ.kind === 'cloth') $('#mqSum').innerHTML = `${MQ.clothWhat === 'typ' ? '👕' : '👘'} Угадано нарядов: <b>${MQ.results.filter(r => r.km === 0).length}</b> из ${MQ.results.length}<br><small>Человечков нарисовала сама игра.</small>`;
  else if (MQ.kind === 'animal') $('#mqSum').innerHTML = `🐾 Угадано животных: <b>${MQ.results.filter(r => r.km === 0).length}</b> из ${MQ.results.length}<br><small>Фото — из Википедии.</small>`;
  else if (MQ.kind === 'car') $('#mqSum').innerHTML = `🚗 Угадано стран: <b>${MQ.results.filter(r => r.km === 0).length}</b> из ${MQ.results.length}`;
  else $('#mqSum').innerHTML = `🍍 Угадано мест: <b>${MQ.results.filter(r => r.km === 0).length}</b> · названий: <b>${names}</b> · родства: <b>${rels}</b><br>Всего найдено фруктов: <b>${LS.get('fruitSeen', []).length}</b> из ${total}`;
  $('#mqList').innerHTML = MQ.results.map(r => `<li class="${r.km === 0 ? 'ok' : 'bad'}"><span>${esc(r.name || r.item.name)} <small class="tier-${r.km == null ? 'bad' : answerTier(r.km, ZONE_STEPS).cls}">· ${r.km == null ? 'без ответа' : answerTier(r.km, ZONE_STEPS).t.replace('!', '').toLowerCase()}</small></span><b>${r.pts.toLocaleString('ru-RU')}</b></li>`).join('')
    || '<li><span>Ни одного ответа.</span></li>';
}
$('#mqGo').addEventListener('click', () => answerMQ(false));
$('#mqNext').addEventListener('click', () => nextMQ());
$('#mqQuit').addEventListener('click', () => endMQ());
$('#mqAgain').addEventListener('click', () => startMQ(MQ.kind));
$('#mqHint').addEventListener('click', useMQHint);
$('#mqInput').addEventListener('keydown', e => { if (e.key === 'Enter' && !$('#mqGo').disabled) answerMQ(false); });

/* ================== Сколько в круге? ================== */
const K = window.CIRCLES;
const CG = { list: [], idx: -1, score: 0, results: [], circles: [], sel: -1, locked: true, timer: 0, task: null, D: null };
let cmap, cLayer, cResLayer;
let circData = null;
function loadCircData() {
  if (!circData) {
    circData = Promise.all([
      fetch('data/cities.json').then(r => r.json()),
      fetch('data/world.json').then(r => r.json()),
    ]).then(([cd, w]) => K.prepare(cd, topojson.feature(w, w.objects.countries).features, cc => C.region(cc)))
      .catch(e => { circData = null; throw e; });
  }
  return circData;
}
const cLimit = () => cfg.unlimR ? Infinity : 5;
const cTime = () => cfg.unlimT ? 0 : 180;

function pickCircleTasks() {
  // Задания не повторяются, пока не пройдены все
  let seen = LS.get('circSeen', []);
  const all = K.tasks.map(t => t.id);
  let fresh = shuffle(all.filter(id => !seen.includes(id)));
  if (fresh.length < Math.min(5, all.length)) { seen = []; fresh = shuffle(all); }
  LS.set('circSeen', seen);
  return fresh;
}

function startCircles() {
  CG.list = pickCircleTasks();
  CG.idx = -1; CG.score = 0; CG.results = [];
  show('circles');
  if (!cmap) {
    cmap = makeMap('cmap', { worldCopyJump: false, zoomControl: false });
    L.control.zoom({ position: 'topright' }).addTo(cmap);
    cLayer = L.layerGroup().addTo(cmap);
    cResLayer = L.layerGroup().addTo(cmap);
    cmap.on('click', e => addCircle(e.latlng));
  }
  setTimeout(() => cmap.invalidateSize(), 50);
  loadCircData().catch(() => toast('Не удалось загрузить данные о городах. Обнови страницу.'));
  nextCircle();
}

function nextCircle() {
  clearInterval(CG.timer);
  CG.idx++;
  if (CG.idx >= cLimit()) { endCircles(); return; }
  if (CG.idx >= CG.list.length) CG.list = CG.list.concat(shuffle(K.tasks.map(t => t.id)));
  const id = CG.list[CG.idx];
  CG.task = K.tasks.find(t => t.id === id);
  LS.set('circSeen', [...new Set([...LS.get('circSeen', []), id])]);
  CG.circles = []; CG.sel = -1; CG.locked = false;
  cLayer.clearLayers(); cResLayer.clearLayers();
  cmap.setView([30, 20], 2);
  $('#cProg').textContent = `${CG.idx + 1}${cLimit() === Infinity ? '' : ' / ' + cLimit()}`;
  $('#cScore').textContent = CG.score;
  $('#cText').textContent = CG.task.text;
  $('#cMaxR').textContent = CG.task.r;
  $('#cTask').hidden = false; $('#cRes').hidden = true; $('#cEnd').hidden = true;
  renderCircles();
  const el = $('#cTimer');
  el.classList.remove('low');
  if (!cTime()) { el.textContent = '∞'; return; }
  const deadline = Date.now() + cTime() * 1000;
  const tick = () => {
    const left = Math.max(0, (deadline - Date.now()) / 1000);
    el.textContent = fmtTime(Math.ceil(left));
    el.classList.toggle('low', left <= 15);
    if (left <= 0) { clearInterval(CG.timer); checkCircles(true); }
  };
  tick();
  CG.timer = setInterval(tick, 250);
}

const centerIcon = sel => L.divIcon({ className: 'c-dot' + (sel ? ' sel' : ''), iconSize: [22, 22], iconAnchor: [11, 11] });

function addCircle(ll) {
  if (CG.locked) return;
  if (CG.circles.length >= CG.task.n) {
    toast(CG.task.n === 1 ? 'Круг уже есть — сдвинь его или удали' : `Уже ${CG.task.n} круга — сдвинь или удали лишний`);
    return;
  }
  const c = { lat: ll.lat, lng: ll.lng, r: CG.task.r };
  c.shape = L.circle(ll, { radius: c.r * 1000, color: '#1d3a00', weight: 2, fillColor: '#ffd23f', fillOpacity: .35 }).addTo(cLayer);
  c.dot = L.marker(ll, { icon: centerIcon(true), draggable: true, keyboard: false }).addTo(cLayer);
  c.shape.on('click', e => { L.DomEvent.stop(e); });
  c.dot.on('click', () => selectCircle(CG.circles.indexOf(c)));
  c.dot.on('dragstart', () => selectCircle(CG.circles.indexOf(c)));
  c.dot.on('drag', e => { const p = e.target.getLatLng(); c.lat = p.lat; c.lng = p.lng; c.shape.setLatLng(p); });
  // Круг можно тянуть и за любое место внутри
  c.shape.on('mousedown', e => {
    if (CG.locked) return;
    L.DomEvent.stop(e);
    selectCircle(CG.circles.indexOf(c));
    const start = e.latlng, from = L.latLng(c.lat, c.lng);
    cmap.dragging.disable();
    const move = ev => {
      const ll = L.latLng(from.lat + ev.latlng.lat - start.lat, from.lng + ev.latlng.lng - start.lng);
      c.lat = ll.lat; c.lng = ll.lng; c.shape.setLatLng(ll); c.dot.setLatLng(ll);
    };
    const up = () => { cmap.off('mousemove', move); document.removeEventListener('mouseup', up); cmap.dragging.enable(); };
    cmap.on('mousemove', move);
    document.addEventListener('mouseup', up);
  });
  CG.circles.push(c);
  selectCircle(CG.circles.length - 1);
  // Если круг на этом масштабе слишком мелкий — приближаем к нему
  const px = cmap.latLngToContainerPoint(ll).distanceTo(cmap.latLngToContainerPoint(c.shape.getBounds().getNorthEast()));
  if (px < 40) cmap.flyToBounds(c.shape.getBounds().pad(1.2), { ...panelPad(), duration: .6, maxZoom: 12 });
}
// Отступ под панель задания, чтобы круги не прятались за ней
function panelPad() {
  const mobile = innerWidth <= 700;
  const h = mobile ? $('.c-panel').offsetHeight : 0;
  return mobile ? { paddingTopLeft: [20, 20], paddingBottomRight: [20, h + 10] } : { paddingTopLeft: [410, 20], paddingBottomRight: [20, 20] };
}

function selectCircle(i) {
  CG.sel = i;
  CG.circles.forEach((c, k) => {
    // меняем только класс: замена иконки обрывает перетаскивание
    c.dot.getElement()?.classList.toggle('sel', k === i);
    c.shape.setStyle({ fillOpacity: k === i ? .45 : .25, weight: k === i ? 3 : 2 });
  });
  renderCircles();
}

function renderCircles() {
  const t = CG.task;
  $('#cCount').textContent = `${CG.circles.length} / ${t.n}`;
  const c = CG.circles[CG.sel];
  $('#cSel').hidden = !c || CG.locked;
  if (c) {
    const r = $('#cR');
    r.min = Math.max(1, Math.round(t.r / 50)); r.max = t.r; r.value = Math.round(c.r);
    $('#cRVal').textContent = Math.round(c.r) + ' км';
  }
  $('#cHelp').textContent = CG.circles.length < t.n
    ? (CG.circles.length ? `Нажми на карту, чтобы поставить ещё ${t.n - CG.circles.length === 1 ? 'один круг' : (t.n - CG.circles.length) + ' круга'}.` : 'Нажми на карту — там появится круг. Тяни за точку в центре, чтобы двигать его.')
    : 'Все круги на месте. Подвинь их, если нужно, и нажми «Проверить».';
  $('#cCheck').disabled = CG.locked || CG.circles.length < t.n;
}

const cFmt = (m, v) => m.startsWith('pop') && v > 0 ? (v >= 1e6 ? (v / 1e6).toLocaleString('ru-RU', { maximumFractionDigits: 1 }) + ' млн' : Math.round(v / 1000).toLocaleString('ru-RU') + ' тыс.') : String(v);
const C_LABEL = { pop: 'Жителей', c100: 'Городов от 100 тыс.', c1m: 'Миллионников', cap: 'Столиц', ctry: 'Стран' };
function goalLabel(g, f) {
  const base = g.m.replace('Each', '');
  let s = C_LABEL[base] + (g.m.endsWith('Each') ? ' в самом слабом круге' : '');
  if (f && f.region) s += ` (${f.region})`;
  if (f && f.cc) s += ` (${countryName(f.cc)})`;
  const need = g.op === '>=' ? (g.a === 0 ? '' : `нужно ${g.m.startsWith('pop') ? 'больше' : 'не меньше'} ${cFmt(g.m, g.a)}`)
    : g.op === '<=' ? (g.a === 0 ? 'нужно 0' : `нужно не больше ${cFmt(g.m, g.a)}`)
      : g.a === g.b ? `нужно ровно ${cFmt(g.m, g.a)}` : `нужно от ${cFmt(g.m, g.a)} до ${cFmt(g.m, g.b)}`;
  return { s, need };
}

async function checkCircles(timeUp) {
  if (CG.locked) return;
  CG.locked = true;
  clearInterval(CG.timer);
  $('#cCheck').disabled = true;
  let D;
  try { D = await loadCircData(); } catch (e) { CG.locked = false; renderCircles(); toast('Данные о городах не загрузились. Попробуй ещё раз.'); return; }
  const circles = CG.circles.map(c => ({ lat: c.lat, lng: K.normLng(c.lng), r: c.r }));
  const t = CG.task;
  const res = K.check(D, t, circles);
  CG.score += res.score;
  CG.results.push({ task: t, ok: res.ok, score: res.score });
  CG.circles.forEach(c => { c.dot.dragging && c.dot.dragging.disable(); });
  // Показываем, что попало в круги
  res.tot.cities.slice(0, 400).forEach(city => {
    L.circleMarker([city.lat, city.lng], { radius: city.pop >= 1e6 ? 5 : 3, color: city.cap ? '#e2483d' : '#1d3a00', weight: 1, fillColor: city.cap ? '#e2483d' : '#4c8c00', fillOpacity: .9 })
      .bindTooltip(`${esc(city.name)} — ${cFmt('pop', city.pop)}`).addTo(cResLayer);
  });
  // насколько близко к выполнению: доля выполненных условий
  // (правила — все круги, суша, без пересечений — тоже условия)
  const conds = [...res.goals, ...res.rules], okN = conds.filter(x => x.ok).length;
  const part = conds.length ? okN / conds.length : 0;
  const ct = res.ok ? answerTier(0, [0, 1, 1, 1, 1]) : answerTier(1 - part, [-1, .25, .5, .75, .99]);
  $('#cResTitle').textContent = res.ok ? 'Верно! Задание выполнено' : (timeUp ? 'Время вышло · ' : '') + ct.t + (okN ? ` — выполнено ${okN} из ${conds.length} условий` : '');
  $('#cResTitle').className = 'c-res-title ' + ct.cls;
  const rows = res.goals.map((g, i) => {
    const f = t.goals[i][4];
    const { s, need } = goalLabel(g, f);
    return `<li class="${g.ok ? 'ok' : 'bad'}"><span>${esc(s)}: <b>${esc(cFmt(g.m, g.val))}</b></span><small>${esc(need)}</small></li>`;
  });
  const RULE = { count: 'Нарисованы все круги', land: 'Все круги целиком на суше', apart: 'Круги не пересекаются' };
  res.rules.forEach(r => rows.push(`<li class="${r.ok ? 'ok' : 'bad'}"><span>${esc(RULE[r.id])}</span></li>`));
  $('#cGoals').innerHTML = rows.join('');
  const top = res.tot.cities.slice(0, 5).map(c => c.name);
  const ctry = [...res.tot.ctry].map(countryName);
  const caps = res.tot.cities.filter(c => c.cap).map(c => c.name);
  const parts = [];
  if (top.length) parts.push(`<b>Крупнейшие города:</b> ${esc(top.join(', '))}`);
  if (caps.length) parts.push(`<b>Столицы:</b> ${esc(caps.slice(0, 10).join(', '))}${caps.length > 10 ? ' и др.' : ''}`);
  if (ctry.length) parts.push(`<b>Страны:</b> ${esc(ctry.slice(0, 12).join(', '))}${ctry.length > 12 ? ' и др.' : ''}`);
  if (!parts.length) parts.push('В кругах нет ни городов от 50 тыс. жителей, ни стран.');
  $('#cWhat').innerHTML = parts.join('<br>');
  $('#cPts').textContent = res.score.toLocaleString('ru-RU');
  $('#cScore').textContent = CG.score;
  $('#cNext').textContent = CG.idx + 1 >= cLimit() ? 'Итоги' : 'Следующее задание';
  $('#cTask').hidden = true; $('#cRes').hidden = false;
  $('#cNext').focus({ preventScroll: true });
  if (CG.circles.length) {
    const bb = L.latLngBounds([]);
    CG.circles.forEach(c => bb.extend(c.shape.getBounds()));
    cmap.flyToBounds(bb.pad(.15), { ...panelPad(), duration: .6, maxZoom: 11 });
  }
}

function endCircles() {
  clearInterval(CG.timer);
  CG.locked = true;
  $('#cTask').hidden = true; $('#cRes').hidden = true; $('#cEnd').hidden = false;
  $('#cEndScore').textContent = CG.score.toLocaleString('ru-RU');
  $('#cList').innerHTML = CG.results.map(r => `<li class="${r.ok ? 'ok' : 'bad'}"><span>${esc(r.task.text)}</span><b>${r.score.toLocaleString('ru-RU')}</b></li>`).join('')
    || '<li><span>Ни одного задания не пройдено.</span></li>';
}

/* ================== Загадать другу ================== */
let bmap, bLayer, candMarker, cand = null, places = [], checkSeq = 0;
let area = 'world', bCity = null, bCityLayer;

function openBuilder() {
  show('builder');
  if (!bmap) {
    bmap = makeMap('bmap');
    bLayer = L.layerGroup().addTo(bmap);
    bCityLayer = L.layerGroup().addTo(bmap);
    bmap.on('click', e => onBuilderClick(e.latlng.wrap()));
  }
  renderArea();
  $('#creatorName').value = LS.get('name', '');
  renderPlaces();
  setTimeout(() => bmap.invalidateSize(), 60);
}
const curDiffBuilder = () => cfg.diff;

function renderArea() {
  const city = area === 'city';
  $('#cityBox').hidden = !city;
  $('#cityControls').hidden = !bCity;
  $('#cityInfo').innerHTML = bCity
    ? `Город: <b>${esc(bCity.name || 'выбран')}</b>. Загадывай места внутри пунктирного круга — друг будет угадывать на карте этого города.`
    : 'Найди город через поиск над картой или просто кликни по нему.';
  $('#searchInput').placeholder = city && !bCity ? 'Найди город, например «Казань»' : 'Найти: город, улица, достопримечательность';
  const d = curDiffBuilder();
  $('#tipTitle').textContent = city ? 'Что загадывать в городе' : `${diffName(d)}: что загадывать`;
  $('#tipList').innerHTML = (city ? TIPS_CITY : TIPS[d]).map(t => `<li>${esc(t)}</li>`).join('');
  $('#bHint').textContent = city && !bCity ? 'Сначала выбери город: поиск или клик по карте' : 'Кликни по карте, чтобы выбрать место';
  bCityLayer.clearLayers();
  if (city && bCity) {
    $('#cityRadius').value = bCity.r;
    $('#cityRadiusVal').textContent = `${bCity.r} км`;
    L.circle([bCity.lat, bCity.lng], { radius: bCity.r * 1000, color: '#1d3a00', weight: 2, dashArray: '6 8', fillColor: '#8cd317', fillOpacity: .08, interactive: false }).addTo(bCityLayer);
  }
}

function setCity(r) {
  const bb = (r.boundingbox || []).map(Number);
  let rad = 10;
  if (bb.length === 4) rad = haversine({ lat: bb[0], lng: bb[2] }, { lat: bb[1], lng: bb[3] }) / 2;
  rad = Math.min(40, Math.max(2, Math.round(rad)));
  const a = r.address || {};
  bCity = { lat: +r.lat, lng: +r.lon, r: rad, name: a.city || a.town || a.village || r.name || '' };
  renderArea();
  bmap.fitBounds(cityBounds(bCity));
}

function dropCandidate() {
  if (candMarker) { bmap.removeLayer(candMarker); candMarker = null; }
  cand = null;
  $('#addPlace').disabled = true;
  $('#checks').innerHTML = '';
}

function clearPlaces(msg) {
  if (!places.length) return;
  places = [];
  renderPlaces();
  if (msg) toast(msg);
}

async function onBuilderClick(ll) {
  if (area === 'city' && !bCity) {
    $('#bHint').textContent = 'Определяем город…';
    try {
      const r = await reverse(ll.lat, ll.lng, 10);
      if (!r || r.error) throw new Error('no city');
      setCity(r);
    } catch { toast('Не удалось определить город — попробуй поиск'); renderArea(); }
    return;
  }
  if (area === 'city' && haversine(bCity, ll) > bCity.r) { toast('Это за пределами выбранного города'); return; }
  pickCandidate(ll);
}
const placeLimit = () => cfg.unlimR ? Infinity : 5;

function setCheck(list) {
  $('#checks').innerHTML = list.map(c => `<div class="check ${c[0]}">${esc(c[1])}</div>`).join('');
}

async function pickCandidate(ll) {
  if (places.length >= placeLimit()) { toast(`Все ${placeLimit()} мест уже выбраны. Удали одно или включи безлимит.`); return; }
  const seq = ++checkSeq;
  const d = curDiffBuilder();
  cand = { lat: ll.lat, lng: ll.lng, heading: 0, cc: null, label: '' };
  if (!candMarker) candMarker = L.marker(ll, { icon: pinIcon('cand') }).addTo(bmap);
  else candMarker.setLatLng(ll);
  $('#bHint').textContent = 'Проверяем место…';
  $('#addPlace').disabled = true;
  setCheck([['', 'Проверяем панорамы и окрестности…']]);
  const checks = [];

  // 1. Панорама
  await googleReady;
  let hasPano = true;
  if (useKey()) {
    try {
      const data = await findOfficialPano(ll, area === 'city' ? 150 : d === 'landmarks' ? 200 : 1000);
      if (seq !== checkSeq) return;
      const p = data.location.latLng;
      cand.lat = p.lat(); cand.lng = p.lng();
      cand.heading = d === 'landmarks' ? gm.geometry.spherical.computeHeading(p, new gm.LatLng(ll.lat, ll.lng)) : 0;
      candMarker.setLatLng([cand.lat, cand.lng]);
      showPreview(cand, data.location.pano);
      checks.push(['ok', 'Панорама Google найдена, по ней можно ходить. Точку передвинули на дорогу.']);
    } catch {
      if (seq !== checkSeq) return;
      hasPano = false;
      $('#bprev').innerHTML = '<p>Здесь нет панорам Google</p>';
      checks.push(['bad', 'Рядом нет панорам Google Street View, по которым можно ходить (пользовательские фото-сферы не подходят). Кликни ближе к дороге — на карте это обычно населённые пункты и трассы.']);
    }
  } else {
    let f, broken = false;
    try { f = await freePanoNear(ll.lat, ll.lng, area === 'city' ? [80, 150] : d === 'landmarks' ? [100, 200] : [300, 1000]); } catch { broken = true; }
    if (seq !== checkSeq) return;
    if (f) {
      cand.lat = f.lat; cand.lng = f.lng; cand.pano = f.pano;
      cand.heading = d === 'landmarks' ? bearing(f, ll) : 0;
      candMarker.setLatLng([cand.lat, cand.lng]);
      showPreview(cand);
      checks.push(['ok', 'Панорама Google найдена, по ней можно ходить. Точку передвинули на дорогу.']);
    } else if (broken) {
      showPreview(cand);
      checks.push(['warn', 'Не получилось проверить панораму. Посмотри превью: если оно пустое или это фото из помещения — выбери точку на дороге.']);
    } else {
      hasPano = false;
      $('#bprev').innerHTML = '<p>Здесь нет панорам Google</p>';
      checks.push(['bad', 'Рядом нет панорам Google Street View, по которым можно ходить (фото из кабинетов и пользовательские фото-сферы не подходят). Кликни ближе к дороге.']);
    }
  }

  // 2. Что вокруг — по данным OpenStreetMap
  if (area === 'city') {
    try {
      const r = await reverse(cand.lat, cand.lng, 16);
      if (seq !== checkSeq) return;
      const a = r?.address || {};
      cand.cc = a.country_code || null;
      cand.district = a.suburb || a.city_district || a.neighbourhood || a.quarter || a.residential || '';
      cand.label = [a.road, cand.district].filter(Boolean).join(', ') || `${cand.lat.toFixed(4)}, ${cand.lng.toFixed(4)}`;
      checks.push(['ok', cand.district ? `Район: ${cand.district}` : 'Место внутри города']);
    } catch {
      if (seq !== checkSeq) return;
      cand.label = `${cand.lat.toFixed(4)}, ${cand.lng.toFixed(4)}`;
    }
    setCheck(checks);
    $('#bHint').textContent = hasPano ? 'Нравится? Нажми «Добавить место»' : 'Кликни ближе к дороге';
    $('#addPlace').disabled = !hasPano;
    return;
  }
  try {
    const r = await reverse(cand.lat, cand.lng, d === 'landmarks' ? 18 : 14);
    if (seq !== checkSeq) return;
    const a = r?.address || {};
    cand.cc = a.country_code || null;
    const big = !!a.city;
    const small = !!(a.town || a.village || a.hamlet || a.suburb || a.neighbourhood || a.quarter || a.city_district);
    const none = !big && !small;
    const settlement = a.city || a.town || a.village || a.hamlet || '';
    cand.label = [settlement || a.county || a.state, a.country].filter(Boolean).join(', ') || `${cand.lat.toFixed(3)}, ${cand.lng.toFixed(3)}`;
    if (d === 'landmarks') {
      const cls = r?.category || r?.class || '';
      const good = ['tourism', 'historic', 'leisure', 'man_made'].includes(cls) || /place_of_worship|monument|attraction|museum|castle|cathedral|church|bridge|tower|palace/.test(r?.type || '');
      checks.push(good
        ? ['ok', `Рядом достопримечательность: ${r.name || r.display_name?.split(',')[0] || 'есть'}`]
        : ['warn', 'Поблизости не нашлось известной достопримечательности. Для этого уровня лучше выбрать что-то знаменитое — воспользуйся поиском.']);
    } else if (d === 'easy') {
      if (none) checks.push(['bad', 'Вокруг нет населённых пунктов — похоже на пустыню, лес или поля. Для уровня «Легко» так лучше не загадывать.']);
      else if (!big) checks.push(['warn', `Это небольшой населённый пункт (${settlement || 'деревня'}). Для «Легко» лучше центр крупного города.`]);
      else checks.push(['ok', `Крупный город: ${a.city}. Отлично подходит для «Легко».`]);
    } else if (d === 'standard') {
      if (none) checks.push(['bad', 'Вокруг глушь — лес, пустыня или поля. Для «Стандарта» лучше город или пригород.']);
      else checks.push(['ok', `Населённый пункт: ${settlement || 'есть'}. Подходит для «Стандарта».`]);
    } else if (d === 'medium') {
      if (big && (a.city_district || a.suburb) && !a.town) checks.push(['ok', `Город ${a.city} — подойдёт, если это не самый туристический центр.`]);
      else if (none) checks.push(['warn', 'Совсем пустое место — для «Средне» может оказаться слишком сложно. Хорошо, если видны знаки или столбы.']);
      else checks.push(['ok', `${settlement || 'Населённый пункт'} — хороший вариант для «Средне».`]);
    } else if (d === 'geographer') {
      if (big) checks.push(['warn', `Крупный город (${a.city}) — для «Географа» слишком легко. Попробуй глушь подальше.`]);
      else checks.push(['ok', none ? 'Настоящая глушь — то, что нужно Географу.' : `${settlement || 'Глубинка'} — отлично для «Географа».`]);
    }
  } catch {
    if (seq !== checkSeq) return;
    cand.label = `${cand.lat.toFixed(3)}, ${cand.lng.toFixed(3)}`;
    checks.push(['warn', 'Не удалось проверить окрестности (нет связи с OpenStreetMap).']);
  }

  setCheck(checks);
  $('#bHint').textContent = hasPano ? 'Нравится? Нажми «Добавить место»' : 'Кликни ближе к дороге';
  $('#addPlace').disabled = !hasPano;
}

function showPreview(c, panoId) {
  const box = $('#bprev');
  if (useKey()) {
    box.innerHTML = '';
    prevPano = new gm.StreetViewPanorama(box, { ...PANO_OPTS(), zoomControl: false, panControl: false });
    if (panoId) prevPano.setPano(panoId); else prevPano.setPosition(c);
    prevPano.setPov({ heading: c.heading || 0, pitch: 0 });
  } else if (panoBlocked) {
    prevPano = null;
    box.innerHTML = BLOCK_MSG;
  } else {
    prevPano = null;
    box.innerHTML = `<iframe title="Превью панорамы" src="${esc(embedUrl(c.lat, c.lng, c.heading || 0, c.pano))}" referrerpolicy="no-referrer-when-downgrade"></iframe>`;
  }
}

function renderPlaces() {
  const lim = placeLimit();
  $('#placeCount').textContent = lim === Infinity ? `${places.length}` : `${places.length} / ${lim}`;
  let html = places.map((p, i) => `<li><span>${esc(p.label)}</span><button type="button" data-del="${i}" aria-label="Удалить место ${i + 1}">✕</button></li>`).join('');
  if (lim !== Infinity) for (let i = places.length; i < lim; i++) html += '<li class="empty"><span>— пусто —</span></li>';
  $('#places').innerHTML = html;
  bLayer.clearLayers();
  places.forEach((p, i) => L.marker([p.lat, p.lng], { icon: pinIcon('pin-num', String(i + 1)) }).addTo(bLayer));
  const ready = lim === Infinity ? places.length >= 1 : places.length === lim;
  $('#makeLink').disabled = !ready;
  $('#handOff').disabled = !ready;
}

function addCandidate() {
  if (!cand) return;
  if (places.length >= placeLimit()) return;
  if (prevPano) { try { cand.heading = prevPano.getPov().heading; } catch { /* ignore */ } }
  places.push({ ...cand });
  cand = null;
  if (candMarker) { candMarker.remove(); candMarker = null; }
  $('#addPlace').disabled = true;
  $('#checks').innerHTML = '';
  $('#bprev').innerHTML = '<p>Место добавлено! Выбери следующее.</p>';
  prevPano = null;
  $('#bHint').textContent = places.length >= placeLimit() ? 'Все места выбраны — передай устройство другу' : 'Кликни по карте, чтобы выбрать ещё место';
  renderPlaces();
}

/* ---------- Кодирование задания ---------- */
const XK = 'geogadai-zelen-zholt';
// Адрес сайта для ссылок-заданий. Внутри артефакта Claude — его ссылка на claude.ai.
const ARTIFACT_URL = 'https://claude.ai/artifact/7nn57WYWjsZ4uF9xnF2KAR';
function encode(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let s = '';
  bytes.forEach((v, i) => { s += String.fromCharCode(v ^ XK.charCodeAt(i % XK.length)); });
  return [...s].map(c => c.charCodeAt(0).toString(16).padStart(2, '0')).join('');
}
function decode(str) {
  const bin = /^[0-9a-f]+$/.test(str) && str.length % 2 === 0
    ? str.match(/../g).map(h => String.fromCharCode(parseInt(h, 16))).join('')
    : atob(str.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = Uint8Array.from(bin, (c, i) => c.charCodeAt(0) ^ XK.charCodeAt(i % XK.length));
  return JSON.parse(new TextDecoder().decode(bytes));
}

let lastChallenge = null;
function buildChallenge() {
  const name = $('#creatorName').value.trim().slice(0, 30);
  LS.set('name', name);
  const ch = {
    v: 1, d: cfg.diff, t: cfg.unlimT ? 0 : 150, n: name, m: cfg.move,
    l: places.map(p => [+p.lat.toFixed(5), +p.lng.toFixed(5), Math.round(p.heading || 0), p.cc || '', p.district || '']),
  };
  if (area === 'city' && bCity) ch.z = [+bCity.lat.toFixed(5), +bCity.lng.toFixed(5), bCity.r, bCity.name];
  lastChallenge = ch;
  return ch;
}
function makeLink() {
  const ch = buildChallenge();
  const url = (panoBlocked ? ARTIFACT_URL : location.href.split('#')[0]) + '#c-' + encode(ch);
  $('#shareLink').value = url;
  show('share');
}

function loadChallenge(ch) {
  S.mode = 'friend';
  S.preset = ch.l;
  S.creator = ch.n || '';
  S.challengeDiff = DIFFS.some(d => d.id === ch.d) ? ch.d : 'standard';
  S.challengeTime = +ch.t || 0;
  S.challengeMove = MOVES[ch.m] ? ch.m : 'move';
  S.city = Array.isArray(ch.z) ? { lat: +ch.z[0], lng: +ch.z[1], r: +ch.z[2] || 10, name: ch.z[3] || '' } : null;
}

function openInvite(ch, handoff = false) {
  loadChallenge(ch);
  const n = ch.l.length;
  $('#inviteTitle').textContent = ch.n ? `${ch.n} загадывает тебе места!` : 'Тебе загадали места!';
  const where = S.city ? `в городе ${S.city.name || ''}`.trim() : `уровень «${diffName(S.challengeDiff)}»`;
  const goal = S.city ? 'Найди их на карте города!' : 'Найди их на карте мира!';
  const moveTxt = S.challengeMove === 'move' ? '' : ` · ${MOVES[S.challengeMove].name.toLowerCase()}`;
  $('#inviteSub').textContent = `${handoff ? 'Когда друг возьмёт устройство, пусть нажмёт «Начать». ' : ''}${n} ${plural(n, 'место', 'места', 'мест')} · ${where} · ${S.challengeTime ? fmtTime(S.challengeTime) + ' на раунд' : 'без лимита времени'}${moveTxt}. ${goal}`;
  if (handoff) $('#inviteTitle').textContent = 'Передай устройство другу';
  show('invite');
}

async function copyText(text, okMsg) {
  try { await navigator.clipboard.writeText(text); toast(okMsg); }
  catch {
    const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast(okMsg); } catch { toast('Не удалось скопировать — выдели текст вручную'); }
    ta.remove();
  }
}

/* ================== События ================== */
renderLevels();
updateBadge();
googleReady.then(updateBadge);

$$('[data-mode]').forEach(b => b.addEventListener('click', () => openSetup(b.dataset.mode, b.dataset.mode === 'standard' ? (b.dataset.kind || 'pano') : null)));
$$('input[name=artWhat]').forEach(x => x.addEventListener('change', () => { cfg.artWhat = x.value; LS.set('artWhat', cfg.artWhat); refreshSetup(); }));
$$('input[name=clothWhat]').forEach(x => x.addEventListener('change', () => { cfg.clothWhat = x.value; LS.set('clothWhat', cfg.clothWhat); refreshSetup(); }));
$$('input[name=shapeAns]').forEach(r => r.addEventListener('change', () => { cfg.shapeAns = r.value; LS.set('shapeAns', cfg.shapeAns); }));
$$('input[name=kind]').forEach(r => r.addEventListener('change', () => { cfg.kind = r.value; LS.set('kind', cfg.kind); refreshSetup(); }));
$$('input[name=move]').forEach(r => r.addEventListener('change', () => { cfg.move = r.value; LS.set('move', cfg.move); refreshSetup(); }));
$('#regionPills').addEventListener('change', e => { if (e.target.name === 'region') { cfg.region = e.target.value; LS.set('region', cfg.region); } });
document.addEventListener('click', e => {
  const go = e.target.closest('[data-go]');
  if (!go) return;
  const id = go.dataset.go;
  if (id === 'home') { S.preset = null; S.city = null; history.replaceState(null, '', location.pathname + location.search); }
  show(id);
});
$('#logoLink').addEventListener('click', e => { e.preventDefault(); S.preset = null; S.city = null; show('home'); });

$('#diffGrid').addEventListener('change', e => { if (e.target.name === 'diff') { cfg.diff = e.target.value; LS.set('diff', cfg.diff); } });
$('#unlimR').addEventListener('change', e => { cfg.unlimR = e.target.checked; LS.set('unlimR', cfg.unlimR); });
$('#unlimT').addEventListener('change', e => { cfg.unlimT = e.target.checked; LS.set('unlimT', cfg.unlimT); refreshSetup(); });
$('#topBlock').addEventListener('change', e => { if (e.target.name === 'topMode') { cfg.topMode = e.target.value; LS.set('topMode', cfg.topMode); } });
$('#factBlock').addEventListener('change', e => { if (['factSet', 'factPick', 'factTopic'].includes(e.target.name)) { cfg[e.target.name] = e.target.value; LS.set(e.target.name, e.target.value); refreshSetup(); } });
$('#drawWhatBlock').addEventListener('change', e => {
  if (e.target.name === 'drawRel') { cfg.drawRel = e.target.value; LS.set('drawRel', cfg.drawRel); }
  if (e.target.name === 'drawMode') { cfg.drawMode = e.target.value; LS.set('drawMode', cfg.drawMode); refreshSetup(); }
  if (e.target.id === 'peekSec') { cfg.peekSec = Math.min(1.6, Math.max(.5, Math.round((+String(e.target.value).replace(',', '.')) * 10) / 10 || 1)); e.target.value = cfg.peekSec; LS.set('peekSec', cfg.peekSec); }
});
$('#qDiffGrid').addEventListener('change', e => { if (e.target.name === 'qdiff') { cfg.qDiff = e.target.value; LS.set('qDiff', cfg.qDiff); } });
$('#qTime').addEventListener('input', e => { const v = Math.round(+e.target.value); if (v >= 5 && v <= 600) { cfg[timeKey()] = v; LS.set(timeKey(), v); } });
$('#qTime').addEventListener('change', e => { const k = timeKey(); cfg[k] = e.target.value; cfg[k] = qSeconds(); e.target.value = cfg[k]; LS.set(k, cfg[k]); });

$('#startBtn').addEventListener('click', () => {
  if (S.mode === 'friend') {
    if (places.length > placeLimit()) places = places.slice(0, placeLimit());
    openBuilder();
  } else if (S.mode === 'circles') { startCircles(); }
  else if (S.mode === 'draw' || S.mode === 'flagdraw') { startDraw(); }
  else if (S.mode === 'size') { startSize(); }
  else if (S.mode === 'facts') { startFacts(); }
  else if (S.mode === 'top') { startTop(); }
  else if (S.mode === 'flagall' || S.mode === 'capall') { startFA(); }
  else if (cfg.kind === 'lang') { startLang(); }
  else if (MQ_KINDS[cfg.kind]) { startMQ(cfg.kind); }
  else if (cfg.kind !== 'pano') { startQuiz(); }
  else { S.preset = null; startGame(); }
});
$('#qOpts').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) answerQ(+b.dataset.i); });
$('#qNext').addEventListener('click', () => nextQ());
$('#cCheck').addEventListener('click', () => checkCircles(false));
$('#mqOpts').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (!b || !MQ.cur) return; const d = (window.DOGS || []).find(x => x.id === b.dataset.id); dogStage1(d === MQ.cur, d); });
$('#mqTypeForm').addEventListener('submit', e => { e.preventDefault(); const v = $('#mqTypeIn').value; if (!v.trim()) return; dogStage1(dogTyped(MQ.cur, v), dogTyped(MQ.cur, v) ? MQ.cur : { name: '«' + v.trim() + '»' }); });
$('#mqTypeSkip').addEventListener('click', () => dogStage1(false, undefined));
$('#cNext').addEventListener('click', () => nextCircle());
$('#cQuit').addEventListener('click', () => { if (!CG.locked && CG.circles.length && !confirm('Закончить игру?')) return; endCircles(); });
$('#cAgain').addEventListener('click', () => startCircles());
$('#lGo').addEventListener('click', () => answerLang(false));
$('#lNext').addEventListener('click', () => nextLang());
$('#lQuit').addEventListener('click', () => endLang());
$('#lAgain').addEventListener('click', () => startLang());
$('#lHintFam').addEventListener('click', () => useLangHint('fam'));
$('#lHintCont').addEventListener('click', () => useLangHint('cont'));
$('#lSay').addEventListener('click', () => LG.cur && sayWord(LG.cur.word[0], LG.cur.lang.id));
$('#lWords').addEventListener('click', e => {
  const b = e.target.closest('.l-wchip');
  if (b && LG.cur) sayWord(LG.cur.lang.words[+b.dataset.i][0], LG.cur.lang.id);
});
$('#cDel').addEventListener('click', () => {
  const c = CG.circles[CG.sel];
  if (!c || CG.locked) return;
  cLayer.removeLayer(c.shape); cLayer.removeLayer(c.dot);
  CG.circles.splice(CG.sel, 1);
  selectCircle(CG.circles.length - 1);
});
$('#cR').addEventListener('input', e => {
  const c = CG.circles[CG.sel];
  if (!c || CG.locked) return;
  c.r = +e.target.value;
  c.shape.setRadius(c.r * 1000);
  $('#cRVal').textContent = c.r + ' км';
});
$('#qForm').addEventListener('submit', e => { e.preventDefault(); answerTyped($('#qInput').value, false); });
$('#qSkip').addEventListener('click', () => answerTyped('', false));
$('#qReveal').addEventListener('click', revealCountry);
$('#qQuit').addEventListener('click', () => endQuiz());
$('#qAgain').addEventListener('click', () => startQuiz());
$('#handOff').addEventListener('click', () => openInvite(buildChallenge(), true));

// Игра
$('#guessBtn').addEventListener('click', () => submitGuess(false));
$('#toStart').addEventListener('click', () => { if (S.loc) showPano(S.loc); });
$('#quitBtn').addEventListener('click', () => {
  clearInterval(S.timer);
  S.loc = null;
  if (pano) pano.setVisible(false);
  $('#panoFrame').src = 'about:blank';
  if (S.rounds.length) showFinal(); else { S.preset = null; S.city = null; show('home'); }
});
$('#hintsToggle').addEventListener('click', () => {
  const m = $('#hintMenu');
  if (S.hintsSpent.length >= hintList().length) { toast('Все подсказки в этой игре уже потрачены'); return; }
  m.hidden = !m.hidden;
  $('#hintsToggle').setAttribute('aria-expanded', String(!m.hidden));
});
$('#hintMenu').addEventListener('click', e => {
  const b = e.target.closest('[data-hint]');
  if (b && !b.disabled) useHint(b.dataset.hint);
});
$('#mapGrow').addEventListener('click', e => {
  const on = $('#guessBox').classList.toggle('big');
  e.currentTarget.setAttribute('aria-pressed', String(on));
  e.currentTarget.setAttribute('aria-label', on ? 'Уменьшить карту' : 'Увеличить карту');
  const c = gmap.getCenter();
  requestAnimationFrame(() => { gmap.invalidateSize(); gmap.panTo(c, { animate: false }); });
});
$('#mapFab').addEventListener('click', () => openMobileMap(true));
$('#mapClose').addEventListener('click', () => openMobileMap(false));
document.addEventListener('keydown', e => {
  if ($('#game').hidden) return;
  if ((e.key === ' ' || e.key === 'Enter') && S.guess && !['INPUT', 'TEXTAREA', 'BUTTON'].includes(document.activeElement?.tagName)) {
    e.preventDefault(); submitGuess(false);
  }
});

// Результат
$('#nextBtn').addEventListener('click', () => nextRound());
$('#endBtn').addEventListener('click', () => showFinal());
$('#againBtn').addEventListener('click', () => startGame());
$('#copyResult').addEventListener('click', () => {
  const n = S.rounds.length;
  const head = S.preset ? `ГеоГадай: задание${S.creator ? ' от ' + S.creator : ''}` : `ГеоГадай · ${diffName(curDiff())}`;
  const lines = S.rounds.map((r, i) => `${i + 1}) ${fmtInt(r.score)} — ${r.guess ? fmtDist(r.dist) : 'без ответа'}`);
  copyText(`${head}\nМой результат: ${fmtInt(S.total)} из ${fmtInt(n * 5000)}\n${lines.join('\n')}`, 'Результат скопирован');
});

// Конструктор
$('#addPlace').addEventListener('click', addCandidate);
$('#places').addEventListener('click', e => {
  const b = e.target.closest('[data-del]');
  if (!b) return;
  places.splice(+b.dataset.del, 1);
  renderPlaces();
});
$('#makeLink').addEventListener('click', makeLink);
$$('input[name=area]').forEach(r => r.addEventListener('change', () => {
  area = r.value;
  clearPlaces('Список мест очищен — режим поменялся');
  dropCandidate();
  renderArea();
  if (area === 'city' && bCity) bmap.fitBounds(cityBounds(bCity));
  if (area === 'world') bmap.setView([25, 10], 1);
}));
$('#cityRadius').addEventListener('input', e => {
  if (!bCity) return;
  bCity.r = +e.target.value;
  renderArea();
});
$('#cityReset').addEventListener('click', () => {
  bCity = null;
  clearPlaces('Список мест очищен — выбери новый город');
  dropCandidate();
  renderArea();
});
$('#copyLink').addEventListener('click', () => copyText($('#shareLink').value, 'Ссылка скопирована — отправь её другу'));
$('#playHere').addEventListener('click', () => { if (lastChallenge) { loadChallenge(lastChallenge); startGame(); } });
$('#searchForm').addEventListener('submit', async e => {
  e.preventDefault();
  const q = $('#searchInput').value.trim();
  if (!q) return;
  try {
    if (area === 'city' && !bCity) {
      const found = await nominatim(`search?format=jsonv2&limit=1&addressdetails=1&q=${encodeURIComponent(q)}`);
      if (!found.length) { toast('Город не найден'); return; }
      setCity(found[0]);
      return;
    }
    let extra = '';
    if (area === 'city') {
      const b = cityBounds(bCity);
      extra = `&viewbox=${b.getWest()},${b.getNorth()},${b.getEast()},${b.getSouth()}&bounded=1`;
    }
    const res = await nominatim(`search?format=jsonv2&limit=1${extra}&q=${encodeURIComponent(q)}`);
    if (!res.length) { toast(area === 'city' ? 'В этом городе такого не нашлось' : 'Ничего не нашлось'); return; }
    const r = res[0];
    const ll = L.latLng(+r.lat, +r.lon);
    bmap.setView(ll, area === 'city' || cfg.diff === 'landmarks' ? 17 : 13);
    onBuilderClick(ll);
  } catch { toast('Поиск недоступен — проверь интернет'); }
});

// Приглашение
$('#inviteStart').addEventListener('click', () => startGame());

// Настройки
$('#openSettings').addEventListener('click', () => {
  $('#apiKey').value = cfg.key;
  $('#keyStatus').textContent = cfg.key
    ? (useKey() ? 'Ключ работает: места берутся со всего мира.' : googleBroken ? 'Ключ не принят Google. Проверь его и ограничения по доменам.' : 'Ключ сохранён, подключаемся…')
    : 'Ключ не задан.';
  $('#settings').showModal();
});
$('#settings').addEventListener('close', () => {
  if ($('#settings').returnValue !== 'save') return;
  const k = $('#apiKey').value.trim();
  if (k === cfg.key) return;
  LS.set('key', k);
  toast('Сохранено — перезагружаем…');
  setTimeout(() => location.reload(), 600);
});

// Ссылка-задание в адресе
function routeHash() {
  const m = location.hash.match(/^#c[=-]([\w-]+)$/);
  if (!m) return false;
  try { const ch = decode(m[1]); if (!Array.isArray(ch.l) || !ch.l.length) throw 0; openInvite(ch); return true; }
  catch { toast('Ссылка-задание повреждена'); return false; }
}
if (!routeHash()) show('home');
window.addEventListener('hashchange', routeHash);

/* ================== Увеличение фото ================== */
// Нажми на любое фото (народ, еда, фрукт, машина, дом, столица) — откроется на весь экран.
// Два пальца / колёсико / кнопки + и − — увеличить, тянуть — двигать, двойное нажатие — приблизить,
// ✕, Esc, нажатие мимо фото или смахивание вниз — закрыть.
(() => {
  const box = $('#zoom'), img = $('#zoomImg'), lvl = $('#zoomLvl');
  let sc = 1, tx = 0, ty = 0, moved = false, start = null, lastTap = 0, anim = false;
  const pts = new Map();
  const apply = () => {
    img.style.transition = anim ? 'transform .18s ease-out' : 'none';
    img.style.transform = `translate(${tx}px, ${ty}px) scale(${sc})`;
    lvl.textContent = Math.round(sc * 100) + '%';
    box.classList.toggle('zoomed', sc > 1.01);
    $('#zoomOut').disabled = sc <= 1.01; $('#zoomIn').disabled = sc >= 5.99;
  };
  // не даём утащить фото за край экрана
  const limit = () => {
    const w = img.offsetWidth * sc, h = img.offsetHeight * sc, mx = Math.max(0, (w - innerWidth) / 2 + 40), my = Math.max(0, (h - innerHeight) / 2 + 40);
    tx = Math.max(-mx, Math.min(mx, tx)); ty = Math.max(-my, Math.min(my, ty));
  };
  const zoomAt = (f, cx = innerWidth / 2, cy = innerHeight / 2) => {
    const ns = Math.min(6, Math.max(1, sc * f)), k = ns / sc, ox = cx - innerWidth / 2, oy = cy - innerHeight / 2;
    tx = ox - (ox - tx) * k; ty = oy - (oy - ty) * k; sc = ns;
    if (sc === 1) { tx = 0; ty = 0; }
    limit(); apply();
  };
  const smooth = fn => { anim = true; fn(); setTimeout(() => { anim = false; }, 200); };
  const open = src => { img.src = src; sc = 1; tx = 0; ty = 0; box.style.opacity = ''; apply(); box.hidden = false; document.body.classList.add('zooming'); $('#zoomClose').focus({ preventScroll: true }); };
  const close = () => { box.hidden = true; img.removeAttribute('src'); document.body.classList.remove('zooming'); pts.clear(); };
  document.addEventListener('click', e => {
    const t = e.target.closest('.mq-photo img, .q-photo img, img.zoomable');
    if (t && t.src && !t.hidden) { e.preventDefault(); open(t.currentSrc || t.src); }
  });
  // кнопки работают сами по себе — жесты их не перехватывают
  $('#zoomX').addEventListener('click', close);
  $('#zoomClose').addEventListener('click', close);
  $('#zoomIn').addEventListener('click', () => smooth(() => zoomAt(1.6)));
  $('#zoomOut').addEventListener('click', () => smooth(() => zoomAt(1 / 1.6)));
  $('#zoomReset').addEventListener('click', () => smooth(() => { sc = 1; tx = 0; ty = 0; apply(); }));
  document.addEventListener('keydown', e => {
    if (box.hidden) return;
    if (e.key === 'Escape') close();
    else if (e.key === '+' || e.key === '=') smooth(() => zoomAt(1.6));
    else if (e.key === '-') smooth(() => zoomAt(1 / 1.6));
  });
  box.addEventListener('wheel', e => { e.preventDefault(); zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0025)), e.clientX, e.clientY); }, { passive: false });
  const onUi = e => e.target.closest('button, .zoom-bar');
  box.addEventListener('pointerdown', e => {
    if (onUi(e)) return;
    box.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); moved = false;
    start = { sc, tx, ty, pts: new Map(pts) };
  });
  box.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    const a = [...pts.values()], b = [...start.pts.values()];
    if (a.length >= 2 && b.length >= 2) {
      const d0 = Math.hypot(b[0][0] - b[1][0], b[0][1] - b[1][1]) || 1, d1 = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]);
      sc = start.sc; tx = start.tx; ty = start.ty; zoomAt(d1 / d0, (a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2); moved = true;
    } else if (a.length === 1 && b.length === 1) {
      const dx = a[0][0] - b[0][0], dy = a[0][1] - b[0][1];
      if (Math.abs(dx) + Math.abs(dy) > 6) moved = true;
      if (sc > 1) { tx = start.tx + dx; ty = start.ty + dy; limit(); apply(); }
      else if (dy > 0) { ty = dy; img.style.transition = 'none'; img.style.transform = `translate(0, ${dy}px)`; box.style.opacity = String(Math.max(.4, 1 - dy / 500)); }
    }
  });
  const up = e => {
    if (!pts.has(e.pointerId)) return;
    const p0 = start?.pts.get(e.pointerId), last = pts.get(e.pointerId);
    pts.delete(e.pointerId);
    start = { sc, tx, ty, pts: new Map(pts) };
    if (pts.size) return;
    // смахнули вниз без увеличения — закрыть
    if (sc === 1 && p0 && last && last[1] - p0[1] > 110) { close(); return; }
    if (sc === 1) smooth(() => { tx = 0; ty = 0; box.style.opacity = ''; apply(); });
    if (moved) return;
    // двойное нажатие — приблизить / вернуть
    const now = Date.now();
    if (now - lastTap < 320) { lastTap = 0; smooth(() => (sc > 1.01 ? (sc = 1, tx = 0, ty = 0, apply()) : zoomAt(2.5, e.clientX, e.clientY))); return; }
    lastTap = now;
    // одно нажатие мимо фото — закрыть
    const r = img.getBoundingClientRect();
    if (sc <= 1.01 && !(e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom)) setTimeout(() => { if (lastTap === now) close(); }, 330);
  };
  box.addEventListener('pointerup', up);
  box.addEventListener('pointercancel', up);
})();

/* ================== Общее для «Нарисуй страну» и «Размер страны» ================== */
const fameOf = cc => { const t = (T.tiers?.flag || []).findIndex(l => l.split(' ').includes(cc)); return t < 0 ? 3 : t; };
const DZ_LEVELS = { kids: [0], easy: [0, 1], normal: [1, 2], hard: [2, 3], extreme: [3] };
const dzCountries = () => Object.keys(C.capitals).concat(['il']).filter((c, i, a) => a.indexOf(c) === i);
// Не повторять страны, пока не пройдены все этой сложности
function dzPick(key, pool, n) {
  let seen = LS.get(key, []);
  let fresh = pool.filter(c => !seen.includes(c));
  if (fresh.length < Math.min(n, pool.length)) { seen = []; fresh = pool; }
  const list = shuffle(fresh);
  LS.set(key, seen);
  return list;
}
const dzSeen = (key, cc) => { const s = LS.get(key, []); if (!s.includes(cc)) { s.push(cc); LS.set(key, s); } };

// Контур страны в километрах в синусоидальной (равновеликой) проекции с центром в стране.
// parts — куски (каждый — список колец: внешнее + дыры), area — площадь показанных кусков в км²
function countryGeom(D, cc, isl = .01, far = 1.6, lngFix) {
  const mine = D.polys.filter(p => pc(p) === cc);
  if (!mine.length) return null;
  const main = mainPoly(mine);
  const lng0 = lngFix !== undefined ? lngFix : main.bbox[2] - main.bbox[0] > 180 ? lngCenter(main.rings[0]) : (main.bbox[0] + main.bbox[2]) / 2;
  const wrap = x => { let d = x - lng0; while (d > 180) d -= 360; while (d < -180) d += 360; return d; };
  const R = 111.32;
  const proj = r => r.map(([x, y]) => [wrap(x) * Math.cos(y * Math.PI / 180) * R, -y * R]);
  const mp = main.rings.map(proj);
  const big = ringArea(mp[0]);
  const bb = r => { let w = Infinity, e = -Infinity, s = Infinity, n = -Infinity; r.forEach(([x, y]) => { if (x < w) w = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y; }); return [w, s, e, n]; };
  const mb = bb(mp[0]), size = Math.max(mb[2] - mb[0], mb[3] - mb[1]);
  const cen = r => { const b = bb(r); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; };
  const c0 = cen(mp[0]);
  let parts = mine.map(p => p.rings.map(proj)).filter(rs => {
    if (ringArea(rs[0]) < big * isl) return false;
    if (rs[0].some((q, i) => i && Math.abs(q[0] - rs[0][i - 1][0]) > 5000)) return false;   // кусок перескочил через край карты
    const c = cen(rs[0]); return Math.hypot(c[0] - c0[0], c[1] - c0[1]) < size * far + 300;
  });
  if (!parts.length) parts = [mp];
  let area = 0; parts.forEach(rs => rs.forEach((r, i) => { area += i ? -ringArea(r) : ringArea(r); }));
  let box = [Infinity, Infinity, -Infinity, -Infinity];
  parts.forEach(rs => { const b = bb(rs[0]); box = [Math.min(box[0], b[0]), Math.min(box[1], b[1]), Math.max(box[2], b[2]), Math.max(box[3], b[3])]; });
  return { parts, area, box };
}
const geomPath = (parts, f = p => p) => parts.map(rs => rs.map(r => 'M' + r.map(p => { const q = f(p); return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join('L') + 'Z').join('')).join('');
const fmtArea = a => a >= 1e6 ? (a / 1e6).toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + ' млн км²' : fmtInt(a < 1000 ? Math.round(a) : Math.round(a / 100) * 100) + ' км²';
const fmtRatio = r => { const v = r >= 1 ? r : 1 / r; return v < 1.05 ? 'примерно такая же' : (r >= 1 ? 'больше' : 'меньше') + ' в ' + v.toLocaleString('ru-RU', { maximumFractionDigits: v < 10 ? 1 : 0 }) + ' раза'; };

/* ================== Нарисуй страну ================== */
const DR = { list: [], idx: -1, score: 0, results: [], what: 'shape', diff: 'normal', cc: null, strokes: [], locked: true, hist: [], tool: 'rect', color: '#d81e2a', flag: null, seq: 0 };
const dLimit = () => cfg.unlimR ? Infinity : DR.what === 'flag' ? 8 : 5;
const PALETTE = [['#ffffff', 'белый'], ['#000000', 'чёрный'], ['#d81e2a', 'красный'], ['#8a1538', 'бордовый'], ['#ff7f1a', 'оранжевый'], ['#ffd200', 'жёлтый'],
  ['#7ac143', 'салатовый'], ['#009a44', 'зелёный'], ['#00573f', 'тёмно-зелёный'], ['#74b4e8', 'голубой'], ['#0052b4', 'синий'], ['#012169', 'тёмно-синий'],
  ['#6a2c91', 'фиолетовый'], ['#8b4513', 'коричневый'], ['#9e9e9e', 'серый']];
const hex2rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const PAL_RGB = PALETTE.map(p => hex2rgb(p[0]));
// ближайший цвет палитры — по формуле «redmean», она близка к тому, как цвета различает глаз
const nearestPal = (r, g, b, pal = PAL_RGB) => { let m = Infinity, k = 0; for (let i = 0; i < pal.length; i++) { const q = pal[i], rm = (q[0] + r) / 2, d = (2 + rm / 256) * (q[0] - r) ** 2 + 4 * (q[1] - g) ** 2 + (2 + (255 - rm) / 256) * (q[2] - b) ** 2; if (d < m) { m = d; k = i; } } return k; };

async function startDraw() {
  DR.what = S.mode === 'flagdraw' ? 'flag' : 'shape'; DR.diff = cfg.qDiff;
  DR.idx = -1; DR.score = 0; DR.results = [];
  show('draw');
  $('#dEnd').hidden = true; $('#dPlay').hidden = false;
  $('#dAsk').textContent = 'Загружаем…'; $('#dName').textContent = '';
  let D; try { D = await loadCircData(); } catch { toast('Карта стран не загрузилась. Обнови страницу.'); return; }
  DR.D = D;
  DR.rel = DR.what === 'shape' && cfg.drawRel === 'rel';
  DR.pairs = {};
  if (DR.rel) {
    // для каждой страны — сосед-ориентир по общей границе
    try { DR.nb = DR.nb || await drawNeighbors(); } catch { toast('Не загрузились границы стран. Обнови страницу.'); return; }
  }
  DR.list = drawMakeList();
  nextDraw();
}
function drawMakeList() {
  const D = DR.D, lv = DZ_LEVELS[DR.diff] || [0, 1, 2, 3];
  let pool = dzCountries().filter(cc => lv.includes(fameOf(cc)));
  if (DR.what === 'shape') pool = pool.filter(cc => shapeSize(D, cc) >= 1.2);
  if (DR.rel) pool = pool.filter(cc => { const a = DR.pairs[cc] || relAnchor(D, cc); if (a) DR.pairs[cc] = a; return !!a; });
  DR.key = 'drawSeen_' + DR.what + (DR.rel ? 'rel' : '') + '_' + DR.diff;
  return dzPick(DR.key, pool, 5);
}

function dCanvasSetup(w, h) {
  const cv = $('#dCanvas'); cv.width = w; cv.height = h;
  cv.classList.toggle('flag', DR.what === 'flag');
  return cv.getContext('2d', { willReadFrequently: true });
}

async function nextDraw() {
  DR.idx++;
  if (DR.idx >= Math.min(dLimit(), DR.list.length)) { endDraw(); return; }
  const cc = DR.cc = DR.list[DR.idx % DR.list.length], seq = ++DR.seq;
  DR.strokes = []; DR.hist = []; DR.locked = false;
  $('#dProg').textContent = `${DR.idx + 1} / ${isFinite(dLimit()) ? Math.min(dLimit(), DR.list.length) : '∞'}`;
  $('#dScore').textContent = fmtInt(DR.score);
  $('#dAsk').textContent = DR.what === 'flag' ? 'Нарисуй флаг страны' : DR.rel ? `Нарисуй рядом со страной «${countryName(DR.pairs[cc])}»` : 'Нарисуй контур страны';
  $('#dName').textContent = countryName(cc);
  $('#dRes').hidden = true; $('#dNext').hidden = true; $('#dBtns').hidden = false; $('#dStage').hidden = false;
  $('#dGo').disabled = DR.what === 'shape';
  $('#dFlagTools').hidden = DR.what !== 'flag';
  $('#dSkip').hidden = DR.what !== 'flag'; $('#dHelp').hidden = false;
  DR.hints = []; $('#dHintTxt').hidden = true;
  ['#dHintCol', '#dHintPat', '#dHintPeek'].forEach(x => { $(x).disabled = false; });
  if (DR.what === 'flag') {
    $('#dHelp').textContent = 'Выбери цвет (кнопка «+» — любой свой цвет) и инструмент. «Полоса» — тяни прямоугольник, «Заливка» — закрась область, «Треугольник» — тяни от края флага, «Двигать» — перетащи любую фигуру.';
    const fl = await loadFlag(cc); if (seq !== DR.seq) return;
    DR.flag = fl;
    const W = 600, H = Math.round(W / fl.ratio);
    dCanvasSetup(W, H);
    DR.objs = []; flagRender();
    // На лёгких уровнях — только цвета этого флага и пара лишних
    let pal = PALETTE.map((p, i) => i);
    if (DR.diff === 'kids' || DR.diff === 'easy') {
      const extra = shuffle(pal.filter(i => !fl.colors.includes(i))).slice(0, DR.diff === 'kids' ? 1 : 3);
      pal = [...fl.colors, ...extra].sort((a, b) => a - b);
    }
    $('#dPal').innerHTML = pal.map(i => `<button class="d-col" type="button" data-c="${PALETTE[i][0]}" style="background:${PALETTE[i][0]}" title="${PALETTE[i][1]}" aria-label="${PALETTE[i][1]}"></button>`).join('');
    setDrawColor(PALETTE[pal.find(i => i === 2) ?? pal[0]][0]);
    if (cfg.drawMode === 'peek') flashPreview(cfg.peekSec * 1000, seq);
  } else {
    $('#dHelp').textContent = DR.rel
      ? `Серым показана страна «${countryName(DR.pairs[cc])}». Нарисуй рядом с ней страну «${countryName(cc)}» — там, где она на самом деле, и в настоящем размере. Общую границу рисовать не нужно: начни линию от края серой страны и закончи на нём — граница дорисуется сама. Острова — отдельными линиями.`
      : 'Нарисуй контур пальцем или мышкой. Можно в несколько касаний: если начать рядом с концом линии, она продолжится. Острова — отдельными линиями. Размер и место на холсте не важны.';
    dCanvasSetup(600, 600);
    DR.geom = countryGeom(DR.D, cc, .1, 1.4);
    if (DR.rel) relSetup(cc);
    drawStrokes();
    if (cfg.drawMode === 'peek') flashPreview(cfg.peekSec * 1000, seq);
  }
}

// Ненадолго показываем, как выглядит настоящий флаг или контур (для малышей)
function flashPreview(ms, seq) {
  const cv = $('#dCanvas'), ctx = cv.getContext('2d');
  const snap = ctx.getImageData(0, 0, cv.width, cv.height);
  DR.locked = true;
  if (DR.what === 'flag') ctx.drawImage(DR.flag.img, 0, 0, cv.width, cv.height);
  else if (DR.rel) { relBase(ctx); ctx.fillStyle = 'rgba(140,211,23,.55)'; ctx.strokeStyle = '#4c8c00'; ctx.lineWidth = 2; const pth = new Path2D(geomPath(DR.relB.parts, DR.relTf)); ctx.fill(pth, 'evenodd'); ctx.stroke(pth); }
  else { const g = DR.geom, t = fitTf(g.box, cv.width, cv.height, .12); ctx.fillStyle = 'rgba(140,211,23,.5)'; ctx.strokeStyle = '#4c8c00'; ctx.lineWidth = 2; ctx.fill(new Path2D(geomPath(g.parts, t)), 'evenodd'); ctx.stroke(new Path2D(geomPath(g.parts, t))); }
  $('#dCount').hidden = false;
  const end = Date.now() + ms;
  const tick = () => { if (seq === DR.seq && DR.locked) { $('#dCount').textContent = 'Запоминай! ' + Math.max(1, Math.ceil((end - Date.now()) / 1000)); requestAnimationFrame(tick); } };
  tick();
  setTimeout(() => {
    if (seq !== DR.seq) return;
    ctx.putImageData(snap, 0, 0); DR.locked = false; $('#dCount').hidden = true;
    if (DR.what === 'shape') drawStrokes();
  }, ms);
}
const fitTf = (b, W, H, pad) => { const s = Math.min(W * (1 - 2 * pad) / (b[2] - b[0] || 1), H * (1 - 2 * pad) / (b[3] - b[1] || 1)); const ox = W / 2 - s * (b[0] + b[2]) / 2, oy = H / 2 - s * (b[1] + b[3]) / 2; return p => [p[0] * s + ox, p[1] * s + oy]; };

const flagCache = {};
function loadFlag(cc) {
  if (!flagCache[cc]) flagCache[cc] = (async () => {
    let ratio = 1.5;
    try {
      const txt = await fetch(flagSrc(cc)).then(r => r.text());
      const vb = txt.match(/viewBox="\s*([-\d.]+)[\s,]+([-\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/);
      if (vb) ratio = +vb[3] / +vb[4];
      else { const w = txt.match(/width="([\d.]+)/), h = txt.match(/height="([\d.]+)/); if (w && h) ratio = +w[1] / +h[1]; }
    } catch { /* оставим 3:2 */ }
    const img = new Image();
    await new Promise(r => { img.onload = r; img.onerror = r; img.src = flagSrc(cc); });
    // какие цвета палитры есть во флаге
    const cv = document.createElement('canvas'); cv.width = 200; cv.height = Math.round(200 / ratio);
    const x = cv.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height);
    try { x.drawImage(img, 0, 0, cv.width, cv.height); } catch { /* */ }
    const cnt = new Array(PALETTE.length).fill(0), d = x.getImageData(0, 0, cv.width, cv.height).data;
    for (let i = 0; i < d.length; i += 4) cnt[nearestPal(d[i], d[i + 1], d[i + 2])]++;
    const tot = d.length / 4;
    const colors = cnt.map((n, i) => [n, i]).filter(([n]) => n / tot > .025).map(([, i]) => i);
    // узор: полосы по горизонтали или вертикали (по главному цвету каждой строки / столбца)
    const W = cv.width, H = cv.height, px = (x0, y0) => { const i = (y0 * W + x0) * 4; return nearestPal(d[i], d[i + 1], d[i + 2]); };
    const scan = (nOut, nIn, at, from = 0) => {
      const dom = [], clean = [];
      for (let a = 0; a < nOut; a++) { const c = {}; for (let b = Math.floor(nIn * from); b < nIn; b++) { const k = at(a, b); c[k] = (c[k] || 0) + 1; } const [k, v] = Object.entries(c).sort((x, y) => y[1] - x[1])[0]; dom.push(+k); clean.push(v / (nIn - Math.floor(nIn * from))); }
      const runs = []; dom.forEach(k => { if (runs.length && runs[runs.length - 1][0] === k) runs[runs.length - 1][1]++; else runs.push([k, 1]); });
      const big = runs.filter(r => r[1] >= nOut * .06);
      const merged = []; big.forEach(r => { if (!merged.length || merged[merged.length - 1] !== r[0]) merged.push(r[0]); });
      return { n: merged.length, cols: merged, clean: clean.reduce((a, b) => a + b, 0) / nOut };
    };
    const hz = scan(H, W, (y0, x0) => px(x0, y0)), vt = scan(W, H, (x0, y0) => px(x0, y0));
    const best = hz.clean >= vt.clean ? ['горизонтальн', hz] : ['вертикальн', vt];
    const [dir, sc0] = best, nm = i => PALETTE[i][1];
    // если поверх полос есть фигура (треугольник, герб у древка) — полосы считаем у дальнего края
    const far = sc0.clean > .93 ? null : (dir === 'горизонтальн' ? scan(H, W, (y0, x0) => px(x0, y0), .72) : scan(W, H, (x0, y0) => px(x0, y0), .72));
    const sc = far && far.clean > .95 ? { ...far, clean: Math.min(.92, sc0.clean) } : sc0;
    const stripes = n => n + ' ' + (n === 2 ? dir + 'ые полосы' : n < 5 ? dir + 'ые полосы' : dir + 'ых полос');
    let pattern;
    if (sc.clean > .93 && sc.n > 1) pattern = stripes(sc.n) + ': ' + sc.cols.map(nm).join(', ') + '.';
    else if (sc.clean > .7 && sc.n > 1 && far && far.clean > .95) pattern = stripes(sc.n) + ' (' + sc.cols.map(nm).join(', ') + ') и рисунок поверх них.';
    else if (sc.clean > .7 && sc.n === 1) pattern = 'Один цвет фона — ' + nm(sc.cols[0]) + ' — и рисунок поверх.';
    else pattern = 'Это не простые полосы: крест, треугольник, круг, диагональ или другая фигура. Главный цвет — ' + nm(cnt.indexOf(Math.max(...cnt))) + '.';
    return { img, ratio, colors, pattern };
  })();
  return flagCache[cc];
}

function setDrawColor(c) {
  DR.color = c;
  let found = false;
  $$('#dPal .d-col').forEach(b => { const on = b.dataset.c === c; if (on) found = true; b.classList.toggle('on', on); });
  $('#dCustom').classList.toggle('on', !found);
  if (!found) { $('#dCustom').style.background = c; $('#dColor').value = c; }
}

/* --- рисование контура --- */
// «рядом с соседней»: если линия начата и закончена у границы серой страны, общую границу дорисовываем сами
function relClose(s) {
  if (!DR.rel || !DR.relA || s.length < 3) return s;
  const rings = DR.relA.parts.map(rs => rs[0].map(DR.relTf));
  const near = p => { let best = { d: Infinity }; rings.forEach((r, ri) => r.forEach((q, i) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < best.d) best = { d, ri, i }; })); return best; };
  const a = near(s[0]), b = near(s[s.length - 1]);
  if (a.d > 30 || b.d > 30 || a.ri !== b.ri || a.i === b.i) return s;
  const rr = rings[a.ri], n = rr.length, fw = [], bw = [];
  for (let i = b.i; ; i = (i + 1) % n) { fw.push(rr[i]); if (i === a.i) break; }
  for (let i = b.i; ; i = (i - 1 + n) % n) { bw.push(rr[i]); if (i === a.i) break; }
  // правильный кусок границы — тот, с которым фигура не захватывает саму серую страну (она меньше)
  const pf = s.concat(fw), pb = s.concat(bw);
  return ringArea(pf) <= ringArea(pb) ? pf : pb;
}
function drawStrokes(extra) {
  const cv = $('#dCanvas'), ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, cv.width, cv.height);
  if (DR.rel && DR.what === 'shape') relBase(ctx);
  DR.strokes.forEach((s, i) => {
    if (s.length < 2) return;
    const open = extra && i === DR.strokes.length - 1;
    if (!open && DR.rel) s = relClose(s);
    ctx.beginPath(); s.forEach((p, j) => j ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
    if (!open) { ctx.closePath(); ctx.fillStyle = 'rgba(255,210,63,.45)'; ctx.fill(); }
    ctx.strokeStyle = '#1d3a00'; ctx.lineWidth = 4; ctx.lineJoin = ctx.lineCap = 'round'; ctx.stroke();
  });
  $('#dGo').disabled = !DR.strokes.some(s => s.length > 8) || DR.locked;
}

(() => {
  const cv = $('#dCanvas');
  let down = false, cur = null, start = null, snap = null;
  const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
  cv.addEventListener('pointerdown', e => {
    if (DR.locked) return;
    e.preventDefault(); cv.setPointerCapture(e.pointerId); down = true;
    const p = pos(e);
    if (DR.what === 'shape') {
      const last = DR.strokes[DR.strokes.length - 1];
      DR.hist.push(DR.strokes.map(s => s.slice()));
      // начали рядом с концом прошлой линии — продолжаем её
      if (last && Math.hypot(last[last.length - 1][0] - p[0], last[last.length - 1][1] - p[1]) < 28) cur = last;
      else { cur = [p]; DR.strokes.push(cur); }
      drawStrokes(true);
      return;
    }
    flagSave();
    $('#dGo').disabled = false;
    if (DR.tool === 'move') {
      // берём самую верхнюю фигуру под пальцем
      cur = flagHit(p); start = p;
      if (!cur) { DR.hist.pop(); down = false; }
      else cv.classList.add('grab');
      return;
    }
    if (DR.tool === 'fill') { const own = flagHit(p); DR.objs.push({ t: 'fill', x: Math.round(p[0]), y: Math.round(p[1]), c: DR.color, owner: own }); flagRender(); down = false; return; }
    start = p;
    cur = DR.tool === 'brush' ? { t: 'brush', pts: [p], w: +$('#dBrush').value, c: DR.color } : null;
    if (cur) { DR.objs.push(cur); flagRender(); }
  });
  cv.addEventListener('pointermove', e => {
    if (!down || DR.locked) return;
    const p = pos(e);
    if (DR.what === 'shape') {
      const l = cur[cur.length - 1];
      if (Math.hypot(l[0] - p[0], l[1] - p[1]) > 3) { cur.push(p); drawStrokes(true); }
      return;
    }
    if (DR.tool === 'move') { flagMove(cur, p[0] - start[0], p[1] - start[1]); start = p; flagRender(); return; }
    if (DR.tool === 'brush') { cur.pts.push(p); flagRender(); return; }
    cur = makeFigure(DR.tool, start, p, cv.width, cv.height, DR.color);
    flagRender(cur);
  });
  const up = () => {
    if (!down) return; down = false; cv.classList.remove('grab');
    if (DR.what === 'shape') { drawStrokes(); return; }
    if (DR.tool !== 'move' && DR.tool !== 'brush' && DR.tool !== 'fill') { if (cur) DR.objs.push(cur); else DR.hist.pop(); flagRender(); }
    cur = null;
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
})();

// Фигуры флага хранятся списком — поэтому любую можно потом перетащить
function makeFigure(tool, a, b, W, H, c) {
  if (tool === 'rect') {
    // прилипание к краям — чтобы полосы были ровными до края
    const sn = (v, m) => v < 14 ? 0 : v > m - 14 ? m : v;
    return { t: 'rect', x1: sn(Math.min(a[0], b[0]), W), x2: sn(Math.max(a[0], b[0]), W), y1: sn(Math.min(a[1], b[1]), H), y2: sn(Math.max(a[1], b[1]), H), c };
  }
  if (tool === 'circle' || tool === 'star') return { t: tool, cx: a[0], cy: a[1], r: Math.hypot(b[0] - a[0], b[1] - a[1]), c };
  if (tool === 'tri') {
    // треугольник от ближайшего края флага (как у Чехии или Кубы)
    const d = [a[0], W - a[0], a[1], H - a[1]], side = d.indexOf(Math.min(...d));
    const pts = side === 0 ? [[0, 0], [Math.max(4, b[0]), H / 2], [0, H]] : side === 1 ? [[W, 0], [Math.min(W - 4, b[0]), H / 2], [W, H]]
      : side === 2 ? [[0, 0], [W / 2, Math.max(4, b[1])], [W, 0]] : [[0, H], [W / 2, Math.min(H - 4, b[1])], [W, H]];
    return { t: 'tri', pts, c };
  }
  return null;
}
function figPath(o) {
  const p = new Path2D();
  if (o.t === 'rect') p.rect(o.x1, o.y1, o.x2 - o.x1, o.y2 - o.y1);
  else if (o.t === 'circle') p.arc(o.cx, o.cy, Math.max(.5, o.r), 0, Math.PI * 2);
  else if (o.t === 'star') { for (let i = 0; i < 10; i++) { const ang = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? o.r * .4 : o.r; p.lineTo(o.cx + rr * Math.cos(ang), o.cy + rr * Math.sin(ang)); } p.closePath(); }
  else if (o.t === 'tri') { o.pts.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); p.closePath(); }
  else if (o.t === 'brush') { o.pts.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); if (o.pts.length === 1) p.lineTo(o.pts[0][0] + .1, o.pts[0][1]); }
  return p;
}
function flagRender(extra) {
  const cv = $('#dCanvas'), ctx = cv.getContext('2d');
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, cv.width, cv.height);
  [...DR.objs, ...(extra ? [extra] : [])].forEach(o => {
    if (o.t === 'fill') { floodFill(ctx, o.x, o.y, o.c); return; }
    const p = figPath(o);
    if (o.t === 'brush') { ctx.strokeStyle = o.c; ctx.lineWidth = o.w; ctx.lineCap = ctx.lineJoin = 'round'; ctx.stroke(p); }
    else { ctx.fillStyle = o.c; ctx.fill(p); }
  });
}
function flagHit(pt) {
  const ctx = $('#dCanvas').getContext('2d');
  for (let i = DR.objs.length - 1; i >= 0; i--) {
    const o = DR.objs[i];
    if (o.t === 'fill') {
      // заливку двигаем вместе с той фигурой, что под ней, — саму по себе не берём
      continue;
    }
    const p = figPath(o);
    if (o.t === 'brush') { ctx.lineWidth = o.w + 8; if (ctx.isPointInStroke(p, pt[0], pt[1])) return o; }
    else if (ctx.isPointInPath(p, pt[0], pt[1])) return o;
  }
  return null;
}
function flagMove(o, dx, dy) {
  if (o.t === 'rect') { o.x1 += dx; o.x2 += dx; o.y1 += dy; o.y2 += dy; }
  else if (o.t === 'circle' || o.t === 'star') { o.cx += dx; o.cy += dy; }
  else if (o.pts) o.pts.forEach(q => { q[0] += dx; q[1] += dy; });
  // заливки внутри фигуры едут вместе с ней
  DR.objs.forEach(f => { if (f.t === 'fill' && f.owner === o) { f.x = Math.round(f.x + dx); f.y = Math.round(f.y + dy); } });
}
const flagSave = () => { DR.hist.push(JSON.stringify(DR.objs.map(o => o.t === 'fill' ? { ...o, owner: DR.objs.indexOf(o.owner) } : o))); if (DR.hist.length > 40) DR.hist.shift(); };
const flagLoad = js => { const a = JSON.parse(js); a.forEach(o => { if (o.t === 'fill') o.owner = o.owner >= 0 ? a[o.owner] : null; }); DR.objs = a; flagRender(); };

function floodFill(ctx, x, y, hex) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const img = ctx.getImageData(0, 0, W, H), d = img.data, [r, g, b] = hex2rgb(hex);
  const i0 = (y * W + x) * 4, sr = d[i0], sg = d[i0 + 1], sb = d[i0 + 2];
  if (Math.abs(sr - r) + Math.abs(sg - g) + Math.abs(sb - b) < 6) return;
  const same = i => Math.abs(d[i] - sr) + Math.abs(d[i + 1] - sg) + Math.abs(d[i + 2] - sb) < 110;
  const seen = new Uint8Array(W * H), st = [x, y];
  while (st.length) {
    const py = st.pop(), px = st.pop();
    let lx = px; while (lx > 0 && !seen[py * W + lx - 1] && same((py * W + lx - 1) * 4)) lx--;
    let rx = px; while (rx < W - 1 && !seen[py * W + rx + 1] && same((py * W + rx + 1) * 4)) rx++;
    for (let i = lx; i <= rx; i++) {
      const k = py * W + i; seen[k] = 1; d[k * 4] = r; d[k * 4 + 1] = g; d[k * 4 + 2] = b; d[k * 4 + 3] = 255;
      if (py > 0 && !seen[k - W] && same((k - W) * 4)) st.push(i, py - 1);
      if (py < H - 1 && !seen[k + W] && same((k + W) * 4)) st.push(i, py + 1);
    }
  }
  ctx.putImageData(img, 0, 0);
}

/* --- сравнение контура --- */
// площадь и центр набора колец (для рисунка — каждое кольцо отдельный кусок)
function shapeStats(rings) {
  let A = 0, cx = 0, cy = 0;
  rings.forEach(([r, sign]) => {
    let a = 0, x = 0, y = 0;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const f = r[j][0] * r[i][1] - r[i][0] * r[j][1]; a += f; x += (r[j][0] + r[i][0]) * f; y += (r[j][1] + r[i][1]) * f; }
    if (!a) return;
    const s = Math.sign(a) * sign; a = Math.abs(a) / 2 * sign;
    A += a; cx += x / 6 * s; cy += y / 6 * s;
  });
  return { A, c: A ? [cx / A, cy / A] : [0, 0] };
}
function compareShapes(userRings, realRings) {
  const N = 140;
  const su = shapeStats(userRings.map(r => [r, 1])), sr = shapeStats(realRings);
  if (su.A <= 0 || sr.A <= 0) return { iou: 0 };
  const ku = 1 / Math.sqrt(su.A), kr = 1 / Math.sqrt(sr.A);
  const nu = userRings.map(r => r.map(p => [(p[0] - su.c[0]) * ku, (p[1] - su.c[1]) * ku]));
  const nr = realRings.map(([r, s]) => [r.map(p => [(p[0] - sr.c[0]) * kr, (p[1] - sr.c[1]) * kr]), s]);
  let ext = 0; [...nu, ...nr.map(x => x[0])].forEach(r => r.forEach(p => { ext = Math.max(ext, Math.abs(p[0]), Math.abs(p[1])); }));
  const S = (N / 2 - 4) / ext / 1.1;
  const cv = document.createElement('canvas'); cv.width = cv.height = N;
  const x = cv.getContext('2d', { willReadFrequently: true });
  const mask = (rings, scale, dx, dy, even) => {
    x.clearRect(0, 0, N, N); x.fillStyle = '#000'; x.beginPath();
    rings.forEach(r => r.forEach((p, i) => { const X = N / 2 + dx + p[0] * S * scale, Y = N / 2 + dy + p[1] * S * scale; i ? x.lineTo(X, Y) : x.moveTo(X, Y); }) || x.closePath());
    x.fill(even ? 'evenodd' : 'nonzero');
    const d = x.getImageData(0, 0, N, N).data, m = new Uint8Array(N * N);
    for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 127;
    return m;
  };
  const mr = mask(nr.map(v => v[0]), 1, 0, 0, true);
  let best = { iou: 0, scale: 1, dx: 0, dy: 0 };
  for (const scale of [.9, 1, 1.1]) for (const dx of [-5, 0, 5]) for (const dy of [-5, 0, 5]) {
    const mu = mask(nu, scale, dx, dy, false);
    let I = 0, U = 0; for (let i = 0; i < mu.length; i++) { if (mu[i] && mr[i]) I++; if (mu[i] || mr[i]) U++; }
    const iou = U ? I / U : 0;
    if (iou > best.iou) best = { iou, scale, dx, dy };
  }
  best.view = { nu, nr, S, N };
  return best;
}

/* «Нарисуй страну относительно соседней» */
// соседи по общей границе — по топологии карты (общие дуги границ)
async function drawNeighbors() {
  const [w, cd] = await Promise.all([fetch('data/world.json').then(r => r.json()), fetch('data/cities.json').then(r => r.json())]);
  const g = w.objects.countries.geometries, nb = topojson.neighbors(g);
  const code = x => cd.ids[x.id] || cd.tids[x.id] || null, M = {};
  g.forEach((x, i) => { const c = code(x); if (!c) return; M[c] = M[c] || new Set(); nb[i].forEach(j => { const d = code(g[j]); if (d && d !== c) M[c].add(d); }); });
  return M;
}
// ориентир: сосед, граничащий с основной частью страны, не в сто раз больше и не крошечный; чем известнее, тем лучше
function relAnchor(D, cc) {
  const nbs = [...(DR.nb[cc] || [])];
  if (!nbs.length) return null;
  const mainOf = c => { const ps = D.polys.filter(p => pc(p) === c); return ps.length ? mainPoly(ps) : null; };
  const mb = mainOf(cc); if (!mb) return null;
  const near = (a, b) => a.bbox[0] <= b.bbox[2] + .5 && b.bbox[0] <= a.bbox[2] + .5 && a.bbox[1] <= b.bbox[3] + .5 && b.bbox[1] <= a.bbox[3] + .5;
  const ab = ringArea(mb.rings[0]);
  const ok = nbs.filter(n => { const m = mainOf(n); if (!m || !near(m, mb)) return false; const r = ab / ringArea(m.rings[0]); return r > .08 && r < 6 && shapeSize(D, n) >= .8; });
  if (!ok.length) return null;
  const best = Math.min(...ok.map(fameOf));
  return rnd(ok.filter(n => fameOf(n) === best));
}
// обе страны в одной проекции; кадр — вокруг ориентира, чтобы пустое место не подсказывало, где рисовать
function relSetup(cc) {
  const a = DR.pairs[cc], D = DR.D;
  const mb = mainPoly(D.polys.filter(p => pc(p) === cc)), ma = mainPoly(D.polys.filter(p => pc(p) === a));
  const mid = b => b.bbox[2] - b.bbox[0] > 180 ? lngCenter(b.rings[0]) : (b.bbox[0] + b.bbox[2]) / 2;
  let la = mid(ma), lb = mid(mb), d = lb - la; while (d > 180) d -= 360; while (d < -180) d += 360;
  const lng0 = la + d / 2;
  DR.relA = countryGeom(D, a, .1, 1.4, lng0); DR.relB = countryGeom(D, cc, .1, 1.4, lng0);
  const A = DR.relA.box, B = DR.relB.box, cx = (A[0] + A[2]) / 2, cy = (A[1] + A[3]) / 2;
  const half = Math.max((A[2] - A[0]) * .8, (A[3] - A[1]) * .8, Math.abs(B[0] - cx), Math.abs(B[2] - cx), Math.abs(B[1] - cy), Math.abs(B[3] - cy)) * 1.15;
  DR.relTf = fitTf([cx - half, cy - half, cx + half, cy + half], 600, 600, .02);
}
function relBase(ctx) {
  const pth = new Path2D(geomPath(DR.relA.parts, DR.relTf));
  ctx.fillStyle = 'rgba(120,120,120,.35)'; ctx.fill(pth, 'evenodd');
  ctx.strokeStyle = '#666'; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke(pth);
  // подпись ориентира в середине его основной части
  const b = DR.relA.parts.map(rs => rs[0]).reduce((m, r) => ringArea(r) > ringArea(m) ? r : m);
  let x = 0, y = 0; b.forEach(p => { const q = DR.relTf(p); x += q[0]; y += q[1]; });
  ctx.font = '700 18px Manrope, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#444';
  ctx.fillText(countryName(DR.pairs[DR.cc]), x / b.length, y / b.length);
}
// пересечение / объединение рисунка и настоящей страны на холсте — с учётом места и размера
function relIoU(user) {
  const N = 200, k = N / 600, mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c.getContext('2d', { willReadFrequently: true }); };
  const r = mk(), u = mk();
  r.setTransform(k, 0, 0, k, 0, 0); u.setTransform(k, 0, 0, k, 0, 0);
  r.fillStyle = u.fillStyle = '#000';
  r.fill(new Path2D(geomPath(DR.relB.parts, DR.relTf)), 'evenodd');
  const up = new Path2D(); user.forEach(s => { s.forEach((p, i) => i ? up.lineTo(p[0], p[1]) : up.moveTo(p[0], p[1])); up.closePath(); });
  u.fill(up, 'nonzero');
  const dr = r.getImageData(0, 0, N, N).data, du = u.getImageData(0, 0, N, N).data;
  let inter = 0, uni = 0;
  for (let i = 3; i < dr.length; i += 4) { const a = dr[i] > 127, b = du[i] > 127; if (a && b) inter++; if (a || b) uni++; }
  return uni ? inter / uni : 0;
}

function finishDraw(skip) {
  if (DR.locked) return;
  DR.skip = skip === true;
  DR.locked = true;
  const cc = DR.cc;
  let sim, html;
  if (DR.what === 'shape' && DR.rel) {
    const user = DR.strokes.filter(s => s.length > 8).map(relClose);
    sim = Math.sqrt(relIoU(user));
    const pa = geomPath(DR.relA.parts, DR.relTf), pb = geomPath(DR.relB.parts, DR.relTf);
    const pu = user.map(r => 'M' + r.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z').join('');
    html = `<svg class="d-cmp" viewBox="0 0 600 600"><path class="anchor" d="${pa}"/><path class="real" d="${pb}"/><path class="mine" d="${pu}"/></svg>
      <p class="d-leg"><span class="lg-anchor">${esc(countryName(DR.pairs[cc]))}</span><span class="lg-real">настоящая ${esc(countryName(cc))}</span><span class="lg-mine">твой рисунок</span></p>`;
  } else if (DR.what === 'shape') {
    const user = DR.strokes.filter(s => s.length > 8);
    const real = []; DR.geom.parts.forEach(rs => rs.forEach((r, i) => real.push([r, i ? -1 : 1])));
    const res = compareShapes(user, real);
    // круг тоже немного похож на любую страну — считаем сходство сверх того, что дал бы просто круг
    const circ = compareShapes([[...Array(48)].map((_, i) => [Math.cos(i / 48 * Math.PI * 2) * 100, Math.sin(i / 48 * Math.PI * 2) * 100])], real).iou * .85;
    sim = Math.sqrt(Math.max(0, (res.iou - circ) / (1 - circ)));
    // рисуем рядом: настоящий контур и твой поверх него
    const { nu, nr, S, N } = res.view, k = 600 / N;
    const fr = p => [300 + p[0] * S * k, 300 + p[1] * S * k];
    const fu = p => [300 + (res.dx + p[0] * S * res.scale) * k, 300 + (res.dy + p[1] * S * res.scale) * k];
    const pr = nr.map(v => 'M' + v[0].map(p => fr(p).map(n => n.toFixed(1)).join(' ')).join('L') + 'Z').join('');
    const pu = nu.map(r => 'M' + r.map(p => fu(p).map(n => n.toFixed(1)).join(' ')).join('L') + 'Z').join('');
    html = `<svg class="d-cmp" viewBox="0 0 600 600"><path class="real" d="${pr}"/><path class="mine" d="${pu}"/></svg>
      <p class="d-leg"><span class="lg-real">настоящий контур</span><span class="lg-mine">твой рисунок</span></p>`;
  } else {
    const cv = $('#dCanvas'), w = 60, h = Math.max(10, Math.round(60 / DR.flag.ratio));
    const a = document.createElement('canvas'); a.width = w; a.height = h;
    const ax = a.getContext('2d', { willReadFrequently: true });
    ax.imageSmoothingEnabled = true; ax.drawImage(cv, 0, 0, w, h);
    const du = ax.getImageData(0, 0, w, h).data;
    ax.fillStyle = '#fff'; ax.fillRect(0, 0, w, h); ax.drawImage(DR.flag.img, 0, 0, w, h);
    const dr = ax.getImageData(0, 0, w, h).data;
    let ok = 0, near = 0; const n = w * h;
    for (let i = 0; i < du.length; i += 4) {
      const pu = nearestPal(du[i], du[i + 1], du[i + 2]), pr = nearestPal(dr[i], dr[i + 1], dr[i + 2]);
      if (pu === pr) ok++;
      else { const q = PAL_RGB[pu], r = PAL_RGB[pr]; if (Math.abs(q[0] - r[0]) + Math.abs(q[1] - r[1]) + Math.abs(q[2] - r[2]) < 150) near++; }
    }
    sim = (ok + near * .5) / n;
    html = `<figure><img src="${cv.toDataURL('image/png')}" alt="Твой флаг"><figcaption>Твой флаг</figcaption></figure>
      <figure><img src="${flagSrc(cc)}" alt="Флаг: ${esc(countryName(cc))}"><figcaption>Настоящий</figcaption></figure>`;
  }
  // строгость зависит от сложности
  if (DR.skip) { sim = 0; html = `<figure><img src="${flagSrc(cc)}" alt="Флаг: ${esc(countryName(cc))}"><figcaption>Вот такой флаг у страны «${esc(countryName(cc))}»</figcaption></figure>`; }
  const strict = { kids: -.08, easy: -.04, normal: 0, hard: .03, extreme: .06 }[DR.diff] || 0;
  const base = DR.what === 'flag' ? [.9, .78, .65, .5, .35] : [.82, .7, .58, .45, .3];
  const steps = base.map(v => 1 - Math.min(.99, v + strict));
  const t = answerTier(1 - sim, steps);
  const lo = DR.what === 'flag' ? .3 : .25, hi = 1 - steps[0];
  const pts = Math.round(5000 * Math.max(0, Math.min(1, (sim - lo) / (hi - lo))));
  const fine = DR.skip ? pts : Math.min(pts, (DR.hints || []).reduce((a, h) => a + ({ col: 800, pat: 800, peek: 1500 }[h] || 0), 0));
  const got = DR.skip ? 0 : pts - fine;
  DR.score += got;
  DR.results.push({ cc, sim, pts: got, t, skip: DR.skip });
  dzSeen(DR.key, cc);
  $('#dStage').hidden = true; $('#dBtns').hidden = true; $('#dFlagTools').hidden = true; $('#dHelp').hidden = true;
  $('#dPair').innerHTML = html; $('#dPair').className = 'd-pair ' + DR.what;
  $('#dTier').textContent = DR.skip ? 'Не знаю' : t.t; $('#dTier').className = 'c-res-title ' + t.cls;
  $('#dSim').innerHTML = DR.skip ? 'Ничего, теперь ты знаешь, как он выглядит!' : `Сходство: <b>${Math.round(sim * 100)}%</b> · +${fmtInt(got)} очков${fine ? ` <small>(подсказки −${fmtInt(fine)})</small>` : ''}`;
  $('#dFact').textContent = DR.what === 'flag' ? (window.FLAG_FACTS?.[cc] || factFor(cc)) : factFor(cc);
  $('#dRes').hidden = false; $('#dNext').hidden = false;
  $('#dScore').textContent = fmtInt(DR.score);
}

function endDraw() {
  DR.seq++; DR.locked = true;
  $('#dPlay').hidden = true; $('#dEnd').hidden = false;
  const dn = (QDIFFS.find(d => d.id === DR.diff) || QDIFFS[2]).name;
  $('#dEndSub').textContent = (DR.what === 'flag' ? 'Флаги' : DR.rel ? 'Контуры рядом с соседом' : 'Контуры') + ' · ' + dn;
  $('#dAgain').textContent = 'Ещё раз';
  $('#dEndScore').textContent = fmtInt(DR.score);
  const n = DR.results.length, avg = n ? DR.results.reduce((a, r) => a + r.sim, 0) / n : 0;
  $('#dEndVerdict').textContent = !n ? 'Ни одного рисунка.' : `Среднее сходство — ${Math.round(avg * 100)}%. ` + (avg > .8 ? 'Настоящий картограф!' : avg > .6 ? 'Очень похоже!' : avg > .45 ? 'Неплохо, узнаваемо.' : 'Попробуй ещё — с каждым разом выходит лучше.');
  $('#dList').innerHTML = DR.results.map(r => `<li><img src="${flagSrc(r.cc)}" alt=""><span><b>${esc(countryName(r.cc))}</b>${DR.rel && DR.pairs[r.cc] ? ` <small>ориентир — ${esc(countryName(DR.pairs[r.cc]))}</small>` : ''} — ${r.skip ? 'не знаю' : esc(r.t.t)}<small>${r.skip ? 'Пропущено' : `Сходство ${Math.round(r.sim * 100)}%`} · ${fmtInt(r.pts)} очков</small></span></li>`).join('');
}

$('#dGo').addEventListener('click', () => finishDraw(false));
$('#dSkip').addEventListener('click', () => finishDraw(true));
const dHint = (kind, btn, fn) => { if (DR.locked || DR.hints.includes(kind) || !DR.flag) return; DR.hints.push(kind); $(btn).disabled = true; fn(); };
$('#dHintCol').addEventListener('click', () => dHint('col', '#dHintCol', () => {
  const need = DR.flag.colors.map(i => PALETTE[i][0]);
  $$('#dPal .d-col').forEach(b => b.classList.toggle('need', need.includes(b.dataset.c)));
  $('#dHintTxt').hidden = false;
  $('#dHintTxt').textContent = 'Цвета флага: ' + DR.flag.colors.map(i => PALETTE[i][1]).join(', ') + '. Нужные кружки в палитре отмечены точкой.';
}));
$('#dHintPat').addEventListener('click', () => dHint('pat', '#dHintPat', () => { $('#dHintTxt').hidden = false; $('#dHintTxt').textContent = 'Узор: ' + DR.flag.pattern; }));
$('#dHintPeek').addEventListener('click', () => dHint('peek', '#dHintPeek', () => flashPreview(800, DR.seq)));
$('#dNext').addEventListener('click', nextDraw);
$('#dAgain').addEventListener('click', startDraw);
$('#dQuit').addEventListener('click', endDraw);
$('#dUndo').addEventListener('click', () => {
  if (DR.locked || !DR.hist.length) return;
  const h = DR.hist.pop();
  if (DR.what === 'shape') { DR.strokes = h; drawStrokes(); }
  else flagLoad(h);
});
$('#dClear').addEventListener('click', () => {
  if (DR.locked) return;
  const cv = $('#dCanvas'), ctx = cv.getContext('2d');
  if (DR.what === 'shape') { DR.hist.push(DR.strokes); DR.strokes = []; drawStrokes(); }
  else { flagSave(); DR.objs = []; flagRender(); }
});
$('#dPal').addEventListener('click', e => { const b = e.target.closest('.d-col'); if (b) setDrawColor(b.dataset.c); });
$('#dColor').addEventListener('input', e => setDrawColor(e.target.value.toLowerCase()));
$('#dFlagTools').addEventListener('click', e => {
  const b = e.target.closest('[data-tool]'); if (!b) return;
  DR.tool = b.dataset.tool; $$('#dFlagTools [data-tool]').forEach(x => x.classList.toggle('on', x === b));
  $('#dCanvas').classList.toggle('moving', DR.tool === 'move');
});

/* ================== Размер страны ================== */
const SZ = { list: [], idx: -1, score: 0, results: [], diff: 'normal', cur: null, locked: true };
const zLimit = () => cfg.unlimR ? Infinity : 10;

async function startSize() {
  SZ.diff = cfg.qDiff; SZ.idx = -1; SZ.score = 0; SZ.results = [];
  show('size');
  $('#zEnd').hidden = true; $('#zPlay').hidden = false; $('#zAsk').textContent = 'Загружаем…';
  let D; try { D = await loadCircData(); } catch { toast('Карта стран не загрузилась. Обнови страницу.'); return; }
  SZ.D = D;
  SZ.list = sizeMakeList();
  SZ.area = {};
  nextSize();
}
function sizeMakeList() {
  const D = SZ.D, lv = DZ_LEVELS[SZ.diff] || [0, 1, 2, 3];
  const ok = cc => shapeSize(D, cc) >= .25;
  SZ.pool = dzCountries().filter(cc => lv.includes(fameOf(cc)) && ok(cc));
  SZ.refs = dzCountries().filter(cc => fameOf(cc) <= (SZ.diff === 'kids' || SZ.diff === 'easy' ? 0 : 1) && ok(cc));
  SZ.key = 'sizeSeen_' + SZ.diff;
  return dzPick(SZ.key, SZ.pool, 10);
}
const zArea = cc => SZ.area[cc] ??= countryGeom(SZ.D, cc, .002, 3);

function nextSize() {
  SZ.idx++;
  if (SZ.idx >= Math.min(zLimit(), SZ.list.length)) { endSize(); return; }
  const b = SZ.list[SZ.idx % SZ.list.length], gb = zArea(b);
  // опорная страна: известная, и размеры не отличаются больше чем в 40 раз (на Экстриме — в 4)
  const maxR = { kids: 40, easy: 30, normal: 20, hard: 10, extreme: 4 }[SZ.diff] || 20;
  const minR = SZ.diff === 'kids' ? 1.6 : 1.05;
  let refs = SZ.refs.filter(a => a !== b && zArea(a)).filter(a => { const r = Math.max(zArea(a).area, gb.area) / Math.min(zArea(a).area, gb.area); return r < maxR && r > minR; });
  if (!refs.length) refs = SZ.refs.filter(a => a !== b && zArea(a));
  const a = rnd(refs), ga = zArea(a);
  const rot = SZ.diff === 'hard' || SZ.diff === 'extreme' ? (Math.random() * 300 + 30) * (Math.random() < .5 ? 1 : -1) : 0;
  SZ.cur = { a, b, ga, gb, ratio: gb.area / ga.area, rot };
  SZ.locked = false;
  $('#zProg').textContent = `${SZ.idx + 1} / ${isFinite(zLimit()) ? Math.min(zLimit(), SZ.list.length) : '∞'}`;
  $('#zScore').textContent = fmtInt(SZ.score);
  $('#zAsk').textContent = 'Растяни вторую страну до её настоящего размера';
  $('#zA').textContent = countryName(a); $('#zB').textContent = countryName(b);
  // старт — случайный неверный размер
  let t0; do { t0 = (Math.random() * 2.4 - 1.2) + Math.log10(SZ.cur.ratio) * .2; } while (Math.abs(t0 - Math.log10(SZ.cur.ratio)) < .3);
  $('#zRange').value = Math.round(Math.max(-2.4, Math.min(2.4, t0)) * 1000);
  $('#zRes').hidden = true; $('#zNext').hidden = true; $('#zGo').hidden = false; $('#zCtl').hidden = false;
  drawSize();
}

function drawSize(reveal) {
  const z = SZ.cur; if (!z) return;
  const g = 10 ** (+$('#zRange').value / 1000);      // твоя оценка: во сколько раз Б больше А
  const sB = Math.sqrt(g / z.ratio);                  // во сколько раз увеличить настоящую Б
  const rotP = (p, c) => { if (!z.rot) return p; const t = z.rot * Math.PI / 180, x = p[0] - c[0], y = p[1] - c[1]; return [c[0] + x * Math.cos(t) - y * Math.sin(t), c[1] + x * Math.sin(t) + y * Math.cos(t)]; };
  const ca = [(z.ga.box[0] + z.ga.box[2]) / 2, (z.ga.box[1] + z.ga.box[3]) / 2], cb = [(z.gb.box[0] + z.gb.box[2]) / 2, (z.gb.box[1] + z.gb.box[3]) / 2];
  const wa = z.ga.box[2] - z.ga.box[0], ha = z.ga.box[3] - z.ga.box[1];
  const rb = Math.max(z.gb.box[2] - z.gb.box[0], z.gb.box[3] - z.gb.box[1]) * (z.rot ? .75 : .5);
  const half = (s) => [z.rot ? rb * s : (z.gb.box[2] - z.gb.box[0]) / 2 * s, z.rot ? rb * s : (z.gb.box[3] - z.gb.box[1]) / 2 * s];
  const hb = half(sB), ht = half(1);
  const hbx = reveal ? Math.max(hb[0], ht[0]) : hb[0], hby = reveal ? Math.max(hb[1], ht[1]) : hb[1];
  const svg = $('#zSvg');
  // общий масштаб: на широком экране А слева, Б справа; на узком (телефон) — А сверху, Б снизу
  const tall = svg.clientWidth && svg.clientWidth < svg.clientHeight * 1.15;
  let W, H, fa, fb;
  if (!tall) {
    const gap = Math.max(wa, hbx * 2) * .12;
    W = wa + gap + hbx * 2; H = Math.max(ha, hby * 2);
    const ax = wa / 2, bx = wa + gap + hbx;
    fa = p => [p[0] - ca[0] + ax, p[1] - ca[1] + H / 2];
    fb = s => p => { const q = rotP(p, cb); return [(q[0] - cb[0]) * s + bx, (q[1] - cb[1]) * s + H / 2]; };
  } else {
    const gap = Math.max(ha, hby * 2) * .12;
    W = Math.max(wa, hbx * 2); H = ha + gap + hby * 2;
    const ay = ha / 2, by = ha + gap + hby;
    fa = p => [p[0] - ca[0] + W / 2, p[1] - ca[1] + ay];
    fb = s => p => { const q = rotP(p, cb); return [(q[0] - cb[0]) * s + W / 2, (q[1] - cb[1]) * s + by]; };
  }
  const pad = Math.max(W, H) * .04;
  svg.setAttribute('viewBox', `${-pad} ${-pad} ${W + 2 * pad} ${H + 2 * pad}`);
  svg.innerHTML = `<path class="za" d="${geomPath(z.ga.parts, fa)}"/><path class="zb" d="${geomPath(z.gb.parts, fb(sB))}"/>`
    + (reveal ? `<path class="zt" d="${geomPath(z.gb.parts, fb(1))}"/>` : '');
  const showNum = !['hard', 'extreme'].includes(SZ.diff) || reveal;
  $('#zRead').innerHTML = showNum ? `Твоя оценка: <b>${esc(countryName(z.b))}</b> ${esc(fmtRatio(g))}, чем ${esc(countryName(z.a))}` : 'Тяни ползунок или жми − и +';
}

function answerSize() {
  if (SZ.locked) return;
  SZ.locked = true;
  const z = SZ.cur, g = 10 ** (+$('#zRange').value / 1000);
  const err = Math.abs(Math.log10(g / z.ratio));     // 0.04 ≈ 10 %, 0.3 ≈ в 2 раза
  const t = answerTier(err, [.045, .1, .18, .3, .5]);
  const pts = Math.round(5000 * Math.max(0, 1 - err / .6) ** 1.3);
  SZ.score += pts;
  SZ.results.push({ ...z, g, err, pts, t });
  dzSeen(SZ.key, z.b);
  drawSize(true);
  $('#zGo').hidden = true; $('#zCtl').hidden = true; $('#zNext').hidden = false; $('#zRes').hidden = false;
  $('#zTier').textContent = t.t; $('#zTier').className = 'c-res-title ' + t.cls;
  $('#zSim').innerHTML = `На самом деле <b>${esc(countryName(z.b))}</b> ${esc(fmtRatio(z.ratio))}, чем ${esc(countryName(z.a))}. · +${fmtInt(pts)} очков`;
  $('#zFact').innerHTML = `${esc(countryName(z.a))} — ${fmtArea(z.ga.area)}, ${esc(countryName(z.b))} — ${fmtArea(z.gb.area)}. Пунктир — настоящий размер.`;
  $('#zRead').innerHTML = `Ты думал: ${esc(fmtRatio(g))}`;
  $('#zScore').textContent = fmtInt(SZ.score);
}

function endSize() {
  SZ.locked = true;
  $('#zPlay').hidden = true; $('#zEnd').hidden = false;
  const dn = (QDIFFS.find(d => d.id === SZ.diff) || QDIFFS[2]).name;
  $('#zEndSub').textContent = 'Размер страны · ' + dn;
  $('#zEndScore').textContent = fmtInt(SZ.score);
  const n = SZ.results.length, good = SZ.results.filter(r => r.t.i <= 1).length;
  $('#zEndVerdict').textContent = !n ? 'Ни одного ответа.' : `Точно или близко — ${good} из ${n}. ` + (good / n > .7 ? 'Глаз-алмаз!' : good / n > .4 ? 'Хорошее чувство масштаба.' : 'Карты обманчивы — попробуй ещё.');
  $('#zList').innerHTML = SZ.results.map(r => `<li><img src="${flagSrc(r.b)}" alt=""><span><b>${esc(countryName(r.b))}</b> и ${esc(countryName(r.a))} — ${esc(r.t.t)}<small>На самом деле ${esc(fmtRatio(r.ratio))}, ты думал: ${esc(fmtRatio(r.g))} · ${fmtInt(r.pts)} очков</small></span></li>`).join('');
}

$('#zRange').addEventListener('input', () => { if (!SZ.locked) drawSize(); });
$('#zMinus').addEventListener('click', () => { if (SZ.locked) return; $('#zRange').value = +$('#zRange').value - 40; drawSize(); });
$('#zPlus').addEventListener('click', () => { if (SZ.locked) return; $('#zRange').value = +$('#zRange').value + 40; drawSize(); });
$('#zGo').addEventListener('click', answerSize);
$('#zNext').addEventListener('click', nextSize);
$('#zAgain').addEventListener('click', startSize);
$('#zQuit').addEventListener('click', endSize);

/* ================== Сложность во время игры ================== */
// уже сыгранные задания оставляем, а дальше — задания новой сложности
function relist(list, idx, fresh, key = x => (x && x.id !== undefined ? x.id : x)) {
  const played = list.slice(0, Math.max(0, Math.min(idx + 1, list.length)));
  const seen = new Set(played.map(key));
  const rest = fresh.filter(x => !seen.has(key(x)));
  return played.concat(rest.length ? rest : fresh);
}
const LIVE_SCREENS = ['game', 'quiz', 'mq', 'lang', 'draw', 'size', 'facts', 'topq'];
const LIVE_REDIFF = {
  quiz: v => { Q.diff = v; quizRelist(); },
  mq: v => { MQ.diff = v; MQ.list = relist(MQ.list, MQ.idx, mqMakeList(new Set(MQ.list.slice(0, MQ.idx + 1).map(x => x.id)))); },
  lang: v => { LG.diff = v; LG.list = relist(LG.list, LG.idx, langMakeList()); },
  draw: v => { DR.diff = v; if (DR.D) DR.list = relist(DR.list, DR.idx, drawMakeList()); },
  size: v => { SZ.diff = v; if (SZ.D) SZ.list = relist(SZ.list, SZ.idx, sizeMakeList()); },
  facts: v => { FT.diff = v; ftMakePool(); const done = FT.list.slice(0, FT.pos), used = new Set(done.map(f => f.i)); FT.list = done.concat(shuffle(FT.pool.filter(f => !used.has(f.i)))); },
  topq: v => { TP.diff = v; TP.list = relist(TP.list, TP.idx, topMakeList()); },
};
function liveDiffShow(id) {
  const wrap = $('#liveDiffWrap'), sel = $('#liveDiff');
  const ok = id && LIVE_SCREENS.includes(id) && !(id === 'game' && (S.preset || S.mode === 'friend'));
  if (wrap.hidden !== !ok) wrap.hidden = !ok;   // без лишних изменений — иначе наблюдатель зациклится
  if (!ok) return;
  const pano = id === 'game';
  const list = pano ? DIFFS : QDIFFS, cur = pano ? cfg.diff : cfg.qDiff;
  if (sel.dataset.kind === (pano ? 'p' : 'q') && sel.value === cur) return;
  sel.dataset.kind = pano ? 'p' : 'q';
  sel.innerHTML = list.map(d => `<option value="${d.id}"${d.id === cur ? ' selected' : ''}>${esc(d.name)}</option>`).join('');
}
$('#liveDiff').addEventListener('change', e => {
  const id = probScreen(), v = e.target.value;
  if (id === 'game') { cfg.diff = v; LS.set('diff', v); }
  else { cfg.qDiff = v; LS.set('qDiff', v); try { LIVE_REDIFF[id] && LIVE_REDIFF[id](v); } catch (err) { console.error(err); } }
  const name = ((id === 'game' ? DIFFS : QDIFFS).find(d => d.id === v) || {}).name || v;
  toast(`Сложность «${name}» — со следующего ${id === 'game' ? 'раунда' : 'задания'}`);
  e.target.blur();
});

/* ================== Факты: три правды и ложь ================== */
const FT = { idx: -1, score: 0, results: [], cur: null, locked: true, sel: new Set() };
const ftLimit = () => cfg.unlimR ? Infinity : 10;
const FT_TOPIC = { c: 'Страны', t: 'Города', p: 'Места и природа' };

const FT_LEVELS = { kids: [0], easy: [0, 1], normal: [1, 2], hard: [2, 3], extreme: [3] };
const ftAll = () => FT.all || (FT.all = (window.FACTS || []).map((f, i) => ({ i, topic: f[0], t: f[1], f: f[2], lvl: f[3] ?? 1 })));
function ftMakePool() {
  const lv = FT_LEVELS[FT.diff] || [0, 1, 2, 3];
  const topic = ftAll().filter(f => FT.topic === 'all' || f.topic === FT.topic);
  let pool = topic.filter(f => lv.includes(f.lvl));
  // в узкой теме фактов нужной сложности может не хватить — добавляем соседние уровни
  for (let d = 1; pool.length < 12 && d <= 3; d++) pool = pool.concat(topic.filter(f => !pool.includes(f) && lv.some(l => Math.abs(f.lvl - l) === d)));
  FT.pool = pool;
  FT.key = 'factSeen_' + FT.topic + '_' + FT.diff;
}
function startFacts() {
  FT.set = cfg.factSet; FT.pick = cfg.factPick; FT.topic = cfg.factTopic; FT.diff = cfg.qDiff;
  ftMakePool();
  // порядок фактов без повторов, пока не пройдёшь все
  FT.list = dzPick(FT.key, FT.pool.map(f => f.i), 4 * 10).map(i => ftAll()[i]);
  FT.pos = 0; FT.idx = -1; FT.score = 0; FT.results = [];
  show('facts');
  $('#fEnd').hidden = true; $('#fPlay').hidden = false;
  nextFacts();
}

function nextFacts() {
  FT.idx++;
  if (FT.idx >= ftLimit()) { endFacts(); return; }
  if (FT.pos + 4 > FT.list.length) { FT.list = shuffle(FT.pool.slice()); FT.pos = 0; }
  const four = FT.list.slice(FT.pos, FT.pos + 4); FT.pos += 4;
  // одно «особенное» утверждение: при t3 — ложь среди правд, при l3 — правда среди лжи
  const odd = Math.floor(Math.random() * 4);
  const items = four.map((f, k) => {
    const truth = FT.set === 't3' ? k !== odd : k === odd;
    return { ...f, truth, text: truth ? f.t : f.f };
  });
  // что игрок должен отметить
  const want = FT.pick === 'one' ? [odd] : [0, 1, 2, 3].filter(k => k !== odd);
  FT.cur = { items, want, odd };
  FT.sel = new Set(); FT.locked = false;
  $('#fProg').textContent = `${FT.idx + 1} / ${isFinite(ftLimit()) ? ftLimit() : '∞'}`;
  $('#fScore').textContent = fmtInt(FT.score);
  $('#fKind').textContent = FT.set === 't3' ? '3 правды и 1 ложь' : '3 лжи и 1 правда';
  $('#fAsk').textContent = FT.pick === 'one'
    ? (FT.set === 't3' ? 'Какое утверждение — ложь?' : 'Какое утверждение — правда?')
    : (FT.set === 't3' ? 'Отметь все три правды' : 'Отметь все три лжи');
  $('#fOpts').innerHTML = items.map((it, k) => `<button class="q-opt f-opt" type="button" data-k="${k}"><span class="f-txt">${esc(it.text)}</span></button>`).join('');
  $('#fRes').hidden = true; $('#fNext').hidden = true;
  $('#fGo').hidden = FT.pick !== 'three'; $('#fGo').disabled = true; $('#fGo').textContent = 'Проверить';
}

function pickFact(k) {
  if (FT.locked) return;
  if (FT.pick === 'one') { FT.sel = new Set([k]); answerFacts(); return; }
  if (FT.sel.has(k)) FT.sel.delete(k); else if (FT.sel.size < 3) FT.sel.add(k);
  $$('#fOpts .f-opt').forEach(b => b.classList.toggle('sel', FT.sel.has(+b.dataset.k)));
  $('#fGo').disabled = FT.sel.size !== 3;
  $('#fGo').textContent = FT.sel.size === 3 ? 'Проверить' : `Выбрано ${FT.sel.size} из 3`;
}

function answerFacts() {
  if (FT.locked) return;
  FT.locked = true;
  const c = FT.cur, good = [...FT.sel].filter(k => c.want.includes(k)).length;
  const ok = good === c.want.length;
  const pts = ok ? 1000 : FT.pick === 'three' && good === 2 ? 300 : 0;
  FT.score += pts;
  FT.results.push({ c, ok, good, pts });
  c.items.forEach(it => dzSeen(FT.key, it.i));
  $$('#fOpts .f-opt').forEach(b => {
    const k = +b.dataset.k, it = c.items[k], mine = FT.sel.has(k), need = c.want.includes(k);
    b.disabled = true; b.classList.remove('sel');
    b.classList.add(it.truth ? 'is-true' : 'is-false');
    if (mine) b.classList.add(need ? 'right' : 'wrong');
    else if (need) b.classList.add('missed');
    b.insertAdjacentHTML('afterbegin', `<span class="f-tag">${it.truth ? 'Правда' : 'Ложь'}</span>`);
    if (!it.truth) b.insertAdjacentHTML('beforeend', `<small class="f-real">✅ А правда такая: ${esc(it.t)}</small>`);
  });
  $('#fTier').textContent = ok ? 'Верно!' : pts ? 'Почти!' : 'Не верно';
  $('#fTier').className = 'c-res-title ' + (ok ? 'ok' : pts ? 'near' : 'bad');
  $('#fSim').innerHTML = (FT.pick === 'three' ? `Угадано ${good} из 3 · ` : '') + `+${fmtInt(pts)} очков`;
  $('#fRes').hidden = false; $('#fGo').hidden = true; $('#fNext').hidden = false;
  $('#fScore').textContent = fmtInt(FT.score);
  if (typeof sfx === 'function') sfx(ok ? 'ok' : 'bad');
}

function endFacts() {
  FT.locked = true;
  $('#fPlay').hidden = true; $('#fEnd').hidden = false;
  $('#fEndSub').textContent = 'Факты · ' + (FT.set === 't3' ? '3 правды и 1 ложь' : '3 лжи и 1 правда') + (FT.topic !== 'all' ? ' · ' + FT_TOPIC[FT.topic] : '') + ' · ' + ((QDIFFS.find(d => d.id === FT.diff) || {}).name || '');
  $('#fEndScore').textContent = fmtInt(FT.score);
  const n = FT.results.length, good = FT.results.filter(r => r.ok).length;
  $('#fEndVerdict').textContent = !n ? 'Ни одного ответа.' : `Верно — ${good} из ${n}. ` + (good / n > .8 ? 'Тебя не обманешь!' : good / n > .5 ? 'Хорошо разбираешься в мире.' : 'Мир полон сюрпризов — попробуй ещё.');
  // в итоге — все ложные утверждения, которые попадались, с правдой
  $('#fList').innerHTML = FT.results.map((r, i) => {
    const lies = r.c.items.filter(it => !it.truth);
    return `<li><span><b>${i + 1}. ${r.ok ? '✅ Верно' : r.pts ? '🟡 Почти' : '❌ Не верно'}</b> · ${fmtInt(r.pts)} очков`
      + lies.map(it => `<small>❌ ${esc(it.f)}<br>✅ ${esc(it.t)}</small>`).join('') + '</span></li>';
  }).join('');
}

$('#fOpts').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) pickFact(+b.dataset.k); });
$('#fGo').addEventListener('click', answerFacts);
$('#fNext').addEventListener('click', nextFacts);
$('#fAgain').addEventListener('click', startFacts);
$('#fQuit').addEventListener('click', endFacts);

/* ================== Топ: назови всех из топа ================== */
const TP = { idx: -1, score: 0, results: [], cur: null, locked: true, diff: 'normal' };
const TP_LEVELS = { kids: [0], easy: [0, 1], normal: [1, 2], hard: [2, 3], extreme: [3, 4] };
const tpLimit = () => cfg.unlimR ? Infinity : 5;
// топ можно задать прямо срезом скрытого списка: { list, from, to }
const tpAll = () => TP.all || (TP.all = (window.TOPS || []).map((x, i) => {
  const L = x.list && (window.TOP_LISTS || {})[x.list];
  const items = x.items || (L ? L.slice((x.from || 1) - 1, x.to) : []);
  return { ...x, items, id: i };
}).filter(x => x.items.length));
function topMakeList() {
  const lv = TP_LEVELS[TP.diff] || [0, 1, 2, 3, 4];
  let pool = tpAll().filter(x => lv.includes(x.lvl));
  if (pool.length < 3) pool = tpAll();
  TP.key = 'topSeen_' + TP.diff;
  return dzPick(TP.key, pool.map(x => x.id), 5).map(i => tpAll()[i]);
}
// все допустимые написания ответа
function topNames(t, it) {
  const [a, , ...extra] = it;
  let list;
  if (t === 'c') {
    list = [countryName(a), ...(T.aliases[a] || [])];
    try { list.push(new Intl.DisplayNames(['ru'], { type: 'region' }).of(a.toUpperCase())); } catch (e) { /* нет Intl */ }
  } else if (t === 'cap') {
    const cap = C.capitals[a]; list = [cap, ...(T.aliases[cap] || [])];
  } else list = a.split('|');
  return list.concat(t === 'city' ? extra.slice(1) : extra).filter(Boolean);
}
const topLabel = (t, it) => it.find(v => typeof v === 'string' && v[0] === '=')?.slice(1) || (t === 'c' ? countryName(it[0]) : t === 'cap' ? C.capitals[it[0]] : it[0].split('|')[0]);
const topFlag = (t, it) => t === 'city' ? it[2] : it[0];
function topMatch(text, t, it) {
  const v = norm(text); if (!v) return false;
  return topNames(t, it).some(a => { const n = norm(a); if (n === v) return true; const d = lev(v, n); return (n.length > 5 && d <= 1) || (n.length > 9 && d <= 2); });
}

function startTop() {
  TP.diff = cfg.qDiff;
  TP.list = topMakeList();
  TP.idx = -1; TP.score = 0; TP.results = [];
  show('topq');
  $('#tEnd').hidden = true; $('#tPlay').hidden = false;
  nextTop();
}

function nextTop() {
  TP.idx++;
  if (TP.idx >= Math.min(tpLimit(), isFinite(tpLimit()) ? TP.list.length : Infinity)) { endTop(); return; }
  const x = TP.cur = TP.list[TP.idx % TP.list.length];
  TP.locked = false; TP.mode = cfg.topMode;
  TP.found = new Map();       // место → что ответил игрок
  TP.half = new Set();        // «по местам»: страна есть в топе, но не на этом месте
  TP.slot = 0; TP.lastInp = null; TP.lives = 3; TP.tried = new Set();
  $('#tProg').textContent = `${TP.idx + 1} / ${isFinite(tpLimit()) ? Math.min(tpLimit(), TP.list.length) : '∞'}`;
  $('#tScore').textContent = fmtInt(TP.score);
  $('#tTitle').textContent = x.q;
  const what = x.t === 'c' ? 'страну' : x.t === 'cap' ? 'столицу' : 'город';
  const n = x.items.length;
  $('#tHow').textContent = TP.mode === 'place' ? `Впиши, кто на каком месте, — в любое окошко. Каждый ответ проверяется сразу.`
    : TP.mode === 'any' ? `Пиши любую ${what} из топа — игра скажет, на каком она месте. Ошибиться можно 3 раза.`
    : `Впиши все ${n} — в любом порядке, потом нажми «Проверить».`;
  $('#tAnyRow').hidden = TP.mode !== 'any';
  $('#tLives').hidden = TP.mode !== 'any';
  $('#tSay').textContent = ''; $('#tSay').className = 't-say';
  const ph = TP.mode === 'any' ? '' : '';
  $('#tSlots').classList.toggle('ranked', TP.mode !== 'all');
  $('#tSlots').innerHTML = x.items.map((_, i) => TP.mode === 'any'
    ? `<div class="t-slot t-fixed" data-i="${i}"><span class="t-n">${(x.from || 1) + i}</span><span class="t-val">?</span><b class="t-mark"></b></div>`
    : `<label class="t-slot" data-i="${i}"><span class="t-n">${TP.mode === 'all' ? i + 1 : (x.from || 1) + i}</span><input type="text" autocomplete="off" autocapitalize="sentences" spellcheck="false" data-i="${i}" aria-label="${TP.mode === 'place' ? 'Место ' + ((x.from || 1) + i) : 'Ответ ' + (i + 1)}"${ph}><b class="t-mark"></b></label>`).join('');
  $('#tRes').hidden = true; $('#tNext').hidden = true; $('#tGo').hidden = false; $('#tGiveUp').hidden = false;
  $('#tGo').textContent = TP.mode === 'all' ? 'Проверить всё' : 'Проверить';
  $('#tGiveUp').textContent = TP.mode === 'place' ? 'Не знаю' : TP.mode === 'any' ? 'Сдаюсь' : 'Не знаю больше';
  topLives();
  $('#tAny').value = ''; $('#tAny').disabled = false;
  setTimeout(() => { const f = TP.mode === 'any' ? $('#tAny') : $('#tSlots input'); if (f && !matchMedia('(pointer: coarse)').matches) f.focus(); }, 50);
}
const topLives = () => { $('#tLives').textContent = '❤'.repeat(TP.lives) + '🤍'.repeat(3 - TP.lives); };
const topIdx = (v, skip) => TP.cur.items.findIndex((it, j) => !(skip && skip.has(j)) && topMatch(v, TP.cur.t, it));
const topSay = (html, cls) => { const el = $('#tSay'); el.innerHTML = html; el.className = 't-say ' + (cls || ''); };
const slotEl = i => $(`#tSlots .t-slot[data-i="${i}"]`);
const rankOf = k => (TP.cur.from || 1) + k;
const ordinal = k => `${rankOf(k)}-м месте`;
// скрытый расширенный список (до 30 мест): где на самом деле страна, которой нет в топе
function topExt(v) {
  const x = TP.cur, L = x.list && (window.TOP_LISTS || {})[x.list];
  if (!L) return null;
  const a = x.from || 1, b = a + x.items.length - 1;
  for (let i = 0; i < L.length; i++) {
    const rank = i + 1;
    if (rank >= a && rank <= b) continue;
    if (topMatch(v, x.t, L[i])) return { rank, it: L[i] };
  }
  return null;
}
const extText = e => `${esc(topLabel(TP.cur.t, e.it))} не в этом топе — ${String(e.it[1]).startsWith('≈') ? 'она примерно на' : 'она на'} ${e.rank}-м месте (${esc(e.it[1])})`;

// «по местам»: проверяем текущее место и переходим к следующему
function topCheckPlace(skip) {
  const x = TP.cur;
  // проверяем место, где стоит курсор (или первое ещё не проверенное)
  const open = $$('#tSlots input').filter(el => !el.disabled);
  if (!open.length) { topFinish(); return; }
  const act = document.activeElement, focused = open.includes(act) ? act : open.includes(TP.lastInp) ? TP.lastInp : open[0];
  const i = +focused.dataset.i, sl = slotEl(i), inp = focused, mark = sl.querySelector('.t-mark');
  const v = skip ? '' : inp.value.trim();
  if (!skip && !v) { inp.focus(); return; }
  inp.disabled = true;
  if (skip) { sl.classList.add('empty'); mark.textContent = 'пропущено'; topSay(''); }
  else if (topMatch(v, x.t, x.items[i])) { TP.found.set(i, v); sl.classList.add('ok'); mark.textContent = `Верно! · ${x.items[i][1]}`; topSay(`✅ ${esc(topLabel(x.t, x.items[i]))} — действительно на ${ordinal(i)}`, 'ok'); }
  else {
    const k = topIdx(v);
    if (k >= 0) { TP.half.add(i); sl.classList.add('half'); mark.textContent = `есть в топе, но на ${ordinal(k)}`; topSay(`🟡 ${esc(topLabel(x.t, x.items[k]))} — в топе, но на ${ordinal(k)}. Половина очков.`, 'half'); }
    else { const e = topExt(v); sl.classList.add('bad'); mark.textContent = e ? `не в топе · на ${e.rank}-м месте` : 'нет в топе'; topSay(e ? `❌ ${extText(e)}` : `❌ «${esc(v)}» нет в этом топе`, 'bad'); }
  }
  TP.slot++;
  const left = $$('#tSlots input').filter(el => !el.disabled);
  if (!left.length) { topFinish(); return; }
  // дальше — следующее непроверенное место после этого
  const nx = left.find(el => +el.dataset.i > i) || left[0];
  TP.lastInp = nx; nx.focus();
}

// «любые»: игра говорит, на каком месте
function topCheckAny() {
  const x = TP.cur, inp = $('#tAny'), v = inp.value.trim();
  if (!v) { inp.focus(); return; }
  inp.value = ''; inp.focus();
  const k = topIdx(v);
  if (k >= 0 && TP.found.has(k)) { topSay(`Это уже есть — ${esc(topLabel(x.t, x.items[k]))} на ${ordinal(k)}`, 'half'); return; }
  if (k >= 0) {
    TP.found.set(k, v);
    const sl = slotEl(k); sl.classList.add('ok');
    sl.querySelector('.t-val').innerHTML = `<img src="${flagSrc(topFlag(x.t, x.items[k]))}" alt=""> ${esc(topLabel(x.t, x.items[k]))}`;
    sl.querySelector('.t-mark').textContent = x.items[k][1];
    topSay(`✅ ${esc(topLabel(x.t, x.items[k]))} — на ${ordinal(k)}!`, 'ok');
    if (TP.found.size === x.items.length) topFinish();
    return;
  }
  const key = norm(v);
  const e = topExt(v);
  if (TP.tried.has(key)) { topSay(`«${esc(v)}» уже пробовал — ` + (e ? `на ${e.rank}-м месте, не в топе` : 'этого нет в топе'), 'bad'); return; }
  TP.tried.add(key); TP.lives--; topLives();
  topSay(e ? `❌ ${extText(e)}` : `❌ «${esc(v)}» нет в этом топе`, 'bad');
  if (TP.lives <= 0) topFinish();
}

// «все сразу» — как раньше
function topCheckAll() {
  const x = TP.cur, used = new Set();
  $$('#tSlots .t-slot').forEach(sl => {
    const inp = sl.querySelector('input'), mark = sl.querySelector('.t-mark'), v = inp.value.trim();
    inp.disabled = true;
    if (!v) { sl.classList.add('empty'); return; }
    const k = topIdx(v, used);
    if (k >= 0) { used.add(k); TP.found.set(k, v); sl.classList.add('ok'); mark.textContent = `№${rankOf(k)} · ${x.items[k][1]}`; }
    else { const e = topIdx(v) >= 0 ? null : topExt(v); sl.classList.add('bad'); mark.textContent = topIdx(v) >= 0 ? 'уже было' : e ? `не в топе · на ${e.rank}-м месте` : 'нет в топе'; }
  });
  topFinish();
}

function answerTop(giveUp) {
  if (TP.locked) return;
  if (TP.mode === 'place') { if (giveUp === true) topCheckPlace(true); else topCheckPlace(false); return; }
  if (TP.mode === 'any') { if (giveUp === true) topFinish(); else topCheckAny(); return; }
  topCheckAll();
}

function topFinish() {
  if (TP.locked) return;
  TP.locked = true;
  const x = TP.cur, n = x.items.length, got = TP.found.size, half = TP.half.size;
  $$('#tSlots input, #tAny').forEach(i => { i.disabled = true; });
  const pts = Math.round(5000 * (got + half / 2) / n);
  TP.score += pts;
  TP.results.push({ x, found: got, half, n, pts });
  dzSeen(TP.key, x.id);
  const share = (got + half / 2) / n;
  $('#tTier').textContent = got === n ? 'Весь топ!' : share >= .6 ? 'Отлично!' : share > 0 ? 'Неплохо' : 'Мимо';
  $('#tTier').className = 'c-res-title ' + (got === n ? 'ok' : share >= .6 ? 'near' : share > 0 ? 'far' : 'bad');
  $('#tSim').innerHTML = `Угадано <b>${got} из ${n}</b>${half ? ` и ещё ${half} не на своём месте` : ''} · +${fmtInt(pts)} очков`;
  $('#tList').innerHTML = x.items.map((it, k) => `<li class="${TP.found.has(k) ? 'hit' : ''}"><span class="t-rank">${rankOf(k)}</span><img src="${flagSrc(topFlag(x.t, it))}" alt=""><b>${esc(topLabel(x.t, it))}</b><small>${esc(it[1])}</small></li>`).join('');
  $('#tRes').hidden = false; $('#tGo').hidden = true; $('#tGiveUp').hidden = true; $('#tNext').hidden = false;
  $('#tAnyRow').hidden = true;
  $('#tScore').textContent = fmtInt(TP.score);
  if (typeof sfx === 'function') sfx(share >= .6 ? 'ok' : share > 0 ? 'mid' : 'bad');
}

function endTop() {
  TP.locked = true;
  $('#tPlay').hidden = true; $('#tEnd').hidden = false;
  $('#tEndSub').textContent = 'Топ · ' + ((QDIFFS.find(d => d.id === TP.diff) || {}).name || '');
  $('#tEndScore').textContent = fmtInt(TP.score);
  const all = TP.results.reduce((a, r) => a + r.n, 0), got = TP.results.reduce((a, r) => a + r.found, 0);
  $('#tEndVerdict').textContent = !TP.results.length ? 'Ни одного топа.' : `Угадано ${got} из ${all}. ` + (got / all > .8 ? 'Ходячий справочник!' : got / all > .5 ? 'Отлично знаешь мир.' : 'Теперь ты знаешь чуть больше — попробуй ещё.');
  $('#tEndList').innerHTML = TP.results.map(r => `<li><span><b>${esc(r.x.q)}</b><small>Угадано ${r.found} из ${r.n}${r.half ? `, ещё ${r.half} не на своём месте` : ''} · ${fmtInt(r.pts)} очков</small></span></li>`).join('');
}

$('#tSlots').addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !e.target.matches('input')) return;
  e.preventDefault();
  if (TP.mode === 'place') { answerTop(); return; }
  const all = $$('#tSlots input'), i = all.indexOf(e.target);
  if (i < all.length - 1) all[i + 1].focus(); else $('#tGo').focus();
});
$('#tSlots').addEventListener('focusin', e => { if (e.target.matches('input')) TP.lastInp = e.target; });
$('#tAny').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); answerTop(); } });
$('#tGo').addEventListener('click', () => answerTop());
$('#tGiveUp').addEventListener('click', () => answerTop(true));
$('#tNext').addEventListener('click', nextTop);
$('#tAgain').addEventListener('click', startTop);
$('#tQuit').addEventListener('click', () => { if (!TP.locked) topFinish(); endTop(); });

/* ================== Все флаги ================== */
const FA_CONTS = ['Европа', 'Азия', 'Африка', 'Северная Америка', 'Южная Америка', 'Океания'];
const FA = { list: [], done: new Set(), hints: 0, sel: null, timer: 0, end: 0, start: 0, over: true, hinted: {} };
const faAll = () => dzCountries();
const faSetOf = conts => conts.includes('world') ? faAll() : faAll().filter(cc => C.region(cc).some(r => conts.includes(r)));
function renderFaSetup() {
  const w = cfg.faConts.includes('world');
  $('#faConts').innerHTML = [['world', 'Весь мир'], ...FA_CONTS.map(c => [c, c])].map(([v, t]) => {
    const n = faSetOf([v]).length;
    return `<label><input type="checkbox" value="${esc(v)}" ${(v === 'world' ? w : !w && cfg.faConts.includes(v)) ? 'checked' : ''}><span>${esc(t)} <small>${n}</small></span></label>`;
  }).join('');
  const n = faSetOf(cfg.faConts).length;
  $('#faCount').textContent = `${S.mode === 'capall' ? 'Стран' : 'Флагов'}: ${n} · подсказок: ${faHintCount(n)}`;
  $('#faMin').value = cfg.faMin;
}
const faHintCount = n => Math.max(3, Math.ceil(n / 12));
$('#faConts').addEventListener('change', e => {
  const v = e.target.value;
  let list = cfg.faConts.filter(x => x !== 'world');
  if (v === 'world') list = e.target.checked ? ['world'] : [];
  else list = e.target.checked ? [...new Set([...list, v])] : list.filter(x => x !== v);
  if (list.length === FA_CONTS.length) list = ['world'];
  if (!list.length) list = ['world'];
  cfg.faConts = list; LS.set('faConts', list); renderFaSetup();
});
$('#faMin').addEventListener('change', e => { cfg.faMin = Math.min(120, Math.max(4, Math.round(+e.target.value) || 15)); e.target.value = cfg.faMin; LS.set('faMin', cfg.faMin); });
const faAnswers = cc => {
  const list = [countryName(cc), ...(T.aliases[cc] || [])];
  try { list.push(new Intl.DisplayNames(['ru'], { type: 'region' }).of(cc.toUpperCase())); } catch (e) { /* нет Intl */ }
  return list.map(norm).filter(Boolean);
};
const faCap = () => FA.what === 'capital';
const faWord = cc => faCap() ? C.capitals[cc] : countryName(cc);
const capAnswers = cc => [C.capitals[cc], ...(T.aliases[C.capitals[cc]] || [])].map(norm).filter(Boolean);
function startFA() {
  FA.what = S.mode === 'capall' ? 'capital' : 'flag';
  const conts = cfg.faConts.includes('world') ? ['world'] : cfg.faConts;
  FA.conts = conts;
  FA.list = faSetOf(conts);
  FA.ans = Object.fromEntries(FA.list.map(cc => [cc, faCap() ? capAnswers(cc) : faAnswers(cc)]));
  FA.done = new Set(); FA.hinted = {}; FA.sel = null; FA.over = false;
  FA.hints = faHintCount(FA.list.length);
  FA.start = Date.now();
  FA.end = cfg.unlimT ? 0 : FA.start + cfg.faMin * 60000;
  // группы по частям света, внутри — по алфавиту не подсказываем: перемешиваем
  const groups = conts.includes('world') || conts.length > 1
    ? FA_CONTS.filter(c => conts.includes('world') || conts.includes(c)).map(c => [c, FA.list.filter(cc => C.region(cc)[0] === c || (C.region(cc).includes(c) && !(conts.includes('world') || conts.includes(C.region(cc)[0]))))])
    : [[conts[0], FA.list]];
  $('#faGrid').innerHTML = groups.filter(g => g[1].length).map(([name, list]) => `<h3 class="fa-h">${esc(name)} <small>${list.length}</small></h3><div class="fa-grid">` +
    shuffle(list).map(cc => faCap()
      ? `<div class="fa-card cap" data-cc="${cc}"><img src="${flagSrc(cc)}" alt="" loading="lazy"><b class="fa-cn">${esc(countryName(cc))}</b><input class="fa-ci" type="text" placeholder="Столица" aria-label="Столица: ${esc(countryName(cc))}" spellcheck="false" autocomplete="off" autocapitalize="off" enterkeyhint="next"><span class="fa-name"></span></div>`
      : `<button class="fa-card" type="button" data-cc="${cc}"><img src="${flagSrc(cc)}" alt="" loading="lazy"><span class="fa-name">?</span></button>`).join('') + '</div>').join('');
  $('#fa').classList.toggle('capm', faCap());
  $('#faForm').hidden = faCap();
  $('#faHintRow [data-h=cap]').textContent = faCap() ? 'Первые 3 буквы' : 'Столица';
  $('#faEnd').hidden = true; $('#faBar').hidden = false;
  $('#faIn').value = ''; $('#faIn').disabled = false; $('#faMsg').textContent = '';
  faStatus(); faHintUi();
  show('fa');
  setTimeout(() => (faCap() ? $('#faGrid .fa-ci') : $('#faIn')).focus({ preventScroll: true }), 50);
  clearInterval(FA.timer);
  FA.timer = setInterval(faTick, 250); faTick();
}
function faTick() {
  const el = $('#faTime');
  if (!FA.end) { el.textContent = fmtTime(Math.floor((Date.now() - FA.start) / 1000)); return; }
  const left = Math.max(0, (FA.end - Date.now()) / 1000);
  el.textContent = fmtTime(Math.ceil(left));
  el.classList.toggle('low', left <= 30);
  if (left <= 0) endFA(true);
}
function faStatus() {
  $('#faScore').textContent = `${FA.done.size} / ${FA.list.length}`;
  $('#faHints').textContent = FA.hints;
}
const faCard = cc => $(`#faGrid [data-cc="${cc}"]`);
function faMark(cc) {
  if (!FA.over) sfx('ok');
  FA.done.add(cc);
  const b = faCard(cc);
  b.classList.add('ok'); b.classList.remove('sel', 'hinted');
  b.querySelector('.fa-name').textContent = faWord(cc);
  const ci = b.querySelector('.fa-ci');
  if (ci) { ci.value = faWord(cc); ci.disabled = true; }
  if (FA.sel === cc) { FA.sel = null; faHintUi(); }
  faStatus();
  if (FA.done.size === FA.list.length) endFA(false);
}
// ввод: точное совпадение засчитываем сразу, но если это начало другого названия («Нигер» → «Нигерия»), ждём Enter или паузу
let faWait = 0;
function faCheck(final) {
  clearTimeout(faWait);
  if (FA.over) return;
  const t = norm($('#faIn').value);
  if (!t) return;
  const left = FA.list.filter(cc => !FA.done.has(cc));
  let hit = left.find(cc => FA.ans[cc].includes(t));
  if (!hit && final) hit = left.find(cc => FA.ans[cc].some(n => (n.length > 5 && lev(t, n) <= 1) || (n.length > 9 && lev(t, n) <= 2)));
  if (!hit) {
    if (final) {
      const already = [...FA.done].find(cc => FA.ans[cc].includes(t));
      const outside = !already && faAll().find(cc => !FA.list.includes(cc) && faAnswers(cc).includes(t));
      faFlash(already ? `${countryName(already)} — уже есть!` : outside ? `${countryName(outside)} — не из этой части света` : 'Такой страны нет среди оставшихся', 'bad');
    }
    return;
  }
  const longer = left.some(cc => cc !== hit && FA.ans[cc].some(n => n.length > t.length && n.startsWith(t)));
  if (longer && !final) { faWait = setTimeout(() => faCheck(true), 1100); return; }
  faMark(hit);
  faFlash(`✓ ${countryName(hit)}`, 'ok');
  $('#faIn').value = '';
}
function faFlash(text, cls) {
  const el = $('#faMsg');
  el.textContent = text; el.className = 'fa-msg ' + cls;
  clearTimeout(faFlash.t); faFlash.t = setTimeout(() => { el.textContent = ''; }, 1800);
}
function faHintUi() {
  const cc = FA.sel;
  $('#faHintRow').hidden = FA.over;
  $('#faSelTxt').innerHTML = cc ? `Выбран${faCap() ? 'а страна' : ' флаг'}: <img src="${flagSrc(cc)}" alt="">${faCap() ? ' ' + esc(countryName(cc)) : ''}` : faCap() ? 'Нажми на поле под флагом — и бери подсказку для этой столицы' : 'Нажми на флаг, чтобы взять подсказку';
  $$('#faHintRow [data-h]').forEach(b => { b.disabled = !cc || FA.hints <= 0 || (FA.hinted[cc] || []).includes(b.dataset.h); });
}
function faHint(kind) {
  const cc = FA.sel;
  if (!cc || FA.hints <= 0 || FA.over) return;
  FA.hints--;
  (FA.hinted[cc] = FA.hinted[cc] || []).push(kind);
  const name = faWord(cc);
  const nm = faCard(cc).querySelector('.fa-name');
  const old = nm.dataset.h ? nm.dataset.h + ' · ' : '';
  const add = kind === 'letter' ? name[0] + name.slice(1).replace(/[^\s-]/g, '·') : kind === 'cap' ? (faCap() ? name.slice(0, 3) + '…' : 'столица: ' + C.capitals[cc]) : 'букв: ' + name.replace(/[\s-]/g, '').length;
  nm.dataset.h = old + add; nm.textContent = nm.dataset.h;
  faCard(cc).classList.add('hinted');
  faStatus(); faHintUi();
  (faCap() ? faCard(cc).querySelector('.fa-ci') : $('#faIn')).focus({ preventScroll: true });
}
function endFA(timeUp) {
  if (FA.over) return;
  FA.over = true;
  sfx('end');
  clearInterval(FA.timer); clearTimeout(faWait);
  $('#faIn').disabled = true;
  FA.list.filter(cc => !FA.done.has(cc)).forEach(cc => {
    const b = faCard(cc); b.classList.add('miss'); b.querySelector('.fa-name').textContent = faWord(cc);
    const ci = b.querySelector('.fa-ci'); if (ci) ci.disabled = true;
  });
  $$('#faGrid .fa-card').forEach(b => b.classList.remove('sel'));
  const n = FA.done.size, all = FA.list.length, pct = Math.round(n / all * 100);
  const secs = Math.round((Date.now() - FA.start) / 1000);
  const key = (faCap() ? 'capBest_' : 'faBest_') + FA.conts.join('+');
  const best = LS.get(key, null);
  const better = !best || n > best.n || (n === best.n && secs < best.s);
  if (better) LS.set(key, { n, s: secs });
  $('#faEndTitle').textContent = n === all ? (faCap() ? 'Все столицы угаданы! 🎉' : 'Все флаги угаданы! 🎉') : timeUp ? 'Время вышло!' : 'Игра окончена';
  $('#faEndScore').textContent = `${n} из ${all}`;
  $('#faEndSub').textContent = `${pct}% · за ${fmtTime(secs)}` + (better ? ' · это твой рекорд' : best ? ` · рекорд: ${best.n} за ${fmtTime(best.s)}` : '')
    + (n < all ? (faCap() ? '. Неугаданные столицы подписаны красным — посмотри на них.' : '. Неугаданные флаги подписаны красным — посмотри на них.') : '');
  $('#faEnd').hidden = false; faHintUi();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
$('#faIn').addEventListener('input', () => faCheck(false));
$('#faForm').addEventListener('submit', e => { e.preventDefault(); faCheck(true); });
$('#faGrid').addEventListener('click', e => {
  const b = e.target.closest('.fa-card');
  if (!b || FA.over || FA.done.has(b.dataset.cc)) return;
  if (faCap()) { if (!e.target.closest('.fa-ci')) b.querySelector('.fa-ci').focus(); return; }
  $$('#faGrid .fa-card.sel').forEach(x => x.classList.remove('sel'));
  FA.sel = FA.sel === b.dataset.cc ? null : b.dataset.cc;
  if (FA.sel) b.classList.add('sel');
  faHintUi();
  $('#faIn').focus({ preventScroll: true });
});
// «Все столицы»: поле под каждым флагом
function faSelect(cc) {
  $$('#faGrid .fa-card.sel').forEach(x => x.classList.remove('sel'));
  FA.sel = cc;
  if (cc) faCard(cc).classList.add('sel');
  faHintUi();
}
function faNext(cc) {
  const ins = $$('#faGrid .fa-ci').filter(i => !i.disabled);
  if (!ins.length) return;
  const all = $$('#faGrid .fa-ci');
  const i = all.indexOf(faCard(cc).querySelector('.fa-ci'));
  const nx = all.slice(i + 1).find(x => !x.disabled) || ins[0];
  nx.focus({ preventScroll: true });
  nx.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
function faCapCheck(inp, final) {
  if (FA.over) return;
  const cc = inp.closest('.fa-card').dataset.cc;
  if (FA.done.has(cc)) return;
  const t = norm(inp.value);
  if (!t) { if (final) faNext(cc); return; }
  const ok = FA.ans[cc].includes(t) || (final && FA.ans[cc].some(n => (n.length > 5 && lev(t, n) <= 1) || (n.length > 9 && lev(t, n) <= 2)));
  if (ok) { faMark(cc); faNext(cc); return; }
  if (final) {
    const b = faCard(cc);
    b.classList.remove('wrong'); void b.offsetWidth; b.classList.add('wrong'); sfx('bad');
    const other = FA.list.find(c => c !== cc && FA.ans[c].includes(t)) || faAll().find(c => c !== cc && capAnswers(c).includes(t));
    b.querySelector('.fa-name').textContent = other ? `Это столица: ${countryName(other)}` : 'Не то — попробуй ещё';
    clearTimeout(b._t); b._t = setTimeout(() => { b.classList.remove('wrong'); if (!FA.done.has(cc) && !FA.over) b.querySelector('.fa-name').textContent = b.querySelector('.fa-name').dataset.h || ''; }, 1800);
  }
}
$('#faGrid').addEventListener('input', e => { if (e.target.classList.contains('fa-ci')) faCapCheck(e.target, false); });
$('#faGrid').addEventListener('keydown', e => { if (e.target.classList.contains('fa-ci') && e.key === 'Enter') { e.preventDefault(); faCapCheck(e.target, true); } });
$('#faGrid').addEventListener('focusin', e => { if (e.target.classList.contains('fa-ci')) faSelect(e.target.closest('.fa-card').dataset.cc); });
$('#faHintRow').addEventListener('click', e => { const b = e.target.closest('[data-h]'); if (b) faHint(b.dataset.h); });
$('#faGiveUp').addEventListener('click', () => endFA(false));
$('#faAgain').addEventListener('click', () => startFA());
document.addEventListener('fa-leave', () => { if (!FA.over) { clearInterval(FA.timer); clearTimeout(faWait); FA.over = true; } });

/* ================== Звуки ================== */
let sfxCtx = null, sfxLast = 0;
function sfx(type) {
  if (!LS.get('sound', true)) return;
  const now = performance.now();
  if (now - sfxLast < 70) return;
  sfxLast = now;
  try {
    sfxCtx = sfxCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (sfxCtx.state === 'suspended') sfxCtx.resume();
    const notes = { ok: [[660, 0, .1], [880, .09, .16]], mid: [[587, 0, .16]], bad: [[220, 0, .1], [175, .1, .2]],
      end: [[523, 0, .12], [659, .12, .12], [784, .24, .12], [1047, .36, .3]], click: [[1200, 0, .03]] }[type] || [];
    const t0 = sfxCtx.currentTime;
    for (const [f, at, dur] of notes) {
      const o = sfxCtx.createOscillator(), g = sfxCtx.createGain();
      o.type = type === 'bad' ? 'sawtooth' : 'triangle';
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t0 + at);
      g.gain.linearRampToValueAtTime(type === 'bad' ? .06 : .14, t0 + at + .015);
      g.gain.exponentialRampToValueAtTime(.0001, t0 + at + dur);
      o.connect(g).connect(sfxCtx.destination);
      o.start(t0 + at); o.stop(t0 + at + dur + .02);
    }
  } catch { /* звук недоступен */ }
}
const sfxPts = (pts, km) => sfx(km === 0 || pts >= 4000 ? 'ok' : pts >= 1500 ? 'mid' : 'bad');
function syncSoundBtn() {
  const on = LS.get('sound', true);
  $('#soundBtn').textContent = on ? '🔊' : '🔇';
  $('#soundBtn').title = on ? 'Звук включён — выключить' : 'Звук выключен — включить';
  $('#soundBtn').setAttribute('aria-pressed', String(on));
}
$('#soundBtn').addEventListener('click', () => { LS.set('sound', !LS.get('sound', true)); syncSoundBtn(); sfx('ok'); });
syncSoundBtn();

/* ================== Тёмная тема ================== */
function syncTheme() {
  const dark = LS.get('dark', false);
  document.documentElement.classList.toggle('dark', dark);
  $('#themeBtn').textContent = dark ? '☀️' : '🌙';
  $('#themeBtn').title = dark ? 'Светлая тема' : 'Тёмная тема';
}
$('#themeBtn').addEventListener('click', () => { LS.set('dark', !LS.get('dark', false)); syncTheme(); });
syncTheme();

/* ================== Энциклопедия ================== */
// Что игрок уже видел — навсегда (в отличие от mqSeen_, которые сбрасываются)
function encMark(kind, id) {
  const all = LS.get('encSeen', {});
  const list = all[kind] || (all[kind] = []);
  if (!list.includes(id)) { list.push(id); LS.set('encSeen', all); }
}
// перенос старого прогресса из mqSeen_/langSeen_
(() => {
  if (LS.get('encMigrated', false)) return;
  const all = LS.get('encSeen', {});
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      const m = k && k.match(/^gg_(mqSeen_|langSeen_)([a-z]+?)(paint|book|nat|typ)?_/);
      if (!m) continue;
      const kind = m[1] === 'langSeen_' ? 'lang' : m[2];
      const ids = JSON.parse(localStorage.getItem(k) || '[]');
      all[kind] = [...new Set([...(all[kind] || []), ...ids])];
    }
  } catch { /* нет хранилища */ }
  LS.set('encSeen', all); LS.set('encMigrated', true);
})();
const ENC_CATS = () => [
  ['lang', '🗣️ Языки', window.LANGS || [], langZones],
  ['fruit', '🍍 Фрукты', window.FRUITS || [], MQ_KINDS.fruit.zone],
  ['food', '🍽️ Еда', window.FOODS || [], MQ_KINDS.food.zone],
  ['sweet', '🍫 Сладости', window.SWEETS || [], MQ_KINDS.sweet.zone],
  ['people', '🧭 Народы', MQ_KINDS.people.data(), MQ_KINDS.people.zone],
  ['cloth', '👘 Одежда', window.CLOTHES || [], MQ_KINDS.cloth.zone],
  ['holiday', '🎉 Праздники', window.HOLIDAYS || [], MQ_KINDS.holiday.zone],
  ['animal', '🐾 Животные', window.ANIMALS || [], MQ_KINDS.animal.zone],
  ['dog', '🐕 Породы собак', window.DOGS || [], MQ_KINDS.dog.zone],
  ['beauty', '🏞️ Красивые места', window.BEAUTY || [], MQ_KINDS.beauty.zone],
  ['art', '🖼️ Картины', window.PAINTINGS || [], MQ_KINDS.art.zone],
  ['art', '📚 Книги', window.BOOKS || [], MQ_KINDS.art.zone],
  ['famous', '⭐ Знаменитые люди', window.FAMOUS || [], MQ_KINDS.famous.zone],
  ['instr', '🎻 Инструменты', window.INSTRUMENTS || [], MQ_KINDS.instr.zone],
  ['money', '💰 Деньги', window.MONEY || [], MQ_KINDS.money.zone],
  ['car', '🚗 Машины', window.CARS || [], MQ_KINDS.car.zone],
];
let encIndex = null;
async function buildEnc() {
  if (encIndex) return encIndex;
  let D = null;
  try { D = await loadCircData(); } catch { /* без карты — только по странам из данных */ }
  const byCc = {};
  const add = (cc, cat, it) => { ((byCc[cc] ||= {})[cat] ||= []).push(it); };
  ENC_CATS().forEach(([kind, label, list, zone], ci) => {
    for (const it of list) {
      let z; try { z = zone(it); } catch { continue; }
      const ccs = new Set(Object.entries(z.states).filter(([, w]) => w >= .5).map(e => e[0]));
      if (!ccs.size && D) for (const [la, lo] of z.areas || []) {
        const p = D.polys.find(p => pc(p) && K.inPoly(K.normLng(lo), la, p));
        if (p) ccs.add(pc(p));
      }
      ccs.forEach(cc => add(cc, ci, it));
    }
  });
  return (encIndex = byCc);
}
const ENC = { cont: 'all', q: '', all: false, cc: null };
const encName = it => it.name || (it.word ? it.word : '') || '';
function encSeenSet() {
  const s = LS.get('encSeen', {});
  return kind => new Set(s[kind] || []);
}
async function renderEnc() {
  const idx = await buildEnc();
  const cats = ENC_CATS(), seenOf = encSeenSet();
  const seenCache = {}; const isSeen = (kind, id) => (seenCache[kind] ||= seenOf(kind)).has(id);
  // общий прогресс
  let total = 0, opened = 0;
  cats.forEach(([kind, , list]) => { total += list.length; opened += list.filter(x => isSeen(kind, x.id)).length; });
  $('#encProg').innerHTML = `Открыто <b>${opened}</b> из ${total}`;
  $('#encBar').style.width = (total ? opened / total * 100 : 0) + '%';
  $('#encShowAll').checked = ENC.all;
  $$('#encConts button').forEach(b => b.classList.toggle('on', b.dataset.c === ENC.cont));
  if (ENC.cc) return renderEncCountry(idx, cats, isSeen);
  $('#encCountry').hidden = true; $('#encList').hidden = false;
  const q = norm(ENC.q);
  const contList = ENC.cont === 'all' ? null : (G.continents[ENC.cont] || '').split(' ');
  const rows = Object.keys(idx).filter(cc => countryName(cc) && (!contList || contList.includes(cc)) && (!q || norm(countryName(cc)).includes(q)))
    .map(cc => {
      let t = 0, o = 0;
      Object.entries(idx[cc]).forEach(([ci, items]) => { t += items.length; o += items.filter(x => isSeen(cats[ci][0], x.id)).length; });
      return { cc, t, o };
    }).sort((a, b) => b.o - a.o || countryName(a.cc).localeCompare(countryName(b.cc), 'ru'));
  $('#encList').innerHTML = rows.length ? rows.map(r => `<button class="enc-cc${r.o ? '' : ' none'}" type="button" data-cc="${r.cc}">
      <img src="flags/${r.cc}.svg" alt="" onerror="this.style.visibility='hidden'"><span>${esc(countryName(r.cc))}</span><small>${r.o} / ${r.t}</small></button>`).join('')
    : '<p class="note">Ничего не нашлось.</p>';
}
function renderEncCountry(idx, cats, isSeen) {
  const cc = ENC.cc, data = idx[cc] || {};
  $('#encList').hidden = true; $('#encCountry').hidden = false;
  const cap = C.capitals[cc], fact = C.facts[cc];
  let html = `<button class="back" id="encBack" type="button">← Все страны</button>
    <div class="enc-head"><img src="flags/${cc}.svg" alt="" onerror="this.style.display='none'"><div><h2>${esc(countryName(cc))}</h2>${cap ? `<p>Столица: <b>${esc(cap)}</b></p>` : ''}</div></div>
    ${fact ? `<p class="enc-fact">🔎 Как узнать на панорамах: ${esc(fact)}</p>` : ''}`;
  Object.keys(data).map(Number).sort((a, b) => a - b).forEach(ci => {
    const [kind, label] = cats[ci], items = data[ci];
    const o = items.filter(x => isSeen(kind, x.id));
    const show = ENC.all ? items : o;
    html += `<h3 class="enc-cat">${label} <small>${o.length} / ${items.length}</small></h3><div class="enc-items">`
      + show.map(x => `<span class="enc-it${isSeen(kind, x.id) ? '' : ' locked'}" title="${esc(x.about || x.text || x.desc || x.fact || '')}">${esc(encName(x))}</span>`).join('')
      + (!ENC.all && items.length > o.length ? `<span class="enc-it locked">🔒 ещё ${items.length - o.length}</span>` : '')
      + '</div>';
  });
  if (!Object.keys(data).length) html += '<p class="note">Про эту страну в играх пока ничего нет.</p>';
  $('#encCountry').innerHTML = html;
  $('#encBack').addEventListener('click', () => { ENC.cc = null; renderEnc(); window.scrollTo(0, 0); });
}
function openEnc() { ENC.cc = null; show('enc'); $('#encList').innerHTML = '<p class="note">Собираю энциклопедию…</p>'; renderEnc(); }
$$('[data-open-enc]').forEach(b => b.addEventListener('click', openEnc));
// категории режимов на главной: кнопка раскрывает свою панель, остальные сворачивает
$$('[data-cat]').forEach(b => b.addEventListener('click', () => {
  const open = b.getAttribute('aria-expanded') !== 'true';
  $$('[data-cat]').forEach(o => { o.setAttribute('aria-expanded', 'false'); $('#cat-' + o.dataset.cat).hidden = true; });
  if (open) { b.setAttribute('aria-expanded', 'true'); $('#cat-' + b.dataset.cat).hidden = false; }
}));
$('#encSearch').addEventListener('input', e => { ENC.q = e.target.value; ENC.cc = null; renderEnc(); });
$('#encShowAll').addEventListener('change', e => { ENC.all = e.target.checked; renderEnc(); });
$('#encConts').addEventListener('click', e => { const b = e.target.closest('button[data-c]'); if (b) { ENC.cont = b.dataset.c; ENC.cc = null; renderEnc(); } });
$('#encList').addEventListener('click', e => { const b = e.target.closest('[data-cc]'); if (b) { ENC.cc = b.dataset.cc; renderEnc(); window.scrollTo(0, 0); } });

/* ================== Кнопка «Проблема? Пропустить» ================== */
// Ошибки последних минут — чтобы понять, что сломалось
const PROB_ERRS = [];
window.addEventListener('error', e => { PROB_ERRS.push({ t: Date.now(), m: String(e.message || 'ошибка') }); });
window.addEventListener('unhandledrejection', e => { PROB_ERRS.push({ t: Date.now(), m: String(e.reason && e.reason.message || e.reason || 'ошибка') }); });
let probTaskT = Date.now();
const probScreen = () => ['game', 'quiz', 'mq', 'lang', 'draw', 'size', 'fa', 'circles', 'facts', 'topq'].find(id => !$('#' + id).hidden);
// Что не так с текущим заданием
function probDiagnose(id) {
  const scr = $('#' + id);
  if (!navigator.onLine) return { why: 'net', text: 'Пропал интернет — проверь подключение.' };
  if (!window.L && id !== 'quiz' && id !== 'fa') return { why: 'map', text: 'Не загрузилась библиотека карты.' };
  const imgs = $$('img', scr).filter(im => im.offsetParent !== null && im.getAttribute('src'));
  if (imgs.some(im => im.complete && !im.naturalWidth)) return { why: 'photo', text: 'Фото не загрузилось.' };
  if (id === 'mq' && !$('#mqPhotoNote').hidden) return { why: 'photo', text: 'Фото для этого задания не нашлось.' };
  if (id === 'mq' && !$('#mq .mq-photo').hidden && $('#mqPano').hidden && !$('#mqPhoto').getAttribute('src')) return { why: 'slow', text: 'Фото ещё не пришло.' };
  if (imgs.some(im => !im.complete)) return { why: 'slow', text: 'Фото грузится слишком долго.' };
  const errs = PROB_ERRS.filter(e => e.t >= Math.max(probTaskT, Date.now() - 120000));
  if (errs.length) return { why: 'bug', text: 'В игре случилась ошибка: ' + errs[errs.length - 1].m.slice(0, 80) };
  return { why: 'none', text: 'Явных проблем не видно.' };
}
// Плохие задания запоминаем, чтобы больше не попадались
function probRemember(kind, id, why) {
  const log = LS.get('probLog', []);
  log.push({ t: Date.now(), kind, id, why });
  LS.set('probLog', log.slice(-60));
  if (why === 'photo' || why === 'bug') {
    const bad = LS.get('badItems', {});
    bad[kind] = [...new Set([...(bad[kind] || []), id])];
    LS.set('badItems', bad);
  }
}
const probBad = kind => LS.get('badItems', {})[kind] || [];
// Пропуск задания: не засчитывается, на его место встаёт другое
const PROB_SKIP = {
  mq: () => {
    if (!$('#mqRes').hidden) { $('#mqNext').click(); return 'next'; }
    const i = MQ.idx % MQ.list.length; const it = MQ.list[i];
    clearInterval(MQ.timer); MQ.list.splice(i, 1); MQ.idx--; nextMQ();
    return { kind: MQ.kind, id: it && it.id };
  },
  lang: () => {
    if (!$('#lRes').hidden) { $('#lNext').click(); return 'next'; }
    const i = LG.idx % LG.list.length; const it = LG.list[i];
    clearInterval(LG.timer); if (LG.list.length > 1) LG.list.splice(i, 1); LG.idx--; nextLang();
    return { kind: 'lang', id: it && it.id };
  },
  quiz: () => {
    if (!$('#qNext').hidden) { $('#qNext').click(); return 'next'; }
    const i = Q.idx % Q.order.length; const cc = Q.order[i];
    clearInterval(Q.timer); if (Q.order.length > 1) Q.order.splice(i, 1); Q.idx--; nextQ();
    return { kind: Q.kind, id: cc };
  },
  circles: () => {
    if (!$('#cRes').hidden) { $('#cNext').click(); return 'next'; }
    const id = CG.list[CG.idx]; clearInterval(CG.timer); CG.list.splice(CG.idx, 1); CG.idx--; nextCircle();
    return { kind: 'circle', id };
  },
  draw: () => {
    if (!$('#dNext').hidden) { $('#dNext').click(); return 'next'; }
    const i = DR.idx % DR.list.length, cc = DR.list[i];
    if (DR.list.length > 1) DR.list.splice(i, 1); DR.idx--; nextDraw();
    return { kind: 'draw' + DR.what, id: cc };
  },
  size: () => {
    if (!$('#zNext').hidden) { $('#zNext').click(); return 'next'; }
    const i = SZ.idx % SZ.list.length, cc = SZ.list[i];
    if (SZ.list.length > 1) SZ.list.splice(i, 1); SZ.idx--; nextSize();
    return { kind: 'size', id: String(cc && cc.cc || cc) };
  },
  topq: () => {
    if (!$('#tNext').hidden) { $('#tNext').click(); return 'next'; }
    TP.idx--; if (TP.list.length > 1) TP.list.splice(TP.idx + 1, 1); nextTop();
    return { kind: 'top', id: '' };
  },
  facts: () => {
    if (!$('#fNext').hidden) { $('#fNext').click(); return 'next'; }
    FT.idx--; nextFacts();
    return { kind: 'facts', id: '' };
  },
  game: () => {
    if (S.busy) return 'wait';
    clearInterval(S.timer); S.idx--; nextRound();
    return { kind: 'pano', id: S.loc ? `${(+S.loc.lat).toFixed(3)},${(+S.loc.lng).toFixed(3)}` : '' };
  },
  fa: () => {
    // во «Всех флагах» заданий нет по одному — перезагружаем флаги, которые не открылись
    let n = 0;
    $$('#faGrid img').forEach(im => { if (im.complete && !im.naturalWidth) { n++; const u = im.getAttribute('src').replace(/[?&]r=\d+$/, ''); im.src = u + (u.includes('?') ? '&' : '?') + 'r=' + Date.now(); } });
    return { kind: 'fa', id: '', reload: n };
  },
};
async function probSkip() {
  const id = probScreen(); if (!id) return;
  let d = probDiagnose(id);
  let r;
  try { r = PROB_SKIP[id](); } catch (e) { console.error(e); toast('Не получилось пропустить — попробуй выйти и начать заново.'); return; }
  probTaskT = Date.now();
  // фото нет из-за того, что Википедия тут закрыта (артефакт) — само задание не виновато
  if ((d.why === 'photo' || d.why === 'slow') && !(await Promise.race([wikiReachable(), new Promise(res => setTimeout(() => res(true), 2500))]))) d = { why: 'wiki', text: 'Википедия здесь недоступна, поэтому фото не показываются (на сайте они работают).' };
  if (r === 'wait') { toast('Ещё ищу место — подожди пару секунд и нажми снова, если не загрузится.'); return; }
  if (r === 'next') { toast(d.why === 'none' ? 'Ответ уже засчитан — перехожу дальше.' : d.text + ' Перехожу дальше.'); return; }
  if (r && r.id !== undefined) probRemember(r.kind, r.id, d.why);
  if (id === 'fa') { toast(r.reload ? `${d.text} Перезагружаю флаги: ${r.reload}.` : 'Все флаги на месте. Если что-то не так — прокрути страницу или начни заново.'); return; }
  toast(d.why === 'none' ? 'Явных проблем не видно — просто пропускаю это задание.' : d.text + (d.why === 'photo' || d.why === 'bug' ? ' Пропускаю, оно больше не попадётся.' : ' Пропускаю это задание.'));
}
$('#probBtn').addEventListener('click', probSkip);
// следим, на каком экране игрок, — кнопка только в играх
let probLast = undefined;
new MutationObserver(() => { const id = probScreen() || null; liveDiffShow(id); if (id === probLast) return; probLast = id; probTaskT = Date.now(); const pb = $('#probBtn'); pb.hidden = !id; $('#liveBar').classList.toggle('on-pano', id === 'game'); })
  .observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
}
