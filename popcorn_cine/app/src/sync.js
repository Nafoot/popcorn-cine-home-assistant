// Réception des lectures envoyées par Plex, Jellyfin, Emby ou tout outil capable d'envoyer du JSON.
const str = (v) => String(v ?? '').replace(/\\(["\\])/g, '$1').trim().slice(0, 200);
const num = (v) => /^\d{1,4}$/.test(String(v ?? '').trim()) ? +v : null;
const yes = (v) => /^true$/i.test(String(v));
const same = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^\p{L}\p{N}]+/gu, '');
const ids = (tmdb, imdb, tvdb) => ({ tmdb: /^\d{1,9}$/.test(String(tmdb ?? '')) ? +tmdb : 0, imdb: /^tt\d{5,12}$/.test(imdb) ? imdb : '', tvdb: /^\d{1,9}$/.test(String(tvdb ?? '')) ? +tvdb : 0 });
const WINDOW = 6 * 36e5, KEEP = 200;

// Message du lecteur -> ce qui a été vu, ou null si ce n'est pas un visionnage terminé.
export function read(p) {
  if (!p || typeof p !== 'object') return null;
  if (p.event && p.Metadata) {
    const m = p.Metadata, film = m.type === 'movie', x = { src: 'plex', film };
    if (p.event !== 'media.scrobble' || !film && m.type !== 'episode') return null;
    const g = (k) => (Array.isArray(m.Guid) ? m.Guid : []).map((y) => String(y?.id).split('://')).find((y) => y[0] === k)?.[1], old = /(thetvdb|themoviedb|imdb):\/\/([^/?]+)/.exec(typeof m.guid === 'string' ? m.guid : '');
    const was = old && ids(old[1] === 'themoviedb' ? old[2] : '', old[1] === 'imdb' ? old[2] : '', old[1] === 'thetvdb' ? old[2] : '');
    return { ...x, who: str(p.Account?.title), title: str(film ? m.title : m.grandparentTitle), year: film ? num(m.year) : null, s: num(m.parentIndex), e: num(m.index), ids: film && was || ids(g('tmdb'), g('imdb'), g('tvdb')), show: !film && was || null };
  }
  if (p.Event && p.Item) {
    const i = p.Item, film = i.Type === 'Movie', manual = p.Event === 'item.markplayed', k = Object.fromEntries(Object.entries(i.ProviderIds || {}).map(([a, b]) => [a.toLowerCase(), b]));
    if (!film && i.Type !== 'Episode' || !manual && p.Event !== 'playback.scrobble' && !(p.Event === 'playback.stop' && yes(p.PlaybackInfo?.PlayedToCompletion ?? i.PlayedToCompletion))) return null;
    return { src: 'emby', film, manual, who: str(p.User?.Name), title: str(film ? i.Name : i.SeriesName), year: film ? num(i.ProductionYear) : null, s: num(i.ParentIndexNumber), e: num(i.IndexNumber), ids: ids(k.tmdb, k.imdb, k.tvdb), show: null };
  }
  if (p.NotificationType) {
    const film = p.ItemType === 'Movie', manual = p.NotificationType === 'UserDataSaved' && p.SaveReason === 'TogglePlayed' && yes(p.Played);
    if (!film && p.ItemType !== 'Episode' || !manual && !(p.NotificationType === 'PlaybackStop' && yes(p.PlayedToCompletion))) return null;
    return { src: 'jellyfin', film, manual, who: str(p.NotificationUsername), title: str(film ? p.Name : p.SeriesName), year: num(p.Year), s: num(p.SeasonNumber), e: num(p.EpisodeNumber), ids: ids(p.Provider_tmdb, p.Provider_imdb, p.Provider_tvdb), show: null };
  }
  const film = p.type === 'movie';
  if (!film && p.type !== 'episode') return null;
  const k = ids(p.tmdb, p.imdb, p.tvdb);
  return { src: 'autre', film, who: str(p.user), title: str(film ? p.title : p.show), year: num(p.year), s: num(p.season), e: num(p.episode), ids: film ? k : ids(), show: film ? null : k };
}
const source = (p) => p?.event && p.Metadata ? 'plex' : p?.Event ? 'emby' : p?.NotificationType ? 'jellyfin' : 'autre';

// Retrouve le titre dans TMDB. Les identifiants d'épisode passent d'abord : ils donnent la numérotation de TMDB, celle de l'appli.
export async function resolve(x, get, mine) {
  const find = async (k, list) => { for (const [v, s] of [[k.tvdb, 'tvdb_id'], [k.imdb, 'imdb_id']]) { const r = v && (await get(`find/${v}`, { external_source: s }))?.[list]?.[0]; if (r) return r; } return null; };
  let title = x.title, year = x.year; const tail = /^(.+) \(((?:19|20)\d\d)\)$/.exec(title); if (tail) { title = tail[1]; year = +tail[2]; }
  const near = (d) => !year || Math.abs(+(d || '').slice(0, 4) - year) <= 1, named = (r) => [r.title, r.original_title, r.name, r.original_name].some((n) => n && same(n) === same(title));
  if (x.film) {
    const hit = (x.ids.tmdb && await get('movie/' + x.ids.tmdb, {})) || await find(x.ids, 'movie_results');
    if (hit) return { id: 'f' + hit.id, s: 0, e: 0, name: hit.title };
    if (!title) return null;
    const l = ((await get('search/movie', { query: title, ...(year ? { year } : {}) }))?.results || []).filter((r) => near(r.release_date)), ok = l.filter(named), r = ok.find((y) => mine.has('f' + y.id)) || ok[0] || (year && l.length === 1 && l[0]);
    return r ? { id: 'f' + r.id, s: 0, e: 0, name: r.title } : null;
  }
  const ep = await find(x.ids, 'tv_episode_results');
  if (ep) return { id: 's' + ep.show_id, s: ep.season_number, e: ep.episode_number, name: (await get('tv/' + ep.show_id, {}))?.name || x.title };
  if (x.s === null || x.e === null) return null;
  const list = async (r) => (await get(`tv/${r.id}/season/${x.s}`, {}))?.episodes || [], out = (r, y) => ({ id: 's' + r.id, s: y.season_number ?? x.s, e: y.episode_number, name: r.name });
  const show = x.show && ((x.show.tmdb && await get('tv/' + x.show.tmdb, {})) || await find(x.show, 'tv_results'));
  if (show) { const y = (await list(show)).find((z) => z.episode_number === x.e); return y ? out(show, y) : null; }
  if (!title) return null;
  const all = (await get('search/tv', { query: title }))?.results || [], ok = all.filter(named).sort((a, b) => mine.has('s' + b.id) - mine.has('s' + a.id) || near(b.first_air_date) - near(a.first_air_date));
  const seasons = new Map(), eps = async (r) => { if (!seasons.has(r.id)) seasons.set(r.id, await list(r)); return seasons.get(r.id); };
  if (x.ids.tmdb) for (const r of [...new Set([...ok, ...all])].slice(0, 5)) { const y = (await eps(r)).find((z) => z.id === x.ids.tmdb); if (y) return out(r, y); }
  for (const r of (ok.length ? ok : all.length === 1 ? all : []).slice(0, 3)) { const y = (await eps(r)).find((z) => z.episode_number === x.e); if (y) return out(r, y); }
  return null;
}

// Coche dans le suivi. Un même visionnage annoncé plusieurs fois en six heures ne compte qu'une fois ; un « marqué comme vu » manuel n'ajoute rien si le titre est déjà coché.
function mark(DB, user, h, at, manual) {
  const t = Date.parse(at), iso = (n) => new Date(n).toISOString();
  return [
    DB.prepare('INSERT INTO watches (user,uid,title,s,e,at) SELECT ?1,?2,?3,?4,?5,?6 WHERE NOT EXISTS (SELECT 1 FROM watches WHERE user=?1 AND title=?3 AND s=?4 AND e=?5 AND (?7=1 OR (at>?8 AND at<?9))) RETURNING uid').bind(user, 'pl-' + crypto.randomUUID().slice(0, 18), h.id, h.s, h.e, at, manual ? 1 : 0, iso(t - WINDOW), iso(t + WINDOW)),
    DB.prepare("INSERT INTO tracks (user,id,st,fav,added) VALUES (?1,?2,'on',0,?3) ON CONFLICT (user,id) DO UPDATE SET st='on' WHERE st='off'").bind(user, h.id, at),
    DB.prepare("INSERT OR REPLACE INTO settings (user,key,value) VALUES (?1,'rev',?2)").bind(user, crypto.randomUUID()),
  ];
}
const setting = (DB, user, key, value) => DB.prepare('INSERT OR REPLACE INTO settings (user,key,value) VALUES (?1,?2,?3)').bind(user, key, value);
const library = async (DB, user) => new Set((await DB.prepare("SELECT id FROM tracks WHERE user=?1 AND st<>'off'").bind(user).run()).results.map((r) => r.id));

export async function hook(request, env, url, get) {
  const DB = env.DB, token = /^\/hook\/([0-9a-f]{48})$/.exec(url.pathname)?.[1], no = (s) => new Response(null, { status: s, headers: { 'cache-control': 'no-store' } });
  if (request.method !== 'POST' || !token) return no(404);
  const user = await DB.prepare("SELECT user FROM settings WHERE key='hook' AND value=?1").bind(token).first('user');
  if (!user) return no(404);
  if (Number(request.headers.get('content-length')) > 3e6) return no(413);
  let p;
  try {
    if (/multipart\/form-data|x-www-form-urlencoded/i.test(request.headers.get('content-type') || '')) { const f = await request.formData(); p = JSON.parse(f.get('payload') ?? f.get('data')); } else p = JSON.parse(await request.text());
  } catch { return no(400); }
  const at = new Date().toISOString(), x = read(p);
  await setting(DB, user, 'seen:' + source(p), at).run();
  if (!x) return no(204);
  const who = `${x.src}:${x.who}`, ok = await DB.prepare('SELECT value FROM settings WHERE user=?1 AND key=?2').bind(user, 'who:' + who).first('value');
  if (ok === '0') return no(204);
  let hit = null; try { hit = await resolve(x, get, await library(DB, user)); } catch (e) { console.error('lecteur', e.message); }
  let st = hit ? ok ? 'ok' : 'wait' : 'miss';
  if (st === 'ok' && !(await DB.batch(mark(DB, user, hit, at, x.manual)))[0].results.length) st = 'dup';
  await DB.batch([
    DB.prepare('INSERT INTO plays (id,user,at,who,name,title,s,e,st,raw) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10)').bind(crypto.randomUUID(), user, at, who, hit?.name || x.title, hit?.id ?? null, hit?.s ?? x.s, hit?.e ?? x.e, st, JSON.stringify(x)),
    DB.prepare('DELETE FROM plays WHERE user=?1 AND id NOT IN (SELECT id FROM plays WHERE user=?1 ORDER BY at DESC LIMIT ?2)').bind(user, KEEP),
  ]);
  return no(204);
}

export async function syncApi(body, env, user, get) {
  const DB = env.DB, q = (sql, ...v) => DB.prepare(sql).bind(user, ...v);
  if (body) {
    if (body.do === 'new') await setting(DB, user, 'hook', [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join('')).run();
    else if (body.do === 'off') await q("DELETE FROM settings WHERE user=?1 AND key='hook'").run();
    else if (body.do === 'who' && typeof body.who === 'string' && /^(plex|jellyfin|emby|autre):.{0,200}$/s.test(body.who)) {
      const ops = [setting(DB, user, 'who:' + body.who, body.ok ? '1' : '0')];
      if (body.ok) {
        for (const w of (await q("SELECT * FROM plays WHERE user=?1 AND who=?2 AND st='wait' ORDER BY at", body.who).run()).results) ops.push(...mark(DB, user, { id: w.title, s: w.s, e: w.e }, w.at, JSON.parse(w.raw).manual));
        ops.push(q("UPDATE plays SET st='ok' WHERE user=?1 AND who=?2 AND st='wait'", body.who));
      } else ops.push(q('DELETE FROM plays WHERE user=?1 AND who=?2', body.who));
      await DB.batch(ops);
    } else if (body.do === 'retry' && typeof body.id === 'string') {
      const w = (await q("SELECT * FROM plays WHERE user=?1 AND id=?2 AND st='miss'", body.id).run()).results[0], raw = w && JSON.parse(w.raw), hit = w && await resolve(raw, get, await library(DB, user));
      if (!hit) return { error: 'Toujours introuvable dans TMDB.' };
      const ok = await q('SELECT value FROM settings WHERE user=?1 AND key=?2', 'who:' + w.who).first('value');
      await DB.batch([...(ok === '1' ? mark(DB, user, hit, w.at, raw.manual) : []), q('UPDATE plays SET st=?3, title=?4, s=?5, e=?6, name=?7 WHERE user=?1 AND id=?2', w.id, ok === '1' ? 'ok' : 'wait', hit.id, hit.s, hit.e, hit.name)]);
    } else return { error: 'Demande refusée.' };
  }
  const [k, l, n] = (await DB.batch([q("SELECT key,value FROM settings WHERE user=?1 AND (key='hook' OR key LIKE 'seen:%' OR key LIKE 'who:%')"), q('SELECT id,at,who,name,title,s,e,st FROM plays WHERE user=?1 ORDER BY at DESC LIMIT 30'), q("SELECT DISTINCT who FROM plays WHERE user=?1 AND st IN ('wait','miss')")])).map((r) => r.results);
  const who = Object.fromEntries(k.filter((r) => r.key.startsWith('who:')).map((r) => [r.key.slice(4), r.value === '1']));
  return { token: k.find((r) => r.key === 'hook')?.value || '', seen: Object.fromEntries(k.filter((r) => r.key.startsWith('seen:')).map((r) => [r.key.slice(5), r.value])), who, ask: n.map((r) => r.who).filter((w) => !(w in who)), plays: l };
}
