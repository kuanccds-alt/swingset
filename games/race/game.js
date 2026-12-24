import * as THREE from './vendor/three.module.js';
import { TRACKS } from './tracks.js';
import { buildWorld, N, HALF, WALL, FORK } from './world.js';
import { CHARS, buildKart } from './karts.js';
import { createEvents } from './events.js';
import { ZONES, RANGES } from './zones.js';
import { Particles, makePost, canvasTex, mesh, std, glow, rnd } from './gfx.js';

const { ITEMS, draw: drawIcon } = window.TTItems;
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];
const POINTS = [15, 12, 10, 8, 6, 4, 2, 1];
const CROWN_GOAL = 30;
const SEATS = 4;
const hex = (c) => '#' + c.toString(16).padStart(6, '0');

// ───────────────────────── renderer ─────────────────────────
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
const post = makePost(renderer);
const smoke = new Particles(scene, 700, false);
const sparks = new Particles(scene, 900, true);

// ───────────────────────── settings & state ─────────────────────────
const cfg = { mode: 'race', track: 0, laps: 3, players: 0, sideBySide: true, high: true };
let world = null, envRT = null;
let karts = [], shots = [], puddles = [], boxes = [], crown = null;
let state = 'lobby', raceTime = 0, countdown = 0, finishTimer = 0, clock = 0;
let seats = [0, 1]; // seat numbers racing right now
let cup = null;
const inputs = Array.from({ length: SEATS }, () => ({ s: 0, g: false, b: false, d: false, assist: true, at: 0, n: 0, f: 0 }));
const connected = Array(SEATS).fill(false);
const charOf = [0, 1, 2, 3];
const keys = new Set();

const events = createEvents({
  scene, world: () => world, karts: () => karts, pos: (...a) => pos(...a), near: (a, b, r) => near(a, b, r), hit: (k) => hit(k), burst: (...a) => burst(...a),
  announce(text) {
    for (const k of karts) if (k.human) { say(k, text, 3); buzz(k, [80, 40, 80, 40, 200], 'ready'); }
    audio.sfx(300, 1400, 0.7, 'square');
  },
});
function loadTrack(i) {
  if (world?.def === TRACKS[i]) return;
  if (world) { scene.remove(world.group); world.dispose(); }
  world = buildWorld(TRACKS[i]);
  scene.add(world.group);
  scene.fog = world.fog;
  const sky = new THREE.Scene(); sky.add(world.sky.clone());
  envRT?.dispose();
  envRT = pmrem.fromScene(sky, 0.02, 1, 2000);
  scene.environment = envRT.texture;
  scene.environmentIntensity = TRACKS[i].night ? 1.5 : 0.5;
  renderer.toneMappingExposure = TRACKS[i].night ? 1.3 : 0.95;
}

// ───────────────────────── road coordinates ─────────────────────────
// Everything on the road is stored as s (distance round the lap) and lat (right of centre).
const idxOf = (s) => (((s / world.seg) % N) + N) % N;
const gap = (from, to) => { const L = world.length; return ((((to - from) % L) + L * 1.5) % L) - L / 2; };
// where something really is across the road: on a split route its lat is measured from that branch
const spot = (o) => world.surf(idxOf(o.s), o.lat, o.br || 0);
function near(a, b, r) {
  const ds = gap(a.s, b.s);
  if (Math.abs(ds) >= r) return false;
  const p = spot(a), q = spot(b);
  return Math.abs(p.h - q.h) < 4 && ds * ds + (p.lat - q.lat) ** 2 < r * r;
}
function syncBranch(o) { // choose a side when entering a split, merge back when leaving
  const inside = world.forkAt(Math.floor(idxOf(o.s)));
  if (inside && !o.br) { o.br = o.lat >= 0 ? 1 : -1; o.lat = clamp(o.lat - o.br * FORK.base, 1.8 - FORK.half, FORK.half - 1.8); }
  else if (!inside && o.br) { o.lat += o.br * FORK.base; o.br = 0; }
}
const edge = (o) => (o.br ? FORK.half : WALL);
const sample = (s) => world.S[Math.floor(idxOf(s))];
function pos(s, lat, h = 0, out, br = 0) {
  const i = idxOf(s), f = world.surf(i, lat, br);
  return world.point(i, f.lat, h + f.h, out);
}
const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), probe = new THREE.Object3D();
function roadQuat(s, out) {
  const i = idxOf(s), a = Math.floor(i);
  qA.copy(world.orient(probe, a).quaternion); qB.copy(world.orient(probe, a + 1).quaternion);
  return out.copy(qA).slerp(qB, i - a);
}

// ───────────────────────── karts ─────────────────────────
function buildWing(color) {
  const g = new THREE.Group(); g.visible = false;
  const shape = new THREE.Shape(); shape.moveTo(0, 2.4); shape.lineTo(5.2, -1.4); shape.quadraticCurveTo(2.4, -0.4, 0, -1.2); shape.quadraticCurveTo(-2.4, -0.4, -5.2, -1.4); shape.lineTo(0, 2.4);
  const sail = new THREE.ShapeGeometry(shape, 8).rotateX(Math.PI / 2);
  const a = sail.attributes.position;
  for (let i = 0; i < a.count; i++) a.setY(i, -Math.abs(a.getX(i)) * 0.16);
  sail.computeVertexNormals();
  mesh(sail, std(color, { side: THREE.DoubleSide, roughness: 0.5 }), 0, 5.4, 0, g);
  mesh(sail, std(0xffffff, { side: THREE.DoubleSide }), 0, 5.48, 0.2, g).scale.set(0.45, 1, 0.6);
  for (const x of [-1.1, 1.1]) mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.6, 6), std(0xcfd6e4, { metalness: 0.9 }), x, 3.7, -0.6, g).rotation.z = x * 0.22;
  return g;
}
// CPU drivers: two quick, two average, two clumsy
const TIERS = [0.95, 0.78, 0.87, 0.74, 0.92, 0.83, 0.8];
function makeKart(slot, charIndex, seat) {
  const ch = CHARS[charIndex];
  const s = -(9 + Math.floor(slot / 2) * 6.5 + (slot % 2) * 2.5), lat = slot % 2 ? -4.5 : 4.5;
  const model = buildKart(ch);
  scene.add(model.root);
  const wing = buildWing(ch.color); model.root.add(wing);
  return {
    ch, ...model, wing, seat, human: seat >= 0,
    s, lat, br: 0, glide: false, ringed: -1, side: Math.random() < 0.5 ? -1 : 1, psi: 0, vpsi: 0, v: 0, steer: 0, pos: new THREE.Vector3(),
    drift: 0, charge: 0, boost: 0, spin: 0, safe: 0, hop: 0, air: 0, vy: 0, trick: 0, land: 0, shake: 0,
    item: null, count: 0, roll: 0, shield: 0, comet: 0, shrink: 0,
    lap: 1, place: 1, finished: 0, msg: '', msgT: 0, score: 0, wrong: 0, drafting: false,
    seen: seat >= 0 ? inputs[seat].n : 0, seenF: seat >= 0 ? inputs[seat].f : 0,
    aiLat: rnd(-7, 7), aiSkill: TIERS[slot % TIERS.length], aiT: 2, gasAt: null,
  };
}

function activeSeats() {
  if (cfg.players) return Array.from({ length: cfg.players }, (_, i) => i);
  const on = [0, 1, 2, 3].filter((i) => connected[i]);
  return on.length ? on : [0, 1];
}

function clearRace() {
  events.clear(); world?.mood(1);
  for (const k of karts) scene.remove(k.root);
  for (const o of [...shots, ...puddles, ...boxes]) scene.remove(o.m);
  if (crown) scene.remove(crown.m);
  karts = []; shots = []; puddles = []; boxes = []; crown = null;
}

const boxTex = canvasTex(128, 128, (g) => {
  const gr = g.createLinearGradient(0, 0, 128, 128);
  ['#ff5d8f', '#ffd23f', '#5ef2a0', '#4cc9f0', '#b45cff'].forEach((c, i) => gr.addColorStop(i / 4, c));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#fff'; g.lineWidth = 10; g.strokeRect(6, 6, 116, 116);
  g.fillStyle = '#fff'; g.font = '900 92px Trebuchet MS'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#0008'; g.shadowBlur = 10; g.fillText('?', 64, 70);
}, { repeat: false });
const boxGeo = new THREE.BoxGeometry(2.1, 2.1, 2.1);
const boxMat = new THREE.MeshPhysicalMaterial({ map: boxTex, transparent: true, opacity: 0.88, roughness: 0.1, clearcoat: 1, emissive: 0xffffff, emissiveMap: boxTex, emissiveIntensity: 0.45 });

function startRace() {
  if (cfg.mode === 'cup' && (!cup || cup.done)) cup = { race: 0, points: {}, done: false };
  if (cfg.mode !== 'cup') cup = null;
  clearRace();
  loadTrack(cup ? cup.race : cfg.track);
  seats = activeSeats();
  const chosen = [];
  for (const s of seats) { while (chosen.includes(charOf[s])) charOf[s] = (charOf[s] + 1) % CHARS.length; chosen.push(charOf[s]); }
  const cpu = CHARS.map((_, i) => i).filter((i) => !chosen.includes(i)).slice(0, 8 - seats.length);
  karts = [...cpu.map((c, n) => makeKart(n, c, -1)), ...seats.map((s, n) => makeKart(cpu.length + n, charOf[s], s))];
  const addBox = (s, lat, br = 0) => {
    const m = mesh(boxGeo, boxMat, 0, 0, 0, scene);
    pos(s, lat, 1.9, m.position, br);
    glow(m, 0xfff3b0, 5, 0, 0, 0, 0.35);
    boxes.push({ m, s, lat, br, wait: 0 });
  };
  for (const u of [0.07, 0.17, 0.27, 0.36, 0.46, 0.56, 0.66, 0.79, 0.91]) for (const lat of [-7.2, -2.4, 2.4, 7.2]) addBox(world.free(u) * world.seg, lat);
  for (const f of world.forks) for (const lat of [-5, 0, 5]) addBox((f.a + f.len * 0.5) * world.seg, lat, -1); // the low road has the boxes
  if (cfg.mode === 'crown') {
    const m = new THREE.Group();
    const gold = std(0xffd23f, { metalness: 1, roughness: 0.2, emissive: 0x664400, side: THREE.DoubleSide });
    mesh(new THREE.CylinderGeometry(1, 1, 0.6, 16, 1, true), gold, 0, 0, 0, m);
    for (let i = 0; i < 6; i++) mesh(new THREE.ConeGeometry(0.3, 0.9, 8), gold, Math.sin((i / 6) * 6.283), 0.7, Math.cos((i / 6) * 6.283), m);
    glow(m, 0xffd23f, 8, 0, 0.5, 0, 0.6);
    scene.add(m);
    crown = { m, s: world.length * 0.06, lat: 0, br: 0, holder: null, cool: 0 };
    syncBranch(crown);
  }
  state = 'race'; raceTime = 0; countdown = 4; finishTimer = 0;
  cams.forEach((c) => (c.userData.ready = false));
  $('lobby').hidden = true; $('results').hidden = true;
  layout(); sendTrack();
  for (let p = 0; p < SEATS; p++) tellState(p);
  audio.init(); audio.music(true);
}
function toLobby() {
  state = 'lobby'; audio.music(false); cup = null;
  clearRace(); loadTrack(cfg.track);
  $('lobby').hidden = false; $('results').hidden = true; layout();
  for (let p = 0; p < SEATS; p++) tellState(p);
}

// ───────────────────────── input ─────────────────────────
const KEYMAP = [
  ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'ShiftLeft', 'Space'],
  ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Period', 'Slash'],
];
function control(seat) {
  const i = inputs[seat];
  const [l, r, g, b, d] = (KEYMAP[seat] || []).map((c) => keys.has(c));
  const phone = connected[seat] && performance.now() - i.at < 600;
  return {
    steer: l || r ? (r ? 1 : 0) - (l ? 1 : 0) : phone ? i.s : 0,
    gas: g || (phone && i.g), brake: b || (phone && i.b), drift: d || (phone && i.d),
    assist: phone && i.assist,
  };
}
addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code.startsWith('Arrow') || e.code === 'Space' || e.code === 'Slash') e.preventDefault();
  if (!e.repeat) KEYMAP.forEach((m, p) => { if (e.code === m[5]) inputs[p].n++; });
  if (e.code === 'KeyV') { toggleSplit(); labels(); }
  if (e.code === 'KeyM') audio.mute();
  if (e.code === 'Escape' && state !== 'lobby') toLobby();
  if (e.code === 'Enter' && state !== 'race') startRace();
});
addEventListener('keyup', (e) => keys.delete(e.code));

// ───────────────────────── items ─────────────────────────
function say(k, text, t = 1.2) { k.msg = text; k.msgT = t; }
function buzz(k, pattern, kind = 'bump') { if (k.human) tell(k.seat, { t: 'buzz', p: pattern, kind }); }
function burst(p, color, n = 24, speed = 14) {
  for (let i = 0; i < n; i++) sparks.emit(p.x, p.y + 1.5, p.z, color, { vx: rnd(-speed, speed), vy: rnd(2, speed), vz: rnd(-speed, speed), life: 0.6, size: 1.2, g: 30 });
}
function hit(k) {
  if (k.comet > 0 || k.spin > 0 || k.safe > 0 || k.finished) return;
  if (k.shield > 0) { k.shield = 0; k.safe = 1; say(k, 'BLOCKED!'); audio.sfx(500, 900, 0.2); buzz(k, 90, 'ready'); return; }
  k.safe = 3; k.spin = 1.1; k.v *= 0.35; k.boost = 0; k.drift = 0; k.charge = 0; k.shake = 0.6;
  if (crown?.holder === k) dropCrown(k);
  say(k, 'WIPEOUT!'); buzz(k, [180, 60, 220], 'crash');
  burst(k.pos, 0xffe08a);
  if (k.human) audio.sfx(600, 80, 0.6, 'sawtooth');
}
function dropCrown(k) { crown.holder = null; crown.cool = 0.8; crown.s = k.s + 25; crown.br = 0; crown.lat = rnd(-6, 6); syncBranch(crown); }

function rollItem(k) {
  const back = (k.place - 1) / 7; // further back = stronger items
  const w = { fizz: 3, fizz3: back * 3, disc: 3 - back * 1.5, seeker: 0.5 + back * 2, goo: 3.5 - back * 3, bubble: 2 - back, comet: back * back * 3, storm: k.place > 5 ? 0.6 : 0 };
  let r = Math.random() * Object.values(w).reduce((a, b) => a + Math.max(0, b), 0);
  for (const [name, v] of Object.entries(w)) if ((r -= Math.max(0, v)) <= 0) return name;
  return 'fizz';
}
const discGeo = new THREE.CylinderGeometry(1.15, 1.15, 0.45, 24), rimGeo = new THREE.TorusGeometry(1.15, 0.2, 8, 28).rotateX(Math.PI / 2);
const gooGeo = new THREE.SphereGeometry(1, 20, 12);
const gooMat = new THREE.MeshPhysicalMaterial({ color: 0x3ecf5c, roughness: 0.05, clearcoat: 1, emissive: 0x0c4a1c, transparent: true, opacity: 0.93 });
function useItem(k, backwards = false) {
  const it = k.item;
  if (!it || k.roll > 0 || k.spin > 0 || k.finished || countdown > 1) return;
  if (--k.count <= 0) k.item = null;
  buzz(k, 70, 'boost');
  if (it === 'fizz' || it === 'fizz3') { k.boost = Math.max(k.boost, 1.4); burst(k.pos, 0xff9a1f, 16, 8); if (k.human) audio.sfx(200, 900, 0.4, 'sawtooth'); }
  if (it === 'bubble') { k.shield = 10; if (k.human) audio.sfx(300, 700, 0.3); }
  if (it === 'comet') { k.comet = 6; if (k.human) audio.sfx(400, 1400, 0.7, 'square'); }
  if (it === 'storm') { for (const o of karts) if (o !== k && o.comet <= 0 && !o.finished) { o.safe = 0; hit(o); o.shrink = 5; } audio.sfx(900, 60, 0.9, 'sawtooth'); flashT = 0.35; }
  if (it === 'goo') {
    const m = mesh(gooGeo, gooMat, 0, 0, 0, scene);
    const p = { m, s: k.s - 4.5, lat: k.lat, br: k.br, age: 0, owner: k };
    syncBranch(p);
    pos(p.s, p.lat, 0.3, m.position, p.br); roadQuat(p.s, m.quaternion); m.scale.set(1.9, 0.55, 1.9);
    puddles.push(p);
  }
  if (it === 'disc' || it === 'seeker') {
    const color = it === 'disc' ? 0x2ec4ff : 0xff3b5c;
    const m = new THREE.Group(); scene.add(m);
    mesh(discGeo, std(color, { metalness: 0.5, roughness: 0.2, emissive: color, emissiveIntensity: 0.4 }), 0, 0, 0, m);
    mesh(rimGeo, std(0xffffff, { metalness: 0.8, roughness: 0.2 }), 0, 0, 0, m);
    glow(m, color, 4.5, 0, 0, 0, 0.6);
    const dir = backwards && it === 'disc' ? -1 : 1;
    const target = it === 'seeker' ? karts.find((o) => o.place === k.place - 1 && !o.finished) : null;
    shots.push({ m, color, s: k.s + dir * 4, lat: k.lat, br: k.br, vs: dir * (it === 'disc' ? 78 : 72), vl: dir * Math.sin(k.psi) * 45, owner: k, target, life: it === 'disc' ? 5 : 9 });
    if (k.human) audio.sfx(800, 300, 0.25);
  }
}

// ───────────────────────── driving ─────────────────────────
function aiControl(k, dt) {
  let aim = k.aiLat;
  if (crown && crown.holder !== k && Math.abs(gap(k.s, crown.s)) < 30) aim = crown.lat;
  const clumsy = k.aiSkill < 0.82;
  const i = Math.floor(idxOf(k.s));
  // pick a side before a split, then weave inside that road
  if (k.br) aim *= 0.5; else if (world.forkAt((i + 35) % N)) aim = k.side * 7; else if (Math.random() < 0.01) k.side = -k.side;
  if (Math.random() < (clumsy ? 0.012 : 0.004)) k.aiLat = rnd(-8, 8);
  const want = Math.atan2(aim - k.lat, 16 + k.v * 0.35);
  let steer = (want - k.psi) * 3 + sample(k.s).k * k.v * 0.4;
  if (clumsy) steer += Math.sin(clock * 2.3 + k.aiLat) * 0.35; // weaving
  return { steer: clamp(steer, -1, 1), gas: true, brake: false, drift: false };
}

function updateKart(k, dt) {
  // a screen with no phone and no keys (players 3 and 4) is driven by the computer
  const c = k.human && !k.finished && (k.seat < 2 || connected[k.seat]) ? control(k.seat) : aiControl(k, dt);
  if (countdown > 1) {
    if (c.gas) { if (k.gasAt === null) k.gasAt = countdown; } else k.gasAt = null;
    return;
  }
  if (k.gasAt !== null) {
    if (k.gasAt > 2.3 && k.gasAt < 3.05) { k.boost = 1.2; say(k, 'ROCKET START!'); buzz(k, 120, 'boost'); } else if (k.gasAt >= 3.05 && k.human) { k.spin = 0.6; say(k, 'STALLED!'); }
    k.gasAt = null;
  }
  for (const key of ['boost', 'spin', 'safe', 'hop', 'msgT', 'land', 'shake', 'shield', 'comet', 'shrink']) k[key] = Math.max(0, k[key] - dt);
  if (k.roll > 0) { k.roll -= dt; if (k.roll <= 0 && k.human) { audio.sfx(880, 1320, 0.12); buzz(k, [30, 30, 30], 'ready'); } }

  let trickAsked = false;
  if (k.human) {
    const i = inputs[k.seat];
    if (i.n !== k.seen) { k.seen = i.n; useItem(k, c.brake); }
    if (i.f !== k.seenF) { k.seenF = i.f; trickAsked = true; }
  } else if (k.item && k.roll <= 0 && (k.aiT -= dt) <= 0) {
    useItem(k, k.place === 1 && Math.random() < 0.5);
    k.aiT = rnd(1.5, k.aiSkill < 0.82 ? 9 : 4);
  }

  const airborne = k.air > 0;
  const here = sample(k.s);
  const icy = !airborne && world.ice(Math.floor(idxOf(k.s)));
  const offroad = !airborne && Math.abs(k.lat) > (k.br ? FORK.half - 2 : HALF + 1.6) && k.comet <= 0 && k.boost <= 0;

  k.drafting = !airborne && k.v > 25 && karts.some((o) => {
    const ds = gap(k.s, o.s);
    return o !== k && ds > 3.5 && ds < 17 && Math.abs(spot(o).lat - spot(k).lat) < 3;
  });

  let top = 42;
  if (!k.human) {
    const lead = Math.max(...karts.filter((o) => o.human).map((o) => o.s));
    top *= k.aiSkill * clamp(1 + ((lead - k.s) / world.length) * 0.3, 0.92, 1.07);
  }
  if (k.drafting) top *= 1.08;
  if (offroad) top *= 0.55;
  if (crown?.holder === k) top *= 0.95;
  if (k.shrink > 0) top *= 0.72;
  if (k.comet > 0) top *= 1.3;
  if (k.boost > 0) top = Math.max(top, 58);

  if (k.spin > 0) k.v = Math.max(0, k.v - 14 * dt);
  else if (k.boost > 0) k.v = Math.min(top, k.v + 75 * dt);
  else if (k.glide) k.v = Math.max(k.v, 46);
  else if (airborne) k.v -= 2 * dt;
  else if (c.brake) k.v = Math.max(-12, k.v - (k.v > 0 ? 55 : 16) * dt);
  else if (c.gas) k.v = k.v < top ? Math.min(top, k.v + (k.v < 25 ? 26 : 13) * dt) : Math.max(top, k.v - 30 * dt);
  else k.v -= Math.sign(k.v) * Math.min(Math.abs(k.v), 12 * dt);
  // hills: slower going up, faster coming down (not in loops)
  if (!airborne && here.u.y > 0.6 && k.v > 8) k.v -= clamp(here.t.y, -0.5, 0.5) * 9 * dt;

  // steering: quick and direct, like an arcade racer
  const want = k.spin > 0 ? 0 : c.steer;
  const rate = (icy ? 2.5 : 5.5) * dt;
  k.steer += clamp(want - k.steer, -rate, rate);

  const driftEdge = c.drift && !k.wasDrift;
  k.wasDrift = c.drift;
  if (driftEdge && !airborne && k.spin <= 0) { k.hop = 0.24; if (k.human) audio.sfx(300, 500, 0.08); }
  if (airborne && !k.trick && (driftEdge || trickAsked)) { k.trick = 0.001; say(k, 'TRICK!', 0.8); buzz(k, 40); audio.sfx(700, 1400, 0.2, 'square'); }
  if (k.trick) k.trick += dt;

  if (!k.drift && c.drift && !airborne && k.hop <= 0.1 && k.v > 18 && Math.abs(k.steer) > 0.15) { k.drift = Math.sign(k.steer); k.charge = 0; }
  let turn;
  if (k.drift) {
    turn = k.drift * (0.95 + k.steer * k.drift * 0.65); // steer in to tighten, out to widen
    const before = k.charge;
    k.charge += dt * (1 + Math.max(0, k.steer * k.drift) * 0.7);
    for (const tier of [1, 2.3, 3.8]) if (before <= tier && k.charge > tier) buzz(k, 45, 'ready');
    if (!c.drift || k.v < 14 || k.spin > 0) {
      if (k.spin <= 0 && k.charge > 1) {
        const tier = k.charge > 3.8 ? 2 : k.charge > 2.3 ? 1 : 0;
        k.boost = Math.max(k.boost, [0.55, 1.05, 1.6][tier]);
        say(k, ['TURBO!', 'SUPER TURBO!', 'ULTRA TURBO!'][tier], 0.8); buzz(k, 60 + tier * 50, 'boost'); if (k.human) audio.sfx(300, 1000 + tier * 300, 0.3, 'sawtooth');
      }
      k.drift = 0; k.charge = 0;
    }
  } else turn = k.steer * 1.5 * clamp(Math.abs(k.v) / 10, 0, 1) * (1 - 0.2 * clamp(k.v / 60, 0, 1)) * Math.sign(k.v || 1);
  if (airborne) turn *= k.glide ? 0.75 : 0.3;
  k.psi = wrapA(k.psi + turn * dt);

  if (c.assist && !airborne && k.v > 10 && !k.drift && Math.abs(k.lat) > (k.br ? FORK.half - 5 : HALF - 3) && k.psi * k.lat > 0) k.psi -= k.psi * Math.min(1, dt * 2.2);

  // velocity trails the nose a little when drifting, and a lot on ice
  const slide = k.drift * 0.16;
  k.vpsi += wrapA(k.psi - slide - k.vpsi) * Math.min(1, dt * (icy ? 1.8 : 14));
  const squeeze = clamp(1 - here.k * k.lat, 0.45, 1.8);
  const ds = (k.v * Math.cos(k.vpsi) * dt) / squeeze;
  k.s += ds;
  k.lat += k.v * Math.sin(k.vpsi) * dt;
  // as the road bends, the kart partly follows it by itself
  const bend = here.k * ds * 0.65;
  k.psi -= bend; k.vpsi -= bend;

  syncBranch(k);
  const limit = edge(k) - 1.8;
  if (Math.abs(k.lat) > limit) {
    const side = Math.sign(k.lat);
    k.lat = side * limit;
    const facing = Math.cos(k.psi) >= 0 ? 0 : Math.PI;
    k.psi += wrapA(facing - k.psi) * Math.min(1, dt * 7);
    k.vpsi = k.psi;
    if (Math.abs(k.v) > 22 && !k.scraping) buzz(k, 45);
    k.scraping = true;
    k.v *= 1 - 0.9 * dt;
    const p = pos(k.s, side * (limit + 1.4), 0.6, undefined, k.br);
    sparks.emit(p.x, p.y, p.z, 0xffc46b, { vx: rnd(-4, 4), vy: rnd(1, 6), vz: rnd(-4, 4), life: 0.35, size: 0.7, g: 20 });
  } else k.scraping = false;
  k.wrong = Math.cos(k.psi) < -0.3 && k.v > 8 ? k.wrong + dt : 0;

  // ramps and air time
  if (k.air <= 0) {
    for (const r of world.ramps) {
      const d = gap(r.i * world.seg, k.s);
      if (d >= -2 && d <= 3 && !k.br && Math.abs(k.lat - r.lat) < (r.glide ? WALL : 5.5) && k.v > 18) {
        k.vy = r.glide ? 12 : 8 + k.v * 0.13; k.air = 1.6; k.glide = !!r.glide; k.ringed = -1; if (r.glide) say(k, 'GLIDE!', 0.9); k.trick = 0; k.drift = 0; k.charge = 0; buzz(k, 50);
        if (k.human) audio.sfx(250, 700, 0.35, 'triangle'); else if (Math.random() < k.aiSkill - 0.4) k.trick = 0.001;
      }
    }
  } else {
    k.vy -= (k.glide ? 10 : 28) * (events.finale() === 'moon' ? 0.42 : 1) * dt; k.air += k.vy * dt;
    if (k.glide) world.rings.forEach((ring, n) => {
      if (n !== k.ringed && Math.abs(gap(ring.i * world.seg, k.s)) < 2.5 && Math.abs(k.lat) < 5.5 && Math.abs(k.air + 1.5 - ring.h) < 4.5) {
        k.ringed = n; k.boost = Math.max(k.boost, 0.9); buzz(k, 60, 'boost'); if (k.human) audio.sfx(900, 1500, 0.2, 'triangle'); burst(k.pos, 0xffd23f, 16, 9);
      }
    });
    if (k.air <= 0) {
      k.air = 0; k.vy = 0; k.land = 0.22; k.glide = false;
      if (k.trick) { k.boost = Math.max(k.boost, 1.1); say(k, 'NICE LANDING!', 0.9); buzz(k, [50, 30, 120], 'boost'); } else buzz(k, 70);
      k.trick = 0; k.shake = 0.18;
      for (let i = 0; i < 14; i++) smoke.emit(k.pos.x + rnd(-2, 2), k.pos.y + 0.4, k.pos.z + rnd(-2, 2), 0xd8d0c0, { vx: rnd(-7, 7), vy: rnd(0, 3), vz: rnd(-7, 7), life: 0.6, size: 2, grow: 4 });
    }
  }

  for (const pad of world.pads) {
    if (k.air < 1 && k.br === pad.br && Math.abs(gap(pad.i * world.seg, k.s)) < 8 && Math.abs(k.lat - pad.lat) < 4) { if (k.boost < 0.3) { buzz(k, 80, 'boost'); if (k.human) audio.sfx(250, 900, 0.3, 'sawtooth'); } k.boost = Math.max(k.boost, 0.8); }
  }
  for (const pad of events.pads) if (k.air < 1 && !k.br && near(k, pad, 4.5)) { if (k.boost < 0.3) buzz(k, 60, 'boost'); k.boost = Math.max(k.boost, 0.8); }
  for (const b of boxes) if (b.wait <= 0 && k.air < 3 && near(k, b, 2.9)) {
    b.wait = 2.5; b.m.visible = false; burst(b.m.position, 0xfff3b0, 14, 9);
    if (!k.item && !k.finished) { k.item = rollItem(k); k.count = k.item === 'fizz3' ? 3 : 1; k.roll = 1.3; k.aiT = rnd(1, 5); buzz(k, 30); if (k.human) audio.sfx(600, 900, 0.15); }
  }
  if (k.air < 2) {
    for (const g of world.geysers) if (g.on && near(k, { s: g.i * world.seg, lat: g.lat }, 3.2)) hit(k);
    for (const m of world.movers) if (near(k, { s: m.i * world.seg, lat: m.lat }, 3.3) && k.comet <= 0) { hit(k); k.lat += Math.sign(spot(k).lat - m.lat || 1) * 3 * dt * 8; }
  }

  const lap = Math.floor(k.s / world.length) + 1;
  if (lap > k.lap && !k.finished) {
    k.lap = lap;
    if (!crown && lap > cfg.laps) {
      k.finished = raceTime; say(k, 'FINISH!', 99); buzz(k, [100, 60, 100, 60, 250], 'ready'); k.item = null;
      if (k.human) audio.sfx(500, 1000, 0.8, 'square');
    } else if (!crown && lap > 1 && k.human) { say(k, lap === cfg.laps ? 'FINAL LAP!' : 'LAP ' + lap, 1.6); buzz(k, 90); audio.sfx(700, 1050, 0.3); }
  }
}

let flashT = 0;
function updateWorld(dt) {
  if (countdown > 0) {
    const before = Math.ceil(countdown);
    countdown -= dt;
    if (Math.ceil(countdown) !== before && countdown > 0 && before <= 4) {
      audio.sfx(before === 2 ? 880 : 440, before === 2 ? 880 : 440, before === 2 ? 0.5 : 0.2, 'square');
      karts.forEach((k) => buzz(k, before === 2 ? 200 : 60));
    }
  }
  if (countdown <= 1) raceTime += dt;
  flashT = Math.max(0, flashT - dt);
  for (const k of karts) updateKart(k, dt);
  for (const k of karts) pos(k.s, k.lat, k.air, k.pos, k.br);

  for (let i = 0; i < karts.length; i++) for (let j = i + 1; j < karts.length; j++) {
    const a = karts[i], b = karts[j];
    if (Math.abs(a.air - b.air) > 2) continue;
    const pa = spot(a), pb = spot(b);
    if (Math.abs(pa.h - pb.h) > 3) continue;
    const ds = gap(a.s, b.s), dl = pb.lat - pa.lat, d = Math.hypot(ds, dl);
    if (d > 0.01 && d < 3.6) {
      const push = (3.6 - d) / 2;
      a.s -= (ds / d) * push; a.lat -= (dl / d) * push; b.s += (ds / d) * push; b.lat += (dl / d) * push;
      a.v *= 0.995; b.v *= 0.995;
      if (a.comet > 0 && b.comet <= 0) hit(b); else if (b.comet > 0 && a.comet <= 0) hit(a);
      else if (push > 0.1) { buzz(a, 40); buzz(b, 40); }
      if (crown && crown.cool <= 0 && (crown.holder === a || crown.holder === b)) {
        crown.holder = crown.holder === a ? b : a; crown.cool = 1.5;
        say(crown.holder, 'CROWN STOLEN!', 1); buzz(crown.holder, [60, 40, 160], 'ready');
      }
    }
  }

  shots = shots.filter((o) => {
    o.life -= dt;
    if (o.target) { // homing disc
      o.lat += clamp(spot(o.target).lat - spot(o).lat, -25 * dt, 25 * dt);
      if (gap(o.s, o.target.s) < -6) o.target = null;
    } else o.lat += o.vl * dt;
    o.s += o.vs * dt;
    syncBranch(o);
    const limit = edge(o) - 1.2;
    if (Math.abs(o.lat) > limit) { o.lat = Math.sign(o.lat) * limit; o.vl *= -1; }
    pos(o.s, o.lat, 1, o.m.position, o.br); roadQuat(o.s, o.m.quaternion); o.m.rotateY(clock * 18);
    for (const k of karts) if (k !== o.owner && !k.finished && k.air < 2 && near(k, o, 2.8)) { hit(k); o.life = 0; break; }
    if (o.life > 0) return true;
    burst(o.m.position, o.color, 16, 9); scene.remove(o.m); return false;
  });
  puddles = puddles.filter((p) => {
    p.age += dt;
    for (const k of karts) if (k.air < 1 && (k !== p.owner || p.age > 1) && near(k, p, 2.6)) { hit(k); burst(p.m.position, 0x53d86a, 14, 8); scene.remove(p.m); return false; }
    if (p.age < 40) return true;
    scene.remove(p.m); return false;
  });
  for (const b of boxes) if (b.wait > 0 && (b.wait -= dt) <= 0) b.m.visible = true;

  if (countdown <= 0) {
    const progress = crown ? raceTime / 100 : Math.max(...karts.map((k) => k.s)) / (world.length * cfg.laps);
    events.setPhase(clamp(Math.floor(progress * 3) + 1, 1, 3));
  }
  events.update(dt);
  world.mood(events.phase, dt);
  for (const k of karts) if (k.human) {
    const u = idxOf(k.s) / N, z = RANGES.findIndex(([a, b]) => u >= a && u < b);
    if (z >= 0 && z !== k.zone && k.msgT <= 0 && countdown <= 0) say(k, ZONES[world.def.id][z][0].toUpperCase(), 1.6);
    k.zone = z;
  }

  const order = standings();
  order.forEach((k, i) => (k.place = i + 1));

  if (crown) {
    crown.cool -= dt;
    if (countdown <= 1) {
      if (crown.holder) {
        const k = crown.holder; crown.s = k.s; crown.lat = k.lat; crown.br = k.br;
        k.score += dt;
        if (k.score >= CROWN_GOAL && state === 'race') finishRace();
      } else if (crown.cool <= 0) {
        const k = karts.find((o) => o.spin <= 0 && near(o, crown, 3.4));
        if (k) { crown.holder = k; crown.cool = 1.2; say(k, 'YOU HAVE THE CROWN!', 1.2); buzz(k, [60, 40, 160], 'ready'); audio.sfx(600, 1500, 0.4, 'square'); }
      }
    }
  }
  if (!crown && karts.filter((k) => k.human).every((k) => k.finished)) finishTimer += dt;
  if (finishTimer > 3 && state === 'race') finishRace();
}
const standings = () => [...karts].sort(crown ? (a, b) => b.score - a.score || b.s - a.s
  : (a, b) => (a.finished || 1e9) - (b.finished || 1e9) || b.s - a.s);

const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
function finishRace() {
  state = 'results';
  const order = standings(), tb = $('table'); tb.textContent = '';
  if (cup) {
    order.forEach((k, i) => (cup.points[k.ch.name] = (cup.points[k.ch.name] || 0) + POINTS[i]));
    cup.race++; cup.done = cup.race >= TRACKS.length;
  }
  const rows = cup ? [...order].sort((a, b) => cup.points[b.ch.name] - cup.points[a.ch.name]) : order;
  rows.forEach((k, i) => {
    const tr = tb.insertRow(); if (k.human) tr.className = 'me';
    const detail = cup ? cup.points[k.ch.name] + ' pts' : crown ? k.score.toFixed(0) + ' s' : k.finished ? fmt(k.finished) : '—';
    for (const v of [ORD[i], k.ch.name + (k.human ? ` (P${k.seat + 1})` : ''), detail]) tr.insertCell().textContent = v;
  });
  $('resultTitle').textContent = cup ? (cup.done ? 'CUP CHAMPION: ' + rows[0].ch.name.toUpperCase() : `CUP · RACE ${cup.race} OF ${TRACKS.length}`) : crown ? rows[0].ch.name.toUpperCase() + ' KEEPS THE CROWN' : 'FINISH!';
  $('again').textContent = cup && !cup.done ? 'Next race: ' + TRACKS[cup.race].name : 'Race again';
  $('results').hidden = false;
  if ((!cup || cup.done) && rows[0].human) window.HUBLINK?.win([rows[0].seat]);
  layout();
  for (let p = 0; p < SEATS; p++) tellState(p);
}

// ───────────────────────── drawing ─────────────────────────
const UP = new THREE.Vector3(0, 1, 0), yaw = new THREE.Quaternion(), vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3();
function placeKart(k, dt, time) {
  const hop = k.hop > 0 ? Math.sin((1 - k.hop / 0.24) * Math.PI) * 0.9 : 0;
  pos(k.s, k.lat, k.air, k.pos, k.br);
  pos(k.s, k.lat, k.air + hop, k.root.position, k.br);
  const lane = spot(k);
  roadQuat(k.s, k.root.quaternion).multiply(yaw.setFromAxisAngle(UP, -(k.psi + lane.yaw)));
  k.root.rotateX(-lane.pitch);
  k.wing.visible = k.glide;
  const size = k.shrink > 0 ? 0.6 : 1;
  k.root.scale.setScalar(THREE.MathUtils.lerp(k.root.scale.x, size, Math.min(1, dt * 8)));
  k.body.rotation.y = k.spin > 0 ? k.spin * 12 : -k.drift * 0.42;
  if (k.trick) k.body.rotation.y += Math.min(1, k.trick / 0.5) * Math.PI * 2;
  k.tilt.rotation.x = k.air > 0 ? clamp(-k.vy * 0.022, -0.35, 0.35) : THREE.MathUtils.lerp(k.tilt.rotation.x, 0, Math.min(1, dt * 10));
  k.tilt.rotation.z = THREE.MathUtils.lerp(k.tilt.rotation.z, k.air > 0 ? 0 : k.steer * clamp(k.v / 40, 0, 1) * 0.09, Math.min(1, dt * 8));
  k.tilt.scale.y = 1 - k.land * 1.1;
  k.head.rotation.y = -k.steer * 0.35; k.head.rotation.z = k.steer * 0.12;
  for (const w of k.wheels) w.rotation.x += (k.v * dt) / 0.75;
  for (const s of k.steers) s.rotation.y = -k.steer * 0.45;
  const boosting = k.boost > 0;
  for (const f of k.flames) { f.visible = boosting; f.scale.set(1, 0.7 + Math.random() * 0.8, 1); }
  k.shieldMesh.visible = k.shield > 0 || k.comet > 0;
  k.shieldMesh.material.color.setHSL(k.comet > 0 ? (time * 1.5) % 1 : 0.55, 0.9, 0.75);
  k.tag.material.opacity = k.human ? 0.85 : 0;
  if (k.air > 0 || state !== 'race') return;
  // exhaust, drift sparks, dust and speed lines, in the kart's own frame
  const q = k.root.quaternion, fwd = vA.set(0, 0, 1).applyQuaternion(q), side = vB.set(1, 0, 0).applyQuaternion(q), up = vC.set(0, 1, 0).applyQuaternion(q);
  const p = k.root.position;
  const emit = (sys, b, s, h, color, o) => sys.emit(p.x - fwd.x * b + side.x * s + up.x * h, p.y - fwd.y * b + side.y * s + up.y * h, p.z - fwd.z * b + side.z * s + up.z * h, color, o);
  for (const s of [-1.9, 1.9]) {
    if (k.drift) {
      emit(smoke, 1.6, s, 0.4, 0xdadde6, { vx: rnd(-1, 1), vy: rnd(1, 3), vz: rnd(-1, 1), life: 0.5, size: 1, grow: 5 });
      if (k.charge > 1) emit(sparks, 1.6, s, 0.3, k.charge > 3.8 ? 0xc44dff : k.charge > 2.3 ? 0xff7b00 : 0x4cc9f0, { vx: -fwd.x * 8 + rnd(-5, 5), vy: -fwd.y * 8 + rnd(3, 9), vz: -fwd.z * 8 + rnd(-5, 5), life: 0.3, size: 1.2, g: 28 });
    } else if (Math.abs(k.lat) > HALF + 1.6 && k.v > 15 && Math.random() < 0.5) emit(smoke, 1.6, s, 0.3, world.def.shoulder, { vy: rnd(1, 4), life: 0.6, size: 1.3, grow: 4 });
  }
  if (boosting) emit(sparks, 3.6, 0, 1, Math.random() < 0.5 ? 0xff9a1f : 0xffdd55, { vx: rnd(-2, 2), vy: rnd(-1, 2), vz: rnd(-2, 2), life: 0.25, size: 1.6 });
  if (k.comet > 0) emit(sparks, rnd(-1, 2), rnd(-2, 2), rnd(0.5, 4), new THREE.Color().setHSL((time * 1.5) % 1, 1, 0.6).getHex(), { life: 0.45, size: 1.4 });
  if (k.drafting && Math.random() < 0.6) emit(sparks, -6, rnd(-3, 3), rnd(0.5, 4), 0xaaddff, { vx: -fwd.x * 30, vy: -fwd.y * 30, vz: -fwd.z * 30, life: 0.25, size: 0.5 });
}
function weather() {
  const w = world.def.weather;
  if (!w) return;
  const around = state === 'race' ? karts.filter((k) => k.human).map((k) => k.pos) : [{ x: 0, y: 20, z: 0 }];
  for (const p of around) for (let i = 0; i < 3; i++) {
    const x = p.x + rnd(-34, 34), z = p.z + rnd(-34, 34);
    if (w === 'snow') smoke.emit(x, p.y + rnd(2, 16), z, 0xffffff, { vx: rnd(-2, 2), vy: -rnd(3, 6), life: 1.4, size: 0.45 });
    else sparks.emit(x, p.y + rnd(0, 6), z, 0xff7a2a, { vx: rnd(-2, 2), vy: rnd(2, 6), life: 1.4, size: 0.45 });
  }
}

const cams = Array.from({ length: SEATS }, () => new THREE.PerspectiveCamera(70, 1, 0.5, 2000));
const overCam = new THREE.PerspectiveCamera(55, 1, 1, 2000);
const look = new THREE.Vector3();
function chase(cam, k, dt) {
  const u = cam.userData;
  const h = k.spin > 0 ? u.h ?? k.psi : k.psi - k.drift * 0.2;
  u.h = u.ready ? u.h + wrapA(h - u.h) * Math.min(1, dt * 7) : h;
  // the camera rides the same road just behind the kart, so it rolls and loops with it
  const glued = sample(k.s).glue, back = glued ? 9.5 : 11, high = (glued ? 4.6 : 5.3) + k.air * 0.7;
  const head = u.h + spot(k).yaw * 0.6;
  pos(k.s - back * Math.cos(head), k.lat - back * Math.sin(head), high, cam.position, k.br);
  pos(k.s + 7 * Math.cos(head), k.lat + 7 * Math.sin(head), 1.9 + k.air * 0.85, look, k.br);
  const up = sample(k.s).u;
  if (u.ready) cam.up.lerp(up, Math.min(1, dt * (sample(k.s).glue ? 40 : 9))).normalize(); else cam.up.copy(up);
  cam.position.x += rnd(-k.shake, k.shake); cam.position.y += rnd(-k.shake, k.shake);
  cam.lookAt(look);
  const narrow = cam.aspect < 1 ? 14 : 0;
  cam.fov = THREE.MathUtils.lerp(cam.fov, (k.boost > 0 ? 86 : 68) + narrow, Math.min(1, dt * 5)); cam.updateProjectionMatrix();
  u.ready = true;
}

let views = [];
function layout() {
  const W = innerWidth, H = innerHeight, n = state === 'race' ? seats.length : 0;
  const ratio = Math.min(devicePixelRatio, cfg.high ? (n > 2 ? 1 : 1.35) : 1);
  renderer.setPixelRatio(ratio);
  renderer.setSize(W, H, false);
  post.setSize(Math.round(W * ratio), Math.round(H * ratio));
  views = n === 1 ? [[0, 0, W, H]]
    : n === 2 ? (cfg.sideBySide ? [[0, 0, W / 2, H], [W / 2, 0, W / 2, H]] : [[0, 0, W, H / 2], [0, H / 2, W, H / 2]])
    : n > 2 ? [[0, 0, W / 2, H / 2], [W / 2, 0, W / 2, H / 2], [0, H / 2, W / 2, H / 2], [W / 2, H / 2, W / 2, H / 2]] : [];
  for (let p = 0; p < SEATS; p++) $('hud' + p).hidden = true;
  views.forEach(([x, y, w, h], i) => {
    if (i >= n) return;
    const el = $('hud' + seats[i]);
    el.hidden = false; el.classList.toggle('small', n > 2);
    Object.assign(el.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
    cams[i].aspect = w / h; cams[i].updateProjectionMatrix();
  });
  // the shared map only appears when someone is playing without a phone map of their own
  $('map').hidden = !(n && seats.some((s) => !connected[s]));
  $('map').style.top = n > 2 ? 'calc(50% - 11vh)' : '10px';
  overCam.aspect = n === 3 ? views[3][2] / views[3][3] : W / H; overCam.updateProjectionMatrix();
}
addEventListener('resize', () => layout());
function toggleSplit() { cfg.sideBySide = !cfg.sideBySide; layout(); }

const mapCtx = $('map').getContext('2d');
function drawMap() {
  const g = mapCtx, sc = 112 / world.reach, X = (x) => 120 - x * sc, Y = (z) => 120 - z * sc;
  g.clearRect(0, 0, 240, 240);
  g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineJoin = 'round'; g.beginPath();
  for (let i = 0; i <= N; i += 6) g.lineTo(X(world.S[i % N].p.x), Y(world.S[i % N].p.z));
  g.stroke();
  for (const line of forkLines()) { g.beginPath(); for (const [x, z] of line) g.lineTo(X(x), Y(z)); g.stroke(); }
  for (const k of [...karts].sort((a, b) => a.human - b.human)) {
    g.fillStyle = hex(k.ch.color);
    g.beginPath(); g.arc(X(k.pos.x), Y(k.pos.z), k.human ? 8 : 4.5, 0, 7); g.fill();
    if (k.human) { g.fillStyle = '#fff'; g.font = 'bold 10px sans-serif'; g.textAlign = 'center'; g.fillText(k.seat + 1, X(k.pos.x), Y(k.pos.z) + 3.5); }
  }
}

const r1 = (v) => Math.round(v * 10) / 10;
const xz = (p) => [r1(p.x), r1(p.z)];
const roadXZ = (o) => xz(pos(o.i !== undefined ? o.i * world.seg : o.s, o.lat, 0, undefined, o.br || 0));
const forkLines = () => world.forks.flatMap((f) => [-1, 1].map((br) => {
  const line = [];
  for (let i = f.a; i <= f.a + f.len; i += 5) line.push(xz(world.point(i, br * FORK.base + (world.branch(f, br, i).c - br * FORK.base))));
  return line;
}));
function sendTrack() {
  const pts = [];
  for (let i = 0; i < N; i += 9) pts.push(xz(world.S[i].p));
  const msg = { t: 'track', name: world.def.name, pts, br: forkLines(), ramps: world.ramps.map(roadXZ), pads: world.pads.map(roadXZ) };
  for (const s of seats) tell(s, msg);
}

let hudClock = 0;
function drawHud(dt) {
  const sendNow = (hudClock += dt) > 0.09; if (sendNow) hudClock = 0;
  const shared = sendNow && {
    o: karts.map((k) => [...xz(k.pos), hex(k.ch.color), k.human ? k.seat : -1]),
    tr: [...puddles.map((p) => [...roadXZ(p), '#53d86a']), ...shots.map((o) => [...roadXZ(o), hex(o.color)])],
    hz: [...world.geysers.filter((g) => g.on || g.warn), ...world.movers, ...events.hazards()].map(roadXZ),
    gm: boxes.filter((b) => b.wait <= 0).map(roadXZ),
    crown: crown ? roadXZ(crown) : null,
  };
  const names = Object.keys(ITEMS);
  for (const k of karts.filter((q) => q.human)) {
    const el = $('hud' + k.seat), q = (s) => el.querySelector(s);
    const lap = crown ? `CROWN ${k.score.toFixed(0)}/${CROWN_GOAL}s` : `LAP ${clamp(k.lap, 1, cfg.laps)}/${cfg.laps}`;
    let msg = k.msgT > 0 ? k.msg : '';
    if (countdown > 1) msg = countdown > 3 ? 'READY…' : String(Math.ceil(countdown) - 1);
    else if (countdown > 0 && !msg) msg = 'GO!';
    else if (k.air > 0 && !k.trick && !msg) msg = 'FLICK!';
    else if (k.wrong > 0.8) msg = 'WRONG WAY';
    q('.who').textContent = `P${k.seat + 1} · ${k.ch.name}`;
    q('.who').style.color = hex(k.ch.color);
    // the item window: flickers through the icons while it is "rolling"
    const shown = k.item ? (k.roll > 0 ? names[Math.floor(clock * 14) % names.length] : k.item) : '';
    const box = q('.itembox'), label = shown && k.roll <= 0 ? ITEMS[shown].name + (k.count > 1 ? ' ×' + k.count : '') : '';
    if (box.dataset.item !== shown) { box.dataset.item = shown; drawIcon(q('.itembox canvas').getContext('2d'), shown, 120); box.style.borderColor = shown ? ITEMS[shown].color : '#fff8'; }
    q('.itemname').textContent = label;
    q('.pos').textContent = ORD[k.place - 1];
    q('.lap').textContent = lap;
    q('.msg').textContent = msg;
    q('.flash').style.opacity = flashT > 0 ? flashT * 2 : 0;
    if (sendNow) tell(k.seat, { t: 'hud', state, pos: ORD[k.place - 1], lap, name: k.ch.name, item: shown, count: k.count, ready: !!k.item && k.roll <= 0, air: k.air > 0 && !k.trick, me: [...xz(k.pos), Math.round((sample(k.s).h - k.psi) * 100) / 100], ...shared });
  }
}

// ───────────────────────── sound (all synthesised, original tunes) ─────────────────────────
const audio = (() => {
  let ac, out, engines = [], timer = null, step = 0, next = 0, muted = false;
  const tone = (f0, f1, dur, type, vol, when) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, when); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), when + dur);
    g.gain.setValueAtTime(vol, when); g.gain.exponentialRampToValueAtTime(0.001, when + dur);
    o.connect(g).connect(out); o.start(when); o.stop(when + dur);
  };
  const tunes = [ // one per track: [tempo, melody, bass]
    [0.145, [76,0,79,81,83,0,81,79,76,0,72,74,76,79,74,0,77,0,81,83,84,0,83,81,79,81,79,76,74,0,71,0], [48,48,45,45,41,41,43,43]],
    [0.17, [81,0,0,84,88,0,86,0,83,0,0,79,81,0,0,0,84,0,0,86,88,0,91,0,89,0,86,0,88,0,0,0], [45,45,41,41,48,48,43,43]],
    [0.13, [69,69,0,72,74,0,69,0,75,74,72,0,69,0,67,0,69,69,0,72,74,0,76,0,77,76,74,72,71,0,68,0], [33,33,33,34,29,29,32,32]],
    [0.125, [76,0,76,83,0,81,0,79,78,0,74,0,78,79,0,0,76,0,76,83,0,86,0,84,83,0,79,0,78,74,0,0], [40,40,36,36,38,38,35,35]],
  ];
  const hz = (m) => 440 * 2 ** ((m - 69) / 12);
  function schedule() {
    const [tempo, lead, bass] = tunes[TRACKS.indexOf(world.def)];
    while (next < ac.currentTime + 0.3) {
      const s = step % 32;
      if (lead[s]) tone(hz(lead[s]), hz(lead[s]), tempo, 'square', 0.03, next);
      if (s % 2 === 0) tone(hz(bass[Math.floor(s / 4)] + (s % 4 ? 12 : 0)), hz(bass[Math.floor(s / 4)]), tempo * 1.1, 'triangle', 0.12, next);
      if (s % 4 === 0) tone(150, 40, 0.1, 'sine', 0.2, next);
      if (s % 4 === 2) tone(5000, 3000, 0.04, 'square', 0.012, next);
      next += tempo; step++;
    }
  }
  return {
    init() {
      if (!ac) {
        ac = new AudioContext(); out = ac.createGain(); out.connect(ac.destination);
        engines = Array.from({ length: SEATS }, () => {
          const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
          o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 500; g.gain.value = 0;
          o.connect(f).connect(g).connect(out); o.start(); return { o, g };
        });
      }
      ac.resume();
    },
    music(on) {
      if (!ac) return;
      clearInterval(timer); timer = null;
      if (on) { next = ac.currentTime + 0.1; step = 0; timer = setInterval(schedule, 100); }
      else engines.forEach((e) => (e.g.gain.value = 0));
    },
    engine(i, v) {
      if (!ac) return;
      engines[i].o.frequency.setTargetAtTime(48 + Math.abs(v) * 2.8 + i * 5, ac.currentTime, 0.05);
      engines[i].g.gain.value = state === 'race' ? 0.04 / seats.length : 0;
    },
    sfx(f0, f1, dur, type = 'sine') { if (ac) tone(f0, f1, dur, type, 0.12, ac.currentTime); },
    mute() { muted = !muted; if (out) out.gain.value = muted ? 0 : 1; },
  };
})();

// ───────────────────────── networking + lobby ─────────────────────────
let net = null, joinUrl = null;
function tell(p, msg) { if (connected[p]) net?.tell(p, msg); }
function tellState(p) { tell(p, { t: 'state', state, char: charOf[p], chars: CHARS.map((c) => c.name), next: cup && !cup.done && state === 'results' ? 'Next race' : 'Start race' }); }
function showSeats() {
  for (let p = 0; p < SEATS; p++) {
    const el = $('seat' + p);
    el.className = 'seat' + (connected[p] ? ' on' : '');
    el.textContent = '';
    el.append(`P${p + 1} · ${CHARS[charOf[p]].name}`, document.createElement('br'), connected[p] ? '📱 Phone connected' : p < 2 ? 'Phone or keyboard' : 'Phone to join');
  }
}
function showLink(code, note) {
  if (!code) { joinUrl = null; $('copy').hidden = true; $('qr').textContent = note; $('link').textContent = ''; return; }
  const test = location.search.includes('peer='); // automated tests
  joinUrl = `${phoneBase}/controller.html?r=${code}${test ? '&' + location.search.slice(1) : ''}`;
  $('copy').hidden = false;
  const q = window.qrcode(0, 'M'); q.addData(joinUrl); q.make();
  $('qr').innerHTML = q.createImgTag(6, 8);
  $('link').textContent = 'Phones: scan the code, or open ' + joinUrl + '  (room ' + code + ')';
}
// where phones should go: this site, or (when run from this computer) the tunnel or the online copy
let phoneBase = location.origin + location.pathname.replace(/\/[^/]*$/, '');
async function findPhoneBase() {
  if (!/^(localhost|127\.)/.test(location.hostname) || location.search.includes('peer=')) return;
  for (let tries = 0; tries < 25; tries++) {
    try {
      const r = await fetch('tunnel');
      if (!r.ok) break;
      const { url } = await r.json();
      if (url) { phoneBase = url; return; }
    } catch (e) { break; }
    await new Promise((done) => setTimeout(done, 1000));
  }
  phoneBase = window.TT_ONLINE;
}
async function connect() {
  
  net = window.TTNet.host({
    onReady: (code) => showLink(code),
    onDown: (note) => { if (!joinUrl) showLink(null, note); },
    onPlayers: (list) => { list.forEach((c, i) => (connected[i] = c)); showSeats(); if (state !== 'lobby') layout(); },
    onJoin: (p) => {
      inputs[p].n = 0; inputs[p].f = 0;
      const k = karts.find((q) => q.seat === p); if (k) { k.seen = 0; k.seenF = 0; }
      tellState(p); if (state === 'race') sendTrack();
    },
    onMessage: (p, m) => {
      if (m.t === 'input') {
        const i = inputs[p];
        i.s = clamp(Number(m.s) || 0, -1, 1); i.g = !!m.g; i.b = !!m.b; i.d = !!m.d; i.assist = !!m.a; i.at = performance.now();
        i.n = Number(m.n) || 0; i.f = Number(m.f) || 0;
      }
      if (m.t === 'start' && state !== 'race') startRace();
      if (m.t === 'char' && state !== 'race' && CHARS[m.c]) {
        let c = m.c; while (charOf.some((o, i) => i !== p && connected[i] && o === c)) c = (c + 1) % CHARS.length;
        charOf[p] = c; showSeats(); tellState(p);
      }
    },
  });
}

const MODES = { race: 'Single race', cup: 'Grand Prix (all 4 tracks)', crown: 'Party: Crown Chase' };
function labels() {
  $('mode').textContent = 'Mode: ' + MODES[cfg.mode];
  $('players').textContent = 'Screens: ' + (cfg.players || 'auto');
  $('laps').textContent = 'Laps: ' + cfg.laps; $('laps').hidden = cfg.mode === 'crown';
  $('split').textContent = '2-player split: ' + (cfg.sideBySide ? 'side by side' : 'top and bottom');
  $('quality').textContent = 'Graphics: ' + (cfg.high ? 'high' : 'fast');
  [...$('tracks').children].forEach((b, i) => b.classList.toggle('sel', cfg.mode !== 'cup' && i === cfg.track));
}
TRACKS.forEach((t, i) => {
  const b = document.createElement('button'); b.className = 'track';
  b.style.background = `linear-gradient(${hex(t.sky[0])}, ${hex(t.sky[1])})`;
  const name = document.createElement('b'), blurb = document.createElement('span');
  name.textContent = t.name; blurb.textContent = t.blurb; b.append(name, blurb);
  b.onclick = () => { b.blur(); cfg.track = i; if (cfg.mode === 'cup') cfg.mode = 'race'; loadTrack(i); labels(); };
  $('tracks').append(b);
});
const click = (id, fn) => ($(id).onclick = () => { $(id).blur(); fn(); labels(); });
click('go', startRace);
click('again', startRace);
click('menu', toLobby);
click('split', toggleSplit);
click('mode', () => { const m = Object.keys(MODES); cfg.mode = m[(m.indexOf(cfg.mode) + 1) % m.length]; });
click('players', () => (cfg.players = (cfg.players + 1) % 5));
click('laps', () => (cfg.laps = cfg.laps === 5 ? 1 : cfg.laps + 2));
click('quality', () => { cfg.high = !cfg.high; renderer.shadowMap.enabled = cfg.high; scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => (m.needsUpdate = true)); }); layout(); });
$('copy').onclick = () => navigator.clipboard.writeText(joinUrl).then(() => ($('copy').textContent = 'Copied!'));
addEventListener('pointerdown', () => audio.init());
addEventListener('keydown', () => audio.init());

// ───────────────────────── main loop ─────────────────────────
function step(dt) { if (state !== 'lobby') updateWorld(dt); }
function region(x, y, w, h) { // where the next render lands, on screen or in the glow buffer
  const gy = innerHeight - y - h;
  if (cfg.high) {
    const p = renderer.getPixelRatio(), t = post.target;
    t.viewport.set(x * p, gy * p, w * p, h * p); t.scissor.set(x * p, gy * p, w * p, h * p); t.scissorTest = true;
    renderer.setRenderTarget(t);
  } else {
    renderer.setRenderTarget(null);
    renderer.setViewport(x, gy, w, h); renderer.setScissor(x, gy, w, h); renderer.setScissorTest(true);
  }
}
function draw(cam, x, y, w, h, focus) {
  region(x, y, w, h);
  world.focus(focus);
  if (cfg.high) renderer.shadowMap.needsUpdate = true;
  const scale = (h * renderer.getPixelRatio()) / (2 * Math.tan((cam.fov * Math.PI) / 360));
  smoke.points.material.uniforms.scale.value = sparks.points.material.uniforms.scale.value = scale;
  renderer.render(scene, cam);
}
const origin = new THREE.Vector3();
function render(dt, time) {
  world.update(time);
  for (const b of boxes) { b.m.rotation.set(time * 0.9, time * 1.3, 0); }
  for (const k of karts) placeKart(k, dt, time);
  if (crown) {
    pos(crown.s, crown.lat, (crown.holder ? 5.6 + crown.holder.air : 2.5) + Math.sin(time * 4) * 0.3, crown.m.position, crown.br);
    roadQuat(crown.s, crown.m.quaternion); crown.m.rotateY(time * 2);
  }
  weather(); smoke.update(dt); sparks.update(dt);
  if (state !== 'race') {
    overCam.position.set(Math.sin(time * 0.06) * world.reach * 1.1, 230, Math.cos(time * 0.06) * world.reach * 1.1); overCam.lookAt(0, 10, 0);
    scene.fog = null; draw(overCam, 0, 0, innerWidth, innerHeight, origin); scene.fog = world.fog;
  } else {
    seats.forEach((seat, i) => {
      const k = karts.find((q) => q.seat === seat);
      chase(cams[i], k, dt);
      draw(cams[i], ...views[i], k.root.position);
      audio.engine(seat, k.v);
    });
    if (seats.length === 3) { // spare quarter: a bird's-eye view
      overCam.position.set(0, world.reach * 1.7, -world.reach * 0.5); overCam.lookAt(0, 0, 0);
      scene.fog = null; draw(overCam, ...views[3], origin); scene.fog = world.fog;
    }
    const bars = [];
    if (seats.length === 2) bars.push(cfg.sideBySide ? [innerWidth / 2 - 2, 0, 4, innerHeight] : [0, innerHeight / 2 - 2, innerWidth, 4]);
    if (seats.length > 2) bars.push([innerWidth / 2 - 2, 0, 4, innerHeight], [0, innerHeight / 2 - 2, innerWidth, 4]);
    renderer.setClearColor(0x020308);
    for (const b of bars) { region(...b); renderer.clear(); }
  }
  if (cfg.high) post.finish(world.def.bloom);
  if (state === 'race') { drawHud(dt); if (!$('map').hidden) drawMap(); }
}
let last = performance.now(), frozen = false;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; clock += dt;
  if (!frozen) { step(dt); render(dt, clock); }
  requestAnimationFrame(loop);
}
loadTrack(0); labels(); layout(); showSeats(); connect(); requestAnimationFrame(loop);
// used by the automated test
window.__game = { events, step, render, startRace, useItem, ITEMS, cfg, inputs, connected, loadTrack, toLobby, freeze: (v) => (frozen = v), get karts() { return karts; }, get state() { return state; }, get world() { return world; }, get shots() { return shots; }, get puddles() { return puddles; }, get crown() { return crown; } };
