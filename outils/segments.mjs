// Découpe les textes visibles des sources : chaque morceau de phrase, sans les balises ni le code.
import { createRequire } from 'node:module';
const { parse } = createRequire(process.env.ACORN || '/opt/node-tools/node_modules/')('acorn');
const CODE = /^[\s\d\W_]*$|^[a-z][\w-]*$|^[#./&?%][\w-]|^https?:|^[MmLlHhVvCcZzAaSsQqTt][\d .,MmLlHhVvCcZzAaSsQqTt-]*$|^(SELECT|INSERT|UPDATE|DELETE|CREATE|WITH) /;
export function segments(src, html) {
  const out = [], add = (from, t) => { const a = t.match(/^\s*/)[0].length, b = t.trimEnd().length; if (b > a) out.push({ at: from + a, text: t.slice(a, b) }); };
  const cut = (from, raw) => {
    if (!/[<>]|="/.test(raw)) return add(from, raw);
    // un morceau peut commencer ou finir au milieu d'une balise
    let i = 0; const tag = (s, at) => { for (const m of s.matchAll(/\b(aria-label|placeholder|title|alt|data-n)="([^"<>]*)/g)) add(at + m.index + m[1].length + 2, m[2]); };
    const head = raw.search(/[<>]/); if (head >= 0 && raw[head] === '>' && raw[head - 1] !== '=') { const lead = raw.match(/^[^"=<>]*(?=")/); if (lead) add(from, lead[0]); tag(raw.slice(0, head + 1), from); i = head + 1; }
    else if (head < 0) { const lead = raw.match(/^[^"=<>]*(?=")/); if (lead) add(from, lead[0]); return tag(raw, from); }
    while (i < raw.length) {
      const o = raw.indexOf('<', i); if (o < 0) { add(from + i, raw.slice(i)); break; }
      if (o > i) add(from + i, raw.slice(i, o));
      const c = raw.indexOf('>', o); tag(raw.slice(o, c < 0 ? undefined : c + 1), from + o); if (c < 0) break; i = c + 1;
    }
  };
  if (html) { const hide = src.replace(/<(script|style|svg)[\s\S]*?<\/\1>|<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' ')); cut(0, hide); return out; }
  (function walk(n) {
    if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(walk);
    if (n.type === 'Property' && !n.computed) { if (n.key.type === 'Literal') walk(n.key); return walk(n.value); }
    if (n.type === 'Literal') { if (typeof n.value === 'string' && n.value.length < 5000) cut(n.start + 1, src.slice(n.start + 1, n.end - 1)); return; }
    if (n.type === 'TemplateElement') return cut(n.start, src.slice(n.start, n.end));
    if (n.type === 'ImportDeclaration') return;
    for (const k in n) if (k !== 'type' && k !== 'start' && k !== 'end') walk(n[k]);
  })(parse(src, { ecmaVersion: 'latest', sourceType: 'module', allowReturnOutsideFunction: true }));
  return out;
}
// Morceaux de texte entre accents graves ou apostrophes qui ne contiennent ni balise ni requête.
segments.quasis = (src) => {
  const out = []; (function walk(n) {
    if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(walk);
    if (n.type === 'TemplateElement') { const t = src.slice(n.start, n.end); if (!/SELECT|FROM|\(\w+: /.test(t)) out.push([n.start, n.end]); return; }
    if (n.type === 'Literal') { if (typeof n.value === 'string') out.push([n.start + 1, n.end - 1]); return; }
    for (const k in n) if (k !== 'type' && k !== 'start' && k !== 'end') walk(n[k]);
  })(parse(src, { ecmaVersion: 'latest', sourceType: 'module', allowReturnOutsideFunction: true })); return out.sort((a, b) => a[0] - b[0]);
};
export const isCode = (t) => CODE.test(t);
