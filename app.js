/* Bookshelf.io — flat 2D reading diary. Vanilla JS, no build step.
   Data: localStorage (books, prefs, reading plan). Files (covers, PDFs): IndexedDB. */
(() => {
'use strict';

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const num = v => { const n = parseInt(v, 10); return Number.isFinite(n) && n >= 0 ? n : 0; };
const fmtN = n => Number(n).toLocaleString('en-GB');
const pad = n => String(n).padStart(2, '0');
const dstr = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => dstr(new Date());
const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmtDate = s => { if (!s) return ''; const d = parseD(s); return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };

const ICONS = {
  home: '<path d="M4 11.2 12 4.5l8 6.7V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z"/>',
  library: '<rect x="4.5" y="4.5" width="15" height="15" rx="2.6"/><path d="M9.5 4.5v15"/>',
  bookmark: '<path d="M7 4.5h10a1 1 0 0 1 1 1V20l-6-4.2L6 20V5.5a1 1 0 0 1 1-1z"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M18 6l-1.600 1.600M7.600 16.400 6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.200-4.200"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  left: '<path d="m14.500 6-6 6 6 6"/>',
  right: '<path d="m9.500 6 6 6-6 6"/>',
  chevd: '<path d="m6 9.500 6 6 6-6"/>',
  arrow: '<path d="M7 17 17 7M8.500 7H17v8.500"/>',
  star: '<path d="m12 3.800 2.500 5.300 5.800.7-4.300 4 1.100 5.700L12 16.600l-5.100 2.900L8 13.800l-4.300-4 5.800-.7z"/>',
  trash: '<path d="M5 7h14M10 7V4.500h4V7M7 7l.8 12.500h8.400L17 7"/>',
  edit: '<path d="M4.500 19.500 5 15 15.500 4.500a1.700 1.700 0 0 1 2.400 0l1.600 1.600a1.700 1.700 0 0 1 0 2.400L9 19z"/>',
  check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  upload: '<path d="M12 16V5M7.500 9.500 12 5l4.500 4.500M5 19h14"/>',
  book: '<path d="M4 6c3-1 5.500-.6 8 1.200C14.500 5.400 17 5 20 6v12c-3-1-5.500-.6-8 1.200C9.500 17.400 7 17 4 18z"/><path d="M12 7.200v12"/>',
  file: '<path d="M7 3.500h6.500L18 8v12.500H7z"/><path d="M13.500 3.500V8H18"/>',
  moon: '<path d="M20 14.500A8 8 0 0 1 9.500 4a8 8 0 1 0 10.500 10.500z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M18.700 5.300l-1.400 1.400M6.700 17.300l-1.400 1.400"/>',
  auto: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" stroke="none"/>'
};
const icon = (n, size = 18, extra = '') => `<svg class="svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${ICONS[n] || ''}</svg>`;

const SHELVES = [
  { id: 'read', label: 'Read' },
  { id: 'reading', label: 'Reading now' },
  { id: 'want', label: 'Want to read' },
  { id: 'favourites', label: 'Favourites' }
];
const shelfLabel = id => (SHELVES.find(s => s.id === id) || {}).label || '';
const ACCENTS = { rose: '#c64e60', terracotta: '#c2693f', forest: '#4f7a5a', indigo: '#4c5fb0', plum: '#8a4a8f', ocean: '#2f7d8c' };

/* ---------- storage ---------- */
const K = { books: 'bookshelf2d.books.v1', prefs: 'bookshelf2d.prefs.v1', plan: 'bookshelf2d.plan.v1', theme: 'bookshelf2d.theme.v1', tone: 'bookshelf2d.readerTone.v1' };
const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { toast('Could not save — browser storage is full.'); } };

let books = load(K.books, []);
if (!Array.isArray(books)) books = [];
let prefs = Object.assign({ name: '', goal: 12, accent: 'rose' }, load(K.prefs, {}));
let plan = load(K.plan, []);
if (!Array.isArray(plan)) plan = [];
const saveBooks = () => save(K.books, books);
const savePrefs = () => save(K.prefs, prefs);
const savePlan = () => save(K.plan, plan);
const getBook = id => books.find(b => b.id === id);

/* IndexedDB for files */
let dbp = null;
function db() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    if (!('indexedDB' in window)) return rej(new Error('no idb'));
    const r = indexedDB.open('bookshelf2d', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('files');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
const idb = (mode, fn) => db().then(d => new Promise((res, rej) => {
  const t = d.transaction('files', mode); const out = fn(t.objectStore('files'));
  t.oncomplete = () => res(out && out.result); t.onerror = () => rej(t.error);
}));
const idbPut = (k, v) => idb('readwrite', s => s.put(v, k)).catch(() => toast('Could not store the file in this browser.'));
const idbGet = k => idb('readonly', s => s.get(k)).catch(() => null);
const idbDel = k => idb('readwrite', s => s.delete(k)).catch(() => null);
const idbClear = () => idb('readwrite', s => s.clear()).catch(() => null);

/* cover object URLs */
const coverUrls = new Map();
async function loadCover(id) {
  const blob = await idbGet('cover:' + id);
  if (coverUrls.has(id)) { URL.revokeObjectURL(coverUrls.get(id)); coverUrls.delete(id); }
  if (blob) coverUrls.set(id, URL.createObjectURL(blob));
}

/* ---------- covers ---------- */
const PALETTES = [['#7a2e3b', '#4a1823'], ['#2f4a3c', '#1b2e24'], ['#2e3f5c', '#1b2740'], ['#a9712d', '#74461a'], ['#5b3a63', '#37213f'], ['#3d5a5b', '#243838'], ['#a14c37', '#6a2d1f'], ['#4b4a3f', '#2b2a22'], ['#66744a', '#3f4a2a'], ['#8a3f5a', '#5a2238']];
const hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
function coverHTML(b, cls = '') {
  const url = coverUrls.get(b.id);
  if (url) return `<div class="cover has-img ${cls}"><img src="${url}" alt="Cover of ${esc(b.title)}" draggable="false"></div>`;
  const [c1, c2] = PALETTES[hash(b.title + b.author) % PALETTES.length];
  const len = b.title.length; const size = len <= 12 ? 14 : len <= 24 ? 11.5 : len <= 40 ? 9.5 : 8;
  return `<div class="cover gen ${cls}" style="--c1:${c1};--c2:${c2}" role="img" aria-label="Generated cover for ${esc(b.title)}"><div class="gen-in"><span class="gen-orn" aria-hidden="true"></span><span class="gen-t" style="font-size:${size}cqw">${esc(b.title)}</span><i class="gen-rule" aria-hidden="true"></i><span class="gen-a">${esc(b.author)}</span></div></div>`;
}

/* ---------- derived ---------- */
const isRead = b => b.shelf === 'read' || b.shelf === 'favourites';
const yearOf = b => parseInt((b.end || (b.added ? dstr(new Date(b.added)) : today())).slice(0, 4), 10);
const pagesOf = b => isRead(b) ? (b.total || b.current || 0) : (b.shelf === 'reading' ? (b.current || 0) : 0);
const pct = b => b.total ? clamp(Math.round((b.current || 0) / b.total * 100), 0, 100) : (isRead(b) ? 100 : 0);
const byUpdated = (a, b) => (b.updated || 0) - (a.updated || 0);
const stats = () => {
  const y = new Date().getFullYear();
  return { readYear: books.filter(b => isRead(b) && yearOf(b) === y).length, pages: books.reduce((n, b) => n + pagesOf(b), 0), year: y };
};
const displayName = () => prefs.name.trim();

/* ---------- toasts ---------- */
function toast(msg, action) {
  const t = document.createElement('div'); t.className = 'toast';
  t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button type="button" class="toast-act">${esc(action.label)}</button>` : ''}`;
  $('#toasts').appendChild(t);
  requestAnimationFrame(() => t.classList.add('in'));
  let done = false;
  const kill = () => { if (done) return; done = true; t.classList.remove('in'); setTimeout(() => t.remove(), reduced() ? 0 : 250); if (action && action.onExpire) action.onExpire(); };
  if (action) $('.toast-act', t).addEventListener('click', () => { if (done) return; done = true; t.classList.remove('in'); setTimeout(() => t.remove(), 250); action.onClick(); });
  setTimeout(kill, action ? 7000 : 3200);
  return t;
}

/* ---------- layers (modal / bottom sheet) ---------- */
const layers = [];
function openLayer(cls, label, html) {
  const root = $('#layers');
  const ov = document.createElement('div'); ov.className = 'overlay';
  ov.innerHTML = `<div class="modal ${cls}" role="dialog" aria-modal="true" aria-label="${esc(label)}" tabindex="-1">${html}</div>`;
  const layer = { el: ov, modal: $('.modal', ov), opener: document.activeElement, cls, onClose: null };
  root.appendChild(ov); layers.push(layer);
  document.body.classList.add('lock');
  ov.addEventListener('mousedown', e => { if (e.target === ov) closeLayer(layer); });
  requestAnimationFrame(() => { ov.classList.add('in'); const f = $('[data-autofocus]', ov) || $('.modal-x', ov) || layer.modal; f.focus({ preventScroll: true }); });
  return layer;
}
function closeLayer(layer) {
  layer = layer || layers[layers.length - 1]; if (!layer) return;
  const i = layers.indexOf(layer); if (i < 0) return; layers.splice(i, 1);
  layer.el.classList.remove('in'); layer.el.classList.add('out');
  if (layer.onClose) layer.onClose();
  setTimeout(() => layer.el.remove(), reduced() ? 0 : 220);
  if (!layers.length) document.body.classList.remove('lock');
  if (layer.opener && document.contains(layer.opener) && layer.opener.focus) layer.opener.focus({ preventScroll: true });
}
const topLayer = () => layers[layers.length - 1];
function closeAllLayers() { while (layers.length) closeLayer(); }

/* ---------- views ---------- */
const state = { route: 'home', filter: 'all', q: '', weekStart: startOfWeek(new Date()) };
function startOfWeek(d) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - x.getDay()); return x; }

/* ---------- appearance (auto / light / dark) ---------- */
const THEMES = ['auto', 'light', 'dark'];
const darkMQ = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : { matches: false, addEventListener() {} };
function themePref() {
  try { let v = localStorage.getItem(K.theme); if (v && v[0] === '"') { try { v = JSON.parse(v); } catch { } } return THEMES.includes(v) ? v : 'auto'; } catch { return 'auto'; }
}
const resolvedTheme = () => { const p = themePref(); return p === 'auto' ? (darkMQ.matches ? 'dark' : 'light') : p; };
const isDark = () => resolvedTheme() === 'dark';
function applyTheme() {
  const p = themePref(); const root = document.documentElement;
  if (p === 'auto') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', p);
  root.setAttribute('data-theme-pref', p);
  const dark = resolvedTheme() === 'dark';
  root.style.backgroundColor = dark ? '#161513' : '#eeeae0';
  const tm = $('meta[name=theme-color]'); if (tm) tm.setAttribute('content', dark ? '#161513' : '#eeeae0');
  $$('.theme-btn').forEach(b => { const lbl = dark ? 'Switch to light mode' : 'Switch to dark mode'; b.setAttribute('aria-label', lbl); b.title = lbl; b.setAttribute('aria-pressed', dark); });
  layers.forEach(l => { if (l.reader && l.reader.syncTone) l.reader.syncTone(); });
}
function setThemePref(p) {
  if (!THEMES.includes(p)) p = 'auto';
  try { localStorage.setItem(K.theme, p); } catch { }
  applyTheme();
}
try { darkMQ.addEventListener('change', () => { if (themePref() === 'auto') applyTheme(); }); } catch { }
window.addEventListener('storage', e => { if (e.key === K.theme || e.key === null) applyTheme(); });

/* ---------- PDF reader paper tone (normal / warm / night) ---------- */
const TONES = ['normal', 'warm', 'night'];
function savedTone() { try { const v = localStorage.getItem(K.tone); return TONES.includes(v) ? v : null; } catch { return null; } }
const effectiveTone = () => savedTone() || (isDark() ? 'night' : 'normal');

function setAccent() {
  const hex = ACCENTS[prefs.accent] || ACCENTS.rose;
  document.documentElement.style.setProperty('--accent', hex);
  applyTheme();
}
function paintChrome() {
  $$('[data-icon]').forEach(el => { if (!el.dataset.done) { el.innerHTML = icon(el.dataset.icon, el.closest('.fab,.side-add') ? 20 : 18); el.dataset.done = 1; } });
  const n = displayName();
  $('#uname').textContent = n || 'Reader';
  $('#avatar').textContent = (n || 'Reader').trim().charAt(0).toUpperCase();
}

function route() {
  const h = (location.hash || '#/home').replace(/^#\/?/, '').split('/');
  let r = ['home', 'library', 'bookmarks', 'preferences'].includes(h[0]) ? h[0] : 'home';
  if (r === 'library') state.filter = ['all', ...SHELVES.map(s => s.id)].includes(h[1]) ? h[1] : 'all';
  state.route = r;
  render(true);
}
function render(focus) {
  document.body.className = document.body.className.replace(/route-\S+/g, '').trim() + ' route-' + state.route;
  $$('#nav a').forEach(a => { const on = a.dataset.route === state.route; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  const view = $('#view');
  view.innerHTML = ({ home: viewHome, library: viewLibrary, bookmarks: viewBookmarks, preferences: viewPrefs })[state.route]();
  view.classList.remove('enter'); void view.offsetWidth; view.classList.add('enter');
  paintChrome();
  if (focus) { window.scrollTo(0, 0); view.focus({ preventScroll: true }); }
}

/* Home */
function openBookVisual(b) {
  const lines = Array.from({ length: 34 }, (_, i) => `<span class="${[6, 13, 20, 27].includes(i) ? 'end' : ''}${[7, 14, 21, 28].includes(i) ? ' gap' : ''}"></span>`).join('');
  return `<div class="openbook" aria-hidden="true">
    <div class="ob-shadow"></div>
    <div class="ob-stack"></div>
    <div class="ob-page ob-left"><div class="ob-lines">${lines}</div><div class="ob-orn"></div></div>
    <div class="ob-page ob-right">${b ? coverHTML(b, 'fill') : '<div class="ob-blank"><span>+</span></div>'}</div>
    <div class="ob-gutter"></div>
  </div>`;
}
function weekStrip() {
  const d0 = state.weekStart; const t = today(); let html = ''; let planned = 0;
  const dows = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  for (let i = 0; i < 7; i++) {
    const d = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + i); const s = dstr(d);
    const on = plan.includes(s); if (on) planned++;
    html += `<button type="button" class="day${s === t ? ' today' : ''}${on ? ' planned' : ''}${i === 0 ? ' sun' : ''}" data-act="plan" data-date="${s}" aria-pressed="${on}" aria-label="${dows[i]} ${d.getDate()} ${MONTHS[d.getMonth()]}${s === t ? ', today' : ''}${on ? ', reading planned' : ''}"><span class="dow">${dows[i]}</span><span class="dn">${d.getDate()}</span></button>`;
  }
  const mid = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + 3);
  return { html, planned, label: `${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][mid.getMonth()]} ${mid.getFullYear()}` };
}
function scheduleSection() {
  const w = weekStrip();
  const cap = w.planned ? `${w.planned} ${w.planned === 1 ? 'day' : 'days'} planned this week. Tap a day to change it.` : 'Tap a day to plan when you will read.';
  return `<section class="sec sched" aria-labelledby="h-sched">
    <div class="sec-h"><h2 id="h-sched">Schedule Reading</h2><div class="arrows"><button type="button" class="ibtn" data-act="week-prev" aria-label="Previous week">${icon('left', 16)}</button><button type="button" class="ibtn" data-act="week-next" aria-label="Next week">${icon('right', 16)}</button></div></div>
    <div class="month">${esc(w.label)}</div>
    <div class="strip" role="group" aria-label="Reading schedule, week of ${esc(fmtDate(dstr(state.weekStart)))}">${w.html}</div>
    <p class="cap">${cap}</p>
  </section>`;
}
function statsSection() {
  const s = stats(); const goal = num(prefs.goal);
  const p = goal ? clamp(Math.round(s.readYear / goal * 100), 0, 100) : 0;
  return `<section class="sec" aria-labelledby="h-stats">
    <div class="sec-h"><h2 id="h-stats">Reading stats</h2></div>
    <div class="stats">
      <div class="stat"><div class="stat-n">${s.readYear}${goal ? `<small> / ${goal}</small>` : ''}</div><div class="stat-l">Books read in ${s.year}</div>${goal ? `<div class="bar" role="progressbar" aria-label="Yearly goal" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p}"><i style="width:${p}%"></i></div>` : ''}</div>
      <div class="stat"><div class="stat-n">${fmtN(s.pages)}</div><div class="stat-l">Pages read</div><div class="stat-s">across all your shelves</div></div>
    </div>
  </section>`;
}
function gridCard(b, extra = '') {
  const sub = b.shelf === 'reading' && b.total ? `<span class="sub">${pct(b)}% read</span>` : `<span class="sub">${esc(b.author)}</span>`;
  return `<a class="card-book" href="#" data-act="open" data-id="${b.id}" aria-label="${esc(b.title)} by ${esc(b.author)}">${coverHTML(b)}<span class="t">${esc(b.title)}</span>${sub}${extra}</a>`;
}
function listRow(b) {
  return `<button type="button" class="row" data-act="open" data-id="${b.id}"><span class="row-cover">${coverHTML(b)}</span><span class="row-main"><span class="row-t">${esc(b.title)}</span><span class="row-s">${esc(b.author)}${b.genre ? ' · ' + esc(b.genre) : ''}</span></span><span class="row-r">${esc(shelfLabel(b.shelf))}</span></button>`;
}
function viewHome() {
  const n = displayName(); const greet = `Happy reading${n ? ',<br>' + esc(n) : '.'}`;
  if (!books.length) {
    return `<div class="home empty">
      <div class="home-l">
        <div class="hero-text"><h1>${greet}</h1><p>Your shelf is empty, which makes this a lovely place to start. Add the book you are reading right now, or one you finished last week.</p><button class="btn dark" type="button" data-act="add" data-autofocus>Add your first book ${icon('arrow', 13)}</button></div>
        ${openBookVisual(null)}
        <section class="sec" aria-labelledby="h-how"><div class="sec-h"><h2 id="h-how">How it works</h2></div>
          <ol class="steps">
            <li><span class="step-n">1</span><b>Add a book</b><span>Title and author is all it takes. Add ratings, notes and quotes whenever you like.</span></li>
            <li><span class="step-n">2</span><b>Track your progress</b><span>Move books between Read, Reading now, Want to read and Favourites.</span></li>
            <li><span class="step-n">3</span><b>Read your own PDFs</b><span>Upload a PDF and read it right here. We remember your page.</span></li>
          </ol>
        </section>
      </div>
      <div class="home-r">
        <div class="hero-info"><h2 class="hi-t">A quiet home for every book you read</h2><p class="hi-d">Log what you finish, keep the lines you love, and see your reading year take shape.</p><span class="hi-a">&ndash; Bookshelf.io</span></div>
        ${scheduleSection()}${statsSection()}
      </div>
    </div>`;
  }
  const reading = books.filter(b => b.shelf === 'reading').sort(byUpdated);
  const hero = reading[0] || [...books].sort(byUpdated)[0];
  const eyebrow = reading[0] ? 'Currently reading' : 'Latest addition';
  const left = hero.total ? Math.max(0, hero.total - (hero.current || 0)) : 0;
  let blurb;
  if (hero.shelf === 'reading') blurb = hero.current ? `You are ${fmtN(hero.current)} ${hero.current === 1 ? 'page' : 'pages'} into ${esc(hero.title)}${hero.total ? `, with ${fmtN(left)} to go` : ''}. Pick up right where you left off.` : `${esc(hero.title)} is on your nightstand. Open it up and log your first page.`;
  else blurb = `Nothing is on your nightstand right now. Start ${esc(hero.title)} or pick another book from your library.`;
  const contPool = [...reading, ...books.filter(b => b.shelf !== 'reading').sort(byUpdated)].slice(0, 5);
  const contTitle = reading.length ? 'Continue reading' : 'Recently added';
  const rest = [...books].sort((a, b) => (b.added || 0) - (a.added || 0)).filter(b => !contPool.includes(b)).slice(0, 3);
  const desc = hero.review || hero.quote || 'No notes yet. Open the book to add a review or a favourite line.';
  return `<div class="home">
    <div class="home-l">
      <div class="hero-text"><h1>${greet}</h1><p>${blurb}</p><button class="btn dark" type="button" data-act="open" data-id="${hero.id}">${hero.shelf === 'reading' ? 'Continue reading' : 'Open book'} ${icon('arrow', 13)}</button></div>
      ${openBookVisual(hero)}
      <section class="sec" aria-labelledby="h-cont"><div class="sec-h"><h2 id="h-cont">${contTitle}</h2><a class="more" href="#/library">View all</a></div><div class="grid-sm">${contPool.map(b => gridCard(b)).join('')}</div></section>
      ${rest.length ? `<section class="sec" aria-labelledby="h-rec"><div class="sec-h"><h2 id="h-rec">Recently added</h2></div><div class="rows">${rest.map(listRow).join('')}</div></section>` : ''}
    </div>
    <div class="home-r">
      <div class="hero-info"><h2 class="hi-t">${esc(hero.title)}</h2><div class="hi-p"><b>${fmtN(hero.current || 0)}</b> / ${hero.total ? fmtN(hero.total) : '?'} pages</div>${hero.total ? `<div class="bar thin" role="progressbar" aria-label="Reading progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct(hero)}"><i style="width:${pct(hero)}%"></i></div>` : ''}<p class="hi-d">${esc(desc)}</p><span class="hi-a">&ndash; ${esc(hero.author)}</span></div>
      ${scheduleSection()}${statsSection()}
    </div>
  </div>`;
}

/* Library */
function filteredBooks() {
  const q = state.q.trim().toLowerCase();
  return books.filter(b => (state.filter === 'all' || b.shelf === state.filter) && (!q || [b.title, b.author, b.genre].join(' ').toLowerCase().includes(q))).sort((a, b) => (b.added || 0) - (a.added || 0));
}
function libraryGrid() {
  if (!books.length) return `<div class="empty-card"><div class="empty-ic">${icon('library', 28)}</div><h3>Your library is empty</h3><p>Books you add will line up here, ready to filter and search.</p><button class="btn dark" type="button" data-act="add">Add your first book ${icon('arrow', 13)}</button></div>`;
  const list = filteredBooks();
  if (!list.length) return `<div class="empty-card"><div class="empty-ic">${icon('search', 26)}</div><h3>${state.q ? 'No matches' : 'Nothing on this shelf yet'}</h3><p>${state.q ? 'Try a different title, author or genre.' : 'Move a book here from its menu, or add a new one.'}</p></div>`;
  return `<div class="grid-lg">${list.map(b => gridCard(b, b.shelf === 'favourites' ? `<span class="badge on" title="Favourite" aria-hidden="true">${icon('star', 11)}</span>` : (hasBookmarks(b) ? `<span class="badge" aria-hidden="true">${icon('bookmark', 11)}</span>` : ''))).join('')}</div>`;
}
const hasBookmarks = b => !!(b.quote || (b.bookmarks && b.bookmarks.length));
function viewLibrary() {
  const counts = { all: books.length }; SHELVES.forEach(s => counts[s.id] = books.filter(b => b.shelf === s.id).length);
  const tabs = [{ id: 'all', label: 'All' }, ...SHELVES].map(t => `<button type="button" role="tab" class="tab${state.filter === t.id ? ' on' : ''}" aria-selected="${state.filter === t.id}" data-act="filter" data-f="${t.id}">${t.label}<span class="cnt">${counts[t.id]}</span></button>`).join('');
  return `<div class="page"><div class="page-h"><div><h1>Your Library</h1><p class="sub">Every book you have read, are reading or hope to read, all in one place.</p></div><span class="count" id="libCount">${filteredBooks().length} ${filteredBooks().length === 1 ? 'title' : 'titles'}</span></div>
    <div class="tabs" role="tablist" aria-label="Filter by shelf">${tabs}</div>
    <div id="libGrid">${libraryGrid()}</div></div>`;
}
function refreshLibrary() {
  if (state.route !== 'library') return;
  $('#libGrid').innerHTML = libraryGrid();
  const c = filteredBooks().length; $('#libCount').textContent = `${c} ${c === 1 ? 'title' : 'titles'}`;
}

/* Bookmarks */
function bookmarkItems() {
  const items = [];
  books.forEach(b => {
    if (b.quote) items.push({ kind: 'quote', b, t: b.updated || 0, sub: `\u201C${b.quote}\u201D` });
    (b.bookmarks || []).forEach(m => items.push({ kind: 'page', b, m, t: m.at || 0, sub: `Page ${m.page}${b.total ? ' of ' + b.total : ''}` }));
  });
  return items.sort((a, b) => b.t - a.t);
}
function viewBookmarks() {
  const items = bookmarkItems();
  const rows = items.map(it => `<div class="bm-row"><span class="bm-cover">${coverHTML(it.b)}</span><div class="bm-main"><span class="bm-t">${esc(it.b.title)}</span><span class="bm-s">${it.kind === 'quote' ? '<em>' + esc(it.sub) + '</em>' : esc(it.sub)}</span></div>
    <button type="button" class="link" data-act="bm-remove" data-id="${it.b.id}" data-kind="${it.kind}" ${it.m ? `data-mid="${it.m.id}"` : ''}>Remove</button>
    ${it.b.hasPdf ? `<button type="button" class="btn dark xs" data-act="read" data-id="${it.b.id}" ${it.m ? `data-page="${it.m.page}"` : ''}>Read ${icon('arrow', 11)}</button>` : `<button type="button" class="btn dark xs" data-act="open" data-id="${it.b.id}">Open ${icon('arrow', 11)}</button>`}</div>`).join('');
  return `<div class="page"><div class="page-h"><div><h1>Saved Bookmarks</h1><p class="sub">Favourite quotes and the pages you saved, so you can return to them quickly.</p></div></div>
    ${items.length ? `<div class="bm-list">${rows}</div>` : `<div class="empty-card left"><div class="empty-ic">${icon('bookmark', 26)}</div><h3>No bookmarks yet</h3><p>Save a favourite quote on a book, or tap the bookmark icon while reading to keep your place.</p></div>`}</div>`;
}

/* Preferences */
function viewPrefs() {
  const sw = Object.entries(ACCENTS).map(([k, v]) => `<button type="button" class="swatch${prefs.accent === k ? ' on' : ''}" style="--sw:${v}" data-act="accent" data-k="${k}" role="radio" aria-checked="${prefs.accent === k}" aria-label="${k} accent"></button>`).join('');
  return `<div class="page"><div class="page-h"><div><h1>Reading Preferences</h1><p class="sub">Customize your greeting name, yearly goal and colour.</p></div></div>
    <div class="cards-col">
    <form class="pcard" data-form="prefs" novalidate>
      <label class="fld"><span>Greeting display name</span><input name="name" type="text" maxlength="40" value="${esc(prefs.name)}" placeholder="What should we call you?" autocomplete="given-name"></label>
      <label class="fld"><span>Yearly reading goal (books)</span><input name="goal" type="number" min="0" max="999" value="${esc(prefs.goal)}" class="short"></label>
      <div class="fld"><span id="lbl-acc">Theme accent</span><div class="swatches" role="radiogroup" aria-labelledby="lbl-acc">${sw}</div></div>
      <button class="btn dark" type="submit">Save preferences</button>
    </form>
    <section class="pcard" aria-labelledby="h-data">
      <h2 id="h-data" class="pcard-h">Your data</h2>
      <p class="muted">Everything lives in this browser only. Export a JSON backup to keep it safe or move to another device. PDF files are not part of the export, so re-upload them after importing.</p>
      <div class="btn-row"><button class="btn light" type="button" data-act="export">Export JSON</button><button class="btn light" type="button" data-act="import">Import JSON</button><input id="importFile" type="file" accept="application/json,.json" hidden></div>
      <div class="danger"><button class="link red" type="button" data-act="erase">Erase all my data</button></div>
    </section></div></div>`;
}

/* ---------- book modal ---------- */
const stars = (n, size = 15) => `<span class="stars" role="img" aria-label="${n ? n + ' out of 5 stars' : 'Not rated'}">${[1, 2, 3, 4, 5].map(i => `<span class="${i <= n ? 'on' : ''}">${icon('star', size)}</span>`).join('')}</span>`;
let bookLayer = null;
function bookModalHTML(b) {
  const p = pct(b);
  const meta = [];
  meta.push(`<span class="chip shelf-${b.shelf}">${esc(shelfLabel(b.shelf))}</span>`);
  if (b.genre) meta.push(`<span class="chip plain">${esc(b.genre)}</span>`);
  const dates = [b.start ? `Started ${fmtDate(b.start)}` : '', b.end ? `Finished ${fmtDate(b.end)}` : ''].filter(Boolean).join(' · ');
  return `<header class="m-head"><div class="m-title"><h2>${esc(b.title)}</h2><p>${esc(b.author)}</p></div>
    <button type="button" class="ibtn bm${(b.bookmarks || []).some(m => m.page === (b.current || 1)) ? ' on' : ''}" data-act="bm-add" data-id="${b.id}" aria-label="Bookmark page ${b.current || 1}" title="Bookmark page ${b.current || 1}">${icon('bookmark', 16)}</button>
    <button type="button" class="ibtn modal-x" data-act="close" aria-label="Close">${icon('close', 16)}</button></header>
  <div class="m-body book-body">
    <div class="bk-cover">${coverHTML(b)}</div>
    <div class="bk-info">
      <div class="chips">${meta.join('')}</div>
      <div class="bk-rating">${stars(b.rating || 0)}<span class="muted">${b.rating ? b.rating + '.0' : 'Not rated'}</span></div>
      ${dates ? `<p class="bk-dates">${esc(dates)}</p>` : ''}
      ${b.review ? `<div class="bk-sec"><h3>Review</h3><p>${esc(b.review).replace(/\n/g, '<br>')}</p></div>` : ''}
      ${b.quote ? `<blockquote class="bk-quote">&ldquo;${esc(b.quote)}&rdquo;</blockquote>` : ''}
      ${!b.review && !b.quote ? '<p class="muted">No review or quote yet. Tap Edit to add some.</p>' : ''}
      <div class="bk-actions">
        <button type="button" class="btn light xs" data-act="edit" data-id="${b.id}">${icon('edit', 13)}Edit</button>
        <div class="menu-wrap"><button type="button" class="btn light xs" data-act="move-menu" aria-haspopup="menu" aria-expanded="false">Move to ${icon('chevd', 12)}</button>
          <div class="menu" role="menu" hidden>${SHELVES.map(s => `<button type="button" role="menuitemradio" aria-checked="${b.shelf === s.id}" class="${b.shelf === s.id ? 'on' : ''}" data-act="move" data-id="${b.id}" data-shelf="${s.id}">${s.label}${b.shelf === s.id ? icon('check', 13) : ''}</button>`).join('')}</div></div>
        ${isRead(b) && (!b.total || (b.current || 0) >= b.total) && b.end ? '' : `<button type="button" class="btn light xs" data-act="finish" data-id="${b.id}">${icon('check', 13)}Mark as finished</button>`}
        <button type="button" class="btn light xs danger" data-act="delete" data-id="${b.id}">${icon('trash', 13)}Delete</button>
      </div>
    </div>
  </div>
  <footer class="m-foot"><div class="prog" role="progressbar" aria-label="Reading progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p}"><div class="bar"><i style="width:${p}%"></i></div><span class="prog-t"><b>${fmtN(b.current || 0)}</b> / ${b.total ? fmtN(b.total) : '?'} pages</span></div>
    <div class="foot-btns"><button type="button" class="btn white xs" data-act="pg" data-d="-1" data-id="${b.id}" ${(b.current || 0) <= 0 ? 'disabled' : ''}>${icon('left', 12)}Prev page</button><button type="button" class="btn dark xs" data-act="pg" data-d="1" data-id="${b.id}" ${b.total && b.current >= b.total ? 'disabled' : ''}>Next page${icon('right', 12)}</button>
    ${b.hasPdf ? `<button type="button" class="btn accent xs" data-act="read" data-id="${b.id}">${icon('book', 13)}Read book</button>` : ''}</div></footer>`;
}
function openBook(id) {
  const b = getBook(id); if (!b) return;
  if (bookLayer && layers.includes(bookLayer)) { closeLayer(bookLayer); }
  bookLayer = openLayer('book-modal', b.title, bookModalHTML(b)); bookLayer.bookId = id;
  bookLayer.onClose = () => { if (bookLayer && bookLayer.bookId === id) bookLayer = null; };
}
function refreshBook(id) {
  if (bookLayer && layers.includes(bookLayer) && bookLayer.bookId === id) {
    const b = getBook(id); const m = bookLayer.modal; const focusAct = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.act : null;
    m.innerHTML = bookModalHTML(b); m.setAttribute('aria-label', b.title);
    if (focusAct) { const el = $(`[data-act="${focusAct}"]:not([disabled])`, m); if (el) el.focus({ preventScroll: true }); }
  }
}
function touch(b) { b.updated = Date.now(); }
function commit(id) { saveBooks(); refreshBook(id); render(false); }

/* ---------- add / edit form ---------- */
let formFiles = { cover: undefined, pdf: undefined, removeCover: false, removePdf: false };
function starPicker(n) {
  return `<div class="star-pick" role="radiogroup" aria-label="Rating" data-val="${n}">${[1, 2, 3, 4, 5].map(i => `<button type="button" role="radio" aria-checked="${n === i}" aria-label="${i} star${i > 1 ? 's' : ''}" data-act="star" data-n="${i}" class="${i <= n ? 'on' : ''}">${icon('star', 22)}</button>`).join('')}<button type="button" class="link xsl" data-act="star" data-n="0" ${n ? '' : 'hidden'}>Clear</button></div>`;
}
function openForm(id) {
  const b = id ? getBook(id) : null;
  formFiles = { cover: undefined, pdf: undefined, removeCover: false, removePdf: false };
  const v = b || { title: '', author: '', genre: '', shelf: 'reading', start: '', end: '', current: '', total: '', rating: 0, review: '', quote: '' };
  const genres = ['Fiction', 'Fantasy', 'Science fiction', 'Mystery', 'Romance', 'Historical fiction', 'Classics', 'Non-fiction', 'Biography', 'Memoir', 'Self-help', 'Poetry', 'Business', 'Science', 'Young adult'];
  const hasMore = !!(b && (b.genre || b.start || b.end || b.current || b.total || b.rating || b.review || b.quote || b.hasCover || b.hasPdf));
  const html = `<form class="book-form" data-form="book" data-id="${b ? b.id : ''}" novalidate>
    <header class="m-head"><div class="m-title"><h2>${b ? 'Edit book' : 'Add a book'}</h2><p>${b ? 'Update the details of this book.' : 'Only title and author are required.'}</p></div><button type="button" class="ibtn modal-x" data-act="close" aria-label="Close">${icon('close', 16)}</button></header>
    <div class="m-body form-body">
      <label class="fld"><span>Title <em class="req">*</em></span><input name="title" type="text" maxlength="160" required value="${esc(v.title)}" autocomplete="off" data-autofocus aria-describedby="err-title"><small class="err" id="err-title" hidden>Please add a title.</small></label>
      <label class="fld"><span>Author <em class="req">*</em></span><input name="author" type="text" maxlength="120" required value="${esc(v.author)}" autocomplete="off" aria-describedby="err-author"><small class="err" id="err-author" hidden>Please add an author.</small></label>
      <button type="button" class="more-toggle" data-act="more" aria-expanded="${hasMore}" aria-controls="moreBox">More details ${icon('chevd', 14)}</button>
      <div class="more-box" id="moreBox" ${hasMore ? '' : 'hidden'}>
        <div class="two">
          <label class="fld"><span>Genre</span><input name="genre" type="text" list="genres" maxlength="60" value="${esc(v.genre)}"><datalist id="genres">${genres.map(g => `<option value="${g}">`).join('')}</datalist></label>
          <label class="fld"><span>Shelf</span><select name="shelf">${SHELVES.map(s => `<option value="${s.id}" ${v.shelf === s.id ? 'selected' : ''}>${s.label}</option>`).join('')}</select></label>
        </div>
        <div class="two">
          <label class="fld"><span>Start date</span><input name="start" type="date" value="${esc(v.start)}"></label>
          <label class="fld"><span>Finish date</span><input name="end" type="date" value="${esc(v.end)}"></label>
        </div>
        <div class="two">
          <label class="fld"><span>Current page</span><input name="current" type="number" min="0" inputmode="numeric" value="${esc(v.current)}"></label>
          <label class="fld"><span>Total pages</span><input name="total" type="number" min="0" inputmode="numeric" value="${esc(v.total)}"></label>
        </div>
        <div class="fld"><span>Rating</span>${starPicker(v.rating || 0)}</div>
        <label class="fld"><span>Review</span><textarea name="review" rows="3" maxlength="2000" placeholder="What did you think?">${esc(v.review)}</textarea></label>
        <label class="fld"><span>Favourite quote</span><textarea name="quote" rows="2" maxlength="600" placeholder="A line worth keeping">${esc(v.quote)}</textarea></label>
        <div class="two files">
          <div class="fld"><span>Cover image <i>(optional)</i></span><div class="file-box" id="coverBox"><div class="file-prev" id="coverPrev">${b && b.hasCover ? coverHTML(b) : '<span class="muted xs">None</span>'}</div><div class="file-btns"><label class="btn light xs file-btn">Choose image<input type="file" name="cover" accept="image/*" hidden></label><button type="button" class="link xsl" data-act="rm-cover" ${b && b.hasCover ? '' : 'hidden'}>Remove</button></div></div></div>
          <div class="fld"><span>Book PDF <i>(optional)</i></span><div class="file-box" id="pdfBox"><div class="file-prev pdf" id="pdfPrev">${b && b.hasPdf ? icon('file', 22) + '<span class="xs">PDF attached</span>' : '<span class="muted xs">None</span>'}</div><div class="file-btns"><label class="btn light xs file-btn">Choose PDF<input type="file" name="pdf" accept="application/pdf,.pdf" hidden></label><button type="button" class="link xsl" data-act="rm-pdf" ${b && b.hasPdf ? '' : 'hidden'}>Remove</button></div></div></div>
        </div>
      </div>
    </div>
    <footer class="m-foot form-foot"><button type="button" class="btn white" data-act="close">Cancel</button><button type="submit" class="btn dark">${b ? 'Save changes' : 'Save book'}</button></footer>
  </form>`;
  openLayer('form-modal', b ? 'Edit book' : 'Add a book', html);
}
async function downscale(file, max = 560) {
  try {
    const bmp = await createImageBitmap(file); const r = Math.min(1, max / bmp.width);
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * r); c.height = Math.round(bmp.height * r);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise(res => c.toBlob(bl => res(bl || file), 'image/jpeg', 0.86));
  } catch { return file; }
}
async function submitBook(form) {
  const fd = new FormData(form); const id = form.dataset.id;
  const title = String(fd.get('title') || '').trim(); const author = String(fd.get('author') || '').trim();
  let ok = true;
  [['title', title], ['author', author]].forEach(([n, val]) => {
    const inp = form.elements[n]; const err = $('#err-' + n, form); const bad = !val;
    err.hidden = !bad; inp.setAttribute('aria-invalid', bad); if (bad && ok) { inp.focus(); } if (bad) ok = false;
  });
  if (!ok) return;
  const cur = id ? getBook(id) : null;
  const b = cur || { id: uid(), added: Date.now(), bookmarks: [] };
  Object.assign(b, {
    title, author, genre: String(fd.get('genre') || '').trim(), shelf: fd.get('shelf') || 'reading',
    start: fd.get('start') || '', end: fd.get('end') || '', current: num(fd.get('current')), total: num(fd.get('total')),
    rating: num($('.star-pick', form).dataset.val), review: String(fd.get('review') || '').trim(), quote: String(fd.get('quote') || '').trim()
  });
  if (b.total && b.current > b.total) b.total = b.current;
  if (formFiles.removeCover) { await idbDel('cover:' + b.id); b.hasCover = false; }
  if (formFiles.cover) { await idbPut('cover:' + b.id, formFiles.cover); b.hasCover = true; }
  if (formFiles.removePdf) { await idbDel('pdf:' + b.id); b.hasPdf = false; }
  if (formFiles.pdf) { await idbPut('pdf:' + b.id, formFiles.pdf); b.hasPdf = true; }
  if (formFiles.cover || formFiles.removeCover) await loadCover(b.id);
  touch(b); if (!cur) books.push(b);
  saveBooks(); closeLayer(topLayer()); render(false); refreshLibrary();
  if (cur) refreshBook(b.id);
  toast(cur ? 'Changes saved.' : `Added \u201C${b.title}\u201D to ${shelfLabel(b.shelf)}.`);
}

/* ---------- actions ---------- */
function moveTo(b, shelf) {
  const t = today(); b.shelf = shelf;
  if (shelf === 'reading' && !b.start) b.start = t;
  if ((shelf === 'read' || shelf === 'favourites') && !b.end) b.end = t;
  if (shelf === 'want') { /* keep progress */ }
  touch(b);
}
let pendingDelete = null;
function deleteBook(id) {
  const i = books.findIndex(b => b.id === id); if (i < 0) return;
  const [b] = books.splice(i, 1); saveBooks();
  if (bookLayer && bookLayer.bookId === id) closeLayer(bookLayer);
  render(false); refreshLibrary();
  const rec = { b, i, undone: false };
  const finalize = () => { if (rec.undone) return; idbDel('cover:' + b.id); idbDel('pdf:' + b.id); if (coverUrls.has(b.id)) { URL.revokeObjectURL(coverUrls.get(b.id)); coverUrls.delete(b.id); } };
  toast(`Deleted \u201C${b.title}\u201D.`, { label: 'Undo', onClick: () => { rec.undone = true; books.splice(Math.min(rec.i, books.length), 0, b); saveBooks(); render(false); refreshLibrary(); toast('Book restored.'); }, onExpire: finalize });
}

const ACT = {
  add() { openForm(); },
  edit(el) { openForm(el.dataset.id); },
  open(el, e) { e.preventDefault(); openBook(el.dataset.id); },
  close() { closeLayer(topLayer()); },
  filter(el) { state.filter = el.dataset.f; history.replaceState(null, '', '#/library' + (state.filter === 'all' ? '' : '/' + state.filter)); $$('.tab').forEach(t => { const on = t.dataset.f === state.filter; t.classList.toggle('on', on); t.setAttribute('aria-selected', on); }); refreshLibrary(); },
  more(el) { const box = $('#moreBox'); const open = box.hidden; box.hidden = !open; el.setAttribute('aria-expanded', open); if (open) box.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }); },
  star(el) { const n = num(el.dataset.n); const wrap = el.closest('.star-pick'); const nv = (n && wrap.dataset.val == n) ? 0 : n; wrap.dataset.val = nv; $$('button[data-n]', wrap).forEach(b => { const k = num(b.dataset.n); if (!k) { b.hidden = !nv; return; } b.classList.toggle('on', k <= nv); b.setAttribute('aria-checked', k === nv); }); },
  'rm-cover'(el) { formFiles.cover = undefined; formFiles.removeCover = true; $('#coverPrev').innerHTML = '<span class="muted xs">None</span>'; el.hidden = true; },
  'rm-pdf'(el) { formFiles.pdf = undefined; formFiles.removePdf = true; $('#pdfPrev').innerHTML = '<span class="muted xs">None</span>'; el.hidden = true; },
  'move-menu'(el) { const m = el.nextElementSibling; const open = m.hidden; $$('.menu').forEach(x => x.hidden = true); m.hidden = !open; el.setAttribute('aria-expanded', open); if (open) { const f = $('button', m); f && f.focus(); } },
  move(el) { const b = getBook(el.dataset.id); if (!b) return; moveTo(b, el.dataset.shelf); commit(b.id); refreshLibrary(); toast(`Moved to ${shelfLabel(b.shelf)}.`); },
  finish(el) { const b = getBook(el.dataset.id); if (!b) return; if (b.shelf !== 'favourites') b.shelf = 'read'; if (!b.end) b.end = today(); if (b.total) b.current = b.total; touch(b); commit(b.id); refreshLibrary(); toast('Marked as finished. Nice work!'); },
  delete(el) { deleteBook(el.dataset.id); },
  pg(el) { const b = getBook(el.dataset.id); if (!b) return; const d = parseInt(el.dataset.d, 10); b.current = clamp((b.current || 0) + d, 0, b.total || 1e6); if (b.shelf === 'want') moveTo(b, 'reading'); touch(b); commit(b.id); },
  read(el) { openReader(el.dataset.id, el.dataset.page ? parseInt(el.dataset.page, 10) : null); },
  'bm-add'(el) {
    const b = getBook(el.dataset.id); if (!b) return; const pg = b.current || 1; b.bookmarks = b.bookmarks || [];
    const ex = b.bookmarks.findIndex(m => m.page === pg);
    if (ex >= 0) { b.bookmarks.splice(ex, 1); toast(`Removed bookmark on page ${pg}.`); } else { b.bookmarks.push({ id: uid(), page: pg, at: Date.now() }); toast(`Bookmarked page ${pg}.`); }
    commit(b.id);
  },
  'bm-remove'(el) {
    const b = getBook(el.dataset.id); if (!b) return;
    if (el.dataset.kind === 'quote') { const old = b.quote; b.quote = ''; saveBooks(); render(false); toast('Quote removed.', { label: 'Undo', onClick: () => { b.quote = old; saveBooks(); render(false); } }); }
    else { const i = (b.bookmarks || []).findIndex(m => m.id === el.dataset.mid); if (i < 0) return; const [m] = b.bookmarks.splice(i, 1); saveBooks(); render(false); toast('Bookmark removed.', { label: 'Undo', onClick: () => { b.bookmarks.push(m); saveBooks(); render(false); } }); }
  },
  plan(el) { const s = el.dataset.date; const i = plan.indexOf(s); if (i >= 0) plan.splice(i, 1); else plan.push(s); savePlan(); const sec = el.closest('.sched'); const tmp = document.createElement('div'); tmp.innerHTML = scheduleSection(); sec.replaceWith(tmp.firstElementChild); const again = $(`.day[data-date="${s}"]`); again && again.focus({ preventScroll: true }); },
  'week-prev'() { state.weekStart = new Date(state.weekStart.getFullYear(), state.weekStart.getMonth(), state.weekStart.getDate() - 7); swapSched('week-prev'); },
  'week-next'() { state.weekStart = new Date(state.weekStart.getFullYear(), state.weekStart.getMonth(), state.weekStart.getDate() + 7); swapSched('week-next'); },
  'theme-toggle'() { setThemePref(isDark() ? 'light' : 'dark'); },
  accent(el) { prefs.accent = el.dataset.k; savePrefs(); setAccent(); $$('.swatch').forEach(s => { const on = s.dataset.k === prefs.accent; s.classList.toggle('on', on); s.setAttribute('aria-checked', on); }); },
  export() { exportData(); },
  import() { $('#importFile').click(); },
  erase() { confirmErase(); },
  'erase-yes'() { eraseAll(); }
};
function swapSched(act) { const sec = $('.sched'); if (!sec) return; const tmp = document.createElement('div'); tmp.innerHTML = scheduleSection(); sec.replaceWith(tmp.firstElementChild); const b = $(`[data-act="${act}"]`); b && b.focus({ preventScroll: true }); }

document.addEventListener('click', e => {
  const menuBtn = e.target.closest('[data-act="move-menu"]');
  if (!menuBtn) $$('.menu').forEach(m => { if (!m.hidden) { m.hidden = true; const t = m.previousElementSibling; t && t.setAttribute('aria-expanded', 'false'); } });
  const el = e.target.closest('[data-act]'); if (!el) return;
  const fn = ACT[el.dataset.act]; if (fn) fn(el, e);
});
document.addEventListener('submit', e => {
  const f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault();
  if (f.dataset.form === 'book') submitBook(f);
  if (f.dataset.form === 'prefs') {
    const fd = new FormData(f); prefs.name = String(fd.get('name') || '').trim(); prefs.goal = num(fd.get('goal')); savePrefs(); paintChrome(); render(false); toast('Preferences saved.');
  }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.matches && t.matches('.book-form input[required]') && t.value.trim()) { t.removeAttribute('aria-invalid'); const er = $('#err-' + t.name); if (er) er.hidden = true; }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.matches('.book-form input[type=file][name=cover]') && t.files[0]) {
    const f = t.files[0]; const blob = await downscale(f); formFiles.cover = blob; formFiles.removeCover = false;
    $('#coverPrev').innerHTML = `<img class="prev-img" alt="Selected cover" src="${URL.createObjectURL(blob)}">`; $('[data-act=rm-cover]').hidden = false;
  }
  if (t.matches('.book-form input[type=file][name=pdf]') && t.files[0]) {
    const f = t.files[0]; formFiles.pdf = f; formFiles.removePdf = false;
    $('#pdfPrev').innerHTML = `${icon('file', 22)}<span class="xs">${esc(f.name.length > 22 ? f.name.slice(0, 20) + '…' : f.name)}</span>`; $('[data-act=rm-pdf]').hidden = false;
  }
  if (t.id === 'importFile' && t.files[0]) importData(t.files[0]);
});
$('#q').addEventListener('input', e => {
  state.q = e.target.value;
  if (state.route !== 'library') { location.hash = '#/library'; } else refreshLibrary();
});
$('#q').addEventListener('keydown', e => { if (e.key === 'Escape' && e.target.value) { e.target.value = ''; state.q = ''; refreshLibrary(); } });
$('#topAdd').addEventListener('click', () => openForm());
$('#sideAdd').addEventListener('click', () => openForm());
$('#fab').addEventListener('click', () => openForm());
window.addEventListener('hashchange', route);

document.addEventListener('keydown', e => {
  const top = topLayer();
  if (e.key === 'Escape' && top) { const open = $('.menu:not([hidden])', top.el); if (open) { open.hidden = true; return; } e.preventDefault(); closeLayer(top); return; }
  if (top && e.key === 'Tab') {
    const f = $$('button:not([disabled]):not([hidden]),a[href],input:not([hidden]):not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])', top.el).filter(x => x.offsetParent !== null);
    if (!f.length) return; const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === top.modal)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  if (top && top.reader && !/input|textarea|select/i.test(e.target.tagName)) {
    if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); top.reader.go(1); }
    if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); top.reader.go(-1); }
    if (e.key === 'Home') { e.preventDefault(); top.reader.to(1); }
    if (e.key === 'End') { e.preventDefault(); top.reader.to(top.reader.total); }
  }
});

/* ---------- reader (pdf.js) ---------- */
let pdfjsP = null;
function loadPdfjs() {
  if (!pdfjsP) pdfjsP = import('./vendor/pdfjs/pdf.min.mjs').then(m => { m.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdfjs/pdf.worker.min.mjs', location.href).href; return m; });
  return pdfjsP;
}
async function openReader(id, startPage) {
  const b = getBook(id); if (!b || !b.hasPdf) return;
  const layer = openLayer('reader-modal', `Reading ${b.title}`, `<header class="m-head"><div class="m-title"><h2>${esc(b.title)}</h2><p>${esc(b.author)}</p></div>
    <div class="seg tone-seg" role="radiogroup" aria-label="Page tone" title="Page tone">${TONES.map(t => `<button type="button" role="radio" aria-checked="false" data-tone-pick="${t}" aria-label="${t === 'normal' ? 'Normal' : t === 'warm' ? 'Warm' : 'Night'} page tone"><i class="dot ${t}" aria-hidden="true"></i>${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div>
    <button type="button" class="ibtn bm" data-act="rd-bm" aria-label="Bookmark this page" title="Bookmark this page">${icon('bookmark', 16)}</button>
    <button type="button" class="ibtn modal-x" data-act="close" aria-label="Close reader">${icon('close', 16)}</button></header>
    <div class="reader-body" id="rdBody" tabindex="0" aria-label="Book page"><div class="rd-load" id="rdLoad">Opening your book…</div><canvas id="rdCanvas" class="rd-canvas" hidden></canvas></div>
    <footer class="m-foot"><div class="prog" id="rdProg" role="progressbar" aria-label="Reading progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div class="bar"><i style="width:0%"></i></div><span class="prog-t" id="rdTxt"><b>–</b> / – pages</span></div>
    <div class="foot-btns"><button type="button" class="btn white xs" id="rdPrev">${icon('left', 12)}Prev page</button><button type="button" class="btn dark xs" id="rdNext">Next page${icon('right', 12)}</button></div></footer>`);
  const body = $('#rdBody', layer.el); const canvas = $('#rdCanvas', layer.el);
  const toneBtns = $$('[data-tone-pick]', layer.el);
  const paintTone = () => { const t = effectiveTone(); body.dataset.tone = t; toneBtns.forEach(b => b.setAttribute('aria-checked', b.dataset.tonePick === t)); };
  toneBtns.forEach(b => b.addEventListener('click', () => { try { localStorage.setItem(K.tone, b.dataset.tonePick); } catch { } paintTone(); }));
  paintTone();
  const r = layer.reader = { page: 1, total: 0, doc: null, task: null, go() { }, to() { }, syncTone: paintTone };
  try {
    const [pdfjs, blob] = await Promise.all([loadPdfjs(), idbGet('pdf:' + id)]);
    if (!blob) throw new Error('missing file');
    const doc = await pdfjs.getDocument({ data: await blob.arrayBuffer() }).promise;
    if (!layers.includes(layer)) { doc.destroy(); return; }
    r.doc = doc; r.total = doc.numPages;
    r.page = clamp(startPage || b.lastPage || b.current || 1, 1, r.total);
    if (b.total !== r.total) { b.total = r.total; }
    let busy = false, queued = null, dir = 0;
    const draw = async () => {
      if (busy) { queued = true; return; } busy = true;
      try {
        do {
          queued = false;
          const pg = await doc.getPage(r.page);
          const base = pg.getViewport({ scale: 1 });
          const aw = Math.max(200, body.clientWidth - 32), ah = Math.max(200, body.clientHeight - 24);
          const scale = Math.min(aw / base.width, ah / base.height);
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const vp = pg.getViewport({ scale: scale * dpr });
          const off = document.createElement('canvas'); off.width = Math.floor(vp.width); off.height = Math.floor(vp.height);
          await pg.render({ canvasContext: off.getContext('2d'), viewport: vp, background: '#ffffff' }).promise;
          canvas.width = off.width; canvas.height = off.height; canvas.style.width = Math.floor(vp.width / dpr) + 'px'; canvas.style.height = Math.floor(vp.height / dpr) + 'px';
          canvas.getContext('2d').drawImage(off, 0, 0); canvas.hidden = false; $('#rdLoad', layer.el).hidden = true;
          if (!reduced() && dir) { canvas.animate([{ opacity: 0, transform: `translateX(${dir * 18}px)` }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'ease-out' }); }
          dir = 0;
        } while (queued);
      } catch (err) { if (!(err && err.name === 'RenderingCancelledException')) { $('#rdLoad', layer.el).hidden = false; $('#rdLoad', layer.el).textContent = 'Could not draw this page.'; } }
      busy = false;
    };
    const sync = () => {
      const p = Math.round(r.page / r.total * 100);
      $('#rdTxt', layer.el).innerHTML = `<b>${r.page}</b> / ${r.total} pages`;
      $('#rdProg i', layer.el).style.width = p + '%'; $('#rdProg', layer.el).setAttribute('aria-valuenow', p);
      $('#rdPrev', layer.el).disabled = r.page <= 1; $('#rdNext', layer.el).disabled = r.page >= r.total;
      const bm = $('[data-act=rd-bm]', layer.el); bm.classList.toggle('on', (b.bookmarks || []).some(m => m.page === r.page));
      b.lastPage = r.page; b.current = r.page; b.total = r.total; if (b.shelf === 'want') moveTo(b, 'reading'); touch(b); saveBooks();
    };
    r.to = n => { n = clamp(n, 1, r.total); if (n === r.page) return; dir = n > r.page ? 1 : -1; r.page = n; sync(); draw(); if (r.page === r.total) toast('You reached the last page.', { label: 'Mark as finished', onClick: () => ACT.finish({ dataset: { id } }) }); };
    r.go = d => r.to(r.page + d);
    $('#rdPrev', layer.el).addEventListener('click', () => r.go(-1));
    $('#rdNext', layer.el).addEventListener('click', () => r.go(1));
    ACT['rd-bm'] = () => { const l = topLayer(); if (!l || !l.reader) return; const rr = l.reader; b.bookmarks = b.bookmarks || []; const i = b.bookmarks.findIndex(m => m.page === rr.page); if (i >= 0) { b.bookmarks.splice(i, 1); toast(`Removed bookmark on page ${rr.page}.`); } else { b.bookmarks.push({ id: uid(), page: rr.page, at: Date.now() }); toast(`Bookmarked page ${rr.page}.`); } saveBooks(); $('[data-act=rd-bm]', l.el).classList.toggle('on', i < 0); };
    let sx = null, sy = null;
    body.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    body.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) r.go(dx < 0 ? 1 : -1); }, { passive: true });
    let rt; const ro = new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(draw, 120); }); ro.observe(body);
    layer.onClose = () => { ro.disconnect(); try { doc.destroy(); } catch { } saveBooks(); render(false); refreshBook(id); };
    sync(); await new Promise(rf => requestAnimationFrame(rf)); draw();
    body.focus({ preventScroll: true });
  } catch (err) {
    console.warn('reader', err);
    const l = $('#rdLoad', layer.el); if (l) l.textContent = 'Sorry, this PDF could not be opened.';
  }
}

/* ---------- export / import / erase ---------- */
const blobToDataUrl = b => new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); });
async function exportData() {
  const out = { app: 'Bookshelf.io', version: 1, exported: new Date().toISOString(), prefs, plan, books: [] };
  for (const b of books) { const o = { ...b }; if (b.hasCover) { const bl = await idbGet('cover:' + b.id); if (bl) o.coverData = await blobToDataUrl(bl); } o.hasPdf = false; delete o.lastPage; out.books.push(o); }
  const url = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = `bookshelf-io-${today()}.json`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1500);
  toast('Exported your bookshelf.');
}
async function importData(file) {
  try {
    const d = JSON.parse(await file.text());
    if (!d || !Array.isArray(d.books)) throw new Error('bad');
    const existing = new Set(books.map(b => b.id)); let added = 0;
    for (const raw of d.books) {
      if (!raw || !raw.title || !raw.author) continue;
      const b = { bookmarks: [], ...raw, id: existing.has(raw.id) ? uid() : (raw.id || uid()), hasPdf: false };
      if (raw.coverData) { const bl = await (await fetch(raw.coverData)).blob(); await idbPut('cover:' + b.id, bl); b.hasCover = true; await loadCover(b.id); } else b.hasCover = false;
      delete b.coverData; delete b.lastPage; books.push(b); added++;
    }
    if (d.prefs && typeof d.prefs === 'object') { prefs = Object.assign(prefs, { name: d.prefs.name ?? prefs.name, goal: d.prefs.goal ?? prefs.goal, accent: ACCENTS[d.prefs.accent] ? d.prefs.accent : prefs.accent }); savePrefs(); setAccent(); }
    if (Array.isArray(d.plan)) { plan = Array.from(new Set([...plan, ...d.plan.filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x))])); savePlan(); }
    saveBooks(); paintChrome(); render(false); toast(`Imported ${added} ${added === 1 ? 'book' : 'books'}.`);
  } catch { toast('That file could not be imported. Is it a Bookshelf.io export?'); }
  const f = $('#importFile'); if (f) f.value = '';
}
function confirmErase() {
  openLayer('confirm-modal', 'Erase all data', `<header class="m-head"><div class="m-title"><h2>Erase everything?</h2><p>This cannot be undone.</p></div><button type="button" class="ibtn modal-x" data-act="close" aria-label="Close">${icon('close', 16)}</button></header>
  <div class="m-body"><p>All books, notes, bookmarks, uploaded files and your reading plan will be removed from this browser. Export a backup first if you might want them later.</p></div>
  <footer class="m-foot form-foot"><button type="button" class="btn white" data-act="close">Cancel</button><button type="button" class="btn dark" data-act="erase-yes">Erase all data</button></footer>`);
}
async function eraseAll() {
  closeAllLayers(); books = []; plan = []; prefs = { name: '', goal: 12, accent: 'rose' };
  Object.values(K).forEach(k => localStorage.removeItem(k)); await idbClear(); applyTheme();
  coverUrls.forEach(u => URL.revokeObjectURL(u)); coverUrls.clear(); setAccent(); paintChrome(); render(false); toast('All data erased.');
}

/* ---------- boot ---------- */
(async function boot() {
  setAccent(); applyTheme();
  const withCover = books.filter(b => b.hasCover);
  await Promise.all(withCover.map(b => loadCover(b.id).catch(() => { })));
  route();
  window.__bookshelf2d = { ready: true };
})();
})();
