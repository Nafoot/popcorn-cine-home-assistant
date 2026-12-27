// Le vrai serveur face à une fausse appli en ligne, qui répond avec le même code que la vraie.
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { answer } from '../popcorn_cine/app/src/pair.js';
const here = (f) => fileURLToPath(new URL(f, import.meta.url)), data = mkdtempSync('/tmp/popcorn-s-'), schema = readFileSync(here('../popcorn_cine/app/schema.sql'), 'utf8');
const wrap = (db) => { const st = (q, v = []) => ({ bind: (...x) => st(q, x), now: () => ({ results: db.prepare(q).all(...v) }), run: async () => ({ results: db.prepare(q).all(...v) }), all: async () => ({ results: db.prepare(q).all(...v) }), first: async (c) => { const r = db.prepare(q).get(...v); return r ? c ? r[c] : r : null; } }); return { prepare: (q) => st(q), batch: async (l) => { db.exec('BEGIN'); try { const o = l.map((s) => s.now()); db.exec('COMMIT'); return o; } catch (e) { db.exec('ROLLBACK'); throw e; } } }; };
const D = '2026-01-02T03:04:05.000Z', A = 'a'.repeat(32), code = 'c'.repeat(48);

// appli en ligne : 12 500 épisodes, enregistrés avant l'arrivée de la synchro
const web = new DatabaseSync(':memory:'); web.exec(schema.split('\n').filter((l) => !/TRIGGER/.test(l)).join('\n'));
const add = web.prepare("INSERT INTO watches VALUES ('moi',?,?,1,?,?)"); web.exec('BEGIN'); for (let i = 0; i < 12500; i++) add.run('web' + i + 'x', 's' + (i % 150 + 1), i, D); web.exec("INSERT INTO tracks (user,id,st,fav,added) VALUES ('moi','s1','on',1,'" + D + "'),('moi','f2','off',0,'" + D + "'); INSERT INTO ratings VALUES ('moi','s1',8); INSERT INTO settings VALUES ('moi','pair','" + code + "'),('moi','picv:avatar','aaaaaaaa'),('moi','pic:avatar','/9j/web'); COMMIT"); web.exec(schema);
let asked = 0, down = 0; const DBW = wrap(web);
http.createServer(async (q, r) => { asked++; const c = []; for await (const x of q) c.push(x); if (down) { r.writeHead(down); return r.end(); } const w = await answer(new Request('http://x', { method: q.method, headers: { 'content-type': 'application/json' }, body: Buffer.concat(c) }), DBW, q.url.split('/').pop()); r.writeHead(w.status); r.end(await w.text()); }).listen(8790);

// version Home Assistant, elle aussi commencée avant : base ancienne, sans déclencheurs
const old = new DatabaseSync(data + '/popcorn.db'); old.exec(schema.split('\n').filter((l) => !/TRIGGER|changes/.test(l)).join('\n')); old.exec(`INSERT INTO ratings VALUES ('${A}','s1',2),('${A}','f9',7); INSERT INTO tracks (user,id,st,fav,added) VALUES ('${A}','f9','on',0,'${D}'); INSERT INTO settings VALUES ('${A}','picv:avatar','bbbbbbbb'),('${A}','pic:avatar','/9j/ici'),('${A}','picv:banner','cccccccc'),('${A}','pic:banner','/9j/cadre')`); old.close();
const child = spawn(process.execPath, ['--import', here('./mock.mjs'), here('../popcorn_cine/app/server.mjs')], { env: { ...process.env, POPCORN_DATA: data, POPCORN_INGRESS_IP: '127.0.0.1', POPCORN_APP_PORT: '8199', POPCORN_OPEN_PORT: '8477' }, stdio: ['ignore', 'ignore', 'inherit'] }); process.on('exit', () => child.kill('SIGKILL'));
const pause = (n) => new Promise((ok) => setTimeout(ok, n));
for (let i = 0; i < 100; i++) { try { await fetch('http://127.0.0.1:8477/'); break; } catch { await pause(100); } }
const call = async (path, body) => { const r = await fetch('http://127.0.0.1:8199' + path, { ...(body && { method: 'POST', body: JSON.stringify(body) }), headers: { 'x-remote-user-id': A, 'content-type': 'application/json' } }); return { status: r.status, ...await r.json() }; };
const url = 'https://enligne.test/hook/sync/' + code, one = (q) => web.prepare(q).get(), state = () => call('/api/state'), now = () => call('/api/pair', { do: 'now' });

for (const bad of ['', 'http://enligne.test/hook/sync/' + code, 'https://enligne.test/hook/' + code, 'https://10.0.0.1/hook/sync/' + code]) assert.equal((await call('/api/pair', { do: 'link', url: bad })).status, 400, bad);
const t0 = Date.now(), p = await call('/api/pair', { do: 'link', url }); assert.equal(p.err, ''); assert.equal(p.host, 'enligne.test'); console.log('première synchro :', Date.now() - t0, 'ms');
let s = await state(); assert.equal(s.watches.length, 12500); assert.equal(s.tracks.length, 3);
assert.deepEqual(s.ratings.map((r) => [r.key, r.score]).sort(), [['f9', 7], ['s1', 8]]); // en cas de différence, l'appli en ligne est gardée
assert.equal(one("SELECT count(*) n FROM ratings").n, 2); assert.equal(one("SELECT count(*) n FROM tracks WHERE id='f9'").n, 1); assert.equal(one('SELECT count(*) n FROM watches').n, 12500);
// au repos, rien ne bouge
const n0 = one('SELECT max(n) n FROM changes').n, rev = s.rev; asked = 0; await now(); await now(); assert.equal(asked, 2); assert.equal(one('SELECT max(n) n FROM changes').n, n0); assert.equal((await state()).rev, rev);
// d'ici vers là-bas : tout seul, en deux secondes
await call('/api/ops', [['watch', [['ici01', 's1', 9, 1, D]]], ['unwatch', ['web0x']], ['rate', 's1', 0]]); await pause(2600);
assert.equal(one("SELECT count(*) n FROM watches WHERE uid='ici01'").n, 1); assert.equal(one("SELECT count(*) n FROM watches WHERE uid='web0x'").n, 0); assert.equal(one("SELECT count(*) n FROM ratings WHERE key='s1'").n, 0);
// de là-bas vers ici, avec un changement en même temps des deux côtés
web.exec("INSERT INTO watches VALUES ('moi','web-new','s2',1,1,'" + D + "'); DELETE FROM watches WHERE uid='ici01'; UPDATE tracks SET st='paused' WHERE id='s1'"); web.exec("INSERT INTO stars VALUES ('moi','p8','Web','','" + D + "')"); await call('/api/ops', [['rate', 'f3', 5], ['star', 'p9', 'Ici', '/a.jpg', D]]); await now(); assert.deepEqual((await state()).stars.map((x) => x.id).sort(), ['p8', 'p9']); assert.equal(one("SELECT name FROM stars WHERE id='p9'").name, 'Ici');
s = await state(); const ids = new Set(s.watches.map((w) => w[0])); assert.ok(ids.has('web-new') && !ids.has('ici01')); assert.equal(s.tracks.find((t) => t[0][0] === 's1')[0][1], 'paused'); assert.equal(one("SELECT score FROM ratings WHERE key='f3'").score, 5);
// notifications lues : des deux côtés
web.exec("INSERT INTO reads VALUES ('moi','s1.2026-12-20')"); const lu = 'f2.' + new Date().toISOString().slice(0, 10); await call('/api/ops', [['read', [lu], 1]]); assert.equal((await now()).err, ''); assert.equal(one("SELECT count(*) n FROM reads").n, 2); { const d = new DatabaseSync(data + '/popcorn.db', { readOnly: true }); assert.equal(d.prepare('SELECT count(*) n FROM reads').get().n, 2); d.close(); } assert.ok((await state()).read.includes(lu));
// images du profil : celle d'en ligne est gardée, celle qui manquait est partie, puis la dernière choisie gagne des deux côtés
const pics = (d) => d.prepare("SELECT key,value FROM settings WHERE key LIKE 'pic%' ORDER BY key").all().map((x) => x.value), here1 = () => { const d = new DatabaseSync(data + '/popcorn.db', { readOnly: true }), v = pics(d); d.close(); return v; };
assert.deepEqual(pics(web), ['/9j/web', '/9j/cadre', 'aaaaaaaa', 'cccccccc']); assert.deepEqual(here1(), pics(web));
assert.equal((await call('/api/pic', { slot: 'avatar', data: '/9j/neuf' })).status, 200); await now(); assert.equal(pics(web)[0], '/9j/neuf'); assert.deepEqual(here1(), pics(web));
web.exec("INSERT OR REPLACE INTO settings VALUES ('moi','pic:banner','/9j/web2'); INSERT OR REPLACE INTO settings VALUES ('moi','picv:banner','dddddddd')"); const pr = (await state()).rev; await now(); assert.equal(here1()[1], '/9j/web2'); assert.notEqual((await state()).rev, pr);
// gros ajout ici : plusieurs envois
await call('/api/ops', [['watch', Array.from({ length: 3500 }, (_, i) => ['gros' + i, 's3', 2, i, D])]]); await now(); assert.equal(one("SELECT count(*) n FROM watches WHERE uid LIKE 'gros%'").n, 3500);
// panne puis reprise, sans rien perdre
down = 503; await call('/api/ops', [['rate', 'f4', 6]]); assert.match((await now()).err, /limite gratuite/); down = 0; assert.equal((await now()).err, ''); assert.equal(one("SELECT score FROM ratings WHERE key='f4'").score, 6);
// des deux côtés, exactement le même suivi
const mine = new DatabaseSync(data + '/popcorn.db', { readOnly: true }); for (const q of ['SELECT uid,title,s,e,at FROM watches ORDER BY uid', 'SELECT id,st,fav,added FROM tracks ORDER BY id', 'SELECT key,score FROM ratings ORDER BY key']) assert.deepEqual(mine.prepare(q).all(), web.prepare(q).all());
// adresse coupée en ligne, puis arrêt ici
web.exec("DELETE FROM settings WHERE key='pair'"); assert.match((await now()).err, /n’existe plus/); assert.deepEqual(await call('/api/pair', { do: 'off' }), { status: 200 }); assert.equal((await state()).watches.length, 12500 + 3500);
console.log('synchro : ok'); process.exit(0);
