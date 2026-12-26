import html from './index.html.txt';
import css from './app.css.txt';
import app from './app.js.txt';
import iaApp from './ia-app.js.txt';
import imagesApp from './images-app.js.txt';
import { toolbox, mcp, assistant, access } from './ia.js';
import { hook, syncApi } from './sync.js';
import { relay, picture, setPicture } from './images.js';

const ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="#4c1d95" d="M0 0h512v512H0z"/><path fill="#ffe9a8" d="M128 196a38 38 0 1 0 76 0a38 38 0 1 0-76 0M172 158a40 40 0 1 0 80 0a40 40 0 1 0-80 0M220 126a42 42 0 1 0 84 0a42 42 0 1 0-84 0M272 160a40 40 0 1 0 80 0a40 40 0 1 0-80 0M314 198a36 36 0 1 0 72 0a36 36 0 1 0-72 0M206 196a50 50 0 1 0 100 0a50 50 0 1 0-100 0"/><path fill="#fff8e1" d="M118 226a32 32 0 1 0 64 0a32 32 0 1 0-64 0M164 206a36 36 0 1 0 72 0a36 36 0 1 0-72 0M206 228a32 32 0 1 0 64 0a32 32 0 1 0-64 0M248 206a36 36 0 1 0 72 0a36 36 0 1 0-72 0M294 230a32 32 0 1 0 64 0a32 32 0 1 0-64 0M334 226a30 30 0 1 0 60 0a30 30 0 1 0-60 0"/><path fill="none" stroke="#f0b429" stroke-width="9" stroke-linecap="round" d="M196 150q14-18 32-8M248 112q16-14 32 0M300 154q16-14 30 2M184 204q14-18 32-6M270 200q14-14 30 0M236 168q14-14 30-2"/><path fill="#fff" d="M126 240h260l-34 190H160z"/><path fill="#ffd400" d="M126 240h52l8 190h-26zM230 240h52l-7 190h-38zM334 240h52l-34 190h-26z"/><path fill="#8b5cf6" d="M116 232h280a8 8 0 0 1 8 8v14a8 8 0 0 1-8 8H116a8 8 0 0 1-8-8v-14a8 8 0 0 1 8-8z"/></svg>';
// la même image en PNG, pour l'écran d'accueil d'Android
const ICON_PNG = Uint8Array.from(atob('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'), (c) => c.charCodeAt(0));
const MANIFEST = JSON.stringify({ name: 'Popcorn Ciné', short_name: 'Popcorn Ciné', lang: 'fr', start_url: '/', scope: '/', display: 'standalone', background_color: '#08080a', theme_color: '#08080a', icons: [{ src: '/icon.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: '/icon.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }, { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }] });
const STATIC = {
  '/': [html, 'text/html; charset=utf-8'], '/app.css': [css, 'text/css; charset=utf-8'], '/app.js': [app, 'text/javascript; charset=utf-8'], '/ia-app.js': [iaApp, 'text/javascript; charset=utf-8'], '/images-app.js': [imagesApp, 'text/javascript; charset=utf-8'],
  '/icon.svg': [ICON, 'image/svg+xml'], '/icon.png': [ICON_PNG, 'image/png'], '/manifest.webmanifest': [MANIFEST, 'application/manifest+json'],
};
const SECURITY = {
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline' ; font-src 'self'; img-src 'self' data: https://image.tmdb.org https://i.ytimg.com https://api.openverse.org https://static.tvmaze.com https://upload.wikimedia.org; connect-src 'self' https://api.openverse.org https://api.tvmaze.com https://commons.wikimedia.org https://image.tmdb.org; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'",
  'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'cache-control': 'no-cache',
};
const TMDB_PATHS = /^(search\/(tv|movie|person)|find\/\d+|trending\/(tv|movie)\/week|(tv|movie|person|collection)\/\d+|tv\/\d+\/season\/\d+|tv\/(top_rated|on_the_air|popular)|movie\/(top_rated|now_playing|upcoming|popular)|discover\/(tv|movie)|genre\/(tv|movie)\/list|watch\/providers\/(tv|movie))$/;

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...SECURITY, 'content-type': 'application/json', 'cache-control': 'no-store' } });
// Home Assistant (ingress) a déjà identifié la personne ; server.mjs n'accepte ces en-têtes que de lui.
const whoIs = (request) => { const id = request.headers.get('x-remote-user-id') || ''; return /^[\w-]{8,64}$/.test(id) ? id : null; };
// Un autre site ne peut pas envoyer du JSON ici sans une autorisation que nous ne donnons jamais.
const sameSite = (r) => /^application\/json\b/i.test(r.headers.get('content-type') || '') && ['same-origin', null].includes(r.headers.get('sec-fetch-site'));

function tmdb(path, params, key) {
  const url = new URL('https://api.themoviedb.org/3/' + path);
  for (const [k, v] of params) if (k !== 'api_key') url.searchParams.set(k, v);
  if (!url.searchParams.has('language')) url.searchParams.set('language', 'fr-FR');
  const headers = { accept: 'application/json' };
  if (key.length === 32) url.searchParams.set('api_key', key); else headers.authorization = 'Bearer ' + key;
  return fetch(url, { headers, cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 21600, '400-599': 0 } } });
}
const apiKey = (env) => env.DB.prepare("SELECT value FROM settings WHERE user='*' AND key='tmdb'").first('value');

// Accès au catalogue pour le serveur lui-même : null si le titre n'existe pas.
const catalogue = (env) => { let key; return async (path, params) => { key ||= await apiKey(env); if (!key) throw new Error('Clé TMDB absente'); const r = await tmdb(path, Object.entries(params), key); if (r.status === 404) return null; if (!r.ok) throw new Error('TMDB ' + r.status); return r.json(); }; };

const TITLE = /^[sf]\d{1,9}$/, UID = /^[\w-]{4,40}$/, RATE = /^[sf]\d{1,9}(\/\d{1,4}){0,2}$/;
const need = (ok) => { if (!ok) throw new RangeError('Opération refusée'); };
const isDate = (v) => typeof v === 'string' && /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(v);
const isNum = (v) => Number.isInteger(v) && v >= 0 && v < 1e5;

function statement(DB, user, op) {
  const [name, a, b, c, d] = op, run = (sql, ...v) => DB.prepare(sql).bind(user, ...v);
  switch (name) {
    case 'track': need(TITLE.test(a) && ['on', 'paused', 'off'].includes(b) && isDate(d));
      return run('INSERT INTO tracks (user,id,st,fav,added) VALUES (?1,?2,?3,?4,?5) ON CONFLICT (user,id) DO UPDATE SET st=?3, fav=?4, added=?5', a, b, c ? 1 : 0, d);
    case 'meta': need(TITLE.test(a) && b && typeof b === 'object' && Number.isInteger(c));
      return run('UPDATE tracks SET meta=?3, meta_at=?4 WHERE user=?1 AND id=?2', a, JSON.stringify(b), c);
    case 'watch': need(Array.isArray(a) && a.length < 2e4 && a.every((r) => UID.test(r[0]) && TITLE.test(r[1]) && isNum(r[2]) && isNum(r[3]) && isDate(r[4])));
      return run("INSERT OR REPLACE INTO watches (user,uid,title,s,e,at) SELECT ?1, value->>0, value->>1, value->>2, value->>3, value->>4 FROM json_each(?2)", JSON.stringify(a));
    case 'unwatch': need(Array.isArray(a) && a.length < 2e4 && a.every((u) => UID.test(u)));
      return run('DELETE FROM watches WHERE user=?1 AND uid IN (SELECT value FROM json_each(?2))', JSON.stringify(a));
    case 'rate': need(RATE.test(a) && Number.isInteger(b) && b >= 0 && b <= 10);
      return b ? run('INSERT OR REPLACE INTO ratings (user,key,score) VALUES (?1,?2,?3)', a, b) : run('DELETE FROM ratings WHERE user=?1 AND key=?2', a);
    case 'list': need(UID.test(a) && typeof b === 'string' && b.length < 200 && Array.isArray(c) && c.length < 5e3);
      return run('INSERT OR REPLACE INTO lists (user,id,name,items) VALUES (?1,?2,?3,?4)', a, b, JSON.stringify(c));
    case 'unlist': need(UID.test(a)); return run('DELETE FROM lists WHERE user=?1 AND id=?2', a);
    case 'skip': need(Array.isArray(a) && a.length < 2e4 && a.every((x) => TITLE.test(x))); // titres passés dans la sélection de Découvrir
      return b ? run('INSERT OR IGNORE INTO skips (user,id) SELECT ?1, value FROM json_each(?2)', JSON.stringify(a)) : run('DELETE FROM skips WHERE user=?1 AND id IN (SELECT value FROM json_each(?2))', JSON.stringify(a));
    case 'name': need(typeof a === 'string' && a.length < 60); return run("INSERT OR REPLACE INTO settings (user,key,value) VALUES (?1,'name',?2)", a);
    default: need(false);
  }
}

const tools = (env, user) => toolbox({ env, user, statement, tmdb, apiKey });

async function api(request, env, url, user) {
  const { pathname: path } = url, DB = env.DB;
  if (request.method === 'GET' && path === '/api/state') {
    const q = (sql, ...v) => DB.prepare(sql).bind(user, ...v);
    const [mark, key] = (await DB.batch([q("SELECT value FROM settings WHERE user=?1 AND key='rev'"), DB.prepare("SELECT 1 AS ok FROM settings WHERE user='*' AND key='tmdb'")])).map((x) => x.results);
    const rev = mark[0]?.value || '', hasKey = !!key.length;
    if (rev && rev === url.searchParams.get('rev')) return json({ same: true, hasKey });
    // SQLite écrit lui-même le JSON : avec des milliers d'épisodes, le relire ici dépasserait le temps de calcul gratuit.
    const [t, w, r, l, n, pics, sk] = (await DB.batch([
      q('SELECT json_array(id,st,fav,added,meta_at) AS j, CASE WHEN meta_at>?2 THEN meta END AS meta FROM tracks WHERE user=?1', Number(url.searchParams.get('since')) || 0),
      q('SELECT json_group_array(json_array(uid,title,s,e,at)) AS j FROM watches WHERE user=?1 GROUP BY title'), q('SELECT key,score FROM ratings WHERE user=?1'),
      q('SELECT id,name,items FROM lists WHERE user=?1'), q("SELECT value FROM settings WHERE user=?1 AND key='name'"),
      q("SELECT substr(key,6) AS k, value AS v FROM settings WHERE user=?1 AND key LIKE 'picv:%'"), q('SELECT id FROM skips WHERE user=?1'),
    ])).map((x) => x.results);
    const rest = JSON.stringify({ rev, hasKey, ratings: r, lists: l, name: n[0]?.value || '', skips: sk.map((x) => x.id), pics: Object.fromEntries(pics.map((x) => [x.k, x.v])) });
    return new Response(`{"tracks":[${t.map((x) => `[${x.j},${x.meta || 'null'}]`).join(',')}],"watches":[${w.map((x) => x.j.slice(1, -1)).join(',')}],${rest.slice(1)}`, { headers: { ...SECURITY, 'content-type': 'application/json', 'cache-control': 'no-store' } });
  }
  if (request.method === 'GET' && path === '/api/sync') return json({ ...await syncApi(null, env, user, catalogue(env)), port: await env.publicPort() });
  if (request.method === 'GET' && path === '/api/access') return json({ ...await access(DB, user), port: await env.publicPort() });
  if (request.method === 'GET' && path === '/api/pair') return json(await env.pair.status(user));
  if (request.method === 'GET' && path === '/api/image') {
    if (!['same-origin', null].includes(request.headers.get('sec-fetch-site'))) return json({ error: 'Origine refusée' }, 403);
    try { return await relay(url.searchParams.get('u') || '', url.hostname, SECURITY, env.fetchPublic); } catch (e) { if (e instanceof RangeError) return json({ error: e.message }, 400); throw e; }
  }
  if (request.method === 'GET' && path.startsWith('/api/pic/')) return (await picture(DB, user, path.slice(9), SECURITY)) || json({ error: 'Aucune image' }, 404);
  if (request.method === 'GET' && path.startsWith('/api/tmdb/')) {
    const p = path.slice(10);
    if (!TMDB_PATHS.test(p)) return json({ error: 'Adresse inconnue' }, 404);
    const key = await apiKey(env);
    if (!key) return json({ error: 'Clé TMDB absente' }, 409);
    const r = await tmdb(p, url.searchParams, key);
    if (!r.ok) return json({ error: r.status === 401 ? 'Clé TMDB refusée' : 'TMDB ne répond pas' }, r.status === 404 ? 404 : 502);
    return new Response(r.body, { headers: { ...SECURITY, 'content-type': 'application/json', 'cache-control': 'private, max-age=3600' } });
  }
  if (request.method === 'POST') {
    if (!sameSite(request)) return json({ error: 'Origine refusée' }, 403);
    const body = await request.json().catch(() => null);
    if (path === '/api/sync') { const v = await syncApi(body || {}, env, user, catalogue(env)); return json(v.error ? v : { ...v, port: await env.publicPort() }, v.error ? 400 : 200); }
    if (path === '/api/access') return json({ ...await access(DB, user, body || {}), port: await env.publicPort() });
    if (path === '/api/pair') { try { return json(await env.pair.change(user, body || {})); } catch (e) { if (e instanceof RangeError) return json({ error: e.message }, 400); throw e; } }
    if (path === '/api/pic') { try { return json(await setPicture(DB, user, body)); } catch (e) { if (e instanceof RangeError) return json({ error: e.message }, 400); throw e; } }
    if (path === '/api/key') {
      const key = String(body?.key || '').trim();
      if (!/^[0-9a-f]{32}$/.test(key) && !/^eyJ[\w-]+\.[\w-]+\.[\w-]+$/.test(key)) return json({ error: 'Cette clé n’a pas la bonne forme.' }, 400);
      const r = await tmdb('genre/tv/list', [], key);
      if (!r.ok) return json({ error: r.status === 401 ? 'TMDB refuse cette clé.' : 'TMDB ne répond pas, réessaie dans un instant.' }, 400);
      await DB.prepare("INSERT OR REPLACE INTO settings (user,key,value) VALUES ('*','tmdb',?1)").bind(key).run();
      return json({ ok: true });
    }
    if (path === '/api/assistant') { const r = await assistant(body, { env, user, call: tools(env, user) }); return json(r.body, r.status); }
    if (path === '/api/ops') {
      if (!Array.isArray(body) || !body.length || body.length > 100) return json({ error: 'Lot refusé' }, 400);
      let list;
      try { list = body.map((op) => statement(DB, user, op)); } catch (e) { return json({ error: 'Opération refusée' }, 400); }
      const rev = crypto.randomUUID(), done = await DB.batch([DB.prepare("SELECT value FROM settings WHERE user=?1 AND key='rev'").bind(user), ...list, DB.prepare("INSERT OR REPLACE INTO settings (user,key,value) VALUES (?1,'rev',?2)").bind(user, rev)]);
      return json({ ok: true, prev: done[0].results[0]?.value || '', rev });
    }
  }
  return json({ error: 'Introuvable' }, 404);
}

// Page de l'appli, ouverte dans Home Assistant.
export async function page(request, env) {
  const url = new URL(request.url), user = whoIs(request);
  if (!user) return new Response('Accès refusé', { status: 403, headers: SECURITY });
  if (url.pathname.startsWith('/api/')) {
    try { return await api(request, env, url, user); } catch (e) { console.error('api', url.pathname, e.message); return json({ error: 'Erreur du serveur' }, 500); }
  }
  const file = STATIC[url.pathname];
  if (!file) return new Response('Introuvable', { status: 404, headers: SECURITY });
  // Chaque compte Home Assistant garde sa propre copie dans le navigateur.
  const body = url.pathname === '/' ? file[0].replace('data-u=""', `data-u="${Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(user))).toString('hex').slice(0, 16)}"`) : file[0];
  return new Response(body, { headers: { ...SECURITY, 'content-type': file[1] } });
}

// Port du réseau local : lecteurs vidéo et IA, chacun avec un code secret dans l'adresse. Rien d'autre n'y répond.
export async function open(request, env) {
  const url = new URL(request.url), none = () => new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } });
  try {
    if (url.pathname.startsWith('/hook/')) return await hook(request, env, url, catalogue(env));
    const token = /^\/mcp\/([0-9a-f]{48})$/.exec(url.pathname)?.[1], user = token && await env.DB.prepare("SELECT user FROM settings WHERE key='mcp' AND value=?1").bind(token).first('user');
    return user ? await mcp(request, tools(env, user)) : none();
  } catch (e) { console.error('réseau local', e.message); return new Response(null, { status: 500 }); }
}
