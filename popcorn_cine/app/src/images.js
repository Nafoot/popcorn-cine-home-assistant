// Images du profil : relais vers une image du web, puis copie recadrée gardée dans la base.
const MAX = 15e6, KINDS = /^(image\/(jpeg|jpg|pjpeg|png|webp|gif|avif|bmp)|(application|binary)\/octet-stream)$/;
const refuse = (m) => { throw new RangeError(m); };

function target(raw, base, own) {
  let u; try { u = new URL(raw, base); } catch { refuse('Ce lien n’est pas une adresse web.'); }
  if (u.protocol === 'http:') u.protocol = 'https:';
  const h = u.hostname.toLowerCase();
  // Uniquement de vrais noms de domaine publics : ni adresse IP, ni réseau local, ni les autres services du même domaine.
  if (u.protocol !== 'https:' || u.port || u.username || !/^([a-z0-9_-]+\.)+[a-z][a-z0-9-]+$/.test(h) || /\.(local|localhost|internal|lan|home|arpa)$/.test(h) || h === own || h.endsWith('.' + own)) refuse('Ce lien ne peut pas être utilisé.');
  const inner = /(^|\.)google\./.test(h) && u.searchParams.get('imgurl');
  return inner ? target(inner, undefined, own) : u;
}
async function head(body) { // début de la page seulement
  const r = body.getReader(), d = new TextDecoder(); let t = '';
  while (t.length < 4e5) { const { done, value } = await r.read(); if (done) break; t += d.decode(value, { stream: true }); if (t.includes('</head>')) break; }
  r.cancel().catch(() => {}); return t;
}
export function pageImage(html) {
  for (const [tag] of html.matchAll(/<meta\b[^>]{1,3000}>/gi)) if (/(property|name)\s*=\s*["']?(og:image(:secure_url|:url)?|twitter:image)["'\s>]/i.test(tag)) { const m = tag.match(/content\s*=\s*(?:"([^"]+)"|'([^']+)')/i); if (m) return (m[1] || m[2]).replace(/&amp;/g, '&'); }
  return null;
}
export async function relay(raw, own, headers, fetch) { // `fetch` refuse les adresses du réseau de la maison
  let u = target(raw, undefined, own), page = false;
  for (let i = 0; i < 6; i++) {
    let r; try { r = await fetch(u.href, { redirect: 'manual', headers: { accept: 'image/avif,image/webp,image/*,text/html;q=0.5', 'user-agent': 'Mozilla/5.0 (compatible; PopcornCine/1.0)' }, signal: AbortSignal.timeout(15000) }); } catch { refuse('Ce site ne répond pas.'); }
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { u = target(r.headers.get('location'), u, own); continue; }
    if (!r.ok || !r.body) refuse('Ce site refuse de donner l’image. Essaie-en une autre.');
    const type = (r.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (type === 'text/html' && !page) { page = true; const found = pageImage(await head(r.body)); if (!found) refuse('Aucune image trouvée à cette adresse. Copie l’adresse de l’image elle-même.'); u = target(found, u, own); continue; }
    if (!KINDS.test(type)) refuse('Ce lien ne mène pas à une image utilisable.');
    if (Number(r.headers.get('content-length')) > MAX) refuse('Cette image est trop lourde.');
    let n = 0;
    const cap = new TransformStream({ transform(c, ctl) { n += c.byteLength; n > MAX ? ctl.error(new Error('trop lourde')) : ctl.enqueue(c); } });
    return new Response(r.body.pipeThrough(cap), { headers: { ...headers, 'content-type': type, 'cache-control': 'private, max-age=3600' } });
  }
  refuse('Ce lien tourne en rond.');
}

const SLOTS = ['banner', 'avatar'];
export async function picture(DB, user, slot, headers) {
  const v = SLOTS.includes(slot) && await DB.prepare('SELECT value FROM settings WHERE user=?1 AND key=?2').bind(user, 'pic:' + slot).first('value');
  if (!v) return null;
  const s = atob(v), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return new Response(b, { headers: { ...headers, 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=31536000, immutable' } });
}
// `data` : JPEG en base64, ou null pour revenir au dégradé.
export async function setPicture(DB, user, body) {
  const slot = body?.slot, data = body?.data;
  if (!SLOTS.includes(slot) || !(data === null || typeof data === 'string' && data.length < 1.4e6 && /^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(data))) refuse('Image refusée.');
  const q = (sql, ...v) => DB.prepare(sql).bind(user, ...v), mark = data === null ? '' : crypto.randomUUID().slice(0, 8), rev = crypto.randomUUID();
  const done = await DB.batch([
    q("SELECT value FROM settings WHERE user=?1 AND key='rev'"),
    data === null ? q('DELETE FROM settings WHERE user=?1 AND key=?2', 'pic:' + slot) : q('INSERT OR REPLACE INTO settings (user,key,value) VALUES (?1,?2,?3)', 'pic:' + slot, data),
    q('INSERT OR REPLACE INTO settings (user,key,value) VALUES (?1,?2,?3)', 'picv:' + slot, mark),
    q("INSERT OR REPLACE INTO settings (user,key,value) VALUES (?1,'rev',?2)", rev),
  ]);
  return { ok: true, mark, prev: done[0].results[0]?.value || '', rev };
}
