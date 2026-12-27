import { api, live, esc, src } from './api.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const small = matchMedia('(max-width:760px),(max-width:1023px) and (orientation:portrait)'), phone = matchMedia('(max-width:640px)');
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } } };
let C, S; // content, settings
const money = (n) => S.currency + Number(n).toLocaleString('en-PK'), num = (n) => Math.round(n).toLocaleString('en-PK');
const prod = (id) => C.products.find((p) => p.id === id);
const CATS = [['combos', 'Combos', '#ff8a3d'], ['burgers', 'Burgers', '#ff8fb0'], ['pizza', 'Pizza', '#6fd6c8'], ['fries', 'Fries & chicken', '#ffc233'], ['extras', 'Cold & sweet', '#c8b6ff']];
const inCat = (c) => C.products.filter((p) => p.category === c);

/* ---------- sound (off until asked for) ---------- */
let ac, sound = false;
function pop(f = 320, len = .12, type = 'sine') {
  if (!sound) return; ac ??= new AudioContext();
  const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .45, t + len);
  g.gain.setValueAtTime(.16, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len);
}
$('#snd').onclick = (e) => { sound = !sound; e.currentTarget.setAttribute('aria-pressed', sound); pop(520); };

/* ---------- bag ---------- */
let bag = store.get('zaib-bag', []); // [{id, qty}]
const item = (id) => { if (id.startsWith('offer-')) { const o = C.offers.find((x) => 'offer-' + x.id === id); return o && { name: o.title, price: o.price, image: o.images[0], grams: 0 }; } return prod(id); };
const qtyOf = (id) => bag.find((b) => b.id === id)?.qty || 0;
const totals = () => bag.reduce((a, b) => { const p = item(b.id); return p ? { n: a.n + b.qty, t: a.t + p.price * b.qty } : a; }, { n: 0, t: 0 });
function setQty(id, q) { const b = bag.find((x) => x.id === id); if (b) b.qty = clamp(q, 0, 50); else bag.push({ id, qty: clamp(q, 0, 50) }); bag = bag.filter((x) => x.qty > 0); saveBag(); }
function saveBag() {
  store.set('zaib-bag', bag); const { n, t } = totals();
  $('#bagn').hidden = !n; $('#bagn').textContent = n; $('#bagtxt').textContent = n ? money(t) : 'Bag'; $('#bag').setAttribute('aria-label', n ? `Your bag, ${n} ${n === 1 ? 'item' : 'items'}, ${money(t)}` : 'Your bag, empty');
  $$('.plus[data-add]').forEach((b) => { const q = qtyOf(b.dataset.add); b.classList.toggle('has', q > 0); b.textContent = q || '+'; b.style.fontSize = q ? '' : '27px'; });
  if (!order) drawOrder();
}
function add(id, from, n = 1) {
  const p = item(id); if (!p) return;
  setQty(id, qtyOf(id) + n); fly(p.image, from); pop(420);
}
function fly(image, from) {
  const bagEl = $('#bag'), hit = () => { bagEl.classList.remove('hit'); void bagEl.offsetWidth; bagEl.classList.add('hit'); };
  if (calm || !from) return hit();
  const a = from.getBoundingClientRect(), b = bagEl.getBoundingClientRect(), w = clamp(innerWidth * .11, 70, 140), i = new Image();
  i.className = 'fly'; i.src = src(image); i.style.width = i.style.height = w + 'px'; document.body.append(i);
  const x0 = a.left + a.width / 2 - w / 2, y0 = a.top + a.height / 2 - w / 2, x1 = b.left + b.width / 2 - w / 2, y1 = b.top + b.height / 2 - w / 2, K = [];
  for (let k = 0; k <= 16; k++) { const t = k / 16, m = 1 - t, cx = lerp(x0, x1, .35), cy = Math.min(y0, y1) - 90; K.push({ transform: `translate(${m * m * x0 + 2 * m * t * cx + t * t * x1}px,${m * m * y0 + 2 * m * t * cy + t * t * y1}px) scale(${1 + .3 * Math.sin(t * Math.PI) - .75 * t * t}) rotate(${t * 220}deg)` }); }
  i.animate(K, { duration: 460, easing: 'cubic-bezier(.4,.1,.6,1)' }).onfinish = () => { i.remove(); hit(); pop(240); };
}
let toastT; const toast = (m) => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); };
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-add]'); if (b) return add(b.dataset.add, b);
  const q = e.target.closest('[data-q]'); if (q) { setQty(q.dataset.q, qtyOf(q.dataset.q) + Number(q.dataset.d)); pop(q.dataset.d > 0 ? 420 : 260); }
});
const plus = (p) => `<button class="plus" data-add="${esc(p.id)}" aria-label="Add ${esc(p.name)}">+</button>`;

/* ---------- navigation ---------- */
const secs = $$('.sec'), navs = secs.filter((s) => s.dataset.nav);
$('#rail').insertAdjacentHTML('beforeend', navs.map((s) => `<a href="#${s.id}">${s.dataset.nav}</a>`).join(''));
$('#sheet').innerHTML = navs.map((s, i) => `<a style="--i:${i}" href="#${s.id}">${s.dataset.nav}</a>`).join('') + `<a style="--i:${navs.length}" href="#order">Your bag</a>`;
const sheet = $('#sheet'); let sheetT;
function menuOpen(o) { clearTimeout(sheetT); $('#secbtn').setAttribute('aria-expanded', o); $('#secbtn').textContent = o ? 'Close' : 'Sections'; document.body.style.overflow = o ? 'hidden' : ''; if (o) { sheet.hidden = false; void sheet.offsetWidth; sheet.classList.add('open'); } else { sheet.classList.remove('open'); sheetT = setTimeout(() => { sheet.hidden = true; }, 560); } curSec = null; }
$('#secbtn').onclick = () => menuOpen(!sheet.classList.contains('open'));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && sheet.classList.contains('open')) menuOpen(false); });
let goId = 0;
function go(y) { // quick, fixed-length glide: a long page never means a long wait
  y = clamp(y, 0, document.documentElement.scrollHeight - innerHeight); if (calm) return scrollTo(0, y);
  const id = ++goId, a = scrollY, t0 = performance.now(), d = 480, step = (t) => { if (id !== goId) return; const k = clamp((t - t0) / d), e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; scrollTo(0, a + (y - a) * e); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step);
}
for (const e of ['wheel', 'touchstart', 'keydown']) addEventListener(e, () => { goId++; }, { passive: true });
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return; const t = $(a.getAttribute('href')); if (!t) return;
  e.preventDefault(); if (sheet.classList.contains('open')) menuOpen(false); go(t.offsetTop + (t.id === 'burger' ? 0 : 1));
});
let curSec;
function navTick(y) {
  const at = secs.findLast((s) => s.offsetTop <= y + 60) || secs[0];
  if (at === curSec) return; curSec = at;
  document.documentElement.style.setProperty('--now', sheet.classList.contains('open') ? '#fff6e8' : at.id === 'offers' ? offerNow()?.ink || '#fff' : at.dataset.ink);
  const blob = $('.blob'), links = $$('#rail a'), on = links.find((a) => a.hash === '#' + at.id);
  links.forEach((a) => { a.classList.toggle('on', a === on); if (a === on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  blob.style.width = (on?.offsetWidth || 0) + 'px'; if (on) blob.style.transform = `translateX(${on.offsetLeft}px)`;
}

/* ---------- 1. burger ---------- */
let L = [], heroNum = 0, heroAt = -1, heroShown = -1;
function drawBurger() {
  L = C.layers; const p = prod(S.burgerProduct) || inCat('burgers')[0];
  // With "stack" pictures each landed state is one photo with true shadows. Without them the single layers are piled up.
  const piled = L.length && L.every((l) => l.stack), pic = (u, c, hi) => `<img alt="" class="${c}" src="${esc(src(u))}" fetchpriority="${hi ? 'high' : 'low'}">`;
  $('#pile').innerHTML = (piled ? L.map((l, i) => pic(l.stack, 'st', i === L.length - 1)).join('') : '') + L.map((l) => pic(l.image, 'solo', !piled)).join('');
  $('#stack').innerHTML = L.map((l) => `<li><span>${esc(l.name)}</span><span>${l.grams} g</span></li>`).join('');
  $('#heroBuy').hidden = !p; if (p) { $('#heroPrice').textContent = money(p.price); $('#heroAdd').textContent = `Add the ${p.name}`; $('#heroAdd').dataset.add = p.id; $('#heroAdd').classList.remove('plus'); }
  L.el = $$('#pile .solo'); L.st = $$('#pile .st'); L.last = -1; [...L.st, ...L.el].forEach((m) => m.decode?.().catch(() => {})); L.li = $$('#stack li'); heroAt = heroShown = -1;
}
const land = (t) => (t < .72 ? 1 - (t / .72) ** 2.2 : .035 * Math.sin((t - .72) / .28 * Math.PI)); // fall, then one small bounce
function burgerTick(P) {
  const n = L.length, H = innerHeight * 1.05; if (!n) return;
  if (P === L.last && heroNum === L.sum && heroShown === L.sum) return; L.last = P;
  const k = clamp((P - .13) / .76) * (n - 1); let at = 0, press = 0, w = 0, b = 0, run = true; const ys = [];
  L.el.forEach((el, i) => {
    let y = 0, r = 0, inn = true, s = 1;
    if (i) {
      const up = clamp((P - .008 * (n - i) * .9) / .055), t = clamp(k - (i - 1));
      if (P < .13) { y = ease(up) * up; inn = up < .3; r = y * (i % 2 ? 14 : -14); s = up > 0 ? 0 : 1; }
      else { y = land(t); s = clamp((t - .74) / .26); inn = t >= .7; r = (t < .72 ? y : 0) * (i % 2 ? 16 : -16); if (t > .7 && t < 1) press = Math.max(press, Math.sin((t - .7) / .3 * Math.PI)); }
    }
    if (inn) { at = i; w += L[i].grams; }
    ys[i] = y; if (run && s >= 1) b = i; else run = false;
    el.style.transform = `translate3d(0,${-y * H}px,0) rotate(${r}deg)`;
  });
  L.el.forEach((el, i) => { el.style.visibility = ys[i] > .98 || (L.st.length && i <= b) ? 'hidden' : 'visible'; });
  L.st.forEach((el, i) => { el.style.visibility = i === b ? 'visible' : 'hidden'; });
  L.sum = w;
  $('#pile').style.transform = `scale(${1 + press * .018},${1 - press * .035})`;
  heroNum = Math.abs(w - heroNum) < .6 ? w : lerp(heroNum, w, .3);
  const s = Math.round(heroNum); if (s !== heroShown) { heroShown = s; $('#grams').textContent = s; }
  if (at !== heroAt) { if (P > .13 && at > heroAt && heroAt >= 0) pop(150 + at * 22, .14, 'triangle'); heroAt = at; $('#layersay').innerHTML = `<b>${esc(L[at].name)}.</b> ${esc(L[at].note)}`; L.li.forEach((li, i) => { li.classList.toggle('in', i <= at); li.classList.toggle('on', i === at); }); }
  $('#heroBuy').classList.toggle('off', P > .02 && P < .87); $('#cue').style.opacity = P > .012 ? 0 : 1;
}

/* ---------- 2. menu book ---------- */
let B = [], cats = [];
function drawMenu() {
  cats = CATS.filter(([c]) => inCat(c).length);
  const pic = ([c, n, col]) => { const p = inCat(c)[0]; return `<h3>${n}</h3><img alt="" src="${esc(src(p.image))}">`; };
  const list = ([c, n]) => `<div class="face front list"><h3>${n}</h3><ul>${inCat(c).map((p) => `<li><b>${esc(p.name)}</b><p>${esc(p.blurb)}</p><span>${money(p.price)}</span>${plus(p)}</li>`).join('')}</ul></div>`;
  const cover = `<div class="face front cover"><b>${esc(S.brand)}</b><img alt="" src="${esc(src((prod(S.burgerProduct) || C.products[0])?.image))}"><h2>${esc(S.menuTitle)}</h2><p>${esc(S.menuNote)}</p></div>`;
  const back = (c) => (c ? `<div class="face back pic" style="--c:${c[2]}">${pic(c)}</div>` : '<div class="face back" style="background:#cfe56b"></div>');
  $('#book').innerHTML = [cover, ...cats.map(list)].map((f, i) => `<div class="leaf">${f}${back(cats[i])}</div>`).join('');
  $('#booktabs').innerHTML = cats.map((c, i) => `<button data-i="${i + 1}">${c[1]}</button>`).join('');
  B = $$('#book .leaf'); B.tab = $$('#booktabs button'); B.at = -1;
  const im = (c, i) => src(inCat(c)[i]?.image || C.products[0]?.image); $('#prop1').src = im('fries', 0); $('#prop2').src = im('pizza', 0); $('#prop3').src = im('extras', 0);
}
$('#booktabs').onclick = (e) => { const i = e.target.dataset.i; if (i) { const s = $('#menu'); go(s.offsetTop + (s.offsetHeight - innerHeight) * (i / (cats.length + .35))); } };
function menuTick(P) {
  const n = cats.length, v = P * (n + .35); let at = 0;
  B.forEach((el, i) => {
    const t = i < n ? ease(clamp((v - i - .22) / .62)) : 0, a = -180 * t; if (t > .5) at = i + 1;
    el.style.transform = `perspective(2200px) rotateY(${a}deg)`; el.style.zIndex = t > .5 ? i : n - i;
    if (small.matches) el.style.opacity = t > .5 ? clamp((1 - t) * 3) : 1; else el.style.opacity = 1;
  });
  const open = small.matches ? 0 : ease(clamp((v - .22) / .62));
  $('#book').style.transform = `translateX(${lerp(-25, 0, open)}%) rotateX(${8 - 3 * open}deg) rotateZ(${lerp(-2.5, 0, clamp(v))}deg)`;
  if (at !== B.at) { if (B.at >= 0) pop(700, .07, 'triangle'); B.at = at; B.forEach((el, i) => { el.style.pointerEvents = i === at ? 'auto' : 'none'; el.inert = i !== at; }); B.tab.forEach((b, i) => b.classList.toggle('on', i + 1 === at)); const on = B.tab[at - 1]; if (on && small.matches) on.parentNode.scrollTo({ left: on.offsetLeft - innerWidth / 2 + on.offsetWidth / 2, behavior: 'smooth' }); }
}

/* ---------- 3. range ---------- */
const TABS = [['burgers', 'Burgers', '#c8b6ff', ['#ff5c8a', '#fff6e8', '#2b1037', '#fff6e8', '#cfe56b', '#ffc233']], ['fries', 'Fries', '#cfe56b', ['#0f5a52', '#fff6e8', '#ff8a3d', '#fff6e8', '#2b1037', '#ffc233']], ['combos', 'Combos', '#ff8a3d', ['#fff6e8', '#2b1037', '#ffd98a', '#6fd6c8', '#e8315f', '#fff6e8']]];
const DARK = new Set(['#2b1037', '#0f5a52', '#e8315f']); let tab = 0;
function drawRange(anim) {
  const [c, , bg, cols] = TABS[tab]; $('#range').style.setProperty('--rb', bg);
  $('#rtabs').innerHTML = TABS.map(([k, n], i) => `<button role="tab" data-t="${i}" aria-selected="${i === tab}"><img alt="" src="${esc(src(inCat(k)[0]?.image))}">${n}</button>`).join('');
  const g = $('#grid'); g.className = 'grid t' + tab;
  g.innerHTML = inCat(c).slice(0, 6).map((p, i) => `<article class="card ${DARK.has(cols[i]) ? 'dark' : ''}" style="--bg:${cols[i]};--fg:${DARK.has(cols[i]) ? '#fff6e8' : '#2b1037'}"><img alt="" loading="lazy" src="${esc(src(p.image))}"><h3>${esc(p.name)}</h3><p>${esc(p.blurb)}</p><div class="pr">${money(p.price)}<small>${num(p.grams)} g</small></div>${plus(p)}</article>`).join('');
  if (anim && !calm) $$('.card', g).forEach((el, i) => { el.animate([{ transform: `translateY(90px) scale(.86) rotate(${i % 2 ? 5 : -5}deg)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: i * 28, easing: 'cubic-bezier(.25,1.4,.45,1)', fill: 'backwards' }); $('img', el).animate([{ scale: .4, rotate: '-30deg' }, { scale: 1, rotate: '0deg' }], { duration: 480, delay: 40 + i * 28, easing: 'cubic-bezier(.25,1.5,.45,1)', fill: 'backwards' }); });
  saveBag();
}
$('#rtabs').onclick = (e) => { const b = e.target.closest('button'); if (b && +b.dataset.t !== tab) { tab = +b.dataset.t; pop(380); drawRange(true); $$('#rtabs button')[tab].focus({ preventScroll: true }); } };

/* ---------- 4. tray with a working scale ---------- */
let T = [], needle = 0, needleV = 0, panY = 0, panV = 0, twShown = 0;
const SIZE = { burgers: 62, pizza: 60, fries: 58, extras: 44, combos: 64 };
const PICKS = ['zaib-double', 'pepperoni', 'house-fries', 'bucket', 'nuggets', 'cheese-drip', 'cola', 'dips', 'donut'];
$('#ticks').innerHTML = Array.from({ length: 30 }, (_, i) => { const a = i * 12 * Math.PI / 180, r = i % 5 ? 88 : 82, s = Math.sin(a), c = -Math.cos(a); return `<path d="M${300 + s * r} ${402 + c * r}L${300 + s * 95} ${402 + c * 95}" stroke="#2b1037" stroke-width="${i % 5 ? 2 : 4}"/>` + (i % 5 ? '' : `<text x="${300 + s * 66}" y="${402 + c * 66 + 5}" text-anchor="middle" font-family="Bagel" font-size="16" fill="#2b1037">${i / 10}</text>`); }).join('') + '<text x="300" y="456" text-anchor="middle" font-family="Onest" font-weight="700" font-size="13" fill="#2b1037">kg</text>';
function drawTray() {
  const list = [...PICKS.map(prod).filter(Boolean), ...C.products.filter((p) => !PICKS.includes(p.id) && p.category !== 'combos')].slice(0, 9);
  $('#picks').innerHTML = list.map((p) => `<button class="pick" data-pick="${esc(p.id)}"><img alt="" src="${esc(src(p.image))}"><div>${esc(p.name)}<span>${money(p.price)}</span></div></button>`).join('');
  T = T.filter((b) => prod(b.id) || (b.el.remove(), false)); tallyUp();
}
$('#picks').onclick = (e) => {
  const b = e.target.closest('[data-pick]'); if (!b) return; const p = prod(b.dataset.pick);
  if (T.length >= 24) return toast('That is all the scale can hold.');
  const r = SIZE[p.category] || 50, el = new Image(); el.alt = ''; el.src = src(p.image); $('#drops').append(el);
  T.push({ id: p.id, r, el, x: 300 + (Math.random() - .5) * 170, y: -160, vx: 0, vy: 260, a: (Math.random() - .5) * .9, hit: false }); tallyUp(); wake();
};
function tallyUp() { $('#tcount').textContent = T.length ? `${T.length} ${T.length > 1 ? 'things' : 'thing'} on the tray.` : 'Nothing on it yet.'; $('#tp').textContent = money(T.reduce((a, b) => a + prod(b.id).price, 0)); $('#tadd').disabled = $('#tclear').disabled = !T.length; }
const clearTray = () => { T.forEach((b, i) => { b.el.animate([{}, { transform: `translate(${(i % 2 ? 1 : -1) * 400}px,-300px) rotate(${i % 2 ? 200 : -200}deg)`, opacity: 0 }], { duration: 420, easing: 'ease-in', composite: 'add' }).onfinish = () => b.el.remove(); }); T = []; tallyUp(); };
$('#tclear').onclick = clearTray;
$('#tadd').onclick = (e) => { T.forEach((b) => setQty(b.id, qtyOf(b.id) + 1)); fly(prod(T[0].id).image, e.currentTarget); toast('Whole tray is in your bag.'); clearTray(); };
let trayQuiet = 99; const wake = () => { trayQuiet = 0; };
function trayTick(dt) {
  if (trayQuiet > 3) return; trayQuiet += dt;
  const u = $('#scale').clientWidth / 600, steps = 4, h = dt / steps; let landed = 0;
  for (let s = 0; s < steps; s++) {
    for (const b of T) { b.vy += 2600 * h; b.x += b.vx * h; b.y += b.vy * h; b.vx *= .985; b.a *= 1 - 3.500 * h; }
    for (let i = 0; i < T.length; i++) {
      const b = T[i]; const rr = b.r * .74;
      for (let j = i + 1; j < T.length; j++) { const c = T[j], R = rr + c.r * .74, dx = c.x - b.x, dy = c.y - b.y, d = Math.hypot(dx, dy) || 1; if (d < R) { const o = (R - d) / 2, nx = dx / d, ny = dy / d; b.x -= nx * o; b.y -= ny * o; c.x += nx * o; c.y += ny * o; const v = (c.vx - b.vx) * nx + (c.vy - b.vy) * ny; if (v < 0) { const q = v * .56; b.vx += q * nx; b.vy += q * ny; c.vx -= q * nx; c.vy -= q * ny; if (v < -260) { landed = Math.max(landed, -v); c.hit = true; } c.a += nx * .02; } } }
      const fl = 196 - rr; if (b.y > fl) { b.y = fl; if (b.vy > 200) { landed = Math.max(landed, b.vy); b.vy *= -.24; b.hit = true; } else b.vy = 0; b.vx *= .9; }
      if (b.x < 92 + rr) { b.x = 92 + rr; b.vx = Math.abs(b.vx) * .3; } if (b.x > 508 - rr) { b.x = 508 - rr; b.vx = -Math.abs(b.vx) * .3; }
    }
  }
  if (landed > 260) { panV += landed * .05; pop(120, .16, 'triangle'); }
  panV += (-panY * 240 - panV * 14) * dt; panY = clamp(panY + panV * dt, -8, 16);
  const g = T.reduce((a, b) => a + (b.hit ? prod(b.id).grams : 0), 0), goal = Math.min(g / 3000, 1.9) * 360;
  needleV += ((goal - needle) * 90 - needleV * 9) * dt; needle += needleV * dt; twShown = Math.abs(g - twShown) < 1 ? g : lerp(twShown, g, .14);
  if (Math.abs(goal - needle) > .2 || Math.abs(g - twShown) > 0 || Math.abs(needleV) > 1) trayQuiet = Math.min(trayQuiet, 2);
  $('#needle').setAttribute('transform', `rotate(${needle.toFixed(2)} 300 402)`); $('#pan').setAttribute('transform', `translate(0 ${panY.toFixed(2)})`); $('#tw').textContent = num(twShown);
  for (const b of T) { b.el.style.width = b.el.style.height = b.r * 2 * u + 'px'; b.el.style.transform = `translate3d(${(b.x - b.r) * u}px,${(b.y - b.r + panY) * u}px,0) rotate(${b.a}rad)`; }
}

/* ---------- 5. pizza ---------- */
let pz = 0, ang = 0, spinV = 0, pull = 0, pulls = [], cmShown = -1; const strings = $('#strings'), sx = strings.getContext('2d'), pies = () => inCat('pizza');
function drawPizza(anim) {
  const ps = pies(); pz = clamp(pz, 0, Math.max(0, ps.length - 1)); const p = ps[pz]; $('#pizza').hidden = !p; if (!p) return;
  $('#pname').textContent = p.name; $('#pblurb').textContent = p.blurb; $('#pprice').textContent = money(p.price); $('#padd').dataset.add = p.id;
  $('#ppick').innerHTML = ps.slice(0, 3).map((q, i) => `<button data-p="${i}" class="${i === pz ? 'on' : ''}" aria-pressed="${i === pz}"><img alt="" src="${esc(src(q.image))}">${esc(q.name)}</button>`).join('');
  const set = () => { $('#pimg').src = $('#pslice').src = src(p.image); };
  if (anim && !calm) { const d = $('#disc'); d.animate([{ transform: 'none' }, { transform: 'translateX(-120vw) rotate(-300deg)' }], { duration: 190, easing: 'cubic-bezier(.6,0,.9,.4)' }).onfinish = () => { set(); d.animate([{ transform: 'translateX(120vw) rotate(300deg)' }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.15,.9,.3,1.05)' }); }; } else set();
  const rnd = (i) => { const s = Math.sin(i * 91.7) * 1e4; return s - Math.floor(s); };
  pulls = Array.from({ length: 26 }, (_, i) => ({ side: i % 2 ? 1 : -1, d: .1 + .5 * rnd(i), w: .7 + 1.5 * rnd(i + 40), snap: .35 + .75 * rnd(i + 80), sag: rnd(i + 120) }));
}
$('#ppick').onclick = (e) => { const b = e.target.closest('button'); if (b && +b.dataset.p !== pz) { pz = +b.dataset.p; pop(300); drawPizza(true); } };
{ const d = $('#disc'); let on = 0, last, lt; const A = (e) => { const r = d.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI; };
  d.onpointerdown = (e) => { on = 1; last = A(e); lt = e.timeStamp; spinV = 0; d.setPointerCapture(e.pointerId); };
  d.onpointermove = (e) => { if (!on) return; let k = A(e), q = k - last; if (q > 180) q -= 360; if (q < -180) q += 360; ang += q; spinV = lerp(spinV, q / Math.max(8, e.timeStamp - lt) * 1000, .4); last = k; lt = e.timeStamp; };
  d.onpointerup = d.onpointercancel = () => { on = 0; }; }
function pizzaTick(P, dt) {
  ang += spinV * dt; spinV *= Math.exp(-1.7 * dt); if (Math.abs(spinV) < 1) spinV = 0;
  pull = ease(clamp((P - .12) / .66)); const D = $('#disc').clientWidth, off = pull * D * .23, rot = P * 70 + ang;
  if (rot === pizzaTick.r && pull === pizzaTick.p && D === pizzaTick.d) return; pizzaTick.r = rot; const still = pull === pizzaTick.p && D === pizzaTick.d; pizzaTick.p = pull; pizzaTick.d = D;
  $('#pimg').style.transform = $('#pslice').style.transform = `rotate(${rot}deg)`; $('#slice').style.transform = `translateY(${off}px) scale(${1 + pull * .05})`;
  const cm = Math.round(pull * 38); if (cm !== cmShown) { cmShown = cm; $('#cm').textContent = cm; }
  if (still) return; const dpr = Math.min(2, devicePixelRatio), W = Math.round(D * 1.4 * dpr); if (strings.width !== W) strings.width = strings.height = W;
  sx.setTransform(dpr, 0, 0, dpr, D * .7 * dpr, D * .7 * dpr); sx.clearRect(-D, -D, 2 * D, 2 * D); if (pull < .01) return;
  sx.lineCap = 'round'; const half = 26 * Math.PI / 180;
  for (const s of pulls) {
    const life = pull / s.snap; const r = s.d * D * .5, x0 = Math.sin(half) * r * s.side, y0 = Math.cos(half) * r, x1 = x0 * 1.03, y1 = y0 + off, my = (y0 + y1) / 2, w = Math.max(.7, D * .013 * s.w * (1 - Math.min(.86, life * .8)));
    sx.strokeStyle = s.sag > .5 ? '#ffd67a' : '#ffeab0'; sx.lineWidth = w;
    if (life < 1) { sx.beginPath(); sx.moveTo(x0, y0); sx.bezierCurveTo(x0 * (1 - .12 * s.sag), my, x1 * (1 - .12 * s.sag), my, x1, y1); sx.stroke(); }
    else { const q = Math.max(.12, 1 - (life - 1) * 3) * off * .3; sx.lineWidth = Math.max(1, w * 1.3); sx.beginPath(); sx.moveTo(x0, y0); sx.quadraticCurveTo(x0 * .98, y0 + q * .6, x0 * 1.01, y0 + q); sx.moveTo(x1, y1); sx.quadraticCurveTo(x1 * .97, y1 - q * .4, x1, y1 - q * .7); sx.stroke(); }
  }
}

/* ---------- 6. offers ---------- */
let of = 0, tearing = false, ofT = 0; const offerNow = () => C.offers[of];
const poster = (o) => `<div class="poster" style="--bg:${esc(o.bg)};--fg:${esc(o.ink)};--n:${Math.max(4, ...o.title.split(' ').map((w) => w.length))}"><div class="sun"></div><h2>${o.title.split(' ').map((w) => `<span>${esc(w)}</span>`).join('')}</h2>${[0, 1, 2].filter((i) => o.images[i]).map((i) => `<img class="i${i + 1}" alt="" src="${esc(src(o.images[i]))}">`).join('')}<div class="tag">${o.was > o.price ? `<s>${money(o.was)}</s>` : ''}<strong>${money(o.price)}</strong><p>${esc(o.blurb)}${o.was > o.price ? ` <b>You save ${money(o.was - o.price)}.</b>` : ''}</p></div></div>`;
function drawOffers() {
  $('#offers').hidden = !C.offers.length; if (!C.offers.length) return; of %= C.offers.length; $('#posters').innerHTML = poster(offerNow());
  $('#onums').innerHTML = C.offers.map((o, i) => `<button style="--bg:${esc(o.bg)};--fg:${esc(o.ink)}" data-o="${i}" aria-label="${esc(o.title)}">${i + 1}</button>`).join(''); offerUi();
}
function offerUi() { const o = offerNow(); $('#offers').style.setProperty('--ob', o.bg); $('#oadd').dataset.add = 'offer-' + o.id; $('#oadd').style.cssText = `background:${o.ink};color:${o.bg}`; $$('#onums button').forEach((b, i) => { b.classList.toggle('on', i === of); b.setAttribute('aria-pressed', i === of); }); $('.tear').hidden = C.offers.length < 2; ofT = 0; curSec = null; }
function tearTo(i) {
  if (tearing || i === of || C.offers.length < 2) return; const box = $('#posters'), old = poster(offerNow()); of = i; box.innerHTML = poster(offerNow()); offerUi(); if (calm) return;
  tearing = true; pop(900, .3, 'sawtooth'); const pts = Array.from({ length: 23 }, (_, k) => [50 + (Math.random() - .5) * 7 + Math.sin(k * .9) * 2.5, k / 22 * 100]);
  const poly = (side, o) => `polygon(${side < 0 ? '0 0' : '100% 0'},${pts.map(([x, y]) => `${x - side * o}% ${y}%`).join(',')},${side < 0 ? '0 100%' : '100% 100%'})`;
  let left = 2;
  for (const s of [-1, 1]) {
    const h = document.createElement('div'); h.className = 'half'; h.style.transformOrigin = s < 0 ? '0 100%' : '100% 100%';
    h.innerHTML = `<div class="edge" style="clip-path:${poly(s, 1.1)}"></div>${old}`; h.lastElementChild.style.clipPath = poly(s, 0); box.append(h);
    h.animate([{ transform: 'none', easing: 'cubic-bezier(.2,.8,.4,1)' }, { transform: `translateX(${s * 5}%) rotate(${s * 4}deg)`, offset: .34, easing: 'cubic-bezier(.55,0,.8,.55)' }, { transform: `translate(${s * 82}%,34%) rotate(${s * 34}deg)` }], { duration: 820, fill: 'forwards' }).onfinish = () => { h.remove(); if (!--left) tearing = false; };
  }
  $$(':scope>.poster img', box).forEach((m, k) => m.animate([{ scale: .55, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 480, delay: 260 + k * 70, easing: 'cubic-bezier(.25,1.5,.45,1)', fill: 'backwards' }));
}
$('#tear').onclick = () => tearTo((of + 1) % C.offers.length); $('#onums').onclick = (e) => { if (e.target.dataset.o) tearTo(+e.target.dataset.o); };
{ let x0 = null; const o = $('#offers'); o.addEventListener('pointerdown', (e) => { x0 = e.target.closest('button') ? null : e.clientX; }); o.addEventListener('pointerup', (e) => { if (x0 !== null && Math.abs(e.clientX - x0) > 50) tearTo((of + (e.clientX < x0 ? 1 : C.offers.length - 1)) % C.offers.length); x0 = null; }); }

/* ---------- 7. wall of cubes ---------- */
let bi = 0, W = [], wc = 6, wr = 5; const wall = $('#wall');
function drawBites() {
  $('#bites').hidden = !C.bites.length; if (!C.bites.length) return; bi %= C.bites.length; wc = phone.matches ? 5 : 6; wr = phone.matches ? 6 : 5;
  wall.innerHTML = Array.from({ length: wc * wr }, (_, i) => `<div class="cube" style="--p:${(i % wc) / (wc - 1) * 100}% ${(i / wc | 0) / (wr - 1) * 100}%"><i style="transform:translateZ(var(--h))"></i><i style="transform:rotateY(90deg) translateZ(var(--h))"></i><i style="transform:rotateY(180deg) translateZ(var(--h))"></i><i style="transform:rotateY(270deg) translateZ(var(--h))"></i></div>`).join('');
  W = $$('.cube', wall).map((el) => ({ el, f: [...el.children], n: 0 })); W.forEach((c) => { c.f.forEach((f) => { f.style.backgroundImage = bg(); }); c.el.style.transform = turn(0); });
  $('#thumbs').innerHTML = C.bites.map((b, i) => `<button data-b="${i}" aria-label="${esc(b.title)}"><img alt="" src="${esc(src(b.image))}"></button>`).join(''); biteUi();
}
const bg = () => `url("${src(C.bites[bi].image).replace(/["\\\n]/g, '')}")`, turn = (n) => `translateZ(calc(var(--h)*-1)) rotateY(${n * -90}deg)`;
function biteUi() { const b = C.bites[bi], p = prod(b.product); $('#btitle').textContent = b.title; $('#bline').innerHTML = (p ? `<b>${esc(p.name)}.</b> ` : '') + esc(b.line); $('#bprice').textContent = p ? money(p.price) : ''; $('#badd').hidden = !p; if (p) $('#badd').dataset.add = p.id; $$('#thumbs button').forEach((t, i) => { t.classList.toggle('on', i === bi); t.setAttribute('aria-pressed', i === bi); }); }
function flip(i, from = 0) {
  if (i === bi) return; const dir = i > bi ? 1 : -1; bi = i; biteUi(); pop(260, .2, 'triangle'); const fx = from % wc, fy = from / wc | 0;
  if (!calm) $('#btitle').animate([{ transform: 'translateY(30px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,1.3,.4,1)' });
  W.forEach((c, k) => { const d = Math.hypot(k % wc - fx, (k / wc | 0) - fy) * 34, a = c.n; c.n += dir; const face = ((c.n % 4) + 4) % 4; c.f[face].style.backgroundImage = bg(); c.an?.cancel(); c.el.style.transform = turn(c.n); if (!calm) c.an = c.el.animate([{ transform: turn(a) }, { transform: `translateZ(calc(var(--h)*-2.4)) rotateY(${(a + c.n) / 2 * -90}deg)`, offset: .45 }, { transform: turn(c.n) }], { duration: 540, delay: d, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'backwards' }); });
}
wall.onclick = (e) => { const k = W.findIndex((c) => c.el.contains(e.target)); flip((bi + 1) % C.bites.length, Math.max(0, k)); };
$('#thumbs').onclick = (e) => { const b = e.target.closest('button'); if (b) flip(+b.dataset.b, wc * (wr - 1)); };

/* ---------- 8. order ---------- */
let order = null, form = store.get('zaib-form', { mode: 'delivery', name: '', phone: '', address: '' }), stopLive;
const box = $('#orderin');
const sack = (items) => { const im = items.flatMap((i) => Array(Math.min(3, i.qty || 1)).fill(i)).slice(0, 5), x = [6, 50, 28, 0, 58]; return `<div class="sack">${im.map((i, k) => `<img alt="" src="${esc(src(i.image))}" style="left:${x[k]}%;top:${k > 2 ? -2 : 6}%;rotate:${[-14, 12, 2, -24, 22][k]}deg">`).join('')}<div class="paper"><b>${esc(S.brand)}<small>${esc(S.brandSub)}</small></b></div></div>`; };
function drawOrder() {
  bag = bag.filter((b) => item(b.id)); const rows = bag.map((b) => ({ ...item(b.id), id: b.id, qty: b.qty })), { t } = totals(), fee = form.mode === 'delivery' && rows.length ? S.deliveryFee || 0 : 0, top = $('.lines', box)?.scrollTop;
  const bill = `<header><h2>Your bag</h2><span>${rows.length ? num(totals().n) + (totals().n === 1 ? ' item' : ' items') : ''}</span></header>${rows.length ? `<div class="lines">${rows.map((r) => `<div class="line"><img alt="" src="${esc(src(r.image))}"><b>${esc(r.name)}</b><div class="qty"><button data-q="${esc(r.id)}" data-d="-1" aria-label="One less ${esc(r.name)}">−</button><em>${r.qty}</em><button data-q="${esc(r.id)}" data-d="1" aria-label="One more ${esc(r.name)}">+</button></div><span>${money(r.price * r.qty)}</span></div>`).join('')}</div>${fee ? `<div class="fee"><span>Delivery</span><span>${money(fee)}</span></div>` : ''}<div class="sum"><span>Total, cash on ${form.mode === 'pickup' ? 'pickup' : 'delivery'}</span><strong>${money(t + fee)}</strong></div>` : '<div class="empty"><p>Nothing in here yet.</p><a class="btn" href="#range">Pick something</a></div>'}`;
  if ($('form', box)) { $('.bill', box).innerHTML = bill; $('.sack', box).outerHTML = sack(rows); if (top) $('.lines', box).scrollTop = top; }
  else {
    box.className = 'orderin';
    box.innerHTML = `${sack(rows)}<div class="bill">${bill}</div><form class="ship" novalidate><h2>${esc(S.checkoutTitle)}</h2><div class="seg"><label><input type="radio" name="mode" value="delivery">Bring it to me</label><label><input type="radio" name="mode" value="pickup">I will pick it up</label></div><label class="f">Name<input id="fname" name="name" autocomplete="name" maxlength="80"></label><label class="f">Phone<input id="fphone" name="phone" type="tel" autocomplete="tel" maxlength="30"></label><label class="f" id="fadr">Address<textarea id="faddress" name="address" rows="2" autocomplete="street-address" maxlength="300"></textarea></label><p class="err" role="alert"></p><button class="btn" type="submit"></button></form>`;
    const f = $('form', box); for (const k of ['name', 'phone', 'address', 'mode']) f.elements[k].value = form[k];
    f.oninput = () => { const m = form.mode; for (const k of ['name', 'phone', 'address', 'mode']) form[k] = f.elements[k].value; store.set('zaib-form', form); if (m !== form.mode) drawOrder(); };
    f.onsubmit = place;
  }
  $('#fadr').hidden = form.mode === 'pickup'; const b = $('form .btn', box); b.disabled = !rows.length || !S.open; b.textContent = !S.open ? 'We are closed right now' : rows.length ? `Place order, ${money(t + fee)}` : 'Your bag is empty';
}
async function place(e) {
  e.preventDefault(); const b = $('form .btn', box), err = $('.err', box); err.textContent = ''; b.disabled = true; b.textContent = 'Sending it in…';
  try { const o = await api('orders', 'POST', { ...form, items: bag }); bag = []; order = o; store.set('zaib-order', o.token); saveBag(); showOrder(true); follow(); go($('#order').offsetTop + 1); pop(600, .3); }
  catch (x) { b.disabled = false; drawOrder(); err.textContent = x.message; }
}
const SAY = { new: ['Got it.', 'Your order is with the kitchen.'], cooking: ['On the grill.', 'Your food is being cooked now.'], packing: ['Packing it now.', 'Everything is going in the bag.'], out: ['On its way.', 'Keep your phone near you.'], done: ['Enjoy it.', 'Thanks for ordering.'], cancelled: ['Order cancelled.', 'Please call us if this is a surprise.'] }, STEP = ['new', 'cooking', 'packing', 'out', 'done'];
function showOrder(intro) {
  const o = order, k = STEP.indexOf(o.status); let [h, p] = SAY[o.status]; if (o.mode === 'pickup' && o.status === 'out') [h, p] = ['Ready for you.', 'Come and pick it up while it is hot.'];
  box.className = 'orderin placed'; box.innerHTML = `${sack(o.items)}<div class="bill"><header><span>Order ${o.id}</span><span>${o.mode === 'pickup' ? 'Pickup' : 'Delivery'}</span></header><h2>${h}</h2><p aria-live="polite">${p}</p><div class="steps">${STEP.map((_, i) => `<i class="${i < k || (i === k && !intro) ? 'ok' : ''}"></i>`).join('')}</div><ol class="ck">${o.items.map((i) => `<li>${i.qty > 1 ? i.qty + ' × ' : ''}${esc(i.name)}</li>`).join('')}</ol><div class="sum"><span>Cash on ${o.mode === 'pickup' ? 'pickup' : 'delivery'}</span><strong>${money(o.total)}</strong></div>${k >= 3 || k < 0 ? '<button class="btn" id="again" style="margin-top:20px">Start a new order</button>' : ''}</div>`;
  setTimeout(() => $$('.steps i', box)[k]?.classList.add('ok'), 60);
  if (k >= 2) $$('.ck li', box).forEach((li, i) => (k > 2 || calm ? li.classList.add('ok') : setTimeout(() => { li.classList.add('ok'); pop(420 + i * 30, .08); }, 400 + i * 260)));
  if (intro && !calm) $$('.sack img', box).forEach((m, i) => m.animate([{ transform: `translateY(-110vh) rotate(${i % 2 ? 160 : -160}deg)` }, { transform: 'translateY(26%)', offset: .74, easing: 'ease-out' }, { transform: 'none' }], { duration: 900, delay: 250 + i * 190, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'backwards' }));
  $('#again')?.addEventListener('click', () => { order = null; stopLive?.(); store.set('zaib-order', null); box.innerHTML = ''; drawOrder(); });
}
function follow() { stopLive?.(); const t = order.token, sync = async () => { try { const o = await api('orders/' + t); if (order?.token === t && o.status !== order.status) { order = o; showOrder(); } } catch { /* retried on reconnect */ } }; const poll = setInterval(sync, 15000), end = live('order=' + t, { open: sync, status: (o) => { order = o; showOrder(); pop(520, .2); } }); stopLive = () => { clearInterval(poll); end(); }; }

/* ---------- frame loop ---------- */
const track = {}; let lastT = performance.now();
const prog = (id, dt) => { const s = $('#' + id), y = scrollY - s.offsetTop, span = s.offsetHeight - innerHeight, goal = clamp(y / span), c = track[id] ??= { v: goal }; c.v = calm || Math.abs(goal - c.v) > .5 ? goal : lerp(c.v, goal, 1 - Math.exp(-20 * dt)); if (Math.abs(goal - c.v) < 1e-5) c.v = goal; return c.v; };
const near = (id) => { const r = $('#' + id).getBoundingClientRect(); return r.bottom > -50 && r.top < innerHeight + 50; };
function frame(t) {
  const dt = Math.min(.034, (t - lastT) / 1000); lastT = t; navTick(scrollY);
  if (near('burger')) burgerTick(prog('burger', dt)); if (near('menu')) menuTick(prog('menu', dt)); if (near('tray')) trayTick(dt); if (!$('#pizza').hidden && near('pizza')) pizzaTick(prog('pizza', dt), dt);
  if (!$('#offers').hidden && !calm && !document.hidden) { const r = $('#offers').getBoundingClientRect(); if (Math.abs(r.top) < innerHeight * .3 && !$('#offers').matches(':hover')) { ofT += dt; if (ofT > 5.5) tearTo((of + 1) % C.offers.length); } }
  requestAnimationFrame(frame);
}
{ const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('live', e.isIntersecting)), { rootMargin: '60px' }); secs.forEach((s) => io.observe(s)); }
new IntersectionObserver((e, ob) => { if (e[0].isIntersecting && C) { drawRange(true); ob.disconnect(); } }, { threshold: .25 }).observe($('#range'));

/* ---------- content, kept live ---------- */
let boot = document.getElementById('boot');
async function load() {
  if (boot) { C = JSON.parse(boot.textContent); boot = null; } else C = await api('content'); S = C.settings;
  $$('[data-s]').forEach((e) => { e.textContent = S[e.dataset.s] ?? ''; }); document.title = `${S.brand} ${S.brandSub}`; $('#faddr').textContent = [S.address, S.phone].filter(Boolean).join(' · ');
  drawBurger(); drawMenu(); drawRange(); drawTray(); drawPizza(); drawOffers(); drawBites(); saveBag(); curSec = null; wake();
}
phone.addEventListener('change', () => { if (C) drawBites(); }); addEventListener('resize', () => { curSec = null; wake(); });
try {
  await load(); requestAnimationFrame(frame);
  if (location.hash.length > 1) { const t = document.getElementById(location.hash.slice(1)); if (t) scrollTo(0, t.offsetTop + 1); }
  const tok = store.get('zaib-order', null); if (tok) try { order = await api('orders/' + tok); showOrder(); follow(); } catch { store.set('zaib-order', null); }
  let first = true; live('', { content: () => load(), open: () => { if (!first) load(); first = false; } });
} catch (e) { toast(e.message); console.error(e); }
