// Les amis de l'appli en ligne dans le compte relié, et dans aucun autre compte de la maison. La fausse appli en ligne répond avec le même code que la vraie.
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, mkdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { answer } from '../popcorn_cine/app/src/pair.js';
import { circleHook, circleApi } from '../popcorn_cine/app/src/cercle.js';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const here = (f) => fileURLToPath(new URL(f, import.meta.url)), data = mkdtempSync('/tmp/popcorn-a-'), schema = readFileSync(here('../popcorn_cine/app/schema.sql'), 'utf8');
const wrap = (db) => { const st = (q, v = []) => ({ bind: (...x) => st(q, x), now: () => ({ results: db.prepare(q).all(...v) }), run: async () => ({ results: db.prepare(q).all(...v) }), all: async () => ({ results: db.prepare(q).all(...v) }), first: async (c) => { const r = db.prepare(q).get(...v); return r ? c ? r[c] : r : null; } }); return { prepare: (q) => st(q), batch: async (l) => { db.exec('BEGIN'); try { const o = l.map((s) => s.now()); db.exec('COMMIT'); return o; } catch (e) { db.exec('ROLLBACK'); throw e; } } }; };
const D = new Date().toISOString(), A = 'a'.repeat(32), B = 'b'.repeat(32), code = 'c'.repeat(48), code2 = 'd'.repeat(48), MOI = '1'.repeat(16), LEA = '2'.repeat(16), BOB = '3'.repeat(16);

// en ligne : moi, Léa que je suis, et Bob, qui est aussi un compte de la maison
const web = new DatabaseSync(':memory:'), DBW = wrap(web); web.exec(schema);
const card = JSON.stringify({ recent: [['s5', 'Orbite basse', '/a.jpg', D.slice(0, 10), 1, 1, 1, 1, 1]], shows: [['s5', 'Orbite basse', '/a.jpg', 1, 8]], films: [], stats: { eps: 700, ms: 9000, month: D.slice(0, 7), mmin: 300, meps: 6 } });
web.exec(`INSERT INTO people (user,id,added,seen,show,card,card_at) VALUES ('moi','${MOI}','${D}','${D}','s',NULL,NULL),('lea','${LEA}','${D}','${D}','vs','${card}','${D}'),('bob','${BOB}','${D}','${D}','s',NULL,NULL);
  INSERT INTO settings VALUES ('moi','pair','${code}'),('bob','pair','${code2}'),('moi','name','Moi'),('lea','name','Léa'),('bob','name','Bob en ligne'),('lea','picv:avatar','abcdef01'),('lea','pic:avatar','/9j/leab');
  INSERT INTO follows VALUES ('moi','${LEA}'),('lea','${MOI}'); INSERT INTO watches VALUES ('lea','lea01','s5',1,1,'${D}'); INSERT INTO reacts (user,title,s,e,emoji,text,at) VALUES ('lea','s5',1,1,'😱','Quel choc','${D}');
  INSERT INTO recos (user,who,id,title,poster,note,at) VALUES ('lea','${MOI}','f3','Film Trois','','Regarde ça','${D}'); INSERT INTO asks (user,who,at) VALUES ('lea','${MOI}','${D}')`);
let down = 0, asked = []; const told = [], lea = (path, body) => circleApi({ DB: DBW, user: 'lea', tell: () => {} }, path, NaN, body);
http.createServer(async (q, r) => { const c = []; for await (const x of q) c.push(x); if (down) { r.writeHead(down); return r.end(); } const [, , , t, circle] = q.url.split('/'), req = new Request('http://x', { method: q.method, headers: { 'content-type': 'application/json', 'content-length': q.headers['content-length'] }, body: Buffer.concat(c) }); if (circle) asked.push(Buffer.concat(c).toString()); const w = circle ? await circleHook(req, DBW, t, (to, m) => told.push([to, m.kind])) : await answer(req, DBW, t); r.writeHead(w.status, Object.fromEntries(w.headers)); r.end(Buffer.from(await w.arrayBuffer())); }).listen(8790);

const child = spawn(process.execPath, ['--import', here('./mock.mjs'), here('../popcorn_cine/app/server.mjs')], { env: { ...process.env, POPCORN_DATA: data, POPCORN_INGRESS_IP: '127.0.0.1', POPCORN_APP_PORT: '8199', POPCORN_OPEN_PORT: '8477' }, stdio: ['ignore', 'ignore', 'inherit'] }); process.on('exit', () => child.kill('SIGKILL'));
for (let i = 0; i < 100; i++) { try { await fetch('http://127.0.0.1:8477/'); break; } catch { await new Promise((ok) => setTimeout(ok, 100)); } }
const raw = (user, path, body) => fetch('http://127.0.0.1:8199/api/' + path, { ...(body && { method: 'POST', body: JSON.stringify(body) }), headers: { 'x-remote-user-id': user, 'content-type': 'application/json' } }), call = async (user, path, body) => { const r = await raw(user, path, body); return { status: r.status, ...await r.json() }; };
const names = (v) => v.people.map((p) => p.name).sort(), local = (q) => { const d = new DatabaseSync(data + '/popcorn.db', { readOnly: true }), v = d.prepare(q).all(); d.close(); return v; };

// la maison : A sera relié, B non
const a = (await call(A, 'state')).me, b = (await call(B, 'state')).me; await call(A, 'ops', [['name', 'Alex']]); await call(B, 'ops', [['name', 'Bob']]); await call(B, 'people', { do: 'show', show: 'vsn' }); await call(A, 'people', { do: 'show', show: 'vs' });
let v = await call(A, 'people'); assert.deepEqual(names(v), ['Bob']); assert.equal(v.far, undefined); assert.equal(asked.length, 0);
await call(A, 'pair', { do: 'link', url: 'https://enligne.test/hook/sync/' + code });
// les amis en ligne arrivent chez A, avec leurs conseils et leurs demandes
v = await call(A, 'people'); assert.deepEqual(names(v), ['Bob', 'Bob en ligne', 'Léa']); assert.deepEqual(v.far, { host: 'enligne.test', err: '' }); const L = v.people.find((p) => p.id === LEA); assert.ok(L.follow && L.back); assert.equal(L.stats.eps, 700); assert.equal(v.recos[0].note, 'Regarde ça'); assert.equal(v.asks[0].want, 'v'); assert.equal(v.guests, undefined);
assert.equal((await call(A, 'people/' + LEA)).card.recent[0][1], 'Orbite basse'); { const r = await raw(A, `people/pic/${LEA}?v=abcdef01`); assert.equal(r.headers.get('content-type'), 'image/jpeg'); assert.equal(Buffer.from(await r.arrayBuffer()).toString('base64'), '/9j/leab'); }
// pas chez B, même en connaissant leur identifiant, et rien d'eux dans la base d'ici
assert.deepEqual(names(await call(B, 'people')), ['Alex']); assert.equal((await call(B, 'people/' + LEA)).status, 404); assert.equal((await raw(B, 'people/pic/' + LEA)).status, 404); await call(B, 'people', { do: 'follow', id: LEA, on: true }); assert.equal(local('SELECT count(*) n FROM follows')[0].n, 0);
for (const { name } of local("SELECT name FROM sqlite_master WHERE type='table'")) assert.ok(!/Léa|Regarde ça|Quel choc|2222222222222222/.test(JSON.stringify(local('SELECT * FROM ' + name))), name);
// un seul réglage : celui d'en ligne, et la maison n'en voit jamais plus
assert.equal(v.show, 's'); assert.equal((await call(A, 'state')).show, 's'); assert.equal((await call(A, 'state')).me, a); assert.equal(local(`SELECT show FROM people WHERE id='${a}'`)[0].show, 's');
v = await call(A, 'people', { do: 'show', show: 'sn' }); assert.equal(v.show, 'sn'); assert.equal(web.prepare("SELECT show FROM people WHERE user='moi'").get().show, 'sn'); assert.equal(local(`SELECT show FROM people WHERE id='${a}'`)[0].show, 'sn');
await call(A, 'people', { do: 'card', card: { stats: { eps: 42 } } }); for (const c of [web.prepare("SELECT card FROM people WHERE user='moi'").get().card, local(`SELECT card FROM people WHERE id='${a}'`)[0].card]) assert.equal(JSON.parse(c).stats.eps, 42);
v = await call(A, 'people', { do: 'answer', id: LEA, add: 'v' }); assert.equal(v.show, 'vsn'); assert.deepEqual(v.asks, []); assert.equal(local(`SELECT show FROM people WHERE id='${a}'`)[0].show, 'vsn');
// suivre et demander, d'un côté comme de l'autre
v = await call(A, 'people', { do: 'follow', id: b, on: true }); assert.ok(v.people.find((p) => p.id === b).follow); assert.equal(web.prepare("SELECT count(*) n FROM follows WHERE user='moi'").get().n, 1);
v = await call(A, 'people', { do: 'follow', id: BOB, on: true }); assert.ok(v.people.find((p) => p.id === BOB).follow); v = await call(A, 'people', { do: 'ask', id: BOB }); assert.ok(v.people.find((p) => p.id === BOB).asked);
v = await call(A, 'people', { do: 'recodone', id: LEA, title: 'f3' }); assert.deepEqual(v.recos, []);
// conseiller à quelqu'un de chaque côté
v = await call(A, 'people', { do: 'reco', to: [LEA, b], id: 'f9', label: 'Film Neuf', note: 'Pour vous' }); for (const x of [LEA, b]) assert.deepEqual(v.people.find((p) => p.id === x).got, ['f9']); assert.deepEqual(told, [['lea', 'recos']]); assert.equal((await lea('people')).recos[0].note, 'Pour vous'); assert.equal((await call(B, 'people')).recos[0].note, 'Pour vous');
// réactions : cachées, puis lisibles dès que l'épisode est coché ici, sans attendre la synchro
v = await call(A, 'people/reacts/s5'); assert.equal(v.hidden['1.1'], 1); assert.ok(!JSON.stringify(v).includes('choc')); await call(A, 'ops', [['watch', [['ici01', 's5', 1, 1, D]]]]); v = await call(A, 'people/reacts/s5'); assert.equal(v.seen['1.1'][0].text, 'Quel choc');
await call(A, 'ops', [['watch', [['ici02', 's5', 1, 2, D]]]]); v = await call(A, 'people', { do: 'react', id: 's5', s: 1, e: 2, emoji: '😂' }); assert.equal(v.mine['1.2'][0], '😂'); assert.equal(web.prepare("SELECT count(*) n FROM reacts WHERE user='moi'").get().n, 1); v = await call(A, 'people', { do: 'react', id: 's5', s: 1, e: 2 }); assert.equal(v.mine['1.2'], undefined);
// soirée à deux avec un ami en ligne, puis avec un compte de la maison
const films = [['f3', 'Film', '/a.jpg', '2024', 7, 'Drame', 'x']]; v = await call(A, 'duo', { do: 'new', who: LEA, films, opts: {} }); assert.equal(v.films.length, 1); const soir = v.id; await lea('duo', { do: 'vote', id: soir, votes: { f3: 1 } }); v = await call(A, 'duo', { do: 'vote', id: soir, votes: { f3: 1 }, n: 1 }); assert.deepEqual(v.both, ['f3']); assert.equal((await call(A, 'duo/' + soir + '?n=1')).films, undefined); assert.equal((await raw(B, 'duo/' + soir)).status, 404);
const chez = await call(A, 'duo', { do: 'new', who: b, films, opts: {} }); assert.equal((await call(B, 'duo/' + chez.id)).name, 'Alex'); assert.equal((await call(A, 'people')).duos.length, 2);
// un refus de l'appli en ligne garde ses mots, traduits pour une page en anglais
v = await call(A, 'people', { do: 'reco', to: [LEA], id: 'zz', label: 'x' }); assert.equal(v.status, 400); assert.equal(v.error, 'Demande refusée.');
// Bob relie aussi son compte : une seule ligne pour lui, celle d'ici ou d'en ligne que A suit
await call(B, 'pair', { do: 'link', url: 'https://enligne.test/hook/sync/' + code2 }); assert.deepEqual(names(await call(B, 'people')).filter((x) => x !== 'Léa').length, 1); v = await call(A, 'people'); assert.deepEqual(names(v), ['Bob en ligne', 'Léa']); await call(A, 'people', { do: 'follow', id: BOB, on: false }); assert.deepEqual(names(await call(A, 'people')), ['Bob', 'Léa']); await call(B, 'pair', { do: 'off' });

// à l'écran
const br = await chromium.launch(), p = await (await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'fr-FR', extraHTTPHeaders: { 'x-remote-user-id': A } })).newPage(), errors = []; p.on('pageerror', (e) => errors.push(e.message)); const out = '/tmp/captures-amis/'; mkdirSync(out, { recursive: true });
await call(A, 'key', { key: 'a'.repeat(32) }); await p.goto('http://127.0.0.1:8199/#/communaute'); await p.waitForSelector('.podium >> text=Léa'); await p.waitForTimeout(600); await p.screenshot({ path: out + 'communaute.png' }); assert.match(await p.textContent('main'), /Orbite basse/);
await p.goto('http://127.0.0.1:8199/#/cercle'); await p.waitForSelector('text=personnes invitées dans ton appli en ligne'); await p.waitForTimeout(500); await p.screenshot({ path: out + 'cercle.png' });
// demandes, listes et réponses : chacune vit du côté des personnes concernées
await lea('ensemble', { do: 'nas', on: true }); v = await call(A, 'people'); assert.deepEqual(v.chez, [LEA]); v = await call(A, 'ensemble', { do: 'demande', id: LEA, t: 'f9', title: 'Film Neuf', poster: '', sais: [], note: '' }); assert.equal(v.sent[0].name, 'Léa'); assert.equal(local('SELECT count(*) n FROM wishes')[0].n, 0);
{ const w = (await lea('people')).wishes[0]; await lea('ensemble', { do: 'reponse', id: w.wish, st: 1 }); await lea('ensemble', { do: 'arrive', l: [['f9', []]] }); v = await call(A, 'people'); assert.equal(v.sent[0].st, 3); v = await call(A, 'ensemble', { do: 'vue', id: w.wish }); assert.equal(v.sent[0].seen, true); }
v = await call(A, 'ensemble', { do: 'nas', on: true }); assert.equal(v.nas, true); assert.deepEqual((await lea('people')).chez, [MOI]); assert.deepEqual((await call(B, 'people')).chez, [a]); await call(B, 'ensemble', { do: 'demande', id: a, t: 'f8', title: 'Film Huit', poster: '', sais: [], note: '' }); await lea('ensemble', { do: 'demande', id: MOI, t: 's5', title: 'Orbite', poster: '', sais: [1], note: '' });
v = await call(A, 'people'); assert.deepEqual(v.wishes.map((x) => x.name).sort(), ['Bob', 'Léa']); for (const w of v.wishes) await call(A, 'ensemble', { do: 'reponse', id: w.wish, st: 1 }); assert.equal((await call(B, 'people')).sent[0].st, 1); assert.equal((await lea('people')).sent[0].st, 1);
assert.equal((await call(A, 'ensemble', { do: 'liste', name: 'Mixte', who: [LEA, b] })).status, 400); v = await call(A, 'ensemble', { do: 'liste', name: 'En ligne', who: [LEA], t: 'f9', title: 'Film Neuf', poster: '' }); v = await call(A, 'ensemble', { do: 'liste', name: 'Maison', who: [b] }); assert.deepEqual(v.lists.map((l) => l.name).sort(), ['En ligne', 'Maison']); assert.deepEqual((await lea('people')).lists.map((l) => l.name), ['En ligne']); assert.deepEqual((await call(B, 'people')).lists.map((l) => l.name), ['Maison']);
for (const l of v.lists) v = await call(A, 'ensemble', { do: 'ajouter', id: l.id, t: 's5', title: 'Orbite', poster: '' }); assert.ok(v.lists.every((l) => l.titles.some((x) => x[0] === 's5'))); for (const l of v.lists) await call(A, 'ensemble', { do: 'quitter', id: l.id }); assert.equal((await lea('people')).lists.length, 0);

// en panne : la maison reste là, avec la raison ; puis tout revient
down = 503; v = await call(A, 'people'); assert.deepEqual(names(v), ['Bob']); assert.match(v.far.err, /limite gratuite/); assert.equal(v.show, 'vsn'); assert.equal((await call(A, 'people', { do: 'show', show: '' })).status, 400); assert.equal(local(`SELECT show FROM people WHERE id='${a}'`)[0].show, 'vsn');
await p.goto('http://127.0.0.1:8199/#/communaute'); await p.reload(); await p.waitForSelector('text=Tes amis en ligne ne sont pas affichés'); await p.waitForTimeout(400); await p.screenshot({ path: out + 'panne.png' }); down = 0; assert.deepEqual(names(await call(A, 'people')), ['Bob', 'Bob en ligne', 'Léa']);
// synchro arrêtée : les amis en ligne disparaissent
await call(A, 'pair', { do: 'off' }); v = await call(A, 'people'); assert.deepEqual(names(v), ['Bob']); assert.equal(v.far, undefined); assert.equal(local("SELECT count(*) n FROM settings WHERE key='cercle'")[0].n, 0);
await br.close(); assert.deepEqual(errors, []); console.log('amis : ok'); process.exit(0);
