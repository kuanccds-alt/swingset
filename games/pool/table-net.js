// Pool's phone link, routed through the platform. The rules and physics in host.js are unchanged.
import { act, clients, broadcast } from './host.js';
window.joinInfo = { status: 'online', players: [], note: '', waiting: false, since: Date.now() };
export class TableSocket {
  constructor() {
    this.readyState = 0;
    this.phones = [null, null]; this.turn = 1;
    const alone = () => this.phones.filter(Boolean).length === 1;
    this.local = { role: 'table', ws: { readyState: 1, send: (data) => this.onmessage && this.onmessage({ data }) } };
    setTimeout(() => {
      this.readyState = 1; clients.add(this.local);
      this.onopen && this.onopen(); broadcast();
      const hub = (window.HUBLINK = parent.HUB.attach({
        join: (seat) => {
          if (seat > 1) return;
          if (this.phones[seat]) clients.delete(this.phones[seat]);
          let last = '';
          const c = { role: seat + 1, ws: { readyState: 1, send(text) {
            const msg = JSON.parse(text);
            if (msg.event === 'shot' || msg.event === 'join') return;         // the phone does not draw the table
            if (msg.event === 'state') {
              this.turn = msg.data.turn; msg.data.you = c.role = alone() ? this.turn : seat + 1;   // one phone plays both sides
              const { aim, pull, table, ...rest } = msg.data, key = JSON.stringify(rest);
              if (key === last) return;                                        // aim changes constantly; the phone knows it
              last = key; msg.data.table = { w: table.w, h: table.h, r: table.r, pockets: table.pockets };
            }
            hub.send(seat, msg);
          } } };
          this.phones[seat] = c; clients.add(c); broadcast();
        },
        leave: (seat) => { if (this.phones[seat]) { clients.delete(this.phones[seat]); this.phones[seat] = null; broadcast(); } },
        data: (seat, m) => {
          const c = this.phones[seat]; if (!c) return;
          let error = 'bad request';
          try { error = act({ ...m, player: alone() ? this.turn : seat + 1 }); } catch (e) { console.error(e); }
          c.ws.send(JSON.stringify({ event: 'result', data: { error } }));
        },
      }));
    });
  }
  send(text) {
    let error = 'bad request';
    try { error = act({ ...JSON.parse(text), player: 'table' }); } catch (e) { console.error(e); }
    this.local.ws.send(JSON.stringify({ event: 'result', data: { error } }));
  }
}
