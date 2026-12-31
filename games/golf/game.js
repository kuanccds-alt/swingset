import { THREE, canvasTexture, $, el, stage, mesh, mat, connect, slots, color, nameOf, formCard, flash, sound, clamp, ease, HUB } from '../../shared/kit.js';
import { golfForm, golfTip } from '../../shared/swing.js';
import { CLUBS, Ball, launchFrom } from './ball.js';
import { HOLES, buildHole } from './course.js';
const YD = 1.0936, yards = (m) => Math.round(m * YD);
const S = stage({ sky: ['#2f7fd0', '#8fc6ea', '#ffe9c4'], fog: ['#e6e6d0', 230, 900], sun: [55, 50, 35], sunColor: '#ffe3b0', ambient: 1.4, sunPower: 2.9, shadow: 34, far: 1400 });
const { scene, camera } = S;
const opt = { full: 650, forgive: 0.45 };
const FULL = [['Small room', 450], ['Normal', 650], ['Full swing', 950]], STRICT = [['Relaxed', 0.25], ['Normal', 0.45], ['Tour', 1]];
function options(id, list, key) { $(id).replaceChildren(...list.map(([n, v]) => { const b = el('button', '', n); b.setAttribute('aria-pressed', opt[key] === v); b.onclick = () => { opt[key] = v; options(id, list, key); tellAll(); }; return b; })); }

// ---- things on the course ----
const ballMesh = mesh(new THREE.SphereGeometry(0.0335, 20, 14), mat('#ffffff', { roughness: 0.35 }), 0, 0, 0, scene);     // drawn a little large so a TV can show it
const halo = mesh(new THREE.RingGeometry(0.8, 1, 32), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.85, depthTest: false }), 0, 0, 0, scene, false);
const TRAIL = 260, trailPos = new Float32Array(TRAIL * 3), trailGeo = new THREE.BufferGeometry(); trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9 })); trail.frustumCulled = false; scene.add(trail); let trailN = 0;
const round = canvasTexture(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
const glow = new THREE.Points(trailGeo, new THREE.PointsMaterial({ map: round, color: '#ffd76a', size: 0.34, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })); glow.frustumCulled = false; trail.add(glow);
const aimLine = new THREE.Group(), aimMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, depthWrite: false });
for (let i = 0; i < 14; i++) { const m = mesh(new THREE.PlaneGeometry(0.05, 0.16), aimMat, 0, 0.015, -0.5 - i * 0.34, aimLine, false); m.rotation.x = -Math.PI / 2; } scene.add(aimLine);
// The golfer: body plus arms and club that follow the phone.
const man = new THREE.Group(), body = mat('#ff5a36'), skin = mat('#e8b48c'), trousers = mat('#2b2f45'); scene.add(man);
const limb = (r, len, m, parent) => { const o = mesh(new THREE.CapsuleGeometry(r, len, 4, 10), m, 0, -len / 2, 0); const p = new THREE.Group(); p.add(o); parent.add(p); return p; };
const hips = new THREE.Group(), upper = new THREE.Group(); hips.position.x = 0.07; upper.position.x = -0.07; hips.add(upper); man.add(hips);
{ const t = mesh(new THREE.CapsuleGeometry(0.17, 0.42, 6, 14), body, 0.07, 1.16, 0, upper); t.rotation.z = -0.32; mesh(new THREE.SphereGeometry(0.12, 20, 14), skin, 0.24, 1.66, 0, upper); const cap = mesh(new THREE.SphereGeometry(0.128, 20, 10, 0, 7, 0, 1.5), body, 0.24, 1.68, 0, upper); cap.rotation.z = -0.3;
  for (const z of [-0.14, 0.14]) { const l = limb(0.075, 0.74, trousers, man); l.position.set(-0.04, 0.88, z); mesh(new THREE.BoxGeometry(0.26, 0.07, 0.11), '#ffffff', 0.05, 0.035, z, man); } }
const shoulder = new THREE.Vector3(0.2, 1.4, 0), arms = new THREE.Group(), club = new THREE.Group(); upper.add(arms, club);
for (const z of [-0.12, 0.12]) { const a = limb(0.045, 0.56, z < 0 ? body : body, arms); a.position.z = z; a.rotation.x = z * 1.6; }
mesh(new THREE.SphereGeometry(0.06, 12, 10), skin, 0, -0.62, 0, arms);
mesh(new THREE.CylinderGeometry(0.008, 0.012, 1, 8), mat('#d8dde2', { metalness: 0.8, roughness: 0.25 }), 0, -0.5, 0, club).name = 'shaft';
const head = mesh(new THREE.BoxGeometry(0.11, 0.055, 0.045), mat('#30343c', { metalness: 0.7, roughness: 0.3 }), 0.02, -1, 0, club);

// ---- the flourish: a swoosh behind the club head, and turf or sand thrown up at impact ----
const SW = 22, swPos = new Float32Array(SW * 6), swCol = new Float32Array(SW * 6), swGeo = new THREE.BufferGeometry(); swGeo.setAttribute('position', new THREE.BufferAttribute(swPos, 3)); swGeo.setAttribute('color', new THREE.BufferAttribute(swCol, 3));
swGeo.setIndex(Array.from({ length: SW - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
const swoosh = new THREE.Mesh(swGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })); swoosh.frustumCulled = false; scene.add(swoosh);
const tips = [], tipA = new THREE.Vector3(), tipB = new THREE.Vector3();
const bits = [], bitGeo = new THREE.TetrahedronGeometry(0.028), bitMats = { turf: mat('#5f9a36'), sand: mat('#e8d08e'), spark: new THREE.MeshBasicMaterial({ color: '#fff6c8' }) };
function burst(x, y, z, kind, n, speed) { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(bitGeo, bitMats[kind]); m.position.set(x, y + 0.03, z); scene.add(m); const a = Math.random() * 6.283, s = Math.random() * speed; bits.push({ m, v: [Math.cos(a) * s * 0.5, speed * (0.4 + Math.random()), Math.sin(a) * s * 0.5], life: 0.7 + Math.random() * 0.5 }); } }
let swing = 0, since = 9, shake = 0;

// ---- match ----
let phase = 'setup', hole = 0, course = null, players = [], cur = null, view = 'tee', settle = 0, theta = 0, shown = 0, armed = false, look = new THREE.Vector3(), mapInfo = null, pending = null, holdForm = 0;
const cam = { p: new THREE.Vector3(0, 3, 8), l: new THREE.Vector3(0, 0, -40) };
const link = connect({
  join(s) { if (phase !== 'setup' && !players.some((p) => p.s === s)) addPlayer(s, true); tell(s); lobby(); },
  leave(s) { lobby(); if (cur && cur.s === s && phase === 'aim') setTimeout(() => { if (cur && cur.s === s && phase === 'aim' && !slots().includes(s)) nextTurn(); }, 12000); },
  data(s, m) {
    if (m.t === 'start') { if (phase === 'setup') start(); else if (phase === 'over') { phase = 'setup'; start(); } return; }
    if (!cur || cur.s !== s) return;
    if (m.t === 'pose') { theta = clamp(+m.a || 0, -330, 330); return; }
    if (m.t === 'finish' && holdForm) { finishTip(m); return; }
    if (phase !== 'aim') return;
    if (m.t === 'club') { cur.club = clamp(cur.club + Math.sign(m.d), 0, CLUBS.length - 1); setClub(); turnInfo(); tell(s); }
    else if (m.t === 'aim') { cur.aim += clamp(+m.d || 0, -10, 10) * Math.PI / 180; }
    else if (m.t === 'set') { armed = true; sound('ready'); }
    else if (m.t === 'unset') { armed = false; theta = 0; }
    else if (m.t === 'strike') strike(m);
  },
});
function addPlayer(s, late) { players.push({ s, card: late && players[0] ? players[0].card.map((v, i) => HOLES[i].par * 2) : [], ball: late ? new Ball(course) : null, strokes: 0, done: !!late, club: 0, aim: 0 }); }
function lobby() { if (phase === 'setup') $('go').textContent = slots().length ? `Tee off with ${slots().length === 1 ? 'one player' : slots().length + ' players'}` : 'Waiting for a phone to join'; }
$('go').onclick = () => { if (slots().length) start(); };
function start() { players = []; slots().forEach((s) => addPlayer(s)); if (!players.length) return; hole = 0; $('setup').hidden = true; loadHole(); }
function loadHole() {
  if (course) { scene.remove(course.group); course.dispose(); }
  const h = HOLES[hole]; course = buildHole(h, hole); scene.add(course.group); mapInfo = course.drawMap($('map'));
  for (const p of players) { p.ball = new Ball(course); p.strokes = 0; p.done = false; }
  $('info').hidden = $('card').hidden = $('map').hidden = false; $('form').hidden = $('shot').hidden = true;
  flash(h.name, `Hole ${hole + 1}, par ${h.par}, ${yards(Math.hypot(...h.cup))} yards`, 3); cur = null; nextTurn();
}
const toCup = (p) => Math.hypot(p.ball.p[0] - course.cup[0], p.ball.p[2] + course.cup[1]);
const lieOf = (p) => (p.strokes === 0 ? 'tee' : course.surface(p.ball.p[0], -p.ball.p[2]));
const carryOf = (c) => ({ D: 232, '3W': 208, '5i': 172, '7i': 152, '9i': 130, PW: 116, SW: 78 })[c.id];      // metres at a full swing
function nextTurn() {
  // Furthest from the hole plays first, as in real golf. Off the tee everyone goes in order.
  const left = players.filter((p) => !p.done && (slots().includes(p.s) || !slots().length));
  if (!left.length) return holeOver();
  const tee = left.find((p) => p.strokes === 0);
  cur = tee || left.sort((a, b) => toCup(b) - toCup(a))[0];
  phase = 'aim'; armed = false; theta = 0; settle = 0; trailN = 0;
  const d = toCup(cur), lie = lieOf(cur);
  cur.club = lie === 'green' ? 7 : lie === 'fringe' && d < 14 ? 7 : lie === 'bunker' ? (d > 100 ? 4 : 6) : (() => { let i = lie === 'tee' ? 0 : 1; while (i < 6 && carryOf(CLUBS[i + 1]) >= d - 4) i++; return i; })();
  aimAt(); setClub(); body.color.set(color(cur.s)); view = 'address';
  turnInfo(); card(); tellAll();
  if (players.length > 1) flash(nameOf(cur.s), lie === 'green' ? `Putt, ${d.toFixed(1)} m` : `${yards(d)} yards to go`, 1.8, color(cur.s));
}
function aimAt() {                                               // at the flag, or down the fairway when it is out of reach
  const h = HOLES[hole], b = cur.ball.p, reach = carryOf(CLUBS[cur.club]) || 999; let tx = h.cup[0], td = h.cup[1];
  if (toCup(cur) > reach + 12) { let best = 1e9; for (let i = 1; i < h.path.length; i++) for (let k = 0; k <= 1; k += 0.05) { const x = h.path[i-1][0] + (h.path[i][0] - h.path[i-1][0]) * k, d = h.path[i-1][1] + (h.path[i][1] - h.path[i-1][1]) * k, e = Math.abs(Math.hypot(x - b[0], d + b[2]) - reach - 8); if (d > -b[2] && e < best) { best = e; tx = x; td = d; } } }
  cur.aim = Math.atan2(tx - b[0], td + b[2]);
}
function setClub() { const c = CLUBS[cur.club]; head.scale.set(c.id === 'D' ? 1.1 : 0.85, c.id === 'D' ? 1.15 : 0.8, c.id === 'D' ? 2 : c.id === '3W' ? 1.6 : 0.6); }
function turnInfo() {
  const h = HOLES[hole], lie = lieOf(cur), d = toCup(cur), w = Math.hypot(...h.wind), box = $('info');
  box.replaceChildren(el('h2', '', `Hole ${hole + 1}`), el('p', '', `Par ${h.par}, stroke ${cur.strokes + 1}`), el('p', '', lie === 'green' ? `${d.toFixed(1)} m to the cup` : `${yards(d)} yards to the flag`), el('p', 'lie', { tee: 'On the tee', fairway: 'Fairway', rough: 'Rough: shorter, less spin', bunker: 'Bunker: use the sand wedge', green: 'On the green, arrows show the break', fringe: 'Just off the green' }[lie]), el('p', '', CLUBS[cur.club].name), el('p', '', `Wind ${Math.round(w * 2.24)} mph ${h.wind[1] > 1.4 ? 'behind' : ''}${h.wind[0] > 0 ? ' to the right' : ' to the left'}`));
}
function card() {
  const t = $('card'); t.replaceChildren(); const head = t.insertRow(); head.append(el('th', '', ''), ...HOLES.map((h, i) => el('th', '', `${i + 1}`)), el('th', '', 'Total'));
  const par = t.insertRow(); par.append(el('td', '', 'Par'), ...HOLES.map((h) => el('td', '', h.par)), el('td', '', HOLES.reduce((a, h) => a + h.par, 0)));
  for (const p of players) { const r = t.insertRow(); r.style.setProperty('--c', color(p.s)); if (p === cur) r.className = 'on'; r.append(el('td', '', nameOf(p.s)), ...HOLES.map((h, i) => el('td', '', i < hole || p.card[i] ? p.card[i] : i === hole ? p.strokes || '·' : '')), el('td', '', p.card.reduce((a, b) => a + b, 0) + (p.card[hole] ? 0 : p.strokes))); }
}
function tell(s) {
  if (phase === 'setup' || phase === 'over') return link.send(s, { t: 'state', phase, title: phase === 'over' ? endText(s) : 'Golf', full: opt.full });
  const me = cur && cur.s === s;
  link.send(s, { t: 'state', phase: me ? phase : 'wait', who: cur ? nameOf(cur.s) : '', full: opt.full, club: cur ? CLUBS[cur.club].name : '', putter: !!(cur && CLUBS[cur.club].putter), dist: cur ? (lieOf(cur) === 'green' ? toCup(cur).toFixed(1) + ' m' : yards(toCup(cur)) + ' yards') : '' });
}
const tellAll = () => slots().forEach(tell);
const num = (v, a, b, d = 0) => (Number.isFinite(+v) ? clamp(+v, a, b) : d);
function strike(m) {
  const c = CLUBS[cur.club], hit = { speed: num(m.speed, 0, 3000), peak: num(m.peak, 1, 3000, 1), back: num(m.back, 0, 400), tempo: num(m.tempo, 0, 12, 3), face: num(m.face, -90, 90), path: num(m.path, -90, 90), off: num(m.off, -90, 90) };
  const f = golfForm(hit, { full: opt.full, putter: c.putter }), lie = lieOf(cur), L = launchFrom(c, hit, f, { ...opt, lie });
  if (L.speed < 0.4) return;
  phase = 'flight'; armed = false; view = 'fly'; settle = 0; trailN = 0; cur.strokes++; cur.lastFrom = cur.ball.p.slice(); cur.hit = hit;
  cur.ball.launch({ ...L, heading: cur.aim + L.turn }); sound(c.putter ? 'putt' : 'golf', L.power);
  since = 0; { const p = cur.lastFrom, y = course.height(p[0], -p[2]); if (!c.putter) { burst(p[0], y, p[2], lie === 'bunker' ? 'sand' : 'turf', lie === 'bunker' ? 90 : 34, lie === 'bunker' ? 3.6 : 2.6); burst(p[0], y + 0.05, p[2], 'spark', 14, 3); shake = Math.min(1, L.power) * 0.07; } else burst(p[0], y, p[2], 'spark', 6, 0.8); }
  const side = HUB.lefty(cur.s), dir = (v) => Math.abs(v) < 1.5 ? 'square' : `${Math.abs(v).toFixed(0)}° ${(v > 0) !== side ? 'open' : 'closed'}`, dp = (v) => Math.abs(v) < 2 ? 'straight' : `${Math.abs(v).toFixed(0)}° ${v > 0 ? 'right' : 'left'}`;
  const rows = [['Tempo', f.tempo, hit.tempo.toFixed(1) + ' to 1'], ['Club face', f.face, dir(hit.face)], ['Swing line', f.path, dp(hit.path)], ['Contact', f.strike, f.strike > 0.8 ? 'centre' : hit.off * (side ? -1 : 1) > 0 ? 'toe' : 'heel']];
  if (!c.putter) rows.push(['Release', f.release, Math.round(hit.speed / hit.peak * 100) + '%'], ['Power', clamp(f.power, 0, 1), Math.round(L.clubSpeed * 2.237) + ' mph']);
  const tip = golfTip(hit, f, side); holdForm = 1; pending = { rows, tip, f };
  formCard(`${Math.round(f.total * 100)}% form`, rows, tip, color(cur.s)); link.send(cur.s, { t: 'form', rows, tip, score: Math.round(f.total * 100) });
  $('shot').hidden = c.putter; tellAll(); card();
}
function finishTip(m) { if (!pending || pending.f.total < 0.8 || !(+m.through < 60) || CLUBS[cur.club].putter) return; holdForm = 0; pending.tip = 'Good strike, but you stopped at the ball. Swing on through to a high finish.'; formCard(`${Math.round(pending.f.total * 100)}% form`, pending.rows, pending.tip, color(cur.s)); }
function onBall(type, d) {
  if (type === 'tree') { sound('land'); flash('Into the trees', '', 1.4); }
  if (type === 'land') sound(d.kind === 'green' || d.kind === 'bunker' ? 'land' : 'land');
  if (type === 'water') { sound('splash'); cur.strokes++; const b = cur.ball, back = Math.hypot(b.dry[0] - cur.lastFrom[0], b.dry[2] - cur.lastFrom[2]) || 1, k = Math.max(0, (back - 4) / back); b.p = [cur.lastFrom[0] + (b.dry[0] - cur.lastFrom[0]) * k, 0, cur.lastFrom[2] + (b.dry[2] - cur.lastFrom[2]) * k]; if (course.surface(b.p[0], -b.p[2]) === 'water') b.p = cur.lastFrom.slice(); flash('Splash', 'One penalty stroke', 2); settle = 2; }
  if (type === 'cup') {
    cur.done = true; const h = HOLES[hole], over = cur.strokes - h.par; cur.card[hole] = cur.strokes; sound('cup'); sound('cheer');
    flash(cur.strokes === 1 ? 'Hole in one' : { '-3': 'Albatross', '-2': 'Eagle', '-1': 'Birdie', 0: 'Par', 1: 'Bogey', 2: 'Double bogey' }[over] || `In for ${cur.strokes}`, nameOf(cur.s), 2.6, color(cur.s)); link.send(cur.s, { t: 'buzz', p: [60, 60, 160] }); settle = 2.8;
  }
  if (type === 'stop') { settle = 1.7;
    if (CLUBS[cur.club].putter) { const f = cur.lastFrom, cx = course.cup[0] - f[0], cz = -course.cup[1] - f[2], len = Math.hypot(cx, cz) || 1, along = ((cur.ball.p[0] - f[0]) * cx + (cur.ball.p[2] - f[2]) * cz) / len, d = along - len; flash(Math.abs(d) < 0.4 ? 'Good pace' : `${Math.abs(d).toFixed(1)} m ${d > 0 ? 'too long' : 'short'}`, `${toCup(cur).toFixed(1)} m left`, 1.6); } if (cur.strokes >= HOLES[hole].par * 2) { cur.done = true; cur.card[hole] = cur.strokes; flash('Picked up', `${cur.strokes} is the most you can take here`, 2.2); settle = 2.4; } }
  card();
}
function holeOver() { players.forEach((p) => { if (!p.card[hole]) p.card[hole] = p.done ? p.strokes : HOLES[hole].par * 2; }); hole++; if (hole < HOLES.length) return loadHole(); gameOver(); }
const total = (p) => p.card.reduce((a, b) => a + b, 0);
const endText = (s) => { const p = players.find((q) => q.s === s), best = Math.min(...players.map(total)); return !p ? 'Round over' : players.length > 1 && total(p) === best ? 'You win' : `Round over: ${total(p)}`; };
function gameOver() {
  phase = 'over'; hole = HOLES.length - 1; const best = Math.min(...players.map(total)), won = players.filter((p) => total(p) === best), par = HOLES.reduce((a, h) => a + h.par, 0), d = best - par;
  if (players.length > 1) link.win(won.map((p) => p.s)); sound('win'); sound('cheer');
  flash(players.length > 1 ? won.map((p) => nameOf(p.s)).join(' and ') + (won.length > 1 ? ' tie' : ' wins') : `${best} strokes`, `${best} strokes, ${d === 0 ? 'level par' : Math.abs(d) + (d < 0 ? ' under par' : ' over par')}`, 5); card();
  $('setup').hidden = false; $('go').textContent = 'Play again'; $('form').hidden = $('shot').hidden = $('map').hidden = $('info').hidden = true; tellAll();
}
options('full', FULL, 'full'); options('strict', STRICT, 'forgive'); lobby();
course = buildHole(HOLES[0], 0); scene.add(course.group);

const v = new THREE.Vector3(), fwd = new THREE.Vector3(), right = new THREE.Vector3(), want = new THREE.Vector3(), wl = new THREE.Vector3(), Q = new THREE.Quaternion(), hang = new THREE.Vector3(), ax = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0), q0 = new THREE.Quaternion();
let acc = 0;
S.run((dt, time) => {
  if (course) { const c = course.cloth.geometry.attributes.position; for (let i = 0; i < c.count; i++) c.setZ(i, Math.sin(time * 5 + c.getX(i) * 6) * 0.05 * (c.getX(i) + 0.4)); c.needsUpdate = true; course.update(time, camera.position.toArray()); }
  if (!cur || phase === 'setup') { camera.position.set(Math.sin(time * 0.05) * 30 + 10, 14, 26); camera.lookAt(24, 0, -160); S.follow(v.set(0, 0, -10)); man.visible = ballMesh.visible = halo.visible = aimLine.visible = trail.visible = swoosh.visible = false; return; }
  const b = cur.ball;
  if (phase === 'flight') {
    if (b.moving) { acc += dt; while (acc > 0 && b.moving) { b.step(0.002, onBall); acc -= 0.002; } if (trailN < TRAIL && (b.air || CLUBS[cur.club].putter) && time - (trail.t || 0) > 0.025) { trailPos.set(b.p, trailN * 3); trailPos[trailN * 3 + 1] += 0.03; trailN++; trail.t = time; } }
    else { settle -= dt; if (settle <= 0) { holdForm = 0; nextTurn(); } }
    if (phase === 'flight' && cur && cur.lastFrom && !CLUBS[cur.club].putter) $('shot').replaceChildren(...[['Carry', b.carry === null ? '…' : yards(b.carry) + ' yd'], ['Total', yards(Math.hypot(b.p[0] - cur.lastFrom[0], b.p[2] - cur.lastFrom[2])) + ' yd'], ['Height', yards(b.apex) + ' yd'], ['Left', toCup(cur) < 20 ? toCup(cur).toFixed(1) + ' m' : yards(toCup(cur)) + ' yd']].map(([n, t]) => { const d = el('div', '', n); d.prepend(el('b', '', t)); return d; }));
  }
  swoosh.visible = true; trailGeo.setDrawRange(0, trailN); trailGeo.attributes.position.needsUpdate = true; trail.visible = trailN > 1;
  // golfer, club, aim line
  const putt = CLUBS[cur.club].putter, at = phase === 'flight' && cur.lastFrom ? cur.lastFrom : b.p, side = HUB.lefty(cur.s) ? -1 : 1;
  fwd.set(Math.sin(cur.aim), 0, -Math.cos(cur.aim)); right.set(Math.cos(cur.aim), 0, Math.sin(cur.aim));
  man.visible = true; man.position.set(at[0], course.height(at[0], -at[2]), at[2]).addScaledVector(right, -0.92 * side).addScaledVector(fwd, -0.03); man.rotation.y = -cur.aim + (side < 0 ? Math.PI : 0);
  // after the strike the golfer carries on through to a full finish, however the phone ended up
  since += dt; let goal = theta; if (phase === 'flight' && !putt) goal = Math.max(theta, Math.min(215, since * 640));
  if (putt && phase === 'flight') goal = Math.max(theta, Math.min(22, since * 90));
  shown += (goal - shown) * ease(dt, phase === 'flight' ? 16 : 28);
  const turn = putt ? 0 : clamp(shown, -170, 215) / 180; hips.rotation.y = turn * (turn < 0 ? 0.55 : 0.85) * side; hips.position.z = -turn * 0.05 * side;
  hang.set(0.92 - shoulder.x, 0.03 - shoulder.y, 0).normalize(); ax.crossVectors(hang, v.set(0, 0, -side)).normalize(); q0.setFromUnitVectors(down, hang);
  arms.position.copy(shoulder); arms.quaternion.copy(Q.setFromAxisAngle(ax, clamp(shown * 0.6, -125, 125) * Math.PI / 180)).multiply(q0);
  club.position.set(0, -0.62, 0).applyQuaternion(arms.quaternion).add(shoulder); club.quaternion.copy(Q.setFromAxisAngle(ax, shown * Math.PI / 180)).multiply(q0);
  const len = Math.hypot(0.92 - shoulder.x, shoulder.y - 0.03) - 0.62; club.children[0].scale.y = len; club.children[0].position.y = -len / 2; head.position.y = -len;
  // swoosh: the path of the club head over the last few frames, bright when it is moving fast
  const fast = Math.min(1, Math.abs(shown - swing) / Math.max(dt, 0.001) / 500); swing = shown; hips.updateMatrixWorld(true);
  club.localToWorld(tipA.set(0, -len, 0)); club.localToWorld(tipB.set(0, -len * 0.72, 0)); tips.unshift([tipA.x, tipA.y, tipA.z, tipB.x, tipB.y, tipB.z, putt ? 0 : fast]); tips.length = Math.min(tips.length, SW);
  for (let i = 0; i < SW; i++) { const t = tips[Math.min(i, tips.length - 1)], k = t[6] * (1 - i / SW) * 0.8; swPos.set(t.slice(0, 6), i * 6); swCol.set([k, k * 0.95, k * 0.7, k * 0.5, k * 0.45, k * 0.3], i * 6); }
  swGeo.attributes.position.needsUpdate = swGeo.attributes.color.needsUpdate = true;
  for (let i = bits.length - 1; i >= 0; i--) { const p = bits[i]; p.life -= dt; p.v[1] -= 9.8 * dt; p.m.position.x += p.v[0] * dt; p.m.position.y += p.v[1] * dt; p.m.position.z += p.v[2] * dt; p.m.rotation.x += dt * 9; p.m.rotation.y += dt * 7; if (p.life <= 0) { scene.remove(p.m); bits.splice(i, 1); } }
  const low = b.p[1] < 1 ? course.height(b.p[0], -b.p[2]) * (1 - b.p[1]) : 0;
  ballMesh.visible = true; ballMesh.position.set(b.p[0], b.p[1] + 0.0335 + Math.max(low, -0.55), b.p[2]); const far = camera.position.distanceTo(ballMesh.position); ballMesh.scale.setScalar(clamp(far / 9, 1, 9));
  if (cur.done && !b.moving) ballMesh.visible = false;
  halo.visible = phase === 'aim' && armed; halo.position.set(b.p[0], 0.02, b.p[2]); halo.rotation.x = -Math.PI / 2; halo.scale.setScalar(0.09 + Math.sin(time * 5) * 0.012); halo.material.color.set(color(cur.s));
  aimLine.visible = phase === 'aim'; aimLine.position.set(b.p[0], Math.max(0, course.height(b.p[0], -b.p[2])) + 0.01, b.p[2]); aimLine.rotation.y = -cur.aim;
  // camera
  if (phase === 'aim' || (putt && phase === 'flight')) { const back = putt ? 3 : 4.6; want.set(b.p[0], putt ? 1.5 : 1.85, b.p[2]).addScaledVector(fwd, -back).addScaledVector(right, putt ? 0.25 : 0.55); if (putt && phase === 'flight') want.set(cur.lastFrom[0], 1.6, cur.lastFrom[2]).addScaledVector(fwd, -2.6).lerp(v.set(b.p[0], 1.4, b.p[2]).addScaledVector(fwd, -2.4), 0.8); wl.set(b.p[0], putt ? 0 : 0.9, b.p[2]).addScaledVector(fwd, putt ? Math.min(6, toCup(cur) * 0.6 + 0.5) : 16); }
  else { const sp = Math.hypot(b.v[0], b.v[2]) || 1; v.set(b.v[0] / sp, 0, b.v[2] / sp); if (b.t < 0.55) { want.copy(cam.p); wl.set(...b.p); } else { if (b.moving && sp > 1.5) look.copy(v); want.set(b.p[0], Math.max(2.6, b.p[1] * 0.75 + 2.4), b.p[2]).addScaledVector(look, -clamp(9 + b.p[1] * 0.4, 7, 24)); wl.set(b.p[0], b.p[1], b.p[2]).addScaledVector(look, 5); } }
  if (cam.p.distanceTo(want) > 90 && phase === 'aim') { cam.p.copy(want); cam.l.copy(wl); }
  want.y = Math.max(want.y, course.height(want.x, -want.z) + 1.2);
  cam.p.lerp(want, ease(dt, phase === 'aim' ? 4 : 2.6)); cam.l.lerp(wl, ease(dt, phase === 'aim' ? 5 : 7)); camera.position.copy(cam.p); shake *= Math.exp(-dt * 9); camera.position.y += Math.sin(time * 61) * shake; camera.position.x += Math.sin(time * 47) * shake * 0.6; camera.lookAt(cam.l);
  S.follow(v.set(b.p[0], 0, b.p[2])); if (scene.userData.dome) scene.userData.dome.position.set(camera.position.x, 0, camera.position.z);
  course.arrows.visible = lieOf(cur) === 'green' || putt; course.flag.visible = !putt || toCup(cur) > 5;
  if (mapInfo && !$('map').hidden) { const g = $('map').getContext('2d'), M = mapInfo; g.drawImage(M.img, 0, 0, M.cw, M.ch); const dot = (x, z, r, c) => { g.beginPath(); g.arc(M.X(x), M.Y(z), r, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); }; if (phase === 'aim' && !putt) { const r = carryOf(CLUBS[cur.club]); g.strokeStyle = '#fff'; g.lineWidth = 3; g.setLineDash([8, 7]); g.beginPath(); g.moveTo(M.X(b.p[0]), M.Y(b.p[2])); g.lineTo(M.X(b.p[0] + fwd.x * r), M.Y(b.p[2] + fwd.z * r)); g.stroke(); g.setLineDash([]); } dot(course.cup[0], -course.cup[1], 6, '#ff5a36'); players.forEach((p) => { if (!p.done && p.ball) dot(p.ball.p[0], p.ball.p[2], p === cur ? 9 : 6, color(p.s)); }); }
});
window.golfTest = { get state() { return { phase, hole, cur: cur && { s: cur.s, club: CLUBS[cur.club].id, strokes: cur.strokes, d: toCup(cur), lie: lieOf(cur) }, cards: players.map((p) => p.card) }; }, opt, skipTo(h) { hole = h; loadHole(); }, drop(x, d) { cur.ball.p = [x, 0, -d]; cur.aim = Math.atan2(course.cup[0] - x, course.cup[1] - d); } };
