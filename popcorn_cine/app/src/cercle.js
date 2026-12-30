// Le cercle (Communauté, réactions, soirées à deux), pour les deux façons d'y arriver : l'appli elle-même,
// et la version Home Assistant de la même personne, par son adresse de synchronisation. Là-bas, rien du cercle n'est enregistré.
import { picture } from './images.js';
import { duosOf, duoOf, duoApi } from './duo.js';
import { ensembleOf, ensembleApi } from './ensemble.js';
import { self, peopleApi, accountOf } from './people.js';

// `path` : people, people/<personne>, people/pic/<personne>, people/reacts/<série>, duo, duo/<soirée> ou ensemble. Rend un objet, une image, ou null si cela n'existe plus.
export async function circleApi({ DB, user, owner = false, headers = {}, tell }, path, known, body) {
  if (body) {
    if (path === 'duo') return duoApi(DB, user, body, tell);
    if (path === 'ensemble') { await ensembleApi(DB, user, body, tell); path = 'people'; body = undefined; }
    if (path !== 'people') return null;
  } else {
    if (path.startsWith('people/pic/')) { const of = await accountOf(DB, path.slice(11)); return of && picture(DB, of, 'avatar', headers); }
    if (path.startsWith('duo/')) return /^duo\/[0-9a-f]{16}$/.test(path) ? duoOf(DB, user, path.slice(4), known) : null;
    if (!/^people(\/|$)/.test(path)) return null;
  }
  const v = await peopleApi(DB, user, owner, body ? '' : path.slice(7), body, tell);
  return v?.people ? { ...v, duos: await duosOf(DB, user), ...await ensembleOf(DB, user) } : v;
}

// Demande de la version Home Assistant : { path, n, body }. Jamais en propriétaire : ni invitations, ni adresses e-mail.
export async function circleHook(request, DB, token, tell) {
  const headers = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }, say = (v, status = 200) => new Response(JSON.stringify(v), { status, headers: { ...headers, 'content-type': 'application/json' } });
  const user = request.method === 'POST' && await DB.prepare("SELECT user FROM settings WHERE key='pair' AND value=?1").bind(token).first('user');
  if (!user) return say({}, 404);
  if (!(Number(request.headers.get('content-length')) <= 1e6)) return say({}, 413);
  const m = await request.json().catch(() => null), thing = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  if (!thing(m) || typeof m.path !== 'string' || m.body != null && !thing(m.body)) return say({}, 400);
  try {
    const { me } = await self(DB, user), v = await circleApi({ DB, user, headers, tell }, m.path, Number(m.n), m.body ?? undefined);
    return v instanceof Response ? v : say({ me, v: v || null });
  } catch (e) { if (e instanceof RangeError) return say({ error: e.message }, 400); throw e; }
}
