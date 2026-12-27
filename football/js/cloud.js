// Сохранение в базе артефакта: личный раздел зрителя, data/users/<id>. Каждый аккаунт — отдельная запись { at, body } или { at, gone }.
const wait = ms => new Promise(r => setTimeout(r, ms)), temporary = e => !['invalid_argument', 'quota_exceeded', 'revoked', 'not_granted', 'capability_disabled', 'capability_removed', 'transform_error'].includes(e?.code);
let col = null, synced = {}, ready = false, busy = false, timer = 0, source = () => [], fails = 0;
export let status = window.claude?.use ? 'wait' : 'local'; // wait — ещё не ответила, on — работает, local — только браузер, error — не записалось
export let onStatus = () => { }; export const watch = f => onStatus = f;
const set = s => { if (s !== status) { status = s; onStatus(); } };
// Читает все записи; null — базы здесь нет. Пока ответ не подтверждён сервером, ничего не пишем.
export async function read() {
  if (!window.claude?.use) return null;
  try {
    if (!col) { const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]), id = await user?.id(); if (!db || !id) { set('local'); return null; } col = db.collection('data/users/' + id); }
    for (let i = 0; ; i++) {
      try { const s = await col.limit(1000).get(); if (!s.metadata?.fromCache) return s.docs.map(d => ({ id: d.id, ...JSON.parse(JSON.stringify(d.data())) })); } catch (e) { if (!temporary(e)) throw e; }
      await wait(Math.min(30000, 800 * 2 ** i));
    }
  } catch { set('local'); return null; }
}
export function merged(docs) { for (const d of docs) synced[d.id] = d.at; ready = true; set('on'); push(0); }
export const from = f => source = f; // f() → [{ id, at, body | gone }]
export function push(ms = 400) { if (!ready) return; clearTimeout(timer); timer = setTimeout(flush, ms); }
export async function flush() { // по одной записи за раз и только то, что изменилось
  clearTimeout(timer); if (!ready || busy) return; busy = true;
  try {
    for (let r; r = source().find(x => synced[x.id] !== x.at);) { const { id, at } = r, doc = JSON.parse(JSON.stringify(r.gone ? { at, gone: true } : { at, body: r.body })); await col.doc(id).set(doc); synced[id] = at; }
    fails = 0; set('on');
  } catch (e) { set('error'); if (temporary(e)) timer = setTimeout(flush, Math.min(60000, 1500 * 2 ** fails++)); }
  busy = false;
}
