// Notifications sur le téléphone : faux Home Assistant, faux TMDB et horloge avancée à la main.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
process.env.TZ = 'Europe/Paris';
const { phoneApi } = await import('../popcorn_cine/app/src/phone.js'), { phoneApi: english } = await import('../popcorn_cine/app/en/phone.js');
const db = new DatabaseSync(':memory:'); db.exec(readFileSync(new URL('../popcorn_cine/app/schema.sql', import.meta.url), 'utf8'));
const st = (sql, v = []) => { const now = () => ({ results: db.prepare(sql).all(...v) }); return { bind: (...x) => st(sql, x), now, run: async () => now(), all: async () => now(), first: async (c) => { const r = db.prepare(sql).get(...v); return r ? c ? r[c] : r : null; } }; };
const DB = { prepare: (s) => st(s), batch: async (l) => l.map((s) => s.now()) };
const RealDate = Date; let clock = RealDate.parse('2026-03-10T07:30:00Z'); // 8 h 30 à Paris
globalThis.Date = class extends RealDate { constructor(...a) { a.length ? super(...a) : super(clock); } static now() { return clock; } };
const at = (iso) => { clock = RealDate.parse(iso); };

const U = 'u'.repeat(32), sent = []; let down = [], tmdbDown = false, names = [{ id: 'mobile_app_mon_tel', name: 'Mon tel', who: [U] }, { id: 'mobile_app_autre', name: 'Autre', who: [] }], ids = ['mobile_app_mon_tel', 'mobile_app_autre', 'alexa_media'];
const core = async (path, body) => {
  if (path === 'services') return [{ domain: 'light', services: {} }, { domain: 'notify', services: Object.fromEntries(ids.map((x) => [x, {}])) }];
  if (path === 'template') { if (!names) throw new Error('500'); return names; }
  const id = path.replace('services/notify/', ''); if (down.includes(id)) throw new Error('500'); sent.push({ id, ...body }); return [];
};
const ep = (n, air) => ({ episode_number: n, name: 'Titre ' + n, air_date: air, runtime: 40 });
const SHOW = { 1: ['Alpha', [ep(1, '2026-03-03'), ep(2, '2026-03-10'), ep(3, '2026-03-11')]], 2: ['Beta', [ep(1, '2026-03-11'), ep(2, '2026-03-11')]], 3: ['Pause', [ep(1, '2026-03-11')]], 4: ['Vue', [ep(1, '2026-03-11')]] };
const catalogue = () => async (path, q) => {
  if (tmdbDown) throw new Error('TMDB 500');
  const [k, n] = path.split('/'); if (k === 'person') return { combined_credits: { cast: [{ id: 50, media_type: 'movie', title: 'Rôle', release_date: '2026-03-11', poster_path: '/r.jpg' }, { id: 51, media_type: 'tv', name: 'Plateau', first_air_date: '2026-03-11', genre_ids: [10767] }, { id: 9, media_type: 'movie', title: 'Dans la liste', release_date: '2026-03-12' }], crew: [{ id: 52, job: 'Producer', media_type: 'movie', title: 'Non', release_date: '2026-03-11' }] } };
  if (k === 'movie') return { title: 'Dans la liste', poster_path: '/f.jpg', release_date: '2026-01-01', genres: [], release_dates: { results: [{ iso_3166_1: 'FR', release_dates: [{ type: 3, release_date: '2026-03-12T00:00:00Z' }] }] } };
  const [name, l] = SHOW[n]; return { name, poster_path: `/${n}.jpg`, genres: [], status: 'Returning Series', seasons: [{ season_number: 0 }, { season_number: 1 }], ...(q.append_to_response && { 'season/0': { episodes: [ep(1, '2026-03-11')] }, 'season/1': { episodes: l } }) };
};
let soon = 0; const api = phoneApi({ DB, core, soon: () => soon++, link: async () => '/app/x_popcorn' }, catalogue);
const track = (id, s = 'on') => db.prepare("INSERT INTO tracks (user,id,st,fav,added,meta,meta_at) VALUES (?,?,?,0,'2026-01-01','{\"title\":\"?\"}',0)").run(U, id, s);
for (const x of ['s1', 's2', 's4', 'f9']) track(x); track('s3', 'paused');
db.prepare("INSERT INTO watches VALUES (?,'w1','s4',1,1,'2026-03-01T00:00:00Z')").run(U);
db.prepare("INSERT INTO stars VALUES (?,'p1','Ana','','2026-01-01')").run(U); db.prepare("INSERT INTO stars VALUES (?,'p2','Bo','','2026-01-02')").run(U);

// réglages : l'appareil de la personne est choisi seul, les autres noms sont refusés
let s = await api.status(U); assert.equal(s.on, false); assert.deepEqual(s.phones.map((x) => [x.name, x.own]), [['Mon tel', true], ['Autre', false]]);
await api.tick(U); assert.equal(sent.length, 0);
s = await api.change(U, { do: 'save', on: true }); assert.deepEqual(s.to, ['mobile_app_mon_tel']);
s = await api.change(U, { do: 'save', to: ['mobile_app_mon_tel', 'alexa_media', '../x'], hour: 99, eps: 'non' }); assert.deepEqual([s.to, s.hour, s.eps], [['mobile_app_mon_tel'], 9, true]);
await assert.rejects(api.change(U, { do: 'autre' }), RangeError);
await api.change(U, { do: 'test' }); assert.equal(sent.pop().data.clickAction, '/app/x_popcorn');

// avant l'heure : rien. À l'heure : l'épisode du jour, pas celui d'avant l'activation, une seule fois
await api.tick(U); assert.equal(sent.length, 0);
at('2026-03-10T08:01:00Z'); await Promise.all([api.tick(U), api.tick(U)]); await api.tick(U); assert.equal(sent.length, 1);
assert.deepEqual([sent[0].title, sent[0].message, sent[0].data.image], ['Alpha', 'Nouvel épisode : S01E02, Titre 2', 'https://image.tmdb.org/t/p/w500/1.jpg']);
assert.equal(JSON.parse(db.prepare("SELECT meta FROM tracks WHERE id='s1'").get().meta).seasons.length, 2); assert.ok(db.prepare("SELECT value FROM settings WHERE key='rev'").get());

// le lendemain, téléphone injoignable puis de retour : regroupé, sans la série en pause, l'épisode vu, l'épisode spécial ni le plateau télé
down = ['mobile_app_mon_tel']; at('2026-03-11T08:01:00Z'); await api.tick(U); assert.equal(sent.length, 1); assert.deepEqual((await api.status(U)).lost, ['Mon tel']);
down = []; at('2026-03-11T08:05:00Z'); await api.tick(U); assert.equal(sent.length, 1); at('2026-03-11T08:12:00Z'); await api.tick(U); assert.equal(sent.length, 2);
assert.deepEqual([sent[1].title, sent[1].message], ['3 sorties pour toi', 'Alpha : S01E03, Titre 3\nBeta : 2 nouveaux épisodes\nRôle : Nouveau film avec Ana et Bo']); assert.equal(sent[1].data.image, undefined); assert.deepEqual((await api.status(U)).lost, []);

// veille : le film de demain, puis le film le jour même ; TMDB en panne n'empêche rien
await api.change(U, { do: 'save', eve: true, people: false }); SHOW[1][1].push(ep(4, '2026-03-14'));
at('2026-03-12T08:01:00Z'); tmdbDown = true; await api.tick(U); assert.deepEqual([sent[2].title, sent[2].message], ['Dans la liste', 'Le film est sorti']); tmdbDown = false;
at('2026-03-13T08:01:00Z'); await api.tick(U); assert.deepEqual([sent[3].title, sent[3].message], ['Alpha', 'Demain : S01E04']);
// Home Assistant éteint deux jours : rattrapé une fois
at('2026-03-16T08:01:00Z'); await api.tick(U); assert.equal(sent[4].message, 'Nouvel épisode : S01E04, Titre 4'); at('2026-03-17T08:01:00Z'); await api.tick(U); assert.equal(sent.length, 5);
// déjà lue dans l'appli : pas envoyée
SHOW[2][1].push(ep(3, '2026-03-18')); db.prepare("INSERT INTO reads VALUES (?,'s2.2026-03-18')").run(U); at('2026-03-18T08:01:00Z'); await api.change(U, { do: 'save', eve: false }); await api.tick(U); assert.equal(sent.length, 5);
// activé après l'heure : les sorties du jour ne partent pas ; coupé : plus rien
SHOW[1][1].push(ep(5, '2026-03-19'), ep(6, '2026-03-20')); await api.change(U, { do: 'save', on: false }); at('2026-03-19T10:00:00Z'); await api.tick(U); await api.change(U, { do: 'save', on: true }); await api.tick(U); assert.equal(sent.length, 5);
at('2026-03-20T08:01:00Z'); await api.tick(U); assert.equal(sent[5].message, 'Nouvel épisode : S01E06, Titre 6');
// boutons : cocher, recevoir deux fois le même appui, annuler ; ni code inventé, ni autre compte
{ const seen = (id) => db.prepare('SELECT s, e FROM watches WHERE user=? AND title=? ORDER BY e').all(U, id).map((x) => x.e), W = 'w'.repeat(32), last = () => sent.at(-1);
  await api.change(U, { do: 'save', people: true, eve: true }); SHOW[1][1].push(ep(7, '2026-03-21')); SHOW[2][1].push(ep(4, '2026-03-21'), ep(5, '2026-03-21')); SHOW[4][1].push(ep(2, '2026-03-22'));
  at('2026-03-21T08:01:00Z'); await api.tick(U); let n = last(); assert.equal(n.title, '3 sorties pour toi'); assert.deepEqual(n.data.actions.map((x) => x.title), ['Vu : Alpha', 'Vu : Beta']); assert.equal(n.data.push, undefined);
  const [a, b] = n.data.actions.map((x) => x.action), k = sent.length, was = seen('s1'); assert.equal(await api.act(W, a), false); assert.equal(await api.act(U, a.replace(/_[0-9A-F]{16}_/, '_0000000000000000_')), false); assert.equal(await api.act(U, a.replace(/_0$/, '_2')), false); assert.equal(await api.act(U, 'POPCORN_X'), false); assert.equal(sent.length, k);
  assert.equal(await api.act(U, a), true); await api.act(U, a); assert.deepEqual(seen('s1'), [...was, 7]); assert.ok(soon); assert.match(last().message, /^✓ Alpha : S01E07/); assert.deepEqual(last().data.actions.map((x) => x.title), ['Annuler : Alpha', 'Vu : Beta']); assert.equal(last().data.tag, n.data.tag); assert.equal(last().data.push['interruption-level'], 'passive');
  await api.act(U, b); assert.deepEqual(seen('s2'), [4, 5]); await api.act(U, a.replace('_VU_', '_NON_')); assert.deepEqual(seen('s1'), was); assert.deepEqual(seen('s2'), [4, 5]);
  // coché ailleurs : le bouton ne le décoche pas
  db.prepare("INSERT INTO watches VALUES (?,'plex-1','s1',1,7,'2026-03-21T09:00:00Z')").run(U); await api.act(U, a.replace('_VU_', '_NON_')); assert.deepEqual(seen('s1'), [...was, 7]); assert.deepEqual(last().data.actions.map((x) => x.title), ['Annuler : Beta']);
  // une seule sortie ; bouton coupé ; code oublié après une semaine
  await api.change(U, { do: 'save', eve: false }); at('2026-03-22T08:01:00Z'); await api.tick(U); assert.deepEqual([last().title, last().data.actions[0].title], ['Vue', 'Vu']); await api.act(U, last().data.actions[0].action); assert.deepEqual(last().message, 'Nouvel épisode : S01E02, Titre 2\nCoché dans ton suivi'); assert.equal(last().data.actions[0].title, 'Annuler');
  await api.change(U, { do: 'save', act: false }); SHOW[1][1].push(ep(8, '2026-03-30')); at('2026-03-30T08:01:00Z'); await api.tick(U); assert.equal(last().data.actions, undefined); assert.equal(await api.act(U, b), false); await api.change(U, { do: 'save', act: true });
  await api.change(U, { do: 'test' }); assert.equal(await api.act(U, last().data.actions[0].action), true); assert.equal(last().message, 'Le bouton « Vu » fonctionne.'); }
// appareil retiré de Home Assistant : signalé, et on peut l'enlever ; noms absents : un nom lisible quand même
ids = ['mobile_app_autre']; names = null; s = await api.status(U); assert.deepEqual([s.gone[0].id, s.phones[0].name], ['mobile_app_mon_tel', 'autre']); assert.deepEqual((await api.change(U, { do: 'save', to: [] })).gone, []);
// anglais
const V = 'v'.repeat(32), en = english({ DB, core, link: async () => '' }, catalogue); at('2026-03-10T07:30:00Z'); db.prepare("INSERT INTO tracks VALUES (?,'s1','on',0,'2026-01-01','{}',0)").run(V); await en.change(V, { do: 'save', on: true, to: ['mobile_app_autre'] }); at('2026-03-10T08:01:00Z'); await en.tick(V); assert.equal(sent.at(-1).message, 'New episode: S01E02, Titre 2');
// titre conseillé par un proche : tout de suite, sauf si coupé, et jamais d'erreur
{ const n = sent.length, m = { title: 'Ana te conseille Alpha', body: 'Regarde !', image: '/a.jpg', tag: 'conseil-s1' }; ids = ['mobile_app_autre']; names = [{ id: 'mobile_app_autre', name: 'Autre', who: [] }];
  await api.change(U, { do: 'save', on: true, to: ['mobile_app_autre'] }); await api.tell(U, m); assert.equal(sent.length, n + 1); assert.deepEqual([sent.at(-1).id, sent.at(-1).title, sent.at(-1).message, sent.at(-1).data.image], ['mobile_app_autre', m.title, m.body, 'https://image.tmdb.org/t/p/w500/a.jpg']);
  await api.tell(U, { ...m, image: 'http://x/a.jpg' }); assert.equal(sent.at(-1).data.image, undefined); await api.change(U, { do: 'save', recos: false }); await api.tell(U, m); assert.equal(sent.length, n + 2); await api.change(U, { do: 'save', duos: false }); await api.tell(U, { ...m, kind: 'duos' }); assert.equal(sent.length, n + 2); await api.change(U, { do: 'save', recos: true, on: false }); await api.tell(U, m); assert.equal(sent.length, n + 2); await api.change(U, { do: 'save', on: true }); down = ['mobile_app_autre']; await api.tell(U, m); down = []; await api.tell('inconnu', m); }
// film de la liste arrivé sur une plateforme de la personne : une fois, avec le bouton, sauf si coupé
{ const { offersTick } = await import('../popcorn_cine/app/src/offers.js'), last = () => sent.at(-1), ON = { flatrate: [] }, tmdb = async () => ({ title: 'Attendu', poster_path: '/z.jpg', 'watch/providers': { results: { FR: ON } } });
  db.prepare("INSERT INTO people (user,id,added) VALUES (?,'moi','2026-01-01')").run(U); db.prepare('DELETE FROM tracks WHERE user=?').run(U); db.prepare('DELETE FROM stars WHERE user=?').run(U); track('f70'); db.prepare("UPDATE tracks SET meta_at=9e15 WHERE id='f70'").run();
  db.prepare("INSERT INTO settings VALUES (?,'plats',?)").run(U, JSON.stringify({ r: 'FR', l: [['8', 'Netflix']] }));
  const read = async (d) => { at(d); db.prepare("DELETE FROM settings WHERE key='offrestFR'").run(); await offersTick(DB, tmdb, 10); };
  const n = sent.length; await read('2026-04-10T05:00:00Z'); at('2026-04-10T08:01:00Z'); await api.tick(U); assert.equal(sent.length, n); ON.flatrate.push({ provider_id: 8 }); await read('2026-04-11T05:00:00Z');
  at('2026-04-11T08:01:00Z'); await api.tick(U); assert.equal(sent.length, n + 1); assert.deepEqual([last().title, last().message, last().data.image, last().data.actions[0].title], ['Attendu', 'Disponible sur Netflix', 'https://image.tmdb.org/t/p/w500/z.jpg', 'Vu']); at('2026-04-12T08:01:00Z'); await api.tick(U); assert.equal(sent.length, n + 1);
  assert.equal((await api.change(U, { do: 'save', plats: false })).plats, false); }
console.log('téléphone : ok');
