// Chargé avant le serveur pendant les tests : faux TMDB, faux Supervisor et faux service d'IA.
const iso = (n) => { const d = new Date(Date.now() + n * 864e5); return d.toISOString().slice(0, 10); };
const N = ['Le Phare', 'Ligne de nuit', 'Orbite basse', 'Sel et Fer', 'Studio 12', 'Vertige <b>blanc</b>', 'Cendres', 'L’Herbier', 'La Reine', 'Marais'];
const tv = (i) => ({ id: i, name: N[i % 10], first_air_date: '2024-02-0' + (i % 9 + 1), poster_path: `/p${i}.jpg`, backdrop_path: `/b${i}.jpg`, overview: 'Un résumé en français assez long pour tenir sur deux lignes.', genre_ids: [18] });
const mv = (i) => ({ id: i, title: 'Film ' + N[i % 10], release_date: i === 3 ? iso(5) : '2023-05-01', poster_path: i % 4 ? `/m${i}.jpg` : null, backdrop_path: '/x.jpg', overview: 'Résumé du film.' });
const season = (id, n) => ({ season_number: n, episodes: Array.from({ length: 8 }, (_, k) => ({ episode_number: k + 1, name: `Titre ${n}-${k + 1}`, air_date: n < 2 ? '2024-01-0' + (k + 1) : iso((k - 4) * 7 + 2), runtime: 50, vote_average: 7 + (k * 3 % 5) / 3, vote_count: 9, still_path: '/s.jpg', overview: 'Résumé épisode.' })) });
const pageOf = (f) => ({ page: 1, total_pages: 2, results: Array.from({ length: 12 }, (_, i) => f(i + 1)) });
function mock(u) {
  const p = u.pathname.slice(2); let m;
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
globalThis.WebSocket = class { readyState = 1; constructor(u) { this.u = u; globalThis.ear = this; setTimeout(() => this.say({ type: 'auth_required' }), 10); } say(m) { this.onmessage?.({ data: JSON.stringify(m) }); } close() { this.readyState = 3; this.onclose?.(); } send(t) { const m = JSON.parse(t); if (m.type === 'auth') this.say({ type: m.access_token === 'x' && this.u === 'ws://supervisor/core/websocket' ? 'auth_ok' : 'auth_invalid' }); else if (m.type.startsWith('lovelace/')) { if (m.type.endsWith('create')) globalThis.mod = [{ id: 'm', url: m.url }]; if (m.type.endsWith('delete')) globalThis.mod = []; console.log('tableau', m.type); this.say({ id: m.id, type: 'result', success: true, result: globalThis.mod || [] }); } else if (m.type === 'subscribe_events') { this.on = m.event_type; } else this.say({ id: m.id, type: 'pong' }); } };
let step = 0; const real = globalThis.fetch;
globalThis.fetch = async (x, o) => {
  const u = new URL(x);
  if (u.host === 'api.themoviedb.org') { const [s, v] = mock(u); return Response.json(v, { status: s }); }
  if (u.host === 'enligne.test') return real('http://127.0.0.1:8790' + u.pathname, o);
  if (u.pathname === '/core/api/services') return Response.json([{ domain: 'notify', services: { mobile_app_telephone_d_ana: {}, mobile_app_tablette: {}, persistent_notification: {} } }]);
  if (u.pathname.startsWith('/core/api/states/')) { const k = u.pathname.slice(17), all = globalThis.capteurs ||= {}; if (o.method === 'DELETE') { delete all[k]; return Response.json({}); } if (o.body) { all[k] = JSON.parse(o.body); console.log('capteur', k, all[k].state); } return Response.json(all[k] || {}, { status: all[k] ? 200 : 404 }); }
  if (u.pathname === '/core/api/template' && o.body.includes('states.person |')) return new Response('Ana');
  if (u.pathname === '/core/api/template') return Response.json([{ id: 'mobile_app_telephone_d_ana', name: 'Pixel', who: ['a'.repeat(32), 'c'.repeat(32)] }, { id: 'mobile_app_tablette', name: 'iPad', who: [] }]);
  if (u.pathname.startsWith('/core/api/services/notify/')) { const b = JSON.parse(o.body); console.log('envoyé', u.pathname.slice(26), b.title, '|', b.message, '|', b.data.url); const a = b.data.actions?.[0]?.action; if (a) setTimeout(() => globalThis.ear?.on === 'mobile_app_notification_action' && globalThis.ear.say({ id: 1, type: 'event', event: { data: { action: a } } }), 50); return Response.json([]); }
  if (u.host === 'supervisor') return Response.json({ result: 'ok', data: { slug: 'x_popcorn_cine', network: { '8377/tcp': 9377 } } });
  if (u.host === 'ia.test') { const b = JSON.parse(o.body); if (b.model !== 'essai' || !b.tools.length) return Response.json({}, { status: 400 }); return Response.json({ choices: [{ message: step++ % 2 ? { content: '<think>bla</think>Regarde Vertige.' } : { content: '', tool_calls: [{ id: 'a', type: 'function', function: { name: 'a_voir', arguments: '{}' } }] } }] }); }
  throw new Error('réseau ' + u);
};
