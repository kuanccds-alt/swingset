import { $, connect, slots, color, nameOf, flash, sound, clamp, canvas, text, disc, line, setup, options } from '../../shared/flat.js';
const opt = { from: 501, out: 1 };
options('from', [['301', 301], ['501', 501]], opt, 'from'); options('out', [['Any finish', 1], ['Double to finish', 2]], opt, 'out');
const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
// Radii as a share of the board. The thin rings are fatter than on a real board, so they can be hit.
const RING = { bull: 0.055, outer: 0.13, t0: 0.56, t1: 0.66, d0: 0.9, d1: 1 };
export function score(x, y) {
  const r = Math.hypot(x, y); if (r <= RING.bull) return { v: 50, m: 2, name: 'Bullseye' }; if (r <= RING.outer) return { v: 25, m: 1, name: '25' };
  if (r > RING.d1) return { v: 0, m: 0, name: 'Miss' };
  const n = ORDER[Math.floor(((Math.atan2(x, y) / (Math.PI * 2) * 20 + 20.5) % 20))], m = r >= RING.d0 ? 2 : r >= RING.t0 && r <= RING.t1 ? 3 : 1;
  return { v: n * m, m, name: (m === 3 ? 'Triple ' : m === 2 ? 'Double ' : '') + n };
}
const DEG = 12;                                                    // degrees of turn from the bull to the edge of the board
let phase = 'setup', players = [], turn = 0, darts = [], fly = null, wait = 0, aim = { x: 0, y: 0 }, shown = { x: 0, y: 0 }, held = false, before = 0, bust = false, winner = null;
const cur = () => players[turn], num = (v, k = 24) => clamp(+v || 0, -k, k);
const link = connect({
  join(s) { if (phase !== 'setup' && phase !== 'over' && !players.some((p) => p.s === s)) players.push({ s, left: opt.from, thrown: 0 }); tell(s); S.refresh(); },
  leave(s) { S.refresh(); if (cur() && cur().s === s && phase === 'aim') setTimeout(() => { if (cur() && cur().s === s && phase === 'aim' && !slots().includes(s)) next(); }, 8000); },
  data(s, m) {
    if (m.t === 'start') { if (phase === 'setup' || phase === 'over') S.start(); return; }
    if (!cur() || cur().s !== s) return;
    if (m.t === 'aim') { aim.x = num(m.x); aim.y = num(m.y); }
    if (phase !== 'aim') return;
    if (m.t === 'hold') { held = true; sound('tick'); }
    if (m.t === 'ease') held = false;
    if (m.t === 'toss') toss(num(m.x), num(m.y), clamp(+m.speed || 0, 0, 3000));
  },
});
const S = setup('Throw', start);
function start(list) { players = list.map((s) => ({ s, left: opt.from, thrown: 0 })); turn = 0; winner = null; begin(); }
function begin() { darts = []; fly = null; held = false; bust = false; before = cur().left; phase = 'aim'; $('setup').hidden = true; flash(nameOf(cur().s), `${cur().left} to go`, 1.5, color(cur().s)); tellAll(); }
function hint(left) { if (opt.out === 2) return left <= 40 && left % 2 === 0 ? `Finish on double ${left / 2}.` : left === 50 ? 'Finish on the bullseye.' : ''; return left <= 20 ? `Hit ${left} to win.` : ''; }
function tell(s) {
  const menu = phase === 'setup' || phase === 'over', me = !menu && cur() && cur().s === s;
  link.send(s, { t: 'state', on: menu || (me && phase === 'aim'), mode: menu ? 'start' : 'aim', title: menu ? (phase === 'over' ? (winner === s ? 'You win' : 'Game over') : 'Darts') : me ? `${cur().left} to go` : nameOf(cur().s), text: menu ? 'Point at the big screen. The dart follows your phone.' : me ? `Hold the button, settle on your spot, then flick forward. ${hint(cur().left)}` : 'You throw soon.', touch: me ? 'Drag to aim, then tap the button to throw.' : '', btn: menu ? 'Start' : me ? 'Hold, then flick' : 'Wait' });
}
const tellAll = () => slots().forEach(tell);
function toss(x, y, speed) {
  // a gentle flick falls short of the spot, a wild one sails high
  const lift = speed < 330 ? -(330 - speed) / 330 * 0.7 : speed > 1100 ? Math.min(0.3, (speed - 1100) / 2000) : 0;
  const g = () => (Math.random() + Math.random() + Math.random() - 1.5) * 0.035;
  aim = { x, y }; fly = { x: x / DEG + g(), y: y / DEG + lift + g(), t: 0, s: cur().s, note: lift < -0.08 ? 'Flick harder.' : lift > 0.08 ? 'Easy, that was hard enough to sail high.' : 'Good throw.' }; held = false; phase = 'fly'; sound('whoosh', 0.4); tellAll();
}
function land() {
  const hit = score(fly.x, fly.y), p = cur(); darts.push({ x: fly.x, y: fly.y, s: p.s, hit }); p.thrown++;
  const left = p.left - hit.v; let won = false;
  if (left < 0 || (opt.out === 2 && (left === 1 || (left === 0 && hit.m !== 2)))) bust = true; else { p.left = left; won = left === 0; }
  sound('clunk'); if (hit.v >= 40) { sound('gold'); sound('cheer'); }
  flash(bust ? 'Bust' : hit.name, bust ? `Back to ${before}` : hit.v ? `${hit.v} points` : '', bust ? 1.8 : 1.1, bust ? '#ff7a5c' : hit.m === 3 || hit.v >= 50 ? '#ffc21a' : '#fff'); if (bust) { p.left = before; sound('bad'); }
  link.send(p.s, { t: 'form', rows: [['Hit', hit.v / 60, hit.name], ['Left', 1 - p.left / opt.from, String(p.left)]], tip: fly.note }); link.send(p.s, { t: 'buzz', p: hit.v >= 40 ? [60, 40, 120] : 40 });
  fly = null;
  if (won) return over(p);
  phase = 'landed'; wait = bust || darts.length >= 3 ? 1.8 : 0.7; tellAll();
}
function next() {
  if (!bust && darts.length < 3 && slots().includes(cur().s)) { phase = 'aim'; return tellAll(); }
  for (let i = 0; i < players.length; i++) { turn = (turn + 1) % players.length; if (slots().includes(cur().s)) break; }
  begin();
}
function over(p) { phase = 'over'; winner = p.s; if (players.length > 1) link.win([p.s]); sound('win'); sound('cheer'); flash(players.length > 1 ? `${nameOf(p.s)} wins` : 'Out', `${p.thrown} darts`, 5); S.again(); tellAll(); }

canvas((dt, v) => {
  const { g, W, H } = v, R = H * 0.37, cx = W / 2, cy = H * 0.5;
  const k = 1 - Math.exp(-dt * 25); shown.x += (aim.x - shown.x) * k; shown.y += (aim.y - shown.y) * k;
  g.fillStyle = '#233f36'; g.fillRect(0, 0, W, H); for (let i = 0; i < W; i += 90) { g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(i, 0, 45, H); }
  disc(g, cx, cy, R * 1.22, '#141316');
  for (let i = 0; i < 20; i++) {
    const a0 = (i - 0.5) / 20 * Math.PI * 2 - Math.PI / 2, a1 = a0 + Math.PI / 10, dark = i % 2 === 0;
    for (const [r0, r1, c] of [[RING.d0, RING.d1, dark ? '#d8342c' : '#178a52'], [RING.t1, RING.d0, dark ? '#1d1b1c' : '#efe2c2'], [RING.t0, RING.t1, dark ? '#d8342c' : '#178a52'], [RING.outer, RING.t0, dark ? '#1d1b1c' : '#efe2c2']]) {
      g.fillStyle = c; g.beginPath(); g.arc(cx, cy, R * r1, a0, a1); g.arc(cx, cy, R * r0, a1, a0, true); g.fill(); g.strokeStyle = '#b9b9b9'; g.lineWidth = 1; g.stroke(); }
    const a = i / 20 * Math.PI * 2; text(g, String(ORDER[i]), cx + Math.sin(a) * R * 1.11, cy - Math.cos(a) * R * 1.11, R * 0.11);
  }
  disc(g, cx, cy, R * RING.outer, '#178a52'); disc(g, cx, cy, R * RING.bull, '#d8342c');
  const dart = (x, y, c, size) => { line(g, [[x, y], [x + size * 0.5, y + size * 0.5]], '#c9ced6', size * 0.09); line(g, [[x + size * 0.5, y + size * 0.5], [x + size * 0.85, y + size * 0.85]], c, size * 0.16); line(g, [[x + size * 0.82, y + size * 0.62], [x + size * 0.62, y + size * 0.82]], c, size * 0.1); disc(g, x, y, 3.5, '#fff'); };
  for (const d of darts) dart(cx + d.x * R, cy - d.y * R, color(d.s), R * 0.22);
  if (phase !== 'setup') {
    players.forEach((p, i) => { const y = H * 0.09 + i * H * 0.13; disc(g, 34, y, 13, color(p.s)); text(g, nameOf(p.s), 56, y, H * 0.035, i === turn ? '#ffc21a' : '#fff', 'left'); text(g, String(p.left), 30, y + H * 0.06, H * 0.075, '#fff', 'left'); });
    for (let i = 0; i < 3; i++) { const y = H * 0.4 + i * H * 0.09; text(g, darts[i] ? darts[i].hit.name : '·', W - 40, y, H * 0.045, '#fff', 'right'); }
    if (darts.length) text(g, `${before - cur().left} this turn`, W - 40, H * 0.68, H * 0.03, '#ffc21a', 'right', false);
  }
  if (cur() && phase === 'aim') {
    const wob = held ? 0.006 : 0.012, x = cx + (shown.x / DEG + Math.sin(v.time * 2.3) * wob) * R, y = cy - (shown.y / DEG + Math.sin(v.time * 3.1) * wob) * R, c = color(cur().s);
    g.strokeStyle = held ? c : '#fff'; g.lineWidth = held ? 6 : 3; g.beginPath(); g.arc(x, y, held ? 17 : 24, 0, 7); g.stroke(); disc(g, x, y, 4, c);
    dart(x, y, c, R * 0.3);
    text(g, held ? 'Now flick forward' : `${nameOf(cur().s)}: point to aim, then hold the button`, cx, H * 0.95, H * 0.034, '#fff', 'center', false);
    const under = score((x - cx) / R, (cy - y) / R); text(g, under.name, cx, H * 0.045, H * 0.045, '#ffc21a');
  }
  if (fly) { fly.t += dt; const q = clamp(fly.t / 0.3, 0, 1); dart(cx + fly.x * R * q, H + (cy - fly.y * R - H) * q - Math.sin(q * Math.PI) * H * 0.08, color(fly.s), R * (0.22 + (1 - q) * 0.5)); if (q >= 1) land(); }
  if (phase === 'landed') { wait -= dt; if (wait <= 0) next(); }
});
S.refresh();
window.dartsTest = { score, get state() { return { phase, turn, at: darts.map((d) => [Math.round(d.x * 120) / 10, Math.round(d.y * 120) / 10]), darts: darts.map((d) => d.hit.name), left: players.map((p) => p.left), aim }; } };
