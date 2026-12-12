/*
 * CEL: "What's up in the ecosystem" — live startup/business news.
 * Pulls ONE deterministic JSON feed from the CEL News aggregator
 * (https://cel-news.vercel.app/api/feed), which merges 14 curated RSS
 * sources server-side (dedupe, freshness filter, round-robin source mix).
 * Cached in localStorage; refreshed every REFRESH_MS. Last-good is shown
 * instantly on boot so the feed never looks empty.
 */
(function (LL) {
  'use strict';

  var FEED_URL = 'https://cel-news.vercel.app/api/feed';
  var CACHE_KEY = 'news.v1';
  var FRESH_MS = 10 * 60 * 1000;   // treat cache fresh for 10 min
  var REFRESH_MS = 10 * 60 * 1000; // re-fetch cadence
  var MAX = 12;

  var items = [];
  var listeners = [];
  var timer = null;

  function emit() { listeners.forEach(function (cb) { try { cb(items); } catch (e) {} }); }

  function normalize(data) {
    var arr = (data && data.items) || [];
    return arr.filter(function (x) { return x && x.title && x.link; }).slice(0, MAX);
  }

  function fetchNow() {
    if (!LL.http) return Promise.resolve(false);
    return LL.http.getJSON(FEED_URL, { timeout: 12000 }).then(function (data) {
      var next = normalize(data);
      if (next.length) {
        items = next;
        LL.http.cacheSet(CACHE_KEY, data);
        emit();
        return true;
      }
      return false;
    }).catch(function (e) {
      console.warn('[news] fetch failed', e && e.message);
      return false;
    });
  }

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(function () { fetchNow().then(schedule); }, REFRESH_MS);
  }

  function start() {
    // 1) show cached immediately (even if stale) so there's never a blank column
    var cached = LL.http && LL.http.cacheGet(CACHE_KEY, FRESH_MS);
    if (cached && cached.value) { items = normalize(cached.value); if (items.length) emit(); }
    // 2) refresh from network, then keep refreshing
    fetchNow().then(schedule);
  }

  LL.news = {
    start: start,
    list: function () { return items.slice(); },
    onChange: function (cb) { listeners.push(cb); if (items.length) cb(items); },
    refresh: fetchNow
  };
})(window.LL = window.LL || {});
