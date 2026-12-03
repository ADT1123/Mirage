// The Dynamic Island: a MacBook-style notch at the top centre of the main screen. It belongs to the
// desktop: it sits just above the wallpaper and under every app window, so whatever window reaches
// the top of the screen covers it. Closed, it is a small black shape that widens for music or
// charging; rest the pointer on it and it opens into a panel (controls, today, stats, clipboard,
// apps, wallpapers, power).
//
// The window is a fixed transparent rectangle that ignores the mouse while the island is closed,
// so it never blocks what is underneath. Hover is worked out here by watching the cursor, which is
// cheap and also works where forwarded mouse events don't (Linux), rather than by the page.

const path = require('path');
const { BrowserWindow, screen, clipboard, nativeImage, ipcMain, ClipboardItem, Notification } = require('electron');
const { execFile } = require('child_process');
const native = require('./native.cjs');
const desktop = require('./desktop.cjs');

const WIN32 = process.platform === 'win32';

const PAGE = path.join(__dirname, '..', 'renderer', 'index.html');
const ICON = path.join(__dirname, '..', '..', 'assets', process.platform === 'win32' ? 'icon.ico' : 'icon.png');
const W = 840; // room for the open island plus its shadow
const H = 470;
const OPEN_AFTER = 140; // ms the pointer rests on the notch before it opens (passing by doesn't count)
const CLOSE_AFTER = 380; // ms outside the open island before it closes
const PAD = 14; // forgiving edge around the open shape

let win = null;
let hooks = {};
let open = false;
let pinned = false;
let shapes = { closed: { w: 200, h: 32 }, open: { w: 760, h: 410 } };
let cover = { slim: false, hidden: false };
let pollTimer = null;
let restingSince = 0;
let outsideSince = 0;

const alive = () => win && !win.isDestroyed();
const send = (ch, data) => alive() && win.webContents.send(ch, data);

function placement() {
  const d = screen.getPrimaryDisplay().bounds;
  return { x: Math.round(d.x + (d.width - W) / 2), y: d.y, width: W, height: H };
}

// is the cursor over the shape (centred, hanging from the top edge)?
function over(pt, s, pad = 0) {
  const b = win.getBounds();
  const left = b.x + (b.width - s.w) / 2 - pad;
  return pt.x >= left && pt.x <= left + s.w + pad * 2 && pt.y >= b.y && pt.y <= b.y + s.h + pad;
}

// back under the app windows, just above the desktop
function sink() {
  if (alive() && !open && win.isVisible()) desktop.sinkToDesktop(win);
}

// Can you actually see the notch where the pointer is? Not when an app window covers that spot;
// resting the pointer on that window's title bar must not pop the island up over it. The island
// itself ignores the mouse while closed, so the window found under the pointer is what is beneath
// it: the desktop means the notch is showing there.
function visibleAt() {
  if (!WIN32) return true; // the window manager keeps it under app windows; nothing more to ask
  const p = native.pointer();
  return !p || p.overDesktop || p.root === desktop.hwndOf(win);
}

function setOpen(v) {
  if (open === v || !alive()) return;
  open = v;
  restingSince = 0;
  outsideSince = 0;
  win.setIgnoreMouseEvents(!v);
  if (v) {
    if (WIN32) win.moveTop(); // open, the panel reaches further down; keep all of it in front
  } else {
    pinned = false;
    if (win.isFocused()) win.blur(); // hand the keyboard back to whatever you were using
    if (WIN32) desktop.sinkToDesktop(win);
  }
  send('island:state', { open: v, ...cover });
}

// ~15 times a second near the top of the screen, a few times a second elsewhere
function poll() {
  pollTimer = null;
  if (!alive()) return;
  const pt = screen.getCursorScreenPoint();
  const b = win.getBounds();
  const near = pt.y < b.y + H + 40 && pt.x > b.x - 60 && pt.x < b.x + W + 60;
  const now = Date.now();
  if (win.isVisible()) {
    if (!open) {
      if (over(pt, shapes.closed, 2)) {
        restingSince ||= now;
        if (now - restingSince >= OPEN_AFTER) {
          if (visibleAt()) setOpen(true);
          else restingSince = now; // covered: ask again shortly, in case the window moves away
        }
      } else restingSince = 0;
    } else if (over(pt, shapes.open, PAD) || pinned) outsideSince = 0;
    else {
      outsideSince ||= now;
      if (now - outsideSince >= CLOSE_AFTER) setOpen(false);
    }
  }
  pollTimer = setTimeout(poll, near || open ? 66 : 250);
}

function create(h = {}) {
  hooks = h;
  if (alive()) return win;
  win = new BrowserWindow({
    ...placement(),
    icon: ICON,
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: false, // under app windows, not over them
    // Linux: a desktop window, which the window manager keeps below every app window
    ...(WIN32 ? {} : { type: 'desktop' }),
    hasShadow: false,
    thickFrame: false,
    backgroundColor: '#00000000',
    title: 'Island',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), backgroundThrottling: false },
  });
  win.setVisibleOnAllWorkspaces?.(true);
  win.setIgnoreMouseEvents(true);
  win.webContents.on('console-message', (e) => {
    if (e.level === 'error' || e.level === 'warning') console.error(`[island] ${e.message}`);
  });
  win.loadFile(PAGE, { query: { mode: 'island' } });
  win.once('ready-to-show', () => {
    if (cover.hidden) return;
    win.showInactive();
    sink();
  });
  win.on('blur', () => {
    // clicked away while the pointer is elsewhere: close rather than hang open
    if (open && !pinned && !over(screen.getCursorScreenPoint(), shapes.open, PAD)) setOpen(false);
  });
  win.on('closed', () => {
    win = null;
    open = false;
  });
  poll();
  startClipboard();
  watchVolume();
  return win;
}

function destroy() {
  clearTimeout(pollTimer);
  pollTimer = null;
  stopClipboard();
  clearInterval(volTimer);
  volTimer = null;
  lastVol = null;
  if (alive()) win.destroy();
  win = null;
  open = false;
}

// displays changed: stay centred on the main screen
function reposition() {
  if (alive()) win.setBounds(placement());
}

// From the full-screen check in main.cjs (every 1.5 s). App windows already cover the notch, so a
// maximized one needs nothing; a full-screen one (video, game) hides it so it does no work at all.
// Each check also puts the island back under the app windows in case anything lifted it.
function setCover({ full }) {
  const next = { slim: false, hidden: !!full };
  if (next.hidden === cover.hidden) return sink();
  cover = next;
  if (!alive()) return;
  if (cover.hidden) {
    setOpen(false);
    win.hide();
  } else if (!win.isVisible()) {
    win.showInactive();
    sink();
  }
  send('island:state', { open, ...cover });
}

// ---------------------------------------------------------------- live activities from the system

// Volume keys show a level bar in the notch, the way a phone does. Windows reads the master volume
// in microseconds, so a quick poll is fine there; on Linux reading it means running a command.
let volTimer = null;
let lastVol = null;
function watchVolume() {
  if (volTimer) return;
  volTimer = setInterval(() => {
    if (!alive() || open || !win.isVisible()) return;
    const v = native.getVolume();
    if (!v) return;
    const key = `${v.level}|${v.muted}`;
    if (lastVol != null && key !== lastVol) send('island:hud', { kind: 'volume', level: v.level, muted: v.muted });
    lastVol = key;
  }, process.platform === 'win32' ? 350 : 2000);
  volTimer.unref?.();
}

// a moment worth showing: a reminder firing, a timer ending (main.cjs and the page call this)
function alert(a) {
  send('island:alert', a);
}

// ---------------------------------------------------------------- clipboard history
// Kept in memory only, never written to disk, cleared when Mirage quits. Copies that password
// managers mark as private are skipped.

const MAX_CLIPS = 40;
const KEEP_IMAGES = 10; // full images kept for pasting back; older ones keep only a preview
let clips = [];
let clipId = 0;
let clipTimer = null;
let lastSeq = null;

function hash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i += Math.max(1, Math.floor(str.length / 4000))) h = (h * 31 + str.charCodeAt(i)) | 0;
  return `${str.length}:${h}`;
}

// Electron's clipboard is asynchronous and W3C-style (read() returns ClipboardItems, images arrive as
// PNG blobs). Copies that password managers mark private are skipped.
async function isPrivate() {
  for (const f of ['ExcludeClipboardContentFromMonitorProcessing', 'Clipboard Viewer Ignore']) {
    try {
      if (await clipboard.has(f)) return true;
    } catch {}
  }
  return false;
}

let capturing = false;
async function capture() {
  if (capturing || (hooks.clipboardOn && !hooks.clipboardOn())) return;
  capturing = true;
  try {
    if (await isPrivate()) return;
    const items = await clipboard.read();
    const types = items.flatMap((i) => i.types);
    if (types.includes('text/plain')) {
      const text = await clipboard.readText();
      if (!text || !text.trim()) return;
      const t = text.length > 20000 ? text.slice(0, 20000) : text;
      return remember({ kind: /^https?:\/\/\S+$/.test(t.trim()) ? 'link' : 'text', text: t, sig: `t:${hash(t)}` });
    }
    const item = items.find((i) => i.types.includes('image/png'));
    if (!item) return;
    const png = Buffer.from(await (await item.getType('image/png')).arrayBuffer());
    const image = nativeImage.createFromBuffer(png);
    if (image.isEmpty()) return;
    const size = image.getSize();
    const thumb = image.resize({ width: Math.min(420, size.width) }).toDataURL();
    remember({ kind: 'image', png, thumb, w: size.width, h: size.height, sig: `i:${size.width}x${size.height}:${hash(thumb)}` });
  } catch (e) {
    console.warn('[island] clipboard:', e.message);
  } finally {
    capturing = false;
  }
}

function remember(item) {
  const old = clips.findIndex((c) => c.sig === item.sig);
  if (old === 0) return; // the newest already
  if (old > 0) item = { ...clips.splice(old, 1)[0], at: Date.now() };
  else item = { ...item, id: ++clipId, at: Date.now() };
  clips.unshift(item);
  clips = clips.slice(0, MAX_CLIPS);
  let images = 0;
  for (const c of clips) if (c.kind === 'image' && c.png && ++images > KEEP_IMAGES) c.png = null;
  send('clip:changed');
}

// Windows tells us cheaply when anything was copied; elsewhere compare what is there now
let lastLinux = '';
async function checkClipboard() {
  try {
    const seq = native.clipboardSequence();
    if (seq != null) {
      if (seq !== lastSeq) {
        const first = lastSeq == null;
        lastSeq = seq;
        if (!first) await capture();
      }
      return;
    }
    const items = await clipboard.read();
    const sig = `${items.flatMap((i) => i.types).join()}|${(await clipboard.readText()).slice(0, 4000)}`;
    if (sig !== lastLinux) {
      const first = !lastLinux;
      lastLinux = sig;
      if (!first) await capture();
    }
  } catch {}
}

function startClipboard() {
  if (clipTimer) return;
  clipTimer = setInterval(checkClipboard, process.platform === 'win32' ? 700 : 1500);
  clipTimer.unref?.();
  checkClipboard();
}

function stopClipboard() {
  clearInterval(clipTimer);
  clipTimer = null;
  clips = [];
}

const clipView = (c) => ({
  id: c.id,
  kind: c.kind,
  text: c.text ? c.text.slice(0, 4000) : '',
  chars: c.text ? c.text.length : 0,
  thumb: c.thumb || null,
  w: c.w || 0,
  h: c.h || 0,
  pasteable: c.kind !== 'image' || !!c.png,
  at: c.at,
});

async function copyClip(id) {
  const c = clips.find((x) => x.id === id);
  if (!c) return false;
  if (c.kind === 'image') {
    if (!c.png) return false;
    await clipboard.write([new ClipboardItem({ 'image/png': new Blob([c.png], { type: 'image/png' }) })]);
  } else await clipboard.writeText(c.text);
  return true;
}

// ---------------------------------------------------------------- power

function run(cmd, args) {
  return new Promise((resolve) => execFile(cmd, args, { windowsHide: true }, (err) => resolve(!err)));
}

async function power(act) {
  setOpen(false);
  const win32 = process.platform === 'win32';
  switch (act) {
    case 'lock':
      return native.lock();
    case 'sleep':
      // give the island a moment to close so it isn't caught mid-animation on wake
      await new Promise((r) => setTimeout(r, 350));
      return win32 ? native.sleep() : run('systemctl', ['suspend']);
    case 'restart':
      return win32 ? run('shutdown.exe', ['/r', '/t', '0']) : run('systemctl', ['reboot']);
    case 'shutdown':
      return win32 ? run('shutdown.exe', ['/s', '/t', '0']) : run('systemctl', ['poweroff']);
    case 'quit':
      return hooks.quit?.();
    default:
      return false;
  }
}

// ---------------------------------------------------------------- IPC

function register() {
  ipcMain.handle('island:shape', (_e, s) => {
    if (s && s.w > 0 && s.h > 0) shapes[s.open ? 'open' : 'closed'] = { w: Math.round(s.w), h: Math.round(s.h) };
    return true;
  });
  ipcMain.handle('island:close', () => (setOpen(false), true));
  ipcMain.handle('island:pin', (_e, v) => ((pinned = !!v), true));
  ipcMain.handle('island:state', () => ({ open, ...cover }));
  ipcMain.handle('island:today', () => ({ reminders: hooks.reminders?.() || [] }));
  ipcMain.handle('clip:list', () => clips.map(clipView));
  ipcMain.handle('clip:copy', (_e, id) => copyClip(Number(id)));
  ipcMain.handle('clip:remove', (_e, id) => {
    clips = clips.filter((c) => c.id !== Number(id));
    return true;
  });
  ipcMain.handle('clip:clear', () => {
    clips = [];
    return true;
  });
  ipcMain.handle('power:act', (_e, act) => power(String(act)));
  ipcMain.handle('island:notify', (_e, n) => {
    if (Notification.isSupported() && n?.title) new Notification({ title: String(n.title), body: String(n.body || ''), icon: ICON }).show();
    return true;
  });
}

module.exports = { create, destroy, reposition, setCover, register, setOpen, alert, pin: (v) => (pinned = !!v), window: () => (alive() ? win : null) };
