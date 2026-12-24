// Ping pong's phone link, routed through the platform. Same exports as the original so the game itself is unchanged.
export function hostLink(id, { ready, join }) {
  const phones = [null, null];
  const hub = parent.HUB.attach({
    join(seat) {
      if (seat > 1) return;
      if (phones[seat]) phones[seat].app.gone();
      const p = { send: (m) => hub.send(seat, m) };
      phones[seat] = p; p.app = join(seat, p); p.send({ t: 'welcome' });
    },
    leave(seat) { const p = phones[seat]; if (p) { phones[seat] = null; p.app.gone(); } },
    data(seat, m) { const p = phones[seat]; if (p) p.app.data(m); },
  });
  window.HUBLINK = hub;
  setInterval(() => phones.forEach((p) => p && p.send({ t: 'ping', at: performance.now() })), 1000);
  setTimeout(ready);
}
export function phoneLink(id, seat, { status, welcome, data }) {
  const link = SHELL.attach((m) => { status(SHELL.kind); if (m.t === 'welcome') welcome(); else data(m); });
  return { get gap() { return SHELL.gap; }, send: (m) => link.send(m, m.t === 'm'), wake() {} };
}
