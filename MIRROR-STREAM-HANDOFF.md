# Handoff: Mirror panel, Low-latency stream (Moonlight)

Date: 2026-12-13
Spec: `C:\Users\baibh\tv-launcher-work\CEL-STREAM-BUILD-SPEC.md`
Repo: `C:\Users\baibh\tv-launcher-work\cel-launcher` (GitHub: just-me-having-fun/cel-home)

## Status

- Code done and tested in a headless browser (no Tizen, and a fake Tizen).
- **Not tested on the TV yet.**
- **Not committed.** `src/js/screens/home.js` also has older uncommitted changes from other work.
- **No version bump.** `src/config.xml` is unchanged.

## What it does

The Mirror panel asks "How do you want to connect?" with three rows:

1. **Low-latency stream** (Best ›): new
2. **Windows · built-in**: same Miracast guide as before
3. **macOS · built-in**: same AirPlay guide as before

The stream row opens a panel inside the same Mirror overlay. CEL only detects and
launches Moonlight. It never installs anything and never streams anything itself.

| State | Status line | Steps | Actions |
|---|---|---|---|
| First check not finished | Checking for Moonlight… | install steps | Done |
| Moonlight installed | Moonlight is installed. | installed steps | Open Moonlight, Done |
| Not installed / no Tizen | Moonlight isn’t installed yet. | install steps (Apps2Samsung) | Done |
| Launch failed | Couldn’t open Moonlight. Open it from Apps. | installed steps | Open Moonlight, Done |

Back key: stream → list, guide → list, list → close Mirror.
Done in the stream panel → list. Done in the Windows/macOS guides still closes Mirror (unchanged).

## Files changed

- `src/index.html`: new prompt copy, stream row first, renamed built-in rows, and a hidden
  `.mirror__stream` block after `.mirror__guide`. The Open row starts hidden.
- `src/js/screens/mirror.js`: rewritten around the old code. Adds:
  - `mode`: `'pick' | 'guide' | 'stream'`
  - `showStream()`, `paintStream()`, `detectMoonlight()`, `matchMoonlight()`, `launchMoonlight()`
  - nav zone `mirror.stream` on `.mirror__stream-actions`
  - The guide elements are now looked up inside `.mirror__guide`, so they can't collide with the
    stream block that reuses `.mirror__os`, `.mirror__steps` and `.mirror__done`.
- `docs/MIRROR-STREAM.md` (new): user setup guide covering Moonlight on the TV, Sunshine on the
  host, pairing, recommended settings, audio, and LAN-only safety.
- CSS: none. It reuses `.mirror__os`, `.mirror__note`, `.mirror__steps`, `.mstep`, `.mirror__done`
  and `.row`.

## How detection works

- It calls `tizen.application.getAppsInfo` directly. It does not use `LL.installed`, because
  `LL.installed` hides catalog apps.
- Matching order:
  1. exact id `MoonLightS.MoonlightWasm`
  2. an id containing `MoonlightWasm` or `.Moonlight`
  3. a name containing "moonlight" (case-insensitive)
- It runs in `init` (at launcher boot) and again in every `onShow`. There is no polling.
- A run counter (`detectRun`) throws away stale results if two checks overlap.
- After the first check, re-opening the panel shows the last known result while it re-checks.
  This avoids a "Checking…" flicker. It is a small, deliberate change from the spec.
- When the result changes while the panel is open, focus goes back to row 0
  (Open if it's showing, otherwise Done).
- No `window.tizen`, or any error, counts as "not installed". It never throws.

## Launch

- `LL.launcher.launchApp(moonlightId)`. Rejections are caught and show the error status.
- In the browser (not Tizen), `launchApp` is mocked and only logs to the console.
- Side effect: a successful launch adds Moonlight to "Recent". The title will be the raw app id
  if `LL.installed` doesn't know Moonlight. Check how this looks on the TV.

## Tests done

- `node --check src/js/screens/mirror.js` passes.
- Playwright headless at 1920x1080 on `src/index.html`:
  - With no Tizen: the stream panel shows the not-installed state and focus is on Done. Back
    returns to the list, the Windows guide works, and Back twice closes Mirror.
  - With a fake Tizen (Moonlight returned after 1.2 s, launch forced to fail): Open appears and
    gets focus, Up/Down works, the launch is called with `MoonLightS.MoonlightWasm`, the error
    status shows and the panel stays open, and Done returns to the list.
  - Screenshots of the list and the installed panel look right and match the CEL style.
- The only console errors came from the stock ticker, which can't load its data from a local
  file. They are already in the project and unrelated.

## Still to do

1. **TV test** on the Samsung AU7600:
   - Without Moonlight: does the install state show?
   - Install Moonlight with Apps2Samsung, then check the panel shows "installed" and Open launches it.
   - Confirm the real app id is `MoonLightS.MoonlightWasm`. If it differs, update `MOONLIGHT_ID`
     in `mirror.js`. The fallback matching should catch it anyway.
   - Check the console for errors on Tizen 6.
2. Decide what to do with the uncommitted `home.js` changes, then commit this work.
3. Bump the version in `src/config.xml`, build and sign (`tools/build.py`, `tools/sign.ps1`),
   then install (`tools/install.py`).
4. The signing certificate expires around **Dec 30 2026**. Release before then or renew it.
5. Optional: give Moonlight a friendly title in "Recent" (see Launch above).

## Non-goals (from the spec)

No receiver, WebRTC, Miracast/AirPlay replacement, app installs from CEL, new privileges,
libraries, build steps, or top-level pill. No changes to Samsung Home routing, CEL Key or boot.
