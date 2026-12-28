// Copies automatiques du suivi : une par semaine et par personne, les quatre dernières sont gardées. Partagé avec la version Home Assistant.
// SQLite écrit lui-même le JSON : relire des milliers d'épisodes ici dépasserait le temps de calcul gratuit. Les visionnages sont répartis en huit morceaux, car une ligne de D1 ne dépasse pas 2 Mo.
const KEEP = 4, PARTS = {
  t: "json_group_object(id, json_object('st',st,'fav',fav,'added',added)) FROM tracks", r: 'json_group_object(key, score) FROM ratings',
  l: "json_group_object(id, json_object('name',name,'items',json(items))) FROM lists", k: 'json_group_array(id) FROM skips', a: "json_group_object(id, json_object('name',name,'pic',pic,'added',added)) FROM stars",
};
// Fait la copie d'une personne qui n'en a pas depuis sept jours ; vrai si une copie a été faite. Un suivi vide n'est jamais copié : il ne doit pas chasser les bonnes copies.
export async function copiesTick(DB) {
  const user = await DB.prepare("SELECT s.user FROM settings s WHERE s.key='rev' AND EXISTS (SELECT 1 FROM tracks t WHERE t.user=s.user) AND NOT EXISTS (SELECT 1 FROM copies c WHERE c.user=s.user AND c.day>date('now','-7 days')) LIMIT 1").first('user');
  if (!user) return false;
  const q = (sql) => DB.prepare(sql).bind(user);
  await DB.batch([
    ...Object.entries(PARTS).map(([k, sql]) => q(`INSERT OR REPLACE INTO copies (user,day,part,j) SELECT ?1, date('now'), '${k}', ${sql} WHERE user=?1`)),
    q("INSERT OR REPLACE INTO copies (user,day,part,j) SELECT ?1, date('now'), 'w' || (CAST(substr(title,2) AS INTEGER) % 8), json_group_array(json_array(uid,title,s,e,at)) FROM watches WHERE user=?1 GROUP BY 3"),
    q(`DELETE FROM copies WHERE user=?1 AND day NOT IN (SELECT DISTINCT day FROM copies WHERE user=?1 ORDER BY day DESC LIMIT ${KEEP})`),
  ]);
  return true;
}
export const copiesList = async (DB, user) => (await DB.prepare("SELECT day, sum(CASE WHEN part='t' THEN (SELECT count(*) FROM json_each(j)) ELSE 0 END) AS titles, sum(CASE WHEN part>='w' THEN json_array_length(j) ELSE 0 END) AS views FROM copies WHERE user=?1 GROUP BY day ORDER BY day DESC").bind(user).all()).results;
// Une copie, dans le même format que le fichier téléchargé depuis les réglages ; null si elle n'existe pas.
export async function copyOf(DB, user, day) {
  const rows = (await DB.prepare('SELECT part, j FROM copies WHERE user=?1 AND day=?2').bind(user, day).all()).results; if (!rows.length) return null;
  const p = Object.fromEntries(rows.map((x) => [x.part, x.j])), w = rows.filter((x) => x.part[0] === 'w').map((x) => x.j.slice(1, -1)).join(',');
  return `{"format":"suivi-1","date":"${day}","tracks":${p.t || '{}'},"watches":[${w}],"ratings":${p.r || '{}'},"lists":${p.l || '{}'},"skips":${p.k || '[]'},"stars":${p.a || '{}'}}`;
}
