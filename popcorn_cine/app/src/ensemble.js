// Entre proches : réponses aux conseils, listes partagées, demandes pour le NAS de quelqu'un. Fichier identique dans l'appli en ligne et dans la version Home Assistant.
import { NAME, PIC, TITLE, POSTER } from './people.js';
const refuse = (m) => { throw new RangeError(m); };
const MAX_LISTS = 20, MAX_WHO = 30, MAX_TITLES = 100, MAX_WISHES = 10, AGAIN = 30, SHOWN = 60; // demandes par jour ; jours avant de redemander un titre refusé ; jours affichés
const ANSWERS = { love: 'a adoré', bien: 'a bien aimé', bof: 'n’a pas accroché', non: 'passe son tour' };
const since = (d) => new Date(Date.now() - d * 864e5).toISOString(), newId = () => crypto.randomUUID().replace(/-/g, '').slice(0, 16);
const text = (v, max, one) => String(v ?? '').replace(one ? /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g : /[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, one ? ' ' : '').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
const title = (b) => { const t = text(b.title, 200, true); if (!TITLE.test(b.t) || !t) refuse('Demande refusée.'); return [b.t, t, POSTER.test(b.poster) ? b.poster : '']; };
const code = (s, e) => `S${String(s).padStart(2, '0')}E${String(e).padStart(2, '0')}`;

// Ce qui vient d'arriver, dit simplement. `eps` : [saison, épisode].
export function arrivee(id, eps = []) {
  if (id[0] === 'f') return 'Le film est sur le NAS';
  const l = eps.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (l.length < 2) return l.length ? `${code(...l[0])} est sur le NAS` : 'La série est sur le NAS';
  return l.every((x) => x[0] === l[0][0]) ? `Saison ${l[0][0]} : ${l.length} épisodes sur le NAS` : `${l.length} épisodes sur le NAS`;
}

const face = (r) => ({ id: r.id, name: r.name, pic: r.pic || '' });
export async function ensembleOf(DB, user) {
  const q = (sql, ...v) => DB.prepare(sql).bind(user, ...v), ME = '(SELECT id FROM people WHERE user=?1)', MINE = 'SELECT list FROM commons_who WHERE user=?1';
  const [replies, avis, lists, members, titles, got, sent, chez] = (await DB.batch([
    q(`SELECT p.id, ${NAME} AS name, ${PIC} AS pic, r.id AS title, r.title AS label, r.poster, r.v, r.at FROM replies r JOIN people p ON p.id=r.who WHERE r.user=?1 AND r.done=0 ORDER BY r.at DESC LIMIT 30`),
    q(`SELECT p.id, ${NAME} AS name, ${PIC} AS pic, r.id AS title, r.title AS label, r.poster, r.at FROM recos r JOIN people p ON p.user=r.user WHERE r.who=${ME} AND r.done=2 AND r.at>?2 ORDER BY r.at DESC LIMIT 60`, since(365)),
    q(`SELECT id, name, user=?1 AS own FROM commons WHERE id IN (${MINE}) ORDER BY at DESC`),
    q(`SELECT w.list, p.id, ${NAME} AS name, ${PIC} AS pic FROM commons_who w JOIN people p ON p.user=w.user WHERE w.list IN (${MINE}) AND w.user<>?1 ORDER BY w.at`),
    q(`SELECT t.list, t.id, t.title, t.poster, t.user=?1 AS own, (SELECT value FROM settings WHERE user=t.user AND key='name') AS name FROM commons_titles t WHERE t.list IN (${MINE}) ORDER BY t.at DESC`),
    q(`SELECT w.id AS wish, p.id, ${NAME} AS name, ${PIC} AS pic, w.t, w.title, w.poster, w.sais, w.note, w.at FROM wishes w JOIN people p ON p.user=w.user WHERE w.who=?1 AND w.st=0 ORDER BY w.at LIMIT 50`),
    q(`SELECT w.id AS wish, p.id, ${NAME} AS name, ${PIC} AS pic, w.t, w.title, w.poster, w.sais, w.st, w.seen, w.at FROM wishes w JOIN people p ON p.user=w.who WHERE w.user=?1 AND w.at>?2 ORDER BY w.at DESC LIMIT 60`, since(SHOWN)),
    q(`SELECT p.id, p.user=?1 AS me FROM settings s JOIN people p ON p.user=s.user WHERE s.key='chez' AND p.seen IS NOT NULL`),
  ])).map((x) => x.results);
  const wish = (w) => ({ wish: w.wish, ...face(w), t: w.t, title: w.title, poster: w.poster, sais: JSON.parse(w.sais), at: w.at }), reco = (r) => ({ ...face(r), title: r.title, label: r.label, poster: r.poster, at: r.at });
  return {
    replies: replies.filter((r) => r.name).map((r) => ({ ...reco(r), v: r.v })), avis: avis.filter((r) => r.name).map(reco),
    lists: lists.map((l) => ({ id: l.id, name: l.name, own: !!l.own, who: members.filter((m) => m.list === l.id && m.name).map(face), titles: titles.filter((t) => t.list === l.id).map((t) => [t.id, t.title, t.poster, t.own ? '' : t.name || '']) })),
    wishes: got.filter((w) => w.name).map((w) => ({ ...wish(w), note: w.note })), sent: sent.filter((w) => w.name).map((w) => ({ ...wish(w), st: w.st, seen: w.seen === w.st })),
    chez: chez.filter((x) => !x.me).map((x) => x.id), nas: chez.some((x) => x.me),
  };
}

// `tell(compte, message)` prévient le téléphone de quelqu'un.
export async function ensembleApi(DB, user, body, tell) {
  const q = (sql, ...v) => DB.prepare(sql).bind(user, ...v), now = new Date().toISOString();
  const from = async () => await q("SELECT value FROM settings WHERE user=?1 AND key='name'").first('value') || refuse('Indique d’abord ton prénom dans les réglages.');
  const account = async (id) => await q('SELECT user FROM people WHERE id=?2 AND user<>?1 AND seen IS NOT NULL', String(id)).first('user') || refuse('Cette personne n’est plus dans ton cercle.');
  const list = async (id) => await q('SELECT c.id, c.name, c.user=?1 AS own FROM commons c JOIN commons_who w ON w.list=c.id AND w.user=?1 WHERE c.id=?2', String(id)).first() || refuse('Cette liste n’existe plus.');
  const others = async (id) => (await q('SELECT user FROM commons_who WHERE list=?2 AND user<>?1', id).all()).results.map((x) => x.user);

  if (body.do === 'repondre') { // réponse à un conseil reçu
    if (!ANSWERS[body.v] || !TITLE.test(body.t)) refuse('Demande refusée.');
    const to = await account(body.id), r = await q('SELECT title, poster FROM recos WHERE user=?2 AND who=(SELECT id FROM people WHERE user=?1) AND id=?3', to, body.t).first(), name = await from(); if (!r) refuse('Ce conseil n’existe plus.');
    await DB.batch([q('UPDATE recos SET done=1 WHERE user=?2 AND who=(SELECT id FROM people WHERE user=?1) AND id=?3', to, body.t),
      q('INSERT INTO replies (user,who,id,v,title,poster,at) SELECT ?2, id, ?3, ?4, ?5, ?6, ?7 FROM people WHERE user=?1 ON CONFLICT (user,who,id) DO UPDATE SET v=excluded.v, at=excluded.at, done=0', to, body.t, body.v, r.title, r.poster, now)]);
    tell?.(to, { kind: 'recos', title: r.title, body: `${name} ${ANSWERS[body.v]}`, url: '/#/notifications', image: r.poster, tag: 'reponse-' + body.t });
  } else if (body.do === 'read') await q('UPDATE replies SET done=1 WHERE user=?1 AND who=?2 AND id=?3', String(body.id), String(body.t)).run();

  else if (body.do === 'liste') { // nouvelle liste partagée
    const name = text(body.name, 60, true), who = [...new Set(Array.isArray(body.who) ? body.who.map(String) : [])]; if (!name) refuse('Donne un nom à la liste.'); if (!who.length) refuse('Choisis au moins une personne.'); if (who.length > MAX_WHO) refuse('Demande refusée.');
    const by = await from(), to = []; for (const id of who) to.push(await account(id));
    if (await q('SELECT count(*) AS n FROM commons WHERE user=?1').first('n') >= MAX_LISTS) refuse(`Tu as déjà ${MAX_LISTS} listes partagées. Supprimes-en une d’abord.`);
    const id = newId(); await DB.batch([q('INSERT INTO commons (id,name,user,at) VALUES (?2,?3,?1,?4)', id, name, now), ...[user, ...to].map((u) => DB.prepare('INSERT INTO commons_who (list,user,at) VALUES (?1,?2,?3)').bind(id, u, now))]);
    if (body.t) { const [t, label, poster] = title(body); await q('INSERT INTO commons_titles (list,id,title,poster,user,at) VALUES (?2,?3,?4,?5,?1,?6)', id, t, label, poster, now).run(); }
    for (const u of to) tell?.(u, { kind: 'listes', title: name, body: `${by} partage cette liste avec toi`, url: '/#/commune/' + id, tag: 'liste-' + id });
  } else if (body.do === 'inviter') {
    const l = await list(body.id), to = await account(body.who), by = await from(); if ((await others(l.id)).length + 1 >= MAX_WHO) refuse('Demande refusée.');
    if ((await DB.prepare('INSERT OR IGNORE INTO commons_who (list,user,at) VALUES (?1,?2,?3) RETURNING user').bind(l.id, to, now).all()).results.length) tell?.(to, { kind: 'listes', title: l.name, body: `${by} partage cette liste avec toi`, url: '/#/commune/' + l.id, tag: 'liste-' + l.id });
  } else if (body.do === 'ajouter') {
    const l = await list(body.id), [t, label, poster] = title(body), by = await from();
    if (await DB.prepare('SELECT count(*) AS n FROM commons_titles WHERE list=?1').bind(l.id).first('n') >= MAX_TITLES) refuse(`Une liste partagée contient ${MAX_TITLES} titres au plus.`);
    if ((await q('INSERT OR IGNORE INTO commons_titles (list,id,title,poster,user,at) VALUES (?2,?3,?4,?5,?1,?6) RETURNING id', l.id, t, label, poster, now).all()).results.length) for (const u of await others(l.id)) tell?.(u, { kind: 'listes', title: l.name, body: `${by} a ajouté ${label}`, url: '/#/commune/' + l.id, image: poster, tag: 'liste-' + l.id });
  } else if (body.do === 'enlever') { const l = await list(body.id); await DB.prepare('DELETE FROM commons_titles WHERE list=?1 AND id=?2').bind(l.id, String(body.t)).run(); }
  else if (body.do === 'quitter') { // celui qui l'a créée la supprime pour tout le monde
    const l = await list(body.id);
    if (l.own) await DB.batch(['commons_titles WHERE list', 'commons_who WHERE list', 'commons WHERE id'].map((x) => DB.prepare(`DELETE FROM ${x}=?1`).bind(l.id))); else await q('DELETE FROM commons_who WHERE user=?1 AND list=?2', l.id).run();
  }

  // Le NAS d'un proche : il choisit de recevoir des demandes, et c'est son appli qui les transmet à Séance. Celui qui demande n'a accès à rien.
  else if (body.do === 'nas') await (body.on ? q("INSERT OR REPLACE INTO settings (user,key,value) VALUES (?1,'chez','1')") : q("DELETE FROM settings WHERE user=?1 AND key='chez'")).run();
  else if (body.do === 'demande') {
    const [t, label, poster] = title(body), to = await account(body.id), by = await from(), sais = t[0] === 'f' ? [] : [...new Set(Array.isArray(body.sais) ? body.sais : [])].filter((n) => Number.isInteger(n) && n > 0 && n < 1000).slice(0, 100).sort((a, b) => a - b), note = text(body.note, 280);
    if (t[0] === 's' && !sais.length) refuse('Choisis au moins une saison.');
    if (!await DB.prepare("SELECT 1 AS ok FROM settings WHERE user=?1 AND key='chez'").bind(to).first('ok')) refuse('Cette personne ne reçoit plus de demandes.');
    if (await q('SELECT 1 AS ok FROM wishes WHERE user=?1 AND who=?2 AND t=?3 AND (st IN (0,1) AND sais=?5 OR st=2 AND at>?4)', to, t, since(AGAIN), JSON.stringify(sais)).first('ok')) refuse('Tu l’as déjà demandé.');
    if (await q('SELECT count(*) AS n FROM wishes WHERE user=?1 AND at>?2', since(1)).first('n') >= MAX_WISHES) refuse('Tu as déjà fait beaucoup de demandes aujourd’hui. Réessaie demain.');
    await q('INSERT INTO wishes (id,user,who,t,title,poster,sais,note,at) VALUES (?2,?1,?3,?4,?5,?6,?7,?8,?9)', newId(), to, t, label, poster, JSON.stringify(sais), note, now).run();
    tell?.(to, { kind: 'demandes', title: `${by} aimerait voir ${label}`, body: note || 'Ouvre l’appli pour accepter ou refuser', url: '/#/notifications', image: poster, tag: 'demande-' + t });
  } else if (body.do === 'reponse') { // 1 : acceptée, 2 : refusée, 3 : déjà sur le NAS
    if (![1, 2, 3].includes(body.st)) refuse('Demande refusée.');
    const w = (await q('UPDATE wishes SET st=?3 WHERE id=?2 AND who=?1 AND st=0 RETURNING user, t, title, poster', String(body.id), body.st).all()).results[0]; if (!w) refuse('Cette demande n’existe plus.');
    const by = await from(); tell?.(w.user, { kind: 'prets', title: w.title, body: body.st === 1 ? `${by} a accepté ta demande` : body.st === 2 ? `${by} ne peut pas l’ajouter` : `C’est prêt chez ${by}`, url: '/#/notifications', image: w.poster, tag: 'demande-' + w.t });
  } else if (body.do === 'vue') await q('UPDATE wishes SET seen=st WHERE id=?2 AND user=?1', String(body.id)).run();
  else if (body.do === 'arrive') { // `l` : [titre, saisons arrivées] ; sans saison, tout le titre est là
    const l = (Array.isArray(body.l) ? body.l : []).filter((x) => Array.isArray(x) && TITLE.test(x[0]) && Array.isArray(x[1])).slice(0, 100); if (!l.length) return;
    const wait = (await q('SELECT id, user, t, title, poster, sais FROM wishes WHERE who=?1 AND st=1').all()).results, by = await q("SELECT value FROM settings WHERE user=?1 AND key='name'").first('value') || '';
    for (const w of wait) {
      const s = JSON.parse(w.sais), hit = l.find((x) => x[0] === w.t && (!s.length || !x[1].length || x[1].some((n) => s.includes(n)))); if (!hit) continue;
      if ((await DB.prepare('UPDATE wishes SET st=3 WHERE id=?1 AND st=1 RETURNING id').bind(w.id).all()).results.length) tell?.(w.user, { kind: 'prets', title: w.title, body: w.t[0] === 'f' ? `C’est prêt chez ${by}` : `Les premiers épisodes sont prêts chez ${by}`, url: '/#/notifications', image: w.poster, tag: 'demande-' + w.t });
    }
  } else refuse('Demande refusée.');
}
