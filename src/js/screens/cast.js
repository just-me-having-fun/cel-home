/*
 * CEL: Instant Share receiver. A fullscreen screen that shows a 4-digit code,
 * waits for a browser (phone/laptop) to join the relay with that code, then
 * plays the shared screen fullscreen over WebRTC.
 *   Sender page + signaling + TURN: https://137-23-35-2.sslip.io  (short: is.gd/celcast)
 * Runs in the TV web runtime (verified WebRTC-capable). ES5 only.
 */
(function (LL) {
  'use strict';

  var SIGNAL = 'wss://137-23-35-2.sslip.io';
  var ICE_URL = 'https://137-23-35-2.sslip.io/ice';

  var pc = null, ws = null, pin = null, active = false;
  var waitEl, stageEl, videoEl, pinsEl, footEl;

  function genPin() { return String(Math.floor(1000 + Math.random() * 9000)); }

  function showWaiting(msg, connecting) {
    stageEl.style.display = 'none';
    waitEl.style.display = 'flex';
    try { videoEl.srcObject = null; } catch (e) {}
    footEl.textContent = msg;
    footEl.className = 'cast-foot' + (connecting ? ' is-connecting' : '');
  }

  function showVideo(stream) {
    videoEl.srcObject = stream;
    waitEl.style.display = 'none';
    stageEl.style.display = 'block';
    try { videoEl.play(); } catch (e) {}
  }

  function sendMsg(o) { try { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); } catch (e) {} }

  function teardown() {
    if (pc) { try { pc.close(); } catch (e) {} pc = null; }
    if (ws) { try { ws.onclose = null; ws.close(); } catch (e) {} ws = null; }
  }

  function restart() {
    teardown();
    if (!active) return;
    showWaiting('Waiting for a device…', false);
    connect();
  }

  function connect() {
    if (!active) return;
    fetch(ICE_URL).then(function (r) { return r.json(); }).then(function (ice) {
      if (!active) return;
      pc = new RTCPeerConnection(ice);
      pc.ontrack = function (e) { showVideo(e.streams[0]); };
      pc.onicecandidate = function (e) { if (e.candidate) sendMsg({ type: 'ice', candidate: e.candidate }); };
      pc.onconnectionstatechange = function () {
        if (!pc) return;
        if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected' || pc.connectionState === 'closed') restart();
      };
      ws = new WebSocket(SIGNAL);
      ws.onopen = function () { sendMsg({ type: 'join', role: 'tv', pin: pin }); };
      ws.onclose = function () { if (active) setTimeout(connect, 2000); };
      ws.onmessage = function (ev) {
        var m; try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (m.type === 'peer-joined') showWaiting('A device is connecting…', true);
        if (m.type === 'offer') {
          pc.setRemoteDescription(m.sdp)
            .then(function () { return pc.createAnswer(); })
            .then(function (a) { return pc.setLocalDescription(a).then(function () { sendMsg({ type: 'answer', sdp: a }); }); })
            .catch(function () {});
        }
        if (m.type === 'ice' && m.candidate) { try { pc.addIceCandidate(m.candidate); } catch (e) {} }
        if (m.type === 'peer-left' || m.type === 'bye') restart();
      };
    }).catch(function () { if (active) setTimeout(connect, 3000); });
  }

  LL.screens = LL.screens || {};
  LL.screens.cast = {
    overlay: false,

    init: function () {
      waitEl = this.el.querySelector('.cast-wait');
      stageEl = this.el.querySelector('.cast-stage');
      videoEl = this.el.querySelector('#cast-video');
      pinsEl = this.el.querySelector('#cast-pins');
      footEl = this.el.querySelector('#cast-foot');
    },

    onShow: function () {
      active = true;
      pin = genPin();
      pinsEl.innerHTML = pin.split('').map(function (d) { return '<div class="cast-digit">' + d + '</div>'; }).join('');
      showWaiting('Waiting for a device…', false);
      connect();
    },

    onHide: function () {
      active = false;
      teardown();
    },

    // Swallow directional keys (nothing to navigate here); let Back fall through to the router.
    onKey: function (action) { return action !== 'back'; },

    onBack: function () { return false; }
  };
})(window.LL = window.LL || {});
