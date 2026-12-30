// Popcorn Ciné pour Home Assistant : sert l'appli par l'ingress et garde tout dans /data.
import { createHash } from 'node:crypto';
import http from 'node:http';
import https from 'node:https';
import dns from 'node:dns';
import { BlockList, isIPv6 } from 'node:net';
import { readFileSync, existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';
import { DatabaseSync } from 'node:sqlite';

// chaque fichier porte sa version dans son adresse : après une mise à jour, le navigateur ne mélange jamais l'ancien et le nouveau
const version = (t) => createHash('sha256').update(t).digest('hex').slice(0, 10), iconVersion = version(readFileSync(new URL('./src/worker.js', import.meta.url)));
const text = (url) => {
  const t = readFileSync(fileURLToPath(url), 'utf8').replace(/icon\.svg|logo\.png/g, '$&?v=' + iconVersion); if (!url.endsWith('/index.html.txt')) return t;
  return t.replace(/(href|src)="([\w-]+\.(?:css|js))"/g, (_, k, f) => `${k}="${f}?v=${version(text(new URL(f + '.txt', url).href))}"`);
};
registerHooks({ load: (url, context, next) => url.endsWith('.txt') ? { format: 'module', shortCircuit: true, source: `export default ${JSON.stringify(text(url))}` } : next(url, context) });
const APPS = { fr: await import('./src/worker.js'), en: await import('./en/worker.js') };
const { pairing } = await import('./pairing.mjs');
const { cards } = await import('./cards.mjs');
const { copiesTick } = await import('./src/copies.js');
const here = (f) => fileURLToPath(new URL(f, import.meta.url));

const DATA = process.env.POPCORN_DATA || '/data';
const INGRESS = process.env.POPCORN_INGRESS_IP || '172.30.32.2'; // seule adresse autorisée à ouvrir l'appli
const [APP_PORT, OPEN_PORT] = [Number(process.env.POPCORN_APP_PORT || 8099), Number(process.env.POPCORN_OPEN_PORT || 8377)];

// base de données, avec la même interface que Cloudflare D1
const db = new DatabaseSync(DATA + '/popcorn.db');
db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA busy_timeout=5000');
db.exec(readFileSync(here('./schema.sql'), 'utf8'));
const seen = db.prepare('PRAGMA user_version').get().user_version, note = (t, key, from) => db.exec(`INSERT OR IGNORE INTO changes (user,t,k,n,at) SELECT user,'${t}',${key},(SELECT coalesce(max(n),0) FROM changes)+row_number() OVER (),0 FROM ${from}`);
if (seen < 2) { // ce qui a été enregistré avant l'arrivée de la synchro (1), puis de celle des images (2), est noté une fois
  db.exec('BEGIN');
  if (seen < 1) for (const [t, table, key] of [['t', 'tracks', 'id'], ['w', 'watches', 'uid'], ['r', 'ratings', 'key'], ['l', 'lists', 'id'], ['k', 'skips', 'id']]) note(t, key, table);
  note('p', 'substr(key,6)', "settings WHERE key IN ('picv:banner','picv:avatar') AND value<>''");
  db.exec('PRAGMA user_version=2; COMMIT');
}
const ready = new Map(), prepared = (sql) => { let s = ready.get(sql); if (!s) { if (ready.size > 300) ready.clear(); ready.set(sql, s = db.prepare(sql)); } return s; };
const statement = (sql, v = []) => {
  const now = () => ({ results: prepared(sql).all(...v) });
  return { bind: (...x) => statement(sql, x), now, run: async () => now(), all: async () => now(), first: async (c) => { const r = prepared(sql).get(...v); return r ? c ? r[c] : r : null; } };
};
const DB = {
  prepare: (sql) => statement(sql),
  batch: async (list) => { db.exec('BEGIN IMMEDIATE'); try { const out = list.map((s) => s.now()); db.exec('COMMIT'); return out; } catch (e) { db.exec('ROLLBACK'); throw e; } },
};

// Images choisies par lien : jamais une adresse du réseau de la maison, même cachée derrière un nom de domaine.
const inner = new BlockList();
for (const [a, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3]]) inner.addSubnet(a, n, 'ipv4');
for (const [a, n] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16]]) inner.addSubnet(a, n, 'ipv6');
const world = new BlockList(); world.addSubnet('2000::', 3, 'ipv6');
export const isPublic = (ip) => isIPv6(ip) ? world.check(ip, 'ipv6') && !inner.check(ip, 'ipv6') : !inner.check(ip, 'ipv4');
const lookup = (host, options, done) => dns.lookup(host, { ...options, all: true }, (e, list) => {
  if (e) return done(e);
  if (!list.length || !list.every((x) => isPublic(x.address))) return done(new Error('adresse interne refusée'));
  return options.all ? done(null, list) : done(null, list[0].address, list[0].family);
});
const fetchPublic = (href, { headers, signal }) => new Promise((ok, no) => {
  https.get(href, { headers, signal, lookup }, (r) => { const h = new Headers(); for (const k of ['content-type', 'content-length', 'location']) if (r.headers[k]) h.set(k, r.headers[k]); const bare = [204, 205, 304].includes(r.statusCode); if (bare) r.resume(); ok(new Response(bare ? null : Readable.toWeb(r), { status: Math.max(200, r.statusCode), headers: h })); }).on('error', no);
});

// Port choisi pour le réseau local, connu du Supervisor seulement ; null s'il est coupé.
let port, portAt = 0, slug = '';
const supervisor = (path, body, method = body ? 'POST' : 'GET') => fetch('http://supervisor/' + path, { method, headers: { authorization: 'Bearer ' + process.env.SUPERVISOR_TOKEN, 'content-type': 'application/json' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(20000) });
async function publicPort() {
  if (!process.env.SUPERVISOR_TOKEN) return OPEN_PORT;
  if (Date.now() - portAt > 6e4) {
    try {
      const r = await supervisor('addons/self/info');
      if (!r.ok) throw new Error('Supervisor ' + r.status);
      const { data } = await r.json(); port = data?.network?.['8377/tcp'] ?? null; slug = data?.slug || ''; portAt = Date.now();
    } catch (e) { console.error(e.message); if (port === undefined) return OPEN_PORT; }
  }
  return port;
}

// API de Home Assistant, pour les notifications et la carte du tableau de bord seulement
async function core(path, body, method, plain) {
  const r = await supervisor('core/api/' + path, body, method); if (!r.ok) throw new Error(`Home Assistant ${r.status} ${path}`);
  return plain ? r.text() : r.json();
}
const link = async () => { await publicPort(); return slug && '/app/' + slug; };

// Boutons des notifications : Home Assistant annonce ici chaque appui. Ouvert seulement si quelqu'un a activé les notifications.
let ear, alive = 0;
function listenButtons(done) {
  if (!process.env.SUPERVISOR_TOKEN) return;
  if (ear) { if (Date.now() - alive > 150000) { ear.close(); ear = null; } else { if (ear.readyState === 1 && ear.ready) ear.send(JSON.stringify({ id: ++ear.n, type: 'ping' })); return; } }
  const ws = ear = new WebSocket('ws://supervisor/core/websocket'); ws.n = 1; alive = Date.now();
  const lost = () => { if (ear === ws) ear = null; };
  ws.onclose = lost; ws.onerror = lost;
  ws.onmessage = ({ data }) => {
    alive = Date.now(); let m; try { m = JSON.parse(data); } catch { return; }
    if (m.type === 'auth_required') ws.send(JSON.stringify({ type: 'auth', access_token: process.env.SUPERVISOR_TOKEN }));
    else if (m.type === 'auth_ok') { ws.ready = true; ws.send(JSON.stringify({ id: 1, type: 'subscribe_events', event_type: 'mobile_app_notification_action' })); }
    else if (m.type === 'auth_invalid') { console.error('boutons refusés par Home Assistant'); ws.close(); }
    else if (m.type === 'event') { const a = m.event?.data?.action; if (typeof a === 'string' && a.startsWith('POPCORN_')) done(a); }
  };
}

// Quelques commandes WebSocket à la suite, puis on raccroche : `work` reçoit `ask`, qui envoie une commande et rend sa réponse.
const command = (work) => new Promise((ok, no) => {
  const ws = new WebSocket('ws://supervisor/core/websocket'), wait = new Map(); let n = 0;
  const end = (done, v) => { clearTimeout(late); ws.onclose = null; try { ws.close(); } catch {} done(v); }, late = setTimeout(() => end(no, new Error('Home Assistant ne répond pas')), 20000);
  const ask = (m) => new Promise((yes, bad) => { wait.set(++n, [yes, bad]); ws.send(JSON.stringify({ id: n, ...m })); });
  ws.onerror = ws.onclose = () => end(no, new Error('Home Assistant a raccroché'));
  ws.onmessage = ({ data }) => {
    let m; try { m = JSON.parse(data); } catch { return; }
    if (m.type === 'auth_required') ws.send(JSON.stringify({ type: 'auth', access_token: process.env.SUPERVISOR_TOKEN }));
    else if (m.type === 'auth_invalid') end(no, new Error('commande refusée par Home Assistant'));
    else if (m.type === 'auth_ok') work(ask).then((v) => end(ok, v), (e) => end(no, e));
    else if (m.type === 'result' && wait.has(m.id)) { const [yes, bad] = wait.get(m.id); wait.delete(m.id); m.success ? yes(m.result) : bad(Object.assign(new Error(m.error?.message || 'refus'), { code: m.error?.code })); }
  };
});

// Service d'IA facultatif, au format d'OpenAI
const options = existsSync(DATA + '/options.json') ? JSON.parse(readFileSync(DATA + '/options.json', 'utf8')) : {};
const base = String(options.ia_adresse || '').trim().replace(/\/+$/, ''), model = String(options.ia_modele || '').trim();
const AI = base && model ? {
  run: async (body) => {
    const openai = new URL(base).hostname === 'api.openai.com';
    const r = await fetch(base + '/chat/completions', { method: 'POST', signal: AbortSignal.timeout(180000), headers: { 'content-type': 'application/json', ...(options.ia_cle && { authorization: 'Bearer ' + options.ia_cle }) }, body: JSON.stringify({ model, ...body, ...(openai ? { max_completion_tokens: 4000 } : { max_tokens: 4000, temperature: 0.3 }) }) });
    if (!r.ok) throw new Error(`service d'IA ${r.status} ${(await r.text()).slice(0, 300)}`);
    return r.json();
  },
} : null;

const pair = pairing(DB), common = { DB, AI, fetchPublic, publicPort, pair, core, link, soon: () => pair.soon(), ws: command, seanceCache: new Map() }, PHONE = Object.fromEntries(Object.entries(APPS).map(([l, a]) => [l, a.phone(common)])), CARDS = cards({ DB, core, ws: command, link, refresh: (user) => PHONE[chosen(user) || 'fr'].refresh(user) }, readFileSync(here('./card.js.txt'), 'utf8')), env = { ...common, phone: PHONE.fr, cards: CARDS };

// Langue : celle choisie dans Réglages, sinon celle du navigateur. La version anglaise vise les États-Unis.
const MESSAGES = JSON.parse(readFileSync(here('./en/messages.json'), 'utf8')), said = (t) => { for (const [a, b] of Object.entries(MESSAGES)) if (t.startsWith(a)) return b + t.slice(a.length); return t; };
const ENV = { fr: env, en: { ...env, phone: PHONE.en, pair: { ...pair, circle: async (u, m) => { try { return await pair.circle(u, m); } catch (e) { e.message = said(e.message); throw e; } }, status: async (u) => { const v = await pair.status(u); return v.err ? { ...v, err: said(v.err) } : v; }, change: async (u, b) => { try { const v = await pair.change(u, b); return v?.err ? { ...v, err: said(v.err) } : v; } catch (e) { e.message = said(e.message); throw e; } } } } };
const chosen = (user) => { const l = user && prepared("SELECT key,value FROM settings WHERE user=? AND key IN ('lang','browser')").all(user) || []; return (l.find((x) => x.key === 'lang') || l[0])?.value; };
const page = (request, q) => {
  const user = q.headers['x-remote-user-id'], wants = /^\s*(\w\w)/.exec(q.headers['accept-language'] || '')?.[1].toLowerCase(), auto = wants && (wants === 'fr' ? 'fr' : 'en');
  if (q.url === '/' && auto && /^[\w-]{8,64}$/.test(user || '')) prepared("INSERT INTO settings (user,key,value) VALUES (?,'browser',?) ON CONFLICT (user,key) DO UPDATE SET value=excluded.value WHERE value<>excluded.value").run(user, auto); // sert aussi à l'IA extérieure, qui n'a pas de navigateur
  const lang = chosen(user) || 'fr'; return APPS[lang].page(request, ENV[lang]);
};
const open = (request) => {
  const token = /^\/mcp\/([0-9a-f]{48})$/.exec(new URL(request.url).pathname)?.[1], user = token && prepared("SELECT user FROM settings WHERE key='mcp' AND value=?").get(token)?.user, lang = chosen(user) || 'fr';
  return APPS[lang].open(request, ENV[lang]);
};

const LOGO = readFileSync(here('./fonts/seance.webp')); // logo de la partie Séance
const FONTS = Object.fromEntries(['latin', 'latin-ext'].map((n) => [`/manrope-${n}.woff2`, readFileSync(here(`./fonts/manrope-${n}-wght-normal.woff2`))]));
const listen = (handler, number, limit, allowed) => http.createServer(async (q, r) => {
  const stop = (status) => { r.writeHead(status, { 'content-type': 'text/plain; charset=utf-8', connection: 'close' }); r.end(); };
  try {
    if (allowed && q.socket.remoteAddress?.replace(/^::ffff:/, '') !== allowed) return stop(403);
    if (allowed && FONTS[q.url]) { r.writeHead(200, { 'content-type': 'font/woff2', 'cache-control': 'private, max-age=604800' }); return r.end(FONTS[q.url]); }
    if (allowed && q.url === '/seance.webp') { r.writeHead(200, { 'content-type': 'image/webp', 'cache-control': 'private, max-age=604800' }); return r.end(LOGO); }
    const parts = []; let size = 0;
    for await (const c of q) { size += c.length; if (size > limit) return stop(413); parts.push(c); }
    const url = new URL('http://popcorn.invalid' + (q.url.startsWith('/') ? q.url : '/'));
    const headers = new Headers(); for (const k of ['content-type', 'content-length', 'sec-fetch-site', ...(allowed ? ['x-remote-user-id'] : [])]) if (q.headers[k]) headers.set(k, q.headers[k]);
    const w = await handler(new Request(url, { method: q.method, headers, body: ['GET', 'HEAD'].includes(q.method) ? undefined : Buffer.concat(parts) }), q);
    if (q.method === 'POST') { CARDS.soon(); if (!q.url.startsWith('/api/pair')) pair.soon(); }
    r.writeHead(w.status, Object.fromEntries(w.headers));
    if (!w.body || q.method === 'HEAD') return r.end();
    Readable.fromWeb(w.body).on('error', () => r.destroy()).pipe(r);
  } catch (e) { console.error('serveur', e.message); if (r.headersSent) r.destroy(); else stop(500); }
}).listen(number, () => console.log(`Popcorn Ciné écoute sur le port ${number}`));

const servers = [listen(page, APP_PORT, 16e6, INGRESS), listen(open, OPEN_PORT, 4e6)];
pair.start();
const wanting = () => prepared("SELECT user FROM settings WHERE key='push' AND value->>'on'").all().map((x) => x.user);
const pressed = async (action) => { try { for (const { user } of prepared("SELECT user FROM settings WHERE key='push'").all()) if (await PHONE[chosen(user) || 'fr'].act(user, action)) return; } catch (e) { console.error('téléphone', e.message); } };
// Arrivées sur le NAS : les téléphones de la maison, puis les proches qui les attendaient, ici et dans l'appli en ligne. Sans réponse de celle-ci, on réessaie pendant une journée.
let tard = [];
const arrivals = async () => {
  const l = await APPS.fr.seance(env).nouveautes(), users = (key) => prepared('SELECT user FROM settings WHERE key=?').all(key).map((x) => x.user), tell = (to, m) => PHONE[chosen(to) || 'fr'].tell(to, m);
  if (l.length) {
    for (const user of wanting()) await PHONE[chosen(user) || 'fr'].arrive(user, l).catch((e) => console.error('téléphone', e.message));
    const body = { do: 'arrive', l: l.map((x) => [x.id, [...new Set(x.eps.map((y) => y[0]))]]) }; for (const user of users('chez')) await APPS[chosen(user) || 'fr'].arrive(env, user, body.l, tell); for (const user of users('link')) tard.push({ user, body, at: Date.now() });
  }
  const encore = tard; tard = []; for (const x of encore) try { await pair.circle(x.user, { path: 'ensemble', body: x.body }); } catch { if (Date.now() - x.at < 864e5) tard.push(x); }
};
let busy = false;
const everyMinute = async () => { if (!busy) { busy = true; await arrivals().catch((e) => console.error('arrivées', e.message)); busy = false; } for (const user of wanting()) await PHONE[chosen(user) || 'fr'].vus(user).catch((e) => console.error('ménage', e.message)); await APPS.fr.seance(env).tick().catch((e) => console.error('séance', e.message)); for (const [l, a] of Object.entries(APPS)) await a.dispo(ENV[l]).catch((e) => console.error('plateformes', e.message)); try { const l = wanting(); if (l.length) listenButtons(pressed); for (const user of l) await PHONE[chosen(user) || 'fr'].tick(user); } catch (e) { console.error('téléphone', e.message); } if (process.env.SUPERVISOR_TOKEN) await CARDS.tick(); };
everyMinute(); setInterval(everyMinute, Number(process.env.POPCORN_TICK || 60000)).unref();
// Copies automatiques du suivi : chaque heure, celles qui sont dues.
const copies = async () => { try { for (let i = 0; i < 20 && await copiesTick(DB); i++); } catch (e) { console.error('copies', e.message); } };
copies(); setInterval(copies, 36e5).unref();
if (!AI) console.log('Assistant non configuré : tout le reste fonctionne.');
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { for (const x of servers) { x.close(); x.closeAllConnections(); } db.close(); process.exit(0); });
