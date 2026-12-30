// Le cercle : personnes invitées, ce que chacune montre, qui suit qui.
// Les statistiques et les listes d'une personne sont calculées sur son propre appareil, qui en dépose un résumé (`card`) : lire un proche coûte une ligne, pas ses milliers de visionnages.
const MAX_PEOPLE = 50; // places de l'offre gratuite de Cloudflare Access
export const TITLE = /^[sf]\d{1,9}$/, POSTER = /^\/[\w-]{1,80}\.(jpg|png|webp|svg)$/, MAIL = /^[^\s@<>"',;:]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)+$/;
const refuse = (m) => { throw new RangeError(m); };
const whole = (v, max = 1e8) => Number.isInteger(v) && v >= 0 && v <= max ? v : 0;
const ASK_DAYS = 30; // délai avant de pouvoir redemander à la même personne
const RECO_DAYS = 30, MAX_NOTE = 280, MAX_RECOS = 40; // même titre à la même personne : une fois en trente jours ; nombre de conseils par jour
const EMOJIS = ['😍', '😂', '😢', '😱', '🤯', '😴'], MAX_WORD = 140; // réactions aux épisodes
const LINK_DAYS = 7, MAX_LINKS = 20;
const hashOf = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((x) => x.toString(16).padStart(2, '0')).join('');
const newId = () => crypto.randomUUID().replace(/-/g, '').slice(0, 16);

export const isMember = async (DB, email) => !!await DB.prepare('SELECT 1 AS ok FROM people WHERE user=?1').bind(email).first('ok');

// Fiche de la personne connectée, créée à sa première visite. `show` : null tant que l'appli ne l'a pas prévenue que ses statistiques sont visibles (rien n'est déposé d'ici là), sinon les lettres v (visionnages), s (statistiques), n (notes et favoris).
export async function self(DB, user) {
  const at = new Date().toISOString(), read = () => DB.prepare('SELECT id, show, seen FROM people WHERE user=?1').bind(user).first();
  let p = await read();
  if (!p) { await DB.prepare('INSERT OR IGNORE INTO people (user,id,added,seen) VALUES (?1,?2,?3,?3)').bind(user, newId(), at).run(); p = await read(); }
  else if (!p.seen) await DB.prepare('UPDATE people SET seen=?2 WHERE user=?1').bind(user, at).run();
  return { me: p.id, show: p.show };
}

// Rien de ce qu'envoie un appareil n'est gardé tel quel, et rien de ce que la personne ne montre pas n'est écrit.
export function clean(c, show) {
  const list = (l, max, more) => (Array.isArray(l) ? l : []).filter((x) => Array.isArray(x) && TITLE.test(x[0]) && typeof x[1] === 'string').slice(0, max).map((x) => [x[0], x[1].slice(0, 200), POSTER.test(x[2]) ? x[2] : '', ...more(x)]), none = () => [], out = {};
  if (show.includes('v')) {
    out.recent = list(c?.recent, 40, (x) => [/^\d{4}-\d\d-\d\d$/.test(x[3]) ? x[3] : '', ...[4, 5, 6, 7, 8].map((i) => whole(x[i], 1e5))]).filter((x) => x[3]);
    out.shows = list(c?.shows, 60, (x) => [whole(x[3], 1e5), whole(x[4], 1e5)]); out.films = list(c?.films, 60, none);
  }
  if (show.includes('s')) {
    out.stats = Object.fromEntries(['days', 'shows', 'eps', 'ms', 'films', 'seen', 'mf', 'yeps', 'yfilms', 'ymin', 'meps', 'mfilms', 'mmin'].map((k) => [k, whole(c?.stats?.[k])]));
    if (/^\d{4}-\d\d$/.test(c?.stats?.month)) out.stats.month = c.stats.month; // mois compté par meps, mfilms et mmin
    out.genres = (Array.isArray(c?.genres) ? c.genres : []).filter((g) => Array.isArray(g) && typeof g[0] === 'string').slice(0, 7).map((g) => [g[0].slice(0, 60), whole(g[1])]);
  }
  if (show.includes('n')) { out.favs = list(c?.favs, 60, none); out.notes = list(c?.notes, 60, (x) => [whole(x[3], 10)]).filter((x) => x[3]); }
  return out;
}

export const NAME = "(SELECT value FROM settings WHERE user=p.user AND key='name')", PIC = "(SELECT value FROM settings WHERE user=p.user AND key='picv:avatar')";
const face = (r) => ({ id: r.id, name: r.name, pic: r.pic || '', follow: !!r.follow, back: !!r.back });
const LINKS = 'EXISTS (SELECT 1 FROM follows WHERE user=?1 AND who=p.id) AS follow, EXISTS (SELECT 1 FROM follows WHERE user=p.user AND who=(SELECT id FROM people WHERE user=?1)) AS back, (SELECT at FROM asks WHERE user=?1 AND who=p.id) AS asked';
// Une demande reste affichée « envoyée » même refusée : celui qui demande n'apprend pas le refus.
const asked = (r) => r.follow && r.asked > new Date(Date.now() - ASK_DAYS * 864e5).toISOString() ? r.asked : '';

// Réactions des personnes suivies. `ok` : on a vu l'épisode soi-même. Sans cela, seul leur nombre sort d'ici, jamais leur contenu ni leur auteur. Un épisode décoché par son auteur ne compte plus.
const sawIt = (u) => `EXISTS (SELECT 1 FROM watches w WHERE w.user=${u} AND w.title=r.title AND w.s=r.s AND w.e=r.e)`;
const REACTS = 'FROM follows f JOIN people p ON p.id=f.who JOIN reacts r ON r.user=p.user WHERE f.user=?1';
async function reactsOf(DB, user, title) {
  const q = (sql) => DB.prepare(sql).bind(user, title);
  const [mine, all] = (await DB.batch([q('SELECT s, e, emoji, text FROM reacts WHERE user=?1 AND title=?2'),
    q(`SELECT p.id, ${NAME} AS name, ${PIC} AS pic, r.s, r.e, r.emoji, r.text, ${sawIt('?1')} AS ok ${REACTS} AND r.title=?2 AND ${sawIt('p.user')} ORDER BY r.at`)])).map((x) => x.results);
  const out = { mine: {}, seen: {}, hidden: {} };
  for (const r of mine) out.mine[r.s + '.' + r.e] = [r.emoji, r.text];
  for (const r of all) { const k = r.s + '.' + r.e; if (!r.name) continue; if (r.ok) (out.seen[k] ||= []).push({ id: r.id, name: r.name, pic: r.pic || '', emoji: r.emoji, text: r.text }); else out.hidden[k] = (out.hidden[k] || 0) + 1; }
  return out;
}

const recoSince = () => new Date(Date.now() - RECO_DAYS * 864e5).toISOString();

// Morceau du résumé d'un proche, lu seulement si on le suit et s'il le montre.
const piece = (letter, key) => `CASE WHEN instr(p.show,'${letter}') AND EXISTS (SELECT 1 FROM follows WHERE user=?1 AND who=p.id) THEN json_extract(p.card,'$.${key}') END AS ${key}`;
async function overview(DB, user, owner) {
  const q = (sql) => DB.prepare(sql).bind(user);
  const [mine, all, wants, recos, sent, reacts, guests, links] = (await DB.batch([q('SELECT p.show, ' + NAME + ' AS name FROM people p WHERE user=?1'),
    q(`SELECT p.id, ${NAME} AS name, ${PIC} AS pic, ${LINKS}, p.show, p.card_at, ${piece('v', 'recent')}, ${piece('v', 'shows')}, ${piece('v', 'films')}, ${piece('s', 'stats')} FROM people p WHERE p.user<>?1 AND p.seen IS NOT NULL`),
    q(`SELECT p.id, ${NAME} AS name, ${PIC} AS pic FROM asks a JOIN people p ON p.user=a.user JOIN follows f ON f.user=a.user AND f.who=a.who WHERE a.who=(SELECT id FROM people WHERE user=?1) AND a.done=0 ORDER BY a.at`),
    q(`SELECT p.id, ${NAME} AS name, ${PIC} AS pic, r.id AS title, r.title AS label, r.poster, r.note, r.at FROM recos r JOIN people p ON p.user=r.user WHERE r.who=(SELECT id FROM people WHERE user=?1) AND r.done=0 ORDER BY r.at DESC LIMIT 50`),
    q(`SELECT who, id FROM recos WHERE user=?1 AND at>'${recoSince()}'`),
    q(`SELECT p.id, ${NAME} AS name, ${PIC} AS pic, r.title, r.s, r.e, r.emoji, r.text, r.at ${REACTS} AND r.at>'${recoSince()}' AND ${sawIt('?1')} AND ${sawIt('p.user')} ORDER BY r.at DESC LIMIT 20`),
    ...(owner ? [q(`SELECT p.id, p.user AS email, p.seen, ${NAME} AS name FROM people p WHERE p.user<>?1 ORDER BY p.added`), DB.prepare('SELECT hash, until FROM invites WHERE until>?1 ORDER BY until').bind(new Date().toISOString())] : [])])).map((x) => x.results);
  const list = (t, max) => t ? JSON.parse(t).slice(0, max) : [];
  const show = mine[0]?.show ?? null, hides = ['v', 's'].filter((k) => !(show || '').includes(k)).join('');
  return { show, name: mine[0]?.name || '', asks: hides ? wants.filter((r) => r.name).map((r) => ({ id: r.id, name: r.name, pic: r.pic || '', want: hides })) : [], recos: recos.filter((r) => r.name).map((r) => ({ id: r.id, name: r.name, pic: r.pic || '', title: r.title, label: r.label, poster: r.poster, note: r.note, at: r.at })), reacts: reacts.filter((r) => r.name).map((r) => ({ ...r, pic: r.pic || '' })), people: all.filter((r) => r.name).map((r) => ({ ...face(r), got: sent.filter((x) => x.who === r.id).map((x) => x.id), show: r.show ?? 's', recent: list(r.recent, 20), ...(r.follow && { asked: asked(r), at: r.card_at, shows: list(r.shows, 15), films: list(r.films, 15), stats: r.stats ? JSON.parse(r.stats) : null }) })), ...(owner && { guests: guests.map((g) => ({ id: g.id, email: g.email, name: g.name || '', seen: !!g.seen })), links: links.map((l) => ({ id: l.hash.slice(0, 16), until: l.until })) }) };
}

export async function peopleApi(DB, user, owner, path, body, tell) { // `tell(compte, message)` prévient le téléphone de quelqu'un
  const q = (sql, ...v) => DB.prepare(sql).bind(user, ...v);
  if (!body) {
    if (!path) return overview(DB, user, owner);
    if (/^reacts\/s\d{1,9}$/.test(path)) return reactsOf(DB, user, path.slice(7));
    const r = await q(`SELECT p.id, p.show, ${NAME} AS name, ${PIC} AS pic, ${LINKS}, p.card, p.card_at FROM people p WHERE p.id=?2 AND p.seen IS NOT NULL`, path).first();
    if (!r?.name) return null;
    return { ...face(r), show: r.show ?? 's', asked: asked(r), at: r.card_at, card: r.follow && r.card ? clean(JSON.parse(r.card), r.show || '') : null };
  }
  if (body.do === 'show') {
    if (typeof body.show !== 'string' || !/^v?s?n?$/.test(body.show)) refuse('Choix refusé.');
    await q('UPDATE people SET show=?2, card=NULL, card_at=NULL WHERE user=?1', body.show).run(); // l'appareil redépose aussitôt un résumé limité à ce choix
  } else if (body.do === 'card') {
    const show = await q('SELECT show FROM people WHERE user=?1').first('show');
    if (!show) return { ok: true };
    const card = JSON.stringify(clean(body.card, show));
    await q('UPDATE people SET card=?2, card_at=?3 WHERE user=?1 AND show=?4', card, new Date().toISOString(), show).run();
    return { ok: true };
  } else if (body.do === 'follow') {
    if (body.on) await q('INSERT OR IGNORE INTO follows (user,who) SELECT ?1, id FROM people WHERE id=?2 AND user<>?1 AND seen IS NOT NULL', String(body.id)).run();
    else await q('DELETE FROM follows WHERE user=?1 AND who=?2', String(body.id)).run();
  } else if (body.do === 'ask') { // seulement à une personne suivie, qui cache quelque chose, et pas deux fois en trente jours
    const now = Date.now(), r = await q(`SELECT p.show, ${NAME} AS name FROM people p WHERE p.user=?1`).first();
    if (!r?.name) refuse('Indique d’abord ton prénom dans les réglages.');
    await q("INSERT INTO asks (user,who,at) SELECT ?1, p.id, ?3 FROM people p JOIN follows f ON f.user=?1 AND f.who=p.id WHERE p.id=?2 AND p.seen IS NOT NULL AND NOT (instr(coalesce(p.show,''),'v') AND instr(coalesce(p.show,''),'s')) ON CONFLICT (user,who) DO UPDATE SET at=excluded.at, done=0 WHERE asks.at<=?4", String(body.id), new Date(now).toISOString(), new Date(now - ASK_DAYS * 864e5).toISOString()).run();
  } else if (body.do === 'answer') { // `add` : ce que la personne a lu et accepté de montrer ; vide si elle refuse
    if (typeof body.add !== 'string' || !/^v?s?$/.test(body.add)) refuse('Demande refusée.');
    const me = await q('SELECT id, show FROM people WHERE user=?1').first(), from = await q('SELECT a.user FROM asks a JOIN people p ON p.user=a.user WHERE a.who=(SELECT id FROM people WHERE user=?1) AND a.done=0 AND p.id=?2', String(body.id)).first('user');
    if (from && body.add) await DB.batch([q('UPDATE people SET show=?2, card=NULL, card_at=NULL WHERE user=?1', ['v', 's', 'n'].filter((k) => (me.show || '').includes(k) || body.add.includes(k)).join('')), DB.prepare('DELETE FROM asks WHERE user=?1 AND who=?2').bind(from, me.id)]);
    else if (from) await DB.prepare('UPDATE asks SET done=1 WHERE user=?1 AND who=?2').bind(from, me.id).run();
  } else if (body.do === 'reco') { // conseiller un titre à des personnes du cercle, avec un petit mot
    const { id, label, poster } = body, to = [...new Set(Array.isArray(body.to) ? body.to.map(String) : [])], now = new Date().toISOString();
    const note = String(body.note ?? '').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\n{3,}/g, '\n\n').trim();
    if (!TITLE.test(id) || typeof label !== 'string' || !label.trim() || !to.length || to.length > MAX_PEOPLE) refuse('Demande refusée.');
    if (note.length > MAX_NOTE) refuse(`Le petit mot est limité à ${MAX_NOTE} caractères.`);
    const from = await q(`SELECT ${NAME} AS name FROM people p WHERE p.user=?1`).first('name');
    if (!from) refuse('Indique d’abord ton prénom dans les réglages.');
    if (await q('SELECT count(*) AS n FROM recos WHERE user=?1 AND at>?2', new Date(Date.now() - 864e5).toISOString()).first('n') + to.length > MAX_RECOS) refuse('Tu as déjà conseillé beaucoup de titres aujourd’hui. Réessaie demain.');
    const sent = (await q('INSERT INTO recos (user,who,id,title,poster,note,at) SELECT ?1, p.id, ?3, ?4, ?5, ?6, ?7 FROM people p JOIN json_each(?2) j ON j.value=p.id WHERE p.user<>?1 AND p.seen IS NOT NULL ON CONFLICT (user,who,id) DO UPDATE SET title=excluded.title, poster=excluded.poster, note=excluded.note, at=excluded.at, done=0 WHERE recos.at<=?8 RETURNING (SELECT user FROM people WHERE id=who) AS to_user', JSON.stringify(to), id, label.trim().slice(0, 200), POSTER.test(poster) ? poster : '', note, now, recoSince()).all()).results;
    for (const r of sent) tell?.(r.to_user, { kind: 'recos', title: `${from} te conseille ${label.trim().slice(0, 200)}`, body: note || (id[0] === 'f' ? 'Un film à découvrir' : 'Une série à découvrir'), url: '/#/notifications', image: poster, tag: 'conseil-' + id });
  } else if (body.do === 'recodone') { // ajouté (2 : on lui demandera son avis une fois vu) ou écarté sans rien dire (1) ; pour répondre, voir ensemble.js
    if (!TITLE.test(body.title)) refuse('Demande refusée.');
    await q('UPDATE recos SET done=?4 WHERE user=(SELECT user FROM people WHERE id=?2) AND who=(SELECT id FROM people WHERE user=?1) AND id=?3', String(body.id), body.title, body.add ? 2 : 1).run();
  } else if (body.do === 'react') { // réagir à un épisode que l'on a vu ; sans emoji ni mot, la réaction est retirée
    const { id, s, e, emoji = '' } = body, text = String(body.text ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g, ' ').replace(/ {2,}/g, ' ').trim();
    if (!/^s\d{1,9}$/.test(id) || ![s, e].every((n) => Number.isInteger(n) && n >= 0 && n < 1e5) || emoji && !EMOJIS.includes(emoji)) refuse('Demande refusée.');
    if (text.length > MAX_WORD) refuse(`Le mot est limité à ${MAX_WORD} caractères.`);
    if (!emoji && !text) await q('DELETE FROM reacts WHERE user=?1 AND title=?2 AND s=?3 AND e=?4', id, s, e).run();
    else {
      if (!await q(`SELECT ${NAME} AS name FROM people p WHERE p.user=?1`).first('name')) refuse('Indique d’abord ton prénom dans les réglages.');
      if (!(await q('INSERT INTO reacts (user,title,s,e,emoji,text,at) SELECT ?1,?2,?3,?4,?5,?6,?7 WHERE EXISTS (SELECT 1 FROM watches WHERE user=?1 AND title=?2 AND s=?3 AND e=?4) ON CONFLICT (user,title,s,e) DO UPDATE SET emoji=excluded.emoji, text=excluded.text, at=excluded.at RETURNING s', id, s, e, emoji, text, new Date().toISOString()).all()).results.length) refuse('Coche d’abord cet épisode comme vu.');
    }
    return reactsOf(DB, user, id);
  } else if (owner && body.do === 'invite') {
    const email = String(body.email || '').trim().toLowerCase();
    if (email.length > 200 || !MAIL.test(email)) refuse('Cette adresse e-mail n’a pas la bonne forme.');
    if (email === user) refuse('C’est ta propre adresse.');
    if (await DB.prepare('SELECT count(*) AS n FROM people').first('n') >= MAX_PEOPLE) refuse(`Le cercle est limité à ${MAX_PEOPLE} personnes.`);
    await DB.prepare('INSERT OR IGNORE INTO people (user,id,added) VALUES (?1,?2,?3)').bind(email, newId(), new Date().toISOString()).run();
  } else if (owner && body.do === 'remove') {
    const who = await q('SELECT user FROM people WHERE id=?2 AND user<>?1', String(body.id)).first('user');
    // L'accès s'arrête tout de suite, adresses secrètes comprises. Le suivi reste en base, pour une nouvelle invitation.
    if (who) await DB.batch([DB.prepare('DELETE FROM follows WHERE user=?1 OR who=?2').bind(who, String(body.id)), DB.prepare('DELETE FROM asks WHERE user=?1 OR who=?2').bind(who, String(body.id)), DB.prepare('DELETE FROM recos WHERE user=?1 OR who=?2').bind(who, String(body.id)), ...['replies WHERE user=?1 OR who=?2', 'wishes WHERE user=?1 OR who=?1', 'commons_who WHERE user=?1'].map((x) => { const p = DB.prepare('DELETE FROM ' + x); return x.includes('?2') ? p.bind(who, String(body.id)) : p.bind(who); }), DB.prepare("DELETE FROM settings WHERE user=?1 AND key IN ('hook','pair','mcp','chez','nashook')").bind(who), DB.prepare('DELETE FROM people WHERE user=?1').bind(who)]);
  } else refuse('Demande refusée.');
  return overview(DB, user, owner);
}
// Photo d'un proche, avec la même lecture que pour la sienne.
export const accountOf = (DB, id) => DB.prepare('SELECT user FROM people WHERE id=?1 AND seen IS NOT NULL').bind(id).first('user');
