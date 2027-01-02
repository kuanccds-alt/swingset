// The big screen: menu, seats, and the frame that a game runs in.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const COL = window.SEAT_COLORS;
  const watching = (new URLSearchParams(location.search).get('watch') || '').toUpperCase();
  if (/^[A-Z]{5}$/.test(watching)) return window.Mirror.screen(watching);   // this device only copies another screen
  const wins = [0, 0, 0, 0], lastPlayed = [0, 0, 0, 0];
  let run = null, runs = 0, net = null, clock = 1;       // run: { game, n, slots, api, ready }

  for (const g of window.GAMES) {
    const b = el('button', 'tile'); b.dataset.id = g.id;
    // the cover is a still from the game itself
    const art = el('img'); art.src = 'covers/' + g.id + '.jpg'; art.alt = ''; art.decoding = 'async';
    const cap = el('span', 'cap'); cap.style.display = 'block';
    cap.append(el('h2', '', g.name), el('p', '', g.blurb));
    b.append(art, cap, el('small', '', g.max === 4 ? '1–4 players' : g.id === 'pool' ? '2 players' : '1–2 players'));
    b.onclick = () => launch(g.id);
    $('games').append(b);
  }

  const online = () => (net ? net.seats.map((s, i) => (s && s.on ? i : -1)).filter((i) => i >= 0) : []);
  function toast(t) { const n = $('toast'); n.textContent = t; n.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (n.hidden = true), 3200); }
  function draw() {
    $('lanes').replaceChildren(...[0, 1, 2, 3].map((i) => {
      const s = net && net.seats[i], on = !!(s && s.on), row = el('div', 'lane' + (on ? ' on' : ''));
      row.style.setProperty('--c', COL[i]);
      const slow = (on && s.motion === false ? ' · motion off' : '') + (on && s.rtt > 150 ? ` · slow link, ${Math.round(s.rtt)} ms` : '');
      row.append(el('span', 'num', i + 1), el('b', '', s ? s.name + (on ? slow : ' (away)') : 'Open lane'));
      if (wins[i]) row.append(el('span', 'wins', wins[i] + (wins[i] === 1 ? ' win' : ' wins')));
      row.append(el('span', 'dot')); return row;
    }));
    if (run) $('who').replaceChildren(...online().map((i) => {
      const n = el('span', run.slots.includes(i) ? '' : 'out'), d = el('i'); d.style.setProperty('--c', COL[i]);
      n.append(d, net.seats[i].name + (run.slots.includes(i) ? '' : ' (next up)')); return n;
    }));
  }
  const lobbyMsg = () => ({ h: 'lobby', players: net.seats.map((s, i) => s && { name: s.name, on: s.on, wins: wins[i] }) });
  function tell(i) {
    if (!run) return net.send(i, lobbyMsg());
    const slot = run.slots.indexOf(i);
    net.send(i, slot < 0 ? { h: 'watch', id: run.game.id } : { h: 'game', id: run.game.id, n: run.n, slot });
  }
  const tellAll = () => online().forEach(tell);
  function seatIn(i) {                                     // give a phone a place in the running game if one is free
    if (!run || run.slots.includes(i)) return;
    let k = run.slots.findIndex((s) => s < 0 || !net.seats[s] || !net.seats[s].on);
    if (k < 0 && run.slots.length < run.game.max) k = run.slots.length;
    if (k >= 0) { run.slots[k] = i; lastPlayed[i] = clock++; }
  }
  function launch(id) {
    const game = window.GAMES.find((g) => g.id === id); if (!game) return;
    // Two-seat games go to whoever has waited longest.
    const who = online().sort((a, b) => lastPlayed[a] - lastPlayed[b] || a - b).slice(0, game.max).sort((a, b) => a - b);
    run = { game, n: ++runs, slots: who, api: null, ready: new Set() };
    who.forEach((i) => (lastPlayed[i] = clock)); clock++;
    $('title').textContent = game.name; $('move').textContent = game.move;
    $('lobby').hidden = $('toast').hidden = true; $('play').hidden = false;
    $('frame').src = `games/${id}/index.html`;
    $('frame').onload = () => $('frame').contentWindow.focus();
    draw(); tellAll();
  }
  function menu() {
    if (!run) return;
    run = null; $('frame').src = 'about:blank'; $('play').hidden = true; $('lobby').hidden = false;
    draw(); tellAll();
  }
  $('menu').onclick = menu;

  // What a game sees. Slots are 0..max-1; the game never deals with phones or seats.
  window.HUB = {
    color: (slot) => COL[run ? run.slots[slot] ?? slot : slot],
    name: (slot) => { const s = run && net && net.seats[run.slots[slot]]; return s ? s.name : 'Player ' + (slot + 1); },
    // Extra seconds between this screen showing something and a far-off player's answer arriving. 0 when they are near.
    delay: (slot) => {
      const s = run && net && net.seats[run.slots[slot]], trip = ((s && s.rtt) || 0) / 1000;
      if (!(trip > 0.15)) return 0;
      const far = mirror.far();                            // if they watch a copy of this screen, the picture is late too
      return Math.min(1.5, trip / 2 + (far ? far.rtt / 2000 + (far.relayed ? 0.2 : 0.12) : 0));
    },
    lefty: (slot) => { const s = run && net && net.seats[run.slots[slot]]; return !!(s && s.lefty); },
    attach(api) {
      const mine = run; mine.api = api;
      setTimeout(() => mine.ready.forEach((slot) => api.join(slot)));
      return {
        send: (slot, m) => { if (run === mine && mine.slots[slot] >= 0) net.send(mine.slots[slot], { g: m, n: mine.n }); },
        win: (slots) => { if (run !== mine) return; slots.forEach((s) => { if (mine.slots[s] >= 0) wins[mine.slots[s]]++; }); draw(); },
        menu,
      };
    },
  };

  const mirror = window.Mirror.source((n) => { $('screens').textContent = n ? `${n + 1} screens are showing this room.` : ''; });
  const watch = (code) => { const u = new URL(location.href); u.searchParams.set('watch', code); location.href = u.href; };
  const askCode = (input) => { const c = input.value.trim().toUpperCase(); if (/^[A-Z]{5}$/.test(c)) watch(c); else input.focus(); };
  $('other').onsubmit = (e) => { e.preventDefault(); askCode($('othercode')); };
  $('mirrorgo').onclick = () => askCode($('in'));

  net = window.SwingNet.host({
    screen: mirror.add,
    ready(code) {
      mirror.relay(code);
      const url = new URL(`play.html?r=${code}${window.SwingNet.test}`, location.href).href;
      const q = window.qrcode(0, 'M'); q.addData(url); q.make();
      const img = el('img'); img.src = q.createDataURL(8, 0); img.alt = 'QR code to join room ' + code;
      $('qr').replaceChildren(img);
      $('code').textContent = $('code2').textContent = code;
      $('url').textContent = location.host + location.pathname.replace(/\/(index\.html)?$/, '') + '/play.html'; $('url').href = url;
    },
    join(i) {
      seatIn(i); draw(); tell(i);
      if (!run) { online().forEach((k) => k !== i && tell(k)); toast(net.seats[i].name + ' is in'); }
    },
    leave(i) {
      if (run) { const k = run.slots.indexOf(i); if (k >= 0 && run.ready.delete(k) && run.api) run.api.leave(k); }
      draw(); if (!run) tellAll();
    },
    data(i, m) {
      if (m.h === 'pick' && !run) return launch(m.id);
      if (m.h === 'menu') return menu();
      if (!run || m.n !== run.n) return;
      const slot = run.slots.indexOf(i); if (slot < 0) return;
      if (m.h === 'ready') { run.ready.add(slot); if (run.api) run.api.join(slot); }
      else if (m.g && typeof m.g === 'object' && run.api && run.ready.has(slot)) run.api.data(slot, m.g);
    },
  });
  setTimeout(() => { if ($('code').textContent[0] === '·') $('qr').textContent = 'No connection. Check the internet, then reload.'; }, 14000);

  setInterval(() => {                                  // keep the link speeds fresh
    if (run) return;
    draw();
    const far = mirror.far();
    if (far) $('screens').textContent = `Far screen: ${far.relayed ? 'through a relay' : 'direct'}, ${Math.round(far.rtt)} ms.`;
  }, 3000);

  // Browsers only allow sound after a click on this screen.
  const heard = () => { $('snd').hidden = true; };
  addEventListener('pointerdown', heard); addEventListener('keydown', heard);
  $('frame').addEventListener('load', () => { try { $('frame').contentWindow.addEventListener('pointerdown', heard); } catch (e) {} });

  if (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600) $('small').hidden = false;
  $('stay').onclick = () => ($('small').hidden = true);
  $('go').onclick = () => { const c = $('in').value.trim().toUpperCase(); if (/^[A-Z]{5}$/.test(c)) location.href = 'play.html?r=' + c; else $('in').focus(); };
  draw();
  window.hubTest = { launch, menu, get run() { return run; }, net, wins };
})();
