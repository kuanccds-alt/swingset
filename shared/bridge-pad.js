// Loaded first in every phone game page. The outer page owns the sensors and the link; this passes both in.
(function () {
  'use strict';
  const shell = window.parent !== window && window.parent.PAD;
  if (!shell) { location.replace('../../play.html'); return; }
  window.SHELL = shell;
  // The shared look, added after the page's own styles so that it sits on top of them.
  const game = (location.pathname.match(/games\/([a-z0-9]+)\//) || [])[1] || '';
  document.documentElement.dataset.game = game;
  addEventListener('DOMContentLoaded', () => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '../../shared/phone.css'; document.head.append(l); });
  // Some phones also send sensor events straight to an inner page. Drop those so nothing is counted twice.
  for (const n of ['devicemotion', 'deviceorientation']) addEventListener(n, (e) => { if (e.isTrusted) e.stopImmediatePropagation(); }, true);
  for (const E of [window.DeviceMotionEvent, window.DeviceOrientationEvent]) if (E && E.requestPermission) E.requestPermission = () => Promise.resolve('granted');
  addEventListener('contextmenu', (e) => e.preventDefault());
})();
