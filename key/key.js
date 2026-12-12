(function () {
  'use strict';

  var TARGET = 'CELHomeTV1.CELHome';
  var WAIT_MS = 3000;

  function exitApp() {
    try {
      tizen.application.getCurrentApplication().exit();
    } catch (e) {}
  }

  function start() {
    function done() {
      setTimeout(exitApp, WAIT_MS);
    }

    try {
      tizen.application.launch(TARGET, done, done);
    } catch (e) {
      done();
    }
  }

  if (window.tizen && tizen.application) {
    start();
  } else {
    document.addEventListener('DOMContentLoaded', start);
  }
})();
