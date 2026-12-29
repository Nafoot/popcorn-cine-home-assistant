// Garde le même suivi que l'appli en ligne : envoie ce qui a changé ici, reçoit ce qui a changé là-bas.
import { apply, delta, top, touch, valid, PAGE } from './src/pair.js';

const ADDRESS = /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}\/hook\/sync\/[0-9a-f]{48}$/i;
const say = (m) => { throw new RangeError(m); };
const WHY = { 404: 'Cette adresse n’existe plus. Crée-en une nouvelle dans l’appli en ligne.', 503: 'La limite gratuite de l’appli en ligne est atteinte. La synchro reprendra toute seule.' };

export function pairing(DB) {
  const running = new Map(), quiet = new Map(), failed = new Map(), wait = new Map();
  const load = async (user) => { const v = await DB.prepare("SELECT value FROM settings WHERE user=?1 AND key='link'").bind(user).first('value'); return v ? JSON.parse(v) : null; };
  // N'écrit que si l'adresse n'a pas été changée ou retirée entre-temps.
  const keep = (user, s) => DB.prepare("UPDATE settings SET value=?2 WHERE user=?1 AND key='link' AND value->>'url'=?3").bind(user, JSON.stringify(s), s.url);

  async function send(url, body) {
    let r;
    try { r = await fetch(url, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(60000), headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); } catch { say('L’appli en ligne ne répond pas. Nouvel essai dans une minute.'); }
    if (r.status !== 200) throw Object.assign(new RangeError(WHY[r.status] || `L’appli en ligne a refusé la synchro (${r.status}).`), { status: r.status });
    const v = await r.json().catch(() => null);
    if (!v || !Array.isArray(v.rows) || !Number.isInteger(v.cursor)) say('Réponse inattendue de l’appli en ligne.');
    for (let i = 0; i < v.rows.length; i += PAGE) if (!valid(v.rows.slice(i, i + PAGE))) say('Réponse inattendue de l’appli en ligne.');
    return v;
  }
  // Applique ce qui est reçu. Ce qui vient d'arriver n'est pas à renvoyer, sauf si autre chose a changé ici pendant l'échange.
  async function receive(user, s, v, sent) {
    const done = await DB.batch([top(DB, user), ...(v.rows.length ? apply(DB, user, v.rows, s.l) : []), top(DB, user)]), before = done[0].results[0].n, after = done[done.length - 1].results[0].n; // d'un seul tenant : rien ne peut s'intercaler
    if (after > before) await touch(DB, user, before).run();
    s.l = before === sent ? after : sent; s.r = v.cursor; s.at = new Date().toISOString();
    await keep(user, s).run();
  }
  async function exchange(user) {
    const s = await load(user); if (!s) return;
    if (s.first) {
      let sent = 0;
      for (let page; ;) { page = (await delta(DB, user, sent).all()).results; if (!page.length) break; const rows = page.map((x) => JSON.parse(x.j)).filter((x) => x[2]); if (rows.length) await send(s.url, { since: -1, first: true, rows }); sent = page[page.length - 1].n; }
      const v = await send(s.url, { since: 0, rows: [] });
      s.l = sent; delete s.first; return receive(user, s, v, sent);
    }
    for (let turn = 0; turn < 200; turn++) {
      const page = (await delta(DB, user, s.l).all()).results, sent = page.length ? page[page.length - 1].n : s.l, v = await send(s.url, { since: s.r, rows: page.map((x) => JSON.parse(x.j)) });
      await receive(user, s, v, sent);
      if (!v.more && page.length < PAGE) return;
    }
  }
  // Une seule synchro à la fois par personne.
  function run(user) {
    if (!running.has(user)) running.set(user, exchange(user).then(() => { failed.delete(user); }, (e) => { if (!(e instanceof RangeError)) console.error('synchro', e.message); failed.set(user, { text: e instanceof RangeError ? e.message : 'La synchro a échoué. Nouvel essai dans une minute.', until: Date.now() + (e.status ? 9e5 : 0) }); }).finally(() => running.delete(user)));
    return running.get(user);
  }
  // Le cercle de l'appli en ligne, lu ou modifié à la demande. Ce qui vient d'être coché ici part d'abord : on ne réagit qu'à un épisode vu.
  async function circle(user, m) {
    const s = await load(user), late = 'L’appli en ligne ne répond pas. Réessaie dans un instant.'; if (!s) say(WHY[404]);
    if (!m.body && quiet.get(user) > Date.now()) say(late); // en panne : la Communauté n'attend pas à chaque fois
    if (m.body?.do === 'react' || m.path.startsWith('people/reacts/')) { await running.get(user); const now = await load(user); if (now && !now.first && await top(DB, user).first('n') > now.l) await run(user); }
    let r, v;
    try { r = await fetch(s.url + '/cercle', { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(12000), headers: { 'content-type': 'application/json' }, body: JSON.stringify(m) }); v = r.headers.get('content-type') === 'image/jpeg' ? await r.arrayBuffer() : await r.json().catch(() => null); } catch { quiet.set(user, Date.now() + 45000); say(late); }
    quiet.delete(user);
    if (r.status === 400 && typeof v?.error === 'string') say(v.error);
    if (r.status !== 200 || !v) say(r.status === 503 ? 'La limite gratuite de l’appli en ligne est atteinte. Réessaie plus tard.' : WHY[r.status] || late);
    return v instanceof ArrayBuffer ? { v: new Response(v, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } }) } : v;
  }
  const linked = async () => (await DB.prepare("SELECT user FROM settings WHERE key='link'").all()).results.map((r) => r.user);
  const all = async () => { for (const user of await linked()) if (!(failed.get(user)?.until > Date.now())) run(user); };
  const status = async (user) => { const s = await load(user); return s ? { host: new URL(s.url).hostname, at: s.at || '', err: failed.get(user)?.text || '' } : {}; };

  // Une autre adresse, ou plus d'adresse : ce que l'on savait du cercle en ligne ne vaut plus.
  const forget = (user) => { quiet.delete(user); return DB.prepare("DELETE FROM settings WHERE user=?1 AND key='cercle'").bind(user).run(); };

  return {
    status, circle,
    async linked(user) { const s = await load(user); return s ? new URL(s.url).hostname : ''; },
    async change(user, body) {
      if (body.do === 'link') {
        const url = String(body.url || '').trim(); if (!ADDRESS.test(url)) say('Cette adresse n’est pas une adresse de synchronisation.');
        await running.get(user); failed.delete(user); await forget(user);
        await DB.prepare("INSERT OR REPLACE INTO settings (user,key,value) VALUES (?1,'link',?2)").bind(user, JSON.stringify({ url, l: 0, r: 0, first: true })).run(); await run(user);
      } else if (body.do === 'now') { failed.delete(user); await run(user); }
      else if (body.do === 'off') { await DB.prepare("DELETE FROM settings WHERE user=?1 AND key='link'").bind(user).run(); failed.delete(user); await forget(user); }
      else say('Demande refusée.');
      return status(user);
    },
    soon() { if (wait.has('t')) return; wait.set('t', setTimeout(() => { wait.delete('t'); all().catch((e) => console.error('synchro', e.message)); }, 2000)); },
    start() { all().catch(() => {}); setInterval(() => all().catch((e) => console.error('synchro', e.message)), 60000).unref(); },
  };
}
