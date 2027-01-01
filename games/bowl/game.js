import { THREE, $, el, stage, mesh, mat, canvasTexture, connect, slots, color, nameOf, formCard, flash, sound, clamp, ease, seeded } from '../../shared/kit.js';
import { bowlForm, bowlTip } from '../../shared/swing.js';
import { makeLane, throwFrom, LANE, PROFILE, DT } from './lane.js';
import { newCard, frameDone, standing, scores, totalSoFar, marks } from './score.js';
const S = stage({ sky: null, ambient: 0.75, sun: [2.5, 9, 4], sunPower: 1.5, sunColor: '#ffe9cc', shadow: 9, far: 80 }), { scene, camera } = S;
scene.background = new THREE.Color('#1a1030'); scene.fog = new THREE.Fog('#1a1030', 18, 44);
const opt = { len: 10, strict: 0.6 };
function options(id, list, key) { $(id).replaceChildren(...list.map(([n, v]) => { const b = el('button', '', n); b.setAttribute('aria-pressed', opt[key] === v); b.onclick = () => { opt[key] = v; options(id, list, key); }; return b; })); }
options('len', [['3 frames', 3], ['5 frames', 5], ['10 frames', 10]], 'len'); options('strict', [['Relaxed', 0.35], ['Real', 0.6], ['League', 1]], 'strict');

// ---- the alley ----
const rnd = seeded(5), W = LANE.W, LEN = 20;
const wood = canvasTexture(1024, 2048, (g, w, h) => {
  const n = 39, bw = w / n; for (let i = 0; i < n; i++) { g.fillStyle = `hsl(${31 + rnd() * 5},${52 + rnd() * 10}%,${62 + rnd() * 9}%)`; g.fillRect(i * bw, 0, bw + 1, h); for (let k = 0; k < 7; k++) { g.fillStyle = `rgba(120,70,20,${0.03 + rnd() * 0.05})`; g.fillRect(i * bw + rnd() * bw, 0, 1 + rnd() * 2, h); } }
  g.fillStyle = 'rgba(90,50,15,.35)'; for (let i = 0; i <= n; i++) g.fillRect(i * bw, 0, 1, h);
  // the seven aiming arrows, 15 feet out, and the dots before them (bottom of the picture is the foul line)
  const Y = (m) => h - (m / LEN) * h; g.fillStyle = '#5c2b12';
  for (let i = -3; i <= 3; i++) { const x = w / 2 + i * bw * 5, y = Y(4.75 - Math.abs(i) * 0.28); g.beginPath(); g.moveTo(x, y - 26); g.lineTo(x + 11, y + 14); g.lineTo(x - 11, y + 14); g.fill(); }
  for (const i of [-14, -11, -8, -5, -3, 3, 5, 8, 11, 14]) { g.beginPath(); g.ellipse(w / 2 + i * bw, Y(2.1), 6, 4, 0, 0, 7); g.fill(); }
});
const gloss = (t) => new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.12 });
for (const k of [-2, -1, 0, 1, 2]) { const x = k * 1.9, l = mesh(new THREE.PlaneGeometry(W, LEN), gloss(wood), x, 0, -LEN / 2, scene); l.rotation.x = -Math.PI / 2; for (const s of [-1, 1]) { const gut = mesh(new THREE.CylinderGeometry(LANE.GUT / 2, LANE.GUT / 2, LEN, 14, 1, true, 0, Math.PI), new THREE.MeshStandardMaterial({ color: '#2a2342', roughness: 0.4, metalness: 0.4, side: THREE.DoubleSide }), x + s * (W / 2 + LANE.GUT / 2), 0, -LEN / 2, scene, false); gut.rotation.set(Math.PI / 2, 0, 0); gut.rotation.order = 'ZXY'; gut.rotation.set(-Math.PI / 2, Math.PI / 2, 0); } }
for (let k = -3; k <= 2; k++) { const d = mesh(new THREE.BoxGeometry(0.36, 0.07, LEN), '#4b2f86', k * 1.9 + 0.95, 0.0, -LEN / 2, scene); d.receiveShadow = true; }
mesh(new THREE.BoxGeometry(12, 0.1, 6), new THREE.MeshPhysicalMaterial({ color: '#c98d49', roughness: 0.3, clearcoat: 0.6 }), 0, -0.05, 3, scene); mesh(new THREE.BoxGeometry(12, 0.004, 0.03), '#1a1030', 0, 0.002, 0.0, scene, false);
const mask = canvasTexture(1536, 256, (g, w, h) => { g.fillStyle = '#ff5a36'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffc21a'; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(i * 190 - 60, h); g.lineTo(i * 190 + 40, 0); g.lineTo(i * 190 + 110, 0); g.lineTo(i * 190 + 10, h); g.fill(); } });
mesh(new THREE.BoxGeometry(10, 1.6, 0.1), new THREE.MeshBasicMaterial({ map: mask }), 0, 1.55, LANE.HEAD + 0.55, scene, false);
mesh(new THREE.BoxGeometry(10, 3, 0.1), '#0d0719', 0, 0.6, LANE.END - 1.3, scene, false); for (const x of [-1, 1]) mesh(new THREE.BoxGeometry(0.1, 1.1, 2.3), '#3b2a66', x * 0.86, 0.3, LANE.HEAD - 0.4, scene);
const deck = new THREE.PointLight('#fff2dd', 14, 7, 1.6); deck.position.set(0, 1.2, LANE.HEAD + 1.4); scene.add(deck);
for (const z of [-4, -9, -14]) { const t = mesh(new THREE.BoxGeometry(8, 0.05, 0.12), new THREE.MeshBasicMaterial({ color: '#ff8fd0' }), 0, 3.2, z, scene, false); t.material.fog = false; const p = new THREE.PointLight('#e9a8ff', 7, 9, 1.4); p.position.set(0, 2.9, z); scene.add(p); }

const pinGeo = new THREE.LatheGeometry(PROFILE.map(([y, r]) => new THREE.Vector2(r, y - 0.147)), 28); pinGeo.computeVertexNormals();
const pinTex = canvasTexture(8, 256, (g) => { g.fillStyle = '#fbf8f1'; g.fillRect(0, 0, 8, 256); g.fillStyle = '#d8262c'; g.fillRect(0, 256 * (1 - 0.66), 8, 7); g.fillRect(0, 256 * (1 - 0.61), 8, 7); });
const pinMat = new THREE.MeshPhysicalMaterial({ map: pinTex, roughness: 0.28, clearcoat: 0.7 });
const pinMesh = Array.from({ length: 10 }, () => mesh(pinGeo, pinMat, 0, 0, 0, scene));
for (const k of [-1, 1]) for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) mesh(pinGeo, pinMat, k * 1.9 + (i - r / 2) * 0.3048, 0.147, LANE.HEAD - r * 0.264, scene);
const swirl = (c) => canvasTexture(512, 256, (g) => { g.fillStyle = c; g.fillRect(0, 0, 512, 256); for (let i = 0; i < 26; i++) { g.strokeStyle = i % 2 ? 'rgba(255,255,255,.28)' : 'rgba(0,0,0,.24)'; g.lineWidth = 3 + rnd() * 12; g.beginPath(); const x = rnd() * 512, y = rnd() * 256; g.moveTo(x, y); g.bezierCurveTo(x + 90, y - 90, x + 150, y + 90, x + 250, y - 20); g.stroke(); } g.fillStyle = '#111'; for (const [x, y] of [[120, 70], [142, 66], [130, 92]]) { g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); } });
const ballMesh = mesh(new THREE.SphereGeometry(LANE.R, 40, 28), new THREE.MeshPhysicalMaterial({ roughness: 0.12, clearcoat: 1 }), 0, -5, 0, scene); const skins = {};
const guide = new THREE.Group(); for (let i = 0; i < 16; i++) { const d = mesh(new THREE.CircleGeometry(0.022, 14), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.8 - i * 0.035 }), 0, 0.004, -0.4 - i * 0.42, guide, false); d.rotation.x = -Math.PI / 2; } scene.add(guide);
const sweep = mesh(new THREE.BoxGeometry(W + 0.4, 0.3, 0.05), '#ff5a36', 0, 1.6, LANE.HEAD + 0.5, scene);

// ---- match ----
let lane = null, phase = 'setup', players = [], cur = null, frame = 0, theta = 0, held = false, t = 0, acc = 0, heard = 0, last = null, fresh = true, path = 0;
const link = connect({
  join(s) { if (phase !== 'setup' && phase !== 'over' && !players.some((p) => p.s === s)) { const c = newCard(players[0].card.length); for (let i = 0; i < frame; i++) c[i] = i === c.length - 1 ? [0, 0] : [0, 0]; players.push({ s, card: c, x: 0, aim: 0 }); sheet(); } tell(s); lobby(); },
  leave(s) { lobby(); if (cur && cur.s === s && phase === 'aim') setTimeout(() => { if (cur && cur.s === s && phase === 'aim' && !slots().includes(s)) { const f = cur.card[frame]; while (!frameDone(cur.card, frame)) f.push(0); next(); } }, 12000); },
  data(s, m) {
    if (m.t === 'start') { if (phase === 'setup' || phase === 'over') start(); return; }
    if (!cur || cur.s !== s || phase !== 'aim') return;
    if (m.t === 'pose') { theta = clamp(+m.a || 0, -170, 170); held = true; }
    else if (m.t === 'move') cur.x = clamp(cur.x + clamp(+m.d || 0, -1, 1) * 0.053, -0.42, 0.42);
    else if (m.t === 'aim') cur.aim = clamp(cur.aim + clamp(+m.d || 0, -1, 1) * 0.35, -3, 3);
    else if (m.t === 'drop') held = false;
    else if (m.t === 'throw') bowl(m);
  },
});
function lobby() { if (phase === 'setup') $('go').textContent = !lane ? 'Setting the pins…' : slots().length ? `Bowl with ${slots().length === 1 ? 'one player' : slots().length + ' players'}` : 'Waiting for a phone to join'; }
$('go').onclick = () => { if (slots().length) start(); };
function start() { if (!lane || !slots().length) return; players = slots().map((s) => ({ s, card: newCard(opt.len), x: 0, aim: 0 })); frame = 0; cur = null; $('setup').hidden = true; $('sheet').hidden = false; phase = 'aim'; next(); }
function next() {
  const here = (p) => slots().includes(p.s) || !slots().length;
  let p = cur && !frameDone(cur.card, frame) ? cur : null;
  if (!p) { p = players.find((q) => !frameDone(q.card, frame) && here(q)); if (!p) { players.forEach((q) => { while (!frameDone(q.card, frame)) q.card[frame].push(0); }); frame++; if (frame >= players[0].card.length) return over(); p = players.find(here) || players[0]; } }
  const changed = p !== cur; cur = p; phase = 'aim'; held = false; theta = 0; fresh = standing(p.card, frame) === 10; lane.reset(fresh); if (!skins[p.s]) skins[p.s] = swirl(color(p.s)); ballMesh.material.map = skins[p.s]; ballMesh.material.needsUpdate = true;
  if (changed) { $('form').hidden = $('speed').hidden = true; if (players.length > 1) flash(nameOf(p.s), `Frame ${frame + 1}`, 1.6, color(p.s)); } sheet(); tellAll();
}
function sheet() {
  const T = $('sheet'); T.replaceChildren(); for (const p of players) { const r = T.insertRow(); r.style.setProperty('--c', color(p.s)); if (p === cur) r.className = 'on'; r.append(el('td', 'n', nameOf(p.s))); const sc = scores(p.card); p.card.forEach((f, i) => { const d = el('td', p === cur && i === frame ? 'cur' : ''); d.append(el('small', '', marks(p.card, i) || '\u00a0'), sc[i] === null ? '\u00a0' : String(sc[i])); r.append(d); }); r.append(el('td', 't', totalSoFar(p.card))); }
}
function tell(s) { const me = cur && cur.s === s; link.send(s, { t: 'state', phase: phase === 'setup' || phase === 'over' ? phase : me ? phase : 'wait', who: cur ? nameOf(cur.s) : '', left: cur && phase === 'aim' ? standing(cur.card, frame) : 0, title: phase === 'over' ? ending(s) : 'Bowling' }); }
const tellAll = () => slots().forEach(tell);
const num = (v, a, b, d = 0) => (Number.isFinite(+v) ? clamp(+v, a, b) : d);
function bowl(m) {
  const r = { speed: num(m.speed, 0, 1500), angle: num(m.angle, -90, 170), back: num(m.back, 0, 200), path: num(m.path, -60, 60), roll: num(m.roll, -1500, 1500), twist: num(m.twist, -180, 180), wobble: num(m.wobble, 0, 90) }, f = bowlForm(r), go = throwFrom(r, { sens: opt.strict, x: cur.x, aim: cur.aim });
  lane.roll(go); phase = 'roll'; t = 0; acc = 0; heard = 0; held = false; sound(go.loft > 0.5 ? 'drop' : 'land'); if (go.loft > 0.5) sound('drop');
  const mph = go.speed * 2.237, hook = Math.abs(go.side) < 2 ? 'none' : `${Math.round(Math.abs(go.side) * 9.55)} rpm ${go.side > 0 ? 'left' : 'right'}`, tip = bowlTip(r, f);
  const rows = [['Release', f.release, r.angle < -4 ? 'early' : r.angle > 26 ? 'late' : 'clean'], ['Line', f.line, Math.abs(r.path) <= 5 ? 'straight' : `${Math.abs(r.path).toFixed(0)}° ${r.path > 0 ? 'right' : 'left'}`], ['Arm swing', f.swing, r.wobble < 10 ? 'straight' : 'wandering'], ['Backswing', f.back, Math.round(r.back) + '°'], ['Hook', 1, hook]];
  formCard(`${Math.round(f.total * 100)}% form`, rows, tip, color(cur.s)); link.send(cur.s, { t: 'form', rows, tip }); $('speed').hidden = false; $('speed').replaceChildren(el('b', '', mph.toFixed(1)), 'mph'); tellAll();
}
function scored() {
  const before = standing(cur.card, frame), n = Math.min(before, lane.gutter ? 0 : lane.count()), f = cur.card[frame], first = before === 10; f.push(n); phase = 'show'; t = 0;
  const three = (k) => { const flat = cur.card.flat(); return flat.length >= k && flat.slice(-k).every((v) => v === 10); };
  if (first && n === 10) { flash(three(3) ? 'Turkey' : three(2) ? 'Double' : 'Strike', nameOf(cur.s), 2.2, '#ffc21a'); sound('win'); sound('cheer'); link.send(cur.s, { t: 'buzz', p: [80, 50, 80, 50, 200] }); }
  else if (!first && n === before) { flash('Spare', nameOf(cur.s), 2, color(cur.s)); sound('good'); sound('cheer'); }
  else if (lane.gutter) { flash('Gutter', '', 1.6); sound('bad'); } else flash(String(n), n === 1 ? 'pin' : 'pins', 1.6);
  sheet();
}
const ending = (s) => { const p = players.find((q) => q.s === s), best = Math.max(...players.map((q) => totalSoFar(q.card))); return !p ? 'Game over' : players.length > 1 && totalSoFar(p.card) === best ? 'You win' : `${totalSoFar(p.card)} points`; };
function over() { phase = 'over'; cur = null; frame = players[0].card.length - 1; const best = Math.max(...players.map((p) => totalSoFar(p.card))), won = players.filter((p) => totalSoFar(p.card) === best); if (players.length > 1) link.win(won.map((p) => p.s)); sound('win'); sound('cheer'); flash(players.length > 1 ? won.map((p) => nameOf(p.s)).join(' and ') + (won.length > 1 ? ' tie' : ' wins') : String(best), `${best} points`, 5); sheet(); $('form').hidden = $('speed').hidden = true; $('setup').hidden = false; $('go').textContent = 'Bowl again'; tellAll(); }

const want = new THREE.Vector3(0, 1.6, 3.2), look = new THREE.Vector3(0, 0.3, -9), wl = new THREE.Vector3(); camera.position.copy(want); camera.fov = 40; camera.updateProjectionMatrix(); let swing = 0;
S.run((dt, time) => {
  if (!lane) return;
  const b = lane.ball;
  if (phase === 'roll' || phase === 'show') { acc += dt; while (acc > DT) { lane.step(); acc -= DT; } }
  if (phase === 'roll') {
    t += dt; const p = b.translation(); let moving = 0; for (const q of lane.pins) { if (!q.up) continue; const v = q.b.linvel(); if (Math.hypot(v.x, v.y, v.z) > 0.5) moving++; }
    if (moving > heard) { if (heard === 0 && moving > 1) sound('crash'); else sound('pin', Math.min(1, moving / 6)); heard = moving; }
    if (lane.gutter && !path) { path = 1; sound('gutter'); }
    if ((p.z < LANE.END - 0.2 || p.y < -0.3 || t > 13) && (lane.arrived = (lane.arrived || 0) + dt) > 2.4 && (lane.still() || lane.arrived > 5)) { lane.arrived = 0; path = 0; scored(); }
  } else if (phase === 'show') { t += dt; if (t > 2.1) next(); }
  lane.pins.forEach((p, i) => { const m = pinMesh[i], q = p.b.translation(), r = p.b.rotation(); m.visible = p.up; m.position.set(q.x, q.y, q.z); m.quaternion.set(r.x, r.y, r.z, r.w); });
  sweep.position.y += ((phase === 'show' && t > 1.2 ? 0.2 : 1.6) - sweep.position.y) * ease(dt, 9); sweep.position.z = phase === 'show' && t > 1.5 ? LANE.HEAD + 0.5 - (t - 1.5) * 2.6 : LANE.HEAD + 0.5;
  guide.visible = phase === 'aim' && !!cur; swing += ((held ? theta : 0) - swing) * ease(dt, 30);
  if (phase === 'aim' && cur) { const a = swing * Math.PI / 180, sh = 0.93; ballMesh.position.set(cur.x, sh - Math.cos(a) * 0.76 + (held ? 0 : 0.0), 0.12 - Math.sin(a) * 0.76); ballMesh.rotation.set(0.6, 0, 0); ballMesh.visible = true; guide.position.x = cur.x; guide.rotation.y = -cur.aim * Math.PI / 180; }
  else if (b.isEnabled()) { const p = b.translation(), q = b.rotation(); ballMesh.position.set(p.x, p.y, p.z); ballMesh.quaternion.set(q.x, q.y, q.z, q.w); ballMesh.visible = p.y > -0.4; } else ballMesh.visible = false;
  if (phase === 'roll' || phase === 'show') { const z = Math.max(ballMesh.visible ? ballMesh.position.z : -20, -20); want.set(ballMesh.position.x * 0.2, clamp(1.5 + z * 0.012, 1.15, 1.6), Math.max(LANE.HEAD + 3.6, z + 3.2)); wl.set(0, 0.22, Math.min(-9, Math.max(LANE.HEAD - 0.4, z - 4))); }
  else { want.set(cur ? cur.x * 0.35 : 0, 1.62, 3.3); wl.set(0, 0.35, -9); }
  camera.position.lerp(want, ease(dt, 3.4)); look.lerp(wl, ease(dt, 4)); camera.lookAt(look); S.follow(new THREE.Vector3(0, 0, camera.position.z - 6));
});
lane = await makeLane(); lobby();
window.bowlTest = { get state() { return { phase, frame, cur: cur && cur.s, cards: players.map((p) => p.card), totals: players.map((p) => totalSoFar(p.card)) }; }, opt };
