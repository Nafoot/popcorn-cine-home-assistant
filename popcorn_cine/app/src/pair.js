// Synchronisation entre deux Popcorn Ciné : l'appli en ligne répond, celle de Home Assistant appelle.
// Des déclencheurs notent dans `changes` la dernière modification de chaque élément. Une ligne échangée : [type, clé, valeurs ou null, date].
const KINDS = {
  w: { table: 'watches', key: 'uid', cols: ['title', 's', 'e', 'at'] }, t: { table: 'tracks', key: 'id', cols: ['st', 'fav', 'added'] },
  r: { table: 'ratings', key: 'key', cols: ['score'] }, l: { table: 'lists', key: 'id', cols: ['name', 'items'] }, k: { table: 'skips', key: 'id', cols: [] },
  a: { table: 'stars', key: 'id', cols: ['name', 'pic', 'added'] }, n: { table: 'reads', key: 'id', cols: [] },
};
// Les images du profil (type `p`) sont rangées dans les réglages : [marque, JPEG en base64], ou ['', null] pour le dégradé. La marque suffit à savoir si l'image a changé.
const PIC = (user, k) => `(SELECT json_array(x.value,(SELECT value FROM settings WHERE user=${user} AND key='pic:'||${k})) FROM settings x WHERE x.user=${user} AND x.key='picv:'||${k})`;
export const PAGE = 1000;
const whole = (v, max) => Number.isInteger(v) && v >= 0 && v <= max, date = (v) => typeof v === 'string' && /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(v), text = (v, max) => typeof v === 'string' && v.length <= max;
const TITLE = /^[sf]\d{1,9}$/, UID = /^[\w-]{4,40}$/;
const CHECK = {
  w: (k, v) => UID.test(k) && (!v || TITLE.test(v[0]) && whole(v[1], 1e5) && whole(v[2], 1e5) && date(v[3])), t: (k, v) => TITLE.test(k) && (!v || ['on', 'paused', 'off'].includes(v[0]) && whole(v[1], 1) && date(v[2])),
  r: (k, v) => /^[sf]\d{1,9}(\/\d{1,4}){0,2}$/.test(k) && (!v || whole(v[0], 10)), l: (k, v) => UID.test(k) && (!v || text(v[0], 200) && text(v[1], 1e6) && Array.isArray(JSON.parse(v[1]))), k: (k) => TITLE.test(k), n: (k) => /^[sf]\d{1,9}\.\d{4}-\d\d-\d\d-?$/.test(k),
  a: (k, v) => /^p\d{1,9}$/.test(k) && (!v || text(v[0], 200) && !!v[0] && text(v[1], 90) && /^(\/[\w-]{1,80}\.\w{3,4})?$/.test(v[1]) && date(v[2])),
  p: (k, v) => ['banner', 'avatar'].includes(k) && !!v && (v[0] === '' ? v[1] === null : /^[0-9a-f]{8}$/.test(v[0]) && text(v[1], 1.4e6) && /^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(v[1])),
};
export function valid(rows) {
  try { return Array.isArray(rows) && rows.length <= PAGE && rows.every((r) => Array.isArray(r) && r.length === 4 && Object.hasOwn(CHECK, r[0]) && typeof r[1] === 'string' && (r[2] === null || Array.isArray(r[2]) && r[2].length === (r[0] === 'p' ? 2 : KINDS[r[0]].cols.length)) && whole(r[3], 1e14) && CHECK[r[0]](r[1], r[2])); } catch { return false; }
}
export const top = (DB, user) => DB.prepare('SELECT coalesce(max(n),0) AS n FROM changes WHERE user=?1').bind(user);

// Ce qui a changé depuis `since`, dans l'ordre. SQLite écrit le JSON lui-même.
export const delta = (DB, user, since) => DB.prepare(`SELECT c.n, json_array(c.t, c.k, json(CASE c.t ${Object.entries(KINDS).map(([t, x]) => `WHEN '${t}' THEN (SELECT json_array(${x.cols.map((y) => 'x.' + y).join(',')}) FROM ${x.table} x WHERE x.user=c.user AND x.${x.key}=c.k)`).join(' ')} WHEN 'p' THEN ${PIC('c.user', 'c.k')} END), c.at) AS j FROM changes c WHERE c.user=?1 AND c.n>?2 ORDER BY c.n LIMIT ${PAGE}`).bind(user, since);
// Tout le suivi, pour la première fois. Groupé par titre : une seule ligne dépasserait la taille permise.
export const full = (DB, user) => [...Object.entries(KINDS).map(([t, x]) => DB.prepare(`SELECT group_concat(json_array('${t}',${x.key},json_array(${x.cols.join(',')}),0)) AS j FROM ${x.table} WHERE user=?1 GROUP BY ${t === 'w' ? 'title' : x.key}`).bind(user)),
  DB.prepare(`SELECT json_array('p',substr(y.key,6),json(${PIC('y.user', 'substr(y.key,6)')}),0) AS j FROM settings y WHERE y.user=?1 AND y.key IN ('picv:banner','picv:avatar') AND y.value<>''`).bind(user)];

// Applique des lignes reçues. Rien n'est réécrit si la valeur est déjà la bonne, sinon les deux applis se renverraient tout sans fin.
// Un changement fait ici depuis `since` et plus récent que la ligne reçue est gardé. `first` : première synchro, seulement ce qui manque.
export function apply(DB, user, rows, since, first) {
  const out = [];
  for (const [t, x] of Object.entries(KINDS)) {
    const newer = `NOT EXISTS (SELECT 1 FROM changes c WHERE c.user=?1 AND c.t='${t}' AND c.k=j.value->>1 AND c.n>?3 AND c.at>(j.value->>3))`;
    const set = rows.filter((r) => r[0] === t && r[2]), gone = first ? [] : rows.filter((r) => r[0] === t && !r[2]);
    if (set.length) out.push(DB.prepare(`INSERT INTO ${x.table} (${['user', x.key, ...x.cols].join(',')}) SELECT ?1, j.value->>1${x.cols.map((_, i) => `, j.value->2->>${i}`).join('')} FROM json_each(?2) j WHERE ${newer} ON CONFLICT (user,${x.key}) DO ${first || !x.cols.length ? 'NOTHING' : `UPDATE SET ${x.cols.map((c) => `${c}=excluded.${c}`).join(', ')} WHERE ${x.cols.map((c) => `${c} IS NOT excluded.${c}`).join(' OR ')}`}`).bind(user, JSON.stringify(set), since));
    if (gone.length) out.push(DB.prepare(`DELETE FROM ${x.table} WHERE user=?1 AND ${x.key} IN (SELECT j.value->>1 FROM json_each(?2) j WHERE ${newer})`).bind(user, JSON.stringify(gone), since));
  }
  // Une image par requête, car chacune peut peser plus d'un mégaoctet. L'image d'abord, sa marque ensuite : c'est elle qui dit s'il faut écrire.
  for (const [, k, v, at] of rows.filter((r) => r[0] === 'p')) {
    const mark = "(SELECT value FROM settings WHERE user=?1 AND key='picv:'||?2)", when = `NOT EXISTS (SELECT 1 FROM changes c WHERE c.user=?1 AND c.t='p' AND c.k=?2 AND c.n>?3 AND c.at>?4) AND ${first ? `coalesce(${mark},'')='' AND ?5<>''` : `${mark} IS NOT ?5`}`;
    out.push(v[1] === null ? DB.prepare(`DELETE FROM settings WHERE user=?1 AND key='pic:'||?2 AND ${when}`).bind(user, k, since, at, v[0]) : DB.prepare(`INSERT OR REPLACE INTO settings (user,key,value) SELECT ?1,'pic:'||?2,?6 WHERE ${when}`).bind(user, k, since, at, v[0], v[1]),
      DB.prepare(`INSERT OR REPLACE INTO settings (user,key,value) SELECT ?1,'picv:'||?2,?5 WHERE ${when}`).bind(user, k, since, at, v[0]));
  }
  return out;
}
// Prévient les appareils ouverts qu'il y a du nouveau, sauf si rien n'a changé.
export const touch = (DB, user, before) => DB.prepare("INSERT OR REPLACE INTO settings (user,key,value) SELECT ?1,'rev',?2 WHERE (SELECT coalesce(max(n),0) FROM changes WHERE user=?1)>?3").bind(user, crypto.randomUUID(), before);

// Réponse à l'autre appli : { since: dernier numéro reçu, 0 pour tout, -1 pour rien ; rows ; first }
export async function answer(request, DB, token) {
  const say = (body, status = 200) => new Response(body, { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
  const user = request.method === 'POST' && await DB.prepare("SELECT user FROM settings WHERE key='pair' AND value=?1").bind(token).first('user');
  if (!user) return say('{}', 404);
  if (Number(request.headers.get('content-length')) > 4e6) return say('{}', 413);
  const m = await request.json().catch(() => null), since = m?.since;
  if (!Number.isInteger(since) || since < -1 || !valid(m.rows)) return say('{}', 400);
  const before = await top(DB, user).first('n'), read = since < 0 ? [] : since === 0 ? full(DB, user) : [delta(DB, user, since)];
  // Une seule transaction : lire, appliquer, puis relever le dernier numéro. L'autre appli ne reçoit donc pas ce qu'elle vient d'envoyer.
  const done = await DB.batch([...read, ...(m.rows.length ? [...apply(DB, user, m.rows, Math.max(since, 0), !!m.first), touch(DB, user, before)] : []), top(DB, user)]);
  const got = done.slice(0, read.length).flatMap((x) => x.results), more = since > 0 && got.length === PAGE;
  return say(`{"rows":[${got.map((r) => r.j).join(',')}],"cursor":${more ? got[PAGE - 1].n : done[done.length - 1].results[0].n},"more":${more}}`);
}

export async function pairApi(DB, user, body) {
  if (body?.do === 'new') await DB.prepare("INSERT OR REPLACE INTO settings (user,key,value) VALUES (?1,'pair',?2)").bind(user, [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join('')).run();
  else if (body?.do === 'off') await DB.prepare("DELETE FROM settings WHERE user=?1 AND key='pair'").bind(user).run();
  return { token: await DB.prepare("SELECT value FROM settings WHERE user=?1 AND key='pair'").bind(user).first('value') || '' };
}
