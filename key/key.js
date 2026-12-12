(function () {
  'use strict';

  var TARGET = 'CELHomeTV1.CELHome';
  var HOME = 'com.samsung.tv.csfs';
  var WAIT_MS = 3000;
  var EXIT_MS = 300;

  function exitApp() {
    try {
      tizen.application.getCurrentApplication().exit();
    } catch (e) {}
  }

  function start() {
    function done() {
      setTimeout(function () {
        try {
          tizen.application.kill(HOME);
        } catch (e) {}
        setTimeout(exitApp, EXIT_MS);
      }, WAIT_MS);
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
