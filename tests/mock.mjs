// Chargé avant le serveur pendant les tests : faux TMDB, faux Supervisor et faux service d'IA.
const iso = (n) => { const d = new Date(Date.now() + n * 864e5); return d.toISOString().slice(0, 10); };
const N = ['Le Phare', 'Ligne de nuit', 'Orbite basse', 'Sel et Fer', 'Studio 12', 'Vertige <b>blanc</b>', 'Cendres', 'L’Herbier', 'La Reine', 'Marais'];
const tv = (i) => ({ id: i, name: N[i % 10], first_air_date: '2024-02-0' + (i % 9 + 1), poster_path: `/p${i}.jpg`, backdrop_path: `/b${i}.jpg`, overview: 'Un résumé en français assez long pour tenir sur deux lignes.', genre_ids: [18] });
const mv = (i) => ({ id: i, title: 'Film ' + N[i % 10], release_date: i === 3 ? iso(5) : '2023-05-01', poster_path: i % 4 ? `/m${i}.jpg` : null, backdrop_path: '/x.jpg', overview: 'Résumé du film.' });
const season = (id, n) => ({ season_number: n, episodes: Array.from({ length: 8 }, (_, k) => ({ episode_number: k + 1, name: `Titre ${n}-${k + 1}`, air_date: n < 2 ? '2024-01-0' + (k + 1) : iso((k - 4) * 7 + 2), runtime: 50, vote_average: 7 + (k * 3 % 5) / 3, vote_count: 9, still_path: '/s.jpg', overview: 'Résumé épisode.' })) });
const pageOf = (f) => ({ page: 1, total_pages: 2, results: Array.from({ length: 12 }, (_, i) => f(i + 1)) });
function mock(u) {
  const p = u.pathname.slice(2); let m;
  if (p === '/find/9005') return [200, { tv_results: [{ id: 5 }] }];
  if (p === '/find/9001') return [200, { tv_episode_results: [{ show_id: 5, season_number: 1, episode_number: 6 }], tv_results: [], movie_results: [] }];
  if (u.searchParams.get('api_key') !== 'a'.repeat(32)) return [401, {}];
  if (p.startsWith('/genre')) return [200, { genres: u.searchParams.get('language') === 'en-US' ? [{ id: 18, name: 'Drama' }, { id: 35, name: 'Comedy' }] : [{ id: 18, name: 'Drame' }, { id: 35, name: 'Comédie' }] }];
  if (p.startsWith('/watch')) return [200, { results: ['Netflix', 'Canal+'].map((x, i) => ({ provider_id: i + 1, provider_name: x, logo_path: '/l.png', display_priority: i })) }];
  if (m = p.match(/^\/tv\/(\d+)\/season\/(\d+)/)) return [200, season(+m[1], +m[2])];
  const extra = { credits: { cast: N.map((n, i) => ({ id: i, name: 'Actrice ' + i, character: n, profile_path: null })) }, videos: { results: [{ site: 'YouTube', type: 'Trailer', key: 'abc', name: 'VF', iso_639_1: 'fr' }] }, 'watch/providers': { results: Object.fromEntries(['FR', 'US'].map((c) => [c, { flatrate: [{ provider_id: 1, provider_name: 'Netflix', logo_path: '/l.png' }] }])) }, vote_average: 8.12, vote_count: 1234, genres: [{ id: 18, name: 'Drame' }, { id: 9, name: 'Mystère' }] };
  if (m = p.match(/^\/tv\/(\d+)$/)) { const o = { ...tv(+m[1]), ...extra, recommendations: pageOf(tv), number_of_seasons: 2, status: 'Returning Series', networks: [{ name: 'Canal+' }], seasons: [0, 1, 2].map((n) => ({ season_number: n })) }; for (const a of (u.searchParams.get('append_to_response') || '').split(',')) if (a.startsWith('season/')) o[a] = season(1, +a.slice(7)); return [200, o]; }
  if (m = p.match(/^\/movie\/(\d+)$/)) return [200, { ...mv(+m[1]), ...extra, recommendations: pageOf(mv), runtime: 112, belongs_to_collection: { id: 5 }, release_dates: { results: [] } }];
  if (p.startsWith('/collection')) return [200, { name: 'La saga', parts: [mv(1), mv(2)] }];
  if (p === '/search/person') return [200, { page: 1, total_pages: 1, results: [{ id: 1, name: 'Actrice 1', known_for: [] }] }];
  if (p === '/person/popular' || p.startsWith('/trending/person')) return [200, pageOf((i) => ({ id: 70 + i, name: 'Vedette ' + i, profile_path: `/v${i}.jpg`, known_for_department: 'Acting', known_for: [tv(i)] }))];
  if (p.startsWith('/person')) return [200, { name: 'Actrice 1', biography: 'Bio.', combined_credits: { cast: [{ ...tv(1), media_type: 'tv' }, { ...mv(1), media_type: 'movie' }] } }];
  return [200, pageOf(/movie/.test(p) ? mv : tv)];
}
// faux Home Assistant : le bouton de l'essai est touché dès que l'appli écoute
globalThis.WebSocket = class { readyState = 1; constructor(u) { this.u = u; globalThis.ear = this; setTimeout(() => this.say({ type: 'auth_required' }), 10); } say(m) { this.onmessage?.({ data: JSON.stringify(m) }); } close() { this.readyState = 3; this.onclose?.(); } send(t) { const m = JSON.parse(t); if (m.type === 'auth') this.say({ type: m.access_token === 'x' && this.u === 'ws://supervisor/core/websocket' ? 'auth_ok' : 'auth_invalid' }); else if (m.type.startsWith('lovelace/')) { if (m.type.endsWith('create')) globalThis.mod = [{ id: 'm', url: m.url }]; if (m.type.endsWith('delete')) globalThis.mod = []; console.log('tableau', m.type); this.say({ id: m.id, type: 'result', success: true, result: globalThis.mod || [] }); } else if (m.type.startsWith('config/')) this.say({ id: m.id, type: 'result', success: true, result: m.type.endsWith('auth/list') ? [{ id: 'a'.repeat(32), is_owner: true, is_active: true, group_ids: ['system-admin'] }, { id: 'b'.repeat(32), is_active: true, group_ids: ['system-users'] }] : [{ entity_id: 'media_player.tele', platform: 'androidtv' }, { entity_id: 'media_player.enceinte', platform: 'cast' }, { entity_id: 'media_player.plex_tele', platform: 'plex' }] }); else if (m.type === 'subscribe_events') { this.on = m.event_type; } else this.say({ id: m.id, type: 'pong' }); } };
let step = 0; const real = globalThis.fetch;
globalThis.fetch = async (x, o) => {
  const u = new URL(x);
  if (u.host === 'api.themoviedb.org') { const [s, v] = mock(u); return Response.json(v, { status: s }); }
  if (u.host === 'enligne.test') return real('http://127.0.0.1:8790' + u.pathname, o);
  const maison = await services(u, o); if (maison) return maison;
  if (u.pathname === '/core/api/states') return Response.json([{ entity_id: 'media_player.tele', state: 'off', attributes: { friendly_name: 'Télé du salon' } }, { entity_id: 'media_player.enceinte', state: 'idle', attributes: {} }, { entity_id: 'media_player.plex_tele', state: 'unavailable', attributes: { friendly_name: 'Plex' } }]);
  if (/services\/(androidtv|media_player)\//.test(u.pathname)) { console.log('télé', u.pathname.slice(19), o.body); return Response.json([]); }
  if (u.pathname === '/core/api/services') return Response.json([{ domain: 'notify', services: { mobile_app_telephone_d_ana: {}, mobile_app_tablette: {}, persistent_notification: {} } }]);
  if (u.pathname.startsWith('/core/api/states/')) { const k = u.pathname.slice(17), all = globalThis.capteurs ||= {}; if (o.method === 'DELETE') { delete all[k]; return Response.json({}); } if (o.body) { all[k] = JSON.parse(o.body); console.log('capteur', k, all[k].state); } return Response.json(all[k] || {}, { status: all[k] ? 200 : 404 }); }
  if (u.pathname === '/core/api/template' && o.body.includes('states.person |')) return new Response('Ana');
  if (u.pathname === '/core/api/template') return Response.json([{ id: 'mobile_app_telephone_d_ana', name: 'Pixel', who: ['a'.repeat(32), 'c'.repeat(32)] }, { id: 'mobile_app_tablette', name: 'iPad', who: [] }]);
  if (u.pathname.startsWith('/core/api/services/notify/')) { const b = JSON.parse(o.body); console.log('envoyé', u.pathname.slice(26), b.title, '|', b.message, '|', b.data.url); const a = b.data.actions?.[0]?.action; if (a) setTimeout(() => globalThis.ear?.on === 'mobile_app_notification_action' && globalThis.ear.say({ id: 1, type: 'event', event: { data: { action: a } } }), 50); return Response.json([]); }
  if (u.host === 'supervisor') return Response.json({ result: 'ok', data: { slug: 'x_popcorn_cine', network: { '8377/tcp': 9377 } } });
  if (u.host === 'ia.test') { const b = JSON.parse(o.body); if (b.model !== 'essai' || !b.tools.length) return Response.json({}, { status: 400 }); return Response.json({ choices: [{ message: step++ % 2 ? { content: '<think>bla</think>Regarde Vertige.' } : { content: '', tool_calls: [{ id: 'a', type: 'function', function: { name: 'a_voir', arguments: '{}' } }] } }] }); }
  throw new Error('réseau ' + u);
};

// faux Seerr, Radarr, Sonarr et Plex : chacun refuse une mauvaise clé, et garde ce qu'on lui demande
const GO = 1073741824, prof = [{ id: 4, name: 'HD-1080p' }, { id: 5, name: 'Ultra-HD' }];
const film = (id, tmdbId, title, more = {}) => ({ id, tmdbId, title, year: 2023, runtime: 112, originalLanguage: { id: 1, name: 'English' }, monitored: true, hasFile: false, isAvailable: true, sizeOnDisk: 0, path: '/data/films/' + id, ...more }), fichier = (r, g, d) => ({ hasFile: true, sizeOnDisk: g * GO, movieFile: { dateAdded: iso(-d), size: g * GO, quality: { quality: { resolution: r } } } });
let films = [film(1, 1, 'Movie One', fichier(1080, 8.2, 2)), film(2, 2, 'Movie Two', fichier(2160, 41, 9)), film(3, 3, 'Movie Three', { isAvailable: false }), film(4, 4, 'Movie Four'), film(5, 5, 'Movie Five'), film(6, 6, 'Movie Six', fichier(1080, 11, 30))];
const serie = (id, tmdbId, title, s1, s2, more = {}) => ({ id, title, year: 2024, runtime: 45, monitored: true, status: 'continuing', monitorNewItems: 'all', path: '/data/series/' + id, added: iso(-id), ...(tmdbId ? { tmdbId } : { tvdbId: 9005 }), seasons: [[1, s1], [2, s2]].map(([n, a]) => ({ seasonNumber: n, monitored: a > 0, statistics: { episodeFileCount: a, episodeCount: a ? n < 2 ? 8 : 4 : 0, totalEpisodeCount: 8, sizeOnDisk: a * 2.1 * GO } })), statistics: { sizeOnDisk: (s1 + s2) * 2.1 * GO }, ...more });
let series = [serie(1, 0, 'Show Five', 8, 0), serie(2, 2, 'Show Two', 8, 4), serie(3, 3, 'Show Three', 3, 0)];
let demandes = [{ id: 1, status: 2, type: 'movie', createdAt: iso(-1) + 'T10:00:00Z', media: { tmdbId: 4, mediaType: 'movie', status: 3 }, seasons: [], requestedBy: { displayName: 'Ana' } }, { id: 2, status: 1, type: 'tv', createdAt: iso(-2) + 'T10:00:00Z', media: { tmdbId: 8, mediaType: 'tv', status: 2 }, seasons: [{ seasonNumber: 1 }], requestedBy: { displayName: 'Léo' } }];
async function services(u, o = {}) {
  const nom = /^(seerr|radarr|sonarr|plex)\.test$/.exec(u.hostname)?.[1]; if (!nom) return null;
  const key = o.headers['x-api-key'] || o.headers['x-plex-token'], p = u.pathname, m = o.method || 'GET', b = o.body && JSON.parse(o.body), J = (v, status = 200) => Response.json(v, { status }); if (key !== nom + '-cle-1234') return J({ message: 'non' }, 401);
  if (m !== 'GET') console.log('maison', nom, m, p + u.search, o.body || '');
  if (p.endsWith('/system/status')) return J({ appName: nom === 'radarr' ? 'Radarr' : 'Sonarr' }); if (p.endsWith('/qualityprofile')) return J(prof); if (p.endsWith('/history/since')) return J([]);
  if (p.endsWith('/diskspace')) return J([{ path: '/', freeSpace: 20 * GO, totalSpace: 60 * GO }, { path: '/data', freeSpace: 1240 * GO, totalSpace: 7400 * GO }]); if (p.endsWith('/rootfolder')) return J([{ path: '/data/' + (nom === 'radarr' ? 'films' : 'series'), freeSpace: 1240 * GO }]);
  if (p.endsWith('/command')) return J({ id: 1 }, 201);
  if (p === '/api/v3/release') {
    if (m === 'POST') { if (b.guid === 'g-casse') return J({ message: 'client' }, 409); return J({}); } await new Promise((ok) => setTimeout(ok, 1500));
    const v = (i, title, r, g, l, x = {}) => ({ guid: 'g' + i, indexerId: 3, indexer: 'Site ' + (1 + i % 2), title, size: g * GO, seeders: 40 - i * 3, protocol: 'torrent', ageHours: i * 30, languages: l.map((name) => ({ name })), quality: { quality: { name: 'WEBDL-' + r + 'p', resolution: r } }, rejected: false, rejections: [], downloadAllowed: true, ...x });
    return J([v(8, 'Movie.2023.MULTi.VFF.1080p.WEB.AV1-NEUF', 1080, 4, ['French']), v(7, 'Movie.2023.MULTi.VFF.1080p.BluRay.REMUX.AVC-LOURD', 1080, 34, ['French']), v(1, 'Movie.2023.MULTi.VFF.1080p.WEB-DL.x264-AAA', 1080, 6.4, ['French', 'English']), v(2, 'Movie.2023.TRUEFRENCH.720p.WEB.x264-BBB', 720, 2.1, ['French']), v(3, 'Movie.2023.VOSTFR.1080p.WEB.x264-CCC', 1080, 5, ['English']), v(4, 'Movie.2023.2160p.WEB-DL.DV.HDR.H265-DDD', 2160, 22.8, ['English'], { rejected: true, rejections: ['WEBDL-2160p is not wanted in profile'] }), { ...v(5, 'Movie.2023.FRENCH.1080p.BluRay-CASSE', 1080, 9, ['French']), guid: 'g-casse' }, v(6, 'Autre.Film', 1080, 9, [], { downloadAllowed: false, rejected: true })]);
  }
  if (nom === 'seerr') {
    if (p === '/api/v1/auth/me') return J({ id: 1 }); if (p.startsWith('/api/v1/settings/')) return J([{ id: 7, isDefault: true, is4k: false }]);
    if (p === '/api/v1/request' && m === 'POST') { if (demandes.some((d) => d.media.tmdbId === b.mediaId && d.media.mediaType === b.mediaType)) return J({ message: 'Request for this media already exists.' }, 409); demandes.unshift({ id: 9, status: 2, type: b.mediaType, createdAt: new Date().toISOString(), media: { tmdbId: b.mediaId, mediaType: b.mediaType, status: 3 }, seasons: (b.seasons || []).map((n) => ({ seasonNumber: n })), requestedBy: { displayName: 'Ana' } }); if (b.mediaType === 'tv') series.push(serie(9, b.mediaId, 'Neuve', 0, 0, { monitorNewItems: 'none' })); return J({ id: 9 }, 201); }
    if (p === '/api/v1/request') return J({ results: demandes }); if (m === 'DELETE') { demandes = demandes.filter((d) => 'x' + d.media.tmdbId !== p.split('/').pop()); return new Response(null, { status: 204 }); } return J({ mediaInfo: { id: 'x' + p.split('/').pop() } });
  }
  if (nom === 'plex') { if (p === '/identity') return J({ MediaContainer: { machineIdentifier: 'abc123' } }); if (p === '/library/sections') return J({ MediaContainer: { Directory: [{ key: '1', type: 'movie' }, { key: '2', type: 'show' }] } }); if (p.endsWith('/allLeaves')) return J({ MediaContainer: { Metadata: Array.from({ length: 8 }, (_, i) => ({ ratingKey: String(700 + i), parentIndex: 1, index: i + 1 })) } }); return J({ MediaContainer: { Metadata: p.includes('/1/') ? [{ ratingKey: '501', Guid: [{ id: 'tmdb://1' }] }] : [{ ratingKey: '600', Guid: [{ id: 'tmdb://5' }] }] } }); }
  if (nom === 'radarr') {
    if (p === '/api/v3/movie') return J(films); if (p === '/api/v3/queue') return J({ records: globalThis.fini5 ? [] : [{ id: 55, movieId: 5, size: 10 * GO, sizeleft: 5.7 * GO, timeleft: '00:24:10', trackedDownloadStatus: 'ok' }] });
    if (p === '/api/v3/queue/bulk') { globalThis.fini5 = true; return J({}); } const n = +p.split('/').pop(); if (m === 'DELETE') { films = films.filter((x) => x.id !== n); return J({}); } return J(films.find((x) => x.id === n));
  }
  if (p === '/api/v3/series') return J(series); if (p === '/api/v3/queue') return J({ records: [{ seriesId: 3, seasonNumber: 1, episode: { episodeNumber: 4 }, size: 2 * GO, sizeleft: 0.4 * GO, timeleft: '00:05:00' }] });
  if (p === '/api/v3/episode') { const x = series.find((y) => y.id === +u.searchParams.get('seriesId')); return J(x.seasons.flatMap((s) => season(1, s.seasonNumber).episodes.map((e) => { const la = e.episode_number <= s.statistics.episodeFileCount; return { id: x.id * 1000 + s.seasonNumber * 100 + e.episode_number, seasonNumber: s.seasonNumber, episodeNumber: e.episode_number, hasFile: la, monitored: s.monitored, airDateUtc: e.air_date + 'T20:00:00Z', ...(la && { episodeFileId: x.id * 1000 + e.episode_number, episodeFile: { quality: { quality: { resolution: 1080 } } } }) }; }))); }
  if (p === '/api/v3/episodefile') return J([{ id: 11, seasonNumber: 1 }, { id: 12, seasonNumber: 2 }]); if (p.startsWith('/api/v3/episode')) return J({});
  const n = +p.split('/').pop(), i = series.findIndex((x) => x.id === n); if (m === 'DELETE') { series.splice(i, 1); return J({}); } if (m === 'PUT') { series[i] = b; return J(b, 202); } return i < 0 ? J({ message: 'NotFound' }, 404) : J(structuredClone(series[i]));
}
