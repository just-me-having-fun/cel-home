/*
 * CEL: LED-style ticker of Indian new-age (startup) stocks along the bottom of Home.
 * Prices: Yahoo Finance chart endpoint (no key), refreshed every 5 min in market hours,
 * hourly otherwise. Last good prices are cached; a bundled snapshot covers first boot offline.
 */
(function (LL) {
  'use strict';

  // [NSE symbol, display name, has bundled logo, snapshot price, snapshot prev close]
  var LIST = [["ETERNAL", "Zomato", 1, 408.0, 406.65], ["SWIGGY", "Swiggy", 1, 217.23, 192.8], ["NYKAA", "Nykaa", 1, 376.5, 370.1], ["PAYTM", "Paytm", 1, 1705.0, 1703.8], ["POLICYBZR", "PolicyBazaar", 1, 1231.7, 1226.5], ["DELHIVERY", "Delhivery", 1, 467.0, 464.25], ["OLAELEC", "Ola Electric", 1, 33.38, 33.81], ["CARTRADE", "CarTrade", 1, 2566.4, 2622.6], ["IXIGO", "ixigo", 1, 156.12, 158.23], ["MAPMYINDIA", "MapmyIndia", 1, 793.8, 793.1], ["LENSKART", "Lenskart", 1, 716.15, 714.55], ["GROWW", "Groww", 1, 236.11, 234.09], ["MEESHO", "Meesho", 1, 265.6, 264.75], ["URBANCO", "Urban Company", 1, 189.83, 187.01], ["PINELABS", "Pine Labs", 1, 165.9, 165.95], ["PWL", "PhysicsWallah", 1, 145.78, 146.13], ["ATHERENERG", "Ather", 1, 2022.0, 2035.0], ["SHADOWFAX", "Shadowfax", 1, 323.1, 309.6], ["FRACTAL", "Fractal", 1, 851.4, 853.8], ["WAKEFIT", "Wakefit", 1, 135.38, 136.06], ["BLUESTONE", "BlueStone", 1, 706.7, 695.35], ["BLACKBUCK", "BlackBuck", 1, 515.2, 521.45], ["MOBIKWIK", "MobiKwik", 1, 226.58, 213.81], ["HONASA", "Mamaearth", 1, 526.35, 545.45], ["FIRSTCRY", "FirstCry", 1, 160.93, 161.59], ["GODIGIT", "Go Digit", 0, 243.45, 241.15], ["CAPILLARY", "Capillary", 1, 505.95, 507.55], ["NAUKRI", "Info Edge", 1, 1275.0, 1283.0], ["INDIAMART", "IndiaMART", 1, 1513.6, 1515.8], ["NAZARA", "Nazara", 0, 380.55, 376.85], ["EASEMYTRIP", "EaseMyTrip", 1, 5.83, 5.87], ["TBOTEK", "TBO", 1, 1519.8, 1529.6], ["RATEGAIN", "RateGain", 1, 647.45, 651.7], ["IDEAFORGE", "ideaForge", 1, 922.5, 882.1], ["AWFIS", "Awfis", 1, 273.45, 274.5], ["SMARTWORKS", "Smartworks", 0, 494.35, 492.25], ["INDIQUBE", "IndiQube", 1, 177.82, 179.25], ["ZAGGLE", "Zaggle", 1, 166.1, 163.12], ["LATENTVIEW", "LatentView", 1, 198.88, 202.16], ["YATRA", "Yatra", 1, 97.56, 95.9], ["TRACXN", "Tracxn", 1, 23.88, 24.44], ["UNIECOM", "Unicommerce", 1, 83.49, 84.27]];

  var CACHE_KEY = 'ticker.v1';
  var PX_PER_SEC = 90;
  var state = {};   // sym -> {price, prev}
  var cells = {};   // sym -> [{px, ch}] (two copies of the strip)
  var track, timer;

  function fmt(n) {
    try { return n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
    catch (e) { return n.toFixed(2); }
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function drawLogo(c, sym, name, hasLogo) {
    var x = c.getContext('2d');
    x.fillStyle = '#f2f2f2'; x.fillRect(0, 0, 12, 12);
    if (!hasLogo) {
      x.fillStyle = '#F5CF30'; x.fillRect(0, 0, 12, 12);
      x.fillStyle = '#141414'; x.font = '800 11px Manrope, sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(name.charAt(0).toUpperCase(), 6, 6.5);
      return;
    }
    var img = new Image();
    img.onload = function () { x.drawImage(img, 1, 1, 10, 10); };
    img.src = 'assets/ticker/' + sym + '.png';
  }

  function paint(sym) {
    var s = state[sym]; if (!s || !s.prev) return;
    var pc = (s.price - s.prev) / s.prev * 100, up = pc >= 0;
    (cells[sym] || []).forEach(function (c) {
      c.px.textContent = '\u20B9' + fmt(s.price);
      c.ch.className = 'tk__ch ' + (up ? 'is-up' : 'is-dn');
      c.chText.textContent = Math.abs(pc).toFixed(2) + '%';
    });
  }

  function build(host) {
    var bar = el('div', 'tk');
    track = el('div', 'tk__track');
    for (var copy = 0; copy < 2; copy++) {
      LIST.forEach(function (r) {
        var item = el('div', 'tk__item');
        var c = document.createElement('canvas');
        c.width = 12; c.height = 12; c.className = 'tk__logo';
        item.appendChild(c);
        item.appendChild(el('span', 'tk__name', r[1].toUpperCase()));
        var px = el('span', 'tk__px');
        var ch = el('span', 'tk__ch');
        ch.appendChild(el('i', 'tk__arrow'));
        var chText = el('span', null);
        ch.appendChild(chText);
        item.appendChild(px); item.appendChild(ch);
        track.appendChild(item);
        (cells[r[0]] = cells[r[0]] || []).push({ px: px, ch: ch, chText: chText, canvas: c, row: r });
      });
    }
    bar.appendChild(track);
    host.appendChild(bar);
  }

  function startScroll() {
    var half = track.scrollWidth / 2;
    if (!half) return;
    track.style.animationDuration = Math.round(half / PX_PER_SEC) + 's';
    track.classList.add('is-running');
  }

  function fetchOne(sym) {
    var url = 'https://query1.finance.yahoo.com/v8/finance/chart/' + sym + '.NS?range=1d&interval=1d';
    return LL.http.getJSON(url, { timeout: 10000 }).then(function (j) {
      var m = j.chart.result[0].meta;
      var price = m.regularMarketPrice, prev = m.chartPreviousClose || m.previousClose;
      if (price && prev) { state[sym] = { price: price, prev: prev }; paint(sym); return true; }
      return false;
    }).catch(function () { return false; });
  }

  function refresh() {
    var syms = LIST.map(function (r) { return r[0]; });
    var i = 0, ok = 0;
    function next() {
      if (i >= syms.length) {
        if (ok) LL.http.cacheSet(CACHE_KEY, state);
        return Promise.resolve();
      }
      var s = syms[i++];
      return fetchOne(s).then(function (good) { if (good) ok++; return next(); });
    }
    // 3 lanes, gentle on the TV and on Yahoo
    return Promise.all([next(), next(), next()]);
  }

  function marketOpen() {
    // IST = UTC+5:30; NSE 09:15-15:30 Mon-Fri (widened a bit)
    var d = new Date(Date.now() + 5.5 * 3600000);
    var day = d.getUTCDay(), mins = d.getUTCHours() * 60 + d.getUTCMinutes();
    return day > 0 && day < 6 && mins >= 540 && mins <= 960;
  }

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(function () { refresh().then(schedule); }, marketOpen() ? 5 * 60000 : 60 * 60000);
  }

  function init() {
    var host = document.querySelector('[data-screen="home"]');
    if (!host || !LL.http) return;
    LIST.forEach(function (r) { state[r[0]] = { price: r[3], prev: r[4] }; });
    var cached = LL.http.cacheGet(CACHE_KEY, 1e12);
    if (cached && cached.value) Object.keys(cached.value).forEach(function (k) { if (state[k]) state[k] = cached.value[k]; });
    build(host);
    LIST.forEach(function (r) { paint(r[0]); });
    var ready = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
    ready.then(function () {
      Object.keys(cells).forEach(function (k) {
        cells[k].forEach(function (c) { drawLogo(c.canvas, k, c.row[1], c.row[2]); });
      });
      startScroll();
    });
    refresh().then(schedule);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window.LL = window.LL || {});
