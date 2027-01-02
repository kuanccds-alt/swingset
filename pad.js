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
    const inner = $('frame').contentWindow; if (e.type === 'devicemotion' ? e.accelerationIncludingGravity && e.accelerationIncludingGravity.x != null : e.beta != null) seen = performance.now();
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
  async function sensors() {
    try {
      // iPhones ask the person, and only in response to a tap.
      const asks = [window.DeviceOrientationEvent, window.DeviceMotionEvent].map((E) => E && E.requestPermission && E.requestPermission()).filter(Boolean);
      if ((await Promise.all(asks)).some((r) => r !== 'granted')) return false;
    } catch (e) { return false; }
    addEventListener('devicemotion', forward); addEventListener('deviceorientation', forward);
    await new Promise((r) => setTimeout(r, 700));
    return seen > 0;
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
  function onMessage(m) {
    if (m.t === 'welcome') { seat = m.seat; document.body.style.setProperty('--c', window.SEAT_COLORS[seat]); $('me').lastElementChild.textContent = $('bname').textContent = $('name').value || 'Player ' + (seat + 1); }
    else if (m.h === 'lobby') lobby();
    else if (m.h === 'watch') { lobby(); $('head').textContent = 'You play next'; $('list').hidden = true; }
    else if (m.h === 'game') {
      if (now && now.n === m.n && now.slot === m.slot) return link.send({ h: 'ready', n: m.n });      // came back mid-game
      const g = window.GAMES.find((x) => x.id === m.id); if (!g) return;
      leaveFull(); api = null; now = { n: m.n, slot: m.slot }; show('game');
      $('frame').src = `games/${g.id}/${g.pad}?r=HUB&h=hub&p=${m.slot + 1}&n=${m.n}`;
      const T = window.Tutorial; if (T) { $('how').hidden = !T.has(g.id); $('how').onclick = () => T.show(g.id, g.name); T.open(g.id, g.name); }
    } else if ('g' in m && now && m.n === now.n && api) api(m.g);
  }
  function leaveFull() { try { if (document.fullscreenElement) document.exitFullscreen(); screen.orientation.unlock(); } catch (e) {} }
  function lobby() {
    leaveFull(); now = api = null; $('frame').src = 'about:blank'; show('lob'); if (window.Tutorial) window.Tutorial.hide();
    $('head').textContent = 'Pick a game'; $('list').hidden = false;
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

  $('join').onclick = async () => {
    if (!code) code = $('code').value.trim().toUpperCase();
    if (!/^[A-Z]{5}$/.test(code)) { code = ''; $('note').textContent = 'The room code is the 5 letters on the big screen.'; return $('code').focus(); }
    store.set('name', $('name').value.trim()); store.set('lefty', lefty ? '1' : '0');
    $('join').disabled = true; $('join').textContent = 'Joining…'; awake();
    window.PAD.motion = await sensors();
    show('lob');
    link = window.SwingNet.pad({
      code, id, info: () => ({ name: $('name').value.trim(), lefty }), onMessage,
      onStatus: (s) => { $('net').textContent = STATUS[s] + (window.PAD.motion ? '' : '. No motion sensors found, so games will use swipes.'); $('bnet').textContent = s === 'direct' || s === 'relay' ? '' : STATUS[s]; },
    });
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && link) awake(); });
  document.addEventListener('contextmenu', (e) => e.preventDefault());
})();
