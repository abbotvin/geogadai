import * as THREE from '../lib/three.module.min.js';
import { Footballer, KITS, SKINS, HAIR_COLORS, EYES, BOOTS, HAIRS, BEARDS } from './player.js';
import { Field, CAMS } from './field.js';
import * as input from './input.js';
import * as sound from './sound.js';

const $ = id => document.getElementById(id);
const COUNTRIES = 'ru Россия,by Беларусь,kz Казахстан,ua Украина,uz Узбекистан,am Армения,az Азербайджан,ge Грузия,kg Киргизия,md Молдавия,tj Таджикистан,ar Аргентина,br Бразилия,pt Португалия,fr Франция,es Испания,gb Великобритания,de Германия,it Италия,nl Нидерланды,be Бельгия,hr Хорватия,rs Сербия,pl Польша,cz Чехия,sk Словакия,ch Швейцария,at Австрия,dk Дания,se Швеция,no Норвегия,fi Финляндия,is Исландия,ie Ирландия,tr Турция,gr Греция,ro Румыния,bg Болгария,hu Венгрия,ee Эстония,lv Латвия,lt Литва,uy Уругвай,co Колумбия,cl Чили,pe Перу,ec Эквадор,py Парагвай,mx Мексика,us США,ca Канада,jm Ямайка,jp Япония,kr Южная Корея,cn Китай,in Индия,il Израиль,ir Иран,sa Саудовская Аравия,qa Катар,ae ОАЭ,eg Египет,ma Марокко,dz Алжир,tn Тунис,sn Сенегал,ng Нигерия,gh Гана,cm Камерун,ci Кот-д’Ивуар,za ЮАР,au Австралия,nz Новая Зеландия'
  .split(',').map(s => [s.slice(0, 2), s.slice(3)]);

// Сохранение: аккаунты, в каждом свои игроки со своей карьерой и письмами. S — текущий игрок.
const KEY = 'path123.v2', OLD = 'path123.v1', uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const fresh = () => ({ id: uid(), created: false, first: '', name: '', number: 10, country: 'ru', look: { skin: 1, hair: 'short', hairColor: 1, beard: 'none', eyes: 0, boots: 0, height: 180, build: 1 }, rank: 1, ovr: 78, team: null, cups: { sd: {} }, cam: 0 });
const fill = d => { const f = fresh(), p = { ...f, ...d, look: { ...f.look, ...d.look } }; if (!d.cups) p.cups = { sd: { read: d.letterRead, team: d.team || undefined, forced: d.forced } }; if (p.rank < 2 && Object.values(p.cups).some(c => c.res === 'win')) p.rank = 2; return p; }; // старые сохранения без турниров
// Турниры карьеры. Запись игрока: { at — когда придёт письмо, read, team, forced, res: 'win' | 'loss', score }
const WAIT = 60000, CUPS = {
  bp: { name: 'Best Playler', text: 'Мы видели твою игру на Socker Dream. Да, матч вы проиграли, но сдаваться рано. Приглашаем тебя на турнир Best Playler: выбери сторону, за красных или за синих, и покажи, на что ты способен.' },
  sd: { name: 'Socker Dream', text: 'Мы проводим городской турнир Socker Dream и просим тебя принять участие. В двух командах осталось по одному месту, поэтому выбор за тобой: выйти на поле за красных или за синих.' },
};
const arrived = (p, id) => p.cups[id] && Date.now() >= (p.cups[id].at || 0), letters = () => Object.keys(CUPS).filter(id => arrived(S, id)), current = () => letters()[0], unread = () => letters().filter(id => !S.cups[id].team).length, full = p => `${p.first || ''} ${p.name}`.trim();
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

let last = 0, VW = 0, VH = 0, step = .016;
// Если устройство не успевает, понижаем чёткость, а не плавность
let ratio = renderer.getPixelRatio(), avg = .016, count = 0;
function adapt(raw) {
  if (raw > .25 || game.fixedQuality) return; avg += (raw - avg) * .04; if (++count < 100) return;
  if (avg > .0205 && ratio > .75) { ratio = Math.max(.75, ratio * .82); renderer.setPixelRatio(ratio); count = 0; avg = .016; }
}
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; step += (Math.min(.05, raw) - step) * (raw > .05 ? 1 : .35); const dt = step; // ровный шаг времени
  if (innerWidth !== VW || innerHeight !== VH) { VW = innerWidth; VH = innerHeight; renderer.setSize(VW, VH, false); }
  if (screen === 'match' && field) {
    adapt(raw); field.camera.aspect = VW / VH; field.camera.updateProjectionMatrix(); field.update(dt); if (!field) return;
    renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.5; renderer.setViewport(0, 0, VW, VH); renderer.render(field.scene, field.camera);
  } else if (screen === 'create' || screen === 'menu') {
    if (dirty) rebuild(); const r = $(screen === 'create' ? 'stageCreate' : 'stageMenu').getBoundingClientRect(); if (r.width < 2 || r.height < 2) return;
    hero.animate(dt, 0); hero.root.rotation.y = turn; face += (faceTo - face) * Math.min(1, dt * 6); const h = hero.root.scale.x;
    eye.aspect = r.width / r.height; const fit = Math.max(1, .5 / eye.aspect); eye.setViewOffset(r.width, r.height, -r.left, 0, VW, r.height); eye.position.set(0, 1.05 + (1.66 * h - 1.05) * face, (4.7 * (1 - face) + 1.85 * face) * fit); eye.lookAt(0, .93 + (1.64 * h - .93) * face, 0); eye.updateProjectionMatrix();
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .92; renderer.setViewport(0, VH - r.bottom, VW, r.height); renderer.render(studio, eye);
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
  () => `<div class="field"><label for="first">Имя</label><input id="first" type="text" maxlength="14" placeholder="Например, Артём"></div><div class="field"><label for="name">Фамилия, она будет на футболке</label><input id="name" type="text" maxlength="14" placeholder="Например, Волков"></div><div class="field"><label for="number">Номер от 1 до 99</label><input id="number" type="number" min="1" max="99" inputmode="numeric"></div>`,
  () => sw('skin', SKINS, 'Цвет кожи') + sw('eyes', EYES, 'Цвет глаз') + op('beard', BEARDS, 'Борода'),
  () => op('hair', HAIRS, 'Причёска') + sw('hairColor', HAIR_COLORS, 'Цвет волос'),
  () => `<div class="field"><label for="height">Рост: <span id="hval">${S.look.height}</span> см</label><input id="height" type="range" min="165" max="200" value="${S.look.height}"></div>` + op('build', [[0, 'Худощавое'], [1, 'Атлетичное'], [2, 'Мощное']], 'Телосложение') + sw('boots', BOOTS, 'Бутсы'),
  () => `<label for="q">Найти страну</label><input id="q" type="search" placeholder="Название страны"><div class="flags" id="flags"></div>`,
];
function drawFlags() { const q = ($('q')?.value || '').trim().toLowerCase(); $('flags').innerHTML = COUNTRIES.filter(c => c[1].toLowerCase().includes(q)).map(([c, n]) => `<button type="button" data-c="${c}" aria-pressed="${S.country === c}"><img src="flags/${c}.svg" alt="" loading="lazy">${n}</button>`).join('') || '<p>Такой страны нет в списке.</p>'; }
function drawPane() {
  $('createBack').hidden = S.created || !anyDone(); $('pane').innerHTML = PANES[tab](); $('createGo').textContent = tab < 4 && !S.created ? 'Дальше' : 'Готово'; $('err').textContent = '';
  document.querySelectorAll('[data-tab]').forEach((b, i) => b.setAttribute('aria-selected', i === tab)); faceTo = tab === 1 || tab === 2 ? 1 : 0;
  if (tab === 0) { $('first').value = S.first; $('name').value = S.name; $('number').value = S.number; turn = Math.PI + .3; } else turn = .35; if (tab === 4) drawFlags();
}
$('pane').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const { k, v, c } = b.dataset;
  if (k) { S.look[k] = typeof S.look[k] === 'number' ? +v : v; dirty = true; } if (c) S.country = c;
  b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); save();
};
$('pane').oninput = e => {
  const { id, value } = e.target;
  if (id === 'first') S.first = value.trim(); if (id === 'name') S.name = value.trim(); if (id === 'number') { const n = Math.round(+value); if (n >= 1 && n <= 99) S.number = n; }
  if (id === 'height') { S.look.height = +value; $('hval').textContent = value; hero?.root.scale.setScalar(value / 180); }
  if (id === 'q') return drawFlags(); if (id !== 'height') dirty = true; save();
};
$('form').onsubmit = e => {
  e.preventDefault();
  if (!S.first || !S.name) { if (tab) { tab = 0; drawPane(); } $('err').textContent = S.first ? 'Введи фамилию игрока.' : 'Введи имя игрока.'; $(S.first ? 'name' : 'first').focus(); return; }
  if (tab < 4 && !S.created) { tab++; drawPane(); return; }
  S.created = true; save(); turn = .35; show('menu');
};

// ---------- аккаунты и игроки ----------
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), country = c => COUNTRIES.find(x => x[0] === c)?.[1] || '';
const sure = (key, text, data) => ask === key ? `<div class="sure"><p>${text}</p><button class="del" ${data}>Удалить</button><button class="keep" data-ask="">Оставить</button></div>` : '';
function drawPlayers() {
  $('playersBack').hidden = !S.created; $('accName').value = acc.name;
  $('accounts').innerHTML = D.accounts.map(a => `<button data-acc="${a.id}" aria-pressed="${a === acc}">${esc(a.name)} <small>${done(a).length}</small></button>`).join('') + '<button data-newacc class="plus">Новый аккаунт</button>';
  $('cards').innerHTML = done(acc).map(p => `<article class="card"><button class="pick" data-pick="${p.id}"><span class="num ${p.team || ''}">${p.number}</span><span class="who"><b>${esc(full(p))}</b><span><img src="flags/${p.country}.svg" alt=""> ${country(p.country)}</span><span>Ранг ${p.rank}, рейтинг ${p.ovr}</span></span></button>${sure(p.id, 'Удалить игрока и его карьеру?', `data-delp="${p.id}"`) || `<button class="link" data-ask="${p.id}" aria-label="Удалить игрока ${esc(full(p))}">Удалить</button>`}</article>`).join('') + `<button class="card new" data-newp>Новый игрок</button>`;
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
  acc = D.accounts.find(a => a.players.includes(S)); $('mName').textContent = full(S); $('mCountry').textContent = `${country(S.country)}, номер ${S.number}. ${acc.name}`; $('mFlag').src = `flags/${S.country}.svg`;
  $('tCareer').textContent = `Ранг ${S.rank} из 10, рейтинг ${S.ovr}`; $('tLetters').textContent = unread() ? `${S.cups[current()].read ? 'Ждёт ответа' : 'Новое письмо'}: ${CUPS[current()].name}` : 'Новых писем нет'; $('badge').hidden = !unread(); $('badge').textContent = unread();
}
function drawCareer() {
  $('cRank').textContent = S.rank; $('cOvr').textContent = S.ovr; $('ovrBar').style.width = Math.max(2, (S.ovr - 78) / 45 * 100) + '%'; $('pips').innerHTML = Array.from({ length: 10 }, (_, i) => `<i class="${i < S.rank ? 'on' : ''}"></i>`).join('');
  const id = current(), c = S.cups[id], cup = CUPS[id].name, soon = S.cups.bp && !arrived(S, 'bp');
  $('stagecard').innerHTML = !c.team ? `<h2>Тебе пришло письмо</h2><p>Турнир ${cup} ждёт твоего ответа.</p><button class="go" data-go="letters">Открыть письмо</button>`
    : c.res === 'win' ? `<h2>${cup}: победа!</h2><p>Поздравляем! Твоя команда выиграла со счётом ${c.score}. Продолжение карьеры появится позже, а пока можно играть в свободном матче.</p><button class="go" data-go="free">Свободный матч</button>`
    : soon ? `<h2>${cup}: поражение</h2><p>Счёт ${c.score}. Скоро тебе напишут организаторы другого турнира. Письмо придёт через <strong id="count"></strong>.</p>`
    : `<h2>${cup}</h2><p>Ты играешь за команду «${c.team === 'red' ? 'Красные' : 'Синие'}». ${c.res === 'loss' ? `Прошлый матч проигран, ${c.score}. Можно попробовать ещё раз.` : 'Два тайма по две минуты. При ничьей играют до первого гола.'}</p><button class="go" data-play>Играть матч</button>`; tick();
}
function drawLetter() {
  letters().forEach(id => S.cups[id].read = true); save();
  $('letterList').innerHTML = letters().map(id => { const c = S.cups[id], n = CUPS[id].name; return `<article class="letter"><h2>Приглашение на ${n}</h2><p class="meta">От: оргкомитет турнира ${n}</p><p>Здравствуй, ${esc(full(S))}!</p><p>${CUPS[id].text}</p>` +
    (!c.team ? `<div class="teams"><button class="team red" data-join="red" data-cup="${id}">За красных</button><button class="team blue" data-join="blue" data-cup="${id}">За синих</button></div><button class="link" data-join="no" data-cup="${id}">Отказаться</button>`
      : `<div class="answer">${c.forced ? 'Ответ был «нет», но игра согласилась за тебя.' : 'Приглашение принято.'} Твоя команда: <strong>${teamName(c.team)}</strong>.${c.res ? ` ${c.res === 'win' ? 'Победа' : 'Поражение'}, ${c.score}.` : ''}</div>${id === current() && !c.res ? '<button class="go" data-play>Играть матч</button>' : ''}`) + '</article>'; }).join('');
}
// раз в секунду: не пришло ли письмо от следующего турнира
function tick() {
  if (!S.cups) return; const c = S.cups.bp; if (!c) return;
  if (!arrived(S, 'bp')) { const s = Math.ceil((c.at - Date.now()) / 1000); if ($('count')) $('count').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; return; }
  if (c.told || screen === 'match' || screen === 'create') return; c.told = true; save(); $('mail').hidden = false; setTimeout(() => $('mail').hidden = true, 9000);
  if (screen === 'menu') drawMenu(); if (screen === 'career') drawCareer(); if (screen === 'letters') { drawLetter(); $('mail').hidden = true; }
}
setInterval(tick, 1000);
$('edit').onclick = () => { tab = 0; show('create'); };
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.go) { $('mail').hidden = true; show(d.go); } if (d.free) play(d.free, 'Свободный матч'); if ('play' in d) play(S.cups[current()].team, CUPS[current()].name, current());
  if (d.join) { const c = S.cups[d.cup]; c.forced = d.join === 'no'; S.team = c.team = c.forced ? (Math.random() < .5 ? 'red' : 'blue') : d.join; dirty = true; save(); drawLetter(); }
});

// ---------- поле ----------
let toastT; const toast = t => { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 3200); };
const setPause = v => { if (!field || field.phase === 'over') return; field.paused = v; $('pause').hidden = !v; camLabel(); if (v) { document.exitPointerLock?.(); $('resume').focus(); } else document.activeElement?.blur(); };
const camLabel = () => { $('camBtn').textContent = `Камера: ${CAMS[field.cam]}`; $('sndBtn').textContent = sound.isOn() ? 'Звук: включён' : 'Звук: выключен'; };
const banner = (t, sub, kind = '') => { const b = $('banner'); b.className = kind; $('bT').textContent = t; $('bS').textContent = sub; b.hidden = false; clearTimeout(banner.t); banner.t = setTimeout(() => b.hidden = true, 2900); };
const who = p => { $('hName').textContent = p.name; $('hNum').textContent = p.number; };
let cupId = null, again;
function play(team, mode, cup = null) {
  field?.dispose(); cupId = cup; again = [team, mode, cup]; sound.start();
  $('mode').textContent = mode; who({ name: full(S), number: S.number }); $('intro').hidden = false; $('pause').hidden = $('end').hidden = $('banner').hidden = true; $('toast').classList.remove('on'); $('match').classList.add('walk'); show('match');
  field = new Field(S, team, {
    cam: S.cam, onPause: setPause, onCam: c => { S.cam = c; save(); toast(`Камера: ${CAMS[c]}`); }, onSay: toast, onBanner: banner, onSelect: who, onEnd: finish,
    onWipe: () => { const w = $('wipe'); w.classList.remove('go2'); void w.offsetWidth; w.classList.add('go2'); },
    onStart: () => { $('intro').hidden = true; $('match').classList.remove('walk'); toast(coarse ? 'Стик слева, кнопки справа. Удар держи дольше, чтобы бить сильнее' : 'Shift рывок, F пас или смена игрока, Пробел удар, Q подкат, V камера'); }, onFrame: hud,
  }, { cup: cup ? mode : 'Свободный матч', decisive: !!cup });
  document.activeElement?.blur();
}
function finish(f) {
  const us = f.score[f.team], them = f.score[f.team === 'red' ? 'blue' : 'red'], win = us > them, score = `${us}:${them}`; document.exitPointerLock?.();
  let up = false; // первая победа в карьере поднимает игровой ранг до 2
  if (cupId) { const c = S.cups[cupId]; c.res = win ? 'win' : 'loss'; c.score = score; if (win && S.rank < 2) { S.rank = 2; up = true; } if (!win && cupId === 'sd') S.cups.bp = { at: Date.now() + WAIT }; save(); }
  $('eT').textContent = win ? 'Поздравляем!' : us === them ? 'Ничья' : 'Поражение';
  $('eS').textContent = win ? `${full(S)}, твоя команда победила${cupId ? ` на турнире ${CUPS[cupId].name}` : ''}!` : us === them ? 'Команды сыграли вничью.' : cupId === 'sd' ? 'Не расстраивайся. Загляни в письма через минуту.' : 'В следующий раз получится.';
  $('eRank').hidden = !up; $('eScore').innerHTML = `<span class="b">Синие</span><b>${f.score.blue}:${f.score.red}</b><span class="r">Красные</span>`;
  $('eGoals').innerHTML = f.goals.map(g => `<li class="${g.side}">${g.min}′ ${esc(g.name)}</li>`).join(''); $('eAgain').hidden = !!cupId && (win || cupId === 'sd');
  $('confetti').innerHTML = win ? Array.from({ length: 70 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${['#dc152c', '#fff', '#2c4fc4'][i % 3]};animation-delay:${-Math.random() * 4}s;animation-duration:${3 + Math.random() * 2}s"></i>`).join('') : ''; if (win) sound.cheer();
  $('end').hidden = false; $(cupId || win ? 'eMenu' : 'eAgain').focus();
}
const rc = $('radar').getContext('2d');
function hud(f) {
  const o = f.ball.owner, m = Math.floor(f.minute), q = Math.floor(f.minute % 1 * 60); $('sB').textContent = f.score.blue; $('sR').textContent = f.score.red; $('clock').textContent = `${String(m).padStart(2, '0')}:${String(q).padStart(2, '0')}`;
  $('holder').textContent = o ? (o.mine ? 'Мяч у тебя' : `Мяч: ${o.name}`) : ''; const pt = o === f.me ? 'Пас' : 'Сменить'; if ($('tPass').textContent !== pt) $('tPass').textContent = pt; $('power').style.transform = `scaleX(${f.charge})`; $('match').classList.toggle('charging', f.charge > 0);
  $('stam').style.transform = `scaleX(${f.stamina})`; $('speed').textContent = `${Math.round(f.me.v * 3.6)} км/ч`;
  const g = rc, w = 420, h = 272, x = v => w / 2 + v * 3.7, y = v => h / 2 + v * 3.7; g.clearRect(0, 0, w, h); g.fillStyle = '#0a1233cc'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffffff80'; g.lineWidth = 2;
  g.strokeRect(x(-52.5), y(-34), 388.5, 251.6); g.beginPath(); g.moveTo(x(0), y(-34)); g.lineTo(x(0), y(34)); g.moveTo(x(9.15), y(0)); g.arc(x(0), y(0), 34, 0, 7); g.stroke(); g.strokeRect(x(-52.5), y(-20.2), 61, 149); g.strokeRect(x(36), y(-20.2), 61, 149);
  for (const p of f.players) if (!p.mine) { g.fillStyle = p.side === 'red' ? '#ff3b51' : '#5c86ff'; g.beginPath(); g.arc(x(p.x), y(p.z), 6, 0, 7); g.fill(); }
  g.fillStyle = '#ffe45c'; g.beginPath(); g.arc(x(f.ball.x), y(f.ball.z), 5, 0, 7); g.fill();
  g.save(); g.translate(x(f.me.x), y(f.me.z)); g.rotate(-f.me.a); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, 14); g.lineTo(9, -9); g.lineTo(-9, -9); g.fill(); g.restore();
}
$('pauseBtn').onclick = () => setPause(true); $('resume').onclick = () => setPause(false); $('skip').onclick = () => input.press('Space');
$('camBtn').onclick = () => { field.cam = S.cam = (field.cam + 1) % CAMS.length; save(); camLabel(); };
const leave = () => { document.exitPointerLock?.(); field.dispose(); field = null; $('pause').hidden = $('end').hidden = true; show('menu'); tick(); };
$('quit').onclick = $('eMenu').onclick = leave; $('eAgain').onclick = () => play(...again); $('sndBtn').onclick = () => { sound.toggle(); camLabel(); };
$('tPass').onpointerdown = () => input.press('KeyF'); $('tSlide').onpointerdown = () => input.press('KeyQ');
const sh = $('tShoot'); sh.onpointerdown = e => { sh.setPointerCapture(e.pointerId); input.touch.shoot = true; }; sh.onpointerup = sh.onpointercancel = () => input.touch.shoot = false;
// осмотр: мышь (щелчок по полю захватывает курсор) или палец по свободному месту экрана
const mt = $('look'); let lp = null;
mt.onpointerdown = e => { if (!field || field.cam < 2) return; if (e.pointerType === 'mouse') { try { mt.requestPointerLock()?.catch?.(() => {}); } catch {} } mt.setPointerCapture(e.pointerId); lp = [e.clientX, e.clientY]; };
mt.onpointermove = e => { if (document.pointerLockElement === mt) { input.look.x += e.movementX; input.look.y += e.movementY; } else if (lp && mt.hasPointerCapture(e.pointerId)) { input.look.x += (e.clientX - lp[0]) * 1.6; input.look.y += (e.clientY - lp[1]) * 1.6; lp = [e.clientX, e.clientY]; } };
mt.onpointerup = mt.onpointercancel = () => lp = null;
let locked = false; document.addEventListener('pointerlockchange', () => { const l = document.pointerLockElement === mt; if (locked && !l && field && !field.paused) setPause(true); locked = l; });
$('tCam').onclick = () => input.press('KeyV');
const run = $('tRun'); run.onpointerdown = e => { run.setPointerCapture(e.pointerId); input.touch.sprint = true; }; run.onpointerup = run.onpointercancel = () => input.touch.sprint = false;
const st = $('stick'), nub = st.firstElementChild, mv = e => { const r = st.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 50, y = (e.clientY - r.top - r.height / 2) / 50; const m = Math.max(1, Math.hypot(x, y)); x /= m; y /= m; input.touch.x = x; input.touch.y = -y; nub.style.transform = `translate(${x * 42}px,${y * 42}px)`; };
st.onpointerdown = e => { st.setPointerCapture(e.pointerId); mv(e); }; st.onpointermove = e => { if (st.hasPointerCapture(e.pointerId)) mv(e); }; st.onpointerup = st.onpointercancel = () => { input.touch.x = input.touch.y = 0; nub.style.transform = ''; };
document.addEventListener('visibilitychange', () => { if (document.hidden && field) setPause(true); });

try { await Promise.race([document.fonts.load('900 40px "Sofia Sans Extra Condensed"', 'Ая1'), new Promise(r => setTimeout(r, 2500))]); } catch {}
{ const a = D.accounts.find(x => x.id === D.acc) || D.accounts[0], p = a.players.find(x => x.id === D.player); select(a, p || done(a)[0] || draft(a)); }
show(!S.created ? 'create' : D.accounts.reduce((n, a) => n + done(a).length, 0) > 1 ? 'players' : 'menu'); requestAnimationFrame(frame);
window.game = { get field() { return field; }, get state() { return S; }, get data() { return D; } };
