/*
 * CEL: Mirror panel. Pick Windows or macOS, then a 3-step guide for the TV's built-in receivers
 * (Miracast for Windows, AirPlay for macOS). The TV's name comes from its local API on port 8001.
 */
(function (LL) {
  'use strict';

  var tvName = 'Samsung TV';
  var pick, guide, list, done, osEl, stepsEl;
  var mode = 'pick';

  var GUIDES = {
    windows: {
      label: 'Windows',
      steps: [
        'On your laptop, press <span class="kbd">Win</span> + <span class="kbd">K</span>',
        'Choose <b class="tvname"></b>',
        'If the TV asks, press <b>Allow</b> on the remote'
      ]
    },
    mac: {
      label: 'macOS',
      steps: [
        'On your Mac, open <b>Control Centre</b> in the menu bar',
        'Click <b>Screen Mirroring</b>, then <b class="tvname"></b>',
        'If the TV shows a code, type it on your Mac'
      ]
    }
  };

  function fetchName() {
    try {
      var x = new XMLHttpRequest();
      x.open('GET', 'http://127.0.0.1:8001/api/v2/');
      x.timeout = 3000;
      x.onload = function () {
        try { tvName = JSON.parse(x.responseText).device.name || tvName; paintName(); } catch (e) { /* keep default */ }
      };
      x.send();
    } catch (e) { /* not on a TV */ }
  }

  function paintName() {
    var els = document.querySelectorAll('[data-screen="mirror"] .tvname');
    for (var i = 0; i < els.length; i++) els[i].textContent = tvName;
  }

  function showPick() {
    mode = 'pick';
    guide.style.display = 'none';
    pick.style.display = '';
    LL.nav.focus('mirror.pick', 0);
  }

  function showGuide(os) {
    var g = GUIDES[os];
    mode = 'guide';
    osEl.textContent = g.label;
    stepsEl.innerHTML = g.steps.map(function (s, i) {
      return '<li class="mstep"><span class="mstep__n">' + (i + 1) + '</span><span class="mstep__t">' + s + '</span></li>';
    }).join('');
    paintName();
    pick.style.display = 'none';
    guide.style.display = '';
    LL.nav.focus('mirror.done', 0);
  }

  LL.screens = LL.screens || {};
  LL.screens.mirror = {
    overlay: true,

    init: function () {
      pick = this.el.querySelector('.mirror__pick');
      guide = this.el.querySelector('.mirror__guide');
      list = this.el.querySelector('.mirror__list');
      done = this.el.querySelector('.mirror__done');
      osEl = this.el.querySelector('.mirror__os');
      stepsEl = this.el.querySelector('.mirror__steps');
      LL.nav.defineZone('mirror.pick', {
        el: list, selector: '.row', orientation: 'vertical',
        onEnter: function (el) { showGuide(el.getAttribute('data-os')); }
      });
      LL.nav.defineZone('mirror.done', {
        el: done, selector: '.row', orientation: 'vertical',
        onEnter: function () { mode = 'pick'; LL.router.back(); }
      });
      fetchName();
    },

    onShow: function () { showPick(); },

    onBack: function () {
      if (mode === 'guide') { showPick(); return true; }
      return false;
    }
  };
})(window.LL = window.LL || {});
