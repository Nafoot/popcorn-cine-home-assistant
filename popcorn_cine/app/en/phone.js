// Prévient les téléphones des sorties, une fois par jour, même quand l'appli est fermée. N'existe que dans Home Assistant.
// Les mêmes règles que la page Notifications (app.js.txt) : titres suivis, pas encore vus, et personnes suivies.
import { arrivals } from './offers.js';
import { arrivee } from './ensemble.js';
const ZONE = process.env.TZ || 'Europe/Paris', LATE = 3; // jours rattrapés si Home Assistant était éteint
const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: ZONE });
const hour = () => Number(new Date().toLocaleTimeString('en-GB', { timeZone: ZONE, hour: '2-digit' }).slice(0, 2));
const shift = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
const pad = (n) => String(n).padStart(2, '0');
const names = (l) => new Intl.ListFormat('en').format(l);
const each = (list, n, fn) => { let i = 0; return Promise.all(Array.from({ length: n }, async () => { while (i < list.length) await fn(list[i++]); })); };
const say = (m) => { throw new RangeError(m); };
const FIRST = { on: false, to: [], eps: true, films: true, plats: true, people: true, eve: false, act: true, recos: true, duos: true, listes: true, demandes: true, prets: true, nas: true, fini: true, hour: 9 };
const cut = (t) => t.length > 22 ? t.slice(0, 21).trimEnd() + '…' : t;

// Demandé à Home Assistant : les appareils qui ont son application, leur nom, et les comptes à qui ils appartiennent.
const DEVICES = `{% set ns = namespace(l=[]) %}{% for d in integration_entities('mobile_app') | map('device_id') | reject('none') | unique %}{% set o = namespace(u=[]) %}{% for p in states.person %}{% if p.attributes.user_id is defined and (p.attributes.device_trackers | default([]) | select('in', device_entities(d)) | list) %}{% set o.u = o.u + [p.attributes.user_id] %}{% endif %}{% endfor %}{% set ns.l = ns.l + [{'id': 'mobile_app_' ~ (device_attr(d, 'name') | slugify), 'name': device_attr(d, 'name_by_user') or device_attr(d, 'name'), 'who': o.u}] %}{% endfor %}{{ ns.l | to_json }}`;

// `core` appelle l'API de Home Assistant, `catalogue` celle de TMDB, `link` donne l'adresse de l'appli dans Home Assistant.
export function phoneApi({ DB, core, link, soon }, catalogue, seance) {
  const later = new Map(), running = new Map();
  const load = async (user) => ({ ...FIRST, ...JSON.parse(await DB.prepare("SELECT value FROM settings WHERE user=?1 AND key='push'").bind(user).first('value') || '{}') });
  const keep = async (user, patch) => { const v = { ...await load(user), ...patch }; await DB.prepare("INSERT OR REPLACE INTO settings (user,key,value) VALUES (?1,'push',?2)").bind(user, JSON.stringify(v)).run(); return v; };

  async function phones(user) {
    const all = await core('services').catch((e) => { console.error('téléphone', e.message); return say('Home Assistant is not responding'); });
    const ids = Object.keys(all.find((x) => x.domain === 'notify')?.services || {}).filter((x) => /^mobile_app_\w{1,100}$/.test(x));
    const known = await core('template', { template: DEVICES }).catch(() => []);
    return ids.map((id) => { const d = known.find((x) => x.id === id); return { id, name: String(d?.name || id.slice(11).replace(/_/g, ' ')).trim(), own: !!d?.who.includes(user) }; }).sort((a, b) => b.own - a.own || (a.name < b.name ? -1 : 1));
  }
  // Rend la liste des appareils que Home Assistant n'a pas pu joindre.
  async function push(to, tag, { title, message, image, actions, again, neuf }) {
    const url = await link(), lost = [];
    const data = { tag: 'popcorn-cine-' + tag, group: 'popcorn-cine', channel: 'Popcorn Ciné', notification_icon: 'mdi:popcorn', color: '#ffd400', ...(url && { url, clickAction: url }), ...(image && { image: 'https://image.tmdb.org/t/p/w500' + image }), ...(actions?.length && { actions }), ...(tag !== 'essai' && !neuf && { alert_once: true }), ...(again && { push: { 'interruption-level': 'passive' } }) };
    for (const id of to) await core('services/notify/' + id, { title, message, data }).catch((e) => { console.error('téléphone', e.message); lost.push(id); });
    return lost;
  }

  // Fiche complète, comme fetchMeta dans l'appli
  async function fiche(tmdb, id) {
    const path = (id[0] === 's' ? 'tv/' : 'movie/') + id.slice(1);
    if (id[0] === 'f') {
      const d = await tmdb(path, { append_to_response: 'release_dates' }); if (!d) return null;
      const cine = (d.release_dates?.results?.find((r) => r.iso_3166_1 === 'US')?.release_dates || []).filter((r) => r.type === 3).map((r) => r.release_date.slice(0, 10)).sort()[0];
      return { title: d.title, poster: d.poster_path, year: (d.release_date || '').slice(0, 4), genres: d.genres.map((g) => g.name), rt: d.runtime || 0, date: cine || d.release_date || '' };
    }
    const d = await tmdb(path, {}); if (!d) return null;
    const nums = d.seasons.map((s) => s.season_number), seasons = [];
    for (let i = 0; i < nums.length; i += 20) {
      const lot = nums.slice(i, i + 20), v = await tmdb(path, { append_to_response: lot.map((n) => 'season/' + n).join(',') });
      for (const n of lot) { const s = v?.['season/' + n]; if (s?.episodes?.length) seasons.push([n, s.episodes.map((e) => [e.episode_number, e.name || 'Episode ' + e.episode_number, e.air_date || '', e.runtime || 0])]); }
    }
    seasons.sort((a, b) => (a[0] || 1e4) - (b[0] || 1e4));
    return { title: d.name, poster: d.poster_path, year: (d.first_air_date || '').slice(0, 4), genres: d.genres.map((g) => g.name), rt: d.episode_run_time?.[0] || d.last_episode_to_air?.runtime || 0, status: d.status, net: d.networks?.[0]?.name || '', seasons };
  }
  // Relit chez TMDB les fiches trop vieilles, que l'appli ouverte aurait relues elle-même.
  async function refresh(user, tmdb) {
    const l = (await DB.prepare("SELECT id, meta_at AS at, meta->>'status' AS status, meta->>'date' AS date FROM tracks WHERE user=?1 AND st='on'").bind(user).all()).results, old = shift(today(), -60), fresh = [];
    const over = (t) => ['Ended', 'Canceled'].includes(t.status) || t.date && t.date < old;
    let failed = 0;
    await each(l.filter((t) => Date.now() - t.at > (over(t) ? 14 : 0.8) * 864e5), 3, async (t) => { if (failed > 5) return; try { const m = await fiche(tmdb, t.id); if (m) fresh.push([t.id, m]); } catch (e) { if (!failed++) console.error('téléphone', e.message); } });
    if (fresh.length) await DB.batch([...fresh.map(([id, m]) => DB.prepare('UPDATE tracks SET meta=?3, meta_at=?4 WHERE user=?1 AND id=?2').bind(user, id, JSON.stringify(m), Date.now())), DB.prepare("INSERT OR REPLACE INTO settings (user,key,value) VALUES (?1,'rev',?2)").bind(user, crypto.randomUUID())]);
  }

  // Ce qui sort aujourd'hui, plus les derniers jours manqués, plus demain si la personne le veut.
  async function releases(user, p, tmdb) {
    const now = today(), next = shift(now, 1), from = [shift(now, -LATE), p.since || ''].sort()[1], out = [];
    const rows = async (sql) => (await DB.prepare(sql).bind(user).all()).results;
    const read = new Set((await rows('SELECT id FROM reads WHERE user=?1')).map((x) => x.id)), seen = new Set((await rows("SELECT title||'.'||s||'.'||e AS k FROM watches WHERE user=?1")).map((x) => x.k)), begun = new Set((await rows('SELECT DISTINCT title FROM watches WHERE user=?1')).map((x) => x.title)), sent = p.sent || {};
    const due = (id, d, key) => { const eve = d === next && p.eve; return (eve || d >= from && d <= now) && !seen.has(key) && !sent[key + (eve ? '-' : '')] && !read.has(`${id}.${d}${eve ? '-' : ''}`); };
    const add = (id, d, keys, o) => out.push({ id, d, eve: d === next, keys: keys.map((k) => k + (d === next ? '-' : '')), ...o });
    const tracks = (await rows("SELECT id, meta FROM tracks WHERE user=?1 AND st='on' AND meta IS NOT NULL")).map((t) => [t.id, JSON.parse(t.meta)]);
    for (const [id, m] of tracks) {
      if (id[0] === 'f') { if (p.films && m.date && due(id, m.date, id + '.0.0')) add(id, m.date, [id + '.0.0'], { title: m.title, pic: m.poster, can: m.date !== next, text: m.date === next ? 'Out tomorrow' : 'The movie is out' }); continue; }
      if (!p.eps) continue;
      const days = new Map(); for (const [s, l] of m.seasons || []) if (s) for (const [e, name, air] of l) if (air && due(id, air, `${id}.${s}.${e}`)) days.set(air, [...days.get(air) || [], { s, e, name }]);
      for (const [d, l] of days) { const x = l[0], num = `S${pad(x.s)}E${pad(x.e)}`; add(id, d, l.map((y) => `${id}.${y.s}.${y.e}`), { title: m.title, pic: m.poster, can: d !== next, text: d === next ? l.length > 1 ? `${l.length} episodes tomorrow` : 'Tomorrow: ' + num : l.length > 1 ? `${l.length} new episodes` : `New episode: ${num}, ${x.name}`, line: l.length > 1 ? '' : d === next ? num + ' tomorrow' : `${num}, ${x.name}` }); }
    }
    if (p.people) {
      const mine = new Set(tracks.map(([id]) => id)), more = new Map();
      await each(await rows('SELECT id, name FROM stars WHERE user=?1 ORDER BY added'), 3, async (star) => {
        const c = (await tmdb('person/' + star.id.slice(1), { append_to_response: 'combined_credits' }).catch(() => null))?.combined_credits || {}, once = new Set();
        for (const x of [...(c.cast || []), ...(c.crew || []).filter((y) => ['Director', 'Creator'].includes(y.job))]) {
          const tv = x.media_type === 'tv', id = (tv ? 's' : 'f') + x.id, d = x.release_date || x.first_air_date || '';
          if (once.has(id) || mine.has(id) || begun.has(id) || x.adult || !due(id, d, id + '.0.0') || tv && (x.genre_ids?.some((g) => g === 10763 || g === 10767) || /^(self|himself|herself)\b/i.test(x.character || ''))) continue; // ni journaux, ni plateaux télé
          once.add(id); const o = more.get(id) || { d, tv, title: x.title || x.name, pic: x.poster_path, by: [] }; o.by.push(star.name); more.set(id, o);
        }
      });
      for (const [id, o] of more) add(id, o.d, [id + '.0.0'], { title: o.title, pic: o.pic, text: `${o.d === next ? o.tv ? 'Tomorrow, show with' : 'Tomorrow, movie with' : o.tv ? 'New show with' : 'New movie with'} ${names(o.by)}` });
    }
    // arrivé sur une plateforme de la personne : remplace la sortie du même film, s'il y en a une
    for (const { id, d, title, pic, on } of p.plats ? await arrivals(DB, user, from) : []) {
      const key = `${id}@${d}`, twin = out.findIndex((x) => x.id === id); if (d > now || sent[key] || read.has(`${id}.${d}`)) continue;
      if (twin >= 0) out.splice(twin, 1);
      add(id, d, [id + '.0.0'], { title, pic, can: true, text: `Available on ${names(on)}`, mark: [key, id + '.0.0'] });
    }
    return out.sort((a, b) => a.eve - b.eve || (a.d < b.d ? 1 : a.d > b.d ? -1 : a.title < b.title ? -1 : 1));
  }
  const TOKEN = () => [...crypto.getRandomValues(new Uint8Array(8))].map((b) => pad(b.toString(16))).join('').toUpperCase();
  const row = (sql, ...v) => DB.prepare(sql).bind(...v).first();
  // Ligne d'épisode déjà cochée : « nous » si c'est par ce bouton, le seul cas où il peut l'annuler.
  const uid = (token, key) => `tel-${token.toLowerCase()}-${key.split('.').join('-')}`;
  async function state(user, token, x) {
    let all = true, ours = false;
    for (const k of x.keys) { const [id, s, e] = k.split('.'); if (!await row('SELECT 1 AS ok FROM watches WHERE user=?1 AND title=?2 AND s=?3 AND e=?4', user, id, +s, +e)) all = false; else if (await row('SELECT 1 AS ok FROM watches WHERE user=?1 AND uid=?2 AND title=?3', user, uid(token, k), id)) ours = true; }
    return { all, ours };
  }
  // Texte et boutons, d'après ce qui est coché maintenant. Android n'affiche que trois boutons.
  async function compose(user, token, l, vu) {
    const one = l.length === 1, done = [], actions = [];
    for (const x of l) {
      const { all, ours } = x.can ? await state(user, token, x) : {}; done.push(all);
      if (vu && x.can && actions.length < 3 && (!all || ours)) actions.push({ action: `POPCORN_${all ? 'NON' : 'VU'}_${token}_${l.indexOf(x)}`, title: one ? all ? 'Undo' : x.keys.length > 1 ? 'All watched' : 'Watched' : all ? `Undo: ${cut(x.title)}` : `Watched: ${cut(x.title)}` });
    }
    if (one) return { title: l[0].title, message: done[0] ? l[0].text + '\n' + 'Checked off in your tracking' : l[0].text, image: l[0].pic, actions };
    return { title: `${l.length} releases for you`, message: l.slice(0, 10).map((x, i) => `${done[i] ? '✓ ' : ''}${x.title}: ${x.line || x.text}`).join('\n') + (l.length > 10 ? `\n+ ${l.length - 10}` : ''), actions };
  }

  const taille = (o) => (o / 1073741824).toLocaleString('en-US', { maximumFractionDigits: 1 }) + ' GB';
  // Réponse à « Effacer du NAS ? » : une seule fois, et avec les mêmes droits que dans l'appli.
  async function effacer(user, p, choix, clef, f) {
    const { [clef]: _, ...efface } = p.efface; await keep(user, { efface });
    if (choix === 'GARDE') { const old = JSON.parse(await DB.prepare("SELECT value FROM settings WHERE user=?1 AND key='nasgarde'").bind(user).first('value') || '{}'), lim = shift(today(), -10), v = { ...Object.fromEntries(Object.entries(old).filter(([, d]) => d > lim)), ...Object.fromEntries(f.keys.map((k) => [k, today()])) }; await DB.prepare("INSERT OR REPLACE INTO settings (user,key,value) VALUES (?1,'nasgarde',?2)").bind(user, JSON.stringify(v)).run(); return true; }
    let message = 'Deleted from the NAS'; try { for (const k of f.keys) { const [id, s, e] = k.split('.'); await seance().post(user, { do: 'supprimer', id, ...(+e && { s: +s, e: +e }) }); } } catch (e) { message = e instanceof RangeError ? e.message : 'The file could not be deleted.'; }
    if (p.to.length) await push(p.to, 'fini-' + f.id, { title: f.t || 'Popcorn Ciné', message, again: true }); return true;
  }

  async function daily(user) {
    const now = today(), tmdb = catalogue();
    await refresh(user, tmdb);
    const l = await releases(user, await load(user), tmdb);
    const p = await load(user); if (!p.on || !p.to.length) return; // coupé entre-temps
    const token = TOKEN(), lost = l.length ? await push(p.to, now, await compose(user, token, l, p.act)) : [];
    if (lost.length && lost.length === p.to.length) { later.set(user, Date.now() + 6e5); await keep(user, { lost }); return; } // nouvel essai dans dix minutes
    const old = shift(now, -30), sent = Object.fromEntries(Object.entries((await load(user)).sent || {}).filter(([, d]) => d > old)); for (const x of l) for (const k of x.mark || x.keys) sent[k] = x.d;
    const notes = Object.fromEntries(Object.entries((await load(user)).notes || {}).filter(([, n]) => n.day > shift(now, -7))); if (l.some((x) => x.can)) notes[token] = { day: now, l: l.map(({ title, pic, can, text, line, keys }) => ({ title, pic, can, text, line, keys })) };
    await keep(user, { day: now, sent, lost, notes, ...(l.length && { last: new Date().toISOString() }) });
  }
  async function status(user) {
    const p = await load(user), list = await phones(user);
    const { on, to, eps, films, plats, people, eve, act, recos, duos, listes, demandes, prets, nas, fini, last } = p, name = (id) => list.find((x) => x.id === id)?.name || id.slice(11).replace(/_/g, ' ');
    return { on, to, eps, films, plats, people, eve, act, recos, duos, listes, demandes, prets, nas, fini, hour: p.hour, last: last || '', lost: (p.lost || []).filter((x) => to.includes(x)).map(name), gone: to.filter((x) => !list.some((y) => y.id === x)).map((id) => ({ id, name: name(id) })), phones: list };
  }

  return {
    status,
    refresh: (user) => refresh(user, catalogue()), // sert aussi à la carte du tableau de bord (cards.mjs)
    async change(user, body) {
      if (body.do === 'test') {
        const p = await load(user); if (!p.to.length) say('Choose a device first');
        const essai = TOKEN(); await keep(user, { essai });
        if ((await push(p.to, 'essai', { title: 'Popcorn Ciné', message: 'Notifications are working. Upcoming releases will show up here.', actions: p.act ? [{ action: `POPCORN_VU_${essai}_0`, title: 'Watched' }] : [] })).length) say('Home Assistant could not reach all the chosen devices');
        await keep(user, { lost: [] }); return status(user);
      }
      if (body.do !== 'save') say('Request rejected.');
      const p = await load(user), patch = {};
      for (const k of ['on', 'eps', 'films', 'plats', 'people', 'eve', 'act', 'recos', 'duos', 'listes', 'demandes', 'prets', 'nas', 'fini']) if (typeof body[k] === 'boolean') patch[k] = body[k];
      if (Number.isInteger(body.hour) && body.hour >= 0 && body.hour < 24) patch.hour = body.hour;
      const list = await phones(user);
      if (Array.isArray(body.to)) { patch.to = [...new Set(body.to)].filter((x) => p.to.includes(x) || list.some((y) => y.id === x)).slice(0, 20); patch.lost = []; }
      if (patch.on && !p.on) { // on commence aux prochaines sorties, sans envoyer celles d'avant
        const past = hour() >= (patch.hour ?? p.hour), own = list.filter((x) => x.own); Object.assign(patch, { since: shift(today(), past ? 1 : 0), day: past ? today() : '' });
        if (!(patch.to || p.to).length && own.length === 1) patch.to = [own[0].id];
      }
      later.delete(user); await keep(user, patch); return status(user);
    },
    // Un titre conseillé ou une soirée à deux : envoyé tout de suite, si la personne a activé les notifications et ce type (`kind`). Ne lève jamais d'erreur.
    async tell(user, { kind = 'recos', title, body, image, tag }) {
      try { const p = await load(user); if (p.on && p.to.length && p[kind]) await push(p.to, tag, { title, message: body, image: /^\/[\w-]{1,80}\.(jpg|png|webp)$/.test(image || '') ? image : '' }); } catch (e) { console.error('téléphone', e.message); }
    },
    // Un titre vient d'arriver sur le NAS : `x` vient de seance.js (nouveautes).
    async arrive(user, l) {
      const p = await load(user); if (!p.on || !p.to.length) return; const ouvert = p.nas && await seance().acces(user), mine = l.filter((x) => ouvert || p.prets && x.qui.includes(user)); if (!mine.length) return;
      const F = await seance().noms(mine.map((x) => x.id)); for (const x of mine) { const [t, pic] = F[x.id], nom = t || x.t; await push(p.to, 'nas-' + x.id, { title: x.qui.includes(user) ? `Ready to watch: ${nom}` : nom, message: arrivee(x.id, x.eps), image: pic, neuf: true }); }
    },
    // Un lecteur (Plex, Jellyfin, Emby) vient de cocher la fin d'un titre encore sur le NAS : on demande s'il faut effacer le fichier. Sans réponse, rien ne bouge.
    async vus(user) {
      const p = await load(user); if (!p.on || !p.to.length || !p.fini) return; const l = (await DB.prepare("SELECT title||'.'||s||'.'||e AS k FROM watches WHERE user=?1 AND substr(uid,1,3)='pl-' AND at>?2").bind(user, new Date(Date.now() - 6 * 36e5).toISOString()).all()).results.map((x) => x.k), dits = p.finis || {}, neufs = [...new Set(l)].filter((k) => !dits[k]); if (!neufs.length) return;
      const hier = Date.now() - 2 * 864e5, la = await seance().menage(user) ? await seance().finis(l) : [], finis = { ...Object.fromEntries(Object.entries(dits).filter(([, t]) => t > hier)), ...Object.fromEntries(neufs.map((k) => [k, Date.now()])) }, par = new Map(); for (const [k, o] of la) if (neufs.includes(k)) { const id = k.split('.')[0], x = par.get(id) || { id, keys: [], o: 0, day: today() }; x.keys.push(k); x.o += o; par.set(id, x); }
      const F = par.size ? await seance().noms([...par.keys()]) : {}, efface = Object.fromEntries(Object.entries(p.efface || {}).filter(([, x]) => x.day > shift(today(), -7))), out = [];
      for (const x of par.values()) { const token = TOKEN(), [, s, e] = x.keys[0].split('.'); x.t = (F[x.id]?.[0] || '') + (x.id[0] === 's' && x.keys.length === 1 ? ` S${pad(s)}E${pad(e)}` : ''); efface[token] = x; out.push([token, x, F[x.id]?.[1]]); }
      await keep(user, { finis, efface });
      for (const [token, x, pic] of out) await push(p.to, 'fini-' + x.id, { title: x.t || 'Popcorn Ciné', message: `${x.keys.length > 1 ? `${x.keys.length} episodes watched` : 'You’ve seen it'}. Delete the file from the NAS?${x.o ? ` (${taille(x.o)})` : ''}`, image: pic, neuf: true, actions: [{ action: `POPCORN_EFFACE_${token}_0`, title: 'Delete from the NAS', destructive: true, authenticationRequired: true }, { action: `POPCORN_GARDE_${token}_0`, title: 'Keep' }] });
    },
    // Bouton touché dans une notification. Le code, connu de cette seule notification, dit à quel compte elle appartient.
    async act(user, action) {
      const [, what, token, n] = /^POPCORN_(VU|NON)_([0-9A-F]{16})_(\d{1,3})$/.exec(action) || [], p = await load(user), note = token && p.notes?.[token], x = note?.l[n];
      const [, choix, clef] = /^POPCORN_(EFFACE|GARDE)_([0-9A-F]{16})_0$/.exec(action) || [], f = clef && p.efface?.[clef]; if (f) return effacer(user, p, choix, clef, f);
      if (token && token === p.essai) { await push(p.to, 'essai', { title: 'Popcorn Ciné', message: 'The “Watched” button works.' }); return true; }
      if (!x?.can) return false;
      const ops = [], now = new Date().toISOString();
      for (const k of x.keys) {
        const [id, s, e] = k.split('.');
        ops.push(what === 'VU' ? DB.prepare('INSERT INTO watches (user,uid,title,s,e,at) SELECT ?1,?2,?3,?4,?5,?6 WHERE NOT EXISTS (SELECT 1 FROM watches WHERE user=?1 AND title=?3 AND s=?4 AND e=?5)').bind(user, uid(token, k), id, +s, +e, now) : DB.prepare('DELETE FROM watches WHERE user=?1 AND uid=?2 AND title=?3').bind(user, uid(token, k), id));
      }
      await DB.batch([...ops, DB.prepare("INSERT OR REPLACE INTO settings (user,key,value) VALUES (?1,'rev',?2)").bind(user, crypto.randomUUID())]); soon?.();
      if (p.to.length) await push(p.to, note.day, { ...await compose(user, token, note.l, p.act), again: true });
      return true;
    },
    // Appelé chaque minute.
    async tick(user) {
      const p = await load(user); if (!p.on || !p.to.length || p.day === today() || hour() < p.hour || later.get(user) > Date.now()) return;
      if (!running.has(user)) running.set(user, daily(user).catch((e) => { console.error('téléphone', e.message); later.set(user, Date.now() + 6e5); }).finally(() => running.delete(user)));
      return running.get(user);
    },
  };
}
