// 도구 화면을 브라우저 없이 실제로 돌려 보는 작은 DOM (설치할 것 없음).
// 도구 조각(tools/<slug>.html)을 읽어 안의 스크립트를 그대로 실행한다. 계산기 화면 시험에 필요한 기능만 있다.
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const VOID = new Set(['input', 'br', 'img', 'link', 'meta', 'hr', 'source']);
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: '\u00a0' };
const unesc = (s) => s.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, k) => ENT[k]);
class Node_ {
  constructor(tag, attrs = {}) { this.tag = tag; this.attrs = attrs; this.children = []; this.parent = null; this.on = {}; this.style = {}; this.selectionStart = 0; if ('value' in attrs) this._v = attrs.value; this._c = 'checked' in attrs; this.disabled = 'disabled' in attrs; }
  get checked() { return this._c; }
  set checked(v) { // 라디오는 브라우저처럼 같은 이름의 다른 칸을 끈다
    this._c = !!v; if (!v || this.type !== 'radio' || !this.name) return;
    let r = this; while (r.parent) r = r.parent;
    r.all().forEach((x) => { if (x !== this && x.type === 'radio' && x.name === this.name) x._c = false; });
  }
  get id() { return this.attrs.id || ''; } get type() { return this.attrs.type || (this.tag === 'input' ? 'text' : this.tag); }
  set type(v) { this.attrs.type = v; }
  get name() { return this.attrs.name || ''; } get min() { return this.attrs.min ?? ''; } get max() { return this.attrs.max ?? ''; }
  get className() { return this.attrs.class || ''; } set className(v) { this.attrs.class = v; }
  get hidden() { return 'hidden' in this.attrs; } set hidden(v) { if (v) this.attrs.hidden = ''; else delete this.attrs.hidden; }
  getAttribute(k) { return this.attrs[k] ?? null; } setAttribute(k, v) { this.attrs[k] = String(v); }
  get options() { return this.querySelectorAll('option'); }
  get value() {
    if (this.tag === 'option') return this.attrs.value ?? this.textContent;
    if (this.tag === 'select') { const o = this.options; if (this._v !== undefined && o.some((x) => x.value === this._v)) return this._v; return (o.find((x) => 'selected' in x.attrs) || o[0])?.value ?? ''; }
    return this._v ?? (this.tag === 'textarea' ? this.textContent : '');
  }
  set value(v) { this._v = String(v); }
  get valueAsNumber() { return this.value === '' ? NaN : Number(this.value); }
  get textContent() { return this.children.map((c) => (typeof c === 'string' ? unesc(c) : c.textContent)).join(''); }
  set textContent(v) { this.children = [String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;')]; }
  get innerText() { return this.textContent; }
  set innerHTML(h) { this.children = []; parse(String(h), this); }
  appendChild(c) { c.parent = this; this.children.push(c); return c; }
  addEventListener(t, f, cap) { (this.on[t] ||= []).push(f); }
  dispatchEvent(e) { e.target ||= this; for (let n = this; n; n = n.parent) for (const f of n.on[e.type] || []) f.call(n, e); return true; }
  setSelectionRange() {}
  all() { return this.children.flatMap((c) => (typeof c === 'string' ? [] : [c, ...c.all()])); }
  is(sel) { // 태그·#id·.class·[속성]·[속성="값"]·:checked 묶음 하나
    const m = sel.match(/^[a-z0-9]+|#[\w-]+|\.[\w-]+|\[[^\]]+\]|:checked/gi) || [];
    if (m.join('') !== sel) throw new Error('지원하지 않는 선택자: ' + sel);
    return m.every((p) => p[0] === '#' ? this.id === p.slice(1) : p[0] === '.' ? this.className.split(/\s+/).includes(p.slice(1)) : p === ':checked' ? this.checked
      : p[0] === '[' ? (([, k, v]) => (v === undefined ? k in this.attrs : this.attrs[k] === v))(p.match(/^\[([\w-]+)(?:="?([^"\]]*)"?)?\]$/)) : this.tag === p.toLowerCase());
  }
  querySelectorAll(q) {
    return this.all().filter((n) => q.split(',').some((one) => { const ps = one.trim().split(/\s+/); if (!n.is(ps.pop())) return false; let a = n.parent; while (ps.length) { const s = ps.pop(); while (a && !(a.tag && a.is(s))) a = a.parent; if (!a) return false; a = a.parent; } return true; }));
  }
  querySelector(q) { return this.querySelectorAll(q)[0] || null; }
}
function parse(html, root) {
  const re = /<!--[\s\S]*?-->|<(script|style)\b([^>]*)>([\s\S]*?)<\/\1>|<(\/?)([a-z0-9]+)((?:"[^"]*"|'[^']*'|[^>"'])*)>|[^<]+/gi; let cur = root, m;
  while ((m = re.exec(html))) {
    if (m[0].startsWith('<!--')) continue;
    if (m[1]) { const s = new Node_(m[1].toLowerCase(), attrs(m[2])); s.children = [m[3]]; s.raw = m[3]; cur.appendChild(s); } else if (m[5]) {
      const t = m[5].toLowerCase();
      if (m[4]) { let n = cur; while (n !== root && n.tag !== t) n = n.parent; if (n !== root) cur = n.parent; } else { const n = new Node_(t, attrs(m[6])); cur.appendChild(n); if (!VOID.has(t)) cur = n; }
    } else cur.children.push(m[0]);
  }
}
function attrs(s) { const o = {}; for (const m of (s || '').matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) o[m[1].toLowerCase()] = unesc(m[2] ?? m[3] ?? m[4] ?? ''); return o; }

export function openTool(slug, { hash = '', today = '2026-12-25T03:00:00Z' } = {}) {
  const doc = new Node_('#document'); parse(fs.readFileSync(path.join(ROOT, 'tools', slug + '.html'), 'utf8'), doc);
  const document = { getElementById: (id) => doc.all().find((n) => n.id === id) || null, querySelector: (q) => doc.querySelector(q), querySelectorAll: (q) => doc.querySelectorAll(q), createElement: (t) => new Node_(t), addEventListener: (t, f) => doc.addEventListener(t, f) };
  const location = { hash, pathname: '/' + slug + '/' }, now = Date.parse(today);
  class FixedDate extends Date { constructor(...a) { a.length ? super(...a) : super(now); } static now() { return now; } }
  const win = { document, location, navigator: {}, URLSearchParams, Date: FixedDate, console, setTimeout: () => 0, clearTimeout() {}, Event: class { constructor(type) { this.type = type; } }, history: { replaceState: (a, b, u) => { location.hash = u; } } };
  win.window = win; const ctx = vm.createContext(win);
  for (const s of doc.querySelectorAll('script')) {
    const a = /\{\{asset:([\w.-]+)\}\}/.exec(s.attrs.src || '');
    vm.runInContext(a ? fs.readFileSync(path.join(ROOT, 'assets', a[1]), 'utf8') : s.raw, ctx, { filename: a ? a[1] : slug + '.html' });
  }
  const $ = document.getElementById;
  // 칸에 값을 넣고 사람이 입력한 것처럼 알린다
  const set = (id, v) => {
    const e = typeof id === 'string' ? $(id) : id;
    if (e.type === 'radio') e.checked = true; else if (e.type === 'checkbox') e.checked = !!v; else e.value = v;
    e.dispatchEvent({ type: 'input' }); e.dispatchEvent({ type: 'change' });
  };
  const row = (box, label) => $(box).querySelectorAll('tr').find((r) => r.querySelector('th').textContent.startsWith(label))?.querySelector('td').textContent;
  const big = (box, i = 0) => $(box).querySelectorAll('.cx-big')[i]?.querySelector('b').textContent;
  return { $, set, row, big, text: (id) => $(id).textContent, location, document };
}
