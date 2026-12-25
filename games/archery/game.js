import { $, el, connect, slots, color, nameOf, flash, sound, clamp, canvas, text, disc, line, setup, options } from '../../shared/flat.js';
const opt = { len: 3 };
options('len', [['1 round', 1], ['3 rounds', 3], ['5 rounds', 5]], opt, 'len');
const DIST = [30, 50, 70];
let phase = 'setup', players = [], turn = 0, round = 0, shot = 0, stuck = [], fly = null, wait = 0, wind = 0, draw = null, aim = { x: 0, y: 0 }, shown = { x: 0, y: 0 }, clock = 0;
const cur = () => players[turn];
const dist = () => DIST[round % 3], unitDeg = () => 7 * Math.pow(30 / dist(), 0.6);
const num = (v, k = 24) => clamp(+v || 0, -k, k);
const link = connect({
  join(s) { if (phase !== 'setup' && phase !== 'over' && !players.some((p) => p.s === s)) players.push({ s, total: 0, last: [] }); tell(s); S.refresh(); },
  leave(s) { S.refresh(); if (phase === 'aim' && cur() && cur().s === s) { draw = null; setTimeout(() => { if (phase === 'aim' && cur() && cur().s === s && !slots().includes(s)) { shot = 3; next(); } }, 8000); } },
  data(s, m) {
    if (m.t === 'start') { if (phase === 'setup' || phase === 'over') S.start(); return; }
    if (!cur() || cur().s !== s) return;
    if (m.t === 'aim' || m.t === 'loose') { aim.x = num(m.x); aim.y = num(m.y); }
    if (phase !== 'aim') return;
    if (m.t === 'draw') { draw = clock; sound('tick'); }
    if (m.t === 'ease') draw = null;
    if (m.t === 'loose' && draw !== null) loose();
  },
});
const S = setup('Draw bows', start);
function start(list) { players = list.map((s) => ({ s, total: 0, last: [] })); turn = 0; round = 0; begin(); }
function begin() { shot = 0; stuck = []; draw = null; fly = null; phase = 'aim'; $('setup').hidden = true; wind = Math.round((Math.random() * 2 - 1) * (25 + round * 6)) / 10; cur().last = []; flash(nameOf(cur().s), `${dist()} metres, ${Math.abs(wind) < 0.3 ? 'no wind' : `wind ${Math.abs(wind)} ${wind > 0 ? 'to the right' : 'to the left'}`}`, 2, color(cur().s)); tellAll(); }
function tell(s) {
  const me = cur() && cur().s === s && phase !== 'setup' && phase !== 'over';
  const menu = phase === 'setup' || phase === 'over';
  link.send(s, { t: 'state', on: menu || (me && phase === 'aim'), mode: menu ? 'start' : 'aim', title: menu ? (phase === 'over' ? ending(s) : 'Archery') : me ? `Arrow ${Math.min(3, shot + 1)} of 3` : nameOf(cur().s), text: menu ? 'Point at the big screen. The sight follows your phone.' : me ? 'Point to aim. Hold the button to draw, steady, then let go.' : 'You shoot soon.', touch: me ? 'Drag to aim. Hold the button to draw, then let go.' : '', btn: menu ? 'Start' : me ? 'Hold to draw' : 'Wait' });
}
const tellAll = () => slots().forEach(tell);
const power = () => (draw === null ? 0 : clamp((clock - draw) / 0.9, 0, 1));
// breathing is always there; an arm held at full draw too long starts to tremble
function sway() {
  const held = draw === null ? 0 : clock - draw, tired = Math.max(0, held - 3.5) * 0.11, k = draw === null ? 0.4 : 1;
  return { x: k * (Math.sin(clock * 1.1) * 0.05 + tired * (Math.sin(clock * 23) * 0.6 + Math.sin(clock * 37) * 0.4)), y: k * (Math.sin(clock * 2.1) * 0.09 + tired * (Math.sin(clock * 29) * 0.6 + Math.sin(clock * 17) * 0.4)) };
}
// in target radii, right and up
const sight = () => { const w = sway(), u = unitDeg(); return { x: shown.x / u + w.x, y: shown.y / u + w.y }; };
function loose() {
  const p = power(); if (p < 0.2) { draw = null; return; }
  shown = { ...aim };
  const a = sight(), drop = (1 - p) * 2.2, push = wind * 0.14 * (dist() / 30);
  const x = a.x + push + (Math.random() - 0.5) * 0.05, y = a.y - drop + (Math.random() - 0.5) * 0.05;
  fly = { x, y, t: 0, T: 0.35 + dist() / 130, p, s: cur().s, drop }; draw = null; phase = 'fly'; sound('whoosh', p); tellAll();
}
function land() {
  const r = Math.hypot(fly.x, fly.y), pts = r >= 1 ? 0 : 10 - Math.floor(r * 10), me = cur();
  stuck.push({ x: fly.x, y: fly.y, s: me.s }); me.total += pts; me.last.push(pts); shot++;
  const how = r < 0.05 ? 'Dead centre' : pts >= 9 ? 'Gold' : pts ? '' : 'Missed';
  flash(String(pts), how, 1.3, pts >= 9 ? '#ffc21a' : '#fff'); sound(pts >= 9 ? 'gold' : pts ? 'land2' : 'bad'); sound('clunk'); if (pts >= 9) sound('cheer');
  const why = fly.p < 0.8 ? 'Draw all the way before you let go.' : !pts || pts < 7 ? (Math.abs(wind) > 0.8 && Math.abs(fly.x) > Math.abs(fly.y) ? 'Aim a little into the wind.' : 'Settle the sight, then let go.') : 'Lovely shot.';
  link.send(me.s, { t: 'form', rows: [['Score', pts / 10, String(pts)], ['Draw', fly.p, Math.round(fly.p * 100) + '%']], tip: why }); link.send(me.s, { t: 'buzz', p: pts >= 9 ? [60, 40, 120] : 40 });
  phase = 'landed'; wait = 1.4; fly = null; tellAll();
}
function next() {
  if (shot < 3) { phase = 'aim'; return tellAll(); }
  turn++;
  if (turn >= players.length) { turn = 0; round++; if (round >= opt.len) return over(); }
  if (players.length > 1 && !slots().includes(cur().s) && slots().length) { shot = 3; return next(); }
  begin();
}
const ending = (s) => { const p = players.find((q) => q.s === s), best = Math.max(...players.map((q) => q.total)); return !p ? 'Game over' : players.length > 1 && p.total === best ? 'You win' : `${p.total} points`; };
function over() { phase = 'over'; turn = 0; const best = Math.max(...players.map((p) => p.total)), won = players.filter((p) => p.total === best); if (players.length > 1) link.win(won.map((p) => p.s)); sound('win'); sound('cheer'); flash(players.length > 1 ? won.map((p) => nameOf(p.s)).join(' and ') + (won.length > 1 ? ' tie' : ' wins') : String(best), `${best} points`, 5); S.again(); tellAll(); }

function arrow(g, x, y, c, len) { line(g, [[x, y], [x + len * 0.35, y + len]], '#5a3a20', Math.max(3, len * 0.07)); g.fillStyle = c; g.beginPath(); g.moveTo(x + len * 0.35, y + len); g.lineTo(x + len * 0.2, y + len * 0.68); g.lineTo(x + len * 0.55, y + len * 0.78); g.fill(); disc(g, x, y, len * 0.05, '#111'); }
canvas((dt, v) => {
  const { g, W, H } = v; clock += dt;
  const k = 1 - Math.exp(-dt * 25); shown.x += (aim.x - shown.x) * k; shown.y += (aim.y - shown.y) * k;
  const P = H * 0.028, cx = W / 2, cy = H * 0.46, R = P * unitDeg();
  const sky = g.createLinearGradient(0, 0, 0, H * 0.55); sky.addColorStop(0, '#5aa7e0'); sky.addColorStop(1, '#d7efe6'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  g.fillStyle = '#4f8a3a'; g.fillRect(0, H * 0.55, W, H * 0.45); g.fillStyle = '#3c7030'; for (let i = 0; i < 18; i++) disc(g, (i + 0.5) * W / 18, H * 0.55, H * (0.04 + (i * 7 % 5) * 0.008), '#3c7030');
  g.fillStyle = '#4f8a3a'; g.fillRect(0, H * 0.56, W, H * 0.06);
  for (let i = -4; i <= 4; i++) line(g, [[cx + i * W * 0.05, H * 0.57], [cx + i * W * 0.34, H]], 'rgba(255,255,255,.18)', 2);
  line(g, [[cx - R * 0.7, cy + R * 1.5], [cx, cy], [cx + R * 0.7, cy + R * 1.5]], '#6b4522', R * 0.09);
  disc(g, cx, cy, R * 1.14, '#d9b779');
  ['#f7f4ec', '#f7f4ec', '#23232a', '#23232a', '#2f7bff', '#2f7bff', '#e8382f', '#e8382f', '#ffd21f', '#ffd21f'].forEach((c, i) => { disc(g, cx, cy, R * (1 - i / 10), c); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; g.stroke(); });
  for (const a of stuck) arrow(g, cx + a.x * R, cy - a.y * R, color(a.s), R * 0.5);
  // wind: a flag beside the target
  const fx = cx + R * 1.7, fy = cy - R * 0.4; line(g, [[fx, cy + R * 1.5], [fx, fy]], '#ddd', 5);
  const w = wind / 3.4, flap = Math.sin(clock * 9) * 6; g.fillStyle = '#ff5a36'; g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx + w * R * 0.9, fy + 14 + (1 - Math.abs(w)) * R * 0.4 + flap); g.lineTo(fx, fy + 36); g.fill();
  if (phase !== 'setup') {
    text(g, `${dist()} m`, cx, H * 0.11, H * 0.06);
    text(g, Math.abs(wind) < 0.3 ? 'No wind' : `${wind < 0 ? '← ' : ''}Wind ${Math.abs(wind).toFixed(1)}${wind > 0 ? ' →' : ''}`, cx, H * 0.165, H * 0.032, '#fff', 'center', false);
    players.forEach((p, i) => { const y = H * 0.07 + i * H * 0.075; disc(g, 30, y, 12, color(p.s)); text(g, `${nameOf(p.s)}  ${p.total}`, 52, y, H * 0.038, i === turn ? '#ffc21a' : '#fff', 'left'); text(g, p.last.join('  '), 52, y + H * 0.033, H * 0.022, '#fff', 'left', false); });
  }
  if (cur() && phase === 'aim') {
    const a = sight(), x = cx + a.x * R, y = cy - a.y * R, p = power(), c = color(cur().s);
    g.strokeStyle = draw === null ? 'rgba(255,255,255,.85)' : c; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 22 - p * 8, 0, 7); g.stroke();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) line(g, [[x + dx * 26, y + dy * 26], [x + dx * 42, y + dy * 42]], '#111', 3);
    disc(g, x, y, 3, '#111');
    // the bow, pulled back as you draw
    const bx = cx + shown.x * P * 0.5, top = H * 0.62, nock = H * (0.93) + p * H * 0.05;
    g.strokeStyle = '#7a4a24'; g.lineWidth = 16; g.lineCap = 'round'; g.beginPath(); g.moveTo(bx - W * 0.16, H * 0.99); g.quadraticCurveTo(bx, top + (1 - p) * -10 + p * H * 0.05, bx + W * 0.16, H * 0.99); g.stroke();
    line(g, [[bx - W * 0.16, H * 0.99], [bx, H * 0.9 + p * H * 0.09], [bx + W * 0.16, H * 0.99]], '#f5efe0', 2.5);
    line(g, [[bx, H * 0.9 + p * H * 0.09], [bx + (x - bx) * 0.12, nock - H * 0.2]], '#5a3a20', 7); disc(g, bx + (x - bx) * 0.12, nock - H * 0.2, 6, '#ddd');
    if (draw !== null) { g.fillStyle = 'rgba(24,12,9,.7)'; g.fillRect(cx - 120, H * 0.82, 240, 14); g.fillStyle = p < 1 ? '#fff' : clock - draw > 3.5 ? '#ff5a36' : '#5fe08a'; g.fillRect(cx - 118, H * 0.82 + 2, 236 * p, 10); text(g, p < 1 ? 'Drawing…' : clock - draw > 3.5 ? 'Arm shaking, let go!' : 'Full draw, let go', cx, H * 0.855, H * 0.028, '#fff', 'center', false); }
    else text(g, `${nameOf(cur().s)}: point to aim, hold the button to draw`, cx, H * 0.88, H * 0.03, '#fff', 'center', false);
  }
  if (fly) {
    fly.t += dt; const q = clamp(fly.t / fly.T, 0, 1), tx = cx + fly.x * R, ty = cy - fly.y * R, sx = cx, sy = H * 0.95;
    const x = sx + (tx - sx) * q - wind * R * 0.14 * Math.sin(q * Math.PI), y = sy + (ty - sy) * q - Math.sin(q * Math.PI) * H * 0.07;
    arrow(g, x, y, color(fly.s), R * 0.5 + H * 0.2 * (1 - q)); if (q >= 1) land();
  }
  if (phase === 'landed') { wait -= dt; if (wait <= 0) next(); }
});
S.refresh();
window.archeryTest = { get state() { return { phase, turn, round, shot, wind, aim, stuck, totals: players.map((p) => p.total) }; } };
