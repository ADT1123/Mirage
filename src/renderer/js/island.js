// The Dynamic Island page (?mode=island). main/island.cjs owns the window and decides when the
// island is open; this page draws the notch, its live activities (music, charging), and the open
// panel with its tabs. Everything here reads and writes through window.wall like any other page.

import { esc } from './widgets.js';
import { weatherIcon } from './icons.js';
import { fillThumb } from './wallpicker.js';
import { TINTS } from './widgetform.js';

// ---------------------------------------------------------------- icons
// Drawn for the island on one 24px grid: 1.6 strokes, round joins, optical centring. Media and
// state glyphs are filled, like the system's own.

const F = 'fill="currentColor" stroke="none"';
const G = {
  search: '<circle cx="11" cy="11" r="6.4"/><path d="m15.8 15.8 4.2 4.2"/>',
  wifi: '<path d="M2.9 9.3a13.4 13.4 0 0 1 18.2 0M6 12.6a8.9 8.9 0 0 1 12 0M9.1 15.9a4.5 4.5 0 0 1 5.8 0"/><circle cx="12" cy="19.1" r="1.25" ' + F + '/>',
  bluetooth: '<path d="m7 7.6 10 8.8-5 4.4V3.2l5 4.4-10 8.8"/>',
  moon: '<path d="M19.6 14.9A8 8 0 1 1 9.1 4.4a6.4 6.4 0 0 0 10.5 10.5Z"/>',
  sun: '<circle cx="12" cy="12" r="3.7"/><path d="M12 2.9v1.8M12 19.3v1.8M4.3 4.3l1.3 1.3M18.4 18.4l1.3 1.3M2.9 12h1.8M19.3 12h1.8M4.3 19.7l1.3-1.3M18.4 5.6l1.3-1.3"/>',
  taskbar: '<rect x="3.2" y="4.2" width="17.6" height="15.6" rx="3.4"/><path d="M3.2 15.4h17.6M9.6 17.6h4.8"/>',
  sparkle: '<path d="M12 3.2c.55 4.45 2.35 6.25 6.8 6.8-4.45.55-6.25 2.35-6.8 6.8-.55-4.45-2.35-6.25-6.8-6.8 4.45-.55 6.25-2.35 6.8-6.8Z"/><path d="M18.6 15.6c.2 1.5.8 2.1 2.3 2.3-1.5.2-2.1.8-2.3 2.3-.2-1.5-.8-2.1-2.3-2.3 1.5-.2 2.1-.8 2.3-2.3Z"/>',
  shot: '<path d="M4 8.2V6.6A2.6 2.6 0 0 1 6.6 4h1.6M15.8 4h1.6A2.6 2.6 0 0 1 20 6.6v1.6M20 15.8v1.6a2.6 2.6 0 0 1-2.6 2.6h-1.6M8.2 20H6.6A2.6 2.6 0 0 1 4 17.4v-1.6"/><circle cx="12" cy="12" r="2.6"/>',
  speaker: '<path d="M4.2 9.4h2.9l4.4-3.8v12.8l-4.4-3.8H4.2z"/><path d="M15.2 9.2a4 4 0 0 1 0 5.6M17.8 6.6a7.6 7.6 0 0 1 0 10.8"/>',
  muted: '<path d="M4.2 9.4h2.9l4.4-3.8v12.8l-4.4-3.8H4.2z"/><path d="m15.6 9.6 4.8 4.8M20.4 9.6l-4.8 4.8"/>',
  drop: '<path d="M12 3.6c3 3.5 5.6 6.5 5.6 10a5.6 5.6 0 0 1-11.2 0c0-3.5 2.6-6.5 5.6-10Z"/>',
  lock: '<rect x="5" y="10.4" width="14" height="10" rx="3"/><path d="M8.4 10.4V8a3.6 3.6 0 0 1 7.2 0v2.4"/><circle cx="12" cy="15.4" r="1.2" ' + F + '/>',
  sleep: '<path d="M17.8 14.6A6.8 6.8 0 1 1 8.9 5.7a5.5 5.5 0 0 0 8.9 8.9Z"/><path d="M14.6 3.6h4l-4 4h4"/>',
  restart: '<path d="M19.6 12a7.6 7.6 0 1 1-2.2-5.4"/><path d="M19.8 4.4v4.4h-4.4"/>',
  power: '<path d="M12 3.4v7.4"/><path d="M7.1 6.5a7.6 7.6 0 1 0 9.8 0"/>',
  quit: '<path d="M14 4h3.4A2.6 2.6 0 0 1 20 6.6v10.8a2.6 2.6 0 0 1-2.6 2.6H14"/><path d="m9.6 8-4 4 4 4M5.6 12H15"/>',
  text: '<path d="M5 6.5h14M5 10.5h14M5 14.5h9M5 18.5h5.5"/>',
  link: '<path d="M10.2 13.8a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.1 1.1"/><path d="M13.8 10.2a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.1-1.1"/>',
  image: '<rect x="3.2" y="4.6" width="17.6" height="14.8" rx="3.4"/><path d="m3.6 16.2 4.9-4.9 4 4 2.6-2.6 5.3 5.3"/><circle cx="15.6" cy="9.4" r="1.5"/>',
  copy: '<rect x="8.6" y="8.6" width="11.4" height="11.4" rx="2.6"/><path d="M15.4 8.6V6.6A2.6 2.6 0 0 0 12.8 4H6.6A2.6 2.6 0 0 0 4 6.6v6.2a2.6 2.6 0 0 0 2.6 2.6h2"/>',
  trash: '<path d="M4.6 7h14.8M9.6 7V5.2a1.2 1.2 0 0 1 1.2-1.2h2.4a1.2 1.2 0 0 1 1.2 1.2V7"/><path d="m6.6 7 .8 11.6a2 2 0 0 0 2 1.9h5.2a2 2 0 0 0 2-1.9L17.4 7"/>',
  check: '<path d="m5.2 12.6 4.4 4.4 9.2-9.6"/>',
  clip: '<rect x="5.4" y="4.6" width="13.2" height="16" rx="3"/><rect x="8.8" y="2.8" width="6.4" height="3.6" rx="1.5"/><path d="M8.8 11.2h6.4M8.8 15h4"/>',
  apps: '<rect x="4" y="4" width="6.6" height="6.6" rx="2.2"/><rect x="13.4" y="4" width="6.6" height="6.6" rx="2.2"/><rect x="4" y="13.4" width="6.6" height="6.6" rx="2.2"/><rect x="13.4" y="13.4" width="6.6" height="6.6" rx="2.2"/>',
  cpu: '<rect x="6" y="6" width="12" height="12" rx="2.6"/><rect x="9.4" y="9.4" width="5.2" height="5.2" rx="1.2"/><path d="M9.4 3v3M14.6 3v3M9.4 18v3M14.6 18v3M3 9.4h3M3 14.6h3M18 9.4h3M18 14.6h3"/>',
  memory: '<rect x="3" y="7" width="18" height="10" rx="2.4"/><path d="M7.4 10.2v3.6M11 10.2v3.6M14.6 10.2v3.6M6 17v2.2M10 17v2.2M14 17v2.2M18 17v2.2"/>',
  battery: '<rect x="2.6" y="7.6" width="16.6" height="8.8" rx="2.6"/><path d="M21.6 10.6v2.8"/>',
  bolt: '<path d="M13.2 2.6 4.8 13.4h6.4l-1 8 8.4-10.8h-6.4z" ' + F + '/>',
  gauge: '<path d="M4.3 17.4a8.6 8.6 0 1 1 15.4 0"/><path d="m12 13.6 4-5"/><circle cx="12" cy="13.6" r="1.3" ' + F + '/>',
  play: '<path d="M8.2 5.6v12.8l10.2-6.4z" ' + F + '/>',
  pause: '<rect x="6.6" y="5.4" width="3.9" height="13.2" rx="1.2" ' + F + '/><rect x="13.5" y="5.4" width="3.9" height="13.2" rx="1.2" ' + F + '/>',
  next: '<path d="M5.4 6.6v10.8l7.8-5.4z" ' + F + '/><path d="M12.6 6.6v10.8l7.8-5.4z" ' + F + '/>',
  prev: '<path d="M18.6 6.6v10.8l-7.8-5.4z" ' + F + '/><path d="M11.4 6.6v10.8L3.6 12z" ' + F + '/>',
  note: '<path d="M9 17.6V5.8l10.6-2v11.8"/><circle cx="6.6" cy="17.6" r="2.4"/><circle cx="17.2" cy="15.6" r="2.4"/>',
  sunrise: '<path d="M3 18.6h18M7 18.6a5 5 0 0 1 10 0M12 4.2v4.6M9.4 6.6 12 4.2l2.6 2.4"/>',
  sunset: '<path d="M3 18.6h18M7 18.6a5 5 0 0 1 10 0M12 8.8V4.2M9.4 6.4 12 8.8l2.6-2.4"/>',
  chevron: '<path d="m9.4 6 6 6-6 6"/>',
  gear: '<path d="M10.3 3.6h3.4l.5 2.4 1.7 1 2.3-.8 1.7 2.9-1.8 1.6v2l1.8 1.6-1.7 2.9-2.3-.8-1.7 1-.5 2.4h-3.4l-.5-2.4-1.7-1-2.3.8-1.7-2.9 1.8-1.6v-2L4.1 9.1l1.7-2.9 2.3.8 1.7-1z"/><circle cx="12" cy="12" r="2.8"/>',
  timer: '<circle cx="12" cy="13.4" r="7.4"/><path d="M12 9.8v3.8l2.4 1.6M9.6 3h4.8M19 6.6l-1.4-1.4"/>',
  bell: '<path d="M6.4 16.6V11a5.6 5.6 0 0 1 11.2 0v5.6l1.6 1.8H4.8z"/><path d="M10 20.6a2.2 2.2 0 0 0 4 0"/>',
};
const ico = (n, cls = '') =>
  `<svg class="ii ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${G[n] || ''}</svg>`;

// ---------------------------------------------------------------- shapes and state

const TABS = [
  ['controls', 'Controls'],
  ['today', 'Today'],
  ['stats', 'Stats'],
  ['clipboard', 'Clipboard'],
  ['apps', 'Apps'],
  ['wallpaper', 'Wallpaper'],
  ['power', 'Power'],
];
const OPEN = { w: 780, h: 420 };
const COMPACT = { idle: { w: 196, h: 31 }, music: { w: 296, h: 31 }, charge: { w: 296, h: 31 }, hud: { w: 312, h: 31 }, timer: { w: 236, h: 31 } };
const BANNER = { w: 372, h: 86 }; // a moment worth a closer look: a new song, a timer ending, a reminder
const SLIM = { w: 150, h: 6 };

let cfg = null;
let info = null;
let shell = null;
let shape = null;
let body = null;
let input = null;
let view = null; // the open tab: { stop(), key(e), media() }
const st = { open: false, slim: false, tab: 'controls', query: '', media: { active: false }, live: null, hud: null, banner: null };

const save = () => window.wall.setConfig(cfg);
const close = () => window.wall.islandClose();
const pct = (v) => `${Math.round((v || 0) * 100)}%`;

export function start(env) {
  cfg = env.cfg;
  info = env.info;
  const root = document.documentElement;
  root.dataset.mode = 'island';
  root.dataset.appearance = 'dark'; // a notch is black, whatever the theme
  try {
    const saved = localStorage.getItem('island-tab');
    if (TABS.some(([k]) => k === saved)) st.tab = saved;
  } catch {}
  build();
  accent();
  window.wall.onIsland((s) => setState(s));
  window.wall.onIslandTab?.((t) => TABS.some(([k]) => k === t) && pickTab(t));
  window.wall.onConfig((next) => {
    cfg = next;
    accent();
    view?.config?.();
  });
  window.wall.onMedia((m) => {
    const was = st.media;
    st.media = m || { active: false };
    // a new song gets a moment of its own, like on a phone
    if (st.media.playing && st.media.key && was.key && st.media.key !== was.key) show('banner', { kind: 'track' }, 3600);
    paintCompact();
    view?.media?.();
  });
  window.wall.media?.().then((m) => {
    st.media = m || { active: false };
    paintCompact();
  });
  window.wall.onClip(() => view?.clip?.());
  window.wall.onIslandHud?.((h) => show('hud', h, 1600));
  window.wall.onIslandAlert?.((a) => show('banner', a, 6500));
  timer.resume();
  window.wall.islandState().then(setState);
  watchCharge();
  window.addEventListener('keydown', onKey);
}

// the highlight colour follows the theme's accent (or the album art, if you chose that)
function accent() {
  const a = cfg.accent;
  const c = a === 'song' ? st.media?.color : /^#/.test(a || '') ? a : TINTS[a];
  document.documentElement.style.setProperty('--acc', c || '#0a84ff');
}

function build() {
  const host = document.getElementById('chrome');
  host.innerHTML = `
    <div class="isl" data-open="0">
      <div class="isl-bubble"></div>
      <div class="isl-shape">
        <i class="isl-ear l"></i><i class="isl-ear r"></i>
        <div class="isl-compact"></div>
        <div class="isl-banner"></div>
        <div class="isl-panel">
          <header class="isl-head">
            <label class="isl-search">${ico('search')}<input data-k="q" spellcheck="false" autocomplete="off" /></label>
            <nav class="isl-tabs">${TABS.map(([k, l]) => `<button data-tab="${k}">${l}</button>`).join('')}</nav>
            <button class="isl-gear" data-k="settings" title="Settings">${ico('gear')}</button>
          </header>
          <section class="isl-body"></section>
        </div>
      </div>
    </div>`;
  shell = host.querySelector('.isl');
  shape = host.querySelector('.isl-shape');
  body = host.querySelector('.isl-body');
  input = host.querySelector('[data-k="q"]');
  host.querySelector('[data-k="settings"]').addEventListener('click', () => {
    window.wall.popup('settings', { center: true });
    close();
  });
  host.querySelector('.isl-tabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tab]');
    if (b) pickTab(b.dataset.tab);
  });
  let t = null;
  input.addEventListener('input', () => {
    st.query = input.value;
    window.wall.islandPin(!!st.query.trim()); // don't close under someone who is typing
    clearTimeout(t);
    t = setTimeout(showTab, 90);
  });
  paintCompact();
}

function setState(s) {
  if (!s) return;
  const was = st.open;
  st.open = !!s.open;
  st.slim = !!s.slim;
  shell.dataset.open = st.open ? '1' : '0';
  shell.dataset.slim = st.slim ? '1' : '0';
  if (st.open && !was) showTab();
  if (!st.open && was) {
    view?.stop?.();
    view = null;
    st.query = '';
    input.value = '';
    // let the panel fade before its content goes
    setTimeout(() => !st.open && (body.innerHTML = ''), 260);
  }
  paintCompact();
}

// ---------------------------------------------------------------- the closed notch

// What the closed notch shows, most important first. Banners and the volume bar are moments that
// pass; music and a running timer stay until they end.
function activity() {
  const now = Date.now();
  if (st.banner?.until > now) return 'banner';
  if (st.hud?.until > now) return 'hud';
  if (st.live?.until > now) return st.live.kind;
  if (st.media.active && st.media.playing) return 'music';
  if (timer.left() > 0) return 'timer';
  return 'idle';
}

// a passing moment: shown now, gone on its own after ms
function show(slot, data, ms) {
  st[slot] = { ...data, until: Date.now() + ms, id: Math.random() };
  paintCompact();
  setTimeout(paintCompact, ms + 40);
}

let shownKey = '';
function paintCompact() {
  const kind = st.open ? 'open' : st.slim ? 'slim' : activity();
  const size = kind === 'open' ? OPEN : kind === 'slim' ? SLIM : kind === 'banner' ? BANNER : COMPACT[kind];
  shell.dataset.act = kind;
  shape.style.setProperty('--w', `${size.w}px`);
  shape.style.setProperty('--h', `${size.h}px`);
  window.wall.islandShape({ ...size, open: st.open });
  // with music in the notch, a running timer moves into its own little bubble beside it
  shell.dataset.bubble = kind === 'music' && timer.left() > 0 ? '1' : '0';
  const m = st.media;
  const key = kind === 'music' ? `music|${m.key}|${m.art?.length}` : kind === 'banner' ? `banner|${st.banner.id}` : kind;
  if (key !== shownKey) {
    shownKey = key;
    const c = shell.querySelector('.isl-compact');
    const art = m.art ? `<img src="${esc(m.art)}" alt="" />` : `<span class="isl-noart">${ico('note')}</span>`;
    if (kind === 'music') c.innerHTML = `<span class="isl-art">${art}</span><span class="isl-bars"><i></i><i></i><i></i><i></i></span>`;
    else if (kind === 'charge') c.innerHTML = `<span class="isl-charge">${ico('bolt')}Charging</span><span class="isl-level">${pct(st.live.level)}</span>`;
    else if (kind === 'hud') c.innerHTML = `<span class="isl-hud-ic" data-k="hud-ic"></span><span class="isl-meter"><i data-k="hud-fill"></i></span>`;
    else if (kind === 'timer') c.innerHTML = `<span class="isl-tring" data-k="tring"></span><span class="isl-time" data-k="ttime"></span>`;
    else c.innerHTML = '';
    if (kind === 'banner') shell.querySelector('.isl-banner').innerHTML = banner(st.banner, art);
    shell.style.setProperty('--bar', m.color || '#fff');
  }
  paintLive();
}

// the parts that change every second without rebuilding (timer, volume level)
function paintLive() {
  if (st.hud && shell.dataset.act === 'hud') {
    const level = st.hud.muted ? 0 : st.hud.level;
    shell.querySelector('[data-k="hud-ic"]').innerHTML = ico(st.hud.muted || !level ? 'muted' : 'speaker');
    shell.querySelector('[data-k="hud-fill"]').style.width = `${level}%`;
  }
  const left = timer.left();
  const ring = `<svg class="tr" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8" class="r-bg"/><circle cx="10" cy="10" r="8" class="r-fg" stroke-dasharray="${(50.27 * timer.progress()).toFixed(2)} 50.27"/></svg>`;
  if (shell.dataset.act === 'timer') {
    shell.querySelector('[data-k="tring"]').innerHTML = ring;
    shell.querySelector('[data-k="ttime"]').textContent = timer.text(left);
  }
  if (shell.dataset.bubble === '1') shell.querySelector('.isl-bubble').innerHTML = ring;
}

function banner(b, art) {
  const m = st.media;
  if (b.kind === 'track')
    return `<span class="b-art">${art}</span><span class="b-t"><small>Now playing</small><b>${esc(m.title || '')}</b><span>${esc(m.artist || m.appName || '')}</span></span><span class="isl-bars big"><i></i><i></i><i></i><i></i></span>`;
  if (b.kind === 'timer')
    return `<span class="b-ic">${ico('timer')}</span><span class="b-t"><small>Timer</small><b>Time's up</b><span>${esc(b.sub || '')}</span></span>`;
  return `<span class="b-ic">${ico('bell')}</span><span class="b-t"><small>Reminder</small><b>${esc(b.title || '')}</b><span>${b.at ? clock(b.at) : 'Now'}</span></span>`;
}

// ---------------------------------------------------------------- timer
// One timer, kept across restarts. It lives in the notch while it runs and ends with a moment
// of its own, a soft chime and a notification.
const timer = (() => {
  let t = null; // { end, total }
  let tick = null;
  const load = () => {
    try {
      t = JSON.parse(localStorage.getItem('island-timer') || 'null');
    } catch {
      t = null;
    }
  };
  const store = () => {
    try {
      if (t) localStorage.setItem('island-timer', JSON.stringify(t));
      else localStorage.removeItem('island-timer');
    } catch {}
  };
  const left = () => (t ? Math.max(0, t.end - Date.now()) : 0);
  const finish = () => {
    const mins = Math.round(t.total / 60000);
    t = null;
    store();
    clearInterval(tick);
    chime();
    window.wall.islandNotify?.({ title: "Time's up", body: `Your ${mins} minute timer has finished` });
    show('banner', { kind: 'timer', sub: `${mins} minute timer` }, 8000);
    view?.timer?.();
  };
  const run = () => {
    clearInterval(tick);
    if (!t) return;
    tick = setInterval(() => {
      if (left() <= 0) return finish();
      paintLive();
      view?.timer?.();
    }, 1000);
  };
  return {
    left,
    progress: () => (t ? 1 - left() / t.total : 0),
    text(ms) {
      const s = Math.ceil(ms / 1000);
      const h = Math.floor(s / 3600);
      const mm = String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, '0');
      return `${h ? `${h}:` : ''}${mm}:${String(s % 60).padStart(2, '0')}`;
    },
    start(minutes) {
      t = { end: Date.now() + minutes * 60000, total: minutes * 60000 };
      store();
      run();
      paintCompact();
    },
    cancel() {
      t = null;
      store();
      clearInterval(tick);
      paintCompact();
    },
    resume() {
      load();
      if (t && left() <= 0) {
        t = null;
        store();
      }
      run();
      paintCompact();
    },
  };
})();

// two soft notes, quiet enough not to startle
function chime() {
  try {
    const ac = new AudioContext();
    for (const [freq, at] of [
      [880, 0],
      [1174.7, 0.18],
    ]) {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0, ac.currentTime + at);
      g.gain.linearRampToValueAtTime(0.12, ac.currentTime + at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + at + 0.9);
      o.connect(g).connect(ac.destination);
      o.start(ac.currentTime + at);
      o.stop(ac.currentTime + at + 1);
    }
    setTimeout(() => ac.close(), 1600);
  } catch {}
}

// plugging in shows a short "Charging" moment, like a phone
function watchCharge() {
  let plugged = null;
  const tick = async () => {
    const p = await window.wall.power?.().catch(() => null);
    if (!p?.hasBattery) return;
    if (plugged === false && p.ac) {
      st.live = { kind: 'charge', level: p.level, until: Date.now() + 4000 };
      paintCompact();
      setTimeout(paintCompact, 4100);
    }
    plugged = !!p.ac;
  };
  tick();
  setInterval(tick, 5000);
}

// ---------------------------------------------------------------- tabs

function pickTab(t) {
  st.tab = t;
  try {
    localStorage.setItem('island-tab', t);
  } catch {}
  showTab();
}

const PLACEHOLDER = { clipboard: 'Search clipboard', wallpaper: 'Search wallpapers' };

function showTab() {
  if (!st.open) return;
  shell.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === st.tab));
  input.placeholder = PLACEHOLDER[st.tab] || 'Search apps, files and settings';
  // the clipboard and wallpaper tabs filter themselves; everywhere else, typing searches the PC
  const name = st.query.trim() && !PLACEHOLDER[st.tab] ? 'search' : st.tab;
  if (view?.name === name && view.refresh) return view.refresh();
  view?.stop?.();
  // each tab draws into its own container, so a late answer for the last tab can't land in this one
  const host = document.createElement('div');
  host.className = 'isl-view';
  body.replaceChildren(host);
  body.dataset.view = name;
  view = { name, ...(VIEWS[name](host) || {}) };
}

function onKey(e) {
  if (!st.open) return;
  if (e.key === 'Escape') {
    if (st.query) {
      input.value = '';
      st.query = '';
      window.wall.islandPin(false);
      return showTab();
    }
    return close();
  }
  if ((e.ctrlKey || e.metaKey) && /^[1-7]$/.test(e.key)) return pickTab(TABS[Number(e.key) - 1][0]);
  view?.key?.(e);
}

// ---------------------------------------------------------------- small pieces

function ago(t) {
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (s < 45) return 'Just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(t).toLocaleDateString([], { day: 'numeric', month: 'short' });
}
const clock = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const minutes = (m) => (m == null ? '' : clock(new Date().setHours(0, m, 0, 0)));

// a thin ring gauge
function ring(v, tone = '') {
  const c = 2 * Math.PI * 22;
  const f = Math.max(0, Math.min(1, v || 0));
  return `<svg class="i-ring ${tone}" viewBox="0 0 54 54"><circle cx="27" cy="27" r="22" class="r-bg"/><circle cx="27" cy="27" r="22" class="r-fg" stroke-dasharray="${(c * f).toFixed(1)} ${c.toFixed(1)}"/></svg>`;
}

function spark(values) {
  if (values.length < 2) return '';
  const w = 150;
  const h = 34;
  const pts = values.map((v, i) => `${((i / (values.length - 1)) * w).toFixed(1)},${(h - Math.max(0, Math.min(1, v)) * (h - 3) - 1.5).toFixed(1)}`);
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><path class="s-area" d="M0,${h} L${pts.join(' L')} L${w},${h} Z"/><path class="s-line" d="M${pts.join(' L')}"/></svg>`;
}

// a slider whose fill follows its value (iOS style)
const fill = (inp) => inp.style.setProperty('--p', `${((inp.value - inp.min) / (inp.max - inp.min)) * 100}%`);

// ---------------------------------------------------------------- the views

const VIEWS = {
  // ------------------------------------------------ Controls
  controls(el) {
    const tile = (k, icon, label) =>
      `<button class="tile" data-ctl="${k}"><span class="tile-ic">${ico(icon)}</span><span class="tile-t"><b>${label}</b><small data-k="${k}-sub"></small></span></button>`;
    const slider = (k, icon, label) =>
      `<div class="sl-row" data-k="${k}-row"><span class="sl-l">${label}</span><label class="sl"><button class="sl-ic" data-k="${k}-ic" tabindex="-1">${ico(icon)}</button><input type="range" min="0" max="100" data-sl="${k}" /></label></div>`;
    el.innerHTML = `
      <div class="v-ctl">
        <div class="ctl-grid">
          ${tile('wifi', 'wifi', 'Wi-Fi')}
          ${tile('bluetooth', 'bluetooth', 'Bluetooth')}
          ${tile('dark', 'moon', 'Dark mode')}
          ${tile('taskbar', 'taskbar', 'Hide taskbar')}
          ${tile('motion', 'sparkle', 'Animations')}
          ${tile('screenshot', 'shot', 'Screenshot')}
        </div>
        <div class="ctl-side">
          ${slider('volume', 'speaker', 'Sound')}
          ${slider('brightness', 'sun', 'Display')}
          ${slider('blur', 'drop', 'Wallpaper blur')}
          <div class="i-np" data-k="np"></div>
        </div>
      </div>`;
    const $ = (s) => el.querySelector(s);
    let sys = {};
    const on = (k, v, sub) => {
      $(`[data-ctl="${k}"]`).classList.toggle('on', !!v);
      if (sub != null) $(`[data-k="${k}-sub"]`).textContent = sub;
    };
    const paint = () => {
      const w = sys.wifi;
      on('wifi', w?.connected, !w ? '' : !w.available ? 'No adapter' : w.connected ? w.ssid : 'Off');
      on('bluetooth', false, 'Devices');
      on('dark', sys.dark, sys.dark ? 'On' : 'Off');
      on('taskbar', sys.taskbarHidden, sys.taskbarHidden ? 'Hidden' : 'Shown');
      on('motion', cfg.motion !== false, cfg.motion !== false ? 'On' : 'Off');
      on('screenshot', false, 'Area or screen');
      const vol = $('[data-sl="volume"]');
      if (sys.volume && document.activeElement !== vol) vol.value = sys.volume.level;
      $('[data-k="volume-ic"]').innerHTML = ico(sys.volume?.muted ? 'muted' : 'speaker');
      $('[data-k="brightness-row"]').hidden = sys.brightness == null;
      const br = $('[data-sl="brightness"]');
      if (sys.brightness != null && document.activeElement !== br) br.value = sys.brightness;
      const bl = $('[data-sl="blur"]');
      if (document.activeElement !== bl) bl.value = cfg.wallBlur || 0;
      el.querySelectorAll('[data-sl]').forEach(fill);
    };
    const media = () => {
      const m = st.media;
      const np = $('[data-k="np"]');
      np.hidden = !m.active;
      if (!m.active) return;
      np.innerHTML = `
        <span class="np-art">${m.art ? `<img src="${esc(m.art)}" alt="" />` : ico('note')}</span>
        <span class="np-t"><b>${esc(m.title || 'Playing')}</b><small>${esc(m.artist || m.appName || '')}</small></span>
        <span class="np-b">
          <button data-media="prev" title="Previous">${ico('prev')}</button>
          <button data-media="toggle" class="np-play" title="Play or pause">${ico(m.playing ? 'pause' : 'play')}</button>
          <button data-media="next" title="Next">${ico('next')}</button>
        </span>`;
    };
    const load = () => window.wall.sysState().then((s) => ((sys = { ...sys, ...(s || {}) }), paint()));
    load();
    media();
    const timer = setInterval(load, 3000);
    let brT = null;
    let blT = null;
    el.addEventListener('input', (e) => {
      const k = e.target.dataset.sl;
      if (!k) return;
      const v = Number(e.target.value);
      fill(e.target);
      if (k === 'volume') window.wall.sysSet('volume', v);
      else if (k === 'brightness') {
        clearTimeout(brT);
        brT = setTimeout(() => window.wall.sysSet('brightness', v), 120);
      } else if (k === 'blur') {
        cfg.wallBlur = v;
        clearTimeout(blT);
        blT = setTimeout(save, 60);
      }
    });
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.media) return window.wall.mediaCmd(b.dataset.media);
      if (b.dataset.k === 'volume-ic') {
        const v = await window.wall.sysSet('mute', !sys.volume?.muted);
        if (v) sys.volume = v;
        return paint();
      }
      const k = b.dataset.ctl;
      if (k === 'dark' || k === 'taskbar') {
        const key = k === 'dark' ? 'dark' : 'taskbarHidden';
        sys[key] = !sys[key];
        paint(); // flip now, confirm when the system answers
        sys[key] = await window.wall.sysSet(k, sys[key]);
        paint();
      } else if (k === 'motion') {
        cfg.motion = cfg.motion === false;
        paint();
        save();
      } else if (k === 'screenshot') {
        close();
        setTimeout(() => window.wall.action('screenshot'), 300); // out of the way first
      } else if (k) {
        close();
        window.wall.action(k);
      }
    });
    return { stop: () => clearInterval(timer), media, config: paint };
  },

  // ------------------------------------------------ Today
  today(el) {
    const now = new Date();
    el.innerHTML = `
      <div class="v-today">
        <div class="i-card td-date">
          <small>${now.toLocaleDateString([], { weekday: 'long' })}</small>
          <b>${now.getDate()}</b>
          <span>${now.toLocaleDateString([], { month: 'long', year: 'numeric' })}</span>
          <div class="td-timer" data-k="timer"></div>
          <div class="td-wx" data-k="wx"></div>
        </div>
        <div class="i-card td-cal">${month(now)}</div>
        <div class="i-card td-next">
          <h4>Up next</h4>
          <div data-k="next" class="td-list"></div>
        </div>
      </div>`;
    const $ = (s) => el.querySelector(s);
    window.wall.weather?.().then((w) => {
      if (!w?.ok) return ($('[data-k="wx"]').innerHTML = '<small class="muted">Set a city for the weather</small>');
      $('[data-k="wx"]').innerHTML = `
        <div class="wx-now">${weatherIcon(w.kind, w.isDay)}<b>${w.temp}°</b><span>${esc(w.label || '')}<small>${esc(w.city || '')} · H ${w.high}° L ${w.low}°</small></span></div>
        <div class="wx-sun"><span>${ico('sunrise')}${minutes(w.sunrise)}</span><span>${ico('sunset')}${minutes(w.sunset)}</span></div>`;
    });
    const paintNext = async () => {
      const { reminders = [] } = (await window.wall.islandToday?.()) || {};
      const todo = firstTodo();
      const items = (todo?.items || []).map((it, i) => ({ ...it, i })).slice(0, 6);
      const rows = [
        ...reminders.map((r) => `<div class="td-row"><span class="td-time">${clock(r.at)}</span><span>${esc(r.text)}</span></div>`),
        ...items.map(
          (it) => `<button class="td-row td-todo${it.done ? ' done' : ''}" data-todo="${it.i}"><span class="td-check">${it.done ? ico('check') : ''}</span><span>${esc(it.text)}</span></button>`,
        ),
      ];
      $('[data-k="next"]').innerHTML = rows.length ? rows.join('') : '<div class="td-empty">Nothing planned. Enjoy it.</div>';
    };
    paintNext();
    const paintTimer = () => {
      const left = timer.left();
      $('[data-k="timer"]').innerHTML = left
        ? `<div class="tm-run">${ico('timer')}<b>${timer.text(left)}</b><button data-tm="cancel">Cancel</button></div>`
        : `<div class="tm-set"><span>${ico('timer')}Timer</span>${[1, 5, 10, 25].map((m) => `<button data-tm="${m}">${m}m</button>`).join('')}</div>`;
    };
    paintTimer();
    el.addEventListener('click', (e) => {
      const tm = e.target.closest('[data-tm]');
      if (tm) {
        if (tm.dataset.tm === 'cancel') timer.cancel();
        else timer.start(Number(tm.dataset.tm));
        return paintTimer();
      }
      const b = e.target.closest('[data-todo]');
      if (!b) return;
      const todo = firstTodo();
      const it = todo?.items?.[Number(b.dataset.todo)];
      if (!it) return;
      it.done = !it.done;
      save();
      paintNext();
    });
    return { config: paintNext, timer: paintTimer };
  },

  // ------------------------------------------------ Stats
  stats(el) {
    const card = (k, icon, label) =>
      `<div class="i-card st-card" data-st="${k}"><div class="st-top"><span class="st-ic">${ico(icon)}</span><span class="st-l">${label}</span></div><div class="st-mid"><span class="st-ring" data-k="${k}-ring"></span><b data-k="${k}-v">–</b></div><small data-k="${k}-sub"></small><span class="st-spark" data-k="${k}-spark"></span></div>`;
    el.innerHTML = `<div class="v-stats">${card('cpu', 'cpu', 'Processor')}${card('mem', 'memory', 'Memory')}${card('bat', 'battery', 'Battery')}${card('wall', 'gauge', 'Wallpaper')}</div>`;
    const $ = (s) => el.querySelector(s);
    const hist = { cpu: [], mem: [] };
    const set = (k, v, text, sub, tone = '') => {
      $(`[data-k="${k}-ring"]`).innerHTML = ring(v, tone);
      $(`[data-k="${k}-v"]`).textContent = text;
      $(`[data-k="${k}-sub"]`).textContent = sub;
    };
    const tick = async () => {
      const [sys, pw, wall] = await Promise.all([window.wall.system?.().catch(() => null), window.wall.power?.().catch(() => null), window.wall.wallStats?.().catch(() => null)]);
      if (!el.isConnected) return;
      if (sys) {
        for (const k of ['cpu', 'mem']) {
          hist[k].push(sys[k] || 0);
          if (hist[k].length > 40) hist[k].shift();
          $(`[data-k="${k}-spark"]`).innerHTML = spark(hist[k]);
        }
        set('cpu', sys.cpu, pct(sys.cpu), sys.cpu > 0.8 ? 'Busy' : sys.cpu > 0.4 ? 'Working' : 'Calm', sys.cpu > 0.8 ? 'hot' : '');
        set('mem', sys.mem, pct(sys.mem), 'In use', sys.mem > 0.9 ? 'hot' : '');
      }
      if (pw?.hasBattery) set('bat', pw.level, pct(pw.level), pw.charging ? 'Charging' : pw.ac ? 'Plugged in' : 'On battery', pw.level < 0.2 && !pw.ac ? 'hot' : 'ok');
      else set('bat', 1, 'AC', 'No battery');
      const gl = wall?.gl;
      if (gl) set('wall', gl.share || 0, `${gl.fps} fps`, `${gl.full}% sharp · ${(gl.share || 0) < 0.01 ? 'under 1' : Math.round(gl.share * 100)}% GPU`);
      else set('wall', 0, wall ? 'Still' : '–', wall ? 'Using no GPU' : 'Not reporting');
    };
    tick();
    const t = setInterval(tick, 1500);
    return { stop: () => clearInterval(t) };
  },

  // ------------------------------------------------ Clipboard
  clipboard(el) {
    el.innerHTML = `
      <div class="v-clip">
        <div class="clip-side">
          <div class="clip-list" data-k="list"></div>
          <div class="clip-foot"><button data-k="pause"></button><button data-k="clear">Clear all</button></div>
        </div>
        <div class="clip-view i-card" data-k="view"></div>
      </div>`;
    const $ = (s) => el.querySelector(s);
    let all = [];
    let sel = 0;
    let confirmClear = 0;
    const shown = () => {
      const q = st.query.trim().toLowerCase();
      return q ? all.filter((c) => (c.text || '').toLowerCase().includes(q) || (q === 'image' && c.kind === 'image')) : all;
    };
    const kindIcon = (c) => (c.kind === 'image' && c.thumb ? `<img src="${c.thumb}" alt="" />` : ico(c.kind === 'link' ? 'link' : c.kind === 'image' ? 'image' : 'text'));
    const label = (c) => (c.kind === 'image' ? `Image · ${c.w}×${c.h}` : esc(c.text.replace(/\s+/g, ' ').slice(0, 90)));
    const paint = () => {
      const list = shown();
      sel = Math.max(0, Math.min(sel, list.length - 1));
      $('[data-k="pause"]').textContent = cfg.clipHistory === false ? 'Resume history' : 'Pause history';
      $('[data-k="clear"]').textContent = confirmClear > Date.now() ? 'Clear everything?' : 'Clear all';
      if (!list.length) {
        $('[data-k="list"]').innerHTML = '';
        $('[data-k="view"]').innerHTML = `<div class="i-empty">${ico('clip', 'big')}<b>${all.length ? 'No matches' : cfg.clipHistory === false ? 'History is paused' : 'Things you copy show up here'}</b><small>Kept in memory only. Never saved to disk.</small></div>`;
        return;
      }
      $('[data-k="list"]').innerHTML = list
        .map(
          (c, i) => `<button class="clip-row${i === sel ? ' on' : ''}" data-i="${i}"><span class="clip-ic">${kindIcon(c)}</span><span class="clip-t"><b>${label(c)}</b><small>${ago(c.at)}</small></span></button>`,
        )
        .join('');
      const c = list[sel];
      const preview = c.kind === 'image' ? `<div class="clip-img"><img src="${c.thumb}" alt="" /></div>` : `<div class="clip-text${c.kind === 'link' ? ' link' : ''}">${esc(c.text)}</div>`;
      $('[data-k="view"]').innerHTML = `
        ${preview}
        <dl class="clip-meta">
          <div><dt>Type</dt><dd>${c.kind === 'image' ? 'Image' : c.kind === 'link' ? 'Link' : 'Text'}</dd></div>
          <div><dt>${c.kind === 'image' ? 'Size' : 'Length'}</dt><dd>${c.kind === 'image' ? `${c.w} × ${c.h}` : `${c.chars.toLocaleString()} characters`}</dd></div>
          <div><dt>Copied</dt><dd>${ago(c.at)}</dd></div>
        </dl>
        <div class="clip-act">
          <button class="btn primary" data-act="copy"${c.pasteable ? '' : ' disabled title="Only the 10 most recent images can be copied again"'}>${ico('copy')}Copy</button>
          <button class="btn" data-act="remove">${ico('trash')}Delete</button>
        </div>`;
      $('.clip-row.on')?.scrollIntoView({ block: 'nearest' });
    };
    const load = () => window.wall.clipList().then((l) => ((all = l || []), paint()));
    const copy = async () => {
      const c = shown()[sel];
      if (!c || !(await window.wall.clipCopy(c.id))) return;
      const b = $('[data-act="copy"]');
      if (b) b.innerHTML = `${ico('check')}Copied`;
      setTimeout(load, 900);
    };
    load();
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.i) {
        sel = Number(b.dataset.i);
        return paint();
      }
      if (b.dataset.act === 'copy') return copy();
      if (b.dataset.act === 'remove') {
        const c = shown()[sel];
        if (c) await window.wall.clipRemove(c.id);
        return load();
      }
      if (b.dataset.k === 'pause') {
        cfg.clipHistory = cfg.clipHistory === false;
        save();
        return paint();
      }
      if (b.dataset.k === 'clear') {
        if (confirmClear > Date.now()) {
          confirmClear = 0;
          await window.wall.clipClear();
          return load();
        }
        confirmClear = Date.now() + 3000;
        paint();
        setTimeout(paint, 3100);
      }
    });
    el.addEventListener('dblclick', (e) => e.target.closest('.clip-row') && copy());
    return {
      refresh: paint,
      config: paint,
      clip: load,
      key(e) {
        const n = shown().length;
        if (e.key === 'ArrowDown') (sel = Math.min(n - 1, sel + 1)), paint(), e.preventDefault();
        else if (e.key === 'ArrowUp') (sel = Math.max(0, sel - 1)), paint(), e.preventDefault();
        else if (e.key === 'Enter') copy();
      },
    };
  },

  // ------------------------------------------------ Apps
  apps(el) {
    el.innerHTML = '<div class="v-apps" data-k="grid"><div class="muted">Loading…</div></div>';
    window.wall.dockApps?.().then((apps) => {
      if (!el.isConnected) return;
      el.querySelector('[data-k="grid"]').innerHTML = (apps || [])
        .map(
          (a, i) =>
            `<button class="app" data-i="${i}" title="${esc(a.name)}"><span class="app-ic">${a.icon ? `<img src="${a.icon}" alt="" />` : `<span class="app-letter">${esc((a.name || '?').trim()[0].toUpperCase())}</span>`}</span><span class="app-n">${esc(a.name)}</span></button>`,
        )
        .join('');
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-i]');
        if (!b) return;
        close();
        window.wall.action('launch', apps[Number(b.dataset.i)].target);
      });
    });
    return {};
  },

  // ------------------------------------------------ Search (typing in any other tab)
  search(el) {
    el.innerHTML = '<div class="v-search" data-k="list"></div>';
    let results = [];
    let sel = 0;
    let seq = 0;
    const KIND = { app: 'apps', setting: 'controls', file: 'text', folder: 'apps', repo: 'text', web: 'search', calc: 'gauge', action: 'image' };
    const paint = () => {
      const list = el.querySelector('[data-k="list"]');
      if (!results.length) return (list.innerHTML = '<div class="i-empty"><b>No results</b><small>Try another word</small></div>');
      list.innerHTML = results
        .map(
          (r, i) =>
            `<button class="res${i === sel ? ' on' : ''}" data-i="${i}"><span class="res-ic" data-icon="${i}">${ico(KIND[r.kind] || 'search')}</span><span class="res-t"><b>${esc(r.title)}</b><small>${esc(r.subtitle || '')}</small></span>${i === sel ? '<kbd>↵</kbd>' : ''}</button>`,
        )
        .join('');
    };
    const go = (r) => {
      if (!r) return;
      close();
      window.wall.spotOpen(r, false);
    };
    const run = async () => {
      const my = ++seq;
      const r = await window.wall.spotSearch(st.query);
      if (my !== seq || !el.isConnected) return;
      results = (r || []).slice(0, 7);
      sel = 0;
      paint();
      const urls = await window.wall.spotIcons?.(results).catch(() => null);
      if (my !== seq || !urls) return;
      urls.forEach((u, i) => {
        const slot = el.querySelector(`[data-icon="${i}"]`);
        if (slot && u) slot.innerHTML = `<img src="${u}" alt="" />`;
      });
    };
    run();
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-i]');
      if (b) go(results[Number(b.dataset.i)]);
    });
    return {
      refresh: run,
      key(e) {
        if (e.key === 'ArrowDown') (sel = Math.min(results.length - 1, sel + 1)), paint(), e.preventDefault();
        else if (e.key === 'ArrowUp') (sel = Math.max(0, sel - 1)), paint(), e.preventDefault();
        else if (e.key === 'Enter') go(results[sel]);
      },
    };
  },

  // ------------------------------------------------ Wallpaper: a cover-flow of every wallpaper
  wallpaper(el) {
    const packs = info.packs || [];
    let pack = 'all';
    try {
      pack = localStorage.getItem('island-pack') || 'all';
    } catch {}
    if (pack !== 'all' && !packs.some((p) => p.id === pack)) pack = 'all';
    const night = cfg.appearance === 'dark' ? 1 : cfg.appearance === 'light' ? 0 : new Date().getHours() >= 19 || new Date().getHours() < 6 ? 1 : 0;
    const packName = (id) => packs.find((p) => p.id === id)?.name || '';
    let list = [];
    let at = 0;
    let cards = [];
    const filled = new Set();

    const listFor = () => {
      const q = st.query.trim().toLowerCase();
      return (info.walls || []).filter((w) => (pack === 'all' || w.pack === pack) && (!q || `${w.name} ${packName(w.pack)}`.toLowerCase().includes(q)));
    };
    const draw = () => {
      list = listFor();
      at = Math.max(0, list.findIndex((w) => w.id === cfg.wall));
      filled.clear();
      el.innerHTML = `
        <div class="v-wall">
          <div class="wl-packs">
            <button data-pack="all" class="${pack === 'all' ? 'on' : ''}">All<small>${(info.walls || []).length}</small></button>
            ${packs.map((p) => `<button data-pack="${p.id}" class="${pack === p.id ? 'on' : ''}">${esc(p.name)}</button>`).join('')}
          </div>
          <div class="wl-stage"><div class="wl-flow" data-k="flow">${list.map((w, i) => `<button class="wl-card" data-i="${i}"><i class="wl-img"></i></button>`).join('')}</div></div>
          <div class="wl-meta"><span><b data-k="name"></b><small data-k="pack"></small></span><button class="btn primary" data-k="set"></button></div>
        </div>`;
      cards = [...el.querySelectorAll('.wl-card')];
      if (!list.length) el.querySelector('.wl-stage').innerHTML = '<div class="i-empty"><b>No wallpapers match</b></div>';
      layout();
      el.querySelector('.wl-packs .on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
    };
    // the centre card faces you; its neighbours turn away into the distance
    const layout = () => {
      cards.forEach((c, i) => {
        const d = i - at;
        const a = Math.abs(d);
        const s = Math.sign(d);
        const x = a === 0 ? 0 : s * (178 + (a - 1) * 92);
        const z = a === 0 ? 40 : -110 - (a - 1) * 70;
        const r = a === 0 ? 0 : -s * 52;
        c.style.transform = `translateX(${x}px) translateZ(${z}px) rotateY(${r}deg)`;
        c.style.zIndex = String(50 - a);
        c.style.opacity = a > 3 ? '0' : a === 3 ? '0.35' : '1';
        c.style.pointerEvents = a > 3 ? 'none' : 'auto';
        c.classList.toggle('mid', a === 0);
        c.classList.toggle('now', list[i].id === cfg.wall);
        if (a <= 4 && !filled.has(i)) {
          filled.add(i);
          fillThumb(c.querySelector('.wl-img'), list[i], cfg, night);
        }
      });
      const w = list[at];
      if (!w) return;
      el.querySelector('[data-k="name"]').textContent = w.name;
      el.querySelector('[data-k="pack"]').textContent = packName(w.pack);
      const set = el.querySelector('[data-k="set"]');
      const current = w.id === cfg.wall;
      set.innerHTML = current ? `${ico('check')}Current` : 'Set wallpaper';
      set.disabled = current;
    };
    const move = (n) => {
      const next = Math.max(0, Math.min(list.length - 1, at + n));
      if (next === at) return;
      at = next;
      layout();
    };
    const apply = () => {
      const w = list[at];
      if (!w || w.id === cfg.wall) return;
      cfg.wall = w.id;
      if (w.skin) cfg.theme = w.skin;
      save();
      layout();
    };
    draw();
    let wheelAt = 0;
    el.addEventListener(
      'wheel',
      (e) => {
        if (!e.target.closest('.wl-stage')) return;
        e.preventDefault();
        const now = performance.now();
        if (now - wheelAt < 110) return;
        const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        if (Math.abs(d) < 4) return;
        wheelAt = now;
        move(d > 0 ? 1 : -1);
      },
      { passive: false },
    );
    el.addEventListener('click', (e) => {
      const p = e.target.closest('[data-pack]');
      if (p) {
        pack = p.dataset.pack;
        try {
          localStorage.setItem('island-pack', pack);
        } catch {}
        return draw();
      }
      const c = e.target.closest('.wl-card');
      if (c) {
        const i = Number(c.dataset.i);
        return i === at ? apply() : ((at = i), layout());
      }
      if (e.target.closest('[data-k="set"]')) apply();
    });
    return {
      refresh: draw,
      config: layout,
      key(e) {
        if (e.key === 'ArrowRight') move(1), e.preventDefault();
        else if (e.key === 'ArrowLeft') move(-1), e.preventDefault();
        else if (e.key === 'Enter') apply();
      },
    };
  },

  // ------------------------------------------------ Power
  power(el) {
    const BIG = [
      ['lock', 'lock', 'Lock'],
      ['sleep', 'sleep', 'Sleep'],
      ['restart', 'restart', 'Restart'],
      ['shutdown', 'power', 'Shut down'],
    ];
    const ASK = { restart: 'Restart now?', shutdown: 'Shut down now?', quit: 'Quit Mirage?' };
    el.innerHTML = `
      <div class="v-power">
        <div class="pw-row">${BIG.map(([k, i, l]) => `<button class="pw" data-pw="${k}"><span class="pw-ic">${ico(i)}</span><span class="pw-l" data-k="${k}-l">${l}</span></button>`).join('')}</div>
        <div class="pw-foot"><span data-k="info"></span><button class="btn ghost" data-pw="quit">${ico('quit')}<span data-k="quit-l">Quit Mirage</span></button></div>
      </div>`;
    const $ = (s) => el.querySelector(s);
    let asking = '';
    let askT = null;
    const reset = () => {
      asking = '';
      el.querySelectorAll('[data-pw]').forEach((b) => b.classList.remove('ask'));
      for (const [k, , l] of BIG) $(`[data-k="${k}-l"]`).textContent = l;
      $('[data-k="quit-l"]').textContent = 'Quit Mirage';
      window.wall.islandPin(false);
    };
    window.wall.power?.().then((p) => {
      if (!el.isConnected) return;
      $('[data-k="info"]').textContent = p?.hasBattery ? `Battery ${pct(p.level)}${p.charging ? ' · charging' : p.ac ? ' · plugged in' : ''}` : 'Plugged in';
    });
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-pw]');
      if (!b) return;
      const k = b.dataset.pw;
      // the ones that end your session ask once, so a stray click can't
      if (ASK[k] && asking !== k) {
        reset();
        asking = k;
        b.classList.add('ask');
        $(`[data-k="${k}-l"]`).textContent = ASK[k];
        window.wall.islandPin(true);
        clearTimeout(askT);
        askT = setTimeout(reset, 3500);
        return;
      }
      clearTimeout(askT);
      reset();
      window.wall.powerAct(k);
    });
    return { stop: () => (clearTimeout(askT), window.wall.islandPin(false)) };
  },
};

// the to-do widget with something in it (a theme layout can add an empty one first)
function firstTodo() {
  const all = cfg.widgets.filter((w) => w.type === 'todo');
  return all.find((w) => w.items?.length) || all[0];
}

// a small month grid with today marked
function month(d) {
  const first = new Date(d.getFullYear(), d.getMonth(), 1);
  const days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const lead = first.getDay();
  const names = [...Array(7)].map((_, i) => new Date(2024, 0, 7 + i).toLocaleDateString([], { weekday: 'narrow' }));
  let cells = '';
  for (let i = 0; i < lead; i++) cells += '<span></span>';
  for (let n = 1; n <= days; n++) cells += `<span class="${n === d.getDate() ? 'is-today' : ''}">${n}</span>`;
  return `<div class="cal-h">${d.toLocaleDateString([], { month: 'long' })}</div><div class="cal-g">${names.map((n) => `<em>${n}</em>`).join('')}${cells}</div>`;
}
