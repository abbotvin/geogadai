import * as THREE from '../lib/three.module.min.js';
import { Footballer, KITS, SKINS, HAIR_COLORS, EYES, BOOTS, HAIRS, BEARDS } from './player.js';
import { Field, CAMS } from './field.js';
import * as input from './input.js';

const $ = id => document.getElementById(id);
const COUNTRIES = 'ru Россия,by Беларусь,kz Казахстан,ua Украина,uz Узбекистан,am Армения,az Азербайджан,ge Грузия,kg Киргизия,md Молдавия,tj Таджикистан,ar Аргентина,br Бразилия,pt Португалия,fr Франция,es Испания,gb Великобритания,de Германия,it Италия,nl Нидерланды,be Бельгия,hr Хорватия,rs Сербия,pl Польша,cz Чехия,sk Словакия,ch Швейцария,at Австрия,dk Дания,se Швеция,no Норвегия,fi Финляндия,is Исландия,ie Ирландия,tr Турция,gr Греция,ro Румыния,bg Болгария,hu Венгрия,ee Эстония,lv Латвия,lt Литва,uy Уругвай,co Колумбия,cl Чили,pe Перу,ec Эквадор,py Парагвай,mx Мексика,us США,ca Канада,jm Ямайка,jp Япония,kr Южная Корея,cn Китай,in Индия,il Израиль,ir Иран,sa Саудовская Аравия,qa Катар,ae ОАЭ,eg Египет,ma Марокко,dz Алжир,tn Тунис,sn Сенегал,ng Нигерия,gh Гана,cm Камерун,ci Кот-д’Ивуар,za ЮАР,au Австралия,nz Новая Зеландия'
  .split(',').map(s => [s.slice(0, 2), s.slice(3)]);

// Сохранение: аккаунты, в каждом свои игроки со своей карьерой и письмами. S — текущий игрок.
const KEY = 'path123.v2', OLD = 'path123.v1', uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const fresh = () => ({ id: uid(), created: false, name: '', number: 10, country: 'ru', look: { skin: 1, hair: 'short', hairColor: 1, beard: 'none', eyes: 0, boots: 0, height: 180, build: 1 }, rank: 1, ovr: 78, letterRead: false, team: null, forced: false, cam: 0 });
const fill = d => { const f = fresh(); return { ...f, ...d, look: { ...f.look, ...d.look } }; };
const newAccount = (n, players = []) => ({ id: uid(), name: `Аккаунт ${n}`, players });
const load = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
let D = load(KEY), S, acc, dirty = true;
if (D?.accounts?.length) D.accounts.forEach(a => a.players = a.players.map(fill));
else { const old = load(OLD), a = newAccount(1, old ? [fill(old)] : []); D = { accounts: [a], acc: a.id, player: a.players[0]?.id }; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch {} };
const done = a => a.players.filter(p => p.created), anyDone = () => D.accounts.some(a => done(a).length);
function select(a, p) { acc = a; S = p; D.acc = a.id; D.player = p.id; dirty = true; save(); }
function draft(a) { let p = a.players.find(x => !x.created); if (!p) a.players.push(p = fresh()); return p; } // незаконченный игрок в аккаунте один
const teamName = t => t === 'red' ? 'красные' : 'синие';

// ---------- 3D ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, alpha: true, powerPreference: 'high-performance' });
const coarse = matchMedia('(pointer:coarse)').matches; if (coarse) document.body.classList.add('touch');
renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.5 : 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .92;
const studio = new THREE.Scene(), eye = new THREE.PerspectiveCamera(26, 1, .1, 50);
studio.add(new THREE.HemisphereLight('#e8eeff', '#38406a', 1.7));
const key = new THREE.DirectionalLight('#fff4e6', 2.9); key.position.set(-2.2, 3.6, 4); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -2.4, right: 2.4, top: 3, bottom: -2.4 }); key.shadow.bias = -.0005; key.shadow.normalBias = .008;
const rim = new THREE.DirectionalLight('#ff8b98', 2); rim.position.set(3, 2.4, -3); studio.add(key, rim);
const floor = new THREE.Mesh(new THREE.CircleGeometry(1.6, 48), new THREE.ShadowMaterial({ opacity: .4 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; studio.add(floor);
let hero, turn = .35, face = 0, faceTo = 0, field = null;
function rebuild() { dirty = false; hero?.dispose(); hero = new Footballer(S.look, KITS[S.team || 'neutral'], { name: S.name || 'Игрок', number: S.number, hi: true }); studio.add(hero.root); }

let screen = 'load', ask = '';
function show(name) {
  screen = document.body.dataset.screen = name; input.setActive(name === 'match'); faceTo = 0;
  if (name === 'create') drawPane(); if (name === 'menu') drawMenu(); if (name === 'career') drawCareer(); if (name === 'letters') drawLetter(); ask = ''; if (name === 'players') drawPlayers();
}

let last = 0, VW = 0, VH = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (innerWidth !== VW || innerHeight !== VH) { VW = innerWidth; VH = innerHeight; renderer.setSize(VW, VH, false); }
  if (screen === 'match' && field) {
    field.camera.aspect = VW / VH; field.camera.updateProjectionMatrix(); field.update(dt); if (!field) return;
    renderer.toneMappingExposure = 1.15; renderer.setViewport(0, 0, VW, VH); renderer.render(field.scene, field.camera);
  } else if (screen === 'create' || screen === 'menu') {
    if (dirty) rebuild(); const r = $(screen === 'create' ? 'stageCreate' : 'stageMenu').getBoundingClientRect(); if (r.width < 2 || r.height < 2) return;
    hero.animate(dt, 0); hero.root.rotation.y = turn; face += (faceTo - face) * Math.min(1, dt * 6); const h = hero.root.scale.x;
    eye.aspect = r.width / r.height; const fit = Math.max(1, .5 / eye.aspect); eye.setViewOffset(r.width, r.height, -r.left, 0, VW, r.height); eye.position.set(0, 1.05 + (1.66 * h - 1.05) * face, (4.7 * (1 - face) + 1.85 * face) * fit); eye.lookAt(0, .93 + (1.64 * h - .93) * face, 0); eye.updateProjectionMatrix();
    renderer.toneMappingExposure = .92; renderer.setViewport(0, VH - r.bottom, VW, r.height); renderer.render(studio, eye);
  }
}
for (const id of ['stageCreate', 'stageMenu']) { const e = $(id); e.onpointerdown = ev => e.setPointerCapture(ev.pointerId); e.onpointermove = ev => { if (ev.buttons) turn += ev.movementX * .011; }; }

// ---------- создание игрока ----------
const TABS = ['Имя', 'Лицо', 'Волосы', 'Тело', 'Страна']; let tab = 0;
$('tabs').innerHTML = TABS.map((t, i) => `<button type="button" role="tab" data-tab="${i}">${t}</button>`).join('');
$('tabs').onclick = e => { const t = e.target.dataset.tab; if (t) { tab = +t; drawPane(); $('pane').scrollTop = 0; } };
const sw = (k, list, lab) => `<div class="field"><p class="lab">${lab}</p><div class="opts">${list.map((c, i) => `<button type="button" class="sw" style="--c:${c}" data-k="${k}" data-v="${i}" aria-label="${lab} ${i + 1}" aria-pressed="${S.look[k] === i}"></button>`).join('')}</div></div>`;
const op = (k, list, lab) => `<div class="field"><p class="lab">${lab}</p><div class="opts">${list.map(([v, t]) => `<button type="button" data-k="${k}" data-v="${v}" aria-pressed="${S.look[k] === v}">${t}</button>`).join('')}</div></div>`;
const PANES = [
  () => `<div class="field"><label for="name">Имя на футболке</label><input id="name" type="text" maxlength="14" placeholder="Например, Волков"></div><div class="field"><label for="number">Номер от 1 до 99</label><input id="number" type="number" min="1" max="99" inputmode="numeric"></div>`,
  () => sw('skin', SKINS, 'Цвет кожи') + sw('eyes', EYES, 'Цвет глаз') + op('beard', BEARDS, 'Борода'),
  () => op('hair', HAIRS, 'Причёска') + sw('hairColor', HAIR_COLORS, 'Цвет волос'),
  () => `<div class="field"><label for="height">Рост: <span id="hval">${S.look.height}</span> см</label><input id="height" type="range" min="165" max="200" value="${S.look.height}"></div>` + op('build', [[0, 'Худощавое'], [1, 'Атлетичное'], [2, 'Мощное']], 'Телосложение') + sw('boots', BOOTS, 'Бутсы'),
  () => `<label for="q">Найти страну</label><input id="q" type="search" placeholder="Название страны"><div class="flags" id="flags"></div>`,
];
function drawFlags() { const q = ($('q')?.value || '').trim().toLowerCase(); $('flags').innerHTML = COUNTRIES.filter(c => c[1].toLowerCase().includes(q)).map(([c, n]) => `<button type="button" data-c="${c}" aria-pressed="${S.country === c}"><img src="flags/${c}.svg" alt="" loading="lazy">${n}</button>`).join('') || '<p>Такой страны нет в списке.</p>'; }
function drawPane() {
  $('createBack').hidden = S.created || !anyDone(); $('pane').innerHTML = PANES[tab](); $('createGo').textContent = tab < 4 && !S.created ? 'Дальше' : 'Готово'; $('err').textContent = '';
  document.querySelectorAll('[data-tab]').forEach((b, i) => b.setAttribute('aria-selected', i === tab)); faceTo = tab === 1 || tab === 2 ? 1 : 0;
  if (tab === 0) { $('name').value = S.name; $('number').value = S.number; turn = Math.PI + .3; } else turn = .35; if (tab === 4) drawFlags();
}
$('pane').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const { k, v, c } = b.dataset;
  if (k) { S.look[k] = typeof S.look[k] === 'number' ? +v : v; dirty = true; } if (c) S.country = c;
  b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); save();
};
$('pane').oninput = e => {
  const { id, value } = e.target;
  if (id === 'name') S.name = value.trim(); if (id === 'number') { const n = Math.round(+value); if (n >= 1 && n <= 99) S.number = n; }
  if (id === 'height') { S.look.height = +value; $('hval').textContent = value; hero?.root.scale.setScalar(value / 180); }
  if (id === 'q') return drawFlags(); if (id !== 'height') dirty = true; save();
};
$('form').onsubmit = e => {
  e.preventDefault();
  if (!S.name) { if (tab) { tab = 0; drawPane(); } $('err').textContent = 'Сначала введи имя игрока.'; $('name').focus(); return; }
  if (tab < 4 && !S.created) { tab++; drawPane(); return; }
  S.created = true; save(); turn = .35; show('menu');
};

// ---------- аккаунты и игроки ----------
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), country = c => COUNTRIES.find(x => x[0] === c)?.[1] || '';
const sure = (key, text, data) => ask === key ? `<div class="sure"><p>${text}</p><button class="del" ${data}>Удалить</button><button class="keep" data-ask="">Оставить</button></div>` : '';
function drawPlayers() {
  $('playersBack').hidden = !S.created; $('accName').value = acc.name;
  $('accounts').innerHTML = D.accounts.map(a => `<button data-acc="${a.id}" aria-pressed="${a === acc}">${esc(a.name)} <small>${done(a).length}</small></button>`).join('') + '<button data-newacc class="plus">Новый аккаунт</button>';
  $('cards').innerHTML = done(acc).map(p => `<article class="card"><button class="pick" data-pick="${p.id}"><span class="num ${p.team || ''}">${p.number}</span><span class="who"><b>${esc(p.name)}</b><span><img src="flags/${p.country}.svg" alt=""> ${country(p.country)}</span><span>Ранг ${p.rank}, рейтинг ${p.ovr}</span></span></button>${sure(p.id, 'Удалить игрока и его карьеру?', `data-delp="${p.id}"`) || `<button class="link" data-ask="${p.id}" aria-label="Удалить игрока ${esc(p.name)}">Удалить</button>`}</article>`).join('') + `<button class="card new" data-newp>Новый игрок</button>`;
  $('accDel').innerHTML = D.accounts.length < 2 ? '' : sure('acc', 'Удалить аккаунт и всех его игроков?', 'data-dela') || '<button class="link" data-ask="acc">Удалить аккаунт</button>';
}
// после удаления текущим становится другой готовый игрок или пустой черновик
function reselect() { const a = done(acc).length ? acc : D.accounts.find(x => done(x).length); const keep = acc; if (!acc.players.includes(S)) { a ? select(a, done(a)[0]) : select(keep, draft(keep)); acc = keep; } }
$('accName').oninput = e => { acc.name = e.target.value.trim() || 'Без названия'; save(); $('accounts').querySelector('[aria-pressed=true]').firstChild.textContent = acc.name + ' '; };
$('createBack').onclick = () => { acc.players = acc.players.filter(p => p !== S); reselect(); save(); show('players'); };
$('players').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if ('go' in d) return;
  if (d.pick) { select(acc, acc.players.find(p => p.id === d.pick)); turn = .35; show('menu'); return; }
  if ('newp' in d) { select(acc, draft(acc)); tab = 0; show('create'); return; }
  if (d.acc) { acc = D.accounts.find(a => a.id === d.acc); ask = ''; }
  if ('newacc' in d) { let n = D.accounts.length + 1; while (D.accounts.some(a => a.name === `Аккаунт ${n}`)) n++; D.accounts.push(acc = newAccount(n)); ask = ''; }
  if ('ask' in d) ask = d.ask;
  if (d.delp) { acc.players = acc.players.filter(p => p.id !== d.delp); reselect(); ask = ''; }
  if ('dela' in d) { const gone = acc; D.accounts = D.accounts.filter(a => a !== gone); acc = D.accounts[0]; if (gone.players.includes(S)) reselect(); ask = ''; }
  save(); drawPlayers();
};

// ---------- меню, карьера, письма ----------
function drawMenu() {
  acc = D.accounts.find(a => a.players.includes(S)); $('mName').textContent = S.name; $('mCountry').textContent = `${country(S.country)}, номер ${S.number}. ${acc.name}`; $('mFlag').src = `flags/${S.country}.svg`;
  $('tCareer').textContent = `Ранг ${S.rank} из 10, рейтинг ${S.ovr}`; $('tLetters').textContent = S.team ? 'Новых писем нет' : S.letterRead ? 'Турнир ждёт ответа' : 'Новое письмо от Socker Dream'; $('badge').hidden = !!S.team; $('badge').textContent = 1;
}
function drawCareer() {
  $('cRank').textContent = S.rank; $('cOvr').textContent = S.ovr; $('ovrBar').style.width = Math.max(2, (S.ovr - 78) / 45 * 100) + '%'; $('pips').innerHTML = Array.from({ length: 10 }, (_, i) => `<i class="${i < S.rank ? 'on' : ''}"></i>`).join('');
  $('stagecard').innerHTML = S.team ? `<h2>Socker Dream</h2><p>Городской турнир. Ты играешь за команду «${S.team === 'red' ? 'Красные' : 'Синие'}». Пока можно выйти на поле и побегать с командой.</p><button class="go" data-play>Выйти на поле</button>` : `<h2>Тебе пришло письмо</h2><p>Карьера начнётся, когда ты ответишь организаторам городского турнира.</p><button class="go" data-go="letters">Открыть письмо</button>`;
}
function drawLetter() {
  S.letterRead = true; save();
  $('letter').innerHTML = `<h2>Приглашение на Socker Dream</h2><p class="meta">От: оргкомитет городского турнира Socker Dream</p><p>Здравствуй, <span id="lName"></span>!</p><p>Мы проводим городской турнир Socker Dream и просим тебя принять участие. В двух командах осталось по одному месту, поэтому выбор за тобой: выйти на поле за красных или за синих.</p><p>Ждём ответа. Форма уже готова.</p>` +
    (S.team ? `<div class="answer">${S.forced ? `Ответ был «нет», но игра согласилась за тебя. Твоя команда: <strong>${teamName(S.team)}</strong>.` : `Приглашение принято. Твоя команда: <strong>${teamName(S.team)}</strong>.`}</div><button class="go" data-play>Выйти на поле</button>`
      : `<div class="teams"><button class="team red" data-join="red">За красных</button><button class="team blue" data-join="blue">За синих</button></div><button class="link" data-join="no">Отказаться</button>`);
  $('lName').textContent = S.name;
}
$('edit').onclick = () => { tab = 0; show('create'); };
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.go) show(d.go); if (d.free) play(d.free, 'Свободный матч'); if ('play' in d) play(S.team, 'Socker Dream');
  if (d.join) { S.forced = d.join === 'no'; S.team = S.forced ? (Math.random() < .5 ? 'red' : 'blue') : d.join; dirty = true; save(); drawLetter(); }
});

// ---------- поле ----------
let toastT; const toast = t => { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 3200); };
const setPause = v => { if (!field) return; field.paused = v; $('pause').hidden = !v; camLabel(); if (v) $('resume').focus(); else document.activeElement?.blur(); };
const camLabel = () => $('camBtn').textContent = `Камера: ${CAMS[field.cam]}`;
function play(team, mode) {
  $('mode').textContent = mode; $('hName').textContent = S.name; $('hNum').textContent = S.number; $('intro').hidden = false; $('pause').hidden = true; $('toast').classList.remove('on'); $('match').classList.add('walk'); show('match');
  field = new Field(S, team, {
    cam: S.cam, onPause: setPause, onCam: c => { S.cam = c; save(); toast(`Камера: ${CAMS[c]}`); },
    onStart: () => { $('intro').hidden = true; $('match').classList.remove('walk'); toast(coarse ? 'Беги стиком слева, рывок справа' : 'WASD — бег, Shift — рывок, V — камера'); }, onFrame: hud,
  });
  document.activeElement?.blur();
}
const rc = $('radar').getContext('2d');
function hud(f) {
  $('stam').style.transform = `scaleX(${f.stamina})`; $('speed').textContent = `${Math.round(f.me.v * 3.6)} км/ч`;
  const g = rc, w = 420, h = 272, x = v => w / 2 + v * 3.7, y = v => h / 2 + v * 3.7; g.clearRect(0, 0, w, h); g.fillStyle = '#0a1233cc'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffffff80'; g.lineWidth = 2;
  g.strokeRect(x(-52.5), y(-34), 388.5, 251.6); g.beginPath(); g.moveTo(x(0), y(-34)); g.lineTo(x(0), y(34)); g.moveTo(x(9.15), y(0)); g.arc(x(0), y(0), 34, 0, 7); g.stroke(); g.strokeRect(x(-52.5), y(-20.2), 61, 149); g.strokeRect(x(36), y(-20.2), 61, 149);
  for (const p of f.players) if (!p.mine) { g.fillStyle = p.side === 'red' ? '#ff3b51' : '#5c86ff'; g.beginPath(); g.arc(x(p.x), y(p.z), 6, 0, 7); g.fill(); }
  g.save(); g.translate(x(f.me.x), y(f.me.z)); g.rotate(-f.me.a); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, 14); g.lineTo(9, -9); g.lineTo(-9, -9); g.fill(); g.restore();
}
$('pauseBtn').onclick = () => setPause(true); $('resume').onclick = () => setPause(false); $('skip').onclick = () => input.press('Space');
$('camBtn').onclick = () => { field.cam = S.cam = (field.cam + 1) % CAMS.length; save(); camLabel(); };
$('quit').onclick = () => { field.dispose(); field = null; $('pause').hidden = true; show('menu'); };
$('tCam').onclick = () => input.press('KeyV');
const run = $('tRun'); run.onpointerdown = e => { run.setPointerCapture(e.pointerId); input.touch.sprint = true; }; run.onpointerup = run.onpointercancel = () => input.touch.sprint = false;
const st = $('stick'), nub = st.firstElementChild, mv = e => { const r = st.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 50, y = (e.clientY - r.top - r.height / 2) / 50; const m = Math.max(1, Math.hypot(x, y)); x /= m; y /= m; input.touch.x = x; input.touch.y = -y; nub.style.transform = `translate(${x * 42}px,${y * 42}px)`; };
st.onpointerdown = e => { st.setPointerCapture(e.pointerId); mv(e); }; st.onpointermove = e => { if (st.hasPointerCapture(e.pointerId)) mv(e); }; st.onpointerup = st.onpointercancel = () => { input.touch.x = input.touch.y = 0; nub.style.transform = ''; };
document.addEventListener('visibilitychange', () => { if (document.hidden && field) setPause(true); });

try { await Promise.race([document.fonts.load('900 40px "Sofia Sans Extra Condensed"', 'Ая1'), new Promise(r => setTimeout(r, 2500))]); } catch {}
{ const a = D.accounts.find(x => x.id === D.acc) || D.accounts[0], p = a.players.find(x => x.id === D.player); select(a, p || done(a)[0] || draft(a)); }
show(!S.created ? 'create' : D.accounts.reduce((n, a) => n + done(a).length, 0) > 1 ? 'players' : 'menu'); requestAnimationFrame(frame);
window.game = { get field() { return field; }, get state() { return S; }, get data() { return D; } };
