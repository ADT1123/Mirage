# Mirage: project context

Everything you need to understand, run, change and release this project, in one place. Read it top to
bottom once, then use the section headings to find things. It describes the code as it is, including
the rough edges (see [Known gaps](#14-known-gaps)).

---

## 1. What Mirage is

Mirage is a **live desktop wallpaper that works like a home screen**. It sits behind your desktop icons
on **Windows 10/11** and **Linux** (GNOME and KDE) and shows:

- **89 wallpapers in 10 packs**, most of them live WebGL 3D that react to the mouse (koi pond, ink in
  water, chrome blobs, dunes, the real Earth and Moon, a synthwave drive, and more).
- **Widgets** drawn straight on the wallpaper: clock (8 styles), sticky notes, to-dos, weather, GitHub
  contribution graph, calendar, countdown, quote, Gita verse, system stats, Smart Stack, Now Playing,
  photos, memories, stocks, a dock.
- A **Dynamic Island** (a MacBook-style notch, top centre, above other windows) with controls, today, stats,
  clipboard history, apps, a cover-flow wallpaper picker and power options. It replaces the old menu bar, which
  comes back if the island is switched off (`island: false`).
- **Spotlight-style search**, a **Control Center**, a visual **editor** (drag, resize, restyle), a
  full-screen **Now Playing** view, **Weekly Wrapped**, and an optional **local AI** assistant
  (Ollama; nothing leaves the PC).
- A command line, `mirage` (the name is set in `brand.json` and may change), for everything the UI can do.
- Self-updating from GitHub, one-code **shareable setups**, and one-line installers.

There is no app window. It becomes the desktop. Two goals shape most decisions: it must **look finished**
and it must **stay light** on any laptop.

| | |
|---|---|
| Repo | https://github.com/ADT1123/Mirage-by-BBC (branch `main`) |
| License | MIT |
| Runtime | Electron 45, Node 22+ (the CLI and installers need Node 22 or newer) |
| Languages | Plain JavaScript. CommonJS (`.cjs`) in `src/main` and `src/shared`, ES modules in `src/renderer` and `cli`. No build step, no TypeScript, no bundler |
| Dependencies | `electron`, `koffi` (Win32 calls), `ink` + `react` (the CLI's interactive shell), `world-atlas`, and self-hosted `@fontsource` fonts. Keep it that way: no new dependency unless there is no reasonable way around it |
| Settings | `~/.mirage/` (`config.json`, `app.log`, song history, screen time) |
| Local control port | `127.0.0.1:47391` |
| Version | `package.json` and `release.json` (kept in sync by `npm run release`) |

---

## 2. Repository map

```
brand.json            name, CLI command, folder slug, tagline: the one-file rename (see §12)
release.json          release notes users see in the update notice (see §9)
package.json          scripts, deps, the `bin` entry for the CLI

src/
  main/               Electron main process: windows, system features, IPC, updates
    main.cjs            the app: boot, wallpaper windows, tray, hotkeys, control server, stats, updates wiring
    interact.cjs        the reusable popup window, popup sizes, the `sys:action` switchboard
    ipc.cjs             config / app-info / data IPC handlers
    preload.cjs         the ONLY bridge to the renderer: everything is on `window.wall.*`
    desktop.cjs         Windows: pins a window behind the icons (WorkerW / Progman, via koffi)
    native.cjs          Windows: Win32 + Core Audio via koffi; delegates to linux.cjs on Linux
    linux.cjs           Linux: audio, wifi, brightness, dark mode, power, MPRIS media, autostart, launcher
    exe-brand.cjs       gives the running program Mirage's name (Windows .exe resources / Linux hard link)
    updater.cjs         git-based updates and release-notes parsing
    spotlight.cjs       the search index and actions
    media.cjs/.ps1, audio.ps1, lyrics.cjs   Now Playing, volume, lyrics
    weather.cjs, feeds.cjs, stocks.cjs, github.cjs, git.cjs, memories.cjs   data sources
    ai.cjs, wrapped.cjs, activity.cjs, reminders.cjs, system.cjs, planetmaps.cjs
  renderer/           One HTML page, five modes (see §4)
    index.html          #scene, #backdrop, #stage, #chrome + a strict CSP
    js/app.js           the entry point and orchestrator
    js/widgets.js       every widget's render() / tick()
    js/widgetform.js    the "customize widget" panel (shared by editor and popup)
    js/editor.js        edit mode (Rearrange)
    js/popup.js         every popup view (Control Center, Settings, Update, Welcome, ...)
    js/welcome.js       the first-run wizard
    js/wallpicker.js    the wallpaper grid and its live thumbnails
    js/gl/              the WebGL wallpaper engine (see §5)
    js/scenes.js, sky.js, ambient.js, live.js, player.js, spotlight.js, icons.js, ...
    styles/             base, themes, appearance, editor, live (popups + widgets), packs
  shared/             plain data and logic used by main, renderer-adjacent code and the CLI
    config.cjs          defaults, load/save/update, paths, WALL_HOME / WALL_PORT
    packs.cjs           the wallpaper catalogue (packs and walls)
    themes.cjs          the 9 widget styles
    widgets.cjs         widget types, defaults, `make`, per-theme preset layouts
    share.cjs           export/import of a whole setup
    organize.cjs, brand.cjs

cli/                  the `mirage` command
  main.mjs            entry: help, one-shot commands, or the interactive shell
  commands.mjs        the command registry (the bulk of the CLI)
  settings.mjs        one table of every user-facing setting
  control.mjs         start/stop and talking to the running app over HTTP
  ui.mjs, mark.mjs, logo.mjs, fuzzy.mjs   the Ink shell, the terminal logo, "did you mean"

scripts/
  install.ps1 / install.sh   one-command installers
  release.cjs                writes the next release entry
  make-icon.cjs              builds every logo file from assets/logo-source.png
  rename.cjs                 renames the whole project
  icons.cjs, pixel-font.cjs  asset generators
  snapshot.cjs               local screenshot tool (gitignored, see §13)

docs/SETUP-WINDOWS.md, docs/SETUP-LINUX.md   user-facing setup guides
assets/               logo, tray icon, planet maps (2k), picker thumbnails, the pixel font
.github/              CI, CODEOWNERS, dependabot, PR template
```

---

## 3. Core ideas to hold in your head

- **Wallpaper vs theme vs pack.** A **wallpaper** (`wall`, in `packs.cjs`) is what is drawn behind everything.
  A **theme** (`theme`, in `themes.cjs`) is the *widget style*: fonts, cards, colours. Choosing a wallpaper
  also sets a matching theme (`wall.skin`). A **pack** is a group of wallpapers.
- **Config is the single source of truth.** Everything the user can change is a key in `config.json`.
  The renderer, the CLI and the popups all read and write the same file; the main process watches it and
  pushes `config:changed` to every window.
- **The renderer never touches the OS.** Windows are sandboxed (`app.enableSandbox()`) and use Electron's default
  context isolation; the page can only call what `preload.cjs` exposes. Anything privileged is an IPC call into the main process.
- **Platform code is split by file, not by `if`.** Windows-only code lives in `desktop.cjs`/`native.cjs`
  (guarded); Linux equivalents live in `linux.cjs`. A missing Linux tool turns a feature off rather than
  throwing.
- **Light by construction.** Wallpapers idle at a low frame rate, speed up only after input, and are
  resolution-scaled against a GPU time budget (§5).

---

## 4. How it runs

### Processes and windows

`main.cjs` is the whole app. On boot it registers IPC, builds one **wallpaper window per display**, a
tray icon, global hotkeys, autostart, and a tiny **HTTP control server**. These windows exist:

| Window | Query `?mode=` | Notes |
|---|---|---|
| Wallpaper (one per display) | `wallpaper` | Frameless, behind the icons. `primary=1` on the main display and `primary=0` on the others; only the primary one runs polling, live widget data, stats and the update pill |
| Editor | `edit` | Full-screen overlay for dragging and styling widgets (`Alt+W`) |
| Popup | `popup` | **One reusable window** for every panel. `popup.js` renders the requested view; sizes are in `SIZES` in `interact.cjs` |
| Spotlight | `spotlight` | Kept warm and hidden so it opens instantly |
| Player | `player` | Full-screen Now Playing, created on first use |
| Island | `island` | The Dynamic Island (see below). One fixed transparent window, top centre of the main display |

`app.js` reads `?mode=` and behaves accordingly. Popups and Spotlight skip the scene entirely.

### Putting a window behind the icons

- **Windows** (`desktop.cjs`): reparents the window into the desktop's `WorkerW` (classic) or becomes a layered
  child of `Progman` (Windows 11 24H2 "raised desktop"), via `koffi`. A watchdog reattaches after Explorer restarts.
- **Linux**: `type: 'desktop'` window, run through **X11/XWayland** (`--ozone-platform=x11`) so GNOME and KDE honour
  the desktop window type, including on Wayland sessions.

### The popup handshake (important)

Electron's `did-finish-load` means the HTML arrived, not that the page's modules have run. `popup.js` calls
`window.wall.popupMounted()` when it is genuinely listening; only then does main send the first view. (Skipping
this once produced a blank first-run window.) After rendering, `popup.js` calls `popupReady()` so main reveals the
window at the measured size.

### The Dynamic Island

`main/island.cjs` owns the window; `renderer/js/island.js` + `styles/island.css` draw it.

- **Never blocks clicks while closed.** The window is a fixed 840×470 transparent rectangle that ignores the mouse
  until the island opens. Hover is detected in the main process by polling the cursor (~15 Hz near the top of the
  screen, 4 Hz elsewhere), not by the page, because forwarded mouse events don't work on Linux. The pointer must rest
  on the notch for 140 ms (passing by doesn't open it) and leave the open panel for 380 ms to close it.
- **The page reports its shape** (`island:shape`) so hit-testing matches what is drawn: idle notch, wider for music
  or charging.
- **Part of the desktop, under every app.** The window is not always-on-top. On Windows `desktop.sinkToDesktop()`
  places it directly above the desktop's icon host, so any app window that reaches the top of the screen covers it.
  It is sunk again on show, on close, and on every `checkHidden()` tick (1.5 s). Hover only opens it where the
  desktop is under the pointer (`native.pointer().overDesktop`), and only while open does it `moveTop()` so the whole
  panel shows. On Linux it is a `type: 'desktop'` window, which the window manager keeps below app windows.
- **Full-screen:** `checkHidden()` in `main.cjs` (Windows) hides it during a full-screen app (`coveredMonitor().full`)
  so it does no work.
- **Live activities** (closed notch, most important first): a banner (new song, timer done, reminder; 372×86, passes
  on its own), the volume bar (main polls `native.getVolume()`), charging, music, the timer. With music playing, a
  running timer moves into a separate bubble beside the notch. Growing uses an overshooting spring; content blurs in.
  The timer persists in the page's localStorage and ends with a chime and a system notification (`island:notify`).
- **Always visible:** a hairline `drop-shadow` follows the notch's silhouette (ears included) so it shows on dark
  wallpapers even with nothing going on.
- **Clipboard history** is in memory only, never on disk, capped at 40 items (10 full images). On Windows it reads
  the clipboard only when `GetClipboardSequenceNumber` changes. Copies marked private by password managers are skipped.
- **Power:** lock, sleep (`SetSuspendState` directly, so it sleeps rather than hibernates), restart and shut down
  (`shutdown.exe` / `systemctl`). Restart, shut down and quit ask once before acting.
- Tabs: Controls, Today, Stats, Clipboard, Apps, Wallpaper, Power. Typing searches the PC (Spotlight's index), except
  in Clipboard and Wallpaper, where it filters. Each tab draws into its own container, so a late async answer for a
  previous tab can't land in the current one.

**Electron 45's clipboard is asynchronous** and W3C-style: `readText()` returns a promise, `readImage` /
`writeImage` / `availableFormats` are gone, and images go through `clipboard.read()` / `write()` with
`ClipboardItem` + PNG `Blob`s. Code written for the old synchronous API fails silently.

### Wallpaper crossfade

Every wallpaper mounts into its own `.sc-layer` inside `#scene`. `swapScene()` in `app.js` mounts the new one above,
waits for its first frame (engine wallpapers set `canvas.wallStats`), fades it in over ~0.9 s, then destroys the old.

### The local control server

`startControlServer()` in `main.cjs` serves JSON on `127.0.0.1:47391` for the CLI. Every request must carry the
header `x-wall: 1` **and** a localhost `Host`, which stops web pages from reaching it. Routes include `/status`,
`/edit`, `/spotlight`, `/update-check`, `/update-apply`, `/reload`, `/taskbar-*`, `/quit`. `/status` also returns
the live wallpaper stats (`wall`). Routes beginning `/debug` exist **only** when started with `WALL_DEBUG=1`
(screenshot a window, click an element, dump state).

### Security posture

Every window is sandboxed, cannot open windows or navigate away from `file://`, and has a strict CSP. Links open
in the user's browser. No accounts or keys. See `SECURITY.md` for the list of network calls (weather, quotes,
stocks, lyrics, etc.). Untrusted input (an imported setup code, release notes from git) is validated against
allow-lists before use.

### Single instance

`app.requestSingleInstanceLock()`: starting a second copy asks the first one to open its editor.

---

## 5. The wallpaper engine (`src/renderer/js/gl`)

A **WebGL1 full-screen shader engine** (`engine.js`). Each wallpaper is a fragment shader (mostly ray-marched or
analytic) plus a few uniforms.

- **Where scenes live:** `shaders.js` (glass, chrome, clay, dunes, aurora, neon, silk, dots, gradient),
  `sc-liquid.js` (blobs, bubble, koi, ink), `sc-galaxy.js`, `sc-mood.js` (lava), `astro.js` (Sun, planets,
  Moon, Earth, Earthrise, using real texture maps), `earth.js`, `emoji.js`, and `fluid.js` (a real
  stable-fluids ink simulation on half-float render targets, falling back to a procedural shader).
- **Uniforms:** `uRes`, `uTime`, `uMouse`, `uNight`, `uA/uB/uC` (colours), `uQ` (quality), `uEnv`, `uTap`,
  `uPtr` (cursor position + velocity).
- **Quality tiers** (`TIERS` in `engine.js`): `still` (no GPU at all: a still picture), `low`, `balanced`, `high`.
  `tierOf()` picks one from `wallQuality`, GPU type, and power state. A GPU is `dedicated`, `integrated` or
  `none` (software WebGL).
- **Frame pacing:** a `setTimeout` + `requestAnimationFrame` scheduler. Scenes idle at a low rate (`FPS` /
  `IDLE` tables: roughly 20-30 fps, planets 6-15) and boost to **60 fps for 2 s** after a mouse move or click.
  The timer sleeps between frames instead of waking every refresh.
- **Adaptive resolution:** the GPU timer query (`EXT_disjoint_timer_query`) measures each frame. Each tier has a
  `load` (share of GPU time: low 6 %, balanced 12 %, high 18 %); resolution steps up when under budget and down
  when over, never while the camera or mouse is moving. Per-scene `SHARE`, `FLOOR` and `RES` tables tune it.
- **Cheap tricks everywhere:** a bounding-sphere early-out (`bound()`), sky early-outs in terrain marches, an
  exact-integer hash `PRE` (float hashes seam at large coordinates), cached thumbnails.
- **Wallpaper blur:** CSS `filter: blur()` on `#scene`/`#backdrop`, and the engine renders at lower resolution
  while blurred.
- **Live stats:** each frame the engine fills `canvas.wallStats` (fps, tier, GPU ms, share, resolution %).
  `app.js` forwards it every 2 s to main (`wall:report`); Control Center and `/status` read it back (`wall:stats`).

### Battery behaviour

`applyPerf()` in `app.js` sets `data-perf` on `<html>`: `full`, `saver`, or `low`. On `perf: auto`, a weak device or
being unplugged gives `saver` (drops a quality tier). Unplugged **at or below 20 %** gives `low`, which `tierOf()`
turns into `still` (no animation). `perf: full` opts out of both. Power state comes from `native.powerStatus()`
(Windows) or `/sys/class/power_supply` (Linux).

---

## 6. The renderer (`app.js` and friends)

`app.js` owns a `store` (git, weather, system, battery, media, update, ...) and a `cfg`. The loop is:
**poll data → `render()` widgets from `cfg` + `store` → `tick()` every second to update live parts** (clock hands,
stacks). Widgets are keyed so only changed ones re-render.

- **Widgets** (`widgets.js`): each has `render(w, ctx)` returning HTML and optionally `tick(el, w, ctx)`. Sizing is a
  CSS transform driven by `--s`, which is why anything the editor adds to a widget divides by `--s` to stay a
  constant on-screen size.
- **Per-widget style keys:** `style, tint, accent, textColor, font, weight, corners, opacity, shadow, scale, shape`,
  plus widget-specific options (clock: `variant, textAlign, zero, seconds, ampm, showDate, showGreeting`).
  The customize panel is `widgetform.js`; its `OPTIONS` table drives the Options tab.
- **Editor** (`editor.js`): hover toolbar, resize handle, guides, undo/redo, panels for wallpapers/widgets/settings.
  Every change is `app.commit(fn)`, so undo works per step.
- **Popups** (`popup.js`): a `render` table maps view names to functions: `control`, `settings`, `wallpapers`, `widget`,
  `calendar`, `weather`, `wrapped`, `chat`, `update`, `welcome`, ... Add a view by adding a function, a `SIZES`
  entry in `interact.cjs`, and an `action` case.
- **Photo background:** `cfg.background` shows an image in `#backdrop`; with `bgMotion` it drifts slowly (CSS
  animation on `transform`) and leans toward the pointer (`translate`, set from `--bg-x/--bg-y` by `watchTilt()`).
  They use separate properties on purpose so the drift stays on the compositor.

### First run

On boot, if `cfg.onboarded` is false, `main.cjs` opens the **welcome** popup after ~2.5 s: pick a look, pick
widgets, name and city, quality. `welcome.js` renders it; `popup.js` applies the result (wallpaper, theme, kept
widgets, name, city, `wallQuality`) and sets `onboarded`. An older on-wallpaper how-to hint also exists and is
cleared when `onboarded` flips.

---

## 7. Config and data

Defaults live in `src/shared/config.cjs` (`defaults()`); read that file for every key and its meaning. Highlights:

`theme`, `wall`, `wallCustom` (user-made Color and Emoji wallpapers), `appearance` (`sun | auto | light | dark`),
`accent`, `wallBlur` (0-100), `wallQuality`, `perf`, `gpu`, `motion`, `season`, `pet`, `weatherFx`, `background`,
`dim`, `bgMotion`, `name`, `city`, `github`, `repos`, `hotkey`, `autostart`, `onboarded`, `ai.model`, `widgets[]`.

Environment variables for development and testing:

| Variable | Effect |
|---|---|
| `WALL_HOME` | Use another settings folder (isolates tests from the real `~/.mirage`) |
| `WALL_PORT` | Use another control port |
| `WALL_DEBUG=1` | Enable the `/debug-*` routes and verbose renderer logging |
| `WALL_NO_GPU=1` | Disable hardware acceleration |

---

## 8. The CLI (`mirage`)

`package.json` `bin` points at `cli/main.mjs`; the command name comes from `brand.json`.

- `mirage` alone opens the **interactive shell** (Ink/React). `mirage <command> ...` runs one command. `mirage help` is
  grouped: Start & stop, Wallpapers & packs, Widgets, Settings, Share setups, Extras, Updates, Troubleshooting.
- **`commands.mjs`** is a registry: each command has `name`, `group`, `desc`, an example, aliases and `run()`.
  Every change goes through `change()` → `config.update(...)`, so a running app picks it up live.
- **Theme, pack and wallpaper lists are generated** from `themes.cjs` / `packs.cjs` / `widgets.cjs`, never hardcoded.
  Names match fuzzily with "did you mean" (`fuzzy.mjs`).
- **`settings.mjs`** is one table of user-facing settings (group, label, validation, parse, arrow-key stepping),
  used by `mirage settings`, `mirage set <key> <value>`, and the shell's settings menu.
- **`control.mjs`** starts the app (detached, output to `~/.mirage/app.log`) and waits up to ~30 s for it to
  answer; if it fails it prints the tail of the log. It checks for a missing Electron binary first (§11).
- **Sharing:** `mirage export` / `mirage import <code | file>` (see §10).
- The terminal logo is `cli/logo.mjs` (generated pixel grid) drawn by `cli/mark.mjs`; it is skipped when colour is
  unavailable.

---

## 9. Updates and releases

**How a copy updates (`updater.cjs`):** only for installs made with `git clone`. It runs `git fetch` 45 s after
start, every 5 minutes, and 15 s after the PC wakes from sleep. If `HEAD..@{u}` has commits, the wallpaper shows
a small **"Update ready"** pill (✕ hides it until the next push) and a system notification. **Install** does
`git pull --ff-only`, reruns `npm install` if `package*.json` changed, and relaunches. It refuses if the user
changed files (it quietly resets `package-lock.json`, which `npm install` often rewrites).

**What users read comes from `release.json`, never from commit messages.** The file is a list, newest first:

```json
{ "releases": [ { "version": "1.2.1", "date": "2026-11-01",
                  "title": "Short headline", "notes": ["one", "two"] } ] }
```

- The updater compares `release.json` at `@{u}` against `HEAD` and shows the entries newer than what is installed
  (so skipping a version still shows what it brought). The popup also has **See all releases**.
- If a push has no new entry, the headline is worked out from **which files changed** (for example "Wallpaper
  improvements and more"), never from commit text.
- **Publish a release:** `npm run release -- "Headline" "note" "note"` (one line; `--patch | --minor | --major`,
  `--version x.y.z`, `--list`). It writes `release.json` and bumps `package.json`. Headlines over 70 characters
  are rejected. A stray `\` or backtick (a shell line-continuation) is dropped with a warning.
- Then commit and push both files. Git-clone users see it within ~5 minutes.
- **Windows installer:** also tag the commit, `git tag v1.2.2 && git push origin v1.2.2`. The tag must equal
  `package.json`'s version. `.github/workflows/release.yml` builds `Mirage-Setup-1.2.2.exe` and publishes a GitHub
  release with it (plus `latest.yml` and a blockmap, which the updater needs). `npm run dist` builds the same
  installer locally into `dist/` without publishing.

**How an installed copy updates (same file, `packaged()` branch):** `app.isPackaged` is true, so `updater.cjs` uses
`electron-updater` instead of git. `check()` asks GitHub Releases for a newer version, then reads `release.json` at that
version's tag for the notes (so the same release-notes rules apply). `behind` counts versions announced, so the pill's
✕ still means "hide until the next one". **Update now** downloads the installer (SHA-512 checked against `latest.yml`),
returns `{ ok, restarting: true }` and runs `quitAndInstall(true, true)`; the setup runs quietly and starts the new
version. `main.cjs` skips its own `app.relaunch()` when `restarting` is set. No release published yet counts as up to date.

---

## 10. Shareable setups (`src/shared/share.cjs`)

`mirage export` produces `MIRAGE1-<base64url(deflate(json))>`; `mirage import` applies one.

- **Shared (an allow-list):** look settings (wallpaper, theme, appearance, accent, blur, quality, motion, clock24,
  season, ...) and every widget's type, position, size and style keys.
- **Never shared:** name, city, GitHub, repos, dock (local app paths), background image path, hotkeys, autostart,
  AI model, and every widget's *content* (note text, to-dos, quotes, countdowns, stocks, photos). Widgets still
  travel, arriving empty in the same place with the same style.
- **Imports are untrusted data:** unknown keys are rejected, values are validated and clamped, wallpaper/theme/
  widget ids must exist, and size limits apply (12,000 characters, 192 KB inflated, 60 widgets).
- `mirage export --show` prints exactly what would be shared. `--look-only` and `--widgets-only` on import.

---

## 11. Install and platform specifics

### Installers

- Windows: `irm https://raw.githubusercontent.com/ADT1123/Mirage-by-BBC/main/scripts/install.ps1 | iex`
- Linux: `curl -fsSL https://raw.githubusercontent.com/ADT1123/Mirage-by-BBC/main/scripts/install.sh | bash`

They check Git and Node 22+ (**they never install either for you**: they print where to get them and stop), clone or
`git pull` into `~/Mirage-by-BBC`, `npm install`, download Electron, `npm link`, and start Mirage. Raw GitHub files
are cached for about 5 minutes after a push. The `.ps1` is PowerShell 5.1 compatible and never `exit`s inside
`iex` (that would close the user's window).

### The Windows installer (`npm run dist`)

`package.json`'s `build` block configures electron-builder: a one-click, per-user NSIS installer (no admin prompt, no
desktop shortcut, runs Mirage after install), `asar: false` (the `.ps1` helpers and `koffi` must stay real files),
`npmRebuild: false`. electron-builder is **not** a dependency: `npm run dist` runs it through a pinned `npx`, so
git-clone installs stay light. It requires `electron` to be a **devDependency**, which it now is. `electron-updater` is a
runtime dependency, loaded only when packaged. `build/installer.nsh` removes the "Start with Windows" Run entry on
uninstall. `registerApp()` in `main.cjs` writes the Start-menu shortcut differently when packaged (the exe is the app, not
Electron opening a folder). `exe-brand.cjs` is only used by the CLI; the installed `Mirage.exe` is already branded.
The installer is **unsigned**, so SmartScreen warns on first run; see §14.

### Electron downloads lazily (a real trap)

Electron 45 **no longer fetches its binary during `npm install`**: the first `require('electron')` downloads about
100 MB. So `npm install` can finish in a second having downloaded nothing. The installers now run
`node -e "require('electron')"` as an explicit step, and `mirage start` announces a missing binary before the blocking
download. If a start fails, the CLI prints the end of `app.log`; a log mentioning the sandbox on Linux also points to
the fix in the Linux guide.

### Naming the running program (not "Electron")

`app.setName`, `setAppUserModelId('com.mirage.app')`, and a Start-menu shortcut carrying that id (Windows) give
notifications Mirage's name and logo.

- **Windows:** `exe-brand.cjs` copies `electron.exe` to `Mirage.exe` beside it and writes the logo and version info
  into the copy's resources (a hand-written PE resource parser plus `UpdateResource`). The CLI launches that. Rebuilt
  only when Electron or the logo changes.
- **Linux:** the kernel names a process after the file that was run, so a **hard link** called `Mirage` next to
  Electron's binary is enough. It runs `--version` once to prove the link works and otherwise falls back to Electron's
  binary. The launcher entry (`~/.local/share/applications/mirage.desktop`) and autostart entry carry the logo and
  `StartupWMClass=Mirage`; Chromium is started with `--class=Mirage`.
- Anything that fails here falls back to Electron's own binary. It is cosmetic and must never stop startup.

### Per-OS feature code

| Feature | Windows | Linux |
|---|---|---|
| Behind the icons | `desktop.cjs` (koffi) | `type: 'desktop'` over XWayland |
| Audio, wifi, brightness, dark mode, power | `native.cjs` (Win32, Core Audio) | `linux.cjs` (`wpctl`/`pactl`, `nmcli`, `gsettings`, `powerprofilesctl`) |
| Now Playing | `media.ps1` (system media session) | MPRIS over D-Bus (`gdbus`) |
| Autostart | login item | `~/.config/autostart/mirage.desktop` |
| System shortcuts | app's own global hotkeys | `mirage shortcuts` registers GNOME custom shortcuts (Wayland) |
| "Taskbar" tile / command | auto-hides the taskbar | hides the Ubuntu Dock |

`mirage doctor` reports which Linux features work on a given machine.

---

## 12. Branding and assets

- **`brand.json`** holds name, CLI command, slug (settings folder name) and tagline. `npm run rename -- "Name" command`
  updates it and `package.json`, and copies existing settings across. Text mentions of the command in docs and
  the CLI are plain strings, so a rename also needs a find-and-replace there.
- **Logo:** the source art is `assets/logo-source.png` (black mark on white, with the wordmark). `npm run icon`
  (`scripts/make-icon.cjs`, run under Electron) cuts out the mark and writes `icon.png`, `icon.ico`, `tray.png`,
  `tray@2x.png`, the README `logo.png` / `logo-dark.png`, and `cli/logo.mjs` (a hand-drawn terminal version, since
  a straight downscale loses the water lines).
- **Fonts** are self-hosted from `@fontsource`; the pixel font is built by `scripts/pixel-font.cjs`.
- **Planet maps:** 2k maps ship in `assets/planets`; 8k versions are downloaded once on demand from Wikimedia Commons.
  Credit: Solar System Scope, CC BY 4.0.

---

## 13. Testing and CI

There are **no automated tests**. CI (`.github/workflows/check.yml`) runs on PRs and pushes to `main`:
`node --check` on every `.cjs`/`.mjs`/renderer file, and `npm audit --omit=dev --audit-level=high`.

Everything else is checked by running it:

- **Render wallpapers and UI headlessly:** run a small Electron script that loads `src/renderer/index.html`
  (query `mode=wallpaper|edit|popup`, `demo=1` for sample data) and calls `webContents.capturePage()`.
  `scripts/snapshot.cjs` does this for themes but is **gitignored** (local only).
- **Gotchas:** unset `ELECTRON_RUN_AS_NODE` (VS Code's terminal sets it and makes Electron behave as plain Node);
  hidden windows are treated as occluded and stop painting, so disable `CalculateNativeWinOcclusion` or show the window;
  point `WALL_HOME` at a temp folder so tests never touch real settings.
- **Test a running copy:** start with `WALL_DEBUG=1` and use `/debug-shot?win=popup`, `/debug-click?sel=...`,
  `/debug-popup-click?sel=...`, `/debug-state`.
- **Measure performance:** read `canvas.wallStats` / `canvas.gpuMs` (or `GET /status` → `wall`) rather than guessing.
- **Test updater logic** in a throwaway `git clone` that is deliberately behind `origin`, never in the working repo.

---

## 14. Known gaps

Honest list, so nobody rediscovers these:

- **Linux is largely untested by the maintainer.** One friend's laptop failed on first start: Electron downloaded but the
  app never answered the control port. The root cause was not captured; the CLI now prints the log tail so the next
  failure explains itself.
- **README and `package.json` still say "17 themes".** The code has **9 widget styles** (`themes.cjs`).
- **`SECURITY.md`'s network list** does not mention the Electron binary download.
- **A stray `image.png`** in the repo root duplicates `assets/logo-source.png`.
- `scripts/snapshot.cjs` mentions `npm run snapshot` but no such script exists in `package.json`.
- **The Dynamic Island is untested on Linux.** Cursor polling via `screen.getCursorScreenPoint()` may not see the
  pointer over native Wayland windows, and the maximized/full-screen detection is Windows-only.
- **Two first-run mechanisms** exist (the old on-wallpaper hint and the new wizard); both key off `onboarded`.
- **A ZIP download of the source still cannot update itself.** Windows users should use the installer; Linux users still need
  Node and Git (no AppImage yet).
- **The Windows installer is unsigned.** SmartScreen shows "Windows protected your PC" until the exe is signed with a code
  signing certificate (set `CSC_LINK` / `CSC_KEY_PASSWORD` in the release workflow; electron-builder signs automatically).
- **The installed app has no `mirage` command.** The CLI needs Node; a packaged build could run it with
  `ELECTRON_RUN_AS_NODE=1`, but `cli/control.mjs` and a PATH entry are not wired for that yet.
- **The installer's update and install steps were only checked in pieces** (the packaged app runs and reaches GitHub
  Releases), not through a full install on a clean PC and an update from a real published release.
- **Integrated GPUs:** Dunes and Earthrise settle at roughly 45-60 % resolution on Intel graphics (by design: the GPU
  share is capped).
- Old installs from before the update pill existed check only every 3 hours and show no pill; they must update once by hand.

---

## 15. Conventions

- **Code:** plain JavaScript, no build step, match the code around your change. Comments explain *why*, not *what*, and
  stay short. One focused change per pull request. `CONTRIBUTING.md` asks for changes to go through reviewed pull requests with the CI check passing.
- **Design rules (these have been asked for repeatedly):**
  - **No small coloured status dots** (a pulsing green "live" dot, a state dot beside a label). Convey state with the
    wording, or with the colour of an element already there (a bar fill, a button).
  - Update titles are **professional and written for users**: `release.json`, never commit text.
  - Keep UI light and uncluttered; if an icon only repeats the label next to it, remove it.
- **Privacy:** never put personal details (emails, real names, local file paths) in code, docs or commit messages.
  User data stays in `~/.mirage`.
- **Line endings:** Windows checkouts use CRLF; keep a file's existing line endings when editing.
- **Shell snippets in docs:** PowerShell and bash differ (`&&`, line continuation is a backtick vs a backslash, `$env:`
  vs `$HOME`). Give each its own block.

---

## 16. Recipes

**Add a wallpaper.** Add an entry to `packs.cjs` (`id`, `pack`, `name`, `kind: 'shader'`, `shader`, `skin`, colours `A/B/C`).
If it needs a new shader, add it in `gl/shaders.js` or an `sc-*.js` file and register its frame rate and resolution
(`FPS`/`IDLE` and `FLOOR`/`SHARE` in `engine.js`, `RES` in `shaders.js`, or the scene's `META`). Thumbnails render live
and cache themselves (Astronomy ships ready-made ones in `assets/thumbs`). Check it at `low`, `balanced` and `high`.

**Add a widget.** Entry in `shared/widgets.cjs`; `render` (and `tick`) in `renderer/js/widgets.js`; options in
`widgetform.js` `OPTIONS`; an icon in `icons.js`; and, if it has content or visual options, add it to the allow-lists in
`shared/share.cjs` so it exports correctly (content fields go in the strip-list).

**Add a setting.** Default and comment in `config.cjs`; UI in `popup.js` (Settings); a row in `cli/settings.mjs`; if it is
part of the *look*, the allow-list in `share.cjs`. Default-true booleans toggle with `cfg[k] === false` in the settings
click handler.

**Add a CLI command.** An entry in the `commands.mjs` registry with `group`, `desc`, an example and aliases; write
through `change()`.

**Add a popup view.** A function in `popup.js` plus its entry in the `render` table, a size in `SIZES` in `interact.cjs`,
and a `case` in the `action` switch. Call `fit()` after content changes.

**Ship a release.** `npm run release -- "Headline" "note" ...`, commit `release.json` and `package.json` with your changes,
push. Users see the notice within about 5 minutes.

**Add a platform feature.** Put the Windows implementation in `native.cjs`, the Linux one in `linux.cjs`, and have the
feature degrade to "off" when a tool is missing.
