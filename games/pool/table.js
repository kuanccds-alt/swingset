import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { setUp, buildTable, buildCue } from './scene.js';
import { TableSocket } from './table-net.js';

const COLORS = ['#f5f2ea', '#f2c417', '#1d5fd1', '#d9342b', '#6b2fa0', '#ee7a15', '#178a4c', '#8c1f2d', '#141414'];
const color = n => COLORS[n > 8 ? n - 8 : n];
const $ = id => document.getElementById(id);
const canvas = $('table');

let state = null, anim = null, audio = null, ws = null, hover = null;
let view = 'auto', joinHidden = null;

const post = body => ws && ws.readyState === 1 && ws.send(JSON.stringify(body));

// ---- scene ----
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
const scene = new THREE.Scene();
const lamp = setUp(renderer, scene);
const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 40);
camera.position.set(0, 1.9, 1.9);
const orbit = new OrbitControls(camera, canvas);
orbit.maxPolarAngle = 1.45; orbit.minDistance = 0.3; orbit.maxDistance = 4.5; orbit.enabled = false;
const target = new THREE.Vector3();

let T = null; // table size, from the server
const wx = x => x - T.w / 2, wz = y => y - T.h / 2;
function ballTexture(n) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
  const g = cv.getContext('2d');
  g.fillStyle = n > 8 || n === 0 ? '#f5f2ea' : color(n); g.fillRect(0, 0, 512, 256);
  if (n > 8) { g.fillStyle = color(n); g.fillRect(0, 62, 512, 132); }
  if (n) for (const x of [128, 384]) {
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x, 128, 40, 0, 7); g.fill();
    g.fillStyle = '#111'; g.font = '700 46px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, x, 131);
  } else { g.fillStyle = '#c33'; for (const x of [128, 384]) { g.beginPath(); g.arc(x, 128, 8, 0, 7); g.fill(); } }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

const balls = [];
function buildBalls() {
  const geo = new THREE.SphereGeometry(T.r, 48, 32);
  for (let n = 0; n < 16; n++) {
    const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({
      map: ballTexture(n), roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.6,
    }));
    m.castShadow = true; m.receiveShadow = true;
    m.rotation.set(0.5, n * 1.3, 0.2);
    m.userData = { n, drop: 0, on: false };
    scene.add(m); balls.push(m);
  }
}

// Moves a ball, rolling it by the distance it travelled.
const axis = new THREE.Vector3(), turn = new THREE.Quaternion();
function place(mesh, x, y, roll) {
  const nx = wx(x), nz = wz(y), dx = nx - mesh.position.x, dz = nz - mesh.position.z, d = Math.hypot(dx, dz);
  if (roll && d > 1e-5 && d < 0.2) {
    axis.set(dz / d, 0, -dx / d);
    mesh.quaternion.premultiply(turn.setFromAxisAngle(axis, d / T.r));
  }
  mesh.position.set(nx, T.r, nz);
  mesh.userData.drop = 0; mesh.userData.on = true; mesh.visible = true; mesh.scale.setScalar(1);
}
function sink(mesh, dt) {
  const u = mesh.userData;
  if (!u.on) { mesh.visible = false; return; }
  u.drop += dt * 3;
  // roll over the edge and fall into the hole
  const hole = T.pockets.reduce((a, p) => Math.hypot(wx(p.x) - mesh.position.x, wz(p.y) - mesh.position.z) <
    Math.hypot(wx(a.x) - mesh.position.x, wz(a.y) - mesh.position.z) ? p : a);
  const k = Math.min(1, dt * 12);
  mesh.position.x += (wx(hole.x) - mesh.position.x) * k; mesh.position.z += (wz(hole.y) - mesh.position.z) * k;
  mesh.position.y = T.r - u.drop * u.drop * 0.13;
  if (u.drop >= 1) { u.on = false; mesh.visible = false; }
}

// ---- cue stick and aim guide ----
const cue = buildCue();
const cuePivot = new THREE.Group(); // yaw
const cueTilt = new THREE.Group();  // raise the butt so it clears the rail
cueTilt.add(cue); cuePivot.add(cueTilt); scene.add(cuePivot);

// Lift the butt more when the rail is close behind the cue ball.
function tiltFor(b, angle) {
  const bx = -Math.cos(angle), by = -Math.sin(angle);
  const d = Math.min(bx > 0 ? (T.w - b.x) / bx : bx < 0 ? -b.x / bx : 9, by > 0 ? (T.h - b.y) / by : by < 0 ? -b.y / by : 9);
  cueTilt.rotation.z = -Math.min(0.45, Math.max(0.085, Math.atan(0.052 / (d + 0.05))));
}

const drawBack = power => T.r + 0.015 + power * 0.3; // tip to ball centre
const guideMat = new THREE.LineDashedMaterial({ color: '#ffffff', dashSize: 0.03, gapSize: 0.02, transparent: true, opacity: 0.8 });
const guide = new THREE.Line(new THREE.BufferGeometry(), guideMat);
const branch = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#ffd75a' }));
const flat = (r1, r2, c, opacity = 1) => {
  const m = new THREE.Mesh(new THREE.RingGeometry(r1, r2, 40), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, transparent: true, opacity }));
  m.rotation.x = -Math.PI / 2; scene.add(m); return m;
};
let ghost, ring, spot;
scene.add(guide, branch);

// Where the cue ball would first touch something along the aim line.
function cast(from, angle) {
  const { w, h, r } = T, dx = Math.cos(angle), dy = Math.sin(angle);
  let best = 9, hit = null;
  for (const b of state.balls) {
    if (b.n === 0 || b.in) continue;
    const ox = b.x - from.x, oy = b.y - from.y, along = ox * dx + oy * dy, off = ox * ox + oy * oy - along * along;
    if (along <= 0 || off > 4 * r * r) continue;
    const d = along - Math.sqrt(4 * r * r - off);
    if (d < best) { best = d; hit = b; }
  }
  for (const d of [dx > 0 ? (w - r - from.x) / dx : (r - from.x) / dx, dy > 0 ? (h - r - from.y) / dy : (r - from.y) / dy])
    if (d >= 0 && d < best) { best = d; hit = null; }
  return { x: from.x + dx * best, y: from.y + dy * best, hit };
}
const at = (x, y, h) => new THREE.Vector3(wx(x), h, wz(y));

let shownAim = null, shownPull = 0;
function drawAim(dt) {
  const b = state.balls[0];
  const on = !anim && !state.rolling && !state.winner && !b.in && state.aim !== null;
  guide.visible = ghost.visible = on;
  branch.visible = false;
  if (!on) { if (!anim) cuePivot.visible = false; shownAim = null; return; }
  // ease toward the phone's latest reading so the cue does not stutter
  if (shownAim === null) shownAim = state.aim;
  shownAim += Math.atan2(Math.sin(state.aim - shownAim), Math.cos(state.aim - shownAim)) * Math.min(1, dt * 18);
  shownPull += ((state.stage === 'power' ? state.pull : 0) - shownPull) * Math.min(1, dt * 14);
  cuePivot.visible = true;
  cuePivot.position.set(wx(b.x), T.r, wz(b.y));
  cuePivot.rotation.y = -shownAim;
  tiltFor(b, shownAim);
  cue.position.x = -drawBack(shownPull);
  const end = cast(b, shownAim);
  guide.geometry.setFromPoints([at(b.x, b.y, T.r), at(end.x, end.y, T.r)]);
  guide.computeLineDistances();
  ghost.position.copy(at(end.x, end.y, 0.003));
  if (end.hit) {
    const nx = end.hit.x - end.x, ny = end.hit.y - end.y, len = Math.hypot(nx, ny) || 1;
    branch.visible = true;
    branch.geometry.setFromPoints([at(end.hit.x, end.hit.y, T.r), at(end.hit.x + nx / len * 0.22, end.hit.y + ny / len * 0.22, T.r)]);
  }
}

// ---- camera ----
const want = new THREE.Vector3(), wantTarget = new THREE.Vector3();
function moveCamera(dt) {
  if (view === 'free') { orbit.update(); return; }
  // distance that fits the whole table for this window shape
  const fit = Math.max(1, 1.75 / camera.aspect);
  const b = state && state.balls[0];
  if (view === 'auto' && state && !anim && !state.rolling && !state.winner && !b.in && state.stage !== 'select' && shownAim !== null) {
    const dx = Math.cos(shownAim), dz = Math.sin(shownAim);
    want.set(wx(b.x) - dx * 1.45, 0.8, wz(b.y) - dz * 1.45); // far enough back to watch the cue draw and strike
    wantTarget.set(wx(b.x) + dx * 0.05, 0, wz(b.y) + dz * 0.05);
  } else if (view === 'top') {
    want.set(0, 3.2 * fit, 0.001); wantTarget.set(0, 0, 0);
  } else {
    want.set(0, 1.95 * fit, 1.75 * fit); wantTarget.set(0, -0.12, 0);
  }
  const k = Math.min(1, dt * 4);
  camera.position.lerp(want, k); target.lerp(wantTarget, k);
  orbit.target.copy(target); camera.lookAt(target);
}
for (const btn of document.querySelectorAll('[data-view]')) btn.addEventListener('click', () => {
  view = btn.dataset.view; orbit.enabled = view === 'free';
  for (const o of document.querySelectorAll('[data-view]')) o.classList.toggle('primary', o === btn);
});

// ---- loop ----
function sizeUp() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener('resize', sizeUp);
sizeUp();

// The forward stroke on release: a short settle, then the cue accelerates into the ball.
const HOLD = 90;
const strokeTime = power => 280 - 180 * power; // harder shots swing faster
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!state) return;
  if (anim) {
    const stroke = strokeTime(anim.power), t = now - anim.start - HOLD - stroke;
    if (t < 0) {
      cuePivot.visible = true; guide.visible = ghost.visible = branch.visible = false;
      const back = drawBack(Math.max(anim.power, 0.04)), since = now - anim.start;
      if (since < HOLD) cue.position.x = -(anim.from + (back - anim.from) * since / HOLD);
      else { const u = (since - HOLD) / stroke; cue.position.x = -(back - (back - T.r) * u * u); }
    } else {
      cuePivot.visible = t < 260;
      // follow through past where the ball was
      cue.position.x = -(T.r - Math.sin(Math.min(1, t / 200) * Math.PI / 2) * (0.03 + anim.power * 0.08));
      const f = Math.min(anim.frames.length - 1, Math.floor(t / 1000 * anim.fps));
      while (anim.si < anim.sounds.length && anim.sounds[anim.si][0] <= f) click(...anim.sounds[anim.si++].slice(1));
      anim.frames[f].forEach((p, n) => p ? place(balls[n], p[0], p[1], true) : sink(balls[n], dt));
      if (f >= anim.frames.length - 1 && t > 260) { anim = null; shownPull = 0; }
    }
  } else {
    for (const b of state.balls) b.in ? sink(balls[b.n], dt) : place(balls[b.n], b.x, b.y, false);
    drawAim(dt);
  }
  const sel = state.selected !== null && !anim && !state.rolling && state.balls[state.selected];
  ring.visible = !!sel;
  if (sel) ring.position.copy(at(sel.x, sel.y, 0.004));
  spot.visible = !!(state.ballInHand && hover && !anim && !state.rolling);
  if (spot.visible) spot.position.copy(at(hover.x, hover.y, 0.005));
  moveCamera(dt);
  lamp.visible = camera.position.y < 1.0; // never block the view from above
  renderer.render(scene, camera);
}

// ---- mouse ----
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function aimRay(e) {
  mouse.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
  ray.setFromCamera(mouse, camera);
}
function onTable(height) {
  plane.constant = -height;
  const p = ray.ray.intersectPlane(plane, new THREE.Vector3());
  return p && { x: p.x + T.w / 2, y: p.z + T.h / 2 };
}
let down = null;
canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
canvas.addEventListener('pointermove', e => { if (T) { aimRay(e); hover = onTable(T.r); } });
canvas.addEventListener('pointerup', e => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; // that was a camera drag
  if (!state || anim || state.rolling || state.winner) return;
  aimRay(e);
  const hit = ray.intersectObjects(balls.filter(b => b.visible), false)[0];
  if (hit && hit.object.userData.n) post({ type: 'select', ball: hit.object.userData.n });
  else if (state.ballInHand) { const p = onTable(T.r); if (p) post({ type: 'place', ...p }); }
});

// ---- panels, sound, connection ----
function click(kind, vol) {
  if (!audio) return;
  const o = audio.createOscillator(), g = audio.createGain();
  o.frequency.value = kind === 'ball' ? 1400 : 180;
  g.gain.setValueAtTime(0.25 * vol, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + (kind === 'ball' ? 0.05 : 0.2));
  o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + 0.25);
}
addEventListener('pointerdown', () => { audio = audio || new AudioContext(); });

function panel() {
  for (const p of [1, 2]) {
    const el = $('p' + p), g = state.groups[p];
    el.classList.toggle('on', state.turn === p && !state.winner);
    el.querySelector('small').textContent = (state.players[p] ? 'phone connected' : 'waiting for phone') + (g ? ' · ' + g : '');
    el.querySelector('.dots').replaceChildren(...(g ? state.balls.filter(b => !b.in && (g === 'solids' ? b.n >= 1 && b.n <= 7 : b.n >= 9)) : []).map(b => {
      const d = document.createElement('span');
      d.className = 'dot'; d.style.background = color(b.n); d.textContent = b.n; return d;
    }));
  }
  const doing = { select: 'pick a ball', aim: 'aiming…', power: 'pull back and shoot' }[state.stage];
  $('status').textContent = state.rolling ? '' : state.winner ? state.message
    : `${state.message}  Player ${state.turn}: ${state.ballInHand ? 'click the table to place the cue ball, or ' : ''}${doing}`;
  showJoin();
}
// The codes stay up until both phones are in, unless hidden or asked for.
function showJoin() {
  const both = state && state.players[1] && state.players[2];
  $('join').classList.toggle('hidden', joinHidden === null ? !!both : joinHidden);
}
$('closejoin').addEventListener('click', () => { joinHidden = true; showJoin(); });
$('qr').addEventListener('click', () => { joinHidden = !$('join').classList.contains('hidden'); showJoin(); });
$('newgame').addEventListener('click', () => { if (confirm('Start a new game?')) { anim = null; post({ type: 'newgame' }); } });

let join = null, shownCodes = '';
function joinText() {
  if (!join) return;
  const secs = join.waiting ? ` (${Math.round((Date.now() - join.since) / 1000)} s)` : '';
  $('joinnote').textContent = join.note + secs;
}
function showCodes(info) {
  // An older copy of the game answers in a different shape and would leave this panel waiting forever.
  if (!info || !Array.isArray(info.players)) {
    join = { note: 'An old copy of the game is still running. Close every black game window, then start the game again.', players: [] };
    return joinText();
  }
  join = info;
  joinText();
  const key = info.players.map(j => j.url).join();
  if (key === shownCodes) return;
  shownCodes = key;
  $('codes').replaceChildren(...info.players.map(j => {
    const d = document.createElement('div'), img = document.createElement('img'), a = document.createElement('a');
    img.src = j.qr; img.alt = `QR code for player ${j.player}`; a.href = j.url; a.textContent = 'Copy link to send'; a.onclick = e => { e.preventDefault(); navigator.clipboard.writeText(j.url).then(() => { a.textContent = 'Copied'; }); };
    d.append(`Player ${j.player}`, img, a);
    return d;
  }));
}
// Asked for again until the final codes are in, in case a message was missed.
function loadCodes() {
  Promise.resolve(window.joinInfo).then(showCodes)
    .catch(() => { $('joinnote').textContent = 'Cannot reach the game. Refresh the page.'; });
}
setInterval(() => { if (!join || join.status !== 'online') loadCodes(); else joinText(); }, 2000);

function connect() {
  ws = new TableSocket();
  ws.onopen = loadCodes;
  ws.onmessage = e => {
    const { event, data } = JSON.parse(e.data);
    if (event === 'join') showCodes(data);
    if (event === 'shot') {
      tiltFor({ x: data.frames[0][0][0], y: data.frames[0][0][1] }, data.angle);
      cuePivot.position.set(wx(data.frames[0][0][0]), T.r, wz(data.frames[0][0][1]));
      cuePivot.rotation.y = -data.angle;
      anim = { ...data, start: performance.now(), si: 0, from: cuePivot.visible && cue.position.x < -T.r ? -cue.position.x : drawBack(data.power) };
      shownAim = null;
    }
    if (event !== 'state') return;
    const first = !T;
    if (data.winner && !(state && state.winner)) window.HUBLINK?.win([data.winner - 1]);
    state = data;
    if (first) {
      T = state.table; buildTable(scene, T); buildBalls();
      ghost = flat(T.r * 0.86, T.r, '#ffffff', 0.85); ring = flat(T.r * 1.35, T.r * 1.7, '#ffd75a'); spot = flat(0, T.r, '#ffffff', 0.45);
    }
    panel();
  };
  ws.onclose = () => { $('status').textContent = 'Lost the game. Refresh the page.'; setTimeout(connect, 1500); };
}
connect();
requestAnimationFrame(frame);
