# CEL Home - TV launcher handoff

Small home-screen app for a **Samsung AU7600 55" (UA55AU7600KXXL, 2021, Tizen 6.0)**.
Fork of [Lumen Launcher](https://github.com/emanueldonadon1/lumen-launcher) (MIT).

- **Repo:** https://github.com/just-me-having-fun/cel-home (fun account)
- **Local:** `C:\Users\baibh\tv-launcher-work\cel-launcher`
- **TV firmware:** `T-KSU2EUABC-2301.1` (Tizen 6.0, armv7, build 2025-11-11)
- **Installed on TV:** v1.2.1 (signed GitHub Actions release)

## What it looks like

- CEL logo top-left, campus line-art wallpaper, CEL yellow accent (`#F5CF30`)
- Three word pills top-right: **Apps · Mirror · Settings**
- No clock, no rows, no hint bar (deliberately minimal)
- Theme lives in `src/css/cel.css`
- v1.2.0 added the LED stock ticker of Indian startup stocks on Home

## Home button / boot takeover - SOLVED 2026-12-12

This was the big open problem. The earlier handoff said it was impossible on
retail firmware. That was wrong: the 2025-26 SDB foothold plus Samsung's own
key-routing DB makes it work, with no persistent root.

**Verified working on the TV:**

- **Home button** -> CEL Home, from any app (YouTube/Netflix/etc.)
- **Cold power-on** (wall unplug) -> CEL Home appears automatically
- **Power-on from standby** -> CEL Home resumes automatically
- Samsung SmartHub still exists (Apps / source menus) but is no longer the Home target

### How it works

1. **SDB foothold (SVE-2025-50109).** The retail `sdb shell` is whitelist-only,
   but `0 appinstall tpk` expands backticks in the package name. This executes a
   base64+`${IFS}` payload as `uid=901(sdk)` with SMACK `System`; a TCP callback
   returns command output. Implemented in `tv-launcher-work/tools/sdkrun.py`.
   Plain backticks with literal spaces are refused; the `${IFS}` + base64 form works.
2. **Temporary root.** `chris-ritsen/samsung-tv-root` v0.0.13 `archive-root`
   route: a signed tar is verified by Samsung's capability-bearing
   `sdbd-tarlauncher`; a private `/etc/passwd` view maps owner to uid 0. Gives a
   UID-0 root agent (`cap_eff=0000003fffffffff`) for one session. Root is **not**
   persistent; no daemon is left on the TV. Driver: `tv-launcher-work/rootkit/cel_root.py`.
3. **Home key route.** `/opt/dbspace/.app-context.db` (root:root, SQLite) has a
   `key_filter` row for `appid=com.samsung.tv.csfs`, `key=XF86Home`:
   `target_selector=package:com.samsung.tv.csfs`, `args=entry_point:smarthub_key`.
   As root, the target is changed to `package:CELHomeTV1.CELHome` (args NULL),
   a `managed_app` row for CEL is added, and
   `memory/appfw/app_context_db_change` is toggled so the context manager reloads.
   This is what the physical Home key and SmartHub read.
4. **Cold-boot launch.** A `task_filter` row is added:
   `appid=CELHomeTV1.CELHome, source_selector=package:org.tizen.welcome-mode,
   source_event=start, request=launch, target_selector=package:CELHomeTV1.CELHome`.
   Welcome-mode starts ~19.5 s into boot; the CEL process starts ~19.6 s. Tizen
   shows the app once its boot UI yields (~44-50 s cold boot).
5. **Standby resume.** The v1.2.1 app manifest declares
   `http://samsung.com/tv/metadata/appbootingsupport=true`. With the stock
   `db/menu/app_booting=1` setting, Samsung's "Autorun Last App" resumes CEL when
   the TV powers on from standby. This was the missing piece in v1.2.0.
6. **Not used:** `db/appfw/home_appid` and `db/appfw/overlay_home_appid` do NOT
   drive the physical Home key on this firmware. They were tested and left at
   stock (`org.tizen.tv-viewer`, `com.samsung.tv.csfs`).

### Commands (laptop on the same Wi-Fi, TV in Developer Mode)

```sh
python -I tools/sdkrun.py "id"          # expect uid=901(sdk), SMACK System
python -I rootkit/cel_root.py probe     # expects uid=0 callback
python -I rootkit/cel_root.py apply     # Home key -> CEL
python -I rootkit/cel_root.py boot-apply# cold boot -> CEL
```

Restore stock behaviour (Home -> SmartHub, no boot launch):

```sh
python -I rootkit/cel_root.py boot-restore
python -I rootkit/cel_root.py restore
```

The root driver needs the v0.0.13 Windows release extracted at
`tv-launcher-work/rootkit/stvroot/samsung-tv-root-0.0.13-windows-x86_64`
(contains `_internal/payloads/common31` and the RootAgent protocol source).
It uses Python `cryptography` for the RSA key + SHA-256 archive signature and
`tools/sdkrun.py` for the SDB transport; no `sdb` or `openssl` binary is needed.

### Reapply after TV events

The `.app-context.db` rows and vconf values survive normal reboots and standby.
Run the commands again if:

- a firmware update or factory reset regenerates `.app-context.db`
- SmartHub becomes the Home target again
- a future app update changes the app id/package (it should not)

Keep this repo's app installed. Removing CEL Home would leave the rows pointing at
a missing app.

### Measured timings

- CEL process starts ~19.6 s after cold boot (welcome-mode rule fires immediately)
- CEL visible ~44-50 s after a wall-unplug cold boot (Tizen boot-LiveTV-SmartHub chain)
- Home button is instant from YouTube/Netflix
- Standby power-on resumes CEL automatically (verified)
- The Tizen 6 `system-default-target-done` / `system-delayed-target-done` units
  fail (`booting_status=3`), but they fire after CEL is already up, so the known
  systemd marker repair would not speed up CEL on this TV. Deeper cold-boot
  speedups require modifying Samsung's boot chain (not done).

### Backups / recovery

- Original routing DB: `tv-launcher-work/home/app-context-ORIGINAL.db` (57344 bytes)
- Signed v1.2.1 WGT: `cel-launcher/LumenLauncher.wgt` (v1.2.0 backup alongside)
- `/etc/passwd` and `/usr/share/sdbd/public.pem` hashes verified unchanged across root runs
- If SDB stops accepting connections: wait/retry, toggle Developer Mode IP, or reboot.
  Developer Mode must stay on for future reapply.

### Caveats

- The root route is a Samsung SVE; a firmware update may patch it. The installed
  app and already-written DB rows keep working regardless.
- Temporary root only: nothing privileged runs on the TV between sessions.
- Signing cert expires ~2026-12-30 (CA 2027-01-01). The installed app keeps
  running; future signed updates need a Samsung-account cert via Tizen Studio.
- v1.2.1 also installs the v1.2.0 stock ticker feature.

## Build + install

Releases are built **and signed** by GitHub Actions on a `v*` tag.

```sh
# bump version in src/config.xml, then:
git add src/config.xml && git commit -m "..."
git tag v1.2.1 && git push <fun-remote> main v1.2.1
# download the signed asset from the release, place it at LumenLauncher.wgt, then:
python -I tools/install.py <tv-ip>
```

- Signing cert: `tv-launcher-work\certkit\author.p12` (password in `author.pass`),
  stored as GitHub secrets `TIZEN_AUTHOR_P12` / `TIZEN_AUTHOR_PASSWORD`.
- The release workflow checks that `src/config.xml` version matches the tag.

## Developer Mode gotcha

On the TV: Apps -> type `12345` -> Developer mode On -> Host PC IP = laptop IP ->
**press OK** -> restart. Confirm it stuck:

```sh
curl -s http://<tv-ip>:8001/api/v2/ | python -m json.tool   # look for "developerMode": "1"
```

If SDB stops accepting new connections after many sessions, wait ~30-60 s or
reboot; the TV reaps stale connections slowly.

## Network / remote-control notes

- TV IP changes per network (hotspot was `10.188.92.16`). Find it with
  `curl -s http://<ip>:8001/api/v2/` or an mDNS/ARP scan.
- Remote-control token: `tv-launcher-work\remote\token.txt` (one-time Allow on TV).
  `wss://<ip>:8002/api/v2/channels/samsung.remote.control` accepts
  `ms.remote.control` key events (`KEY_HOME`, etc.).
- Find the TV's foreground app:
  `vconftool get memory/appfw/current_fullscreen_appid` (via `tools/sdkrun.py`).
- Launch CEL remotely: `0 was_execute CELHomeTV1.CELHome` via the SDB class in
  `tools/install.py`.

## Open items

- Rotating wallpaper from personal photos (promised, photos not sent yet).
- Mirror "Done" returns home; real mirror tested end-to-end? (TV receivers used)
- Optional: a small boot relay to suppress the Live TV/spinner and show CEL
  earlier on cold boot (QN90A-style `__NO_LOADING_LAUNCH`); current boot is
  already ~44-50 s and this is higher-risk system surgery.

## App IDs

- App id: `CELHomeTV1.CELHome` · package: `CELHomeTV1`
