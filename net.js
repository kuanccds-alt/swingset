// One phone link for every game. A direct phone-to-screen link (WebRTC) is used when the network allows it.
// Many school, office and guest networks don't, so both sides also meet at public message relays
// (MQTT over secure WebSocket) and use one of those until, or unless, the direct link opens.
(function () {
  'use strict';
  const q = new URLSearchParams(location.search);
  const testRelay = q.get('relay'), testPeer = q.get('peer');           // automated tests use local servers
  const RELAYS = testRelay ? [{ url: testRelay, gap: 30 }] : [
    { url: 'wss://broker.hivemq.com:8884/mqtt', gap: 30 },              // gap: shortest ms between motion messages
    { url: 'wss://broker.emqx.io:8084/mqtt', gap: 110 },
  ];
  const PEER = testPeer && testPeer !== 'off'
    ? { host: testPeer.split(':')[0], port: +testPeer.split(':')[1], path: '/', secure: false, config: { iceServers: [] } } : {};
  const PREFIX = 'swingset-v1-', SEATS = 4;
  const now = () => performance.now();
  const parse = (d) => { try { const m = JSON.parse(d.toString()); return m && typeof m === 'object' ? m : null; } catch (e) { return null; } };
  const peerOn = () => window.Peer && testPeer !== 'off';
  const clients = (onUp) => RELAYS.map(({ url, gap }, rank) => {
    const c = window.mqtt.connect(url, { reconnectPeriod: 2000, connectTimeout: 8000, keepalive: 30 });
    c.on('connect', () => onUp(c)); c.on('error', () => {});
    return Object.assign(c, { gap, rank });
  });
  const publish = (c, topic, m) => { if (c && c.connected) c.publish(topic, JSON.stringify(m)); };
  const letters = (n, set) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (v) => set[v % set.length]).join('');
  const cleanName = (s) => String(s || '').replace(/[^\p{L}\p{N} _.'-]/gu, '').trim().slice(0, 12);

  // Big screen: four seats, one per phone. A phone that drops keeps its seat unless a new phone needs it.
  function host({ ready, join, leave, data, screen }) {
    let code = null;
    try { code = sessionStorage.getItem('ss-room'); } catch (e) {}
    if (!/^[A-Z]{5}$/.test(code || '')) code = letters(5, 'ABCDEFGHJKLMNPQRSTUVWXYZ');
    try { sessionStorage.setItem('ss-room', code); } catch (e) {}
    const root = PREFIX + code + '/', seats = Array(SEATS).fill(null);

    function hello(id, m) {
      let i = seats.findIndex((s) => s && s.id === id);
      if (i < 0) i = seats.findIndex((s) => !s);
      if (i < 0) i = seats.findIndex((s) => !s.on);
      if (i < 0) return null;
      let p = seats[i];
      if (!p || p.id !== id) p = seats[i] = { id, seat: i, on: false, r: null, u: null, relay: null, seen: 0, name: '', lefty: false };
      const fresh = !p.on || m.fresh;
      p.on = true; p.seen = now(); p.name = cleanName(m.name) || 'Player ' + (i + 1); p.lefty = !!m.lefty;
      return { p, fresh };
    }
    const direct = (p) => p.r && p.r.open;
    function sendTo(p, m) {
      if (!p || !p.on) return;
      if (direct(p)) p.r.send(m); else publish(p.relay, root + 'down/' + p.id, m);
    }
    function receive(id, m, via) {
      if (!/^[a-z0-9]{8,24}$/.test(id || '') || !m) return;
      let p = seats.find((s) => s && s.id === id);
      if (m.t === 'hello') {
        const h = hello(id, m);
        if (!h) { if (via.publish) publish(via, root + 'down/' + id, { t: 'full' }); else via.send({ t: 'full' }); return; }
        p = h.p;
        if (via.publish) p.relay = via; else p.r = via;
        sendTo(p, { t: 'welcome', seat: p.seat });
        if (h.fresh) join(p.seat, p);
        return;
      }
      if (!p || !p.on) return;
      p.seen = now();
      if (via.publish) p.relay = via;
      if (m.t === 'bye') return drop(p);
      if (m.t !== 'pong') data(p.seat, m);
    }
    function drop(p) { if (!p.on) return; p.on = false; try { p.r && p.r.close(); p.u && p.u.close(); } catch (e) {} p.r = p.u = null; leave(p.seat); }

    clients((c) => c.subscribe(root + 'up', (err) => { if (!err) ready(code); }))
      .forEach((c) => c.on('message', (t, d) => { const m = parse(d); if (m) receive(m.i, m.m, c); }));

    let peer = null;
    (function open() {
      if (!peerOn()) return;
      peer = new window.Peer(PREFIX + code, PEER);
      peer.on('open', () => ready(code));
      peer.on('disconnected', () => setTimeout(() => { if (!peer.destroyed) peer.reconnect(); }, 1500));
      peer.on('error', (e) => { if (e.type === 'unavailable-id') { peer.destroy(); setTimeout(open, 3000); } });
      peer.on('connection', (c) => {
        if (c.metadata && c.metadata.screen) { if (screen) screen(c, peer); return; }   // an extra big screen
        const id = c.metadata && c.metadata.id;
        c.on('data', (m) => receive(id, m, c));
        c.on('open', () => { const p = seats.find((s) => s && s.id === id); if (p && c.metadata.u) p.u = c; });
      });
    })();
    setInterval(() => seats.forEach((p) => {
      if (!p || !p.on) return;
      if (now() - p.seen > 7000) drop(p); else sendTo(p, { t: 'ping' });
    }), 1500);
    return { code, seats, send: (i, m) => sendTo(seats[i], m) };
  }

  // Phone.
  function pad({ code, id, info, onStatus, onMessage }) {
    const root = PREFIX + code + '/';
    let r = null, u = null, relay = null, heard = 0, peer = null, dead = false, shown = '';
    const born = now(), isDirect = () => r && r.open;
    const show = (s) => { if (s !== shown) onStatus((shown = s)); };
    const hello = (fresh) => ({ t: 'hello', ...info(), fresh });
    const up = (c, m) => publish(c, root + 'up', { i: id, m });
    function receive(m, via) {
      if (!m || dead) return;
      heard = now();
      if (via && (!relay || via.rank <= relay.rank)) relay = via;
      if (m.t === 'full') { dead = true; return show('full'); }
      show(isDirect() ? 'direct' : 'relay');
      if (m.t === 'ping') return api.send({ t: 'pong' });
      onMessage(m);
    }
    let first = true;
    const cs = clients((c) => c.subscribe(root + 'down/' + id, (err) => { if (!err && !isDirect()) { up(c, hello(first)); first = false; } }));
    cs.forEach((c) => c.on('message', (t, d) => receive(parse(d), c)));
    function dial() {
      if (!peerOn()) return;
      if (peer) peer.destroy();
      const me = (peer = new window.Peer(PEER));
      me.on('error', () => {});
      me.on('open', () => {
        const a = me.connect(PREFIX + code, { reliable: true, serialization: 'json', metadata: { id } });
        a.on('open', () => { r = a; a.send(hello(first)); first = false; });
        a.on('data', (m) => receive(m));
        a.on('close', () => { if (r === a) r = null; });
        // motion goes on a second channel that never waits for a lost packet
        const b = me.connect(PREFIX + code, { reliable: false, serialization: 'json', metadata: { id, u: 1 } });
        b.on('open', () => (u = b)); b.on('close', () => { if (u === b) u = null; });
      });
    }
    dial();
    let tried = born;
    setInterval(() => {
      const t = now();
      if (dead || document.hidden || t - (heard || born) < 5000 || t - tried < 3500) return;
      tried = t; show(heard ? 'lost' : t - born > 11000 ? 'unreachable' : 'connecting');
      relay = null; cs.forEach((c) => up(c, hello(true)));
      if (!isDirect()) dial();
    }, 1000);
    const api = {
      get kind() { return isDirect() ? 'direct' : 'relay'; },
      get gap() { return isDirect() ? 15 : relay ? relay.gap : 30; },
      send(m, loose) {
        if (dead) return;
        if (isDirect()) (loose && u && u.open ? u : r).send(m); else if (relay) up(relay, m);
      },
      hello() { if (isDirect()) r.send(hello(true)); else cs.forEach((c) => up(c, hello(true))); },
    };
    addEventListener('pagehide', () => api.send({ t: 'bye' }));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) api.hello(); });
    return api;
  }
  window.SwingNet = { host, pad, letters, clients, publish, prefix: PREFIX, test: q.has('relay') ? '&relay=' + encodeURIComponent(testRelay) + '&peer=' + encodeURIComponent(testPeer || 'off') : '' };
})();
