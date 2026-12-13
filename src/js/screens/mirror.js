/*
 * CEL: Mirror panel. Pick how to connect:
 *   - Moonlight: Moonlight on the TV + Sunshine on the computer (we only detect/launch Moonlight)
 *   - Windows / macOS: a 3-step guide for the TV's built-in receivers (Miracast, AirPlay)
 * The TV's name comes from its local API on port 8001.
 */
(function (LL) {
  'use strict';

  var MOONLIGHT_ID = 'MoonLightS.MoonlightWasm';

  var tvName = 'Samsung TV';
  var pick, guide, list, done, osEl, stepsEl;
  var stream, streamStatus, streamSteps, streamActions, openRow;
  var mode = 'pick';                 // 'pick' | 'guide' | 'stream'
  var moonlightId = null;
  var checked = false;               // detection has resolved at least once
  var detectRun = 0;                 // ignores stale detection results
  var launchError = false;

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

  var STREAM_STEPS = {
    installed: [
      'On your PC or Mac, install <b>Sunshine</b> and keep it running',
      'On this TV, Moonlight is already installed',
      'Open Moonlight, pick your PC, then enter the PIN Sunshine shows'
    ],
    install: [
      'On your PC or Mac, install <b>Sunshine</b> and keep it running',
      'On your computer or phone, open <b>Apps2Samsung</b> and install <b>Moonlight</b> from its catalog',
      'Open Moonlight on the TV, pick your PC, and enter the PIN Sunshine shows'
    ]
  };

  function stepsHtml(steps) {
    return steps.map(function (s, i) {
      return '<li class="mstep"><span class="mstep__n">' + (i + 1) + '</span><span class="mstep__t">' + s + '</span></li>';
    }).join('');
  }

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
    stream.style.display = 'none';
    pick.style.display = '';
    LL.nav.focus('mirror.pick', 0);
  }

  function showGuide(os) {
    if (os === 'instant') { LL.router.show('cast'); return; }
    if (os === 'stream') { showStream(); return; }
    var g = GUIDES[os];
    if (!g) return;
    mode = 'guide';
    osEl.textContent = g.label;
    stepsEl.innerHTML = stepsHtml(g.steps);
    paintName();
    pick.style.display = 'none';
    stream.style.display = 'none';
    guide.style.display = '';
    LL.nav.focus('mirror.done', 0);
  }

  function showStream() {
    mode = 'stream';
    launchError = false;
    pick.style.display = 'none';
    guide.style.display = 'none';
    stream.style.display = '';
    paintStream();
    LL.nav.focus('mirror.stream', 0);
  }

  function paintStream() {
    var status, steps, canOpen = false;
    if (!checked) {
      status = 'Checking for Moonlight…';
      steps = STREAM_STEPS.install;
    } else if (moonlightId) {
      status = launchError ? 'Couldn’t open Moonlight. Open it from Apps.' : 'Moonlight is installed.';
      steps = STREAM_STEPS.installed;
      canOpen = true;
    } else {
      status = 'Moonlight isn’t installed yet.';
      steps = STREAM_STEPS.install;
    }
    streamStatus.textContent = status;
    streamSteps.innerHTML = stepsHtml(steps);
    openRow.style.display = canOpen ? '' : 'none';
  }

  function matchMoonlight(apps) {
    var i, a, id, name;
    for (i = 0; i < apps.length; i++) {
      if (apps[i] && apps[i].id === MOONLIGHT_ID) return apps[i].id;
    }
    for (i = 0; i < apps.length; i++) {
      id = (apps[i] && apps[i].id) || '';
      if (id.indexOf('MoonlightWasm') !== -1 || id.indexOf('.Moonlight') !== -1) return id;
    }
    for (i = 0; i < apps.length; i++) {
      a = apps[i];
      name = (a && a.name) || '';
      if (name.toLowerCase().indexOf('moonlight') !== -1) return a.id;
    }
    return null;
  }

  function detectionDone(run, id) {
    if (run !== detectRun) return;   // a newer detection is in flight
    var had = moonlightId;
    moonlightId = id;
    var first = !checked;
    checked = true;
    if (mode !== 'stream') return;
    paintStream();
    // Open row may have appeared or vanished: put focus back on a valid row (Open first if present).
    if (first || had !== moonlightId) LL.nav.focus('mirror.stream', 0);
  }

  function detectMoonlight() {
    var run = ++detectRun;
    var t = window.tizen;
    if (!t || !t.application || typeof t.application.getAppsInfo !== 'function') {
      detectionDone(run, null);
      return;
    }
    try {
      t.application.getAppsInfo(
        function (apps) {
          var id = null;
          try { id = matchMoonlight(apps || []); } catch (e) { id = null; }
          detectionDone(run, id);
        },
        function () { detectionDone(run, null); }
      );
    } catch (e) {
      detectionDone(run, null);
    }
  }

  function launchMoonlight() {
    if (!moonlightId) {
      checked = true;
      paintStream();
      LL.nav.focus('mirror.stream', 0);
      return;
    }
    launchError = false;
    paintStream();
    try {
      LL.launcher.launchApp(moonlightId).catch(function () {
        launchError = true;
        if (mode === 'stream') paintStream();
      });
    } catch (e) {
      launchError = true;
      paintStream();
    }
  }

  LL.screens = LL.screens || {};
  LL.screens.mirror = {
    overlay: true,

    init: function () {
      pick = this.el.querySelector('.mirror__pick');
      guide = this.el.querySelector('.mirror__guide');
      list = this.el.querySelector('.mirror__list');
      done = guide.querySelector('.mirror__done');
      osEl = guide.querySelector('.mirror__os');
      stepsEl = guide.querySelector('.mirror__steps');
      stream = this.el.querySelector('.mirror__stream');
      streamStatus = stream.querySelector('.mirror__stream-status');
      streamSteps = stream.querySelector('.mirror__stream-steps');
      streamActions = stream.querySelector('.mirror__stream-actions');
      openRow = streamActions.querySelector('[data-action="open"]');

      LL.nav.defineZone('mirror.pick', {
        el: list, selector: '.row', orientation: 'vertical',
        onEnter: function (el) { showGuide(el.getAttribute('data-os')); }
      });
      LL.nav.defineZone('mirror.done', {
        el: done, selector: '.row', orientation: 'vertical',
        onEnter: function () { mode = 'pick'; LL.router.back(); }
      });
      LL.nav.defineZone('mirror.stream', {
        el: streamActions, selector: '.row', orientation: 'vertical',
        onEnter: function (el) {
          if (el.getAttribute('data-action') === 'open') launchMoonlight();
          else showPick();
        }
      });
      fetchName();
      detectMoonlight();
    },

    onShow: function () {
      showPick();
      detectMoonlight();
    },

    onBack: function () {
      if (mode === 'stream' || mode === 'guide') { showPick(); return true; }
      return false;
    }
  };
})(window.LL = window.LL || {});
