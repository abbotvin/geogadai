import { makePost } from './post.js';
import * as THREE from '../lib/three.module.min.js';
import { Footballer, KITS, SKINS, HAIR_COLORS, EYES, BOOTS, HAIRS, BEARDS, BANDS } from './player.js';
import { Field, CAMS, POSITIONS, TRIES } from './field.js';
import { COUNTRIES, land, clubName, leagueName } from './countries.js';
import { TEAMS, ROUNDS, invite, newSeason, pairs, rival, table, place, result, later, bracket, mine, stage, champion, finishOf } from './club.js';
import * as input from './input.js';
import * as sound from './sound.js';
import * as cloud from './cloud.js';
import { TOP } from './charts.js';
import { advance, parts, passed, wins, DAY_SECONDS, MATCH_DAYS } from './calendar.js';
import { lightFromSky, studioLight } from './materials.js';
import { CHEERS, applyCheer, cheerName } from './cheers.js';
import { Commentator, MODES } from './commentary.js';
import { ANGLES } from './replay.js';
import { CALL, TRAIN, callUp, earn, fame, oldFame, role } from './nation.js';

const $ = id => document.getElementById(id);

// Сохранение: аккаунты, в каждом свои игроки со своей карьерой и письмами. S — текущий игрок.
const KEY = 'path123.v2', OLD = 'path123.v1', uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const fresh = () => ({ id: uid(), created: false, first: '', name: '', number: 10, country: 'ru', look: { skin: 1, hair: 'short', hairColor: 1, beard: 'none', eyes: 0, boots: 0, height: 180, build: 1, band: 'none', sleeves: 'short', gloves: 'no', socks: 'normal', tights: 'no', captain: 'no' }, pos: 'fw', foot: 'r', sk: { pace: 78, shot: 78, pass: 78, drib: 78, def: 78, stam: 78 }, rank: 1, ovr: 78, team: null, cups: { sd: {} }, cam: 0, cheer: 'jumpturn', comm: 'voice' });
const clean = t => String(t).replace(/[<>&"'`]/g, '').trim().slice(0, 20); // название клуба, придуманное игроком
const fill = d => { const f = fresh(), p = { ...f, ...d, look: { ...f.look, ...d.look }, sk: { ...f.sk, ...d.sk } }; p.fame ??= oldFame(p); if (p.club?.name) p.club.name = clean(p.club.name); if (!d.cups) p.cups = { sd: { read: d.letterRead, team: d.team || undefined, forced: d.forced } }; if (p.rank < 2 && Object.values(p.cups).some(c => c.res === 'win')) p.rank = 2; if (p.cups.sd?.res && !p.club) p.club = invite(p.country, WAIT / 3); return p; }; // старые сохранения без турниров
// Турниры карьеры. Запись игрока: { at — когда придёт письмо, read, team, forced, res: 'win' | 'loss', score }
const WAIT = 60000, CUPS = {
  bp: { name: 'Best Playler', text: 'Мы видели твою игру на Socker Dream. Да, матч вы проиграли, но сдаваться рано. Приглашаем тебя на турнир Best Playler: выбери сторону, за красных или за синих, и покажи, на что ты способен.' },
  sd: { name: 'Socker Dream', text: 'Мы проводим городской турнир Socker Dream и просим тебя принять участие. В двух командах осталось по одному месту, поэтому выбор за тобой: выйти на поле за красных или за синих.' },
};
const arrived = (p, id) => p.cups[id] && Date.now() >= (p.cups[id].at || 0), letters = () => Object.keys(CUPS).filter(id => arrived(S, id)), current = () => letters()[0], full = p => `${p.first || ''} ${p.name}`.trim();
const newAccount = (n, players = []) => ({ id: uid(), name: `Аккаунт ${n}`, players });
const load = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
let D = load(KEY), S, acc, dirty = true;
if (D?.accounts?.length) D.accounts.forEach(a => a.players = a.players.map(fill));
else { const old = load(OLD), a = newAccount(1, old ? [fill(old)] : []); a.auto = !old; D = { accounts: [a], acc: a.id, player: a.players[0]?.id }; }
const done = a => a.players.filter(p => p.created), anyDone = () => D.accounts.some(a => done(a).length);
function select(a, p) { acc = a; S = p; D.acc = a.id; D.player = p.id; dirty = true; save(); }
function draft(a) { let p = a.players.find(x => !x.created); if (!p) a.players.push(p = fresh()); return p; } // незаконченный игрок в аккаунте один
// Сохраняем в браузер и в базу артефакта. at — время последней правки аккаунта: при слиянии остаётся более свежая версия.
const real = a => !a.auto || done(a).length, body = a => ({ name: a.name, players: done(a) }), prefs = () => ({ acc: D.acc, player: D.player, vol: D.vol, voice: D.voice, voice2: D.voice2 }), sig = {}, stamp = old => Math.max(Date.now(), (old || 0) + 1);
D.gone ||= {}; for (const a of D.accounts) if (real(a)) { a.at ||= 1; sig[a.id] = JSON.stringify(body(a)); }
function save() {
  for (const a of D.accounts) if (real(a)) { const j = JSON.stringify(body(a)); if (sig[a.id] !== j) { sig[a.id] = j; a.at = stamp(a.at); } }
  for (const id in sig) if (!D.accounts.some(a => a.id === id)) { delete sig[id]; D.gone[id] = Date.now(); }
  const j = JSON.stringify(prefs()); if (save.prefs !== j) { save.prefs = j; D.at = stamp(D.at); }
  try { localStorage.setItem(KEY, JSON.stringify(D)); } catch {} cloud.push();
}
cloud.from(() => [...D.accounts.filter(real).map(a => ({ id: a.id, at: a.at, body: body(a) })), ...Object.entries(D.gone).map(([id, at]) => ({ id, at, gone: true })), ...(anyDone() ? [{ id: 'settings', at: D.at, body: prefs() }] : [])]);
function merge(docs) {
  const empty = !anyDone();
  for (const d of docs) {
    if (d.id === 'settings') { if (empty && d.body) { Object.assign(D, d.body, { at: d.at }); save.prefs = JSON.stringify(prefs()); } continue; }
    const a = D.accounts.find(x => x.id === d.id); if (d.gone) { if (a) D.accounts = D.accounts.filter(x => x !== a); delete sig[d.id]; delete D.gone[d.id]; continue; }
    if (D.gone[d.id] || !Array.isArray(d.body?.players) || a && a.at >= d.at) continue;
    const drafts = a ? a.players.filter(p => !p.created) : [], n = a || { id: d.id }; Object.assign(n, { name: d.body.name, at: d.at, players: [...d.body.players.map(fill), ...drafts] }); if (!a) D.accounts.push(n); sig[n.id] = JSON.stringify(body(n));
  }
  D.accounts.sort((x, y) => x.id < y.id ? -1 : 1); tidy(); if (!D.accounts.length) D.accounts.push({ ...newAccount(1), auto: true }); cloud.merged(docs);
}
const tidy = () => { const keep = D.accounts.filter(a => real(a) || a.players.includes(S)); if (keep.length) D.accounts = keep; }; // пустой аккаунт, созданный самой игрой, рядом с настоящими не нужен
const teamName = t => t === 'red' ? 'красные' : 'синие';

// ---------- 3D ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, alpha: true, powerPreference: 'high-performance' });
const coarse = matchMedia('(pointer:coarse)').matches; if (coarse) document.body.classList.add('touch');
renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.5 : 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .92;
const post = makePost(renderer, coarse ? 1 : 2);
const studio = new THREE.Scene(), eye = new THREE.PerspectiveCamera(26, 1, .1, 50);
studio.add(new THREE.HemisphereLight('#e8eeff', '#38406a', .75));
const key = new THREE.DirectionalLight('#fff4e6', 2.9); key.position.set(-2.2, 3.6, 4); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -2.4, right: 2.4, top: 3, bottom: -2.4 }); key.shadow.bias = -.0005; key.shadow.normalBias = .008;
const rim = new THREE.DirectionalLight('#ff8b98', 2); rim.position.set(3, 2.4, -3); studio.add(key, rim);
const floor = new THREE.Mesh(new THREE.CircleGeometry(1.6, 48), new THREE.ShadowMaterial({ opacity: .4 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; studio.add(floor); lightFromSky(renderer, studio, studioLight());
let hero, turn = .35, face = 0, faceTo = 0, field = null;
function rebuild() { dirty = false; hero?.dispose(); hero = new Footballer(S.look, KITS[S.team || 'neutral'], { name: S.name || 'Игрок', number: S.number, hi: true }); studio.add(hero.root); }

let screen = 'load', ask = '';
function show(name) {
  screen = document.body.dataset.screen = name; input.setActive(name === 'match'); faceTo = 0;
  if (name === 'create') drawPane(); if (name === 'menu') drawMenu(); if (name === 'cheer') { turn = .25; drawCheers(); } if (name === 'career') drawCareer(); if (name === 'letters') drawLetter(); if (name === 'nation') { drawNation(); $('nation').scrollTop = 0; } if (name === 'dev') drawDev(); if (name === 'bracket') { drawBracket(); $('bracket').scrollTop = 0; } ask = ''; if (name === 'players') drawPlayers(); if (name === 'charts') { drawCharts(); $('charts').scrollTop = 0; }
}

let last = 0, VW = 0, VH = 0, step = .016;
// Если устройство не успевает, понижаем чёткость, а не плавность
let ratio = renderer.getPixelRatio(), avg = .016, count = 0;
function adapt(raw) {
  if (raw > .25 || game.fixedQuality) return; avg += (raw - avg) * .04; if (++count < 100) return;
  if (avg > .0205 && post.level > 1) { post.lower(); count = 0; avg = .016; }
  else if (avg > .0205 && ratio <= .76 && post.level) { post.lower(); count = 0; avg = .016; }
  else if (avg > .0205 && ratio > .75) { ratio = Math.max(.75, ratio * .82); renderer.setPixelRatio(ratio); count = 0; avg = .016; }
}
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; step += (Math.min(.05, raw) - step) * (raw > .05 ? 1 : .35); const dt = step; // ровный шаг времени
  if (innerWidth !== VW || innerHeight !== VH) { VW = innerWidth; VH = innerHeight; renderer.setSize(VW, VH, false); }
  if (screen === 'match' && field) {
    if (!field.scene.environment) lightFromSky(renderer, field.scene, field.env);
    adapt(raw); field.camera.aspect = VW / VH; field.camera.updateProjectionMatrix(); field.update(dt); if (!field) return;
    renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.5; renderer.setViewport(0, 0, VW, VH); post.render(field.scene, field.camera);
  } else if (screen === 'create' || screen === 'menu' || screen === 'cheer') {
    if (dirty) rebuild(); const r = $({ create: 'stageCreate', menu: 'stageMenu', cheer: 'stageCheer' }[screen]).getBoundingClientRect(); if (r.width < 2 || r.height < 2) return;
    hero.animate(dt, 0); hero.root.rotation.y = turn; hero.root.position.set(0, 0, 0); if (screen === 'cheer') { cheerT += dt; const q = applyCheer(hero, S.cheer, cheerT); hero.root.position.set(q.dx * .7, 0, q.dz * .5); hero.settle(dt, 17); } face += (faceTo - face) * Math.min(1, dt * 6); const h = hero.root.scale.x;
    eye.aspect = r.width / r.height; const fit = Math.max(1, .5 / eye.aspect); eye.setViewOffset(r.width, r.height, -r.left, 0, VW, r.height); eye.position.set(0, 1.05 + (1.66 * h - 1.05) * face, ((screen === 'cheer' ? 6.6 : 4.7) * (1 - face) + 1.85 * face) * fit); eye.lookAt(0, .93 + (1.64 * h - .93) * face, 0); eye.updateProjectionMatrix();
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .92; renderer.setViewport(0, VH - r.bottom, VW, r.height); renderer.render(studio, eye);
  }
}
for (const id of ['stageCreate', 'stageMenu', 'stageCheer']) { const e = $(id); e.onpointerdown = ev => e.setPointerCapture(ev.pointerId); e.onpointermove = ev => { if (ev.buttons) turn += ev.movementX * .011; }; }

// ---------- создание игрока ----------
const TABS = ['Имя', 'Лицо', 'Волосы', 'Тело', 'Форма', 'Навыки', 'Страна'], LAST = TABS.length - 1; let tab = 0;
$('tabs').innerHTML = TABS.map((t, i) => `<button type="button" role="tab" data-tab="${i}">${t}</button>`).join('');
$('tabs').onclick = e => { const t = e.target.dataset.tab; if (t) { tab = +t; drawPane(); $('pane').scrollTop = 0; } };
const sw = (k, list, lab) => `<div class="field"><p class="lab">${lab}</p><div class="opts">${list.map((c, i) => `<button type="button" class="sw" style="--c:${c}" data-k="${k}" data-v="${i}" aria-label="${lab} ${i + 1}" aria-pressed="${S.look[k] === i}"></button>`).join('')}</div></div>`;
const op = (k, list, lab) => `<div class="field"><p class="lab">${lab}</p><div class="opts">${list.map(([v, t]) => `<button type="button" data-k="${k}" data-v="${v}" aria-pressed="${S.look[k] === v}">${t}</button>`).join('')}</div></div>`;
// Навыки: сумма очков равна рейтингу, умноженному на шесть, поэтому сильные стороны уравновешены слабыми
const YN = [['no', 'Нет'], ['yes', 'Есть']], SKILLS = [['pace', 'Скорость'], ['shot', 'Удар'], ['pass', 'Пас'], ['drib', 'Дриблинг'], ['def', 'Отбор'], ['stam', 'Выносливость']], LOW = 60, high = () => Math.max(96, S.ovr);
const STYLES = [['Универсал', [0, 0, 0, 0, 0, 0]], ['Бомбардир', [4, 16, -4, 4, -16, -4]], ['Спринтер', [18, 0, -8, 6, -14, -2]], ['Плеймейкер', [-6, -2, 17, 9, -12, -6]], ['Дриблёр', [8, 0, 0, 18, -16, -10]], ['Защитник', [2, -16, 2, -10, 18, 4]], ['Мотор', [6, -10, 2, -6, -6, 14]]];
const freePts = () => S.ovr * 6 - SKILLS.reduce((a, [k]) => a + S.sk[k], 0);
function drawSkills() { $('free').textContent = freePts(); for (const [k] of SKILLS) { const e = $('sk-' + k); e.value = S.sk[k]; e.nextElementSibling.textContent = S.sk[k]; } }
const PANES = [
  () => `<div class="field"><label for="first">Имя</label><input id="first" type="text" maxlength="14" placeholder="Например, Артём"></div><div class="field"><label for="name">Фамилия, она будет на футболке</label><input id="name" type="text" maxlength="14" placeholder="Например, Волков"></div><div class="field"><label for="number">Номер от 1 до 99</label><input id="number" type="number" min="1" max="99" inputmode="numeric"></div>`,
  () => sw('skin', SKINS, 'Цвет кожи') + sw('eyes', EYES, 'Цвет глаз') + op('beard', BEARDS, 'Борода'),
  () => op('hair', HAIRS, 'Причёска') + sw('hairColor', HAIR_COLORS, 'Цвет волос'),
  () => `<div class="field"><label for="height">Рост: <span id="hval">${S.look.height}</span> см</label><input id="height" type="range" min="165" max="200" value="${S.look.height}"></div>` + op('build', [[0, 'Худощавое'], [1, 'Атлетичное'], [2, 'Мощное'], [3, 'Крепкое']], 'Телосложение'),
  () => sw('boots', BOOTS, 'Бутсы') + op('band', BANDS, 'Повязка на голову') + op('sleeves', [['short', 'Короткие'], ['long', 'Длинные']], 'Рукава') + op('socks', [['low', 'Низкие'], ['normal', 'Обычные'], ['high', 'Высокие']], 'Гетры') + op('gloves', YN, 'Перчатки') + op('tights', YN, 'Тайтсы') + op('captain', YN, 'Капитанская повязка'),
  () => `<div class="field"><p class="lab">Позиция</p><div class="opts">${POSITIONS.map(([v, t]) => `<button type="button" data-pos="${v}" aria-pressed="${S.pos === v}">${t}</button>`).join('')}</div></div><div class="field"><p class="lab">Рабочая нога</p><div class="opts">${[['r', 'Правая'], ['l', 'Левая']].map(([v, t]) => `<button type="button" data-foot="${v}" aria-pressed="${S.foot === v}">${t}</button>`).join('')}</div></div>
    <div class="field"><p class="lab">Стиль игры</p><div class="opts">${STYLES.map(([t], i) => `<button type="button" data-style="${i}">${t}</button>`).join('')}</div></div><p class="free">Свободно очков: <b id="free"></b>. Чтобы поднять один навык, убавь другой.</p>${SKILLS.map(([k, t]) => `<div class="skill"><label for="sk-${k}">${t}</label><input id="sk-${k}" type="range" min="${LOW}" max="${high()}"><b></b></div>`).join('')}`,
  () => `<label for="q">Найти страну</label><input id="q" type="search" placeholder="Название страны"><div class="flags" id="flags"></div>`,
];
function drawFlags() { const q = ($('q')?.value || '').trim().toLowerCase(); $('flags').innerHTML = COUNTRIES.filter(c => c[1].toLowerCase().includes(q)).map(([c, n]) => `<button type="button" data-c="${c}" aria-pressed="${S.country === c}"><img src="flags/${c}.svg" alt="" loading="lazy">${n}</button>`).join('') || '<p>Такой страны нет в списке.</p>'; }
function drawPane() {
  $('createBack').hidden = S.created || !anyDone(); $('pane').innerHTML = PANES[tab](); $('createGo').textContent = tab < LAST && !S.created ? 'Дальше' : 'Готово'; $('err').textContent = '';
  document.querySelectorAll('[data-tab]').forEach((b, i) => b.setAttribute('aria-selected', i === tab)); faceTo = tab === 1 || tab === 2 ? 1 : 0;
  if (tab === 0) { $('first').value = S.first; $('name').value = S.name; $('number').value = S.number; turn = Math.PI + .3; } else turn = .35; if (tab === LAST) { drawFlags(); $('flags').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'center' }); } if (tab === LAST - 1) drawSkills();
}
$('pane').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const { k, v, c, pos, foot, style } = b.dataset; if (pos) S.pos = pos; if (foot) S.foot = foot;
  if (style) { SKILLS.forEach(([n], i) => S.sk[n] = Math.min(high(), S.ovr + STYLES[style][1][i])); drawSkills(); }
  if (k) { S.look[k] = typeof S.look[k] === 'number' ? +v : v; dirty = true; } if (c) S.country = c;
  b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); save();
};
$('pane').oninput = e => {
  const { id, value } = e.target;
  if (id === 'first') S.first = value.trim(); if (id === 'name') S.name = value.trim(); if (id === 'number') { const n = Math.round(+value); if (n >= 1 && n <= 99) S.number = n; }
  if (id === 'height') { S.look.height = +value; $('hval').textContent = value; hero?.root.scale.setScalar(value / 180); }
  if (id.startsWith('sk-')) { const n = id.slice(3); S.sk[n] = Math.min(+value, S.sk[n] + freePts()); drawSkills(); $('pane').querySelectorAll('[data-style]').forEach(x => x.setAttribute('aria-pressed', false)); return save(); }
  if (id === 'q') return drawFlags(); if (id !== 'height') dirty = true; save();
};
$('form').onsubmit = e => {
  e.preventDefault();
  if (!S.first || !S.name) { if (tab) { tab = 0; drawPane(); } $('err').textContent = S.first ? 'Введи фамилию игрока.' : 'Введи имя игрока.'; $(S.first ? 'name' : 'first').focus(); return; }
  if (tab < LAST && !S.created) { tab++; drawPane(); return; }
  S.created = true; save(); turn = .35; show('menu');
};

// ---------- аккаунты и игроки ----------
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), country = c => land(c).name;
const sure = (key, text, data) => ask === key ? `<div class="sure"><p>${text}</p><button class="del" ${data}>Удалить</button><button class="keep" data-ask="">Оставить</button></div>` : '';
function drawPlayers() {
  drawSaved();
  $('playersBack').hidden = !S.created; $('accName').value = acc.name;
  $('accounts').innerHTML = D.accounts.map(a => `<button data-acc="${a.id}" aria-pressed="${a === acc}">${esc(a.name)} <small>${done(a).length}</small></button>`).join('') + '<button data-newacc class="plus">Новый аккаунт</button>';
  $('cards').innerHTML = done(acc).map(p => `<article class="card"><button class="pick" data-pick="${p.id}"><span class="num ${p.team || ''}">${p.number}</span><span class="who"><b>${esc(full(p))}</b><span><img src="flags/${p.country}.svg" alt=""> ${country(p.country)}</span><span>Ранг ${p.rank}, рейтинг ${p.ovr}</span></span></button>${sure(p.id, 'Удалить игрока и его карьеру?', `data-delp="${p.id}"`) || `<button class="link" data-ask="${p.id}" aria-label="Удалить игрока ${esc(full(p))}">Удалить</button>`}</article>`).join('') + `<button class="card new" data-newp>Новый игрок</button>`;
  $('accDel').innerHTML = D.accounts.length < 2 ? '' : sure('acc', 'Удалить аккаунт и всех его игроков?', 'data-dela') || '<button class="link" data-ask="acc">Удалить аккаунт</button>';
}
const SAVED = { wait: 'Загружаем сохранённые аккаунты…', on: 'Аккаунты сохраняются в твоём профиле Claude. Можно закрыть игру и вернуться с любого устройства.', local: 'Аккаунты сохраняются только в этом браузере.', error: 'Последние изменения пока не сохранились. Не закрывай игру, мы пробуем ещё раз.' };
const drawSaved = () => { $('saved').textContent = SAVED[cloud.status]; }; cloud.watch(drawSaved);
// ---------- чарты ----------
function drawCharts() {
  $('top').innerHTML = TOP.map((p, i) => `<li><img class="photo" src="charts/${i + 1}.jpg" alt="Фото: ${p.first} ${p.name}" width="${i ? 640 : 960}" height="${i ? 800 : 1080}"><div class="cap"><b class="place">${i + 1}</b><h2>${p.first} ${p.name}</h2><p class="land"><img src="flags/${p.country}.svg" alt=""> ${country(p.country)}</p><p>${p.pos}, рейтинг ${p.ovr}</p>${wins(S, i) ? `<p class="won">«Золотой мяч»: ${wins(S, i)}</p>` : ''}<p class="bio">${p.note}</p></div></li>`).join('');
  const last = TOP[TOP.length - 1].ovr; $('topMe').textContent = S.ovr >= last ? `${full(S)}: рейтинг ${S.ovr}. Это уровень лучших в мире.` : `${full(S)}: рейтинг ${S.ovr}. До десятки не хватает ${last - S.ovr}.`;
}
// после удаления текущим становится другой готовый игрок или пустой черновик
function reselect() { const a = done(acc).length ? acc : D.accounts.find(x => done(x).length); const keep = acc; if (!acc.players.includes(S)) { a ? select(a, done(a)[0]) : select(keep, draft(keep)); acc = keep; } }
$('accName').oninput = e => { delete acc.auto; acc.name = e.target.value.trim() || 'Без названия'; save(); $('accounts').querySelector('[aria-pressed=true]').firstChild.textContent = acc.name + ' '; };
$('createBack').onclick = () => { acc.players = acc.players.filter(p => p !== S); reselect(); tidy(); if (!D.accounts.includes(acc)) acc = D.accounts.find(a => a.players.includes(S)); save(); show('players'); };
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
const L = () => S.club?.in && S.league, C = () => S.club, short = i => C().name && i === C().i ? C().name : land(C().c).clubs[i], cName = i => C().name && i === C().i ? C().name : clubName(C().c, i), here = x => x && Date.now() >= (x.at || 0);
const nationName = () => `Сборная ${land(S.nation.c).of}`;
// все письма, новые сверху: { id, name, wait — ждёт ответа или матча, rec — запись в сохранении }
function inbox() {
  const out = letters().map(id => ({ id, name: `Турнир ${CUPS[id].name}`, wait: !S.cups[id].team, rec: S.cups[id] })), l = L();
  if (here(C())) out.unshift({ id: 'club', name: cName(C().i), wait: !C().in, rec: C() });
  if (here(S.nation)) out.unshift({ id: 'nation', name: nationName(), wait: !S.nation.in, rec: S.nation });
  if (S.gold) out[S.gold.read ? 'push' : 'unshift']({ id: 'gold', name: '«Золотой мяч»', wait: !S.gold.read, rec: S.gold });
  if (l && here(l) && !l.done) out.unshift({ id: 'league', name: `Срочно: ${leagueName(C().c)}`, wait: true, rec: l });
  return out;
}
const pendingMail = () => inbox().filter(m => m.wait), unread = () => pendingMail().length;
const clock = at => { const s = Math.max(0, Math.ceil((at - Date.now()) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, timer = at => `<strong data-at="${at}">${clock(at)}</strong>`;
function drawMenu() {
  acc = D.accounts.find(a => a.players.includes(S)); $('mName').textContent = full(S); $('mCountry').textContent = `${country(S.country)}, номер ${S.number}. ${C()?.in ? cName(C().i) : acc.name}`; $('mFlag').src = `flags/${S.country}.svg`;
  const m = pendingMail()[0]; $('tCheer').textContent = cheerName(S.cheer); $('tCareer').textContent = `Ранг ${S.rank}, рейтинг ${S.ovr}, известность ${fame(S)}`; $('mNation').hidden = !S.nation?.in; if (S.nation) $('mNation').textContent = nationName(); $('tLetters').textContent = m ? `${m.rec.read ? 'Ждёт ответа' : 'Новое письмо'}: ${m.name}` : 'Новых писем нет'; $('badge').hidden = !m; $('badge').textContent = unread(); drawDate();
}
const END = { 'чемпион': 'мы чемпионы', 'финал': 'мы дошли до финала', 'полуфинал': 'мы дошли до полуфинала', 'четвертьфинал': 'мы дошли до четвертьфинала' };
const nextIs = l => l.po ? `${stage(l)}: ` : `Тур ${l.round + 1} из ${ROUNDS}: `;
function leagueState() {
  const c = C(), l = L(), champ = champion(l);
  if (l.done) return `Сезон ${l.season} окончен. ${champ === c.i ? `Чемпион — ${cName(c.i)}, это твоя победа!` : `${champ !== undefined ? `Чемпион — ${cName(champ)}. ` : ''}${l.po ? `Твой клуб${END[finishOf(l, c.i)].slice(2).replace('дошли', 'дошёл')}.` : `Место твоего клуба: ${place(l, c.i)}.`}`} Новый сезон начнётся через ${timer(l.at)}.`;
  return `${nextIs(l)}${cName(c.i)} — ${cName(rival(l))}. ${here(l) ? 'Клуб ждёт тебя на поле.' : `Срочное письмо от клуба придёт через ${timer(l.at)}.`}`;
}
const leagueTable = l => `<table><thead><tr><th>Клуб</th><th>И</th><th>В</th><th>Н</th><th>П</th><th>Мячи</th><th>О</th></tr></thead><tbody>${table(l).map((r, n) => `<tr class="${r.i === C().i ? 'my' : ''}"><td>${n + 1}. ${cName(r.i)}</td><td>${r.q[0] + r.q[1] + r.q[2]}</td><td>${r.q[0]}</td><td>${r.q[1]}</td><td>${r.q[2]}</td><td>${r.q[3]}:${r.q[4]}</td><td><b>${r.p}</b></td></tr>`).join('')}</tbody></table>`;
// Турнирная сетка. Пока идут туры, места в ней показаны по текущей таблице
function bracketView(l) {
  if (l.done && !l.po) return '<p class="meta">Этот сезон прошёл без плей-офф. Сетка появится в новом сезоне.</p>'; // сохранение из прошлой версии
  const c = C(), live = !!l.po, po = l.po || bracket(table(l).map(r => r.i)), nm = i => short(i), now = mine(l);
  const row = (m, k, from) => { const i = m[k], v = m[k === 'a' ? 'x' : 'y'], o = m[k === 'a' ? 'y' : 'x'], seed = po.seeds.indexOf(i) + 1; return `<li class="${i === c.i ? 'my' : ''}${v > o ? ' won' : ''}${i === undefined ? ' tba' : ''}"><i>${i === undefined ? '' : seed}</i><span>${i === undefined ? from : nm(i)}</span><b>${v ?? ''}</b></li>`; };
  const box = (n, a, b) => { const m = po.m[n]; return `<div class="tie${m === now ? ' now' : ''}"><ul>${row(m, 'a', a)}${row(m, 'b', b)}</ul>${m.og ? '<small>доп. время</small>' : ''}</div>`; }, ch = champion(l);
  return `<div class="bracket${live ? '' : ' plan'}" role="group" aria-label="Турнирная сетка"><div><h3>Четвертьфиналы</h3><div class="col">${box(0)}${box(1)}</div></div><div><h3>Полуфиналы</h3><div class="col">${box(2, '', 'Победитель пары')}${box(3, '', 'Победитель пары')}</div></div><div><h3>Финал</h3><div class="col">${box(4, 'Финалист', 'Финалист')}<p class="champ${ch === c.i ? ' my' : ''}">${ch === undefined ? 'Чемпион ещё не известен' : `Чемпион: <b>${nm(ch)}</b>`}</p></div></div></div>${live ? '' : `<p class="meta">Плей-офф начнётся после ${ROUNDS} туров. Пока места в сетке показаны по сегодняшней таблице.</p>`}`;
}
function drawBracket() {
  const l = L(), c = C(); if (!l) return show('career'); $('bTitle').textContent = leagueName(c.c); const nm = i => short(i);
  const rounds = Array.from({ length: ROUNDS }, (_, r) => { const res = l.res?.[r], old = l.log[r], list = res || pairs(l, r).map((p, i) => i || !old || r >= l.round ? p : [...p, old[1], old[2]]);
    return `<li class="${r === l.round && !l.po ? 'now' : ''}"><h3>Тур ${r + 1}</h3>${list.map(([a, b, x, y]) => `<p class="${a === c.i || b === c.i ? 'my' : ''}"><span>${nm(a)}</span><b>${x === undefined ? '–' : `${x}:${y}`}</b><span>${nm(b)}</span></p>`).join('')}</li>`; }).join('');
  $('bracketBody').innerHTML = `<div class="stagecard"><h2>Сезон ${l.season}</h2><p>${leagueState()}</p>${l.titles ? `<p>Титулов чемпиона: <b>${l.titles}</b></p>` : ''}${bracketView(l)}${here(l) && !l.done ? '<button class="go" data-go="letters">Открыть письмо</button>' : ''}</div><div class="stagecard"><h2>Таблица</h2><p>Первые два места сразу выходят в полуфинал.</p>${leagueTable(l)}</div><div class="stagecard"><h2>Матчи туров</h2><ol class="rounds">${rounds}</ol></div>`;
}
function leagueCard() {
  const c = C(), l = L(), last = l.log.at(-1), go = here(l);
  return `<div class="stagecard"><h2>${leagueName(c.c)}</h2><p>${leagueState()}</p>${last ? `<p>Прошлый матч: ${cName(c.i)} ${last[1]}:${last[2]} ${cName(last[0])}.</p>` : ''}${go && !l.done ? '<button class="go" data-go="letters">Открыть письмо</button>' : ''}<button class="link" data-go="bracket">Турнирная сетка и расписание</button>
    ${leagueTable(l)}</div>`;
}
function drawCareer() {
  $('cRank').textContent = S.rank; $('cOvr').textContent = S.ovr; $('ovrBar').style.width = Math.max(2, (S.ovr - 78) / 45 * 100) + '%'; $('pips').innerHTML = Array.from({ length: 10 }, (_, i) => `<i class="${i < S.rank ? 'on' : ''}"></i>`).join('');
  $('cFame').textContent = fame(S); $('fpips').innerHTML = Array.from({ length: 10 }, (_, i) => `<i class="${i < fame(S) ? 'on' : ''}"></i>`).join(''); $('fNote').textContent = S.nation?.in ? `Ты игрок сборной ${land(S.nation.c).of}.` : S.nation ? 'Тебя зовёт сборная.' : `С ${CALL} известности зовёт сборная. Она растёт за матчи, голы и победы.`;
  const id = current(), c = S.cups[id], cup = CUPS[id].name, soon = S.cups.bp && !arrived(S, 'bp'), k = C(), out = [], card = h => out.push(`<div class="stagecard">${h}</div>`);
  if (here(S.nation)) card(S.nation.in ? `<h2>${nationName()}</h2><p>Ты в составе. Сейчас команда тренируется, матчи будут позже.</p><button class="go" data-go="nation">На тренировку</button>` : `<h2>${nationName()} зовёт тебя</h2><p>Тренер ждёт ответа на письмо.</p><button class="go" data-go="letters">Открыть письмо</button>`);
  if (L()) out.push(leagueCard()); else if (k) card(here(k) ? `<h2>${cName(k.i)} зовёт тебя</h2><p>Футбольный клуб ждёт ответа на письмо.</p><button class="go" data-go="letters">Открыть письмо</button>` : `<h2>Тобой заинтересовался клуб</h2><p>Письмо придёт через ${timer(k.at)}.</p>`);
  if (!c.team) card(`<h2>Тебе пришло письмо</h2><p>Турнир ${cup} ждёт твоего ответа.</p><button class="go" data-go="letters">Открыть письмо</button>`);
  else if (c.res === 'win') card(`<h2>${cup}: победа!</h2><p>Поздравляем! Твоя команда выиграла со счётом ${c.score}.</p>`);
  else if (soon) card(`<h2>${cup}: поражение</h2><p>Счёт ${c.score}. Скоро тебе напишут организаторы другого турнира. Письмо придёт через ${timer(S.cups.bp.at)}.</p>`);
  else card(`<h2>${cup}</h2><p>Ты играешь за команду «${c.team === 'red' ? 'Красные' : 'Синие'}». ${c.res === 'loss' ? `Прошлый матч проигран, ${c.score}. Можно попробовать ещё раз.` : 'Два тайма по две минуты. При ничьей играют до первого гола.'}</p><button class="go" data-play>Играть матч</button>`);
  $('stagecards').innerHTML = out.join('');
}
function clubLetter() {
  const c = C(), n = cName(c.i), where = land(c.c).of;
  return `<article class="letter"><h2>Приглашение в клуб</h2><p class="meta">От: ${n}, ${land(c.c).name}</p><p>Здравствуй, ${esc(full(S))}!</p><p>Мы маленький футбольный клуб. Видели твой матч на турнире Socker Dream, и нам нужен такой игрок. Присоединяйся к нам: будем вместе играть в чемпионате ${where}.</p>` +
    (c.in ? `<div class="answer">Ты игрок клуба <strong>${n}</strong>. Срочные письма о матчах будут приходить сюда.</div>` : '<button class="go" data-club="yes">Вступить в клуб</button><button class="link" data-club="no">Отказаться</button>') + '</article>';
}
function leagueLetter() {
  const c = C(), l = L(), n = cName(c.i), op = cName(rival(l)), lg = leagueName(c.c), st = stage(l), prev = END[l.prevEnd] || (l.prev ? `место ${l.prev}` : '');
  const text = l.po ? `мы вышли в плей-офф, впереди ${st.toLowerCase()}. ${st === 'Финал' ? 'Победитель станет чемпионом' : 'Проигравший выбывает'}, ничьей не будет`
    : l.round ? `впереди матч тура ${l.round + 1} из ${ROUNDS}` : `${prev ? `прошлый сезон закончен: ${prev}. Впереди сезон ${l.season}` : `просим тебя стать участником чемпионата ${land(c.c).of}`}. Сначала ${ROUNDS} туров, потом плей-офф по сетке`;
  return `<article class="letter urgent"><p class="tagline">Срочно</p><h2>${l.po ? `${st}!` : l.round ? `Тур ${l.round + 1}: нужна твоя помощь` : `${lg} начинается`}</h2><p class="meta">От: ${n}</p><p>${esc(S.first || S.name)}, ${text}. Матч уже сейчас: <strong>${n} — ${op}</strong>. Выходи на поле!</p><button class="go" data-league="play">Играть матч</button><button class="link" data-league="later">Не сейчас</button><h3>Турнирная сетка</h3>${bracketView(l)}<button class="link" data-go="bracket">Таблица и расписание</button></article>`;
}
function nationLetter() {
  const n = S.nation, of = land(n.c).of;
  return `<article class="letter urgent"><p class="tagline">Вызов в сборную</p><h2>Сборная ${of} ждёт тебя</h2><p class="meta">От: главный тренер сборной ${of}</p><p>Здравствуй, ${esc(full(S))}!</p><p>О тебе говорит вся страна, и мы следим за твоими матчами. Приглашаем тебя в национальную команду. Начнём с тренировок с игроками сборной.</p>` +
    (n.in ? '<div class="answer">Ты в сборной. Приходи на тренировку в любое время.</div><button class="go" data-go="nation">На тренировку</button>' : '<button class="go" data-nation="yes">Принять вызов</button><button class="link" data-nation="no">Отказаться</button>') + '</article>';
}
function drawNation() {
  const n = S.nation; if (!n?.in) return show('career'); $('nTitle').textContent = nationName(); $('nImg').src = `flags/${n.c}.svg`;
  $('trains').innerHTML = TRAIN.map(([id, t, d]) => `<button class="tile ${id === 'game' ? 'red' : 'navy'}" data-train="${id}"><b>${t}</b><span>${d}${n.best[id] !== undefined ? ` Лучший результат: ${n.best[id]} из ${TRIES}.` : ''}</span></button>`).join('');
  const slot = POSITIONS.find(p => p[0] === S.pos)?.[2] ?? 9, all = [...n.squad, { i: slot, n: S.number, first: S.first, last: S.name, me: true }].sort((a, b) => a.i - b.i);
  $('squad').innerHTML = all.map(q => `<li class="${q.me ? 'my' : ''}"><b>${q.n}</b><span>${esc(`${q.first} ${q.last}`)}</span><small>${role(q.i)}</small></li>`).join('');
}
// известность дошла до порога или сменилась страна: сборная присылает вызов
function scout(delay = WAIT / 2) { if (S.nation && S.nation.c !== S.country) delete S.nation; if (!S.nation && S.created && fame(S) >= CALL) { S.nation = callUp(S, Date.now() + delay); return true; } }
const playTrain = id => play('blue', TRAIN.find(t => t[0] === id)[1], 'train', { train: id, squad: S.nation.squad, land: S.nation.c, cup: nationName(), names: id === 'game' ? undefined : { blue: 'Голы', red: 'Мимо' } });
function goldLetter() {
  const g = S.gold.log.at(-1), [w] = g.top, p = TOP[w[0]], old = S.gold.log.slice(0, -1).reverse();
  return `<article class="letter gold"><h2>«Золотой мяч» ${g.y}</h2><p class="meta">От: оргкомитет премии, 30 октября ${g.y} года</p><img class="photo" src="charts/${w[0] + 1}.jpg" alt="Фото: ${p.first} ${p.name}"><p class="winner">${p.first} ${p.name}</p><p class="land"><img src="flags/${p.country}.svg" alt=""> ${country(p.country)}</p>
    <p>${esc(S.first || S.name)}, журналисты всего мира выбрали лучшего футболиста года. Победитель: <strong>${p.first} ${p.name}</strong>${wins(S, w[0]) > 1 ? `, это его награда номер ${wins(S, w[0])}` : ''}.</p><ol>${g.top.map(([i, v]) => `<li>${TOP[i].first} ${TOP[i].name} <b>${v}</b></li>`).join('')}</ol>${old.length ? `<p class="meta">Прошлые победители: ${old.map(o => `${o.y}, ${TOP[o.top[0][0]].name}`).join('; ')}.</p>` : ''}<button class="link" data-go="charts">Открыть чарты</button></article>`;
}
function drawDate() { const n = S.day || 0, q = parts(n); $('dD').textContent = q.d; $('dM').textContent = q.m; $('dY').textContent = q.y; $('dAll').textContent = `В карьере: ${passed(n)}`; }
function drawLetter() {
  const mail = inbox(); mail.forEach(m => m.rec.read = true); save(); // порядок до прочтения: свежее сверху
  const cup = id => { const c = S.cups[id], n = CUPS[id].name; return `<article class="letter"><h2>Приглашение на ${n}</h2><p class="meta">От: оргкомитет турнира ${n}</p><p>Здравствуй, ${esc(full(S))}!</p><p>${CUPS[id].text}</p>` +
    (!c.team ? `<div class="teams"><button class="team red" data-join="red" data-cup="${id}">За красных</button><button class="team blue" data-join="blue" data-cup="${id}">За синих</button></div><button class="link" data-join="no" data-cup="${id}">Отказаться</button>`
      : `<div class="answer">${c.forced ? 'Ответ был «нет», но игра согласилась за тебя.' : 'Приглашение принято.'} Твоя команда: <strong>${teamName(c.team)}</strong>.${c.res ? ` ${c.res === 'win' ? 'Победа' : 'Поражение'}, ${c.score}.` : ''}</div>${id === current() && !c.res ? '<button class="go" data-play>Играть матч</button>' : ''}`) + '</article>'; };
  $('letterList').innerHTML = mail.map(m => m.id === 'club' ? clubLetter() : m.id === 'league' ? leagueLetter() : m.id === 'nation' ? nationLetter() : m.id === 'gold' ? goldLetter() : cup(m.id)).join('');
}
// раз в секунду: не пришло ли новое письмо
function tick() {
  if (!S) return; // аккаунты ещё загружаются
  if (!S.cups) return; document.querySelectorAll('[data-at]').forEach(e => e.textContent = clock(+e.dataset.at)); if (screen === 'match' || screen === 'create') return;
  let redraw = false; const awake = !document.hidden && S.created; if (awake && ++tick.s >= DAY_SECONDS) { tick.s = 0; const m = parts(S.day || 0).m, news = advance(S, 1); if (news) redraw = true; if (news || m !== parts(S.day).m) save(); if (screen === 'menu') drawDate(); }
  const l = L(); if (l && l.done && here(l)) { S.league = newSeason(C(), l); save(); redraw = true; }
  if (scout()) save();
  const fresh = [[S.nation, 'Вызов в сборную', S.nation && `${nationName()} ждёт тебя. Открыть`], [S.cups.bp, 'Новое письмо', 'Турнир Best Playler. Открыть'], [C(), 'Новое письмо', C() && `${cName(C().i)}. Открыть`], [L(), 'Срочное письмо', C() && `${cName(C().i)}: матч лиги. Открыть`], [S.gold, '«Золотой мяч»', 'Названы лучшие игроки года. Открыть']].find(([x]) => x && here(x) && !x.told && !x.done);
  if (fresh) { fresh[0].told = true; save(); redraw = true; const m = $('mail'); m.firstElementChild.textContent = fresh[1]; m.lastElementChild.textContent = fresh[2]; m.hidden = false; clearTimeout(tick.t); tick.t = setTimeout(() => m.hidden = true, 9000); }
  if (!redraw) return; if (screen === 'menu') drawMenu(); if (screen === 'career') drawCareer(); if (screen === 'bracket') drawBracket(); if (screen === 'letters') { drawLetter(); $('mail').hidden = true; }
}
tick.s = 0; setInterval(tick, 1000);
function playLeague() {
  const c = C(), op = rival(L()), sh = i => short(i), n = { [c.side]: sh(c.i), [c.side === 'red' ? 'blue' : 'red']: sh(op) };
  const st = stage(L()); play(c.side, st ? `${leagueName(c.c)}, ${st.toLowerCase()}` : leagueName(c.c), 'league', { names: n, land: c.c, decisive: !!st, cup: leagueName(c.c), mood: st === 'Финал' ? (Math.random() < .5 ? 'night' : 'late') : undefined });
}
document.addEventListener('click', e => {
  const d = e.target.closest('button')?.dataset; if (!d) return;
  if (d.club === 'yes') { C().in = true; S.team = C().side; dirty = true; S.league = newSeason(C()); save(); drawLetter(); }
  if (d.club === 'no') { S.club = invite(S.country, WAIT, C().i); save(); drawLetter(); toast2('Ответ отправлен. Скоро может написать другой клуб.'); }
  if (d.nation === 'yes') { S.nation.in = true; save(); drawLetter(); } if (d.nation === 'no') { Object.assign(S.nation, { at: Date.now() + WAIT * 2, told: false, read: false }); save(); drawLetter(); toast2('Ответ отправлен. Тренер напишет ещё раз.'); }
  if (d.train) playTrain(d.train); if (d.league === 'play') playLeague(); if (d.league === 'later') { later(L()); save(); drawLetter(); toast2('Клуб напишет ещё раз.'); }
});
const toast2 = t => { const p = document.createElement('p'); p.className = 'note'; p.textContent = t; $('letterList').prepend(p); };
$('edit').onclick = () => { tab = 0; show('create'); };
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.go) { $('mail').hidden = true; show(d.go); } if (d.free) play(d.free, 'Свободный матч'); if ('play' in d) play(S.cups[current()].team, CUPS[current()].name, current());
  if (d.join) { const c = S.cups[d.cup]; c.forced = d.join === 'no'; S.team = c.team = c.forced ? (Math.random() < .5 ? 'red' : 'blue') : d.join; dirty = true; save(); drawLetter(); }
});

// ---------- секретное меню разработчика ----------
// Открывается семью быстрыми нажатиями на флаг в меню или набором 123 на клавиатуре
let taps = 0, tapAt = 0, typed = '';
$('mFlag').onclick = () => { const n = Date.now(); taps = n - tapAt < 700 ? taps + 1 : 1; tapAt = n; if (taps >= 7) { taps = 0; show('dev'); } };
addEventListener('keydown', e => { if (screen !== 'menu') { typed = ''; return; } typed = (typed + e.key).slice(-3); if (typed === '123') { typed = ''; show('dev'); } });
const DEV = [['rank', 'Игровой ранг', 1, 10], ['ovr', 'Футбольный рейтинг', 78, 123], ['fame', 'Известность', 1, 10]];
// новый рейтинг поднимает или опускает все навыки, сумма очков остаётся честной
function setOvr(v) { const d = v - S.ovr; S.ovr = v; for (const [k] of SKILLS) S.sk[k] = Math.max(LOW, Math.min(high(), S.sk[k] + d)); for (let i = 0; freePts() < 0; i++) { const k = SKILLS[i % 6][0]; if (S.sk[k] > LOW) S.sk[k]--; } }
function drawDev() {
  $('devRanks').innerHTML = DEV.map(([k, t, a, b]) => `<div class="skill"><label for="dev-${k}">${t}</label><input id="dev-${k}" type="range" min="${a}" max="${b}" value="${k === 'fame' ? fame(S) : S[k]}"><b>${k === 'fame' ? fame(S) : S[k]}</b></div>`).join('');
  $('devLand').innerHTML = COUNTRIES.map(([c, n]) => `<option value="${c}">${n}</option>`).join(''); $('devLand').value = C()?.c || S.country; drawDevClubs(); if (C()) $('devClub').value = C().i; $('devName').value = C()?.name || ''; $('devSide').value = C()?.side || 'blue'; $('devMood').value = dev.mood; $('devMsg').textContent = '';
}
const drawDevClubs = () => $('devClub').innerHTML = land($('devLand').value).clubs.map((n, i) => `<option value="${i}">ФК ${n}</option>`).join('');
$('devLand').onchange = drawDevClubs; $('devMood').onchange = e => { dev.mood = e.target.value; };
$('devRanks').oninput = e => { const k = e.target.id.slice(4), v = +e.target.value; e.target.nextElementSibling.textContent = v; if (k === 'ovr') setOvr(v); else S[k] = v; if (k === 'fame' && scout(0)) $('devMsg').textContent = 'Сборная прислала вызов. Он в письмах.'; };
$('devRanks').onchange = save;
$('devJoin').onclick = () => { const name = clean($('devName').value); S.club = { c: $('devLand').value, i: +$('devClub').value, side: $('devSide').value, at: 0, in: true, read: true, told: true, ...(name && { name }) }; S.team = S.club.side; dirty = true; S.league = Object.assign(newSeason(S.club), { at: Date.now() }); save(); $('devMsg').textContent = `Готово: ты игрок клуба ${cName(S.club.i)}. Матч лиги уже ждёт в письмах.`; };
$('devNow').onclick = () => { for (const x of [S.club, S.nation, S.cups.bp, L()]) if (x) x.at = Math.min(x.at || 0, Date.now()); save(); tick(); $('devMsg').textContent = 'Все ожидаемые письма уже пришли.'; };

// ---------- празднование ----------
let cheerT = 0;
function drawCheers() {
  cheerT = 0; if (hero) hero.prev = null; $('tCheer').textContent = cheerName(S.cheer); const q = $('cq').value.trim().toLowerCase(), list = CHEERS.filter(c => c[1].toLowerCase().includes(q));
  $('cheerNow').textContent = cheerName(S.cheer); $('cheerList').innerHTML = list.map(c => `<button data-ch="${c[0]}" aria-pressed="${c[0] === S.cheer}">${c[1]}</button>`).join('') || '<p>Такого движения нет.</p>';
}
const setCheer = id => { S.cheer = id; cheerT = 0; save(); $('cheerNow').textContent = cheerName(id); $('cheerList').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.ch === id)); $('cheerList').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' }); };
$('cheerList').onclick = e => { const id = e.target.dataset.ch; if (id) setCheer(id); }; $('cq').oninput = drawCheers; $('cheerRnd').onclick = () => { $('cq').value = ''; drawCheers(); setCheer(CHEERS[Math.random() * CHEERS.length | 0][0]); };

// ---------- поле ----------
const voice = new Commentator((t, note) => { const e = $('comm'); if (t) { e.firstElementChild.textContent = t; e.lastElementChild.textContent = note || ''; } e.classList.toggle('on', !!t); });
// трибуны отвечают на события матча
const CROWD = { goal: 'goal', goalfar: 'goal', goalpen: 'goal', equal: 'goal', double: 'goal', hat: 'goal', own: 'goal', save: 'save', post: 'near', bar: 'near', miss: 'near', foul: 'foul', card: 'foul', pen: 'foul', tackle: 'good', half: 'good', kickoff: 'start', win: 'win', loss: 'loss', draw: 'good' };
const onEvent = (t, d) => { if (cupId === 'train') return; voice.say(t, d); if (CROWD[t]) sound.react(CROWD[t], t === 'own' ? !d.ours : d.ours); };
// важность матча 0…1: от неё зависят громкость и число кричалок
const weight = id => id === 'train' ? 0 : id === 'league' ? (L().po ? { 'Четвертьфинал': .8, 'Полуфинал': .9 }[stage(L())] || 1 : .5 + L().round * .06) : id === 'bp' ? .7 : id === 'sd' ? .55 : .25;
const COMM = Object.keys(MODES);
let toastT; const toast = t => { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 3200); };
const setPause = v => { if (!field || field.phase === 'over') return; field.paused = v; $('pause').hidden = !v; camLabel(); sound.hold(v); if (v) { voice.hush(); document.exitPointerLock?.(); $('resume').focus(); } else document.activeElement?.blur(); };
const camLabel = () => { $('camBtn').textContent = `Камера: ${CAMS[field.cam]}`; $('commBtn').hidden = cupId === 'train'; $('commBtn').textContent = `Комментатор: ${MODES[S.comm]}`; $('voiceBtn').textContent = `Голоса: ${sound.VOICES[D.voice]}`; $('voiceBtn').hidden = S.comm !== 'voice' || cupId === 'train'; $('sndBtn').textContent = sound.isOn() ? 'Звук: включён' : 'Звук: выключен'; };
const banner = (t, sub, kind = '') => { const b = $('banner'); b.className = kind; $('bT').textContent = t; $('bS').textContent = sub; b.hidden = false; clearTimeout(banner.t); banner.t = setTimeout(() => b.hidden = true, 2900); };
const who = p => { $('hName').textContent = p.name; $('hNum').textContent = p.number; };
const MOODS = ['day', 'day', 'evening', 'rain', 'night', 'late'], dev = { mood: '' };
let cupId = null, again, names;
function play(team, mode, cup = null, o = {}) {
  field?.dispose(); cupId = cup; again = [team, mode, cup, o]; const nm = names = o.names || { blue: 'Синие', red: 'Красные' }; $('nB').textContent = nm.blue; $('nR').textContent = nm.red; sound.start(weight(cup), cup === 'train'); setVol(); voice.hush(); voice.mode = S.comm; voice.big = weight(cup) >= .8; $('replay').hidden = true;
  $('mode').textContent = mode; who({ name: full(S), number: S.number }); $('intro').hidden = false; $('pause').hidden = $('end').hidden = $('banner').hidden = true; $('toast').classList.remove('on'); $('match').classList.add('walk'); show('match');
  const mood = dev.mood || o.mood || MOODS[Math.random() * MOODS.length | 0], sky = { evening: 'закат', rain: 'дождь', night: 'вечер', late: 'ночь' }[mood]; if (sky) $('mode').textContent = `${mode}, ${sky}`; sound.weather(mood === 'rain');
  field = new Field(S, team, {
    cam: S.cam, onPause: setPause, onCam: c => { if (!field.drill) { S.cam = c; save(); } toast(`Камера: ${CAMS[c]}`); }, onSay: toast, onEvent, onBanner: (...a) => { $('toast').classList.remove('on'); banner(...a); }, onSelect: who, onEnd: finish,
    onWipe: () => { const w = $('wipe'); w.classList.remove('go2'); void w.offsetWidth; w.classList.add('go2'); },
    onStart: () => { $('intro').hidden = true; $('match').classList.remove('walk'); toast(o.train === 'pens' ? 'Прицелься и держи удар: чем дольше, тем сильнее' : o.train === 'shots' ? 'Прими пас и бей. Кнопку удара можно зажать заранее' : coarse ? 'Стик слева, кнопки справа. Удар держи дольше, чтобы бить сильнее' : 'Shift рывок, F пас или смена игрока, Пробел удар, Q подкат, V камера'); }, onFrame: hud,
  }, { cup: cup ? mode : 'Свободный матч', decisive: !!cup && cup !== 'league' && cup !== 'train', ...o, mood });
  document.activeElement?.blur();
}
// счёт и список голов на экране результата
function result2(f) {
  $('eScore').innerHTML = `<span class="b">${names.blue}</span><b>${f.score.blue}:${f.score.red}</b><span class="r">${names.red}</span>`;
  $('eGoals').innerHTML = f.goals.map((g, i) => `<li class="${g.side}"><span>${g.when || `${g.min}′`} ${esc(g.name)}</span>${g.rec ? `<button data-goal="${i}" aria-label="Смотреть гол: ${esc(g.name)}">Смотреть гол</button>` : ''}</li>`).join('');
}
function finish(f) {
  const us = f.score[f.team], them = f.score[f.team === 'red' ? 'blue' : 'red'], win = us > them, score = `${us}:${them}`; document.exitPointerLock?.();
  $('eMenu').textContent = cupId === 'train' ? 'Закончить' : 'В меню'; $('eFame').hidden = true;
  if (cupId === 'train') { advance(S, 1); const id = f.train, b = S.nation.best; let rec = false; if (f.drill) { rec = us > (b[id] ?? 0); b[id] = Math.max(us, b[id] ?? 0); } save(); $('eGrid').hidden = $('eRank').hidden = true; $('eAgain').hidden = false; $('confetti').innerHTML = '';
    $('eT').textContent = 'Тренировка окончена'; $('eS').textContent = f.drill ? `Ты забил ${us} из ${TRIES}.${rec ? ' Это твой новый рекорд!' : ` Рекорд: ${b[id]}.`}` : win ? 'Твоя команда выиграла двусторонку.' : us === them ? 'Двусторонка закончилась вничью.' : 'Другая половина сборной сегодня сильнее.'; result2(f); $('end').hidden = false; $('eAgain').focus(); return; }
  const kind = cupId === 'league' ? (L().po ? (stage(L()) === 'Финал' ? 'final' : 'playoff') : 'league') : cupId ? 'cup' : 'free', got = earn(S, { kind, win, tie: us === them, goals: f.goals.filter(g => g.mine && !g.own).length }); scout();
  if (got.now > got.was) { $('eFame').hidden = false; $('eFame').textContent = `Известность выросла: ${got.now} из 10${got.now >= CALL && got.was < CALL ? '. Скоро напишет сборная' : ''}`; }
  let up = false; // первая победа в карьере поднимает игровой ранг до 2
  advance(S, MATCH_DAYS); if (!cupId) save();
  let news = ''; if (cupId === 'league') { news = result(L(), us, them); save(); } else if (cupId) { const c = S.cups[cupId]; c.res = win ? 'win' : 'loss'; c.score = score; if (win && S.rank < 2) { S.rank = 2; up = true; } if (!win && cupId === 'sd') S.cups.bp = { at: Date.now() + WAIT }; if (!S.club) S.club = invite(S.country, win ? WAIT : WAIT * 2); save(); }
  $('eT').textContent = win ? 'Поздравляем!' : us === them ? 'Ничья' : 'Поражение';
  const l = L(), at = () => `Теперь вы на ${place(l, C().i)}-м месте в лиге.`, lg = { round: at, playoff: () => `${at()} Туры закончены, начинается плей-офф${stage(l) ? `: ваш следующий матч — ${stage(l).toLowerCase()}` : ''}.`, next: () => `Вы прошли дальше: впереди ${stage(l).toLowerCase()}!`, out: () => `Вы выбыли из плей-офф. Чемпион — ${cName(champion(l))}.`, champion: () => 'Вы чемпионы страны!' }[news]?.() || '';
  $('eS').textContent = win ? `${full(S)}, твоя команда победила${lg ? `! ${lg}` : cupId ? ` на турнире ${CUPS[cupId].name}!` : '!'}` : us === them ? `Команды сыграли вничью. ${lg}` : cupId === 'sd' ? 'Не расстраивайся. Загляни в письма через минуту.' : lg || 'В следующий раз получится.';
  if (news === 'champion') $('eT').textContent = 'Чемпионы!'; $('eGrid').hidden = !news;
  $('eRank').hidden = !up; result2(f);
  $('eAgain').hidden = !!cupId && (win || cupId === 'sd' || cupId === 'league');
  $('confetti').innerHTML = win ? Array.from({ length: 70 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${['#dc152c', '#fff', '#2c4fc4'][i % 3]};animation-delay:${-Math.random() * 4}s;animation-duration:${3 + Math.random() * 2}s"></i>`).join('') : '';
  $('end').hidden = false; $(cupId || win ? 'eMenu' : 'eAgain').focus();
}
const rc = $('radar').getContext('2d');
function hud(f) {
  if (!f.replay) voice.tick(); point(f); if (f.replay) { const r = f.replay; if (document.activeElement !== $('rSeek') || r.play) $('rSeek').value = r.t; if (r.play && r.heard !== r.t > r.goalT) { if (r.heard === false) sound.react('goal'); r.heard = r.t > r.goalT; } if (arrows.was !== r.play) { arrows.was = r.play; repUI(); } return; }
  const o = f.ball.owner, m = Math.floor(f.minute), q = Math.floor(f.minute % 1 * 60); $('sB').textContent = f.score.blue; $('sR').textContent = f.score.red; $('clock').textContent = f.drill ? `${Math.min(f.tries, TRIES)}/${TRIES}` : `${String(m).padStart(2, '0')}:${String(q).padStart(2, '0')}`;
  $('holder').textContent = o ? (o.mine ? 'Мяч у тебя' : `Мяч: ${o.name}`) : f.coming ? 'Мяч летит к тебе' : ''; const pt = o === f.me || f.coming ? 'Пас' : 'Сменить'; if ($('tPass').textContent !== pt) $('tPass').textContent = pt; $('power').style.transform = `scaleX(${f.charge})`; $('match').classList.toggle('charging', f.charge > 0);
  $('stam').style.transform = `scaleX(${f.stamina})`; $('speed').textContent = `${Math.round(f.me.v * 3.6)} км/ч`;
  const g = rc, w = 420, h = 272, x = v => w / 2 + v * 3.7, y = v => h / 2 + v * 3.7; g.clearRect(0, 0, w, h); g.fillStyle = '#0a1233cc'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffffff80'; g.lineWidth = 2;
  g.strokeRect(x(-52.5), y(-34), 388.5, 251.6); g.beginPath(); g.moveTo(x(0), y(-34)); g.lineTo(x(0), y(34)); g.moveTo(x(9.15), y(0)); g.arc(x(0), y(0), 34, 0, 7); g.stroke(); g.strokeRect(x(-52.5), y(-20.2), 61, 149); g.strokeRect(x(36), y(-20.2), 61, 149);
  for (const p of f.players) if (!p.mine) { g.fillStyle = p.side === 'red' ? '#ff3b51' : '#5c86ff'; g.beginPath(); g.arc(x(p.x), y(p.z), 6, 0, 7); g.fill(); }
  g.fillStyle = '#ffe45c'; g.beginPath(); g.arc(x(f.ball.x), y(f.ball.z), 5, 0, 7); g.fill();
  g.save(); g.translate(x(f.me.x), y(f.me.z)); g.rotate(-f.me.a); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, 14); g.lineTo(9, -9); g.lineTo(-9, -9); g.fill(); g.restore();
}
$('pauseBtn').onclick = () => setPause(true); $('resume').onclick = () => setPause(false); $('skip').onclick = () => input.press('Space');
$('camBtn').onclick = () => { field.cam = field.nextCam; if (!field.drill) { S.cam = field.cam; save(); } camLabel(); };
// ---------- повтор гола ----------
let goalN = 0;
function openGoal(n) {
  goalN = n; const g = field.goals[n], r = (field.startReplay(g), field.replay); r.angle = +$('replay').dataset.angle || 0; voice.hush(); $('end').hidden = true; $('replay').hidden = false; $('match').classList.add('replaying');
  $('rTitle').textContent = `${g.when || `${g.min}′`} ${g.name}`; $('rSeek').max = r.len; $('rNext').hidden = field.goals.filter(x => x.rec).length < 2; repUI(); $('rPlay').focus();
}
function repUI() { const r = field?.replay; if (!r) return; $('rPlay').textContent = r.play ? 'Пауза' : r.t >= r.len ? 'Ещё раз' : 'Смотреть'; $('rSlow').setAttribute('aria-pressed', r.slow); $('rAngle').textContent = `Ракурс: ${ANGLES[r.angle]}`; }
const closeGoal = () => { field.stopReplay(); $('replay').hidden = true; $('match').classList.remove('replaying'); $('end').hidden = false; };
$('eGoals').onclick = e => { const n = e.target.dataset.goal; if (n !== undefined) openGoal(+n); };
$('rPlay').onclick = () => { const r = field.replay; if (r.t >= r.len) { r.seek(Math.max(0, r.goalT - 5.5)); r.play = true; } else r.play = !r.play; repUI(); };
$('rSlow').onclick = () => { field.replay.slow = !field.replay.slow; repUI(); }; $('rAngle').onclick = () => { const r = field.replay; r.angle = (r.angle + 1) % ANGLES.length; $('replay').dataset.angle = r.angle; r.cut = true; repUI(); };
$('rSeek').oninput = e => { field.replay.play = false; field.replay.seek(+e.target.value); repUI(); }; $('rNext').onclick = () => { do goalN = (goalN + 1) % field.goals.length; while (!field.goals[goalN].rec); openGoal(goalN); }; $('rClose').onclick = closeGoal;
const setVol = () => { if (!D.voice2) { D.voice2 = 1; D.voice = 'duo'; } sound.setVoice(D.voice ||= 'duo'); sound.setCountry(S.country); D.vol ||= { voice: 90, stands: 70 }; for (const k of ['voice', 'stands']) { $('vol-' + k).value = D.vol[k]; sound.volume(k, D.vol[k] / 100); } };
for (const k of ['voice', 'stands']) $('vol-' + k).oninput = e => { D.vol[k] = +e.target.value; sound.volume(k, D.vol[k] / 100); save(); };
$('voiceBtn').onclick = () => { const k = Object.keys(sound.VOICES); D.voice = k[(k.indexOf(D.voice) + 1) % k.length]; sound.setVoice(D.voice); sound.preview(); save(); camLabel(); };
$('commBtn').onclick = () => { S.comm = voice.mode = COMM[(COMM.indexOf(S.comm) + 1) % 3]; voice.hush(); save(); camLabel(); };

// ---------- стрелки: где мяч и где твой футболист ----------
const pv = new THREE.Vector3(), arrows = { arBall: {}, arHero: {} };
function arrow(id, on, x, y, z, from, label) {
  const e = $(id), a = arrows[id]; if (e.hidden !== !on) { e.hidden = !on; a.x = undefined; } if (!on) return;
  const c = field.camera; pv.set(x, y, z).applyMatrix4(c.matrixWorldInverse); const behind = pv.z > -.1; pv.applyMatrix4(c.projectionMatrix); let px = pv.x, py = pv.y; if (behind) { px = -px; py = -Math.abs(py) - 1; }
  const T = 118, B = coarse ? 250 : 130, M = 46; let sx = (px * .5 + .5) * VW, sy = (.5 - py * .5) * VH; const inside = !behind && sx > 24 && sx < VW - 24 && sy > 70 && sy < VH - 20; let rot = 180;
  if (!inside) { const cx = VW / 2, cy = (T + VH - B) / 2, dx = sx - cx, dy = sy - cy, k = Math.min((VW / 2 - M - 20) / Math.abs(dx || 1), ((VH - B - T) / 2) / Math.abs(dy || 1)); sx = cx + dx * k; sy = cy + dy * k; rot = Math.atan2(dx, -dy) * 57.3; } else sy -= 20;
  const q = a.x === undefined || a.in !== inside && Math.hypot(sx - a.x, sy - a.y) > 200 ? 1 : .35; a.x = a.x === undefined ? sx : a.x + (sx - a.x) * q; a.y = a.y === undefined || q === 1 ? sy : a.y + (sy - a.y) * q; a.in = inside;
  e.style.transform = `translate(${a.x.toFixed(1)}px,${a.y.toFixed(1)}px)`; e.firstElementChild.style.transform = `rotate(${rot.toFixed(1)}deg)`; const t = inside ? (id === 'arHero' ? label : '') : `${label} ${Math.round(from)} м`; if (a.t !== t) e.lastElementChild.textContent = a.t = t; e.classList.toggle('edge', !inside);
}
function point(f) {
  const b = f.ball, h = f.hero, m = f.me, on = !f.replay && !f.star && f.phase !== 'intro' && f.phase !== 'over', far = p => Math.hypot(p.x - m.x, p.z - m.z);
  arrow('arBall', on && b.owner !== m, b.x, b.y + .25, b.z, far(b), 'Мяч'); arrow('arHero', on && h !== m, h.x, 2.05 * h.model.root.scale.x, h.z, far(h), S.name);
}
const leave = () => { sound.hold(false); voice.hush(); sound.stop(); $('replay').hidden = true; $('match').classList.remove('replaying'); document.exitPointerLock?.(); field.dispose(); field = null; $('pause').hidden = $('end').hidden = true; show(cupId === 'train' ? 'nation' : 'menu'); tick(); };
$('quit').onclick = $('eMenu').onclick = leave; $('eGrid').onclick = () => { leave(); show('bracket'); }; $('eAgain').onclick = () => play(...again); $('sndBtn').onclick = () => { sound.toggle(); camLabel(); };
$('tPass').onpointerdown = () => input.press('KeyF'); $('tSlide').onpointerdown = () => input.press('KeyQ');
const sh = $('tShoot'); sh.onpointerdown = e => { sh.setPointerCapture(e.pointerId); input.press('Enter'); input.touch.shoot = true; }; sh.onpointerup = sh.onpointercancel = () => input.touch.shoot = false;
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
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (field) setPause(true); cloud.flush(); } else if (cloud.status === 'on') cloud.read().then(late); });
addEventListener('pagehide', () => cloud.flush());
// Ответ базы пришёл, когда игра уже открыта: применяем не во время матча и не посреди правки игрока
function late(docs) {
  if (!docs) return; const scr = document.body.dataset.screen, making = scr === 'create' && !S.created; if (field || !(making || scr === 'menu' || scr === 'players')) return setTimeout(late, 1000, docs);
  const n = JSON.stringify(D.accounts.map(body)); merge(docs); if (n === JSON.stringify(D.accounts.map(body))) return save();
  if (making && D.accounts.some(a => a.players.includes(S))) { $('createBack').hidden = !anyDone(); if (anyDone()) $('err').textContent = 'Нашлись сохранённые игроки. Чтобы выбрать их, нажми «Отмена».'; return save(); }
  const shown = D.accounts.find(a => a.id === acc.id); choose(); if (scr === 'players' && shown) acc = shown; show(S.created ? scr : 'create');
}
const choose = () => { const a = D.accounts.find(x => x.id === D.acc && x.players.some(p => p.id === D.player)) || D.accounts.find(x => done(x).length) || D.accounts[0], p = a.players.find(x => x.id === D.player); select(a, p || done(a)[0] || draft(a)); };

try { await Promise.race([document.fonts.load('900 40px "Sofia Sans Extra Condensed"', 'Ая1'), new Promise(r => setTimeout(r, 2500))]); } catch {}
if (cloud.status === 'wait') {
  $('loadmsg').textContent = 'Загружаем твои аккаунты…'; let timeUp = false; const got = cloud.read();
  await Promise.race([got.then(d => { if (d && !timeUp) merge(d); else if (d) late(d); }), new Promise(r => setTimeout(r, 10000))]); timeUp = true;
}
choose();
show(!S.created ? 'create' : D.accounts.reduce((n, a) => n + done(a).length, 0) > 1 ? 'players' : 'menu'); requestAnimationFrame(frame);
window.game = { get field() { return field; }, get state() { return S; }, get data() { return D; }, post };
