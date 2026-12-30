// Les amis de l'appli en ligne, dans le compte qui y est relié, et seulement là. Ils se lisent à chaque demande et ne sont pas enregistrés ici.
// Les autres comptes de la maison restent dans le cercle, avec leur propre identifiant : c'est lui qui dit de quel côté va une demande.
import { circleApi } from './cercle.js';
import { self } from './people.js';

// Ce qu'on montre n'a qu'un seul réglage, celui de l'appli en ligne ; `cercle` en garde la dernière valeur : { me, show }.
const kept = async (DB, user) => { const v = await DB.prepare("SELECT value FROM settings WHERE user=?1 AND key='cercle' AND EXISTS (SELECT 1 FROM settings WHERE user=?1 AND key='link')").bind(user).first('value'); return v ? JSON.parse(v) : null; };
export async function me(DB, user) { const v = await self(DB, user), far = await kept(DB, user); return far ? { ...v, show: far.show } : v; }

const both = (a, b) => ['v', 's', 'n'].filter((k) => a.includes(k) && b.includes(k)).join('');
const latest = (a, b, max) => [...a, ...b].sort((x, y) => x.at < y.at ? 1 : -1).slice(0, max);
const groups = (a, b, add) => { const o = { ...a }; for (const [k, x] of Object.entries(b)) o[k] = k in o ? add(o[k], x) : x; return o; };
const reacts = (a, b) => b ? { mine: { ...a.mine, ...b.mine }, seen: groups(a.seen, b.seen, (x, y) => [...x, ...y]), hidden: groups(a.hidden, b.hidden, (x, y) => x + y) } : a;

export async function farApi(ctx, path, known, body) {
  const { DB, user, pair } = ctx, near = (p = path, b = body) => circleApi(ctx, p, known, b), host = await pair.linked(user);
  if (!host) return near();
  const far = async (p = path, b = body) => (await pair.circle(user, { path: p, n: known, body: b })).v;
  const here = async (table, id) => !!await DB.prepare(`SELECT 1 AS ok FROM ${table} WHERE id=?1`).bind(String(id)).first('ok');
  const side = async (table, id) => await here(table, id) ? near() : far();
  const soft = async (work) => { try { return await work(); } catch (e) { if (e instanceof RangeError) return null; throw e; } };

  // Les deux cercles réunis. Sans réponse de l'appli en ligne, il reste les comptes de la maison, et la raison.
  async function circle(done) {
    let a = await near('people', null), b = done, err = '';
    if (!b) try { b = await pair.circle(user, { path: 'people' }); } catch (e) { if (!(e instanceof RangeError)) throw e; err = e.message; }
    if (!b?.v?.people) { const k = await kept(DB, user); return { ...a, ...(k && { show: k.show }), far: { host, err } }; }
    // Un compte de la maison ne voit jamais plus que ce que le réglage affiché annonce.
    const show = b.v.show, want = show === null ? a.show : a.show === null ? show.includes('s') ? 's' : '' : both(a.show, show);
    if (want !== a.show) a = await near('people', { do: 'show', show: want });
    await DB.prepare("INSERT INTO settings (user,key,value) VALUES (?1,'cercle',?2) ON CONFLICT (user,key) DO UPDATE SET value=excluded.value WHERE value<>excluded.value").bind(user, JSON.stringify({ me: b.me, show })).run();
    // Quelqu'un de la maison peut aussi être un ami en ligne : une seule ligne, celle que l'on suit.
    const twins = (await DB.prepare("SELECT p.id, s.value->>'me' AS far FROM settings s JOIN people p ON p.user=s.user WHERE s.key='cercle' AND s.user<>?1").bind(user).all()).results, drop = new Set();
    for (const t of twins) { const x = a.people.find((p) => p.id === t.id), y = b.v.people.find((p) => p.id === t.far); if (x && y) drop.add(x.follow && !y.follow ? y.id : x.id); }
    return { ...a, show, asks: [...a.asks, ...b.v.asks], recos: latest(a.recos, b.v.recos, 50), reacts: latest(a.reacts, b.v.reacts, 20), duos: latest(a.duos, b.v.duos, 60), people: [...a.people, ...b.v.people].filter((p) => !drop.has(p.id)), far: { host, err },
      ...Object.fromEntries(['replies', 'avis', 'lists', 'wishes', 'sent', 'chez'].map((k) => [k, [...a[k], ...(b.v[k] || [])]])), nas: a.nas || !!b.v.nas };
  }
  const online = async (b, p = 'people') => ({ ...await pair.circle(user, { path: p, body: b }) });

  if (!body) {
    if (path === 'people') return circle();
    if (path.startsWith('duo/')) return side('duos', path.slice(4));
    if (path.startsWith('people/reacts/')) return reacts(await near(), await soft(far));
    return side('people', path.split('/').pop());
  }
  if (path === 'duo') return body.do === 'new' ? side('people', body.who) : side('duos', body.id);
  const id = String(body.id);
  // Entre proches (ensemble.js) : une liste ou une demande vit d'un seul côté, celui des personnes concernées.
  if (path === 'ensemble') {
    const send = async (home) => home ? (await near(), circle()) : circle(await online(body, path));
    if (body.do === 'nas') { await near(); return send(false); }
    if (body.do === 'arrive') { await near(); return send(false); }
    if (body.do === 'liste') { const l = []; for (const x of Array.isArray(body.who) ? body.who : []) l.push(await here('people', x)); if (new Set(l).size > 1) throw new RangeError('Une liste ne peut pas réunir la maison et tes amis en ligne. Fais-en deux.'); return send(!!l[0]); }
    return send(await here(['repondre', 'read', 'demande'].includes(body.do) ? 'people' : ['reponse', 'vue'].includes(body.do) ? 'wishes' : 'commons', id));
  }
  if (body.do === 'show') { const done = await online(body); await near(); return circle(done); }
  if (body.do === 'card') { await near(); return far(); }
  if (body.do === 'react') { const b = await far(), a = await soft(near); return reacts(a || await near('people/reacts/' + id, null), b); }
  if (body.do === 'reco') {
    const to = [...new Set(Array.isArray(body.to) ? body.to.map(String) : [])], mine = []; for (const x of to) if (await here('people', x)) mine.push(x);
    const rest = to.filter((x) => !mine.includes(x)), done = rest.length || !to.length ? await online({ ...body, to: rest }) : null;
    if (mine.length) await near('people', { ...body, to: mine });
    return circle(done);
  }
  // Accepter une demande change ce que l'on montre à tout le monde : les deux côtés suivent.
  if (body.do === 'answer') {
    if (await here('people', id)) {
      await near(); if (!body.add) return circle();
      const now = await online(), show = ['v', 's', 'n'].filter((k) => (now.v.show || '').includes(k) || body.add.includes(k)).join('');
      return circle(show === now.v.show ? now : await online({ do: 'show', show }));
    }
    const done = await online(body); if (body.add && done.v.show) await near('people', { do: 'show', show: done.v.show });
    return circle(done);
  }
  if (await here('people', id)) { await near(); return circle(); }
  return circle(await online(body));
}
