// Extra big screens. The first screen runs the games. Every other screen shows a copy of it: the page is
// sent as markup, and each 3D canvas as live video, over a WebRTC link. Games need no code for this.
// If the two devices can't link directly, the same public relays the phones fall back on carry the copy,
// with the canvases as a few small pictures a second.
(function () {
  'use strict';
  const BIG = 250 * 250;                 // canvases at least this large (on screen) go as video, smaller ones as pictures
  const MAX_SCREENS = 6;
  const PIC_WIDTH = 720, PIC_GAP = 170; // relay pictures: width in pixels and ms between them

  // ---------------- the screen that runs the game ----------------
  function source(onCount) {
    const screens = new Set();
    const keys = new WeakMap(); let nextKey = 1, timer = 0, pics = new Map(), picAt = 0;
    const keyOf = (c) => keys.get(c) || (keys.set(c, nextKey), nextKey++);
    const streams = new WeakMap();
    const streamOf = (c) => { if (!streams.has(c)) streams.set(c, c.captureStream(30)); return streams.get(c); };
    const players = new WeakMap(), shrink = document.createElement('canvas'); let relayAt = 0;
    // A 3D canvas can't be read back at any moment, but a video of it can.
    function pictureOf(canvas) {
      let v = players.get(canvas);
      if (!v) { v = document.createElement('video'); v.muted = true; v.playsInline = true; v.srcObject = streamOf(canvas); v.play().catch(() => {}); players.set(canvas, v); }
      if (v.readyState < 2) return null;
      const w = Math.min(PIC_WIDTH, canvas.width); shrink.width = w; shrink.height = Math.round(w * canvas.height / canvas.width);
      shrink.getContext('2d').drawImage(v, 0, 0, shrink.width, shrink.height);
      return shrink.toDataURL('image/jpeg', 0.55);
    }

    function read(doc, video, freshPics) {
      const live = doc.body.querySelectorAll('canvas'), body = doc.body.cloneNode(true), copy = body.querySelectorAll('canvas');
      live.forEach((c, i) => {
        const k = keyOf(c), r = c.getBoundingClientRect(), o = copy[i];
        o.setAttribute('data-m', k); o.setAttribute('width', c.width); o.setAttribute('height', c.height);
        if (!c.width || !c.height || !r.width || !r.height) return;
        if (r.width * r.height >= BIG && c.captureStream) video.set(k, c);
        else {
          if (freshPics || !pics.has(k)) { try { pics.set(k, c.toDataURL()); } catch (e) {} }
          o.setAttribute('data-src', pics.get(k) || '');
        }
      });
      const ticks = doc.body.querySelectorAll('input,option');
      body.querySelectorAll('input,option').forEach((o, i) => {
        const n = ticks[i];
        if (o.tagName === 'OPTION') o.toggleAttribute('selected', n.selected);
        else if (n.type !== 'file') { o.toggleAttribute('checked', n.checked); o.setAttribute('value', n.value); }   // a file box can't be filled in
      });
      body.querySelectorAll('[hidden]').forEach((n) => n.replaceChildren());
      body.querySelectorAll('script').forEach((n) => n.remove());
      body.querySelectorAll('iframe').forEach((n) => n.removeAttribute('src'));
      const head = [...doc.querySelectorAll('style,link[rel="stylesheet"]')].map((n) => n.outerHTML).join('');
      return { base: doc.baseURI, head, body: body.outerHTML };
    }

    function snapshot() {
      const video = new Map(), t = performance.now(), fresh = t - picAt > 250;
      if (fresh) picAt = t;
      const top = read(document, video, fresh);
      const frame = document.getElementById('frame'), inner = !document.getElementById('play').hidden && frame.contentDocument;
      const game = inner && inner.body && inner.URL !== 'about:blank' ? read(inner, video, fresh) : null;
      return { parts: { top, game }, video, size: [innerWidth, innerHeight] };
    }

    function sendVideo(s, video) {
      for (const [k, call] of s.calls) if (!video.has(k)) { call.close(); s.calls.delete(k); }
      for (const [k, canvas] of video) {
        if (s.calls.has(k)) continue;
        const call = s.peer.call(s.conn.peer, streamOf(canvas), { metadata: { k } });
        if (!call) continue;
        s.calls.set(k, call);
        // keep text sharp, and don't encode more pixels than a full HD screen shows
        const tune = () => call.peerConnection && call.peerConnection.getSenders().forEach((x) => {
          const p = x.getParameters(); if (!x.track || !p.encodings || !p.encodings.length) return;
          p.encodings[0].maxBitrate = 8e6; p.encodings[0].scaleResolutionDownBy = Math.max(1, canvas.width / 1920);
          p.degradationPreference = 'maintain-resolution';          // under load, drop frames before detail
          if (s.rtt > 150) {                                        // a far-off screen: stay current rather than sharp
            p.encodings[0].maxBitrate = 2e6; p.encodings[0].scaleResolutionDownBy = Math.max(1, canvas.width / 960); p.degradationPreference = 'balanced';
          }
          x.setParameters(p).catch(() => {});
        });
        setTimeout(tune, 300); setTimeout(tune, 2000); setTimeout(tune, 6000);
      }
    }

    function tick() {
      const snap = snapshot(), t = performance.now(), relayed = t - relayAt >= PIC_GAP;
      if (relayed) relayAt = t;
      const shots = relayed && [...screens].some((s) => s.relayed) ? [...snap.video].map(([k, c]) => [k, pictureOf(c)]) : [];
      for (const s of screens) {
        if (!s.conn.open) continue;
        if (s.relayed) {
          if (!relayed) continue;
          // never queue up: while a few messages are still on their way, wait, and send the newest picture after
          if (s.acked != null && s.sent - s.acked >= 4 && t - s.sentAt < 3000) continue;
          for (const [k, src] of shots) if (src && s.last['pic' + k] !== src) { s.last['pic' + k] = src; s.sentAt = t; s.conn.send({ t: 'pic', k, src, q: ++s.sent }); }
          if (t - s.whole > 5000) { s.whole = t; s.last = {}; }        // relays may lose a message, so repeat everything now and then
        } else {
          sendVideo(s, snap.video);
          const dc = s.conn.dataChannel; if ((dc && dc.bufferedAmount > 5e5) || s.conn.bufferSize > 8) continue;   // slow screen: skip ahead
        }
        const msg = { t: 'snap' }; let changed = false;
        for (const name of ['top', 'game']) {
          const part = snap.parts[name], text = part ? part.head + part.body : '';
          if (s.last[name] !== text) { s.last[name] = text; msg[name] = part; changed = true; }
        }
        const size = snap.size.join();
        if (s.last.size !== size) { s.last.size = size; changed = true; }
        msg.size = snap.size;
        if (changed) { if (s.relayed) { msg.q = ++s.sent; s.sentAt = t; } s.conn.send(msg); }
      }
    }

    // A tap on another screen presses the same button here.
    function press(x, y) {
      let doc = document, n = doc.elementFromPoint(x, y);
      if (n && n.tagName === 'IFRAME') { const r = n.getBoundingClientRect(); doc = n.contentDocument; n = doc && doc.elementFromPoint(x - r.left, y - r.top); }
      const b = n && n.closest('button,label,input[type="checkbox"],input[type="radio"]');
      if (b) b.click();
    }

    function drop(s) {
      if (!screens.delete(s)) return;
      s.calls.forEach((c) => c.close()); try { s.conn.close(); } catch (e) {}
      if (!screens.size) { clearInterval(timer); timer = 0; }
      onCount(screens.size);
    }

    function add(conn, peer) {
      if (screens.size >= MAX_SCREENS) return conn.on('open', () => { conn.send({ t: 'full' }); setTimeout(() => conn.close(), 500); });
      const s = { conn, peer, calls: new Map(), last: {}, heard: performance.now(), relayed: !!conn.relayed, whole: 0, sent: 0, sentAt: 0, acked: null, rtt: null, trips: [] };
      conn.on('open', () => { screens.add(s); onCount(screens.size); if (!timer) timer = setInterval(tick, 66); });
      conn.on('data', (m) => {
        s.heard = performance.now();
        if (m && m.t === 'ack' && Number.isFinite(m.q)) s.acked = Math.max(s.acked || 0, m.q);
        if (m && m.t === 'pong') { const t = performance.now() - m.at; if (t >= 0 && t < 10000) s.rtt = window.SwingNet.typical(s.trips, t); }
        if (m && m.t === 'press' && Number.isFinite(m.x) && Number.isFinite(m.y)) press(m.x, m.y);
      });
      conn.on('close', () => drop(s)); conn.on('error', () => drop(s));
      const watch = setInterval(() => {
        if (performance.now() - s.heard > 9000) { clearInterval(watch); return drop(s); }
        if (screens.has(s) && s.conn.open) s.conn.send({ t: 'ping', at: performance.now() });
      }, 1000);
    }

    // Screens that can only be reached through a relay, dressed up to look like a direct link.
    let listening = false;
    function relay(code) {
      if (listening) return; listening = true;
      const Net = window.SwingNet, root = Net.prefix + code + '/', links = new Map();
      Net.clients((c) => c.subscribe(root + 'screen-up')).forEach((c) => c.on('message', (topic, data) => {
        let msg; try { msg = JSON.parse(data.toString()); } catch (e) { return; }
        const { i, m } = msg || {}; if (!/^[a-z0-9]{8,24}$/.test(i || '') || !m) return;
        if (m.t === 'echo') return Net.publish(c, root + 'screen-down/' + i, { t: 'echo', at: m.at });
        let link = links.get(i);
        if (link && m.t === 'hi') link.via = c;                  // the screen says hello on its quickest relay
        if (!link) {
          if (m.t !== 'hi') return;
          const on = {};
          link = { relayed: true, open: true, via: c, on: (name, fn) => (on[name] = fn), emit: (name, x) => on[name] && on[name](x),
            send: (x) => Net.publish(link.via, root + 'screen-down/' + i, x),
            close: () => { link.open = false; links.delete(i); } };
          links.set(i, link); add(link); link.emit('open');
        }
        if (m.t === 'bye') { link.emit('close'); return link.close(); }
        link.emit('data', m);
      }));
    }
    // The slowest of the far-off screens, if there is one.
    const far = () => [...screens].filter((s) => s.rtt > 150).sort((a, b) => b.rtt - a.rtt)[0] || null;
    return { add, relay, far };
  }

  // ---------------- an extra screen ----------------
  // Make `old` look like `next`, keeping elements where possible so canvases and animations carry on.
  function morph(old, next) {
    if (old.nodeType !== next.nodeType || old.nodeName !== next.nodeName) return old.replaceWith(old.ownerDocument.importNode(next, true));
    if (old.nodeType !== 1) { if (old.nodeValue !== next.nodeValue) old.nodeValue = next.nodeValue; return; }
    for (const a of [...old.attributes]) if (!next.hasAttribute(a.name)) old.removeAttribute(a.name);
    for (const a of next.attributes) if (old.getAttribute(a.name) !== a.value) old.setAttribute(a.name, a.value);
    if (old.tagName === 'INPUT' && old.type !== 'file') { old.checked = next.hasAttribute('checked'); old.value = next.getAttribute('value') || ''; }
    if (old.tagName === 'IFRAME') return;
    const want = next.childNodes;
    while (old.childNodes.length > want.length) old.lastChild.remove();
    for (let i = 0; i < want.length; i++) {
      if (old.childNodes[i]) morph(old.childNodes[i], want[i]);
      else old.appendChild(old.ownerDocument.importNode(want[i], true));
    }
  }
  // Markup from the other screen is shown, never run.
  function parse(part) {
    const d = new DOMParser().parseFromString(`<head>${part.head}</head>${part.body}`, 'text/html');
    d.querySelectorAll('script,object,embed,meta,base').forEach((n) => n.remove());
    d.querySelectorAll('*').forEach((n) => { for (const a of [...n.attributes]) if (/^on/i.test(a.name) || /^\s*javascript:/i.test(a.value) || a.name === 'srcdoc') n.removeAttribute(a.name); });
    d.querySelectorAll('iframe').forEach((n) => n.removeAttribute('src'));
    return d;
  }
  // An empty page for the copy, with scripts forbidden by policy. (A sandbox would do that too, but it also stops canvases drawing.)
  function pane(doc, host, css) {
    const f = doc.createElement('iframe'); f.style.cssText = css; host.append(f);
    const m = f.contentDocument.createElement('meta'); m.httpEquiv = 'Content-Security-Policy'; m.content = "script-src 'none'; object-src 'none'";
    f.contentDocument.head.append(m); return f;
  }
  function paint(frame, part, state) {
    const doc = frame.contentDocument, d = parse(part);
    if (state.head !== part.base + part.head) {
      state.head = part.base + part.head;
      const base = doc.createElement('base'); base.href = new URL(part.base).href;
      doc.head.replaceChildren(base, ...[...d.head.children].map((n) => doc.importNode(n, true)));
    }
    morph(doc.body, d.body);
  }

  function screen(code) {
    const q = new URLSearchParams(location.search), testPeer = q.get('peer');
    const HOST = 'swingset-v1-' + code;
    document.body.replaceChildren();
    document.body.style.cssText = 'margin:0;overflow:hidden;background:#000';
    const stage = document.createElement('div'); stage.style.cssText = 'position:absolute;transform-origin:0 0';
    const cover = document.createElement('div'); cover.style.cssText = 'position:fixed;inset:0;cursor:pointer';
    const note = document.createElement('div');
    note.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:8vw;background:#b8412c;color:#fff6ec;font:700 clamp(18px,3vw,34px)/1.4 Barlow,system-ui,sans-serif;pointer-events:none';
    const full = document.createElement('button'); full.textContent = 'Full screen';
    full.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:2;padding:10px 16px;border-radius:8px;background:#fff6ec;color:#2a100b;border:0;font-weight:700';
    full.onclick = () => { const r = document.documentElement; (r.requestFullscreen || r.webkitRequestFullscreen || (() => {})).call(r); };
    document.body.append(stage, cover, note); if (document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen) document.body.append(full);
    let hide = 0; const wake = () => { full.hidden = !!document.fullscreenElement; clearTimeout(hide); hide = setTimeout(() => (full.hidden = true), 3500); };
    addEventListener('pointermove', wake); addEventListener('pointerdown', wake); wake();
    const awake = () => { if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {}); };
    awake(); document.addEventListener('visibilitychange', () => { if (!document.hidden) awake(); });

    let top = null, game = null, size = [1280, 720], conn = null, peer = null, heard = 0, tried = performance.now(), isFull = false;
    let topState = {}, gameState = {};
    const videos = new Map(), drawn = new WeakMap(), pics = new Map();
    const say = (t) => { note.hidden = !t; note.textContent = t || ''; };
    function fit() {
      const [w, h] = size, k = Math.min(innerWidth / w, innerHeight / h);
      stage.style.width = w + 'px'; stage.style.height = h + 'px';
      stage.style.transform = `translate(${(innerWidth - w * k) / 2}px,${(innerHeight - h * k) / 2}px) scale(${k})`;
      return k;
    }
    addEventListener('resize', fit);
    cover.onclick = (e) => { const r = stage.getBoundingClientRect(), k = r.width / size[0]; tell({ t: 'press', x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k }); };

    function show(m) {
      heard = performance.now(); say('');
      size = m.size; fit();
      if (!top) { top = pane(document, stage, 'border:0;width:100%;height:100%;display:block;background:#111'); topState = {}; }
      if (m.top) paint(top, m.top, topState);
      if (m.game === null && game) { game = null; gameState = {}; }
      if (m.game) {
        const slot = top.contentDocument.getElementById('frame'); if (!slot) return;
        // the game page is a second sandboxed page inside the menu page, where the game itself sits
        if (!game || game.ownerDocument !== top.contentDocument) {
          const f = pane(top.contentDocument, top.contentDocument.documentElement, 'position:fixed;border:0;background:#111;z-index:4'); f.id = 'mirror-game';
          game = f; gameState = {};
        }
        paint(game, m.game, gameState);
      }
      const f = top.contentDocument.getElementById('mirror-game'), slot = top.contentDocument.getElementById('frame');
      if (f && !game) f.remove();
      else if (f && slot) { const r = slot.getBoundingClientRect(); Object.assign(f.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' }); }
    }

    // Fill the copied canvases from the video and pictures.
    (function draw() {
      requestAnimationFrame(draw);
      for (const f of [top, game]) {
        const doc = f && f.contentDocument; if (!doc) continue;
        for (const c of doc.querySelectorAll('canvas[data-m]')) {
          const v = videos.get(+c.dataset.m), src = c.dataset.src;
          const p = pics.get(+c.dataset.m);
          if (v && v.readyState >= 2) c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
          else if (p && p.complete && p.naturalWidth) c.getContext('2d').drawImage(p, 0, 0, c.width, c.height);
          else if (src) {
            const mark = src + c.width + 'x' + c.height; if (drawn.get(c) === mark) continue; drawn.set(c, mark);
            const i = new Image(); i.onload = () => { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height); }; i.src = src;
          }
        }
      }
    })();

    function dial() {
      tried = performance.now();
      if (peer) peer.destroy();
      videos.clear(); conn = null;
      const me = (peer = new window.Peer(window.SwingNet.peerOptions));
      me.on('error', () => {});
      me.on('call', (call) => {
        const k = +call.metadata.k;
        call.answer();
        call.on('stream', (s) => {
          const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.autoplay = true; v.srcObject = s;
          v.play().catch(() => {}); videos.set(k, v);
          s.getVideoTracks().forEach((track) => track.addEventListener('ended', () => { if (videos.get(k) === v) videos.delete(k); }));
        });
        call.on('close', () => videos.delete(k));
      });
      me.on('open', () => {
        const c = me.connect(HOST, { reliable: true, metadata: { screen: 1 } });
        c.on('open', () => { conn = c; heard = performance.now(); c.send({ t: 'hi' }); });
        c.on('data', (m) => { if (m.t === 'full') { isFull = true; say('This room already has as many screens as it can show.'); } else if (m.t === 'snap' && me === peer) show(m); });
      });
    }
    // The way round when a direct link can't be made.
    const Net = window.SwingNet, root = Net.prefix + code + '/', id = Net.letters(14, 'abcdefghijklmnopqrstuvwxyz0123456789');
    let relays = null, via = null;
    const up = (c, m) => Net.publish(c, root + 'screen-up', { i: id, m });
    const direct = () => conn && conn.open;
    function tell(m) { if (direct()) conn.send(m); else if (via) up(via, m); }
    function take(m) {
      if (!m) return;
      if (m.q) tell({ t: 'ack', q: m.q });
      if (m.t === 'ping') tell({ t: 'pong', at: m.at });
      else if (m.t === 'full') { isFull = true; say('This room already has as many screens as it can show.'); }
      else if (m.t === 'snap') show(m);
      else if (m.t === 'pic' && /^data:image\/jpeg;base64,/.test(m.src)) { const i = new Image(); i.onload = () => pics.set(m.k, i); i.src = m.src; heard = performance.now(); }
    }
    const trips = new Map();
    function echoed(c, trip) {
      trips.set(c, trips.has(c) ? trips.get(c) * 0.6 + trip * 0.4 : trip);
      if (!via || !trips.has(via) || trips.get(c) < trips.get(via) * 0.75) via = c;
    }
    function useRelays() {
      if (relays) return;
      relays = Net.clients((c) => c.subscribe(root + 'screen-down/' + id, (err) => { if (!err && !direct()) up(c, { t: 'hi' }); }));
      relays.forEach((c) => c.on('message', (topic, data) => {
        if (direct()) return;
        let m; try { m = JSON.parse(data.toString()); } catch (e) { return; }
        if (m.t === 'echo') return echoed(c, performance.now() - m.at);
        if (!via) via = c;
        take(m);
      }));
    }
    function dropRelays() {
      if (!relays) return;
      if (via) up(via, { t: 'bye' });
      const old = relays; relays = via = null; pics.clear();
      setTimeout(() => old.forEach((c) => c.end()), 500);
    }
    addEventListener('pagehide', () => tell({ t: 'bye' }));

    function dial() {
      tried = performance.now();
      if (peer) peer.destroy();
      videos.clear(); conn = null;
      if (!window.Peer || testPeer === 'off') return;
      const me = (peer = new window.Peer(window.SwingNet.peerOptions));
      me.on('error', () => {});
      me.on('call', (call) => {
        const k = +call.metadata.k;
        call.answer();
        call.on('stream', (s) => {
          const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.autoplay = true; v.srcObject = s;
          v.play().catch(() => {}); videos.set(k, v);
          s.getVideoTracks().forEach((track) => track.addEventListener('ended', () => { if (videos.get(k) === v) videos.delete(k); }));
        });
        call.on('close', () => videos.delete(k));
      });
      me.on('open', () => {
        const c = me.connect(HOST, { reliable: true, metadata: { screen: 1 } });
        c.on('open', () => { dropRelays(); conn = c; heard = performance.now(); c.send({ t: 'hi' }); });
        c.on('data', (m) => { if (me === peer) take(m); });
      });
    }
    say(`Looking for room ${code}…`);
    dial();
    const born = performance.now();
    setInterval(() => {
      const t = performance.now();
      // a still menu sends nothing, so only a closed link counts as lost
      if (direct()) {
        // linked but sent nothing: the first screen is still running the page from before this feature
        if (!top && !isFull && t - heard > 6000) say(`Found room ${code}, but its screen is running an old copy of the game. Reload the first screen.`);
        return conn.send({ t: 'hi' });
      }
      if (t - born > 3500) useRelays();
      if (relays) relays.forEach((c) => up(c, { t: 'echo', at: t }));
      if (via) up(via, { t: 'hi' }); else if (relays) relays.forEach((c) => up(c, { t: 'hi' }));
      if (isFull) return;
      if (t - born > 10000 && (!heard || t - heard > 12000)) {
        via = null;
        say(`Can't reach room ${code}. Check the code, and reload the first screen if it has been open for a while. Still trying…`);
      }
      if (t - tried > 20000) dial();      // keep trying for the sharper direct link
    }, 2000);
  }

  window.Mirror = { source, screen };
})();
