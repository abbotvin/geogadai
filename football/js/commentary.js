// Комментатор: заранее записанный диктор и субтитры. Говорит только о важном и не тараторит.
import { PHRASES } from './phrases.js';
import * as sound from './sound.js';
import { land } from './countries.js';
const LANDS = new Proxy({}, { get: (_, c) => land(c).of });
export const MODES = { voice: 'голос и текст', text: 'только текст', off: 'выключен' };
// важность 0…4; chance — как часто вообще комментировать; rest — пауза (с) до следующей такой же фразы
const RULES = {
  goal: [4], heroGoal: [4], goalfar: [4], goalpen: [4], equal: [4], double: [4], hat: [4], own: [4], pen: [4], win: [4], loss: [4], draw: [4], half: [4], extra: [4],
  walk: [3], walkbig: [3], kickoff: [3], second: [3], post: [3], bar: [3], save: [3], card: [3], foul: [3, .8], cheer: [3],
  farshot: [2, .7, 12], shot: [2, .35, 12], danger: [2, .5, 16], tackle: [2, .7, 12], miss: [2, .7, 8], block: [2, .6, 10], late: [2, 1, 40], corner: [1, .6, 15], catch: [1, .35, 20],
  hero: [1, .4, 30], long: [1, .5, 25], steal: [0, .12, 25], restart: [1, .6], calm: [0, .8, 22],
};
const GOALS = new Set(['goal', 'goalfar', 'goalpen', 'equal', 'double', 'hat']);
const ALIAS = { walkclub: 'walk', time: 'calm' }, SCORED = new Set(['goal', 'heroGoal', 'goalfar', 'goalpen', 'equal', 'double', 'hat', 'own', 'half', 'win', 'loss', 'draw']), NAMED = new Set(['goal', 'heroGoal', 'goalfar', 'goalpen', 'equal', 'double', 'hat', 'own', 'save', 'card', 'foul', 'tackle', 'hero', 'farshot', 'shot', 'danger']);

// что добавляет второй комментатор после первого: тип фразы и как часто
const REPLY = { goal: ['xgoal', .85], heroGoal: ['xgoal', .85], goalfar: ['xgoal', .85], goalpen: ['xgoal', .4], equal: ['xgoal', .5], double: ['xgoal', .6], hat: ['xgoal', .6], own: ['xown', .9], save: ['xsave', .5], miss: ['xmiss', .45], post: ['xpost', .7], bar: ['xpost', .7], foul: ['xfoul', .4], card: ['xfoul', .5], pen: ['xpen', .9], tackle: ['xtackle', .35], half: ['xhalf', 1], walk: ['xwalk', .9], walkbig: ['xwalk', .9], win: ['xwin', 1], loss: ['xloss', 1], draw: ['xdraw', 1], calm: ['xcalm', .55] };
const CRY = ['Го-о-о-ол!', 'Го-о-о-о-о-ол!', 'Го-ол! Го-о-о-ол!'];

export class Commentator {
  constructor(show) { this.show = show; this.mode = 'voice'; this.big = false; this.reset(); this.bag = {}; }
  reset() { this.until = 0; this.prio = -1; this.queue = this.reply = null; this.last = {}; }
  // фразы одного типа идут вперемешку и не повторяются, пока не прозвучат все
  pick(type, mood) { const bad = { day: /вечер/i, rain: /Погода отличная|отличном состоянии/ }[mood]; for (let n = 0; ; n++) { const i = this.next(type); if (n > 5 || !bad?.test(PHRASES[type][i])) return i; } } // комментатор не хвалит погоду в дождь
  next(type) { let b = this.bag[type]; if (!b?.length) { b = PHRASES[type].map((_, i) => i).sort(() => Math.random() - .5); if (b.length > 1 && b.at(-1) === this.bag[type + '!']) b.reverse(); this.bag[type] = b; } return this.bag[type + '!'] = b.pop(); }
  say(type, d = {}) {
    type = ALIAS[type] || type; if (type === 'walk' && this.big) type = 'walkbig'; if (type === 'goal' && d.hero) type = 'heroGoal'; const r = RULES[type]; if (this.mode === 'off' || !r) return;
    const now = performance.now() / 1000, [pr, chance = 1, rest = 0] = r, gap = pr >= 3 ? 0 : pr === 2 ? 2 : 5; if (now < (this.last[type] ?? -99) + rest) return;
    if (now < this.until) { if (pr < 3) return; if (pr <= this.prio) { this.queue = [type, d, now]; return; } } // важное перебивает, равное ждёт очереди
    else if (now < this.until + gap) return;
    if (Math.random() > chance) return; const i = this.pick(type, d.mood), ids = [type + i], pre = [], sc = SCORED.has(type) && 's' + d.s?.replace(':', '_');
    let text = PHRASES[type][i]; const from = d.land && type === 'heroGoal' && Math.random() < .45 ? 'g_' : d.land && type === 'hero' && d.first ? 'c_' : '';
    if (from && sound.has(from + d.land)) { const t = LANDS[d.land]; ids.unshift(from + d.land); pre.push(from === 'g_' ? `Гол! Забивает представитель ${t}!` : `В игре представитель ${t}.`); if (from === 'c_') { ids.length = 1; text = ''; } }
    else if ((GOALS.has(type) || type === 'heroGoal') && Math.random() < .65) { const c = Math.random() * CRY.length | 0; if (sound.has('cry' + c)) { ids.unshift('cry' + c); pre.push(CRY[c]); d = { ...d, num: 0 }; } } // протяжный крик вместо номера
    text = [...pre, text].filter(Boolean).join(' ');
    if (GOALS.has(type) && d.num) ids.push('n' + d.num); if (sc && sound.has(sc)) ids.push(sc); // гол: кто забил и какой счёт
    const note = [NAMED.has(type) && d.p, SCORED.has(type) && d.s].filter(Boolean).join(', '); this.last[type] = now; this.prio = pr; this.queue = null; this.text = text; this.show(text, note);
    const len = this.mode === 'voice' ? sound.speak(ids) : 0; this.until = now + (len || 1 + text.length * .05); const r2 = REPLY[type]; this.reply = r2 && sound.duo() && Math.random() < r2[1] ? { type: r2[0], mood: d.mood, at: this.until + .15 } : null;
  }
  // второй комментатор отвечает, как только первый договорил; новое событие отменяет ответ
  answer(now) { const { type: t, mood } = this.reply; this.reply = null; const i = this.pick(t, mood), text = PHRASES[t][i]; this.show(text, 'Второй комментатор'); this.prio = 0; const len = this.mode === 'voice' ? sound.speak([t + i], 'expert') : 0; this.until = now + (len || 1 + text.length * .05); }
  tick() { const now = performance.now() / 1000; if (now < this.until) return; if (this.reply && !this.queue) { if (now >= this.reply.at) this.answer(now); return; } if (this.queue) { const [t, d, at] = this.queue; this.queue = null; if (now - at < 5) return this.say(t, d); } if (now > this.until + .9) this.show(''); }
  hush() { sound.hush(); this.reset(); this.show(''); }
}
