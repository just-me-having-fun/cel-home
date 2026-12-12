/*
 * CEL: the "What's up in the ecosystem" column on the right of Home.
 * Renders cards from LL.news, registers a spatial-nav zone ('home.news')
 * so the D-pad can scroll it, and opens the article in the TV browser on OK.
 * Layout B2: empty center, glass news cards down the right, ticker below.
 */
(function (LL) {
  'use strict';

  // source name -> bundled logo (ET Startups + ET Tech share one)
  var LOGO = {
    'Entrackr': 'entrackr', 'Inc42': 'inc42', 'YourStory': 'yourstory',
    'ET Startups': 'et', 'ET Tech': 'et', 'Livemint': 'livemint',
    'Business Standard': 'bstandard', 'MediaNama': 'medianama',
    'TechCrunch': 'techcrunch', 'Wired': 'wired', 'The Verge': 'verge',
    'Ars Technica': 'ars', 'Crunchbase News': 'crunchbase', 'Forbes': 'forbes'
  };

  var host, listEl, trackEl, built = false, current = [], shift = 0;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function build() {
    host = document.querySelector('[data-screen="home"]');
    if (!host) return false;
    var aside = el('aside', 'feed');
    aside.setAttribute('data-news', '');
    aside.appendChild(el('div', 'feed__label', "What's up in the ecosystem"));
    listEl = el('div', 'feed__list');
    trackEl = el('div', 'feed__track');
    listEl.appendChild(trackEl);
    aside.appendChild(listEl);
    host.appendChild(aside);
    built = true;
    return true;
  }

  function card(item) {
    var c = el('div', 'feed__card');
    c.setAttribute('data-url', item.link);

    var thumb = el('div', 'feed__thumb');
    if (item.image) {
      var img = new Image();
      img.onload = function () { thumb.style.backgroundImage = "url('" + item.image + "')"; thumb.classList.add('has-img'); };
      img.onerror = function () {};
      img.src = item.image;
    }
    c.appendChild(thumb);

    var body = el('div', 'feed__body');
    body.appendChild(el('div', 'feed__hl', item.title));

    var meta = el('div', 'feed__meta');
    var src = el('span', 'feed__src');
    var key = LOGO[item.source];
    if (key) {
      var logo = new Image();
      logo.className = 'feed__logo';
      logo.src = 'assets/news/' + key + '.png';
      logo.onerror = function () { logo.style.display = 'none'; };
      src.appendChild(logo);
    }
    src.appendChild(el('span', 'feed__srcname', item.source || ''));
    meta.appendChild(src);
    meta.appendChild(el('span', 'feed__time', item.ago || ''));
    body.appendChild(meta);

    c.appendChild(body);
    return c;
  }

  function render(items) {
    if (!built && !build()) return;
    current = items || [];
    trackEl.innerHTML = '';
    current.forEach(function (it) { trackEl.appendChild(card(it)); });
    host.classList.toggle('has-news', current.length > 0);
    trackEl.style.transform = '';
    shift = 0;
    showWhole();
    if (LL.nav && LL.nav.refresh) LL.nav.refresh('home.news');
  }

  // Hide any card the list band would cut in half (e.g. the bottom one behind the ticker),
  // so the column only ever shows whole cards. visibility keeps layout + nav intact.
  function showWhole() {
    if (!listEl) return;
    var h = listEl.clientHeight;
    var cards = trackEl.children;
    for (var i = 0; i < cards.length; i++) {
      var top = cards[i].offsetTop - shift;
      var whole = top >= 0 && top + cards[i].offsetHeight <= h;
      cards[i].style.visibility = whole ? '' : 'hidden';
    }
  }

  // Scroll the focused card to the top of the visible list band.
  function scrollToCard(index) {
    var node = trackEl.children[index];
    if (!node) return;
    var maxShift = Math.max(0, trackEl.scrollHeight - listEl.clientHeight);
    var y = Math.min(node.offsetTop, maxShift);
    // Near the end, align to a card top instead of the raw max so no card is half-shown at the top.
    if (y < node.offsetTop) {
      for (var i = 0; i < trackEl.children.length; i++) {
        if (trackEl.children[i].offsetTop >= y) { y = trackEl.children[i].offsetTop; break; }
      }
    }
    shift = y;
    trackEl.style.transform = y ? 'translate3d(0,' + (-y) + 'px,0)' : '';
    showWhole();
  }

  function openCard(node) {
    var url = node && node.getAttribute('data-url');
    if (!url || !LL.launcher) return;
    LL.launcher.openUrl(url).catch(function (err) {
      console.warn('[news] open failed', err);
      if (LL.toast) LL.toast.show('Could not open article', 2500);
    });
  }

  function registerZone() {
    if (!LL.nav || !trackEl) return;
    LL.nav.defineZone('home.news', {
      el: trackEl,
      selector: '.feed__card',
      orientation: 'vertical',
      neighbors: { left: function () { return 'home.top'; } },
      fallback: 'home.top',
      onFocus: function (node, index) { scrollToCard(index); },
      onEnter: function (node) { openCard(node); }
    });
  }

  function init() {
    if (!build()) return;
    registerZone();
    window.addEventListener('load', showWhole);   // web fonts can change card heights after first render
    if (LL.news) {
      LL.news.onChange(render);
      LL.news.start();
    }
  }

  LL.newsfeed = {
    init: init,
    render: render,
    hasItems: function () { return current.length > 0; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window.LL = window.LL || {});
