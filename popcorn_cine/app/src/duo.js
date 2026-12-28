// Soirée à deux : deux personnes du cercle font glisser les mêmes films, et seuls ceux qui plaisent aux deux sont montrés.
// Une ligne par soirée : relire la soirée d'un proche coûte une ligne. Les réponses de l'autre ne sortent jamais d'ici, seulement leur nombre.
const DAYS = 2, SIZE = 30, MAX_FILMS = 120, PER_DAY = 10;
const FILM = /^f\d{1,9}$/, POSTER = /^\/[\w-]{1,80}\.(jpg|png|webp|svg)$/;
const refuse = (m) => { throw new RangeError(m); };
const NAME = "(SELECT value FROM settings WHERE user=p.user AND key='name')", PIC = "(SELECT value FROM settings WHERE user=p.user AND key='picv:avatar')";
const since = () => new Date(Date.now() - DAYS * 864e5).toISOString();
const say = (v, max) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, max) : '';

// Films envoyés par un appareil : [id, titre, affiche, année, note, genres, résumé]. Rien n'est gardé tel quel.
const films = (l) => [...new Map((Array.isArray(l) ? l : []).filter((x) => Array.isArray(x) && FILM.test(x[0]) && say(x[1], 200) && POSTER.test(x[2])).slice(0, SIZE).map((x) => [x[0], [x[0], say(x[1], 200), x[2], /^\d{4}$/.test(x[3]) ? x[3] : '', Number(x[4]) > 0 && Number(x[4]) <= 10 ? Math.round(x[4] * 10) / 10 : 0, say(x[5], 80), say(x[6], 400)]])).values()];
// Envies choisies au départ, reprises quand on ajoute des films : genre et plateformes de la personne qui propose.
const wish = (o) => ({ g: /^\d{1,6}$/.test(o?.g) ? String(o.g) : '', gn: say(o?.gn, 40), p: (Array.isArray(o?.p) ? o.p : []).map(String).filter((x) => /^\d{1,6}$/.test(x)).slice(0, 30) });

const ROW = `d.id, d.a, d.b, d.st, d.at, d.n, d.opts, d.va, d.vb, d.pick, p.id AS who, ${NAME} AS name, ${PIC} AS pic FROM duos d JOIN people p ON p.user=CASE WHEN d.a=?1 THEN d.b ELSE d.a END WHERE (d.a=?1 OR d.b=?1) AND d.at>?2`;
function view(r, user) {
  const own = r.a === user, mine = JSON.parse(own ? r.va : r.vb), his = JSON.parse(own ? r.vb : r.va);
  return { id: r.id, who: r.who, name: r.name || 'Ton proche', pic: r.pic || '', own, st: r.st, at: r.at, n: r.n, opts: JSON.parse(r.opts), votes: mine, his: Object.keys(his).length, both: Object.keys(mine).filter((k) => mine[k] === 1 && his[k] === 1), pick: r.pick };
}
const one = async (DB, user, id) => { const r = await DB.prepare(`SELECT ${ROW} AND d.id=?3`).bind(user, since(), id).first(); return r && view(r, user); };
// Soirées en cours, sans les réponses : pour les notifications et la Communauté.
export async function duosOf(DB, user) {
  const l = (await DB.prepare(`SELECT ${ROW} ORDER BY d.at DESC LIMIT 60`).bind(user, since()).all()).results;
  return l.map((r) => { const { votes, both, ...v } = view(r, user); return { ...v, done: Object.keys(votes).length, common: both.length }; });
}
// `known` : nombre de films que l'appareil a déjà ; ils ne sont relus que s'il y en a d'autres.
export async function duoOf(DB, user, id, known) {
  const v = await one(DB, user, id);
  if (v && v.st !== 'no' && v.n !== known) v.films = JSON.parse(await DB.prepare('SELECT films FROM duos WHERE id=?1').bind(id).first('films'));
  return v;
}

export async function duoApi(DB, user, body, tell) {
  const now = new Date().toISOString(), id = String(body.id || '');
  if (body.do === 'new') {
    const list = films(body.films);
    if (!list.length) refuse('Aucun film à proposer. Change tes envies.');
    const from = await DB.prepare(`SELECT ${NAME} AS name FROM people p WHERE p.user=?1`).bind(user).first('name');
    if (!from) refuse('Indique d’abord ton prénom dans les réglages.');
    const to = await DB.prepare('SELECT user FROM people WHERE id=?2 AND user<>?1 AND seen IS NOT NULL').bind(user, String(body.who)).first('user');
    if (!to) refuse('Cette personne n’est plus dans le cercle.');
    // Une seule soirée par paire : une soirée en cours est rouverte, et un refus n'est pas suivi d'une nouvelle demande le même jour.
    const old = await DB.prepare('SELECT id, a, st, at, pick FROM duos WHERE (a=?1 AND b=?2 OR a=?2 AND b=?1) AND at>?3').bind(user, to, since()).first();
    if (old && ['new', 'on'].includes(old.st) && !old.pick) return duoOf(DB, user, old.id);
    if (old?.st === 'no' && old.a === user && Date.parse(old.at) > Date.now() - 432e5) refuse('Cette personne n’est pas disponible pour le moment.');
    // Les soirées finies restent comptées jusqu'à leur effacement.
    if (await DB.prepare('SELECT count(*) AS n FROM duos WHERE a=?1 AND made>?2').bind(user, new Date(Date.now() - 864e5).toISOString()).first('n') >= PER_DAY) refuse('Tu as déjà proposé beaucoup de soirées aujourd’hui. Réessaie demain.');
    const key = crypto.randomUUID().replace(/-/g, '').slice(0, 16), opts = wish(body.opts);
    await DB.batch([DB.prepare("UPDATE duos SET at='' WHERE a=?1 AND b=?2 OR a=?2 AND b=?1").bind(user, to), DB.prepare('DELETE FROM duos WHERE made<=?1').bind(since()),
      DB.prepare('INSERT INTO duos (id,a,b,at,made,st,opts,films,n) VALUES (?1,?2,?3,?4,?4,\'new\',?5,?6,?7)').bind(key, user, to, now, JSON.stringify(opts), JSON.stringify(list), list.length)]);
    tell?.(to, { kind: 'duos', title: `${from} te propose une soirée à deux`, body: 'Fais glisser des films : l’appli montre ceux qui vous plaisent à tous les deux.', url: '/#/soiree/' + key, tag: 'soiree-' + key });
    return duoOf(DB, user, key);
  }
  if (!/^[0-9a-f]{16}$/.test(id)) refuse('Demande refusée.');
  const v = await one(DB, user, id);
  if (!v) refuse('Cette soirée est terminée.');
  const other = () => DB.prepare('SELECT CASE WHEN a=?1 THEN b ELSE a END AS u FROM duos WHERE id=?2').bind(user, id).first('u'), nameOf = () => DB.prepare(`SELECT ${NAME} AS name FROM people p WHERE p.user=?1`).bind(user).first('name');
  if (body.do === 'answer') { // seule la personne invitée répond
    if (!v.own && v.st === 'new') await DB.prepare("UPDATE duos SET st=?2 WHERE id=?1 AND st='new'").bind(id, body.yes ? 'on' : 'no').run();
  } else if (body.do === 'end') {
    await DB.prepare("UPDATE duos SET at='' WHERE id=?1").bind(id).run();
    return { id, over: true };
  } else if (v.st === 'no') refuse('Cette soirée est terminée.');
  else if (body.do === 'vote') { // { f12: 1, f13: 0, f14: null } : oui, non, réponse annulée
    const l = Object.entries(body.votes && typeof body.votes === 'object' ? body.votes : {});
    if (!l.length || l.length > MAX_FILMS || !l.every(([k, x]) => FILM.test(k) && [0, 1, null].includes(x))) refuse('Demande refusée.');
    const col = v.own ? 'va' : 'vb';
    await DB.prepare(`UPDATE duos SET ${col}=json_patch(${col},?2), st=CASE WHEN ?3 THEN st ELSE 'on' END WHERE id=?1 AND length(${col})<4000`).bind(id, JSON.stringify(Object.fromEntries(l)), v.own ? 1 : 0).run();
    const next = await duoOf(DB, user, id, Number(body.n));
    // Premier film en commun : l'autre personne a peut-être déjà fermé l'appli.
    if (next?.both.length && await DB.prepare('UPDATE duos SET told=1 WHERE id=?1 AND told=0 RETURNING id').bind(id).first('id')) tell?.(await other(), { kind: 'duos', title: 'Un film vous plaît à tous les deux', body: `Ouvre ta soirée avec ${await nameOf() || 'ton proche'} pour voir lequel.`, url: '/#/soiree/' + id, tag: 'soiree-' + id });
    return next;
  } else if (body.do === 'more') { // `n` : ajout refusé en silence si l'autre vient d'en ajouter, la réponse contient alors ses films
    const have = JSON.parse(await DB.prepare('SELECT films FROM duos WHERE id=?1').bind(id).first('films')), known = new Set(have.map((x) => x[0])), add = films(body.films).filter((x) => !known.has(x[0]));
    if (have.length >= MAX_FILMS) refuse('Vous avez déjà beaucoup de films à départager.');
    if (add.length && have.length === Number(body.n)) { const all = [...have, ...add].slice(0, MAX_FILMS); await DB.prepare('UPDATE duos SET films=?2, n=?3 WHERE id=?1 AND n=?4').bind(id, JSON.stringify(all), all.length, have.length).run(); }
  } else if (body.do === 'pick') { // le film de la soirée, parmi ceux qui plaisent aux deux ; vide pour changer d'avis
    if (body.film && !v.both.includes(body.film)) refuse('Ce film ne vous plaît plus à tous les deux.');
    await DB.prepare('UPDATE duos SET pick=?2 WHERE id=?1').bind(id, body.film || '').run();
    if (body.film && body.film !== v.pick) {
      const f = JSON.parse(await DB.prepare('SELECT films FROM duos WHERE id=?1').bind(id).first('films')).find((x) => x[0] === body.film);
      if (f) tell?.(await other(), { kind: 'duos', title: `Ce soir : ${f[1]}`, body: `Choisi par ${await nameOf() || 'ton proche'} pour votre soirée à deux.`, url: '/#/soiree/' + id, image: f[2], tag: 'soiree-' + id });
    }
  } else refuse('Demande refusée.');
  return await duoOf(DB, user, id, Number(body.n)) || { id, over: true };
}
