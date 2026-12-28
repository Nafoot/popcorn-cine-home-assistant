// Tableau de bord de Home Assistant : publie les prochains épisodes d'un compte dans un capteur, et fournit la carte qui les affiche.
// Rien n'est publié tant que la personne ne l'a pas demandé dans Réglages : un capteur se voit de tous les comptes de la maison.
const ZONE = process.env.TZ || 'Europe/Paris', MAX = 8;
const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: ZONE });
const shift = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
const slug = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);
const PERSON = (user) => `{{ states.person | selectattr('attributes.user_id', 'defined') | selectattr('attributes.user_id', 'eq', '${user}') | map(attribute='name') | first | default('') }}`;

// `core` appelle l'API de Home Assistant, `ws` ses commandes WebSocket, `link` donne l'adresse de l'appli, `refresh` relit les fiches trop vieilles.
export function cards({ DB, core, ws, link, refresh }, script) {
  // La carte tient dans son adresse : rien à copier dans le dossier de configuration, et une nouvelle version n'est jamais masquée par l'ancienne.
  const MARK = 'name=popcorn-cine-card', url = `data:text/javascript;${MARK};base64,${Buffer.from(script).toString('base64')}`;
  const load = async (user) => JSON.parse(await DB.prepare("SELECT value FROM settings WHERE user=?1 AND key='card'").bind(user).first('value') || '{}');
  const keep = (user, v) => DB.prepare("INSERT OR REPLACE INTO settings (user,key,value) VALUES (?1,'card',?2)").bind(user, JSON.stringify(v)).run();
  const all = async () => (await DB.prepare("SELECT user, value FROM settings WHERE key='card'").all()).results.map((x) => ({ user: x.user, ...JSON.parse(x.value) }));
  const read = new Map(); let ready = false, retry = 0, problem = '', timer, line = Promise.resolve();
  const turn = (fn) => { const p = line.then(fn); line = p.catch(() => {}); return p; }; // une chose à la fois

  // Déclare la carte dans les ressources des tableaux de bord, la met à jour, ou l'enlève.
  async function resource(wanted) {
    problem = '';
    try {
      await ws(async (ask) => {
        const mine = (await ask({ type: 'lovelace/resources' })).filter((x) => String(x.url).includes(MARK));
        for (const x of mine.slice(wanted ? 1 : 0)) await ask({ type: 'lovelace/resources/delete', resource_id: x.id });
        if (!wanted) return;
        if (!mine.length) await ask({ type: 'lovelace/resources/create', res_type: 'module', url });
        else if (mine[0].url !== url) await ask({ type: 'lovelace/resources/update', resource_id: mine[0].id, res_type: 'module', url });
      });
      ready = wanted;
    } catch (e) { console.error('carte', e.message); problem = e.code === 'unknown_command' ? 'yaml' : 'ha'; ready = problem === 'yaml'; retry = Date.now() + 6e5; } // en YAML, inutile de réessayer
  }

  // Les mêmes règles que « À voir » et « À venir » dans la page Séries (app.js.txt), sans les séries en pause ni les épisodes spéciaux.
  async function episodes(user) {
    const now = today(), old = new Date(Date.now() - 30 * 864e5).toISOString(), rows = async (sql) => (await DB.prepare(sql).bind(user).all()).results;
    const seen = new Set(), last = new Map();
    for (const w of await rows("SELECT title, s, e, at FROM watches WHERE user=?1 AND title LIKE 's%'")) { seen.add(`${w.title}.${w.s}.${w.e}`); if (w.at > (last.get(w.title) || '')) last.set(w.title, w.at); }
    const see = [], soon = [];
    for (const t of await rows("SELECT id, added, meta FROM tracks WHERE user=?1 AND st='on' AND id LIKE 's%' AND meta IS NOT NULL")) {
      const m = JSON.parse(t.meta), eps = (m.seasons || []).flatMap(([s, l]) => s ? l.map(([e, name, air, rt]) => ({ s, e, name, air, rt: rt || m.rt || 0 })) : []);
      const left = eps.filter((x) => x.air && x.air <= now && !seen.has(`${t.id}.${x.s}.${x.e}`)), next = left[0], later = eps.filter((x) => x.air > now).sort((a, b) => a.air < b.air ? -1 : 1)[0];
      const item = (x) => ({ title: m.title, season: x.s, episode: x.e, name: x.name, date: x.air, minutes: x.rt, poster: m.poster ? 'https://image.tmdb.org/t/p/w185' + m.poster : null });
      const at = last.get(t.id) || '';
      if (next) see.push({ at: at || t.added, on: at >= old || left.some((x) => x.air > shift(now, -7)), o: { ...item(next), left: left.length } });
      if (later) soon.push(item(later));
    }
    // ce qui est en cours d'abord ; le reste seulement s'il n'y a rien d'autre
    const live = see.filter((x) => x.on);
    return { to_watch: (live.length ? live : see).sort((a, b) => a.at < b.at ? 1 : -1).slice(0, MAX).map((x) => x.o), upcoming: soon.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.title < b.title ? -1 : 1).slice(0, MAX), waiting: live.length };
  }
  async function publish({ user, id, name }) {
    const { waiting, ...lists } = await episodes(user);
    await core('states/sensor.' + id, { state: String(waiting), attributes: { friendly_name: name, icon: 'mdi:popcorn', user_id: user, app: await link() || '', day: today(), ...lists } });
  }

  async function turnOn(user) {
    const taken = new Set((await all()).filter((x) => x.user !== user).map((x) => x.id)), was = (await load(user)).id;
    const who = String(await DB.prepare("SELECT value FROM settings WHERE user=?1 AND key='name'").bind(user).first('value') || await core('template', { template: PERSON(user) }, 'POST', true).catch(() => '') || '').trim().slice(0, 50);
    const base = 'popcorn_cine' + (slug(who) && '_' + slug(who)); let id = was || base;
    for (let n = 2; !was && n < 50 && (taken.has(id) || await core('states/sensor.' + id).then(() => true, () => false)); n++) id = `${base}_${n}`; // jamais l'entité de quelqu'un d'autre
    const v = { user, on: true, id, name: ('Popcorn Ciné ' + who).trim() };
    await publish(v); await keep(user, { on: true, id: v.id, name: v.name });
    if (!ready || problem) await resource(true);
  }
  async function turnOff(user) {
    const v = await load(user); if (!v.on) return;
    await keep(user, { ...v, on: false });
    await core('states/sensor.' + v.id, null, 'DELETE').catch((e) => console.error('carte', e.message));
    if (!(await all()).some((x) => x.on)) await resource(false);
  }
  const status = async (user) => { const v = await load(user); return { on: !!v.on, entity: v.on ? 'sensor.' + v.id : '', problem: v.on ? problem : '' }; };
  const send = async () => { for (const v of await all()) if (v.on) await publish(v); };

  return {
    status,
    change: (user, body) => turn(async () => { if (body.on === true) await turnOn(user); else if (body.on === false) await turnOff(user); return status(user); }),
    // Appelé chaque minute : Home Assistant oublie ces capteurs quand il redémarre.
    tick: () => turn(async () => {
      const l = (await all()).filter((x) => x.on); if (!l.length) return;
      if (!ready && Date.now() > retry) await resource(true);
      for (const { user } of l) if (Date.now() - (read.get(user) || 0) > 36e5) { read.set(user, Date.now()); await refresh(user).catch((e) => console.error('carte', e.message)); }
      await send();
    }).catch((e) => console.error('carte', e.message)),
    // Après un changement dans l'appli ou un passage du lecteur vidéo.
    soon() { clearTimeout(timer); timer = setTimeout(() => turn(send).catch((e) => console.error('carte', e.message)), 1500); timer.unref(); },
  };
}
