// The phone shell: joins once, owns the motion sensors, and loads the controller for whichever game is on.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search);
  const store = { get(k) { try { return localStorage.getItem('ss-' + k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem('ss-' + k, v); } catch (e) {} } };
  let id = store.get('id'); if (!/^[a-z0-9]{8,24}$/.test(id || '')) { id = window.SwingNet.letters(14, 'abcdefghijklmnopqrstuvwxyz0123456789'); store.set('id', id); }
  let code = (q.get('r') || '').toUpperCase(), lefty = store.get('lefty') === '1', link = null, now = null, api = null, seat = 0, seen = 0;
  $('name').value = store.get('name') || ''; $('codeRow').hidden = !!code;
  const hand = () => { $('left').setAttribute('aria-pressed', lefty); $('right').setAttribute('aria-pressed', !lefty); };
  $('left').onclick = () => { lefty = true; hand(); }; $('right').onclick = () => { lefty = false; hand(); }; hand();
  const show = (s) => ['start', 'lob', 'game'].forEach((n) => ($(n).hidden = n !== s));

  // ---- sensors ----
  function forward(e) {
    const inner = $('frame').contentWindow; if (e.type === 'deviceorientation' && e.beta != null) tilt = performance.now(); if (e.type === 'devicemotion' ? e.accelerationIncludingGravity && e.accelerationIncludingGravity.x != null : e.beta != null) seen = performance.now();
    if (!api || !inner) return;
    try {
      const c = new inner.Event(e.type);
      const keys = e.type === 'devicemotion' ? ['acceleration', 'accelerationIncludingGravity', 'rotationRate', 'interval'] : ['alpha', 'beta', 'gamma', 'absolute'];
      for (const k of keys) Object.defineProperty(c, k, { value: e[k] });
      // When the sensor fired, not when we got round to it, moved onto the inner page's own clock, which starts later than ours.
      const now = inner.performance.now(); let at = (e.at || e.timeStamp) + performance.timeOrigin - inner.performance.timeOrigin; if (!(Math.abs(at - now) < 1000)) at = now;
      Object.defineProperty(c, 'timeStamp', { value: at });
      inner.dispatchEvent(c);
    } catch (err) {}
  }
  let tilt = 0, denied = false;                           // when a tilt reading last arrived, and whether the phone said no
  async function sensors() {
    denied = false;
    try {
      // iPhones ask the person, and only in response to a tap.
      const asks = [window.DeviceOrientationEvent, window.DeviceMotionEvent].map((E) => E && E.requestPermission && E.requestPermission()).filter(Boolean);
      if ((await Promise.all(asks)).some((r) => r !== 'granted')) { denied = true; return false; }
    } catch (e) { denied = true; return false; }
    addEventListener('devicemotion', forward); addEventListener('deviceorientation', forward);
    // Some phones take a second or two to send the first reading, so wait for one rather than giving up.
    const from = performance.now();
    while (tilt < from && performance.now() - from < 3000) await new Promise((r) => setTimeout(r, 100));
    return tilt >= from;
  }
  // Phones only hand over motion after a tap, and can quietly lose it, so the question is asked again on every visit to the lobby.
  function ask() {
    $('ask').hidden = false; $('enable').disabled = false; $('enable').textContent = 'Turn on motion';
    $('why').textContent = 'Tap the button, and choose Allow if your phone asks.';
  }
  async function enable() {
    const was = window.PAD.motion, asked = sensors();     // first, while this still counts as a tap
    $('enable').disabled = true; $('enable').textContent = 'Checking…'; awake();
    const on = window.PAD.motion = await asked;
    $('fix').hidden = on; if (link) link.send({ t: 'motion', on });
    status();
    if (on) {
      $('ask').hidden = true;
      if (!was && now) { api = null; $('frame').src = $('frame').src; }   // the game's controls start again, now with motion
      return;
    }
    $('ask').hidden = false; $('enable').disabled = false; $('enable').textContent = 'Try again';
    $('why').textContent = denied ? 'This phone said no. Close this tab completely, scan the code again and choose Allow.'
      : 'No motion readings arrived. Open this page in Safari or Chrome itself, not inside another app such as WeChat, and check that motion sensors are allowed for the browser.';
  }
  const awake = () => { if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {}); };

  // ---- what a game's controller page sees ----
  window.PAD = {
    motion: false, get kind() { return link.kind; }, get gap() { return link.gap; }, get lefty() { return lefty; },
    get color() { return window.SEAT_COLORS[seat]; }, get slot() { return now ? now.slot : 0; }, get name() { return $('name').value; },
    attach(fn) {
      const mine = now; api = fn;
      link.send({ h: 'ready', n: mine.n });
      return { send: (m, loose) => { if (now === mine) link.send({ g: m, n: mine.n }, loose); } };
    },
  };

  const STATUS = { connecting: 'Connecting…', direct: 'Connected', relay: 'Connected through the internet relay', lost: 'Reconnecting…',
    unreachable: "Can't reach the big screen. Check that it is open and the room code matches.", full: 'All four lanes are taken.' };
  let said = '';
  function status() { if (said) $('net').textContent = STATUS[said] + (window.PAD.motion ? '. Motion is on.' : '. Motion is off, so games use swipes.'); }
  function onMessage(m) {
    if (m.t === 'welcome') { seat = m.seat; document.body.style.setProperty('--c', window.SEAT_COLORS[seat]); $('me').lastElementChild.textContent = $('bname').textContent = $('name').value || 'Player ' + (seat + 1); }
    else if (m.h === 'lobby') lobby();
    else if (m.h === 'watch') { lobby(); $('head').textContent = 'You play next'; $('list').hidden = true; }
    else if (m.h === 'game') {
      if (now && now.n === m.n && now.slot === m.slot) return link.send({ h: 'ready', n: m.n });      // came back mid-game
      const g = window.GAMES.find((x) => x.id === m.id); if (!g) return;
      leaveFull(); api = null; now = { n: m.n, slot: m.slot }; show('game'); $('ask').hidden = true; $('fix').hidden = window.PAD.motion;
      $('frame').src = `games/${g.id}/${g.pad}?r=HUB&h=hub&p=${m.slot + 1}&n=${m.n}`;
      const T = window.Tutorial; if (T) { $('how').hidden = !T.has(g.id); $('how').onclick = () => T.show(g.id, g.name); T.open(g.id, g.name); }
    } else if ('g' in m && now && m.n === now.n && api) api(m.g);
  }
  function leaveFull() { try { if (document.fullscreenElement) document.exitFullscreen(); screen.orientation.unlock(); } catch (e) {} }
  function lobby() {
    const back = !$('game').hidden;                      // coming back from a game, not just a repeat of the same news
    leaveFull(); now = api = null; $('frame').src = 'about:blank'; show('lob'); if (window.Tutorial) window.Tutorial.hide();
    $('head').textContent = 'Pick a game'; $('list').hidden = false;
    if (back) ask();
  }
  $('list').append(...window.GAMES.map((g) => {
    const b = document.createElement('button'), n = document.createElement('span'), t = document.createElement('span');
    n.className = 'num'; n.textContent = g.name; t.textContent = g.move; b.append(n, t);
    b.onclick = () => link.send({ h: 'pick', id: g.id }); return b;
  }));
  let armed = 0;
  $('menu').onclick = () => {                                   // two taps, so a thumb mid-swing can't end the game
    if (Date.now() - armed < 2500) { $('menu').textContent = 'All games'; armed = 0; return link.send({ h: 'menu' }); }
    armed = Date.now(); $('menu').textContent = 'Tap again to leave'; setTimeout(() => ($('menu').textContent = 'All games'), 2500);
  };

  $('enable').onclick = $('fix').onclick = enable;
  $('skip').onclick = () => ($('ask').hidden = true);
  $('join').onclick = async () => {
    if (!code) code = $('code').value.trim().toUpperCase();
    if (!/^[A-Z]{5}$/.test(code)) { code = ''; $('note').textContent = 'The room code is the 5 letters on the big screen.'; return $('code').focus(); }
    store.set('name', $('name').value.trim()); store.set('lefty', lefty ? '1' : '0');
    $('join').disabled = true; $('join').textContent = 'Joining…'; awake();
    window.PAD.motion = await sensors();
    show('lob'); $('fix').hidden = window.PAD.motion; if (!window.PAD.motion) ask();
    link = window.SwingNet.pad({
      code, id, info: () => ({ name: $('name').value.trim(), lefty, motion: window.PAD.motion }), onMessage,
      onStatus: (s) => { said = s; status(); $('bnet').textContent = s === 'direct' || s === 'relay' ? '' : STATUS[s]; },
    });
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && link) awake(); });
  document.addEventListener('contextmenu', (e) => e.preventDefault());
})();
