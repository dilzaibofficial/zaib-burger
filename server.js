import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { seed } from './seed.js';
process.removeAllListeners('warning');
process.on('warning', (w) => { if (!/SQLite/.test(w.message)) console.warn(w.message); });
const { DatabaseSync } = process.getBuiltinModule('node:sqlite');

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUB = path.join(ROOT, 'public');
const DATA = process.env.DATA_DIR || path.join(ROOT, 'data');
const UP = process.env.UPLOAD_DIR || path.join(ROOT, 'uploads');
const PORT = process.env.PORT || 3000;
fs.mkdirSync(DATA, { recursive: true }); fs.mkdirSync(UP, { recursive: true });

/* ---------- database ---------- */
const db = new DatabaseSync(path.join(DATA, 'shop.db'));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS products(id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, price INTEGER NOT NULL, grams INTEGER NOT NULL DEFAULT 0, blurb TEXT NOT NULL DEFAULT '', image TEXT NOT NULL DEFAULT '', sort INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS layers(id INTEGER PRIMARY KEY, name TEXT NOT NULL, grams INTEGER NOT NULL DEFAULT 0, note TEXT NOT NULL DEFAULT '', image TEXT NOT NULL DEFAULT '', stack TEXT NOT NULL DEFAULT '', sort INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS offers(id INTEGER PRIMARY KEY, title TEXT NOT NULL, blurb TEXT NOT NULL DEFAULT '', price INTEGER NOT NULL, was INTEGER NOT NULL DEFAULT 0, bg TEXT NOT NULL, ink TEXT NOT NULL, images TEXT NOT NULL DEFAULT '[]', sort INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS bites(id INTEGER PRIMARY KEY, title TEXT NOT NULL, line TEXT NOT NULL DEFAULT '', product TEXT NOT NULL DEFAULT '', image TEXT NOT NULL DEFAULT '', sort INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY AUTOINCREMENT, token TEXT UNIQUE NOT NULL, mode TEXT NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL, address TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', items TEXT NOT NULL, subtotal INTEGER NOT NULL, fee INTEGER NOT NULL, total INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'new', created INTEGER NOT NULL, updated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, expires INTEGER NOT NULL);`);
const all = (q, ...a) => db.prepare(q).all(...a);
const get = (q, ...a) => db.prepare(q).get(...a);
const run = (q, ...a) => db.prepare(q).run(...a);
const TABLES = {
  products: ['id', 'name', 'category', 'price', 'grams', 'blurb', 'image', 'sort', 'active'],
  layers: ['name', 'grams', 'note', 'image', 'sort', 'stack'],
  offers: ['title', 'blurb', 'price', 'was', 'bg', 'ink', 'images', 'sort', 'active'],
  bites: ['title', 'line', 'product', 'image', 'sort']
};
const INTS = new Set(['price', 'grams', 'sort', 'was', 'active', 'deliveryFee']);
const setSetting = (k, v) => run('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', k, JSON.stringify(v));
const getSetting = (k) => { const r = get('SELECT value FROM settings WHERE key=?', k); return r && JSON.parse(r.value); };
const insert = (t, row) => {
  const c = TABLES[t].filter((k) => k in row);
  return run(`INSERT INTO ${t}(${c.join(',')}) VALUES(${c.map(() => '?').join(',')})`, ...c.map((k) => (k === 'images' ? JSON.stringify(row[k]) : row[k])));
};
if (!getSetting('brand')) {
  db.exec('BEGIN');
  for (const [k, v] of Object.entries(seed.settings)) setSetting(k, v);
  for (const t of Object.keys(TABLES)) for (const r of seed[t]) insert(t, r);
  db.exec('COMMIT');
}

// Databases made before the photo-real burger: add the column and swap the old stock pictures only.
if (!all('PRAGMA table_info(layers)').some((c) => c.name === 'stack')) {
  db.exec("ALTER TABLE layers ADD COLUMN stack TEXT NOT NULL DEFAULT ''");
  const rows = all('SELECT id,image FROM layers ORDER BY sort,id');
  if (rows.length === seed.layers.length && rows.every((r, i) => r.image.startsWith(`/img/layer_${String(i).padStart(2, '0')}_`))) rows.forEach((r, i) => run('UPDATE layers SET image=?, stack=? WHERE id=?', seed.layers[i].image, seed.layers[i].stack, r.id));
}

/* ---------- admin password ---------- */
const hash = (p, s = crypto.randomBytes(16).toString('hex')) => s + ':' + crypto.scryptSync(p, s, 64).toString('hex');
const check = (p, h) => { const [s, k] = h.split(':'); return crypto.timingSafeEqual(Buffer.from(k, 'hex'), crypto.scryptSync(p, s, 64)); };
if (process.env.ADMIN_PASSWORD && !getSetting('_pass')) setSetting('_pass', hash(process.env.ADMIN_PASSWORD));
if (!getSetting('_pass')) {
  const p = crypto.randomBytes(6).toString('base64url');
  setSetting('_pass', hash(p));
  fs.writeFileSync(path.join(DATA, 'ADMIN_PASSWORD.txt'), p + '\n', { mode: 0o600 });
}
const fails = new Map(); // ip -> {n, until}

/* ---------- live updates (server-sent events) ---------- */
const clients = new Set(); // {res, admin, token}
const push = (ev, data, who) => { const m = `event: ${ev}\ndata: ${JSON.stringify(data)}\n\n`; for (const c of clients) if (who(c)) c.res.write(m); };
setInterval(() => { for (const c of clients) c.res.write(': hi\n\n'); }, 25000).unref();
let page = null; // home page with its content baked in, rebuilt after every change
const changed = () => { page = null; push('content', 1, () => true); };
const unstack = (t, o) => { if (t === 'layers' && (!o || 'image' in o || 'sort' in o)) run("UPDATE layers SET stack=''"); };

/* ---------- helpers ---------- */
class Bad extends Error { constructor(m, code = 400) { super(m); this.code = code; } }
const body = (req, max = 200_000) => new Promise((ok, no) => {
  const b = []; let n = 0, over = false;
  req.on('data', (d) => { n += d.length; if (n > max) { if (!over) { over = true; no(new Bad('That file is too big', 413)); req.resume(); } } else b.push(d); });
  req.on('end', () => ok(Buffer.concat(b))); req.on('error', no);
});
const json = async (req) => { try { const v = JSON.parse((await body(req)).toString() || '{}'); if (!v || typeof v !== 'object') throw 0; return v; } catch (e) { if (e instanceof Bad) throw e; throw new Bad('Could not read that request'); } };
const send = (res, v, code = 200, h = {}) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...h }); res.end(JSON.stringify(v)); };
const cookie = (req) => Object.fromEntries((req.headers.cookie || '').split(';').map((s) => s.trim().split('=')).filter((a) => a[1]));
const isAdmin = (req) => { const t = cookie(req).sid; return !!t && !!get('SELECT 1 FROM sessions WHERE token=? AND expires>?', t, Date.now()); };
const str = (v, max = 300) => String(v ?? '').trim().slice(0, max);
const publicSettings = () => Object.fromEntries(all("SELECT key,value FROM settings WHERE key NOT LIKE '\\_%' ESCAPE '\\'").map((r) => [r.key, JSON.parse(r.value)]));
const offerRow = (r) => ({ ...r, images: JSON.parse(r.images) });
const content = (admin) => ({
  settings: publicSettings(),
  products: all(`SELECT * FROM products ${admin ? '' : 'WHERE active=1'} ORDER BY sort,name`),
  layers: all('SELECT * FROM layers ORDER BY sort,id'),
  offers: all(`SELECT * FROM offers ${admin ? '' : 'WHERE active=1'} ORDER BY sort,id`).map(offerRow),
  bites: all('SELECT * FROM bites ORDER BY sort,id')
});
const orderRow = (r) => ({ ...r, items: JSON.parse(r.items) });
const forCustomer = (o) => ({ id: o.id, token: o.token, mode: o.mode, items: o.items, total: o.total, fee: o.fee, status: o.status, created: o.created });
const STATUS = ['new', 'cooking', 'packing', 'out', 'done', 'cancelled'];

function clean(t, d, partial) {
  const o = {};
  for (const k of TABLES[t]) {
    if (!(k in d)) continue;
    if (k === 'images') { if (!Array.isArray(d[k])) throw new Bad('Pictures must be a list'); o[k] = JSON.stringify(d[k].slice(0, 3).map((s) => str(s, 200))); }
    else if (INTS.has(k)) { const n = Math.round(Number(d[k])); if (!Number.isFinite(n) || n < 0 || n > 1e7) throw new Bad(`Check the number in "${k}"`); o[k] = n; }
    else if (k === 'bg' || k === 'ink') { if (!/^#[0-9a-f]{6}$/i.test(d[k])) throw new Bad('Pick a valid colour'); o[k] = d[k]; }
    else o[k] = str(d[k]);
    if (k === 'image' && o[k] && !/^\/(img|uploads)\/[\w.-]+$/.test(o[k])) throw new Bad('Upload the picture first');
  }
  const need = t === 'offers' || t === 'bites' ? 'title' : 'name';
  if ((!partial || need in o) && !o[need]) throw new Bad('Give it a name');
  return o;
}

/* ---------- api ---------- */
async function api(req, res, url) {
  const p = url.pathname.slice(5).split('/'), m = req.method;
  // Changes may only come from this site's own pages.
  if (m !== 'GET' && req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) throw new Bad('Not allowed', 403);

  if (p[0] === 'content' && m === 'GET') return send(res, content(false));

  if (p[0] === 'live' && m === 'GET') {
    const c = { res, admin: url.searchParams.has('admin') && isAdmin(req), token: url.searchParams.get('order') };
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive', 'x-accel-buffering': 'no' });
    res.write('retry: 2000\n\n'); clients.add(c); req.on('close', () => clients.delete(c)); return;
  }

  if (p[0] === 'orders' && m === 'POST' && !p[1]) {
    const d = await json(req), s = publicSettings();
    if (!s.open) throw new Bad('We are closed right now. Please try again later.');
    const mode = d.mode === 'pickup' ? 'pickup' : 'delivery';
    const name = str(d.name, 80), phone = str(d.phone, 30), address = str(d.address, 300);
    if (!name) throw new Bad('Please add your name');
    if (phone.replace(/\D/g, '').length < 7) throw new Bad('Please check your phone number');
    if (mode === 'delivery' && address.length < 5) throw new Bad('Please add your address');
    if (!Array.isArray(d.items) || !d.items.length || d.items.length > 60) throw new Bad('Your bag is empty');
    // Prices always come from the database, never from the browser.
    const items = d.items.map((i) => {
      const qty = Math.min(50, Math.max(1, Math.round(Number(i.qty)) || 1)), id = String(i.id);
      if (id.startsWith('offer-')) { const o = get('SELECT * FROM offers WHERE id=? AND active=1', Number(id.slice(6)) || 0); if (!o) throw new Bad('One of the offers has ended. Please remove it and try again.'); return { id, name: o.title, price: o.price, qty, image: JSON.parse(o.images)[0] || '' }; }
      const r = get('SELECT * FROM products WHERE id=? AND active=1', id); if (!r) throw new Bad('Something in your bag is sold out. Please remove it and try again.');
      return { id, name: r.name, price: r.price, qty, image: r.image };
    });
    const subtotal = items.reduce((a, i) => a + i.price * i.qty, 0), fee = mode === 'delivery' ? s.deliveryFee || 0 : 0;
    const token = crypto.randomBytes(16).toString('hex'), now = Date.now();
    run('INSERT INTO orders(token,mode,name,phone,address,note,items,subtotal,fee,total,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)', token, mode, name, phone, mode === 'delivery' ? address : '', str(d.note), JSON.stringify(items), subtotal, fee, subtotal + fee, now, now);
    const o = orderRow(get('SELECT * FROM orders WHERE token=?', token));
    push('order', o, (c) => c.admin);
    return send(res, forCustomer(o), 201);
  }
  if (p[0] === 'orders' && m === 'GET' && p[1]) {
    const o = get('SELECT * FROM orders WHERE token=?', p[1]); if (!o) throw new Bad('Order not found', 404);
    return send(res, forCustomer(orderRow(o)));
  }

  if (p[0] === 'login' && m === 'POST') {
    const ra = req.socket.remoteAddress, proxied = !ra || /^(::1|::ffff:127\.|127\.)/.test(ra), ip = (proxied && req.headers['x-forwarded-for']?.split(',').at(-1).trim()) || ra, f = fails.get(ip);
    if (f && f.until > Date.now()) throw new Bad('Too many tries. Wait a minute.', 429);
    const { password } = await json(req);
    if (!check(String(password ?? ''), getSetting('_pass'))) { const n = (f?.n || 0) + 1; fails.set(ip, { n, until: n >= 6 ? Date.now() + 60000 : 0 }); throw new Bad('Wrong password', 401); }
    fails.delete(ip); run('DELETE FROM sessions WHERE expires<?', Date.now());
    const t = crypto.randomBytes(32).toString('hex'); run('INSERT INTO sessions VALUES(?,?)', t, Date.now() + 7 * 864e5);
    const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
    return send(res, { ok: true }, 200, { 'set-cookie': `sid=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800${secure}` });
  }

  if (p[0] !== 'admin') throw new Bad('Not found', 404);
  if (!isAdmin(req)) throw new Bad('Please sign in', 401);
  const [, t, id] = p;
  if (t === 'logout' && m === 'POST') { run('DELETE FROM sessions WHERE token=?', cookie(req).sid); return send(res, { ok: true }, 200, { 'set-cookie': 'sid=; Path=/; Max-Age=0' }); }
  if (t === 'content' && m === 'GET') return send(res, content(true));
  if (t === 'orders' && m === 'GET') return send(res, all('SELECT * FROM orders ORDER BY id DESC LIMIT 200').map(orderRow));
  if (t === 'orders' && m === 'PUT') {
    const { status } = await json(req); if (!STATUS.includes(status)) throw new Bad('Unknown status');
    if (!run('UPDATE orders SET status=?,updated=? WHERE id=?', status, Date.now(), Number(id)).changes) throw new Bad('Order not found', 404);
    const o = orderRow(get('SELECT * FROM orders WHERE id=?', Number(id)));
    push('order', o, (c) => c.admin); push('status', forCustomer(o), (c) => c.token === o.token);
    return send(res, o);
  }
  if (t === 'settings' && m === 'PUT') {
    const d = await json(req);
    for (const k of Object.keys(seed.settings)) if (k in d) setSetting(k, k === 'open' ? !!d[k] : k === 'deliveryFee' ? Math.max(0, Math.round(Number(d[k])) || 0) : k === 'currency' ? String(d[k]).slice(0, 8) : str(d[k]));
    changed(); return send(res, publicSettings());
  }
  if (t === 'password' && m === 'PUT') {
    const { now, next } = await json(req);
    if (!check(String(now ?? ''), getSetting('_pass'))) throw new Bad('Current password is wrong');
    if (String(next ?? '').length < 8) throw new Bad('Use at least 8 characters');
    setSetting('_pass', hash(String(next))); run('DELETE FROM sessions WHERE token<>?', cookie(req).sid);
    fs.rmSync(path.join(DATA, 'ADMIN_PASSWORD.txt'), { force: true });
    return send(res, { ok: true });
  }
  if (t === 'upload' && m === 'POST') {
    const b = await body(req, 8 * 1024 * 1024);
    // Trust the bytes, not the file name.
    const ext = b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' ? 'png' : b.subarray(0, 3).toString('hex') === 'ffd8ff' ? 'jpg' : b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP' ? 'webp' : null;
    if (!ext) throw new Bad('Use a PNG, JPG or WebP picture');
    const n = crypto.randomBytes(10).toString('hex') + '.' + ext; await fs.promises.writeFile(path.join(UP, n), b);
    return send(res, { url: '/uploads/' + n }, 201);
  }
  if (TABLES[t] && Object.hasOwn(TABLES, t)) {
    const key = t === 'products' ? String(id ?? '') : Number(id);
    if (m === 'POST') {
      const o = clean(t, await json(req));
      if (t === 'products') { const base = o.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item'; o.id = base; for (let i = 2; get('SELECT 1 FROM products WHERE id=?', o.id); i++) o.id = base + '-' + i; }
      if (t === 'offers') { o.bg ??= '#e8315f'; o.ink ??= '#fff8f0'; }
      if ((t === 'products' || t === 'offers') && !('price' in o)) throw new Bad('Add a price');
      if (t === 'products') o.category ||= 'burgers';
      o.sort ??= (get(`SELECT MAX(sort) s FROM ${t}`).s ?? 0) + 1;
      const c = Object.keys(o); run(`INSERT INTO ${t}(${c.join(',')}) VALUES(${c.map(() => '?').join(',')})`, ...Object.values(o));
      unstack(t); changed(); return send(res, { ok: true }, 201);
    }
    if (m === 'PUT') {
      const o = clean(t, await json(req), true); delete o.id; delete o.stack; const c = Object.keys(o); if (!c.length) throw new Bad('Nothing to change');
      if (!run(`UPDATE ${t} SET ${c.map((k) => k + '=?').join(',')} WHERE id=?`, ...Object.values(o), key).changes) throw new Bad('Not found', 404);
      unstack(t, o); changed(); return send(res, { ok: true });
    }
    if (m === 'DELETE') { run(`DELETE FROM ${t} WHERE id=?`, key); unstack(t); changed(); return send(res, { ok: true }); }
  }
  throw new Bad('Not found', 404);
}

/* ---------- static files ---------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const version = crypto.createHash('sha1'); for (const f of walk(PUB).sort()) version.update(f.slice(PUB.length)).update(fs.readFileSync(f)); const V = version.digest('hex').slice(0, 10);
const TEXT = new Set(['.html', '.css', '.js', '.svg', '.json']), packed = new Map();
const squeeze = (key, buf) => { let p = packed.get(key); if (!p) packed.set(key, p = { br: zlib.brotliCompressSync(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 6 } }), gzip: zlib.gzipSync(buf), raw: buf }); return p; };
function out(req, res, p, h) {
  const ae = req.headers['accept-encoding'] || '', enc = /\bbr\b/.test(ae) ? 'br' : /\bgzip\b/.test(ae) ? 'gzip' : null, b = p[enc || 'raw'];
  res.writeHead(200, { ...h, ...(enc ? { 'content-encoding': enc } : {}), vary: 'accept-encoding', 'content-length': b.length }); res.end(req.method === 'HEAD' ? undefined : b);
}
// Links to our own css, js and pictures carry the version, so browsers can keep them for good.
const stamp = (t, ext) => (ext === '.html' ? t.replace(/((?:href|src)="(?:css|js)\/[\w.-]+)"/g, `$1?v=${V}"`).replace('</head>', `<script>ASSETS="${V}"</script></head>`) : ext === '.js' ? t.replace(/from '\.\/([\w-]+\.js)'/g, `from './$1?v=${V}'`) : t);
function home() {
  if (page) return page; const c = content(false), hero = c.layers.length && c.layers.every((l) => l.stack) ? c.layers.at(-1).stack : '';
  const boot = `${hero ? `<link rel="preload" as="image" fetchpriority="high" href="${hero.slice(1)}?v=${V}">` : ''}<script type="application/json" id="boot">${JSON.stringify(c).replace(/</g, '\\u003c')}</script>`;
  packed.delete('home'); return (page = squeeze('home', Buffer.from(stamp(fs.readFileSync(path.join(PUB, 'index.html'), 'utf8'), '.html').replace('<!--boot-->', () => boot))));
}
function serve(req, res, url) {
  let f = decodeURIComponent(url.pathname);
  if (f === '/' || f === '/index.html') return out(req, res, home(), { 'content-type': MIME['.html'], 'cache-control': 'no-cache' });
  if (f === '/admin' || f === '/admin/') f = '/admin.html';
  const base = f.startsWith('/uploads/') ? UP : PUB, file = path.join(base, f.startsWith('/uploads/') ? f.slice(9) : f);
  if (!file.startsWith(base + path.sep)) throw new Bad('Not found', 404);
  let st; try { st = fs.statSync(file); } catch { throw new Bad('Not found', 404); }
  if (!st.isFile()) throw new Bad('Not found', 404);
  const ext = path.extname(file), keep = base === UP || ext === '.woff2' || url.searchParams.get('v') === V, tag = `"${V}-${st.size}-${st.mtimeMs | 0}"`;
  const h = { 'content-type': MIME[ext] || 'application/octet-stream', 'cache-control': keep ? 'public, max-age=31536000, immutable' : 'no-cache', etag: tag };
  if (req.headers['if-none-match'] === tag) { res.writeHead(304, h); return res.end(); }
  if (TEXT.has(ext)) return out(req, res, squeeze(file + tag, Buffer.from(stamp(fs.readFileSync(file, 'utf8'), ext))), h);
  res.writeHead(200, { ...h, 'content-length': st.size }); req.method === 'HEAD' ? res.end() : fs.createReadStream(file).pipe(res);
}

http.createServer(async (req, res) => {
  res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('referrer-policy', 'same-origin'); res.setHeader('x-frame-options', 'SAMEORIGIN');
  try { const url = new URL(req.url, 'http://x'); if (url.pathname.startsWith('/api/')) await api(req, res, url); else serve(req, res, url); }
  catch (e) { if (!(e instanceof Bad)) console.error(e); if (!res.headersSent) send(res, { error: e instanceof Bad ? e.message : 'Something broke on our side' }, e.code > 399 && e.code < 600 ? e.code : 500); else res.end(); }
}).listen(PORT, () => console.log(`Shop:  http://localhost:${PORT}\nAdmin: http://localhost:${PORT}/admin  (first password: data/ADMIN_PASSWORD.txt)`));
