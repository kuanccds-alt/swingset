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
    ? { host: testPeer.split(':')[0], port: +testPeer.split(':')[1], path: '/', secure: false, config: { iceServers: [] } }
    // PeerJS's own servers, plus address finders that also answer from mainland China (Google's don't).
    : { config: { sdpSemantics: 'unified-plan', iceServers: [
      { urls: ['stun:stun.l.google.com:19302', 'stun:stun.miwifi.com:3478', 'stun:stun.cloudflare.com:3478'] },
      { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' }] } };
  const PREFIX = 'swingset-v1-', SEATS = 4;
  const now = () => performance.now();
  const parse = (d) => { try { const m = JSON.parse(d.toString()); return m && typeof m === 'object' ? m : null; } catch (e) { return null; } };
  const peerOn = () => window.Peer && testPeer !== 'off';
  // The quickest of the last few round trips: distance is always there, a busy page only now and then.
  function typical(list, t) { list.push(t); if (list.length > 7) list.shift(); return Math.min(...list); }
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
      if (fresh) p.last = 0;
      p.on = true; p.seen = now(); p.motion = m.motion; p.name = cleanName(m.name) || 'Player ' + (i + 1); p.lefty = !!m.lefty;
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
      if (m.t === 'echo') {                                  // the phone is timing its relays to pick the quickest
        if (via.publish) publish(via, root + 'down/' + id, { t: 'echo', at: m.at });
        if (p) p.seen = now();
        return;
      }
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
      if (m.t === 'pong') {                                  // how far away is this phone, there and back, in ms
        const t = now() - m.at; if (t >= 0 && t < 10000) p.rtt = typical(p.trips || (p.trips = []), t);
        return;
      }
      if (m.t === 'motion') { p.motion = !!m.on; return; }
      if (m.s) { if (m.s < p.last) return; p.last = m.s; }    // quick-channel readings can overtake each other
      data(p.seat, m);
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
      if (now() - p.seen > 7000) drop(p); else sendTo(p, { t: 'ping', at: now() });
    }), 1500);
    return { code, seats, send: (i, m) => sendTo(seats[i], m) };
  }

  // Phone.
  function pad({ code, id, info, onStatus, onMessage }) {
    const root = PREFIX + code + '/';
    let r = null, u = null, relay = null, heard = 0, peer = null, dead = false, shown = '';
    const born = now(), isDirect = () => r && r.open;
    const trips = [], timed = [];                          // round trip through each relay, and when it was measured
    let seq = Date.now();
    const show = (s) => { if (s !== shown) onStatus((shown = s)); };
    const hello = (fresh) => ({ t: 'hello', ...info(), fresh });
    const up = (c, m) => publish(c, root + 'up', { i: id, m });
    function receive(m, via) {
      if (!m || dead) return;
      heard = now();
      if (via && (!relay || (trips[via.rank] == null && trips[relay.rank] == null && via.rank < relay.rank))) relay = via;
      if (m.t === 'echo') { if (via) quickest(via, now() - m.at); return; }
      if (m.t === 'full') { dead = true; return show('full'); }
      show(isDirect() ? 'direct' : 'relay');
      if (m.t === 'ping') return api.send({ t: 'pong', at: m.at });
      onMessage(m);
    }
    function quickest(via, trip) {
      const k = via.rank, t = now();
      trips[k] = trips[k] == null ? trip : trips[k] * 0.6 + trip * 0.4; timed[k] = t;
      cs.forEach((c) => { if (t - timed[c.rank] > 7000) trips[c.rank] = null; });
      const best = cs.filter((c) => c.connected && trips[c.rank] != null).sort((a, b) => trips[a.rank] - trips[b.rank])[0];
      if (best && best !== relay && (!relay || trips[relay.rank] == null || trips[best.rank] < trips[relay.rank] * 0.75)) relay = best;
    }
    setInterval(() => { if (!dead && !isDirect() && !document.hidden) cs.forEach((c) => up(c, { t: 'echo', at: now() })); }, 2000);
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
        if (isDirect()) { if (loose && u && u.open) u.send({ ...m, s: ++seq }); else r.send(m); } else if (relay) up(relay, m);
      },
      hello() { if (isDirect()) r.send(hello(true)); else cs.forEach((c) => up(c, hello(true))); },
    };
    addEventListener('pagehide', () => api.send({ t: 'bye' }));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) api.hello(); });
    return api;
  }
  window.SwingNet = { host, pad, letters, clients, publish, prefix: PREFIX, peerOptions: PEER, typical, test: q.has('relay') ? '&relay=' + encodeURIComponent(testRelay) + '&peer=' + encodeURIComponent(testPeer || 'off') : '' };
})();
