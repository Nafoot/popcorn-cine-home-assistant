// Séance, partie facultative : demander un titre, suivre son arrivée, le lancer sur la télé, faire de la place.
// Le serveur parle lui-même à Seerr, Radarr, Sonarr et au serveur vidéo : les adresses et les clés ne vont jamais dans le navigateur.
const LANGUE = 'fr-FR', FIRST = { on: false, qui: 'tous', profils: { f: 0, s: 0 }, tv: null };
const NOMS = { seerr: 'Seerr', radarr: 'Radarr', sonarr: 'Sonarr', plex: 'Plex', jellyfin: 'Jellyfin', emby: 'Emby' };
const VIDEO = ['plex', 'jellyfin', 'emby'], BASE = ['seerr', 'radarr', 'sonarr'];
const say = (m) => { throw new RangeError(m); };
const isId = (id) => typeof id === 'string' && /^[sf]\d{1,9}$/.test(id) ? id : say('Titre inconnu');
const entier = (v) => Number.isInteger(v) && v >= 0 && v < 1e5 ? v : say('Opération refusée');
const each = (list, n, fn) => { let i = 0; return Promise.all(Array.from({ length: n }, async () => { while (i < list.length) await fn(list[i++]); })); };
const muets = new Set(); // services qui ne répondent plus : dit une seule fois dans le journal
const versions = new Map(); // les listes de versions en attente d'un choix, gardées d'un appel à l'autre
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

// Adresse saisie : « http:// » est ajouté s'il manque, et ce qui suit l'adresse du service est enlevé.
export function adresse(v) {
  let u; try { u = new URL(/^https?:\/\//i.test(v = String(v || '').trim()) ? v : 'http://' + v); } catch { return say('Cette adresse n’a pas la bonne forme.'); }
  if (!u.hostname || u.username || u.password) say('Cette adresse n’a pas la bonne forme.');
  return u.origin + u.pathname.replace(/\/(api\/v\d.*|web.*|settings.*|movies?|series|system.*|login.*)?$/i, '').replace(/\/+$/, '');
}

// `cache` est commun aux deux langues ; `core` et `ws` parlent à Home Assistant ; `catalogue` lit TMDB.
export function seanceApi({ DB, cache, core, ws, catalogue }) {
  const lire = async (k, d) => JSON.parse(await DB.prepare("SELECT value FROM settings WHERE user='*' AND key=?1").bind('seance' + k).first('value') || 'null') ?? d;
  const garder = (k, v) => DB.prepare("INSERT OR REPLACE INTO settings (user,key,value) VALUES ('*',?1,?2)").bind('seance' + k, JSON.stringify(v)).run();
  const reglages = async () => ({ ...FIRST, services: {}, ...await lire('', {}) });
  const vider = () => { for (const k of [...cache.keys()]) if (k !== 'comptes') cache.delete(k); };
  // Une réponse gardée `ms` millisecondes ; deux demandes en même temps n'en font qu'une.
  const vite = (k, ms, fn) => { const c = cache.get(k); if (c && Date.now() - c.at < ms) return c.p; const p = fn(); cache.set(k, { at: Date.now(), p }); p.catch(() => { if (cache.get(k)?.p === p) cache.delete(k); }); return p; };

  async function admin(user) {
    const l = await vite('comptes', 3e5, () => ws((ask) => ask({ type: 'config/auth/list' }))).catch((e) => { console.error('séance', e.message); return say('Home Assistant ne répond pas'); });
    const u = l.find((x) => x.id === user); return !!u && u.is_active !== false && (!!u.is_owner || (u.group_ids || []).includes('system-admin'));
  }

  // Un appel à un service de la maison. Les refus sont dits simplement, sans jamais montrer la clé.
  async function appel(nom, conf, path, { method = 'GET', body, ms = 15000 } = {}) {
    if (!conf) say(`${NOMS[nom]} n’est pas connecté.`);
    const tete = nom === 'plex' ? { 'x-plex-token': conf.key } : VIDEO.includes(nom) ? { 'x-emby-token': conf.key, authorization: `MediaBrowser Token="${conf.key}"` } : { 'x-api-key': conf.key };
    let r; try { r = await fetch(conf.url + path, { method, redirect: 'manual', signal: AbortSignal.timeout(ms), headers: { accept: 'application/json', ...tete, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body) }); }
    catch { return say(`${NOMS[nom]} ne répond pas à cette adresse.`); }
    if (r.status === 401 || r.status === 403) say(`${NOMS[nom]} répond, mais refuse cette clé.`);
    const t = await r.text(); let v = null; if (t) try { v = JSON.parse(t); } catch { if (r.ok || r.status < 500) say(`Cette adresse répond, mais ce n’est pas ${NOMS[nom]}.`); }
    if (!r.ok) throw Object.assign(new RangeError(r.status < 400 ? `Cette adresse répond, mais ce n’est pas ${NOMS[nom]}.` : `${NOMS[nom]} a refusé (${r.status}).`), { status: r.status, dit: String(v?.message || v?.[0]?.errorMessage || '').slice(0, 200) });
    return v;
  }
  const service = async (nom, path, o) => { const c = await reglages(); return appel(nom, c.services[nom], path, o); };

  // Vérifie l'adresse et la clé, et rend ce qu'il faut garder en plus.
  async function essai(nom, conf) {
    const autre = () => say(`Cette adresse répond, mais ce n’est pas ${NOMS[nom]}.`);
    if (nom === 'seerr') { const v = await appel(nom, conf, '/api/v1/auth/me'); if (!v?.id) autre(); return {}; }
    if (nom === 'plex') { const v = await appel(nom, conf, '/identity'), id = v?.MediaContainer?.machineIdentifier; if (!id) autre(); await appel(nom, conf, '/library/sections'); return { id }; }
    if (VIDEO.includes(nom)) { const v = await appel(nom, conf, '/System/Info'); if (!v?.Id) autre(); return { id: v.Id }; }
    const v = await appel(nom, conf, '/api/v3/system/status'); if (v?.appName !== NOMS[nom]) autre(); return {};
  }

  // Noms et affiches dans la langue de l'appli, demandés une fois à TMDB puis gardés.
  const cle = '-fiches-' + LANGUE.slice(0, 2);
  async function fiches(ids) {
    const F = await vite('fiches' + LANGUE, 1e12, () => lire(cle, {})), miss = ids.filter((id) => !F[id]);
    if (miss.length && !cache.has('lecture' + LANGUE)) {
      const go = (async () => {
        const tmdb = catalogue(); let n = 0;
        await each(miss, 6, async (id) => { try { const d = await tmdb((id[0] === 's' ? 'tv/' : 'movie/') + id.slice(1), {}); F[id] = d ? [d.title || d.name, d.poster_path || '', (d.release_date || d.first_air_date || '').slice(0, 4)] : ['', '', '']; if (++n % 60 === 0) await garder(cle, F); } catch {} });
        if (n) await garder(cle, F);
      })().catch((e) => console.error('séance', e.message)).finally(() => cache.delete('lecture' + LANGUE));
      cache.set('lecture' + LANGUE, { at: Date.now(), p: go }); await Promise.race([go, wait(2500)]);
    }
    return F;
  }
  // Sonarr connaît surtout les numéros de TheTVDB : ceux qui n'ont pas de numéro TMDB sont retrouvés une fois.
  async function numeros(series) {
    const N = await vite('tvdb', 1e12, () => lire('-tvdb', {})), miss = series.filter((x) => !x.tmdbId && x.tvdbId && !(x.tvdbId in N));
    if (miss.length) { const tmdb = catalogue(); await each(miss, 6, async (x) => { try { N[x.tvdbId] = (await tmdb('find/' + x.tvdbId, { external_source: 'tvdb_id' }))?.tv_results?.[0]?.id || 0; } catch {} }); await garder('-tvdb', N); }
    return (x) => x.tmdbId || N[x.tvdbId] || 0;
  }

  const tout = async (nom, path) => { const out = []; for (let p = 1; p < 6; p++) { const v = await service(nom, `${path}${path.includes('?') ? '&' : '?'}page=${p}&pageSize=200`), l = v?.records || []; out.push(...l); if (l.length < 200) break; } return out; };
  const files = () => vite('files', 8000, async () => {
    const [f, s] = await Promise.all([tout('radarr', '/api/v3/queue'), tout('sonarr', '/api/v3/queue?includeEpisode=true')]);
    const un = (x) => ({ size: x.size || 0, left: x.sizeleft || 0, time: x.timeleft || '', souci: x.trackedDownloadStatus === 'warning' || x.trackedDownloadStatus === 'error' || x.status === 'warning', range: /import/i.test(x.trackedDownloadState || '') });
    return { f: f.map((x) => ({ n: x.movieId, ...un(x) })), s: s.map((x) => ({ n: x.seriesId, s: x.seasonNumber ?? x.episode?.seasonNumber ?? 0, e: x.episode?.episodeNumber || 0, ...un(x) })) };
  });
  const demandes = () => vite('demandes', 20000, async () => (await service('seerr', '/api/v1/request?take=100&skip=0&sort=added&filter=all'))?.results || []);
  const pct = (l) => { const t = l.reduce((n, x) => n + x.size, 0); return t ? Math.round((1 - l.reduce((n, x) => n + x.left, 0) / t) * 100) : 0; };
  const reste = (l) => l.map((x) => x.time).sort((a, b) => (a.length - b.length) || (a < b ? -1 : 1)).pop() || '';

  // Tout ce que Radarr et Sonarr connaissent, une ligne courte par titre.
  const biblio = () => vite('biblio', 45000, async () => {
    const [films, series] = await Promise.all([service('radarr', '/api/v3/movie', { ms: 60000 }), service('sonarr', '/api/v3/series', { ms: 60000 })]), num = await numeros(series), out = [];
    for (const x of films) if (x.tmdbId) { const q = x.movieFile?.quality?.quality?.resolution || 0; out.push({ id: 'f' + x.tmdbId, n: x.id, min: x.runtime || 0, vo: x.originalLanguage?.name || '', t: x.title, y: x.year, on: x.monitored, nas: x.hasFile ? 2 : 0, q, go: x.sizeOnDisk || x.movieFile?.size || 0, at: x.movieFile?.dateAdded || '', out: !!x.isAvailable, path: x.path }); }
    for (const x of series) {
      const id = num(x); if (!id) continue;
      const sais = (x.seasons || []).filter((s) => s.seasonNumber), st = x.statistics || {}, all = sais.every((s) => (s.statistics?.episodeFileCount || 0) >= (s.statistics?.episodeCount || 0) && (s.monitored || (s.statistics?.episodeFileCount || 0) >= (s.statistics?.totalEpisodeCount || 0)));
      const n = sais.reduce((k, s) => k + (s.statistics?.episodeFileCount || 0), 0);
      out.push({ id: 's' + id, n: x.id, min: x.runtime || 0, vo: x.originalLanguage?.name || '', t: x.title, y: x.year, on: x.monitored, nas: n ? all ? 2 : 1 : 0, eps: n, go: st.sizeOnDisk || 0, at: x.added || '', out: x.status !== 'upcoming', path: x.path, fin: x.status === 'ended', neuf: x.monitored && x.monitorNewItems !== 'none', sais: sais.map((s) => ({ s: s.seasonNumber, on: s.monitored, a: s.statistics?.episodeFileCount || 0, de: s.statistics?.episodeCount || 0, sur: s.statistics?.totalEpisodeCount || 0, go: s.statistics?.sizeOnDisk || 0 })) });
    }
    return out;
  });
  const trouver = async (id) => (await biblio()).find((x) => x.id === isId(id));

  // État montré partout dans l'appli : nas, partiel, dl, cherche, attend (pas encore sorti), demande, refuse, ou rien.
  async function titres() {
    const [l, q, d] = await Promise.all([biblio(), files(), demandes().catch(() => [])]), out = {}, F = await fiches(l.map((x) => x.id));
    for (const x of l) {
      const dl = q[x.id[0]].filter((y) => y.n === x.n);
      out[x.id] = { t: F[x.id]?.[0] || x.t, p: F[x.id]?.[1] || '', y: String(x.y || ''), st: dl.length && x.nas < 2 ? 'dl' : x.nas === 2 ? 'nas' : x.nas ? 'partiel' : x.on ? x.out ? 'cherche' : 'attend' : '', ...(dl.length && { pct: pct(dl), time: reste(dl), souci: dl.some((y) => y.souci), dl: dl.length }), ...(x.q && { q: x.q >= 2160 ? '4K' : x.q + 'p' }), ...(x.eps && { eps: x.eps }), go: x.go, at: x.at };
    }
    const dem = [];
    for (const r of d) {
      if (!r.media?.tmdbId) continue; const id = (r.type === 'tv' || r.media.mediaType === 'tv' ? 's' : 'f') + r.media.tmdbId;
      dem.push({ id, at: r.createdAt, par: r.requestedBy?.displayName || '', st: { 1: 'valider', 3: 'refuse', 4: 'echec' }[r.status] || '', sais: (r.seasons || []).map((s) => s.seasonNumber).filter((n) => n > 0) });
      if (!out[id]?.st) out[id] = { t: '', p: '', y: '', go: 0, at: '', ...out[id], st: r.status === 3 ? 'refuse' : r.status === 5 || r.media.status >= 5 ? out[id]?.st || '' : 'demande' };
    }
    const vides = Object.keys(out).filter((id) => !out[id].t); if (vides.length) { const G = await fiches(vides); for (const id of vides) Object.assign(out[id], { t: G[id]?.[0] || '', p: G[id]?.[1] || '', y: G[id]?.[2] || '' }); }
    return { titres: out, demandes: dem };
  }

  const episodes = (n) => vite('eps' + n, 60000, () => service('sonarr', `/api/v3/episode?seriesId=${n}&includeEpisodeFile=true`));
  const qual = (e) => { const r = e.episodeFile?.quality?.quality?.resolution || 0; return r >= 2160 ? '4K' : r ? r + 'p' : ''; };
  async function profils(k) { return (await vite('profils' + k, 3e5, () => service(k === 's' ? 'sonarr' : 'radarr', '/api/v3/qualityprofile'))).map((x) => ({ id: x.id, n: x.name })); }
  async function fiche(id) {
    const x = await trouver(id), c = await reglages(), out = { id, profils: await profils(id[0]).catch(() => []), choix: c.profils?.[id[0]] || 0 };
    if (!x) return out;
    Object.assign(out, { la: true, on: x.on, go: x.go, neuf: !!x.neuf, fin: !!x.fin, sais: x.sais || [] });
    if (id[0] === 's') { const q = (await files()).s.filter((y) => y.n === x.n); out.eps = (await episodes(x.n)).filter((e) => e.seasonNumber).map((e) => [e.seasonNumber, e.episodeNumber, e.hasFile ? 'nas' : q.some((y) => y.s === e.seasonNumber && y.e === e.episodeNumber) ? 'dl' : e.monitored && (!e.airDateUtc || e.airDateUtc > new Date().toISOString()) ? 'attend' : e.monitored ? 'cherche' : '', qual(e)]); }
    return out;
  }
  // Pour la liste « À voir » : parmi ces épisodes, ceux qui sont déjà là.
  async function prets(l) {
    const out = [], par = new Map(); for (const v of l.slice(0, 80)) { const m = /^(s\d{1,9})\.(\d{1,5})\.(\d{1,5})$/.exec(v); if (m) par.set(m[1], [...par.get(m[1]) || [], [+m[2], +m[3]]]); }
    const tous = await biblio(); await each([...par], 4, async ([id, eps]) => { const x = tous.find((y) => y.id === id); if (!x?.eps) return; const e = await episodes(x.n).catch(() => []); for (const [s, n] of eps) if (e.some((y) => y.seasonNumber === s && y.episodeNumber === n && y.hasFile)) out.push(`${id}.${s}.${n}`); });
    return out;
  }

  // Après un visionnage : parmi ces titres vus, ceux qui ont encore un fichier, avec sa taille. Un fichier de deux épisodes n'est rendu que si les deux sont vus.
  async function finis(l) {
    const cles = new Set(l.filter((k) => /^[sf]\d{1,9}\.\d{1,5}\.\d{1,5}$/.test(k)).slice(0, 60)), tous = await biblio(), out = [], par = new Map();
    for (const k of cles) { const id = k.split('.')[0], x = tous.find((y) => y.id === id); if (x && id[0] === 'f' && x.nas === 2) out.push([k, x.go]); else if (x?.eps) par.set(x, [...par.get(x) || [], k]); }
    await each([...par], 4, async ([x, ks]) => { const e = await episodes(x.n).catch(() => []), k = (y) => `${x.id}.${y.seasonNumber}.${y.episodeNumber}`; for (const y of e) if (ks.includes(k(y)) && y.hasFile && e.every((z) => z.episodeFileId !== y.episodeFileId || cles.has(k(z)))) out.push([k(y), y.episodeFile?.size || 0]); });
    return out;
  }

  async function disque() {
    const l = [], un = async (nom) => {
      const [d, r] = await Promise.all([service(nom, '/api/v3/diskspace').catch(() => []), service(nom, '/api/v3/rootfolder')]);
      for (const x of r || []) { const p = x.path.replace(/\/+$/, '') + '/', m = (d || []).filter((y) => p.startsWith(y.path.replace(/\/+$/, '') + '/')).sort((a, b) => b.path.length - a.path.length)[0], libre = x.freeSpace ?? m?.freeSpace ?? 0; l.push({ libre, total: m && Math.abs(m.freeSpace - libre) < 5e9 ? m.totalSpace : 0 }); }
    };
    await Promise.all(['radarr', 'sonarr'].map((n) => un(n).catch(() => {})));
    return l.filter((x, i) => l.findIndex((y) => Math.abs(y.libre - x.libre) < 5e9) === i);
  }

  // Une saison annoncée mais pas encore diffusée est suivie elle aussi, pour que ses épisodes arrivent tout seuls.
  async function suivre(n) {
    const v = await service('sonarr', '/api/v3/series/' + n), now = new Date().toISOString(), e = await service('sonarr', `/api/v3/episode?seriesId=${n}`);
    for (const s of v.seasons) if (s.seasonNumber && !s.monitored) { const l = e.filter((x) => x.seasonNumber === s.seasonNumber); if (!l.some((x) => x.airDateUtc && x.airDateUtc <= now)) s.monitored = true; }
    v.monitored = true; v.monitorNewItems = 'all'; await service('sonarr', '/api/v3/series/' + n, { method: 'PUT', body: v });
  }
  // Après une demande, Seerr met un moment à créer la série dans Sonarr : la suite se fait à la minute suivante.
  async function tick() {
    const c = await reglages(); if (!c.on) return;
    const l = await lire('-suite', {}); if (!Object.keys(l).length) return;
    cache.delete('biblio'); const b = await biblio();
    for (const [id, at] of Object.entries(l)) { const x = b.find((y) => y.id === id); if (x) await suivre(x.n); if (x || Date.now() - at > 864e5) delete l[id]; }
    await garder('-suite', l); cache.delete('biblio');
  }

  // Ce qui vient d'arriver, d'après l'historique de Radarr et de Sonarr, relu chaque minute. Une version de meilleure qualité n'est pas une arrivée.
  // Les épisodes d'une même série attendent un peu, pour ne faire qu'une notification.
  async function nouveautes() {
    const c = await reglages(); if (!c.on) return []; const old = await lire('-arrive', {}), M = JSON.parse(JSON.stringify(old)), now = Date.now(), date = (x) => new Date(x).toISOString(); M.file ||= {};
    for (const nom of ['radarr', 'sonarr']) {
      const m = M[nom] ||= { at: date(now), id: 0 }; let l; // au premier passage, on part de maintenant
      try { l = await service(nom, `/api/v3/history/since?date=${encodeURIComponent(date(Date.parse(m.at) - 6e5))}&${nom === 'radarr' ? 'includeMovie=true' : 'includeSeries=true&includeEpisode=true'}`); muets.delete(nom); } catch (e) { if (!muets.has(nom)) console.error('séance', nom, e.message); muets.add(nom); continue; }
      const sien = (x) => nom === 'radarr' ? x.movieId : x.episodeId, neufs = (l || []).filter((x) => x.eventType === 'downloadFolderImported' && (m.id && x.id > m.id || Date.parse(x.date) > Date.parse(m.at)));
      const vrais = neufs.filter((x) => !l.some((y) => /FileDeleted$/.test(y.eventType) && String(y.data?.reason).toLowerCase() === 'upgrade' && sien(y) === sien(x) && Math.abs(Date.parse(y.date) - Date.parse(x.date)) < 6e5)), num = nom === 'sonarr' ? await numeros(vrais.map((x) => x.series).filter(Boolean)) : null;
      for (const x of vrais) { const n = nom === 'radarr' ? x.movie?.tmdbId : x.series && num(x.series); if (!n) continue; const id = (nom === 'radarr' ? 'f' : 's') + n, f = M.file[id] ||= { t: (x.movie || x.series).title, eps: [], un: now }; f.der = now; if (x.episode && !f.eps.some((y) => y[0] === x.episode.seasonNumber && y[1] === x.episode.episodeNumber)) f.eps.push([x.episode.seasonNumber, x.episode.episodeNumber]); }
      for (const x of neufs) { if (x.id > m.id) m.id = x.id; if (Date.parse(x.date) > Date.parse(m.at)) m.at = date(Date.parse(x.date)); }
    }
    const qui = await lire('-who', {}), out = []; for (const [id, f] of Object.entries(M.file)) if (id[0] === 'f' || now - f.der > 85000 || now - f.un > 6e5) { out.push({ id, t: f.t, eps: f.eps, qui: qui[id] || [] }); delete M.file[id]; }
    if (JSON.stringify(M) !== JSON.stringify(old)) await garder('-arrive', M); if (out.length) for (const k of ['biblio', 'files']) cache.delete(k);
    return out;
  }
  const noms = async (l) => { const F = await fiches(l).catch(() => ({})); return Object.fromEntries(l.map((id) => [id, F[id] || ['', '']])); };
  const acces = async (user) => { const c = await reglages(); return c.on && (c.qui === 'tous' || await admin(user).catch(() => false)); };
  // Après un visionnage : réservé à qui a le droit de supprimer, et si la maison ne l'a pas coupé.
  const menage = async (user) => { const c = await reglages(); return c.on && c.fini !== false && await admin(user).catch(() => false); };

  async function demander(id, sais, profil) {
    const film = isId(id)[0] === 'f', body = { mediaType: film ? 'movie' : 'tv', mediaId: +id.slice(1) };
    if (!film) { if (!Array.isArray(sais) || !sais.length || sais.length > 200) say('Choisis au moins une saison.'); body.seasons = sais.map(entier); }
    if (profil) {
      if (!(await profils(id[0])).some((x) => x.id === profil)) say('Cette qualité n’existe plus.');
      const l = await service('seerr', '/api/v1/settings/' + (film ? 'radarr' : 'sonarr')), s = l.find((x) => x.isDefault && !x.is4k) || l[0]; if (!s) say(`Seerr n’est pas relié à ${film ? 'Radarr' : 'Sonarr'}.`);
      Object.assign(body, { serverId: s.id, profileId: profil });
    }
    try { await service('seerr', '/api/v1/request', { method: 'POST', body, ms: 30000 }); }
    catch (e) { if (e.status === 409) say('Ce titre est déjà demandé.'); if (e.dit) say('Seerr a refusé : ' + e.dit); throw e; }
    if (!film) { const l = await lire('-suite', {}); l[id] = Date.now(); await garder('-suite', l); }
  }
  async function chercher(id, s, e) {
    const x = await trouver(id); if (!x) say('Ce titre n’est pas encore demandé.');
    if (id[0] === 'f') { if (!x.on) { const v = await service('radarr', '/api/v3/movie/' + x.n); v.monitored = true; await service('radarr', '/api/v3/movie/' + x.n, { method: 'PUT', body: v }); } return service('radarr', '/api/v3/command', { method: 'POST', body: { name: 'MoviesSearch', movieIds: [x.n] } }); }
    if (!e) return service('sonarr', '/api/v3/command', { method: 'POST', body: s ? { name: 'SeasonSearch', seriesId: x.n, seasonNumber: entier(s) } : { name: 'SeriesSearch', seriesId: x.n } });
    const ep = (await episodes(x.n)).find((y) => y.seasonNumber === s && y.episodeNumber === e); if (!ep) say('Sonarr ne connaît pas encore cet épisode.');
    if (!ep.monitored) await service('sonarr', '/api/v3/episode/monitor', { method: 'PUT', body: { episodeIds: [ep.id], monitored: true } });
    await service('sonarr', '/api/v3/command', { method: 'POST', body: { name: 'EpisodeSearch', episodeIds: [ep.id] } });
  }
  async function neuf(id, on) {
    const x = await trouver(id); if (!x || id[0] !== 's') say('Cette série n’est pas dans Sonarr.'); if (on) return suivre(x.n);
    const v = await service('sonarr', '/api/v3/series/' + x.n); v.monitorNewItems = 'none'; const now = new Date().toISOString(), e = await service('sonarr', `/api/v3/episode?seriesId=${x.n}`);
    for (const s of v.seasons) { const l = e.filter((y) => y.seasonNumber === s.seasonNumber); if (!l.some((y) => y.airDateUtc && y.airDateUtc <= now)) s.monitored = false; }
    await service('sonarr', '/api/v3/series/' + x.n, { method: 'PUT', body: v });
    const later = e.filter((y) => y.seasonNumber && !y.hasFile && (!y.airDateUtc || y.airDateUtc > now)).map((y) => y.id); if (later.length) await service('sonarr', '/api/v3/episode/monitor', { method: 'PUT', body: { episodeIds: later, monitored: false } });
  }
  async function oublierSeerr(id) { // Seerr accepte alors une nouvelle demande
    const m = await service('seerr', `/api/v1/${id[0] === 'f' ? 'movie' : 'tv'}/${id.slice(1)}`).catch(() => null); if (m?.mediaInfo?.id) await service('seerr', '/api/v1/media/' + m.mediaInfo.id, { method: 'DELETE' }).catch(() => {});
  }
  // Retirer une demande n'efface jamais un fichier : un titre déjà arrivé en partie reste, seules les saisons demandées ne sont plus suivies.
  async function retirer(id) {
    cache.delete('biblio'); cache.delete('demandes'); const film = isId(id)[0] === 'f', x = await trouver(id), l = (await demandes()).filter((r) => r.media?.tmdbId === +id.slice(1) && (r.type === 'tv' || r.media.mediaType === 'tv') === !film);
    if (!x && !l.length) say('Cette demande n’existe plus.');
    if (x && !x.nas) { await service(film ? 'radarr' : 'sonarr', `/api/v3/${film ? 'movie' : 'series'}/${x.n}?deleteFiles=false`, { method: 'DELETE', ms: 60000 }); return oublierSeerr(id); }
    if (!x) return oublierSeerr(id);
    if (!film) { const v = await service('sonarr', '/api/v3/series/' + x.n), n = new Set(l.flatMap((r) => (r.seasons || []).map((y) => y.seasonNumber))); for (const y of v.seasons) if (n.has(y.seasonNumber)) y.monitored = false; await service('sonarr', '/api/v3/series/' + x.n, { method: 'PUT', body: v }); }
    for (const r of l) await service('seerr', '/api/v1/request/' + r.id, { method: 'DELETE' });
  }
  // Le fichier incomplet est effacé et cette version n'est pas reprise ; le titre, lui, reste demandé.
  async function annuler(id) {
    const x = await trouver(id), film = id[0] === 'f', nom = film ? 'radarr' : 'sonarr', l = x ? (await tout(nom, '/api/v3/queue')).filter((y) => (film ? y.movieId : y.seriesId) === x.n).map((y) => y.id) : []; if (!l.length) say('Ce téléchargement est déjà fini.');
    await service(nom, '/api/v3/queue/bulk?removeFromClient=true&blocklist=true&skipRedownload=true', { method: 'DELETE', body: { ids: l }, ms: 60000 });
  }
  async function supprimer(id, s, e) {
    cache.delete('biblio'); const x = await trouver(id); if (!x) say('Ce titre n’est plus là.'); const film = id[0] === 'f';
    if (s && e) {
      const l = await service('sonarr', `/api/v3/episode?seriesId=${x.n}`), f = l.find((y) => y.seasonNumber === s && y.episodeNumber === e && y.hasFile)?.episodeFileId; if (!f) say('Cet épisode n’est plus sur le NAS.');
      await service('sonarr', '/api/v3/episode/monitor', { method: 'PUT', body: { episodeIds: l.filter((y) => y.episodeFileId === f).map((y) => y.id), monitored: false } }); // un fichier peut porter deux épisodes
      await service('sonarr', '/api/v3/episodefile/' + f, { method: 'DELETE', ms: 60000 }); return;
    }
    if (s) {
      const v = await service('sonarr', '/api/v3/series/' + x.n), z = v.seasons.find((y) => y.seasonNumber === entier(s)); if (!z) say('Saison inconnue');
      z.monitored = false; await service('sonarr', '/api/v3/series/' + x.n, { method: 'PUT', body: v }); // sans cela, Sonarr la reprendrait aussitôt
      const l = (await service('sonarr', '/api/v3/episodefile?seriesId=' + x.n)).filter((y) => y.seasonNumber === s).map((y) => y.id); if (l.length) await service('sonarr', '/api/v3/episodefile/bulk', { method: 'DELETE', body: { episodeFileIds: l }, ms: 60000 }); return;
    }
    await service(film ? 'radarr' : 'sonarr', `/api/v3/${film ? 'movie' : 'series'}/${x.n}?deleteFiles=true`, { method: 'DELETE', ms: 60000 });
    await oublierSeerr(id);
  }

  // Choisir la version : Radarr ou Sonarr interroge les sites reliés, ce qui peut prendre plus d'une minute. L'appli redemande donc la liste jusqu'à ce qu'elle soit prête.
  // Les adresses de téléchargement restent ici : le navigateur ne reçoit qu'un numéro.
  const LANGUES = { french: 'Français', english: 'Anglais', spanish: 'Espagnol', german: 'Allemand', italian: 'Italien', japanese: 'Japonais', korean: 'Coréen' };
  // Note sur 10 : la qualité d'image attendue (définition, source, débit selon le format) moins ce que le fichier prend par heure. Au-delà d'un bon débit, la place en plus ne se voit plus.
  const code = (t) => /\bAV1\b/i.test(t) ? 'AV1' : /\b(x|h)\.?265\b|\bHEVC\b/i.test(t) ? 'H265' : /\b(x|h)\.?264\b|\bAVC\b/i.test(t) ? 'H264' : '';
  const noter = (x, min) => {
    const t = x.title || '', r = x.quality?.quality?.resolution || 0, src = x.quality?.quality?.source || ''; if (!x.size || !min) return null;
    const [base, bon] = r >= 2160 ? [10, 28] : r >= 1080 ? [8.5, 8] : r >= 720 ? [6.5, 4] : [4, 1.8], format = { AV1: 2, H265: 1.7 }[code(t)] || 1;
    const heure = x.size / 1073741824 / (min / 60), debit = x.size * 8 / (min * 60) / 1e6 * format / bon, source = /\b(CAM|HDCAM|TS|HDTS|TELESYNC|TC|SCREENER)\b/i.test(t) || /^(cam|telesync|telecine|workprint)$/i.test(src) ? 0.3 : /webrip/i.test(src) ? 0.95 : /^(tv|television|dvd)/i.test(src) ? 0.85 : 1;
    // im : la qualité d'image seule, sans la taille, pour conseiller aussi la version la plus belle
    const im = Math.round((base * Math.min(1, Math.sqrt(debit)) + 0.4 * Math.max(0, Math.log2(debit)) + (/\b(DV|DoVi|HDR(10)?(Plus|P|\+)?)\b/i.test(t) ? 0.3 : 0)) * source * 100) / 100;
    const note = Math.round(Math.min(10, Math.max(1, base * Math.min(1, Math.sqrt(debit)) * source - Math.log2(1 + heure) - Math.max(0, 1.2 * Math.log2(debit / 1.5)) + 1.5 * source)) * 10) / 10; return { note, im };
  };
  const langue = (x) => {
    const t = x.title || '', l = (x.languages || []).map((y) => y.name).filter((n) => n && n !== 'Unknown'), fr = LANGUE.startsWith('fr') ? l.includes('French') : l.includes('English');
    if (/\bVOSTFR\b|\bSUBFRENCH\b/i.test(t) && !/\bMULTI/i.test(t)) return ['VOSTFR', false]; if (/\bMULTI/i.test(t)) return ['Multi', fr || LANGUE.startsWith('fr') && /\b(VF[FQI2]?|TRUEFRENCH|FRENCH)\b/i.test(t)];
    if (/\b(TRUEFRENCH|FRENCH|VF[FQI2]?)\b/i.test(t)) return ['Français', LANGUE.startsWith('fr')]; return [l.map((n) => LANGUES[n.toLowerCase()] || n).slice(0, 3).join(', ') || 'Langue inconnue', fr];
  };
  const RAISONS = [[/blocklist|blacklist/i, 'Déjà écartée'], [/queue/i, 'Déjà en téléchargement'], [/existing|upgrade|cutoff|already/i, 'Pas mieux que ton fichier'], [/language/i, 'Mauvaise langue'], [/quality|profile|custom format/i, 'Hors de la qualité choisie'], [/size|larger|smaller/i, 'Taille inhabituelle'], [/seeder/i, 'Pas assez de sources']];
  const raison = (l) => { const t = l.map((y) => typeof y === 'string' ? y : y?.reason || '').join(' | '); return RAISONS.find(([re]) => re.test(t))?.[1] || 'Écartée d’habitude'; };
  // Le film, la saison ou l'épisode visé, et s'il a déjà un fichier ou un téléchargement en cours.
  async function vise(id, s, e) {
    const x = await trouver(id); if (!x) say('Ce titre n’est pas encore demandé.'); const film = id[0] === 'f', q = (await files())[id[0]].filter((y) => y.n === x.n);
    if (film) return { vo: x.vo, min: x.min, nom: 'radarr', q: 'movieId=' + x.n, la: x.nas === 2, dl: q.length > 0 }; if (!s) say('Choisis une saison.');
    if (!e) return { vo: x.vo, min: x.min, eps: x.sais.find((y) => y.s === s)?.sur, nom: 'sonarr', q: `seriesId=${x.n}&seasonNumber=${s}`, la: !!x.sais.find((y) => y.s === s)?.a, dl: q.some((y) => y.s === s) };
    const ep = (await episodes(x.n)).find((y) => y.seasonNumber === s && y.episodeNumber === e); if (!ep) say('Sonarr ne connaît pas encore cet épisode.');
    return { vo: x.vo, min: ep.runtime || x.min, eps: x.sais.find((y) => y.s === s)?.sur, nom: 'sonarr', q: 'episodeId=' + ep.id, la: !!ep.hasFile, dl: q.some((y) => y.s === s && y.e === e) };
  }
  // La version originale : 2 = là avec des sous-titres (ou c'est déjà la langue de l'appli), 1 = là, sous-titres non indiqués, 0 = absente.
  const original = (x, vo, lg, fr) => {
    const l = (x.languages || []).map((y) => y.name), ici = LANGUE.startsWith('fr') ? 'French' : 'English'; if (vo === ici) return fr ? 2 : 0;
    if (LANGUE.startsWith('fr') && (lg === 'VOSTFR' || lg === 'Multi')) return 2; return lg === 'VOSTFR' || lg === 'Multi' || (vo ? l.includes(vo) : l.some((n) => n && n !== 'Unknown' && n !== ici)) ? 1 : 0;
  };
  async function lesVersions(id, s, e, encore) {
    const k = `${id}.${s}.${e}`; let c = versions.get(k); if (c && (Date.now() - c.at > 15e5 || encore && (c.l || c.err))) c = null; // Radarr et Sonarr oublient leur liste au bout d'une demi-heure
    if (!c) {
      const v = await vise(id, s, e); if (v.dl) say('Un téléchargement est déjà en cours. Annule-le d’abord.'); if (versions.size > 20) versions.delete(versions.keys().next().value);
      c = { at: Date.now(), l: null, err: '', la: v.la, nom: v.nom, min: v.min, eps: v.eps, vo: v.vo }; versions.set(k, c); const ici = c;
      service(v.nom, '/api/v3/release?' + v.q, { ms: 180000 }).then((l) => { ici.at = Date.now(); ici.l = (l || []).filter((x) => x.guid && x.downloadAllowed !== false).slice(0, 200); }, (x) => { ici.err = x instanceof RangeError ? x.message : 'La recherche n’a pas abouti.'; });
    }
    if (c.err) { versions.delete(k); say(c.err); } if (!c.l) return { attend: true };
    const l = c.l.map((x, i) => {
      const [lg, fr] = langue(x), r = x.quality?.quality?.resolution || 0, multi = id[0] === 's' && !x.fullSeason && !/E\d{1,3}/i.test(x.title || ''), n = multi ? null : noter(x, c.min * (x.fullSeason ? c.eps || 0 : Math.max(1, x.mappedEpisodeNumbers?.length || x.episodeNumbers?.length || 1)));
      return { i, t: x.title, q: r >= 2160 ? '4K' : r ? r + 'p' : x.quality?.quality?.name || '', lg, fr, vo: original(x, c.vo, lg, fr), go: x.size || 0, ...n, ...(x.protocol === 'torrent' && { sd: x.seeders ?? 0 }), site: x.indexer || '', tout: !!x.fullSeason, ...(multi && { multi }), f: code(x.title || ''), j: Math.floor((x.ageHours ?? (x.age || 0) * 24) / 24), ...(x.rejected && { non: raison(x.rejections || []), hq: raison(x.rejections || []) === 'Hors de la qualité choisie' }) };
    });
    return { la: c.la, l };
  }
  async function prendre(id, s, e, i, chef) {
    const k = `${id}.${s}.${e}`, c = versions.get(k), x = c?.l?.[i]; if (!x || Date.now() - c.at > 15e5) say('Cette liste a trop attendu. Relance la recherche.');
    cache.delete('files'); cache.delete('biblio'); const v = await vise(id, s, e); if (v.dl) say('Un téléchargement est déjà en cours. Annule-le d’abord.'); if (v.la) chef();
    try { await service(c.nom, '/api/v3/release', { method: 'POST', body: { guid: x.guid, indexerId: x.indexerId }, ms: 60000 }); }
    catch (er) { if (er.status === 404) { versions.delete(k); say('Cette liste a trop attendu. Relance la recherche.'); } if (er.status) say('Cette version n’a pas pu être téléchargée. Essaies-en une autre.'); throw er; }
    versions.delete(k);
  }

  // Télé : les lecteurs que Home Assistant connaît et que l'appli sait lancer.
  const video = (c) => VIDEO.find((n) => c.services[n]);
  async function lecteurs() {
    const c = await reglages(), v = video(c), [reg, st] = await Promise.all([ws((ask) => ask({ type: 'config/entity_registry/list' })), core('states')]).catch(() => say('Home Assistant ne répond pas'));
    const sait = { ...(v === 'plex' && { androidtv: 'Android TV', plex: 'Plex' }), ...(v === 'jellyfin' && { jellyfin: 'Jellyfin' }) };
    return reg.filter((x) => x.entity_id.startsWith('media_player.') && sait[x.platform] && !x.disabled_by).map((x) => { const s = st.find((y) => y.entity_id === x.entity_id); return s && { id: x.entity_id, n: s.attributes.friendly_name || x.entity_id, via: x.platform, par: sait[x.platform], la: s.state !== 'unavailable' }; }).filter(Boolean).sort((a, b) => (b.via === 'androidtv') - (a.via === 'androidtv') || b.la - a.la || (a.n < b.n ? -1 : 1));
  }
  // Le titre dans le serveur vidéo, retrouvé par son numéro TMDB.
  async function dansPlex(id) {
    const film = id[0] === 'f', t = 'tmdb://' + id.slice(1), l = await vite('plex' + id[0], 6e5, async () => {
      const s = ((await service('plex', '/library/sections'))?.MediaContainer?.Directory || []).filter((x) => x.type === (film ? 'movie' : 'show')), out = [];
      for (const x of s) for (const y of (await service('plex', `/library/sections/${x.key}/all?includeGuids=1`, { ms: 60000 }))?.MediaContainer?.Metadata || []) out.push([y.ratingKey, (y.Guid || []).map((g) => g.id)]); return out;
    });
    return l.find((x) => x[1].includes(t))?.[0];
  }
  async function cible(nom, id, s, e) {
    if (nom === 'plex') { let k = await dansPlex(id); if (!k) { cache.delete('plex' + id[0]); k = await dansPlex(id); } if (!k || id[0] === 'f') return k; return ((await service('plex', `/library/metadata/${k}/allLeaves`))?.MediaContainer?.Metadata || []).find((x) => x.parentIndex === s && x.index === e)?.ratingKey; }
    const l = (await service(nom, `/Items?Recursive=true&Fields=ProviderIds&IncludeItemTypes=${id[0] === 'f' ? 'Movie' : 'Series'}`, { ms: 60000 }))?.Items || [], x = l.find((y) => String(y.ProviderIds?.Tmdb) === id.slice(1)); if (!x || id[0] === 'f') return x?.Id;
    return ((await service(nom, `/Shows/${x.Id}/Episodes`))?.Items || []).find((y) => y.ParentIndexNumber === s && y.IndexNumber === e)?.Id;
  }
  async function lancer(id, s, e) {
    isId(id); if (id[0] === 's') { entier(s); entier(e); }
    const c = await reglages(), nom = video(c), tv = c.tv; if (!tv || !nom) say('Aucune télé n’est réglée.');
    const k = await cible(nom, id, s, e); if (!k) say(`${NOMS[nom]} n’a pas encore ce titre. Il apparaît parfois quelques minutes après son arrivée.`);
    const ha = (srv, data) => core('services/' + srv, { entity_id: tv.id, ...data }).catch((x) => { console.error('séance', x.message); return say('La télé ne répond pas.'); });
    // Home Assistant accepte sans rien dire un ordre vers un lecteur absent : l'état est donc regardé avant.
    const st = await core('states/' + tv.id).catch(() => null);
    if (tv.via !== 'androidtv') { if (!st || st.state === 'unavailable') say(`${NOMS[nom]} est fermé sur la télé. Ouvre-le, ou choisis un lecteur Android TV dans les réglages de Séance.`); await ha('media_player/play_media', { media_content_type: id[0] === 'f' ? 'movie' : 'episode', media_content_id: tv.via === 'plex' ? `plex://${c.services.plex.id}/${k}` : String(k) }); return; }
    // Android TV : Plex ne suit le lien qu'à son ouverture, il est donc relancé ; puis OK appuie sur « Regarder ».
    (async () => {
      if (['off', 'standby', 'unavailable'].includes(st?.state)) { await ha('media_player/turn_on', {}); await wait(5000); }
      await ha('androidtv/adb_command', { command: `am force-stop com.plexapp.android; sleep 1; am start -a android.intent.action.VIEW -n com.plexapp.android/.MainActivityShadowDark -d 'plex://libraries/${c.services.plex.id}/unmatched/%2Flibrary%2Fmetadata%2F${+k}'` });
      await wait(9000); await ha('androidtv/adb_command', { command: 'input keyevent 23' });
    })().catch((x) => console.error('séance', x.message));
  }

  // Ce que l'appli peut savoir des réglages. Les adresses ne sont dites qu'aux administrateurs, les clés à personne.
  async function etat(user) {
    const c = await reglages(), a = await admin(user).catch(() => false), v = video(c);
    return { on: c.on, pret: BASE.every((n) => c.services[n]), admin: a, peut: c.qui === 'tous' || a, qui: c.qui, video: v ? NOMS[v] : '', fini: c.fini !== false, tv: c.tv ? c.tv.n : '', profils: c.profils, services: Object.fromEntries([...BASE, ...VIDEO].map((n) => [n, c.services[n] ? { ok: true, ...(a && { url: c.services[n].url }) } : null])) };
  }

  async function get(user, path, q) {
    if (path === '') return etat(user);
    const c = await reglages();
    if (path === '/tv') { if (!await admin(user)) say('Réservé aux administrateurs de Home Assistant.'); return lecteurs(); }
    if (path === '/profils') { if (!await admin(user)) say('Réservé aux administrateurs de Home Assistant.'); return { f: await profils('f'), s: await profils('s') }; }
    if (!c.on) say('Séance n’est pas activée.');
    if (path === '/titres') return titres(); if (path === '/fiche') return fiche(isId(q.get('id'))); if (path === '/prets') return prets((q.get('l') || '').split(',')); if (path === '/disque') return disque();
    if (path === '/finis') { if (!await menage(user)) return []; const non = JSON.parse(await DB.prepare("SELECT value FROM settings WHERE user=?1 AND key='nasgarde'").bind(user).first('value') || '{}'); return (await finis((q.get('l') || '').split(','))).filter(([k]) => !non[k]); }
    if (path === '/versions') { if (c.qui !== 'tous' && !await admin(user)) say('Réservé aux administrateurs de Home Assistant.'); return lesVersions(isId(q.get('id')), entier(+(q.get('s') || 0)), entier(+(q.get('e') || 0)), q.get('encore') === '1'); }
    return null;
  }
  async function post(user, b) {
    const c = await reglages(), a = await admin(user), chef = () => a || say('Réservé aux administrateurs de Home Assistant.');
    if (b.do === 'service') {
      chef(); const nom = b.nom; if (!NOMS[nom]) say('Opération refusée'); const url = adresse(b.url), old = c.services[nom];
      const key = String(b.key || '').trim() || (old && new URL(old.url).origin === new URL(url).origin ? old.key : ''); if (!/^[\x21-\x7e]{8,300}$/.test(key)) say('Colle la clé de ' + NOMS[nom] + '.');
      const conf = { url, key }; Object.assign(conf, await essai(nom, conf)); const n = await reglages(); if (VIDEO.includes(nom)) for (const v of VIDEO) if (v !== nom && n.services[v]) { delete n.services[v]; n.tv = null; }
      n.services[nom] = conf; await garder('', n); vider(); return etat(user);
    }
    if (b.do === 'oublier') { chef(); if (!NOMS[b.nom]) say('Opération refusée'); delete c.services[b.nom]; if (VIDEO.includes(b.nom)) c.tv = null; if (BASE.includes(b.nom)) c.on = false; await garder('', c); vider(); return etat(user); }
    if (b.do === 'reglage') {
      chef(); if (b.on !== undefined) { if (b.on && !BASE.every((n) => c.services[n])) say('Connecte d’abord Seerr, Radarr et Sonarr.'); c.on = !!b.on; }
      if (typeof b.fini === 'boolean') c.fini = b.fini; if (['tous', 'admins'].includes(b.qui)) c.qui = b.qui; if (b.profil) { const { k, id } = b.profil; if (!['f', 's'].includes(k)) say('Opération refusée'); c.profils = { ...c.profils, [k]: entier(id) }; }
      if (b.tv !== undefined) { const t = b.tv && (await lecteurs()).find((x) => x.id === b.tv); if (b.tv && !t) say('Ce lecteur n’est plus dans Home Assistant.'); c.tv = t ? { id: t.id, n: t.n, via: t.via } : null; }
      await garder('', c); return etat(user);
    }
    if (!c.on) say('Séance n’est pas activée.'); if (c.qui !== 'tous') chef();
    const s = b.s === undefined ? 0 : entier(b.s), e = b.e === undefined ? 0 : entier(b.e); isId(b.id);
    if (b.do === 'lancer') { await lancer(b.id, s, e); return { ok: true }; }
    if (b.do === 'demander') { await demander(b.id, b.sais, b.profil); const l = await lire('-who', {}), qui = [...new Set([...l[b.id] || [], user])]; delete l[b.id]; l[b.id] = qui; await garder('-who', Object.fromEntries(Object.entries(l).slice(-500))); } else if (b.do === 'chercher') await chercher(b.id, s, e); else if (b.do === 'version') await prendre(b.id, s, e, entier(b.i), chef); else if (b.do === 'neuf') await neuf(b.id, !!b.on); else if (b.do === 'supprimer') { chef(); await supprimer(b.id, s, e); } else if (b.do === 'retirer') { chef(); await retirer(b.id); } else if (b.do === 'annuler') { chef(); await annuler(b.id); } else say('Opération refusée');
    const f = cache.get('fiches' + LANGUE), t = cache.get('tvdb'), cp = cache.get('comptes'); cache.clear(); for (const [k, v] of [['fiches' + LANGUE, f], ['tvdb', t], ['comptes', cp]]) if (v) cache.set(k, v);
    return { ok: true };
  }
  return { get, post, tick, nouveautes, noms, acces, menage, finis };
}
