// « Dispo chez toi » : prévenir quand un film de la liste, pas encore vu, arrive sur une plateforme de la personne. Partagé avec la version Home Assistant.
// TMDB (données de JustWatch) dit seulement où un film est disponible aujourd'hui : on relit chaque film une fois par jour et on note le jour où une plateforme apparaît.
const REGION = 'US';
const DAY = 864e5, HOLE = 14, STALE = 10; // une absence de moins de 14 jours est un trou dans les données, pas un départ ; après 10 jours sans lecture, on repart de zéro
const shift = (d, n) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10);
const paris = () => new Date().toLocaleDateString('sv-SE', { timeZone: process.env.TZ || 'Europe/Paris' });

// l : { plateforme: [jour d'arrivée, dernier jour où elle y était] }. Jour vide : déjà là à la première lecture, donc rien à annoncer.
export function follow(old, ids, now) {
  const known = !!old?.day && old.day >= shift(now, -STALE), was = known ? JSON.parse(old.l) : {}, l = {};
  for (const [p, [first, last]] of Object.entries(was)) if (last > shift(now, -HOLE)) l[p] = [first, last];
  for (const p of ids) l[p] = [l[p] ? l[p][0] : known ? now : '', now];
  return l;
}
const REST = (DB, at) => DB.prepare("INSERT OR REPLACE INTO settings (user,key,value) VALUES ('*',?1,?2)").bind('offrest' + REGION, String(at));
// Relit quelques films, et rend true s'il y en avait. Une fois tout à jour, on ne recherche plus rien pendant une demi-heure.
export async function offersTick(DB, tmdb, lot = 2) {
  const now = Date.now(); if (Number(await DB.prepare("SELECT value FROM settings WHERE user='*' AND key=?1").bind('offrest' + REGION).first('value')) > now) return;
  const todo = (await DB.prepare(`SELECT DISTINCT t.id, o.day, o.l FROM settings p JOIN people u ON u.user=p.user JOIN tracks t ON t.user=p.user AND t.id>='f' AND t.id<'g' AND t.st='on' LEFT JOIN offers o ON o.id=t.id AND o.reg=?1
    WHERE p.key='plats' AND p.value->>'r'=?1 AND p.value->>'l'<>'[]' AND (o.id IS NULL OR o.due<?2) AND NOT EXISTS (SELECT 1 FROM watches w WHERE w.user=t.user AND w.title=t.id) LIMIT ${lot}`).bind(REGION, now).all()).results;
  if (!todo.length) { await REST(DB, now + 18e5).run(); return; }
  // Repoussés d'abord d'une heure : une panne, ou un passage coupé, ne bloque pas les films suivants.
  await DB.batch(todo.map((x) => DB.prepare("INSERT INTO offers (id,reg,due) VALUES (?1,?2,?3) ON CONFLICT (id,reg) DO UPDATE SET due=?3").bind(x.id, REGION, now + 36e5)));
  const day = paris(), done = [];
  await Promise.all(todo.map(async (x) => {
    let d; try { d = await tmdb('movie/' + x.id.slice(1), { append_to_response: 'watch/providers' }); } catch (e) { console.error('plateformes', x.id, e.message); return; }
    const o = d?.['watch/providers']?.results?.US || {}, ids = new Set([...(o.flatrate || []), ...(o.free || []), ...(o.ads || [])].map((p) => p.provider_id)); // ni location, ni achat
    const l = follow(x, ids, day), last = Object.values(l).map((v) => v[0]).sort().at(-1) || '';
    done.push(DB.prepare('UPDATE offers SET due=?3, day=?4, last=?5, l=?6, title=?7, pic=?8 WHERE id=?1 AND reg=?2').bind(x.id, REGION, now + (d ? 20 * 36e5 : 14 * DAY), day, last, JSON.stringify(l), d?.title || '', d?.poster_path || ''));
  }));
  if (done.length) await DB.batch(done);
  return true;
}

const chosen = async (DB, user) => { const v = JSON.parse(await DB.prepare("SELECT value FROM settings WHERE user=?1 AND key='plats'").bind(user).first('value') || 'null'); return v?.r === REGION ? v.l : null; };
// Films de la liste arrivés depuis `from` : { id, d, title, pic, on }. Un film déjà présent sur une autre des plateformes de la personne n'est pas une nouvelle.
export async function arrivals(DB, user, from, plats) {
  plats ||= await chosen(DB, user); if (!plats?.length) return [];
  const rows = (await DB.prepare(`SELECT o.id, o.day, o.l, o.title, o.pic FROM tracks t JOIN offers o ON o.id=t.id AND o.reg=?2 WHERE t.user=?1 AND t.id>='f' AND t.id<'g' AND t.st='on' AND o.last>=?3 AND NOT EXISTS (SELECT 1 FROM watches w WHERE w.user=t.user AND w.title=t.id)`).bind(user, REGION, from).all()).results, out = [];
  for (const x of rows) {
    const l = JSON.parse(x.l), here = plats.filter(([p]) => l[p]?.[1] === x.day), d = here.map(([p]) => l[p][0]).sort()[0];
    if (d && d >= from) out.push({ id: x.id, d, title: x.title, pic: x.pic, on: here.map((p) => p[1]) });
  }
  return out;
}
// Page de l'appli : les plateformes choisies (null : jamais demandé) et les arrivées des deux dernières semaines.
export async function offersApi(DB, user, body) {
  if (body) {
    const l = body.plats;
    if (!Array.isArray(l) || l.length > 60 || !l.every((x) => Array.isArray(x) && x.length === 2 && /^\d{1,7}$/.test(x[0]) && typeof x[1] === 'string' && x[1] && x[1].length <= 100)) throw new RangeError('Operation rejected');
    await DB.batch([DB.prepare("INSERT OR REPLACE INTO settings (user,key,value) VALUES (?1,'plats',?2)").bind(user, JSON.stringify({ r: REGION, l })), REST(DB, 0)]);
  }
  const plats = await chosen(DB, user);
  return { plats, l: (await arrivals(DB, user, shift(paris(), -14), plats)).map((x) => [x.id, x.d, x.title, x.pic, x.on]) };
}
