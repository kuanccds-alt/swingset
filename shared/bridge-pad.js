// Loaded first in every phone game page. The outer page owns the sensors and the link; this passes both in.
(function () {
  'use strict';
  const shell = window.parent !== window && window.parent.PAD;
  if (!shell) { location.replace('../../play.html'); return; }
  window.SHELL = shell;
  // Some phones also send sensor events straight to an inner page. Drop those so nothing is counted twice.
  for (const n of ['devicemotion', 'deviceorientation']) addEventListener(n, (e) => { if (e.isTrusted) e.stopImmediatePropagation(); }, true);
  for (const E of [window.DeviceMotionEvent, window.DeviceOrientationEvent]) if (E && E.requestPermission) E.requestPermission = () => Promise.resolve('granted');
  addEventListener('contextmenu', (e) => e.preventDefault());
})();
