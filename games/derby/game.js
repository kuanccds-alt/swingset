import { $, connect, slots, color, nameOf, flash, sound, clamp, formCard, canvas, text, disc, line, setup, options } from '../../shared/flat.js';
const opt = { len: 6 };
options('len', [['4', 4], ['6', 6], ['10', 10]], opt, 'len');
const HOMER = 100, REACH = 12, HALF = 0.2;                         // fence in metres, glove reach in metres, timing window in seconds
const ZW = 0.5, ZY = 1.05, ZH = 0.5, PLATE = 0.4;                   // strike zone: half width, middle height, half height, how far in front of us
let phase = 'setup', players = [], turn = 0, pitch = 0, t = 0, T = 1.7, ball = null, bat = [0, 0.95, 0.3], shownBat = [0, 0.95, 0.3], gloves = {}, hit = null, swung = null, note = '', spot = { x: 0, y: 0 }, crossed = null, waited = 0;
const cur = () => players[turn], fielders = () => players.filter((p) => p !== cur() && slots().includes(p.s));
// whoever bats next does the pitching; alone, the machine does
const pitcher = () => { for (let i = 1; i < players.length; i++) { const p = players[(turn + i) % players.length]; if (slots().includes(p.s)) return p; } return null; };
const link = connect({
  join(s) { if (phase !== 'setup' && phase !== 'over' && !players.some((p) => p.s === s)) players.push({ s, score: 0, homers: 0, catches: 0 }); tell(s); S.refresh(); },
  leave(s) { S.refresh(); if (cur() && cur().s === s && (phase === 'ready' || phase === 'pitch')) setTimeout(() => { if (cur() && cur().s === s && !slots().includes(s) && (phase === 'ready' || phase === 'pitch')) { pitch = opt.len; next(); } }, 8000); },
  data(s, m) {
    if (m.t === 'start') { if (phase === 'setup' || phase === 'over') S.start(); return; }
    const p = players.find((q) => q.s === s); if (!p) return;
    if (p === pitcher() && phase === 'ready') {
      if (m.t === 'spot') spot = { x: clamp(+m.x || 0, -1, 1), y: clamp(+m.y || 0, -1, 1) };
      if (m.t === 'pitch' && t >= 0) throwBall(+m.x || 0, +m.y || 0, clamp(+m.speed || 0, 0, 1));
    }
    if (p !== cur()) { if (m.t === 'glove') { const g = gloves[s] || (gloves[s] = { x: 0, z: 65, tx: 0, tz: 65 }); g.tx = clamp(+m.x || 0, -1, 1) * 75; g.tz = 65 + clamp(+m.y || 0, -1, 1) * 65; } return; }
    if (m.t === 'pose' && Array.isArray(m.v)) bat = m.v.slice(0, 3).map((n) => clamp(+n || 0, -1, 1));
    if (m.t === 'swing') doSwing(+m.power || 0, +m.lift || 0, clamp(+m.age || 0, 0, 400));
  },
});
const S = setup('Play ball', start);
function start(list) { players = list.map((s) => ({ s, score: 0, homers: 0, catches: 0 })); turn = 0; up(); }
function up() { pitch = 0; gloves = {}; $('setup').hidden = true; $('form').hidden = true; flash(nameOf(cur().s), fielders().length ? 'is batting. Everyone else, get your gloves.' : 'is batting', 2, color(cur().s)); ready(2.2); }
function ready(wait = 1.3) { phase = 'ready'; t = -wait; waited = 0; hit = swung = null; ball = null; crossed = null; spot = { x: 0, y: 0 }; note = ''; tellAll(); }
function throwBall(x, y, speed) {
  // a real arm is never quite exact
  const miss = () => (Math.random() - 0.5) * 0.14;
  spot = { x: clamp(x + miss(), -1.15, 1.15), y: clamp(y + miss(), -1.15, 1.15) };
  T = 0.92 - 0.36 * speed; phase = 'pitch'; t = 0; pitch++; ball = { x: 0.25, y: 1.95, z: 18 }; sound('whoosh', 0.3 + speed * 0.6); tellAll();
}
const auto = () => throwBall((Math.random() * 2 - 1) * 0.95, (Math.random() * 2 - 1) * 0.95, 0.3 + Math.random() * 0.7);
function tell(s) {
  const menu = phase === 'setup' || phase === 'over', p = players.find((q) => q.s === s), batting = !menu && p && p === cur();
  const pitching = !menu && p && !batting && p === pitcher() && (phase === 'ready' || phase === 'pitch');
  const role = menu || !p ? 'wait' : batting ? 'bat' : pitching ? 'pitch' : 'field';
  link.send(s, { t: 'state', on: menu || (pitching && phase === 'ready') || (batting && phase === 'pitch'), mode: menu ? 'start' : 'play', role,
    title: menu ? (phase === 'over' && p ? ending(p) : 'Home run derby') : batting ? 'You are batting' : pitching ? 'You are pitching' : 'Catch it!',
    text: menu ? 'Hold the phone upright like a bat.' : batting ? 'Watch the ball and swing as it reaches you. Low pitch, swing up. High pitch, swing flat.' : pitching ? 'Tap your spot in the box. Then hold the button and flick forward. A harder flick is a faster pitch.' : 'Point your phone to run your glove under the ball.',
    touch: batting ? 'Tap the button as the ball reaches you.' : pitching ? 'Tap your spot in the box, then tap the button to pitch.' : p && !menu ? 'Drag to run your glove under the ball.' : '', btn: menu ? 'Start' : batting ? 'Swing' : pitching ? 'Hold, then flick' : 'Wait' });
}
const tellAll = () => slots().forEach(tell);
function doSwing(power, lift, age) {
  if (phase !== 'pitch' || swung) return;
  const side = window.parent.HUB.lefty(cur().s) ? -1 : 1, late = window.parent.HUB.delay(cur().s), inside = -spot.x * side;          // a right-hander stands on the left
  const err = t - late - age / 1000 - 0.05 - (T - inside * 0.05);                  // negative is early
  if (err < -0.45) return;                                                    // still settling into the stance
  swung = { err, power: clamp(power, 0, 1), lift: clamp(lift, -60, 70) }; sound('whoosh', 0.9);
  if (Math.abs(err) > HALF) { note = err < 0 ? 'Too early' : 'Too late'; return; }
  // a low ball needs an upward swing to lift it, a high one a flat swing
  const launch = clamp(24 + swung.lift * 0.6 + spot.y * 17, -10, 60), corner = Math.max(Math.abs(spot.x), Math.abs(spot.y));
  const q = (1 - 0.45 * (err / HALF) ** 2) * (1 - 0.14 * Math.max(0, corner - 0.4)), arc = clamp(1 - ((launch - 29) / 42) ** 2, 0.2, 1);
  const dist = clamp((52 + 92 * Math.pow(swung.power, 0.8)) * q * arc, 8, 140);
  const ang = clamp(err / HALF * 36, -40, 40) * side * Math.PI / 180, fly = launch >= 10 && dist > 25;
  let hang = clamp(1 + 4.2 * Math.sin(Math.max(2, launch) * Math.PI / 180) * (dist / 110), 1.2, 4.6); if (fly && fielders().length) hang = Math.max(hang, 3.6);
  hit = { dist, launch, ang, fly, hang, x: dist * Math.sin(ang), z: dist * Math.cos(ang), peak: Math.max(1.5, dist * Math.tan(Math.max(0, launch) * Math.PI / 180) / 4) };
  phase = 'fly'; t = 0; tellAll(); sound('golf', 0.4 + swung.power * 0.6); link.send(cur().s, { t: 'buzz', p: 90, c: '#fff' });
  const when = Math.abs(err) < 0.06 ? 'perfect' : err < 0 ? 'early' : 'late';
  formCard(`${Math.round(dist)} m hit`, [['Timing', q, when], ['Power', swung.power, Math.round(swung.power * 100) + '%'], ['Lift', arc, Math.round(launch) + '°']], launch < 12 ? 'Swing more upwards, most of all on low pitches.' : launch > 45 ? 'Too much uppercut. Swing flatter on high pitches.' : swung.power < 0.5 ? 'Swing harder.' : 'That is the swing.', color(cur().s));
}
function landed() {
  const p = cur(); let taker = null, best = REACH;
  if (hit.fly) for (const q of fielders()) { const g = gloves[q.s]; if (!g) continue; const d = Math.hypot(g.x - hit.x, g.z - hit.z); if (d < best) { best = d; taker = q; } }
  const homer = hit.fly && hit.dist >= HOMER, m = Math.round(hit.dist);
  if (taker) { taker.score += 50; taker.catches++; flash(homer ? 'Robbed!' : 'Caught!', `${nameOf(taker.s)} takes it, +50`, 2.2, color(taker.s)); sound('clunk'); sound('cheer'); link.send(taker.s, { t: 'buzz', p: [80, 40, 160], c: '#5fe08a', s: 'good' }); link.send(p.s, { t: 'buzz', p: 200, c: '#ff7a5c', s: 'bad' }); }
  else if (homer) { p.score += m; p.homers++; flash('Home run', `${m} metres, +${m}`, 2.4, '#ffc21a'); sound('win'); sound('cheer'); link.send(p.s, { t: 'buzz', p: [80, 50, 80, 50, 200] }); }
  else { const pts = Math.round(m / 4); p.score += pts; flash(`${m} m`, `+${pts}`, 1.6); sound('land'); }
  phase = 'result'; t = 0; tellAll();
}
function next() {
  if (pitch < opt.len) return ready();
  do { turn++; } while (turn < players.length && !slots().includes(cur().s));
  if (turn >= players.length) return over();
  up();
}
const ending = (p) => { const best = Math.max(...players.map((q) => q.score)); return players.length > 1 && p.score === best ? 'You win' : `${p.score} points`; };
function over() { phase = 'over'; turn = 0; const best = Math.max(...players.map((p) => p.score)), won = players.filter((p) => p.score === best); if (players.length > 1 && best) link.win(won.map((p) => p.s)); sound('win'); $('form').hidden = true; flash(players.length > 1 ? won.map((p) => nameOf(p.s)).join(' and ') + (won.length > 1 ? ' tie' : ' wins') : String(best), players.length > 1 ? `${best} points` : `${players[0].homers} home runs`, 5); ball = null; S.again(); tellAll(); }

canvas((dt, v) => {
  const { g, W, H } = v, f = H, hz = H * 0.4, camZ = -5, camY = 2.4;
  const P = (x, y, z) => { const d = Math.max(0.6, z - camZ); return [W / 2 + x * f / d, hz + (camY - y) * f / d, f / d]; };
  if (phase !== 'setup' && phase !== 'over') {
    t += dt;
    if (phase === 'ready' && t >= 0) { waited += dt; if (!pitcher() ? t > 0.3 + (pitch % 3) * 0.35 : waited > 20) auto(); }
    else if (phase === 'pitch') { const k = t / T; ball = { x: 0.25 + (spot.x * ZW - 0.25) * k, y: 1.95 + (ZY + spot.y * ZH - 1.95) * k + Math.sin(Math.min(1, k) * Math.PI) * 0.25, z: 18 - (18 - PLATE) * k }; if (k >= 1) { crossed = crossed || { ...spot }; ball.z = Math.max(-1.5, ball.z); } if (t > T + 0.45 + window.parent.HUB.delay(cur().s)) { flash(note || 'Strike', swung ? 'Swing as the ball reaches the box' : 'No swing', 1.4, '#ff7a5c'); sound('bad'); phase = 'result'; t = 0.4; ball = null; tellAll(); } }
    else if (phase === 'fly') { const k = clamp(t / hit.hang, 0, 1); ball = { x: hit.x * k, y: (1 - k) + 4 * hit.peak * k * (1 - k), z: hit.z * k }; if (k >= 1) landed(); }
    else if (phase === 'result' && t > 2) next();
  }
  for (const s in gloves) { const gl = gloves[s], k = 1 - Math.exp(-dt * 8); gl.x += (gl.tx - gl.x) * k; gl.z += (gl.tz - gl.z) * k; }
  const e = 1 - Math.exp(-dt * 30); shownBat = shownBat.map((n, i) => n + (bat[i] - n) * e);
  const field = fielders(), top = field.length && (phase === 'fly' || (phase === 'result' && hit));
  const sky = g.createLinearGradient(0, 0, 0, hz); sky.addColorStop(0, '#0f1c45'); sky.addColorStop(1, '#4b6fb5'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  // the field seen from above, used for catching and as a small map
  const map = (cx, cy, s, big) => {
    const q = (x, z) => [cx + x * s, cy - z * s];
    g.fillStyle = '#2f7d3b'; g.beginPath(); g.moveTo(cx, cy); for (let a = -48; a <= 48; a += 4) g.lineTo(...q(Math.sin(a * Math.PI / 180) * 135, Math.cos(a * Math.PI / 180) * 135)); g.fill();
    g.fillStyle = '#c98d49'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(...q(19, 19)); g.lineTo(...q(0, 38)); g.lineTo(...q(-19, 19)); g.fill();
    line(g, Array.from({ length: 25 }, (_, i) => { const a = (-48 + i * 4) * Math.PI / 180; return q(Math.sin(a) * HOMER, Math.cos(a) * HOMER); }), '#ffc21a', big ? 6 : 3);
    if (hit) { const [lx, ly] = q(hit.x, hit.z); g.strokeStyle = '#fff'; g.lineWidth = big ? 4 : 2; g.setLineDash([8, 6]); g.beginPath(); g.arc(lx, ly, REACH * s, 0, 7); g.stroke(); g.setLineDash([]); disc(g, lx, ly, big ? 7 : 3, '#fff'); }
    for (const p of field) { const gl = gloves[p.s]; if (!gl) continue; const [x, y] = q(gl.x, gl.z); disc(g, x, y, Math.max(5, 5 * s), color(p.s)); disc(g, x, y, Math.max(2, 2.4 * s), '#8a5a2b'); if (big) text(g, nameOf(p.s), x, y - 7 * s - 6, H * 0.026, '#fff', 'center', false); }
    if (ball && phase === 'fly') { const [x, y] = q(ball.x, ball.z); disc(g, x, y, (big ? 7 : 3) + ball.y * (big ? 0.35 : 0.08), '#fff'); }
  };
  if (top) { g.fillStyle = '#173a22'; g.fillRect(0, 0, W, H); map(W / 2, H * 0.97, H * 0.0068, true); text(g, hit.fly ? 'Fielders: point your phone to get your glove in the circle' : 'Along the ground', W / 2, H * 0.05, H * 0.036, '#fff', 'center', false); }
  else {
    g.fillStyle = '#2f7d3b'; g.fillRect(0, hz, W, H - hz);
    for (let z = 10; z < 100; z += 20) { const a = P(0, 0, z), b = P(0, 0, z + 10); g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(0, b[1], W, a[1] - b[1]); }
    const fence = [], rail = []; for (let a = -52; a <= 52; a += 4) { const x = Math.sin(a * Math.PI / 180) * HOMER, z = Math.cos(a * Math.PI / 180) * HOMER; fence.push(P(x, 0, z)); rail.push(P(x, 5, z)); }
    g.fillStyle = '#1d2f55'; g.beginPath(); [...fence, ...rail.reverse()].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); line(g, rail, '#ffc21a', 4);
    for (const x of [-60, -30, 30, 60]) { const a = P(x, 0, 110), b = P(x, 28, 110); line(g, [a, b], '#9aa', 4); g.fillStyle = '#fffbe0'; g.fillRect(b[0] - 22, b[1] - 14, 44, 20); }
    const dirt = P(0, 0, 0.3); g.fillStyle = '#c98d49'; g.beginPath(); g.ellipse(dirt[0], dirt[1], dirt[2] * 2.2, dirt[2] * 0.42, 0, 0, 7); g.fill();
    for (const s of [-1, 1]) line(g, [P(0, 0, 0), P(s * 70, 0, 70)], '#fff', 3);
    const m = P(0, 0, 18); g.fillStyle = '#c98d49'; g.beginPath(); g.ellipse(m[0], m[1], 2.6 * m[2], 0.5 * m[2], 0, 0, 7); g.fill();
    // pitcher
    const arm = phase === 'ready' ? clamp(1 + t, 0, 1) : 0; line(g, [P(0, 0.2, 18), P(0, 1.4, 18)], '#eee', 0.45 * m[2]); disc(g, ...P(0, 1.75, 18).slice(0, 2), 0.2 * m[2], '#e8b48f'); line(g, [P(0.2, 1.4, 18), P(0.55, 1.4 + arm * 0.8, 18)], '#e8b48f', 0.14 * m[2]);
    const plate = P(0, 0, 0.3); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(plate[0], plate[1], plate[2] * 0.3, plate[2] * 0.08, 0, 0, 7); g.fill();
    const zl = P(-ZW, ZY + ZH, PLATE), zr = P(ZW, ZY - ZH, PLATE), zw = zr[0] - zl[0], zh = zr[1] - zl[1];
    if (phase !== 'setup' && phase !== 'over') { g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 3; g.strokeRect(zl[0], zl[1], zw, zh); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 1; for (const k of [1 / 3, 2 / 3]) { line(g, [[zl[0] + zw * k, zl[1]], [zl[0] + zw * k, zr[1]]], 'rgba(255,255,255,.3)', 1); line(g, [[zl[0], zl[1] + zh * k], [zr[0], zl[1] + zh * k]], 'rgba(255,255,255,.3)', 1); } }
    if (crossed) { const c = P(crossed.x * ZW, ZY + crossed.y * ZH, PLATE); g.strokeStyle = '#ffc21a'; g.lineWidth = 5; g.beginPath(); g.arc(c[0], c[1], H * 0.022, 0, 7); g.stroke(); }
    if (phase === 'ready' && t >= 0 && pitcher()) text(g, `${nameOf(pitcher().s)} is choosing the pitch`, W / 2, H * 0.14, H * 0.038, '#fff', 'center', false);
    if (cur()) {
      const side = window.parent.HUB.lefty(cur().s) ? -1 : 1, b = P(-side * 1.1, 0, 0.5), u = b[2], c = color(cur().s);
      line(g, [[b[0] - u * 0.25, b[1]], [b[0], b[1] - u * 0.75], [b[0] + u * 0.25, b[1]]], '#2a2a33', u * 0.17); line(g, [[b[0], b[1] - u * 0.75], [b[0], b[1] - u * 1.35]], c, u * 0.36); disc(g, b[0], b[1] - u * 1.62, u * 0.19, '#e8b48f'); disc(g, b[0], b[1] - u * 1.72, u * 0.19, c);
      const hx = b[0] + side * u * 0.45, hy = b[1] - u * 1.05, [r, up_, fw] = shownBat;
      line(g, [[b[0], b[1] - u * 1.25], [hx, hy]], '#e8b48f', u * 0.11);
      line(g, [[hx, hy], [hx + r * u * 0.95, hy - (up_ + fw * 0.3) * u * 0.95]], '#e2ab66', u * 0.1); line(g, [[hx + r * u * 0.45, hy - (up_ + fw * 0.3) * u * 0.45], [hx + r * u * 0.95, hy - (up_ + fw * 0.3) * u * 0.95]], '#e9bd7d', u * 0.15);
    }
    if (ball) { const [x, y, u] = P(ball.x, ball.y, ball.z), s = P(ball.x, 0, ball.z); g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(s[0], s[1], Math.max(4, u * 0.09), Math.max(2, u * 0.03), 0, 0, 7); g.fill(); disc(g, x, y, Math.max(9, u * 0.11), '#fff'); disc(g, x, y, Math.max(3, u * 0.035), '#d33'); }
    if (field.length && phase !== 'setup' && phase !== 'over') map(W - H * 0.2, H * 0.34, H * 0.0021, false);
  }
  if (phase !== 'setup') {
    players.forEach((p, i) => { const y = H * 0.1 + i * H * 0.06; disc(g, 30, y, 12, color(p.s)); text(g, `${nameOf(p.s)}  ${p.score}`, 52, y, H * 0.036, i === turn ? '#ffc21a' : '#fff', 'left'); });
    if (phase !== 'over' && !top) text(g, `Pitch ${Math.max(1, pitch + (phase === 'ready' ? 1 : 0))} of ${opt.len}${phase === 'pitch' || crossed ? `  ·  ${Math.round(58 + (0.92 - T) / 0.36 * 42)} mph` : ''}`, W / 2, H * 0.06, H * 0.04);
  }
});
S.refresh();
window.derbyTest = { get state() { return { phase, turn, pitch, t, T, spot, bat, hit: hit && { dist: hit.dist, x: hit.x, z: hit.z, fly: hit.fly }, gloves, scores: players.map((p) => p.score), note }; } };
