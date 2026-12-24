// Racing's phone link, routed through the platform. Same shape as the original so the game itself is unchanged.
window.TTNet = {
  host({ onPlayers, onJoin, onMessage }) {
    const on = [false, false, false, false];
    const hub = parent.HUB.attach({
      join(p) { on[p] = true; hub.send(p, { t: 'welcome', p }); onPlayers(on.slice()); onJoin(p); },
      leave(p) { on[p] = false; onPlayers(on.slice()); },
      data(p, m) { if (m.t === 'input' || m.t === 'start' || m.t === 'char') onMessage(p, m); },
    });
    window.HUBLINK = hub;
    return { tell(p, m) { if (on[p]) hub.send(p, m); } };
  },
  pad({ onMessage }) {
    let at = 0, key = '';
    const link = SHELL.attach((m) => onMessage(m));
    return {
      get kind() { return SHELL.kind; },
      send(o) {
        if (o.t !== 'input') return link.send(o);
        const k = JSON.stringify(o), t = Date.now();          // go easy on the shared server
        if (SHELL.kind === 'relay' && t - at < (k === key ? 200 : 45)) return;
        at = t; key = k; link.send(o);                       // counters inside mean order matters, so no loose channel
      },
    };
  },
};
