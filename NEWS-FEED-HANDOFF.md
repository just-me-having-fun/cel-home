# CEL Home — "What's up in the ecosystem" news feed (handoff)

**Date:** 2026-12-13
**Status:** Built + wired into `cel-launcher`, verified rendering against the LIVE feed in a browser harness. NOT yet committed, NOT yet installed on the TV.
**Design:** Locked as "Layout B2" — top pill bar, empty center (campus wallpaper shows through), glass news column down the RIGHT, existing LED stock ticker stays at the bottom. Calm, no live dot. Section title EXACTLY: `What's up in the ecosystem`.

---

## 1. Architecture (one line)

TV app fetches **one JSON** from a Vercel aggregator that merges 14 RSS feeds server-side. The TV never parses XML, never talks to news sites directly, makes one request every 10 min.

```
14 RSS sources ──(server, every request, edge-cached 10m)──> cel-news.vercel.app/api/feed (JSON)
                                                                      │
                                              one XHR / 10 min, cached in localStorage
                                                                      ▼
                                           CEL Home launcher → right-side news column
```

---

## 2. Backend — the aggregator (already LIVE)

- **Live URL:** `https://cel-news.vercel.app/api/feed`  (add `?region=in` or `?region=global` to filter; launcher uses the unfiltered mixed feed)
- **Code:** `C:\Users\baibh\tv-launcher-work\cel-news\`  (ESM Node, `rss-parser`, Vercel serverless at `api/feed.js`, logic in `lib/aggregate.js`)
- **Deploy:** `baibhabsopenclaw` Vercel scope, token at `~/.claude/vercel.env`. Redeploy: `npx vercel deploy --prod --yes --token "$VERCEL_TOKEN" --scope "$VERCEL_SCOPE"` from the `cel-news` dir.
- **What it does:** fetch all feeds in parallel → normalize → extract image (media:content / enclosure / first `<img>`) → dedupe by normalized title → **21-day freshness filter** (drops stale items, e.g. an ET video showing "1977d ago") → **round-robin interleave by source** (so the top of the feed is a mix, never 3-in-a-row from one outlet) → trim → JSON with `ago` string. Edge cache: `s-maxage=600, stale-while-revalidate=1800`.
- **JSON shape:** `{ updated, count, sources[], errors[], items:[{ title, link, source, region, image, ts, ago }] }`

### Sources (14, all validated live, zero errors)
| Region | Sources |
|---|---|
| India (8) | Entrackr (`entrackr.com/rss`), Inc42, YourStory, ET Startups, ET Tech, Livemint (`/rss/companies`), Business Standard, MediaNama |
| Global (6) | TechCrunch, Wired, The Verge, Ars Technica, Crunchbase News, Forbes |

**Dropped:** Moneycontrol (hard 403 Akamai on server fetch), VentureBeat (empty feed). Markets drop-ins if ever wanted: already have Livemint + Business Standard.

---

## 3. Frontend — changes in `cel-launcher`

**New files**
- `src/js/services/news.js` — `LL.news` service (fetch, cache, `onChange`, `start`, 10-min poll). Shows last-good cache instantly so the column is never blank.
- `src/js/ui/newsfeed.js` — builds `<aside class="feed">` into the home screen, renders cards, registers the `home.news` spatial-nav zone, opens the article via `LL.launcher.openUrl(url)` on OK. Self-inits on DOMContentLoaded (same pattern as `ticker.js`).
- `src/css/news.css` — the B2 look (see perf notes).
- `src/assets/news/` — 13 bundled outlet logos (local PNGs; `ET Startups` + `ET Tech` share `et.png`). Source→file map lives in `newsfeed.js` `LOGO`.

**Edited**
- `src/index.html` — added `css/news.css` link; added `js/services/news.js` + `js/ui/newsfeed.js` script tags right after `ticker.js`.
- `src/js/screens/home.js` — `home.top` zone gained a `right` neighbor → `home.news` (only when the feed has items), so the D-pad crosses from the pills into the column.
- `config.xml` — **NO change needed.** Internet privilege + `connect-src 'self' https:` + `img-src ... https:` + `access origin="*"` are already present.

**Nav / UX:** From the pills, press **Right** → enters the news column. Up/Down move between cards (column auto-scrolls the focused card to the top). **OK** opens the article in the TV browser. **Left/Back** returns to the pills.

---

## 4. PERFORMANCE (deliberate — this is an old Tizen 6 / weak GPU)

- **No `backdrop-filter` / blur anywhere.** Glass is faked with flat translucency (`rgba(28,28,28,.55)`) over the dark wallpaper. Live blur is the single most expensive effect on weak TV GPUs — avoided entirely.
- **No animations in the feed.** The bottom LED ticker stays the only moving element. Column scroll is a single `translate3d`.
- **One network call / 10 min** (~17 KB). All 14 feeds parsed server-side; the TV does zero XML parsing.
- Headlines clamp to 2 lines via CSS `-webkit-line-clamp` (no JS measuring). Thumbnails are set as `background-image` only after the image decodes (no reflow thrash). Logos are local (no runtime icon-service calls).
- Renders up to 12 cards (~4-5 visible; rest via D-pad). Zero cost at rest.

---

## 5. To ship on the TV

1. TV must be back online (it was unreachable in the last session).
2. Signed `.wgt` must be built **before the signing cert expires ~2026-12-30** (after that, needs the Samsung-cert-via-Tizen-Studio route).
3. Release flow (unchanged): bump `src/config.xml` version → commit → `git tag vX.Y.Z` → push → GitHub Actions signs `LumenLauncher.wgt` → `python -I tools/install.py <tv-ip>`.
4. Quick self-check on device: `/api/feed` returns 200 JSON; from the pills press Right → cards appear with logos + thumbnails; OK opens an article.

---

## 6. Open decisions (for Baibhab)

- **Scroll vs pure-ambient:** currently renders ≤12 cards with D-pad scroll. If you'd rather show only the top ~5 that fit (no scroll), it's a one-line change in `newsfeed.js` (`MAX` / render count).
- **India-only vs mixed:** launcher currently uses the **mixed** feed (India-weighted 8:6, so TechCrunch/Wired/Verge appear). Switch to `/api/feed?region=in` in `news.js` for India-only.
- **4th-card repeat:** with India-only + few fresh items, round-robin can repeat an outlet. Mixed feed avoids this.

---

## 7. Test harness (optional, for the other session)

The real app can't boot in a desktop browser (no `window.tizen`). To preview just the feed: a small HTML in `src/` that loads the real `css/*`, `js/core/http.js`, `js/services/news.js`, `js/ui/newsfeed.js` over a minimal home DOM with `window.LL` stubs for `nav`/`launcher`/`toast`, rendered via headless Edge with `--virtual-time-budget=9000 --allow-file-access-from-files`. (This verified the current build.)
