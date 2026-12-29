// Lance le vrai serveur derrière un faux ingress de Home Assistant, puis l'utilise dans un navigateur.
// IMAGE=nom teste l'image Docker au lieu des fichiers. SHOTS=dossier garde des captures.
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/')('playwright');
const here = (f) => fileURLToPath(new URL(f, import.meta.url)), data = mkdtempSync('/tmp/popcorn-'), IMAGE = process.env.IMAGE, SHOTS = process.env.SHOTS;
writeFileSync(data + '/options.json', JSON.stringify({ ia_adresse: 'http://ia.test/v1/', ia_modele: 'essai' }));
const said = []; const ENV = { POPCORN_TICK: '200', POPCORN_INGRESS_IP: '127.0.0.1', SUPERVISOR_TOKEN: 'x' };
let child;
const start = async () => {
  child = IMAGE ? spawn('docker', ['run', '--rm', '--name', 'popcorn-test', '--network', 'host', '-v', data + ':/data', '-v', here('./mock.mjs') + ':/mock.mjs', '-e', 'NODE_OPTIONS=--import /mock.mjs', ...Object.entries(ENV).flatMap(([k, v]) => ['-e', `${k}=${v}`]), IMAGE], { stdio: 'inherit' })
    : spawn(process.execPath, ['--import', here('./mock.mjs'), here('../popcorn_cine/app/server.mjs')], { env: { ...process.env, ...ENV, POPCORN_DATA: data }, stdio: ['ignore', 'pipe', 'inherit'] }); child.stdout?.on('data', (d) => { said.push(String(d)); process.stdout.write(d); });
  for (let i = 0; i < 100; i++) { try { await fetch('http://127.0.0.1:8377/'); return; } catch { await new Promise((ok) => setTimeout(ok, 100)); } } throw new Error('le serveur ne démarre pas');
};
const stop = async () => { const end = new Promise((ok) => child.on('exit', ok)); IMAGE ? execFileSync('docker', ['stop', 'popcorn-test']) : child.kill('SIGTERM'); await end; };
process.on('exit', () => { if (IMAGE) try { execFileSync('docker', ['rm', '-f', 'popcorn-test'], { stdio: 'ignore' }); } catch {} else child.kill('SIGKILL'); });
await start();

const A = 'a'.repeat(32), B = 'b'.repeat(32), J = { 'content-type': 'application/json' };
const app = (path, o = {}, user = A) => fetch('http://127.0.0.1:8099' + path, { ...o, headers: { ...o.headers, ...(user && { 'x-remote-user-id': user }) } });
const send = (path, body, user, headers) => app(path, { method: 'POST', headers: { ...J, ...headers }, body: JSON.stringify(body) }, user);
const lan = (path, body, headers = J) => fetch('http://127.0.0.1:8377' + path, body === undefined ? {} : { method: 'POST', headers, body: JSON.stringify(body) });

// accès
assert.equal((await app('/', {}, null)).status, 403);
assert.equal((await app('/', {}, "x' OR 1=1")).status, 403);
const page = await app('/'); assert.equal(page.status, 200); assert.match(page.headers.get('content-security-policy'), /frame-ancestors 'self'/); assert.doesNotMatch(await page.text(), new RegExp(A));
for (const p of ['/', '/api/state', '/app.js', '/mcp/', '/mcp/' + '0'.repeat(48), '/hook/' + '0'.repeat(48)]) assert.equal((await fetch('http://127.0.0.1:8377' + p, { headers: { 'x-remote-user-id': A } })).status, 404, p);
assert.equal((await send('/api/ops', [['name', 'x']], A, { 'sec-fetch-site': 'cross-site' })).status, 403);
assert.equal((await send('/api/ops', [['name', 'x']], A, { 'content-type': 'text/plain' })).status, 403);
assert.equal((await send('/api/key', { key: 'b'.repeat(32) })).status, 400);
assert.equal((await app('/api/image?u=' + encodeURIComponent('https://192.168.1.1/x.png'))).status, 400);
assert.equal((await app('/api/image?u=' + encodeURIComponent('https://localtest.me/x.png'))).status, 400);
assert.equal((await send('/api/ops', [['name', 'x'.repeat(17e6)]])).status, 413);
console.log('accès : ok');

// faux Home Assistant, en http simple comme chez la plupart des gens
const PREFIX = '/api/hassio_ingress/jeton';
let user = A;
const ha = http.createServer((q, r) => {
  if (!q.url.startsWith(PREFIX)) { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(`<body style="margin:0"><iframe src="${PREFIX}/" style="border:0;width:100vw;height:100vh;display:block"></iframe>`); }
  const p = http.request({ host: '127.0.0.1', port: 8099, path: q.url.slice(PREFIX.length) || '/', method: q.method, headers: { ...q.headers, 'x-remote-user-id': user } }, (w) => { r.writeHead(w.statusCode, w.headers); w.pipe(r); }); p.on('error', () => r.destroy()); q.pipe(p);
}).listen(8123);
const br = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--host-resolver-rules=MAP homeassistant.local 127.0.0.1'] }), errors = [], outside = [];
const ctx = async (w, h, locale = 'fr-FR') => { const c = await br.newContext({ viewport: { width: w, height: h }, locale }); await c.route((u) => u.hostname !== 'homeassistant.local', (r) => { const u = r.request().url(); if (!/image\.tmdb|ytimg/.test(u)) outside.push(u); return /image\.tmdb|ytimg/.test(u) ? r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="300"><rect width="200" height="300" fill="#37526b"/></svg>' }) : r.abort(); }); return c; };
const visit = async (c) => { const p = await c.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); await p.goto('http://homeassistant.local:8123/popcorn'); const f = p.frame({ url: /hassio_ingress/ }) || await p.waitForEvent('frameattached'); await f.waitForSelector('#main > *'); return [p, f]; };
const shot = (p, n) => SHOTS && p.screenshot({ path: `${SHOTS}/${n}.png` });
const c1 = await ctx(1280, 860), [p, f] = await visit(c1);
const go = async (h) => { await f.evaluate((x) => { location.hash = x; }, '#/' + h); await p.waitForTimeout(350); };
assert.equal(await f.evaluate(() => isSecureContext), false);
assert.equal(await f.evaluate(() => [...document.querySelectorAll('link[rel=stylesheet],script[src]')].every((x) => /\?v=[0-9a-f]{10}$/.test(x.href || x.src))), true);
assert.ok(await f.isVisible('#splash img')); assert.ok(await f.evaluate(() => document.querySelector('#splash img').decode().then(() => true))); await shot(p, 'ouverture'); await p.waitForTimeout(1700); assert.equal(await f.isVisible('#splash'), false);
await f.fill('#key', 'a'.repeat(32)); await f.click('[data-a=key]'); await f.waitForSelector('.hero'); await p.waitForTimeout(500); await shot(p, 'decouvrir');
assert.ok(await f.evaluate(() => document.fonts.check('16px Manrope') && [...document.fonts].some((x) => x.status === 'loaded')));
await go('serie/5'); await f.click('[data-a=follow]'); await f.waitForSelector('.suivi:text("Suivie")');
await f.click('[data-a=ftab][data-v=eps]'); await f.click('.check[data-s="1"][data-e="3"]'); await f.click('text=Cocher aussi les 2 précédents'); await f.click('text=À leur date de diffusion'); await p.waitForTimeout(400); await shot(p, 'serie');
const state = async (u) => (await app('/api/state', {}, u)).json();
assert.equal((await state()).watches.length, 3); assert.equal((await state(B)).watches.length, 0); assert.equal((await state(B)).hasKey, true);

// casting : la carte à glisser suit une personne, puis l'annulation l'enlève
await go('decouvrir'); await f.click('[data-a=disc][data-v=p]'); await f.click('.fleche.oui'); await p.waitForTimeout(1700); assert.equal((await state()).stars[0].name, 'Vedette 1'); await shot(p, 'visages'); await f.click('[data-a=deckundo]'); await p.waitForTimeout(600); assert.equal((await state()).stars.length, 0); await f.click('[data-a=disc][data-v=s]');

// lecteur : adresse affichée, puis lecture Plex
await go('lecteurs'); await f.click('[data-a=synew]'); await f.waitForSelector('#syurl'); const hook = await f.inputValue('#syurl'); assert.match(hook, /^http:\/\/homeassistant\.local:9377\/hook\/[0-9a-f]{48}$/); await f.click('[data-a=sycopy]'); await shot(p, 'lecteurs');
const plex = async () => { const d = new FormData(); d.set('payload', JSON.stringify({ event: 'media.scrobble', Account: { title: 'Salon' }, Metadata: { type: 'episode', grandparentTitle: 'Vertige', parentIndex: 1, index: 6, Guid: [{ id: 'tvdb://9001' }] } })); return (await fetch('http://127.0.0.1:8377' + new URL(hook).pathname, { method: 'POST', body: d })).status; };
assert.equal(await plex(), 204); assert.equal((await state()).watches.length, 3);
await f.click('[data-a=syretry]'); await f.click('text=Oui, c’est moi'); await p.waitForTimeout(400); assert.equal((await state()).watches.length, 4);

// IA extérieure
await go('connexion'); await f.click('[data-a=iakey]'); await f.waitForSelector('#iaurl'); const mcp = new URL(await f.inputValue('#iaurl')).pathname; await shot(p, 'connexion');
const rpc = async (method, params) => (await lan(mcp, { jsonrpc: '2.0', id: 1, method, params })).json();
assert.equal((await rpc('tools/list')).result.tools.length, 14);
assert.match((await rpc('tools/call', { name: 'a_voir', arguments: {} })).result.content[0].text, /S01E04/);
await f.click('[data-a=iakey][data-v=off]'); await p.waitForTimeout(300); assert.equal((await lan(mcp, {})).status, 404);

// assistant
await go('assistant'); await f.fill('#iaq', 'Que regarder ?'); await f.press('#iaq', 'Enter'); await f.waitForSelector('text=Regarde Vertige.'); assert.equal(await f.locator('text=bla').count(), 0); await shot(p, 'assistant');

// chaque page s'ouvre, et rien ne part vers un site inattendu
for (const x of ['series', 'films', 'activite', 'profil', 'bilan', 'notifications', 'personne/1', 'reglages']) { await go(x); await shot(p, x.replace('/', '-')); assert.ok((await f.textContent('#main')).length > 20, x); }

// bilan de l'année : les trois images sont dessinées et s'enregistrent
await go('bilan'); for (const k of ['annee', 'titres', 'genres']) await f.waitForSelector(`[data-vue=${k}] canvas`); { const [d] = await Promise.all([p.waitForEvent('download'), f.click('[data-a=bilsave][data-v=annee]')]); assert.match(d.suggestedFilename(), /^popcorn-cine-\d{4}-annee\.png$/); if (SHOTS) await d.saveAs(SHOTS + '/bilan-annee.png'); }

// neige d'hiver : tombe et s'entasse en saison, se coupe dans Réglages
{ const on = await f.evaluate(() => hiver()); await go('series'); await p.waitForTimeout(3000); assert.equal(await f.locator('#neige').count(), on ? 1 : 0); if (on) assert.ok(await f.locator('.tas').count()); await shot(p, 'neige'); if (on) { const q = () => f.evaluate(() => [...document.querySelectorAll('.tas')].reduce((t, c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) t += d[i] > 128; return t; }, 0)), plein = await q(); await f.evaluate(async () => { for (const x of [20, -20, 20, -20]) { const e = new Event('devicemotion'); e.acceleration = { x, y: 1, z: 0 }; dispatchEvent(e); await new Promise((r) => setTimeout(r, 60)); } }); assert.ok(await q() < plein * .5, 'secousse'); } await go('reglages'); await f.click('[data-a=neige]'); assert.equal(await f.locator('#neige,.tas').count(), 0); await f.click('[data-a=neige]'); await p.waitForTimeout(200); assert.equal(await f.locator('#neige').count(), on ? 1 : 0); }

// notifications sur le téléphone : réglées dans Réglages, gardées, essai envoyé
await go('reglages'); await f.click('a[href="#/telephone"]'); await f.click('[data-v=on]'); await f.waitForSelector('[data-v="to:mobile_app_telephone_d_ana"][aria-checked=true]'); await f.click('[data-v=eve]'); await f.selectOption('#phhour', '18'); await f.click('[data-a=phtest]'); await f.waitForSelector('text=Essai envoyé'); await p.waitForTimeout(400); if (!IMAGE) assert.match(said.join(''), /Le bouton « Vu » fonctionne/); await shot(p, 'telephone');
// mes plateformes : choix gardé par le serveur, films de la liste relus tout seuls
{ await send('/api/ops', [['track', 'f8', 'on', 0, '2026-01-01T00:00:00Z']]); await f.click('[data-a=xplats]'); await f.click('.dialog .pill:has-text("Netflix")'); await shot(p, 'plateformes'); await f.click('.dialog [data-a=close].y'); await p.waitForTimeout(1500); assert.deepEqual((await (await app('/api/offers')).json()).plats, [['1', 'Netflix']]); assert.equal((await (await app('/api/offers', {}, B)).json()).plats, null); assert.match(await f.textContent('[data-v=plats]'), /arrive sur Netflix/); assert.equal((await send('/api/offers', { plats: 'x' })).status, 400);
  if (!IMAGE) { const { DatabaseSync } = await import('node:sqlite'), { readdirSync } = await import('node:fs'), d = new DatabaseSync(data + '/' + readdirSync(data).find((x) => /\.(db|sqlite)$/.test(x)), { readOnly: true }); assert.equal(d.prepare("SELECT l->>'1' AS l FROM offers WHERE id='f8' AND reg='FR' AND day<>''").get()?.l.slice(0, 4), '["",'); d.close(); } }
await go('reglages'); await f.click('a[href="#/carte"]'); await f.click('[data-a=caset]'); await f.waitForSelector('text=Ajouter la carte'); await shot(p, 'carte'); if (!IMAGE) { assert.match(said.join(''), /capteur sensor\.popcorn_cine_\w+ \d/); assert.match(said.join(''), /tableau lovelace\/resources\/create/); } assert.equal((await (await app('/api/carte', {}, B)).json()).on, false);
{ const v = await (await app('/api/phone')).json(); assert.deepEqual([v.on, v.eve, v.hour, v.to], [true, true, 18, ['mobile_app_telephone_d_ana']]); assert.equal((await (await app('/api/phone', {}, B)).json()).on, false); assert.equal((await send('/api/phone', { do: 'x' })).status, 400); }

// un autre compte dans le même navigateur ne voit rien du premier
user = B; const [p2, f2] = await visit(c1); await p2.waitForTimeout(500); await f2.evaluate(() => { location.hash = '#/series'; }); await p2.waitForTimeout(400); assert.match(await f2.textContent('#main'), /Rien ici/); await p2.close(); user = A;

// import TV Time : des fichiers CSV inventés, dans un compte vide
user = 'd'.repeat(32); { const c4 = await ctx(390, 844), [q, e] = await visit(c4); await e.evaluate(() => { location.hash = '#/series'; }); await e.click('text=Importe ton suivi');
  await e.setInputFiles('#import', [{ name: 'tracking-prod-records-v2.csv', mimeType: 'text/csv', buffer: Buffer.from('key,s_id,series_name,s_no,ep_no,ep_id,created_at,is_followed\nuser-series-1,0,Sel et Fer,,,,2021-01-01 08:00:00,true\nwatch-episode-1,0,Sel et Fer,1,2,0,2021-02-03 20:15:00,\n') }]);
  await e.waitForSelector('#imp >> text=/Import terminé : 1 séries, 1 épisodes/'); const v = await state(user); assert.deepEqual(v.watches.map((w) => w.slice(1)), [['s3', 1, 2, '2021-02-03T20:15:00.000Z']]); await shot(q, 'tvtime');
  // exporter puis réimporter ses données, images de profil comprises
  const pic = '/9j/' + 'AbCd'.repeat(3e3); await send('/api/pic', { slot: 'avatar', data: pic }, user); await e.evaluate(() => pull()); await q.waitForTimeout(500); const [dl] = await Promise.all([q.waitForEvent('download'), e.click('[data-a=export]')]); await dl.saveAs(data + '/export.json'); const x = JSON.parse(readFileSync(data + '/export.json', 'utf8')); assert.equal(x.pics.avatar, pic); assert.equal(x.watches.length, 1);
  await send('/api/ops', [['unwatch', v.watches.map((w) => w[0])]], user); await e.evaluate(() => pull()); await e.setInputFiles('#import', data + '/export.json'); await e.waitForSelector('#imp >> text=/Import terminé/'); await q.waitForTimeout(500); assert.equal((await state(user)).watches.length, 1); await c4.close(); } user = A;

// les comptes de la maison peuvent se suivre, sans invitation par e-mail
{ const headers = { 'content-type': 'application/json' }, ops = (u, name) => app('/api/ops', { method: 'POST', headers, body: JSON.stringify([['name', name]]) }, u), people = async (u, body) => (await app('/api/people', body && { method: 'POST', headers, body: JSON.stringify(body) }, u)).json();
  await ops(A, 'Ana'); await ops(B, 'Bo'); await people(A); await people(B, { do: 'show', show: 'v' }); const seen = await people(A), bo = seen.people.find((x) => x.name === 'Bo'); assert.ok(bo); assert.equal(seen.guests, undefined); assert.equal((await people(A, { do: 'follow', id: bo.id, on: true })).people[0].follow, true); assert.ok((await people(A, { do: 'invite', email: 'a@b.fr' })).error);
  await go('cercle'); await p.waitForTimeout(600); const t = await f.textContent('#main'); assert.ok(!/Inviter|e-mail|Se déconnecter/.test(t)); await shot(p, 'cercle'); await f.evaluate(() => people()); await go('communaute'); await p.waitForTimeout(500); assert.match(await f.textContent('#main'), /Podium/); assert.match(await f.textContent('#main'), /Ne montre pas ses statistiques/); await shot(p, 'proches'); }
// conseiller un titre à un autre compte de la maison
{ const headers = { 'content-type': 'application/json' }, box = async (u) => (await (await app('/api/people', {}, u)).json()); await f.evaluate(() => pull()); await go('film/6'); await p.waitForTimeout(500); if (await f.locator('[data-avis]').count()) { await f.click('[data-a=peavis][data-v=s]'); await p.waitForTimeout(300); } await f.click('.conseil'); await f.waitForSelector('#renote'); if (await f.getAttribute('.destin', 'aria-pressed') !== 'true') await f.click('.destin'); await f.fill('#renote', 'À voir !'); await shot(p, 'conseil'); await f.click('[data-a=resend]'); await p.waitForTimeout(600); assert.equal(await f.locator('.dialog').count(), 0);
  const l = (await box(B)).recos; assert.deepEqual(l.map((x) => [x.name, x.title, x.note]), [['Ana', 'f6', 'À voir !']]); assert.equal((await box(A)).recos.length, 0); await app('/api/people', { method: 'POST', headers, body: JSON.stringify({ do: 'recodone', id: l[0].id, title: 'f6' }) }, B); assert.equal((await box(B)).recos.length, 0); }
// réagir à un épisode : caché à l'autre compte tant qu'il ne l'a pas vu
{ const at = new Date().toISOString(), op = (u, l) => send('/api/ops', l, u), json = async (x) => (await x).json(), ana = (await json(app('/api/people', {}, B))).people.find((x) => x.name === 'Ana');
  await op(A, [['watch', [['reagir-a', 's8', 1, 1, at]]]]); await send('/api/people', { do: 'follow', id: ana.id, on: true }, B); await f.evaluate(() => pull()); await go('serie/8'); await f.click('[data-a=ftab][data-v=eps]'); await f.click('.ep [data-a=ep][data-s="1"][data-e="1"]'); await f.click('[data-a=remoji][data-v="😱"]'); await f.waitForSelector('[data-v="😱"][aria-pressed=true]'); await f.fill('#remot', 'Quelle fin !'); await f.click('[data-a=remot]'); await f.waitForSelector('text=Réaction envoyée'); await shot(p, 'reaction'); await f.click('.dialog [data-a=close]');
  assert.deepEqual(await json(app('/api/people/reacts/s8', {}, B)), { mine: {}, seen: {}, hidden: { 1.1: 1 } }); await op(B, [['watch', [['reagir-b', 's8', 1, 1, at]]]]); const l = (await json(app('/api/people/reacts/s8', {}, B))).seen['1.1']; assert.deepEqual(l.map((x) => [x.name, x.emoji, x.text]), [['Ana', '😱', 'Quelle fin !']]); await op(A, [['unwatch', ['reagir-a']]]); await op(B, [['unwatch', ['reagir-b']]]); await f.evaluate(() => pull()); }
// soirée à deux entre deux comptes de la maison : proposée ici, acceptée par l'autre, film en commun annoncé
{ await go('soiree'); await f.waitForSelector('#dugenre'); if (await f.getAttribute('.destin:has-text("Bo")', 'aria-pressed') !== 'true') await f.click('.destin:has-text("Bo")'); await shot(p, 'soiree'); await f.click('[data-a=dunew]'); await f.waitForSelector('#swipe'); const x = (await (await app('/api/people', {}, B)).json()).duos[0]; assert.deepEqual([x.name, x.st, x.own], ['Ana', 'new', false]);
  const v = await (await app('/api/duo/' + x.id, {}, B)).json(), id = v.films[0][0]; assert.equal((await send('/api/duo', { do: 'vote', id: x.id, votes: { [id]: 1 } }, B)).status, 200); await f.click('.fleche[data-v="1"]'); await f.waitForSelector('.dialog .duo'); await shot(p, 'soiree-trouve'); await f.click('.dialog [data-a=dupick]'); await f.waitForSelector('.soir'); assert.equal((await (await app('/api/duo/' + x.id, {}, B)).json()).pick, id);
  assert.equal((await app('/api/duo/' + x.id, {}, 'c'.repeat(32))).status, 404); await f.click('[data-a=duend]'); await f.click('[data-a=duover]'); await p.waitForTimeout(500); assert.equal((await app('/api/duo/' + x.id, {}, B)).status, 404); }

// téléphone
const c2 = await ctx(390, 844), [m, g] = await visit(c2); await m.waitForTimeout(500);
for (const x of ['series', 'serie/5', 'decouvrir', 'profil', 'bilan', 'connexion', 'lecteurs', 'synchro', 'cercle', 'communaute', 'casting', 'telephone', 'carte', 'notifications']) { await g.evaluate((h) => { location.hash = h; }, '#/' + x); await m.waitForTimeout(450); const w = await g.evaluate(() => document.documentElement.scrollWidth); assert.ok(w <= 390, x + ' déborde : ' + w); await shot(m, 'm-' + x.replace('/', '-')); }

// en anglais : la langue du navigateur, puis celle choisie dans Réglages ; aucun mot français ne doit rester
user = 'c'.repeat(32); { const c3 = await ctx(1280, 860, 'en-US'), [q, e] = await visit(c3), to = async (h) => { await e.evaluate((x) => { location.hash = x; }, '#/' + h); await q.waitForTimeout(450); };
  assert.equal(await e.evaluate(() => document.documentElement.lang), 'en'); await q.waitForTimeout(1700); assert.match(await e.textContent('.dialog'), /Your statistics are visible/); await shot(q, 'en-avis'); await e.click('text=Hide my statistics'); await q.waitForTimeout(300); await to('serie/5'); await e.click('[data-a=follow]'); await e.waitForSelector('.suivi:text("Following")'); await e.click('[data-a=ftab][data-v=eps]'); await e.click('.check[data-s="1"][data-e="3"]'); await e.click('text=Check off the 2 earlier ones'); await e.click('text=On their air dates'); await q.waitForTimeout(400);
  await to('film/3'); await e.click('[data-a=follow]'); await to('film/2'); await e.click('[data-a=tick]'); await q.waitForTimeout(300);
  const mock = /Drame|Mystère|(Film )?(Le Phare|Ligne de nuit|Orbite basse|Sel et Fer|Vertige|L’Herbier|La Reine|Marais|Cendres)|Actrice \d|Un résumé[^.]*\.|Résumé du film\.|Titre \d-\d|La saga|Français \(France\)|Popcorn Ciné|Séance|Léa Drucker|Timothée|César/g, french = /[àâçéèêëîïôûùœ«»]|(^|[\s(])([ldnscj]|qu)’|\b(le|les|des|du|une|et|ou|dans|avec|pour|ton|tes|pas|est|aucune?|jours?|vu|vus|Films|Séries|sur|il y a)\b| [:;?!]/, left = [];
  for (const x of ['series', 'films', 'activite', 'profil', 'bilan', 'notifications', 'personne/1', 'reglages', 'decouvrir', 'explorer', 'casting', 'serie/5', 'film/2', 'lecteurs', 'connexion', 'synchro', 'cercle', 'communaute', 'assistant', 'telephone', 'carte', 'tri']) { await to(x); if (x === 'telephone') await e.click('[data-v=on]'); if (x === 'carte') { await e.click('[data-a=caset]'); await e.waitForSelector('text=Add the card'); } await q.waitForTimeout(250); await shot(q, 'en-' + x.replace('/', '-')); const t = await e.evaluate(() => [document.body.innerText, ...[...document.querySelectorAll('[aria-label],[placeholder]')].flatMap((n) => [n.getAttribute('aria-label') || '', n.placeholder || ''])].join('\n')); for (const l of t.replace(mock, '').split('\n')) if (french.test(l)) left.push(x + ' : ' + l); }
  assert.deepEqual([...new Set(left)], []); assert.match((await (await app('/api/tmdb/genre/tv/list', {}, user)).text()), /Drama/); assert.equal((await (await send('/api/key', { key: 'x' }, user)).json()).error, 'This key doesn’t look right.');
  // tri des séries oubliées
  assert.equal((await send('/api/ops', [['track', 's77', 'on', false, '2024-01-01T00:00:00Z'], ['meta', 's77', { title: 'Old Show', poster: null, year: '2020', genres: ['Drama'], rt: 50, status: 'Ended', seasons: [[1, [1, 2, 3, 4].map((n) => [n, 'Part ' + n, '2020-01-0' + n, 50])]] }, Date.now()], ['watch', [1, 2, 3].map((n) => ['old' + n, 's77', 1, n, '2024-02-01T00:00:00Z'])]], user)).status, 200); await e.evaluate(() => pull()); await to('series'); await e.click('text=Sort forgotten shows · 1'); await e.waitForSelector('#swipe'); assert.match(await e.textContent('.tri'), /Forgotten shows.*Last one.*Nothing checked off for \d+ years?.*3 episodes watched, \d+ left.*Resume/s); await e.click('.fleche.oui'); await e.waitForSelector('text=All sorted. 1 resumed.'); assert.ok((await state(user)).read.some((k) => /^s77\.9\d{3}-/.test(k)));
  await to('connexion'); await e.click('[data-a=iakey]'); await e.waitForSelector('#iaurl'); const path = new URL(await e.inputValue('#iaurl')).pathname, ask = async (name) => (await (await lan(path, { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: {} } })).json()).result.content[0].text;
  for (const n of ['a_voir', 'a_venir', 'mes_titres', 'historique', 'statistiques']) { const t = (await ask(n)).replace(mock, ''); assert.doesNotMatch(t, french, n + ' ' + t); } assert.equal((await send('/api/lang', { lang: 'xx' }, user)).status, 400);
  await to('reglages'); await e.click('[data-a=lang][data-v=fr]'); await q.waitForTimeout(1500); const e2 = q.frame({ url: /hassio_ingress/ }); assert.equal(await e2.evaluate(() => document.documentElement.lang), 'fr'); assert.match(await (await app('/', { headers: { 'accept-language': 'en-US' } }, user)).text(), /lang="fr"/); await c3.close(); } user = A;

// redémarrage : tout est encore là
await stop(); await start(); assert.equal((await state()).watches.length, 4); assert.equal((await state()).hasKey, true);
// copies automatiques : faites au démarrage, une par compte
for (let i = 0; i < 20 && !(await (await app('/api/copies')).json()).length; i++) await new Promise((ok) => setTimeout(ok, 100));
{ const [c, ...rest] = await (await app('/api/copies')).json(); assert.equal(rest.length, 0); assert.equal(c.views, 4); const v = await (await app('/api/copies/' + c.day)).json(); assert.equal(v.format, 'suivi-1'); assert.deepEqual(v.watches.map((w) => w[0]).sort(), (await state()).watches.map((w) => w[0]).sort()); assert.equal((await app('/api/copies/2001-01-01')).status, 404); }
await br.close(); ha.close(); await stop();
assert.deepEqual(errors, []); assert.deepEqual(outside, []);
console.log('tout est ok'); process.exit(0);
