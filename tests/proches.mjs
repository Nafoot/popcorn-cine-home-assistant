// Entre proches (réponses, listes partagées, demandes pour un NAS), arrivées sur le NAS et effacement après le visionnage. Faux Radarr, Sonarr et Home Assistant, horloge avancée à la main.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { circleApi } from '../popcorn_cine/app/src/cercle.js';
import { seanceApi } from '../popcorn_cine/app/src/seance.js';
import { phoneApi } from '../popcorn_cine/app/src/phone.js';
const db = new DatabaseSync(':memory:'); db.exec(readFileSync(new URL('../popcorn_cine/app/schema.sql', import.meta.url), 'utf8'));
const st = (sql, v = []) => { const now = () => ({ results: db.prepare(sql).all(...v) }); return { bind: (...x) => st(sql, x), now, run: async () => now(), all: async () => now(), first: async (c) => { const r = db.prepare(sql).get(...v); return r ? c ? r[c] : r : null; } }; };
const DB = { prepare: (s) => st(s), batch: async (l) => l.map((s) => s.now()) };
const RealDate = Date; let clock = RealDate.parse('2026-12-30T08:00:00Z'); globalThis.Date = class extends RealDate { constructor(...a) { a.length ? super(...a) : super(clock); } static now() { return clock; } };
const iso = (ms = 0) => new RealDate(clock + ms).toISOString(), D = iso();
for (const [u, n] of [['ana', 'Ana'], ['leo', 'Léo'], ['zoe', 'Zoé']]) db.exec(`INSERT INTO people (user,id,added,seen,show) VALUES ('${u}','id-${u}','${D}','${D}','s'); INSERT INTO settings VALUES ('${u}','name','${n}')`);
const told = [], tell = (to, m) => told.push([to, m.kind, m.title, m.body]), last = () => told.at(-1);
const c = (user, path, body) => circleApi({ DB, user, tell }, path, NaN, body), en = (user, body) => c(user, 'ensemble', body), refus = (p, re) => assert.rejects(p, (e) => e instanceof RangeError && re.test(e.message));

// réponses aux conseils
await c('ana', 'people', { do: 'reco', to: ['id-leo', 'id-zoe'], id: 'f1', label: 'Dune', poster: '/d.jpg', note: '' });
let v = await en('leo', { do: 'repondre', id: 'id-ana', t: 'f1', v: 'love' }); assert.deepEqual(v.recos, []); assert.deepEqual(last(), ['ana', 'recos', 'Dune', 'Léo a adoré']);
await c('zoe', 'people', { do: 'recodone', id: 'id-ana', title: 'f1', add: true }); v = await c('zoe', 'people'); assert.equal(v.avis[0].label, 'Dune'); assert.equal((await c('leo', 'people')).avis.length, 0);
v = await c('ana', 'people'); assert.deepEqual(v.replies.map((r) => [r.name, r.v]), [['Léo', 'love']]); v = await en('ana', { do: 'read', id: 'id-leo', t: 'f1' }); assert.deepEqual(v.replies, []);
await en('zoe', { do: 'repondre', id: 'id-ana', t: 'f1', v: 'bof' }); assert.equal((await c('zoe', 'people')).avis.length, 0); await refus(en('zoe', { do: 'repondre', id: 'id-leo', t: 'f1', v: 'bof' }), /n’existe plus/); await refus(en('zoe', { do: 'repondre', id: 'id-ana', t: 'f1', v: 'x' }), /refusée/);

// listes partagées : seuls leurs membres les voient et les changent
v = await en('ana', { do: 'liste', name: ' Samedi ', who: ['id-leo'], t: 'f1', title: 'Dune', poster: '/d.jpg' }); const L = v.lists[0].id; assert.deepEqual([v.lists[0].name, v.lists[0].own, v.lists[0].who[0].name, v.lists[0].titles], ['Samedi', true, 'Léo', [['f1', 'Dune', '/d.jpg', '']]]); assert.equal(last()[0], 'leo');
assert.deepEqual((await c('zoe', 'people')).lists, []); for (const b of [{ do: 'ajouter', t: 'f2', title: 'X' }, { do: 'enlever', t: 'f1' }, { do: 'quitter' }, { do: 'inviter', who: 'id-zoe' }]) await refus(en('zoe', { id: L, ...b }), /n’existe plus/);
clock += 1000; v = await en('leo', { do: 'ajouter', id: L, t: 's5', title: 'Orbite', poster: 'http://mal/x.jpg' }); assert.deepEqual(v.lists[0].titles[0].slice(0, 3), ['s5', 'Orbite', '']); assert.equal((await c('ana', 'people')).lists[0].titles.find((x) => x[0] === 's5')[3], 'Léo'); assert.deepEqual(last(), ['ana', 'listes', 'Samedi', 'Léo a ajouté Orbite']);
const n0 = told.length; await en('leo', { do: 'ajouter', id: L, t: 's5', title: 'Orbite' }); assert.equal(told.length, n0); await en('leo', { do: 'inviter', id: L, who: 'id-zoe' }); assert.equal((await c('zoe', 'people')).lists.length, 1);
await en('leo', { do: 'quitter', id: L }); assert.equal((await c('ana', 'people')).lists[0].who.length, 1); await en('ana', { do: 'quitter', id: L }); assert.equal((await c('zoe', 'people')).lists.length, 0); assert.equal(db.prepare('SELECT count(*) n FROM commons_titles').get().n, 0);
await refus(en('ana', { do: 'liste', name: '', who: ['id-leo'] }), /nom/); await refus(en('ana', { do: 'liste', name: 'x', who: [] }), /une personne/); await refus(en('ana', { do: 'liste', name: 'x', who: ['inconnu'] }), /plus dans ton cercle/);

// demandes pour le NAS d'Ana : seulement si elle le veut, et elle seule y répond
const dem = (t, sais) => en('leo', { do: 'demande', id: 'id-ana', t, title: 'Titre ' + t, poster: '', sais, note: 'stp' }); await refus(dem('f7'), /ne reçoit plus/); v = await en('ana', { do: 'nas', on: true }); assert.equal(v.nas, true); assert.deepEqual((await c('leo', 'people')).chez, ['id-ana']);
v = await dem('f7'); assert.equal(v.sent[0].st, 0); assert.deepEqual(last().slice(0, 3), ['ana', 'demandes', 'Léo aimerait voir Titre f7']); await refus(dem('f7'), /déjà demandé/); await refus(dem('s5', []), /saison/); await dem('s5', [2, 1, 2]);
v = await c('ana', 'people'); const w7 = v.wishes.find((x) => x.t === 'f7').wish, w5 = v.wishes.find((x) => x.t === 's5'); assert.deepEqual(w5.sais, [1, 2]); assert.equal(w5.note, 'stp'); assert.doesNotMatch(JSON.stringify(v), /"leo"/);
await refus(en('zoe', { do: 'reponse', id: w7, st: 1 }), /n’existe plus/); await refus(en('leo', { do: 'reponse', id: w7, st: 1 }), /n’existe plus/); await en('ana', { do: 'reponse', id: w7, st: 1 }); assert.deepEqual(last(), ['leo', 'prets', 'Titre f7', 'Ana a accepté ta demande']); await en('ana', { do: 'reponse', id: w5.wish, st: 1 });
await en('zoe', { do: 'arrive', l: [['f7', []]] }); assert.equal((await c('leo', 'people')).sent.find((x) => x.t === 'f7').st, 1); await en('ana', { do: 'arrive', l: [['f7', []], ['s5', [3]]] }); assert.deepEqual(last(), ['leo', 'prets', 'Titre f7', 'C’est prêt chez Ana']); v = await c('leo', 'people'); assert.deepEqual([v.sent.find((x) => x.t === 'f7').st, v.sent.find((x) => x.t === 's5').st], [3, 1]);
v = await en('leo', { do: 'vue', id: w7 }); assert.equal(v.sent.find((x) => x.t === 'f7').seen, true); await en('ana', { do: 'arrive', l: [['s5', [2]]] }); assert.match(last()[3], /premiers épisodes/);
await dem('f8'); await en('ana', { do: 'reponse', id: (await c('ana', 'people')).wishes[0].wish, st: 2 }); assert.match(last()[3], /ne peut pas/); await refus(dem('f8'), /déjà/); for (let i = 20; i < 27; i++) await dem('f' + i); await refus(dem('f30'), /beaucoup/);

// --- arrivées : faux Radarr et Sonarr
const H = { radarr: [], sonarr: [] }, dels = []; let mort = '', posts = [], films = [{ id: 1, tmdbId: 1, title: 'Dune', hasFile: true, sizeOnDisk: 4294967296, movieFile: { size: 4294967296 }, monitored: true }], eps = [1, 2, 3].map((n) => ({ id: 100 + n, seasonNumber: 1, episodeNumber: n, hasFile: true, episodeFileId: n < 3 ? 50 : 51, episodeFile: { size: 1e9 }, monitored: true, airDateUtc: '2024-01-01T00:00:00Z' }));
globalThis.fetch = async (x, o = {}) => {
  const u = new URL(x), nom = u.host.split('.')[0], p = u.pathname, J = (b) => Response.json(b); if (nom === mort) throw new Error('mort'); if (o.method && o.method !== 'GET') { (o.method === 'DELETE' ? dels : posts).push(nom + p); return o.method === 'DELETE' ? new Response(null, { status: 200 }) : J({}); }
  if (p.endsWith('/history/since')) return J(H[nom].filter((e) => e.date >= u.searchParams.get('date'))); if (p.endsWith('/movie')) return J(films); if (p.endsWith('/series')) return J([{ id: 9, tmdbId: 5, title: 'Orbite', seasons: [{ seasonNumber: 1, monitored: true, statistics: { episodeFileCount: 3, episodeCount: 3, totalEpisodeCount: 3 } }] }]); if (p.endsWith('/series/9')) return J({ id: 9, seasons: [] }); if (p.endsWith('/episode')) return J(eps); if (p.endsWith('/queue')) return J({ records: [] }); return J(p.includes('/request') ? { results: [] } : []);
};
db.prepare("INSERT INTO settings VALUES ('*','seance',?)").run(JSON.stringify({ on: true, qui: 'admins', services: Object.fromEntries(['seerr', 'radarr', 'sonarr'].map((n) => [n, { url: `http://${n}.test`, key: 'k' }])) }));
const sent = [], core = async (path, body) => { if (path.startsWith('services/notify/')) { sent.push({ id: path.slice(16), ...body }); return []; } return []; }, ws = async () => [{ id: 'ana', is_owner: true }, { id: 'leo', group_ids: ['system-users'] }], catalogue = () => async (p) => ({ title: (p[0] === 't' ? 'Série ' : 'Film ') + p, poster_path: '/a.jpg' }), cache = new Map();
const seance = seanceApi({ DB, cache, core, ws, catalogue }), phone = phoneApi({ DB, core, link: async () => '' }, catalogue, () => seance), on = (u, x = {}) => db.prepare("INSERT OR REPLACE INTO settings VALUES (?,'push',?)").run(u, JSON.stringify({ on: true, to: ['mobile_app_' + u], ...x })); on('ana'); on('leo');
const imp = (nom, id, o, type = 'downloadFolderImported') => H[nom].push({ id, eventType: type, date: iso(), ...o }), film = (id, n, t) => imp('radarr', id, { movieId: n, movie: { tmdbId: n, title: 'Film' } }, t), epi = (id, n) => imp('sonarr', id, { seriesId: 9, episodeId: 100 + n, series: { tmdbId: 5, title: 'Orbite' }, episode: { seasonNumber: 1, episodeNumber: n } });
imp('radarr', 1, { movieId: 1, movie: { tmdbId: 1 } }); H.radarr[0].date = iso(-3e5); assert.deepEqual(await seance.nouveautes(), []); clock += 6e4; // ce qui était là avant n'est pas annoncé
film(2, 4); let l = await seance.nouveautes(); assert.deepEqual(l.map((x) => x.id), ['f4']); assert.deepEqual(await seance.nouveautes(), []);
clock += 6e4; H.radarr.push({ id: 3, eventType: 'movieFileDeleted', date: iso(), movieId: 4, data: { reason: 'Upgrade' } }); film(4, 4); assert.deepEqual(await seance.nouveautes(), []); // une meilleure version n'est pas une arrivée
epi(1, 1); assert.deepEqual(await seance.nouveautes(), []); clock += 6e4; epi(2, 2); epi(3, 3); assert.deepEqual(await seance.nouveautes(), []); clock += 9e4; const s = await seance.nouveautes(); assert.deepEqual(s.map((x) => [x.id, x.eps.length]), [['s5', 3]]); // regroupés
clock += 6e4; mort = 'radarr'; const vieux = console.error; let dit = 0; console.error = () => dit++; await seance.nouveautes(); await seance.nouveautes(); console.error = vieux; assert.equal(dit, 1); film(5, 6); mort = ''; clock += 36e5; assert.deepEqual((await seance.nouveautes()).map((x) => x.id), ['f6']); // rattrapé après une panne
// qui est prévenu : tout pour qui a accès à Séance, sinon seulement ce que l'on a demandé
await phone.arrive('ana', l); await phone.arrive('leo', l); assert.deepEqual(sent.map((x) => [x.id, x.title, x.message]), [['mobile_app_ana', 'Film movie/4', 'Le film est sur le NAS']]); assert.equal(sent[0].data.image, 'https://image.tmdb.org/t/p/w500/a.jpg');
sent.length = 0; await phone.arrive('leo', [{ ...s[0], qui: ['leo'] }]); assert.deepEqual([sent[0].title, sent[0].message], ['Prêt à regarder : Série tv/5', 'Saison 1 : 3 épisodes sur le NAS']); on('ana', { nas: false }); sent.length = 0; await phone.arrive('ana', l); assert.equal(sent.length, 0); on('ana');
await seance.post('ana', { do: 'demander', id: 'f8', sais: [] }); clock += 6e4; film(6, 8); assert.deepEqual((await seance.nouveautes())[0].qui, ['ana']);

// --- après le visionnage : on demande, et rien ne part sans réponse
const vu = (u, t, sn, e, uid = 'pl-') => db.prepare('INSERT INTO watches (user,uid,title,s,e,at) VALUES (?,?,?,?,?,?)').run(u, uid + t + sn + e, t, sn, e, iso()), act = (i) => sent[0].data.actions[i].action;
dels.length = 0; sent.length = 0; vu('leo', 'f1', 0, 0); await phone.vus('leo'); assert.equal(sent.length, 0); // pas administrateur
vu('ana', 'f1', 0, 0); await phone.vus('ana'); assert.deepEqual([sent[0].title, sent[0].message], ['Film movie/1', 'Tu l’as vu. Effacer le fichier du NAS ? (4 Go)']); await phone.vus('ana'); assert.equal(sent.length, 1); assert.equal(dels.length, 0);
const oui = act(0), garde = act(1); assert.equal(await phone.act('leo', oui), false); assert.equal(await phone.act('ana', garde), true); assert.equal(dels.length, 0); assert.equal(await phone.act('ana', oui), false); assert.deepEqual(await seance.get('ana', '/finis', new URLSearchParams({ l: 'f1.0.0' })), []); // gardé : on n'en reparle plus, et l'autre bouton ne vaut plus
sent.length = 0; cache.clear(); vu('ana', 's5', 1, 1); await phone.vus('ana'); assert.equal(sent.length, 0); // un fichier de deux épisodes attend que les deux soient vus
clock += 6e4; vu('ana', 's5', 1, 2); await phone.vus('ana'); assert.equal(sent.length, 1); assert.match(sent[0].title, /S01E02/); await phone.act('ana', act(0)); assert.deepEqual(dels, ['sonarr/api/v3/episodefile/50']); assert.equal(sent.at(-1).message, 'Effacé du NAS');
sent.length = 0; await seance.post('ana', { do: 'reglage', fini: false }); clock += 6e4; vu('ana', 's5', 1, 3); await phone.vus('ana'); assert.equal(sent.length, 0); assert.equal((await seance.get('ana', '')).fini, false); vu('ana', 'f8', 0, 0, 'x-');
assert.deepEqual(await seance.get('leo', '/finis', new URLSearchParams({ l: 'f1.0.0' })), []);
console.log('proches, arrivées et effacement : ok');
