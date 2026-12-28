// Carte du tableau de bord : faux Home Assistant pour le capteur et la ressource, puis la carte dans un navigateur.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
process.env.TZ = 'Europe/Paris';
const at = (f) => new URL('../popcorn_cine/app/' + f, import.meta.url), { cards } = await import(at('cards.mjs')), script = readFileSync(at('card.js.txt'), 'utf8');
const db = new DatabaseSync(':memory:'); db.exec(readFileSync(at('schema.sql'), 'utf8'));
const st = (sql, v = []) => { const now = () => ({ results: db.prepare(sql).all(...v) }); return { bind: (...x) => st(sql, x), run: async () => now(), all: async () => now(), first: async (c) => { const r = db.prepare(sql).get(...v); return r ? c ? r[c] : r : null; } }; };
const states = new Map(), asked = []; let res = [{ id: 'autre', url: '/local/x.js' }], fail = '', down = false, reads = 0;
const core = async (path, body, method) => { if (down) throw new Error('502'); if (path === 'template') return 'Zoé B.'; const id = path.slice(7); if (method === 'DELETE') return states.delete(id); if (!body) { if (!states.has(id)) throw new Error('404'); return states.get(id); } states.set(id, body); return body; };
const ws = (work) => work(async (m) => { asked.push(m.type); if (fail && m.type !== 'lovelace/resources') throw Object.assign(new Error('non'), { code: fail }); if (m.type === 'lovelace/resources') return res; if (m.type.endsWith('create')) res.push({ id: 'n', url: m.url }); else if (m.type.endsWith('update')) res.find((x) => x.id === m.resource_id).url = m.url; else res = res.filter((x) => x.id !== m.resource_id); });
const make = (s) => cards({ DB: { prepare: (q) => st(q) }, core, ws, link: async () => '/app/x_popcorn_cine', refresh: async () => { reads++; } }, s);
const api = make(script), A = 'a'.repeat(32), B = 'b'.repeat(32), day = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' }), ago = (n) => new Date(Date.now() - n * 864e5).toISOString();
const show = (id, title, eps, s = 'on') => db.prepare('INSERT INTO tracks (user,id,st,fav,added,meta,meta_at) VALUES (?,?,?,0,?,?,0)').run(A, id, s, ago(90), JSON.stringify({ title, poster: '/p.jpg', rt: 40, seasons: [[1, eps], [0, [[1, 'Bonus', day(-1), 5]]]] }));
const see = (n, id, e, when) => db.prepare('INSERT INTO watches VALUES (?,?,?,1,?,?)').run(A, 'vue-' + n, id, e, when);

// rien sans l'accord de la personne
await api.tick(); assert.equal(states.size + asked.length + reads, 0); assert.deepEqual(await api.status(A), { on: false, entity: '', problem: '' });
show('s1', 'Alpha', [[1, 'Un', day(-9)], [2, 'Deux', day(-2)], [3, 'Trois', day(-1)], [4, 'Quatre', day(3)]]); see(1, 's1', 1, ago(3));
show('s2', 'Oubliée', [[1, 'Un', day(-300)], [2, 'Deux', day(-290)]]); see(2, 's2', 1, ago(200));
show('s3', 'Pause', [[1, 'Un', day(-1)], [2, 'Deux', day(1)]], 'paused'); show('s4', 'Retirée', [[1, 'Un', day(-1)]], 'off');
show('s5', 'Ce soir', [[1, 'Pilote', day(0)], [2, 'Suite', day(1)]]); show('s6', 'À jour', [[1, 'Un', day(-1)]]); see(3, 's6', 1, ago(1));
db.prepare("INSERT INTO settings VALUES (?,'name','Élo Dupont')").run(A);
assert.deepEqual(await api.change(A, { on: true }), { on: true, entity: 'sensor.popcorn_cine_elo_dupont', problem: '' });
let s = states.get('sensor.popcorn_cine_elo_dupont'); assert.equal(s.state, '2'); assert.equal(s.attributes.friendly_name, 'Popcorn Ciné Élo Dupont'); assert.equal(s.attributes.app, '/app/x_popcorn_cine');
assert.deepEqual(s.attributes.to_watch.map((x) => [x.title, x.episode, x.left]), [['Alpha', 2, 2], ['Ce soir', 1, 1]]);
assert.deepEqual(s.attributes.upcoming.map((x) => [x.title, x.episode, x.date]), [['Ce soir', 2, day(1)], ['Alpha', 4, day(3)]]);
assert.deepEqual(res.map((x) => x.id), ['autre', 'n']); assert.equal(Buffer.from(res[1].url.split('base64,')[1], 'base64').toString(), script);
// Home Assistant redémarré : republié ; un épisode coché : la carte suit
states.clear(); see(4, 's5', 1, ago(0)); await api.tick(); await api.tick(); s = states.get('sensor.popcorn_cine_elo_dupont'); assert.equal(s.state, '1'); assert.equal(reads, 1);
// injoignable : pas d'erreur, l'autre compte n'est pas activé à moitié
down = true; await api.tick(); await assert.rejects(api.change(B, { on: true })); down = false; assert.equal((await api.status(B)).on, false);
// même prénom : jamais l'entité de quelqu'un d'autre, ni un capteur déjà là
states.set('sensor.popcorn_cine_zoe_b', { state: 'à elle' }); assert.equal((await api.change(B, { on: true })).entity, 'sensor.popcorn_cine_zoe_b_2'); assert.equal(states.get('sensor.popcorn_cine_zoe_b').state, 'à elle');
// nouvelle version : l'adresse de la carte change, sans doublon
const next = make(script + '//2'); await next.tick(); assert.equal(res.length, 2); assert.match(Buffer.from(res[1].url.split('base64,')[1], 'base64').toString(), /\/\/2$/);
// coupée : le capteur part, puis la carte quand plus personne ne s'en sert
await next.change(A, { on: false }); assert.equal(states.has('sensor.popcorn_cine_elo_dupont'), false); assert.equal(res.length, 2); await next.change(B, { on: false }); assert.deepEqual(res.map((x) => x.id), ['autre']); await next.tick(); assert.equal(states.size, 1);
// tableaux de bord en YAML
fail = 'unknown_command'; assert.equal((await make(script).change(A, { on: true })).problem, 'yaml'); fail = '';

// la carte
const { chromium } = createRequire(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/')('playwright'), br = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] }), p = await br.newPage(), errors = [];
p.on('pageerror', (e) => errors.push(e.message)); await p.route('http://ha.test/**', (r) => r.fulfill({ contentType: 'text/html', body: '<body>' })); await p.route(/image\.tmdb/, (r) => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg"/>' })); await p.goto('http://ha.test/');
await p.evaluate((u) => new Promise((ok, no) => { const x = document.createElement('script'); x.type = 'module'; x.src = u; x.onload = ok; x.onerror = no; document.head.append(x); }), `data:text/javascript;name=popcorn-cine-card;base64,${Buffer.from(script).toString('base64')}`);
const draw = (config, more = {}, lang = 'fr') => p.evaluate(([config, a, lang]) => {
  const c = document.createElement('popcorn-cine-card'), e = (id, x) => ({ [id]: { entity_id: id, state: '1', attributes: { ...a, ...x } } }); document.body.replaceChildren(c); c.setConfig(config);
  c.hass = { language: lang, user: { id: 'moi' }, states: { ...e('sensor.popcorn_cine_a', { user_id: 'autre', to_watch: [] }), ...e('sensor.popcorn_cine_b', { user_id: 'moi' }), 'light.x': { entity_id: 'light.x', attributes: {} } } }; return c.shadowRoot.querySelector('ha-card').innerText;
}, [config, { ...s.attributes, ...more }, lang]);
let t = await draw({}); assert.match(t, /À voir[\s\S]*Alpha[\s\S]*Deux[\s\S]*À venir[\s\S]*Ce soir[\s\S]*Demain/); assert.match(await draw({}, {}, 'en'), /To watch[\s\S]*Upcoming[\s\S]*Tomorrow/);
assert.match(await draw({ entity: 'sensor.popcorn_cine_a', show: 'watch' }), /à jour/); assert.match(await draw({ entity: 'sensor.absent' }), /Réglages/);
t = await draw({ show: 'watch' }, { to_watch: [{ title: '<img src=x onerror=alert(1)>', season: 1, episode: 1, name: '<b>x</b>', left: 1, poster: 'https://image.tmdb.org/t/p/w185/a.jpg);x' }] }); assert.match(t, /<img src=x/); assert.equal(await p.evaluate(() => document.querySelector('popcorn-cine-card').shadowRoot.querySelectorAll('img,[style]').length), 0);
await draw({}); await p.evaluate(() => document.querySelector('popcorn-cine-card').shadowRoot.querySelector('ha-card').click()); assert.equal(new URL(p.url()).pathname, '/app/x_popcorn_cine');
assert.deepEqual(errors, []); await br.close(); console.log('carte : ok');
