import { api, live, esc, src } from './api.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
let C, O = [], tab = 'orders', stop, tt; const fresh = new Set();
const say = (m, bad) => { const t = $('#toast'); t.textContent = m; t.className = 'toast on' + (bad ? ' bad' : ''); clearTimeout(tt); tt = setTimeout(() => { t.className = 'toast'; }, 2400); };
const tryIt = async (f, ok) => { try { const r = await f(); if (ok) say(ok); return r ?? true; } catch (e) { if (e.code === 401) gate(); say(e.message, true); return false; } };
const money = (n) => C.settings.currency + Number(n).toLocaleString('en-PK');
const TABS = { orders: 'Orders', products: 'Products', layers: 'Burger layers', offers: 'Offers', bites: 'Photo wall', settings: 'Settings' };
const CATS = { burgers: 'Burgers', fries: 'Fries & chicken', pizza: 'Pizza', combos: 'Combos', extras: 'Cold & sweet' };
const NEXT = { new: ['cooking', 'Start cooking'], cooking: ['packing', 'Start packing'], packing: ['out', 'Send it out'], out: ['done', 'Mark done'] }, WORD = { new: 'New', cooking: 'Cooking', packing: 'Packing', out: 'On its way', done: 'Done', cancelled: 'Cancelled' };

function gate() { stop?.(); $('#app').hidden = true; $('#login').hidden = false; $('#pw').focus(); }
$('#login').onsubmit = async (e) => { e.preventDefault(); const er = $('.err', e.target); er.textContent = ''; try { await api('login', 'POST', { password: $('#pw').value }); $('#pw').value = ''; start(); } catch (x) { er.textContent = x.message; } };
$('#out').onclick = async () => { await tryIt(() => api('admin/logout', 'POST')); gate(); };

async function start() {
  try { [C, O] = await Promise.all([api('admin/content'), api('admin/orders')]); } catch (e) { if (e.code !== 401) say(e.message, true); return gate(); }
  $('#login').hidden = true; $('#app').hidden = false; draw(); stop?.(); let first = true;
  stop = live('admin=1', {
    order: (o) => { const i = O.findIndex((x) => x.id === o.id); if (i < 0) { O.unshift(o); fresh.add(o.id); say(`New order ${o.id}, ${money(o.total)}`); ding(); } else O[i] = o; top(); if (tab === 'orders') orders(); },
    open: async () => { if (!first) { O = await api('admin/orders').catch(() => O); top(); if (tab === 'orders') orders(); } first = false; }
  });
}
// Backup in case a proxy holds the live channel back.
setInterval(async () => { if ($('#app').hidden || document.hidden) return; const n = await api('admin/orders').catch(() => null); if (!n || JSON.stringify(n) === JSON.stringify(O)) return; const add = n.filter((o) => !O.some((x) => x.id === o.id)); O = n; if (add.length) { add.forEach((o) => fresh.add(o.id)); say(`New order ${add[0].id}`); ding(); } top(); if (tab === 'orders') orders(); }, 15000);
let ac; addEventListener('pointerdown', () => { ac ??= new AudioContext(); }, { once: true });
function ding() { if (!ac) return; [660, 880].forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .16; o.frequency.value = f; g.gain.setValueAtTime(.2, t); g.gain.exponentialRampToValueAtTime(.001, t + .4); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .4); }); }
function top() {
  $('#brand').textContent = C.settings.brand; document.title = `${C.settings.brand} admin`; const n = O.filter((o) => o.status === 'new').length;
  $('#tabs').innerHTML = Object.entries(TABS).map(([k, v]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}" ${k === tab ? 'aria-current="page"' : ''}>${v}${k === 'orders' && n ? `<i>${n}</i>` : ''}</button>`).join('');
  $('#open').checked = C.settings.open; $('#opent').textContent = C.settings.open ? 'Open' : 'Closed';
}
$('#tabs').onclick = (e) => { const b = e.target.closest('button'); if (b) { tab = b.dataset.t; draw(); scrollTo(0, 0); } };
$('#open').onchange = async (e) => { const v = e.target.checked; if (await tryIt(() => api('admin/settings', 'PUT', { open: v }), v ? 'Taking orders' : 'Orders paused')) C.settings.open = v; top(); };
const draw = () => { top(); ({ orders, settings }[tab] || (() => table(tab)))(); };

function orders() {
  const d0 = new Date().setHours(0, 0, 0, 0), day = O.filter((o) => o.created >= d0 && o.status !== 'cancelled'), liveO = O.filter((o) => NEXT[o.status]).reverse(), old = O.filter((o) => !NEXT[o.status]);
  const card = (o) => `<article class="ord ${fresh.has(o.id) ? 'fresh' : ''}"><header><b>${o.id}</b><span>${new Date(o.created).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span></header><div><span class="pill">${WORD[o.status]}</span> <span class="pill">${o.mode === 'pickup' ? 'Pickup' : 'Delivery'}</span></div><div><b>${esc(o.name)}</b>, <a href="tel:${esc(o.phone.replace(/[^\d+]/g, ''))}">${esc(o.phone)}</a>${o.address ? `<br>${esc(o.address)}` : ''}</div><ul>${o.items.map((i) => `<li><span>${i.qty} × ${esc(i.name)}</span><span>${money(i.price * i.qty)}</span></li>`).join('')}</ul><div class="t"><span>Total</span><span>${money(o.total)}</span></div>${NEXT[o.status] ? `<div class="act"><button class="btn" data-o="${o.id}" data-s="${NEXT[o.status][0]}">${o.mode === 'pickup' && o.status === 'packing' ? 'Ready for pickup' : NEXT[o.status][1]}</button><button class="del" data-o="${o.id}" data-s="cancelled">Cancel</button></div>` : ''}</article>`;
  $('#main').innerHTML = `<div class="bar"><h1>Orders</h1><div class="kpi"><div><b>${day.length}</b>today</div><div><b>${money(day.reduce((a, o) => a + o.total, 0))}</b>sales today</div></div></div>${liveO.length ? `<div class="orders">${liveO.map(card).join('')}</div>` : '<p class="none">No open orders. New ones show up here by themselves.</p>'}${old.length ? `<div class="bar" style="margin-top:36px"><h2>Finished</h2></div><div class="orders">${old.slice(0, 30).map(card).join('')}</div>` : ''}`;
}

const inp = (l, k, v, c = '', x = '') => `<label class="f ${c}">${l}<input data-k="${k}" value="${esc(v)}" ${x}></label>`, NUM = 'type="number" min="0" step="1" inputmode="numeric"';
const area = (l, k, v) => `<label class="f w6">${l}<textarea data-k="${k}" rows="2">${esc(v)}</textarea></label>`;
const pick = (k, v, bg) => `<button class="pic" data-pic="${k}" ${bg ? `style="--pc:${esc(bg)}"` : ''} aria-label="Change picture">${v ? `<img alt="" src="${esc(src(v))}">` : ''}<span>Change</span></button>`;
const sel = (l, k, v, opts, c = '') => `<label class="f ${c}">${l}<select data-k="${k}">${opts.map(([a, b]) => `<option value="${esc(a)}" ${a === v ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></label>`;
const end = (r, sw) => `<div class="end">${sw ? `<label class="sw lt"><input type="checkbox" data-k="active" ${r.active ? 'checked' : ''}><span></span><em>On the site</em></label>` : '<span></span>'}<button class="del" data-del>Delete</button></div>`;
const ROW = {
  products: (r) => [pick('image', r.image), inp('Name', 'name', r.name, 'w4') + inp('Price', 'price', r.price, '', NUM) + sel('Section', 'category', r.category, Object.entries(CATS), 'w3') + inp('Weight, g', 'grams', r.grams, '', NUM) + inp('Order', 'sort', r.sort, '', NUM).replace('class="f "', 'class="f" style="grid-column:span 1"') + area('Description', 'blurb', r.blurb) + end(r, 1)],
  layers: (r) => [pick('image', r.image), inp('Name', 'name', r.name, 'w6') + inp('Weight, g', 'grams', r.grams, 'w3', NUM) + inp('Position, 0 is the bottom', 'sort', r.sort, 'w3', NUM) + area('Line shown when it lands', 'note', r.note) + end(r)],
  offers: (r) => [`<div class="pics">${[0, 1, 2].map((i) => pick('images.' + i, r.images[i], r.bg)).join('')}</div>`, inp('Title', 'title', r.title, 'w6') + area('What is in it', 'blurb', r.blurb) + inp('Offer price', 'price', r.price, 'w3', NUM) + inp('Price before', 'was', r.was, 'w3', NUM) + inp('Background', 'bg', r.bg, '', 'type="color"') + inp('Lettering', 'ink', r.ink, '', 'type="color"') + inp('Order', 'sort', r.sort, '', NUM) + end(r, 1)],
  bites: (r) => [pick('image', r.image), inp('Headline', 'title', r.title, 'w6') + area('Line', 'line', r.line) + sel('Sells', 'product', r.product, [['', 'Nothing'], ...C.products.map((p) => [p.id, p.name])], 'w4') + inp('Order', 'sort', r.sort, '', NUM) + end(r)]
};
const HELP = { products: 'Tap a picture to change it. Food cut out on a transparent background looks best.', layers: 'The pieces that drop on scroll. Keep every layer picture square and the same size, with the food in its final spot, so they stack.', offers: 'Up to three pictures each. The first one is the big one.', bites: 'Square photos fill the wall best.' };
const BLANK = { products: { name: 'New item', category: 'burgers', price: 0, active: 0 }, layers: { name: 'New layer' }, offers: { title: 'New offer', price: 0, active: 0 }, bites: { title: 'New photo' } };
function table(t) { $('#main').innerHTML = `<div class="bar"><div><h1>${TABS[t]}</h1><p>${HELP[t]}</p></div><button class="btn" data-new>Add new</button></div><div class="rows">${C[t].map((r) => { const [a, b] = ROW[t](r); return `<section class="row ${r.active === 0 ? 'off' : ''}" data-id="${esc(r.id)}">${a}<div class="g">${b}</div></section>`; }).join('')}</div>`; }
const again = async () => { C = await api('admin/content'); const y = scrollY; draw(); scrollTo(0, y); };

function settings() {
  const s = C.settings, f = (l, k, x = '') => inp(l, k, s[k], '', x);
  $('#main').innerHTML = `<div class="bar"><div><h1>Settings</h1><p>Changes save when you leave a field and show on the site straight away.</p></div></div>
  <div class="set" data-set><h2>Brand</h2>${f('Name', 'brand')}${f('Second word', 'brandSub')}${f('Phone', 'phone', 'type="tel"')}${f('Address', 'address')}${f('Currency sign', 'currency')}${f('Delivery fee', 'deliveryFee', NUM)}</div>
  <div class="set" data-set><h2>Words on the site</h2>${sel('Burger sold in the first scene', 'burgerProduct', s.burgerProduct, C.products.map((p) => [p.id, p.name]))}${f('Burger title', 'burgerTitle')}${f('Menu title', 'menuTitle')}${f('Menu note', 'menuNote')}${f('Tray title', 'trayTitle')}${f('Tray note', 'trayNote')}${f('Pizza note', 'pizzaNote')}${f('Checkout title', 'checkoutTitle')}</div>
  <form class="set" id="pwf"><h2>Password</h2><label class="f">Current password<input id="pnow" type="password" autocomplete="current-password" required></label><label class="f">New password, 8 or more characters<input id="pnext" type="password" autocomplete="new-password" minlength="8" required></label><button class="btn" style="justify-self:start">Change password</button></form>`;
  $('#pwf').onsubmit = async (e) => { e.preventDefault(); if (await tryIt(() => api('admin/password', 'PUT', { now: $('#pnow').value, next: $('#pnext').value }), 'Password changed')) e.target.reset(); };
}

$('#main').addEventListener('change', async (e) => {
  const k = e.target.dataset.k; if (!k) return; let v = e.target.type === 'checkbox' ? (e.target.checked ? 1 : 0) : e.target.value; if (e.target.type === 'number') v = Number(v || 0);
  if (e.target.closest('[data-set]')) { if (await tryIt(() => api('admin/settings', 'PUT', { [k]: v }), 'Saved')) { C.settings[k] = v; top(); } return; }
  const row = e.target.closest('.row'), r = C[tab].find((x) => String(x.id) === row.dataset.id);
  if (await tryIt(() => api(`admin/${tab}/${encodeURIComponent(r.id)}`, 'PUT', { [k]: v }), 'Saved')) { r[k] = v; if (k === 'active') row.classList.toggle('off', !v); } else e.target.type === 'checkbox' ? (e.target.checked = !!r[k]) : (e.target.value = r[k]);
});
let target;
$('#main').addEventListener('click', async (e) => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.s) { const id = +t.dataset.o; if (t.dataset.s === 'cancelled' && !(await ask('Cancel this order? The customer will see it right away.', 'Cancel order'))) return; fresh.delete(id); const o = await tryIt(() => api('admin/orders/' + id, 'PUT', { status: t.dataset.s })); if (o) { O[O.findIndex((x) => x.id === id)] = o; top(); orders(); } }
  else if (t.dataset.pic) { target = { t: tab, id: t.closest('.row').dataset.id, k: t.dataset.pic, el: t }; $('#file').value = ''; $('#file').click(); }
  else if ('new' in t.dataset) { if (await tryIt(() => api('admin/' + tab, 'POST', BLANK[tab]), 'Added at the end')) { await again(); $$('.row').at(-1)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); } }
  else if ('del' in t.dataset) { const row = t.closest('.row'); if (await ask('Delete this for good?', 'Delete') && await tryIt(() => api(`admin/${tab}/${encodeURIComponent(row.dataset.id)}`, 'DELETE'), 'Deleted')) again(); }
});
const ask = (m, yes) => new Promise((ok) => { const d = $('#ask'); $('p', d).textContent = m; $('.red', d).textContent = yes; d.returnValue = 'no'; d.showModal(); d.onclick = (e) => { if (e.target.value) d.close(e.target.value); }; d.onclose = () => ok(d.returnValue === 'yes'); });
// Phone photos are huge, so shrink them here before sending.
async function shrink(file) { const b = await createImageBitmap(file).catch(() => { throw new Error('That picture could not be opened. Use PNG, JPG or WebP.'); }); const k = Math.min(1, (globalThis.ZAIB_DEMO ? 700 : 1400) / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); const out = await new Promise((r) => c.toBlob(r, 'image/webp', .88)); return out?.type === 'image/webp' ? out : new Promise((r) => c.toBlob(r, 'image/png')); }
$('#file').onchange = async (e) => {
  const f = e.target.files[0]; if (!f) return; const { t, id, k, el } = target; say('Uploading…');
  await tryIt(async () => { const { url } = await api('admin/upload', 'POST', await shrink(f)), r = C[t].find((x) => String(x.id) === id); let d; if (k.startsWith('images.')) { const a = [0, 1, 2].map((i) => r.images[i] || ''); a[+k.slice(7)] = url; d = { images: a.filter(Boolean) }; } else d = { image: url }; await api(`admin/${t}/${encodeURIComponent(id)}`, 'PUT', d); Object.assign(r, d); const im = $('img', el) || el.insertBefore(new Image(), el.firstChild); im.src = src(url); }, 'Picture changed on the site');
};
start();
