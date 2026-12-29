// La partie Séance, avec de faux Seerr, Radarr, Sonarr et Plex (mock.mjs) : activation, demande, suivi, télé, suppression, droits.
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/')('playwright');
const here = (f) => fileURLToPath(new URL(f, import.meta.url)), SHOTS = process.env.SHOTS, IN = 18099, OUT = 18377, HA = 18123;
const ENV = { POPCORN_TICK: '1500', POPCORN_INGRESS_IP: '127.0.0.1', SUPERVISOR_TOKEN: 'x', POPCORN_APP_PORT: IN, POPCORN_OPEN_PORT: OUT }, data = mkdtempSync('/tmp/seance-'), IMAGE = process.env.IMAGE; // IMAGE=nom teste l'image Docker
const child = IMAGE ? spawn('docker', ['run', '--rm', '--name', 'popcorn-seance', '--network', 'host', '-v', data + ':/data', '-v', here('./mock.mjs') + ':/mock.mjs', '-e', 'NODE_OPTIONS=--import /mock.mjs', ...Object.entries(ENV).flatMap(([k, v]) => ['-e', `${k}=${v}`]), IMAGE], { stdio: ['ignore', 'pipe', 'inherit'] }) : spawn(process.execPath, ['--import', here('./mock.mjs'), here('../popcorn_cine/app/server.mjs')], { env: { ...process.env, ...ENV, POPCORN_DATA: data }, stdio: ['ignore', 'pipe', 'inherit'] });
let said = ''; child.stdout.on('data', (d) => { said += d; }); process.on('exit', () => { if (IMAGE) try { execFileSync('docker', ['rm', '-f', 'popcorn-seance'], { stdio: 'ignore' }); } catch {} else child.kill('SIGKILL'); });
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), until = async (f, what) => { for (let i = 0; i < 100; i++) { if (await f()) return; await wait(100); } throw new Error('jamais arrivé : ' + what + '\n' + said.slice(-1500)); };
await until(() => fetch(`http://127.0.0.1:${OUT}/`).then(() => true, () => false), 'serveur');
const A = 'a'.repeat(32), B = 'b'.repeat(32);
const call = async (path, body, user = A) => { const r = await fetch(`http://127.0.0.1:${IN}${path}`, { headers: { 'x-remote-user-id': user, ...(body && { 'content-type': 'application/json' }) }, ...(body && { method: 'POST', body: JSON.stringify(body) }) }); return { s: r.status, v: await r.json() }; };
const refus = async (body, re, user) => { const r = await call('/api/seance', body, user); assert.equal(r.s, 400); assert.match(r.v.error, re); };
await call('/api/key', { key: 'a'.repeat(32) });

// éteinte : rien n'est accessible, et seul un administrateur la règle
let e = (await call('/api/seance')).v; assert.equal(e.on, false); assert.equal(e.admin, true);
assert.equal((await call('/api/seance/titres')).s, 400); assert.equal((await call('/api/seance/rien')).s, 400); await refus({ do: 'demander', id: 'f9' }, /pas activée/); await refus({ do: 'reglage', on: true }, /Connecte d’abord/);
await refus({ do: 'service', nom: 'radarr', url: 'radarr.test', key: 'radarr-cle-1234' }, /administrateurs/, B); assert.equal((await call('/api/seance')).v.on, false);

// un compte sur téléphone branche tout depuis l'écran
const ha = http.createServer((q, r) => { const P = '/api/hassio_ingress/jeton'; if (!q.url.startsWith(P)) { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(`<meta name="viewport" content="width=device-width"><body style="margin:0"><iframe src="${P}/" style="border:0;width:100vw;height:100vh;display:block"></iframe>`); } const p = http.request({ host: '127.0.0.1', port: IN, path: q.url.slice(P.length) || '/', method: q.method, headers: { ...q.headers, 'x-remote-user-id': A } }, (w) => { r.writeHead(w.statusCode, w.headers); w.pipe(r); }); p.on('error', () => r.destroy()); q.pipe(p); }).listen(HA);
const br = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] }), errors = [];
const visit = async (w, h, phone) => {
  const c = await br.newContext({ viewport: { width: w, height: h }, locale: 'fr-FR', ...(phone && { isMobile: true, hasTouch: true, deviceScaleFactor: 2 }) });
  await c.route((u) => u.hostname !== '127.0.0.1', async (r) => { const n = [...r.request().url()].reduce((k, x) => (k * 31 + x.charCodeAt(0)) % 360, 7); return r.fulfill({ contentType: 'image/svg+xml', body: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300"><defs><linearGradient id="a" x2="1" y2="1"><stop stop-color="hsl(${n} 60% 45%)"/><stop offset="1" stop-color="hsl(${(n + 60) % 360} 60% 15%)"/></linearGradient></defs><rect width="200" height="300" fill="url(#a)"/></svg>` }); });
  const p = await c.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', (x) => errors.push(x.message)); p.on('console', (m) => { if (m.type() === 'error' && !/status of 400/.test(m.text())) errors.push(m.text()); });
  await p.goto(`http://127.0.0.1:${HA}/popcorn`); const f = p.frame({ url: /hassio/ }) || (await wait(500), p.frame({ url: /hassio/ })); await wait(1700); return [p, f];
};
const [p, f] = await visit(390, 844, true), shot = async (n, full) => { if (!SHOTS) return; await wait(450); await p.screenshot({ path: `${SHOTS}/${n}.png` }); }, to = async (h) => { await f.evaluate((x) => { location.hash = '#/' + x; }, h); await wait(500); };
assert.equal(await f.locator('.sc-a,.seance,#nav a[href="#/seance"]').count(), 0); await to('film/1'); assert.equal(await f.locator('.seance').count(), 0); // éteinte, l'appli est celle d'avant
await to('reglages'); await f.locator('.box.seance').scrollIntoViewIfNeeded(); await shot('01-reglages'); await f.click('text=Activer Séance'); await f.waitForSelector('.sc-grand'); await shot('02-accueil');
await f.click('text=Commencer'); await f.fill('#u-seerr', 'seerr.test/'); await f.fill('#k-seerr', 'mauvaise-cle'); await f.click('[data-a=brtest][data-v=seerr]'); await f.waitForSelector('text=Seerr répond, mais refuse cette clé.'); await shot('03-telechargements');
for (const n of ['seerr', 'radarr', 'sonarr']) { await f.fill('#u-' + n, `http://${n}.test`); await f.fill('#k-' + n, n + '-cle-1234'); await f.click(`[data-a=brtest][data-v=${n}]`); await f.waitForSelector(`[data-a=brouvrir][data-v=${n}]`); } await shot('04-connectes');
await f.click('text=Continuer'); await f.fill('#u-plex', 'http://plex.test'); await f.fill('#k-plex', 'plex-cle-1234'); await f.click('[data-a=brtest]'); await f.waitForSelector('text=Connecté'); await shot('05-video');
await f.click('text=Continuer'); await f.click('.sc-c:has-text("Télé du salon")'); await f.waitForSelector('.sc-c[aria-pressed=true]:has-text("salon")'); assert.equal(await f.locator('.sc-c').count(), 3); assert.match(await f.locator('.sc-c').first().innerText(), /salon/); await shot('06-tele');
await f.click('text=Continuer'); await f.waitForSelector('#pr-f'); await f.selectOption('#pr-f', '4'); await wait(300); await shot('07-qui'); await f.click('text=Terminer'); await shot('08-pret'); await f.click('text=Activer Séance'); await f.waitForSelector('.sc-tete');
await f.waitForSelector('text=57 %').catch(() => {}); await until(() => f.locator('.sc-page .row').count(), 'page Séance'); await shot('09-seance'); assert.ok(await f.locator('.sc-in .rows .billet').count()); await f.click('[data-a=scgrid]'); await f.waitForSelector('.sc-in .grid .card'); await shot('09a-grille'); await f.click('[data-a=scpli][data-v=neufs]'); await until(async () => !await f.locator('.sc-sec:has([data-v=neufs]) .sc-in').count(), 'repliée'); await shot('09d-repliee'); await f.click('[data-a=scpli][data-v=neufs]'); await f.waitForSelector('.sc-in .grid .card'); await wait(350); await f.click('[data-a=scgrid]');
assert.equal(await f.locator('#nav.sc a:visible').count(), 6); assert.equal(await f.locator('#nav a[href="#/films"]').count(), 0); await f.click('#nav a[href="#/seance/demandes"]'); await f.waitForSelector('.sc-tete:has-text("Demandes")'); await shot('09b-demandes');
await f.click('.entete .sc-cine'); await f.waitForSelector('#nav:not(.sc) a[href="#/films"]'); await shot('09c-cine'); await f.click('.entete .raccourci[href="#/seance"]'); await f.waitForSelector('#nav.sc'); // aller et retour entre les deux
e = (await call('/api/seance')).v; assert.equal(e.on, true); assert.equal(e.profils.f, 4); assert.doesNotMatch(JSON.stringify(e), /cle-1234/); // jamais une clé
const eB = (await call('/api/seance', undefined, B)).v; assert.equal(eB.peut, true); assert.doesNotMatch(JSON.stringify(eB), /\.test/);
await refus({ do: 'service', nom: 'radarr', url: 'http://ailleurs.test' }, /Colle la clé/); // la clé gardée ne part pas vers une autre adresse

// états
const T = (await call('/api/seance/titres')).v.titres; assert.deepEqual(['f1', 'f2', 'f3', 'f4', 'f5', 's5', 's2', 's3', 's8'].map((k) => T[k].st), ['nas', 'nas', 'attend', 'cherche', 'dl', 'partiel', 'nas', 'dl', 'demande']); assert.equal(T.f5.pct, 43); assert.match(T.f1.t, /^Film/); assert.equal(T.f2.q, '4K');
await f.click('#nav a[href="#/seance/nas"]'); await f.waitForSelector('.sc-page .rows .billet'); await wait(600); await shot('10-nas'); await f.click('[data-a=scgrid]'); await f.waitForSelector('.sc-page .grid .card'); await f.click('[data-a=scgrid]'); await f.fill('#scq', 'zzz'); await f.waitForSelector('text=Aucun titre.'); await f.fill('#scq', ''); await wait(400);
await f.click('#nav a[href="#/seance/disque"]'); await f.waitForSelector('.sc-d'); assert.match(await f.innerText('.sc-d'), /1\s?240 Go libres/); assert.equal(await f.locator('.sc-d').count(), 1);

// fiches : lire sur la télé, demander un film, une saison
await to('film/1'); await f.waitForSelector('.sc-f'); await shot('11-film-nas'); await f.click('.sc-f .souche'); await until(() => /télé androidtv.*Fmetadata%2F501/.test(said), 'lecture'); await until(() => /keyevent 23/.test(said), 'touche OK');
await call('/api/seance', { do: 'reglage', tv: 'media_player.plex_tele' }); await refus({ do: 'lancer', id: 'f1' }, /Plex est fermé sur la télé/); assert.doesNotMatch(said, /play_media/); await call('/api/seance', { do: 'reglage', tv: 'media_player.tele' }); // lecteur absent : le dire, ne rien envoyer
await to('film/9'); await f.waitForSelector('text=Pas sur le NAS'); await shot('12-film-absent'); await f.click('.sc-f .souche'); await f.waitForSelector('#scprof'); assert.equal(await f.inputValue('#scprof'), '4'); await shot('13-demander'); await f.click('[data-a=scsend]'); await until(() => said.includes('maison seerr POST /api/v1/request {"mediaType":"movie","mediaId":9,"serverId":7,"profileId":4}'), 'demande'); await f.waitForSelector('.sc-f >> text=Demandé');
await refus({ do: 'demander', id: 'f9' }, /déjà demandé/);
await to('serie/5'); await f.click('[data-a=follow]'); await f.waitForSelector('.sc-f >> text=En partie sur le NAS'); await wait(700); await shot('14-serie'); await f.click('[data-a=ftab][data-v=eps]'); await f.waitForSelector('.sc-s'); await shot('15-episodes');
await f.click('.ep .go'); await f.waitForSelector('.dialog >> text=Regarder sur la télé'); await shot('16-episode'); await f.click('[data-a=close]');
await f.click('.saisons [data-v="2"]'); await f.click('.sc-s .btn'); await f.waitForSelector('[data-a=scsais]'); assert.equal(await f.locator('[data-a=scsais][aria-pressed=true]').count(), 1); await shot('17-saisons'); await f.click('[data-a=close]');
await to('series'); await wait(1200); await f.waitForSelector('.row .sc-e.la'); await shot('18-a-voir');
await to('decouvrir'); await f.waitForSelector('.poster .sc-a'); await shot('19-decouvrir');
await to('explorer'); await wait(500); await shot('20-explorer');

// « Tu les attends » : les séries dans Séries, les films dans Films
await f.evaluate(async () => { for (const id of ['f3', 's5', 's2']) await needMeta(id); commit([['list', 'attendus', 'Titres attendus', ['f3', 's5', 's2'].map(mine)], ...['f3', 's5', 's2'].flatMap((id) => ensure(id))]); }); await wait(500);
await to('decouvrir'); for (const v of ['s', 'f']) { await f.click(`[data-a=disc][data-v=${v}]`); await wait(700); const l = await f.locator('.compte').evaluateAll((x) => x.map((y) => y.getAttribute('href') + ' ' + y.offsetHeight)); assert.ok(l.every((y) => y.startsWith(v === 's' ? '#/serie' : '#/film') && +y.split(' ')[1] < 66), v + ' ' + l); assert.ok(l.length, v + ' vide ' + await f.evaluate(() => JSON.stringify([S.lists.attendus?.items.map((x) => x.id), ['f3', 's5', 's2'].map((i) => [S.tracks[i]?.st, meta(i)?.date, meta(i)?.status, attendable(i)]), U.disc, location.hash]))); await shot('47-attends-' + v); } await f.click('[data-a=disc][data-v=s]'); await f.evaluate(() => commit([['unlist', 'attendus'], trackOp('f3', { st: 'off' }), trackOp('s2', { st: 'off' })])); await wait(300);

// une série demandée : ses saisons annoncées sont suivies à la minute suivante
assert.equal((await call('/api/seance', { do: 'demander', id: 's7', sais: [1] })).s, 200); await until(() => /maison sonarr PUT \/api\/v3\/series\/9 .*"monitorNewItems":"all"/.test(said), 'saisons annoncées');
await call('/api/seance', { do: 'chercher', id: 's5', s: 2, e: 1 }); await until(() => /EpisodeSearch/.test(said), 'recherche d’un épisode'); assert.match(said, /episode\/monitor \{"episodeIds":\[1201\],"monitored":true\}/);
assert.deepEqual((await call('/api/seance/prets?l=s5.1.3,s5.2.1,s99.1.1')).v, ['s5.1.3']);

// gestes : à droite coche, à gauche demande confirmation avant de supprimer ; fermer la question remet le ticket
const tire = async (sel, dx, nom) => { await f.locator(sel).first().evaluate((x) => x.scrollIntoView({ block: 'center' })); await wait(300); const b = await f.locator(sel).first().boundingBox(), y = b.y + b.height / 2, x = dx > 0 ? b.x + 60 : b.x + b.width - 90; await p.mouse.move(x, y); await p.mouse.down(); for (let i = 1; i <= 10; i++) { await p.mouse.move(x + dx * i / 10, y); await wait(16); } if (nom) { await shot(nom); } await p.mouse.up(); };
await to('seance/nas'); await f.waitForSelector('.rows [data-oter=f1]'); await tire('[data-oter=f1]', 130, '40-droite'); await f.waitForSelector('[data-oter=f1].fini'); await shot('41-vu'); assert.ok((await call('/api/state')).s);
await tire('[data-oter=f2]', -190, '42-gauche'); await f.waitForSelector('text=Supprimer du NAS ?'); await shot('43-question'); assert.doesNotMatch(said, /DELETE/); await f.click('[data-a=close]'); await wait(500); assert.equal(await f.locator('.plie').count(), 0); assert.equal(await f.locator('[data-oter=f2]').count(), 1); assert.doesNotMatch(said, /DELETE/);
// choisir la version : liste, filtres, version écartée signalée, téléchargement ; remplacer un fichier reste réservé aux administrateurs
await refus({ do: 'version', id: 'f4', i: 0 }, /trop attendu/); await to('film/4'); await f.click('.sc-f .go'); await f.click('[data-a=scver]'); await f.waitForSelector('.sc-w'); await shot('48-versions-attente'); await f.waitForSelector('.sc-v'); assert.equal(await f.locator('.sc-v').count(), 7); await shot('49-versions'); assert.match(await f.locator('.sc-v').first().innerText(), /VFF\.1080p\.WEB-DL/); assert.equal(await f.locator('.sc-v .top').count(), 1); { const n = (await call('/api/seance/versions?id=f4')).v.l, g = (t) => n.find((x) => x.t.includes(t)).note; assert.ok(g('LOURD') < 6 && g('AAA') > 7.5 && g('NEUF') > g('AAA') && g('AAA') > g('BBB'), JSON.stringify(n.map((x) => x.note))); } await f.selectOption('#scvt', 'taille'); assert.match(await f.locator('.sc-v').nth(1).innerText(), /BBB/); await f.selectOption('#scvt', 'note');
assert.match(await f.locator('.sc-v').last().innerText(), /4K[\s\S]*Hors de la qualité choisie/); assert.doesNotMatch(JSON.stringify((await call('/api/seance/versions?id=f4')).v), /guid|g-casse/);
await f.click('[data-a=scvfr]'); assert.equal(await f.locator('.sc-v').count(), 5); await f.click('[data-a=scvq][data-v="720p"]'); assert.equal(await f.locator('.sc-v').count(), 1); await f.click('[data-a=scvq][data-v=""]');
await f.click('.sc-v:has-text("CASSE")'); await f.click('[data-a=scvok]'); await f.waitForSelector('text=Essaies-en une autre'); await f.click('.sc-v:has-text("AAA")'); await shot('50-version-choisie'); await f.click('[data-a=scvok]'); await until(() => said.includes('maison radarr POST /api/v3/release {"guid":"g1","indexerId":3}'), 'version choisie'); await f.waitForSelector('.dialog', { state: 'detached' });
await refus({ do: 'version', id: 'f4', i: 0 }, /trop attendu/); assert.equal((await call('/api/seance/versions?id=f5')).s, 400);
await call('/api/seance/versions?id=f1', undefined, B); await wait(1700); assert.equal((await call('/api/seance/versions?id=f1', undefined, B)).v.la, true); await refus({ do: 'version', id: 'f1', i: 0 }, /administrateurs/, B);
await to('serie/5'); await f.click('[data-a=ftab][data-v=eps]'); await f.click('.saisons [data-v="2"]'); await f.click('.sc-s [data-a=scver]'); await f.waitForSelector('.sc-v'); await f.click('.sc-v'); await f.click('[data-a=scvok]'); await until(() => said.includes('maison sonarr POST /api/v3/release'), 'saison choisie'); await f.waitForSelector('.dialog', { state: 'detached' });
await f.click('.ep .go'); await f.click('.dialog [data-a=scver]'); await f.waitForSelector('.sc-v'); await shot('51-version-episode'); await f.click('[data-a=close]'); await to('seance/nas'); await f.waitForSelector('[data-oter=f2]'); await wait(400);
await tire('[data-oter=f2]', -190); await f.click('[data-a=oterok]'); await until(() => /radarr DELETE \/api\/v3\/movie\/2\?deleteFiles=true/.test(said), 'glisser pour supprimer'); await until(async () => !await f.locator('[data-oter=f2]').count(), 'ticket parti');
await to('seance'); await tire('[data-oter=f5]', -190); await f.click('text=Annuler le téléchargement'); await until(() => /radarr DELETE \/api\/v3\/queue\/bulk\S* \{"ids":\[55\]\}/.test(said), 'téléchargement annulé'); await until(async () => !await f.locator('[data-oter=f5]').count(), 'téléchargement parti');
await to('seance/demandes'); await tire('[data-oter=f4]', -190); await f.click('text=Retirer la demande'); await until(() => /radarr DELETE \/api\/v3\/movie\/4\?deleteFiles=false/.test(said), 'demande retirée');
await to('serie/5'); await f.click('[data-a=ftab][data-v=eps]'); await f.click('.saisons [data-v="1"]'); await f.waitForSelector('.ep[data-q=nas]'); await wait(900); await tire('.ep[data-q=nas]', -190, '44-episode'); await f.waitForSelector('text=Le fichier de cet épisode'); await f.click('[data-a=oterok]'); await until(() => /sonarr DELETE \/api\/v3\/episodefile\/\d+/.test(said), 'épisode supprimé'); await wait(600); assert.equal(await f.locator('.plie').count(), 0);
await tire('.ep[data-q=nas]', 130); await f.waitForSelector('.ep.vu'); await wait(1200);
await to('activite'); await tire('[data-q=vu]', -190); await f.waitForSelector('text=Retirer ce'); await f.click('[data-a=oterok]'); await wait(900); await to('series'); await wait(400); if (await f.locator('[data-q=suivi]').count()) { await tire('[data-q=suivi]', -190); await f.waitForSelector('text=Enlever de ton suivi ?'); await shot('45-suivi'); await f.click('[data-a=close]'); await wait(500); }
// neige : le logo de Séance et le téléphone secoué font tomber les tas
if (await f.evaluate(() => hiver())) {
  await to('seance'); const tas = () => f.evaluate(() => [...document.querySelectorAll('.tas')].reduce((t, c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) t += d[i] > 128; return t; }, 0));
  await wait(900); let q = await tas(); assert.ok(q > 300, 'tas ' + q); await f.click('.sc-logo'); assert.ok(await tas() < q / 3, 'logo'); await shot('46-neige');
  await to('seance/nas'); await wait(6000); q = await tas(); assert.ok(q > 100, 'tas ' + q); await f.evaluate(() => { for (let i = 0; i < 6; i++) { const e = new Event('devicemotion'); e.acceleration = { x: i % 2 ? 20 : -20, y: 0, z: 0 }; dispatchEvent(e); } }); assert.ok(await tas() < q / 3, 'secousse');
  await to('reglages'); assert.match(await f.evaluate(() => neige.capteur()), /^Agite ton/); await f.waitForSelector('text=Agite ton téléphone', { state: 'attached' }); await to('seance/nas'); await wait(6000); q = await tas(); // sans gyroscope, la pesanteur est retirée
  await f.evaluate(() => { for (let i = 0; i < 9; i++) { const e = new Event('devicemotion'); e.acceleration = null; e.accelerationIncludingGravity = { x: i ? i % 2 ? 22 : -22 : 0, y: 0, z: 9.8 }; dispatchEvent(e); } }); assert.ok(await tas() < q / 3, 'secousse sans gyroscope');
}
const avant = said.length;

// supprimer : confirmation, réservé aux administrateurs, puis de nouveau demandable
await refus({ do: 'supprimer', id: 'f6' }, /administrateurs/, B); await refus({ do: 'annuler', id: 'f5' }, /administrateurs/, B); await refus({ do: 'retirer', id: 'f9' }, /administrateurs/, B); assert.doesNotMatch(said.slice(avant), /DELETE/);
await to('film/6'); await f.click('.sc-f .go'); await f.click('text=Supprimer du NAS'); await f.waitForSelector('text=Supprimer du NAS ?'); await shot('21-supprimer'); assert.doesNotMatch(said.slice(avant), /DELETE/); await f.click('[data-a=scdelok]'); await until(() => /radarr DELETE \/api\/v3\/movie\/6\?deleteFiles=true/.test(said), 'suppression'); await f.waitForSelector('.sc-f >> text=Pas sur le NAS'); assert.equal((await call('/api/state')).s, 200);
await call('/api/seance', { do: 'supprimer', id: 's2', s: 1 }); await until(() => /PUT \/api\/v3\/series\/2 .*DELETE \/api\/v3\/episodefile\/bulk \{"episodeFileIds":\[11\]\}/s.test(said), 'suppression d’une saison');
await call('/api/seance', { do: 'reglage', qui: 'admins' }); await refus({ do: 'demander', id: 'f8' }, /administrateurs/, B); assert.equal((await call('/api/seance', undefined, B)).v.peut, false);

if (SHOTS) { const [q, g] = await visit(1280, 860); for (const [h, n] of [['seance', '30-pc-seance'], ['branchement', '33-pc-reglages'], ['serie/5', '31-pc-serie'], ['decouvrir', '32-pc-decouvrir']]) { await g.evaluate((x) => { location.hash = '#/' + x; }, h); await wait(1500); await q.screenshot({ path: `${SHOTS}/${n}.png` }); } }
// désactivée : tout disparaît, les réglages restent
await to('branchement'); await f.click('text=Désactiver Séance'); await f.waitForSelector('text=Tout est branché'); assert.equal(await f.locator('#nav a[href="#/seance"]').count(), 0); await to('film/1'); assert.equal(await f.locator('.sc-f').count(), 0);
assert.deepEqual(errors, []); await br.close(); ha.close(); console.log('Séance : ok'); process.exit(0);
