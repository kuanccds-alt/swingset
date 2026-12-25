import { THREE, $, stage, mat, mesh, connect, slots, color, nameOf, flash, sound, el } from '../../shared/kit.js';
import { overhead, decal, words, tableHand, table } from '../../shared/tabletop.js';
import { makeBomb, Cutter, grip, step, target, pages, manual, COLOURS, WIRE_Z, wireX, keyAt, DIAL } from './sim.js';

const S = stage({ sky: ['#10141f', '#2a3145'], sun: [-7, 24, 10], sunPower: 2, ambient: 1.6, shadow: 13, far: 150 }), { scene, camera } = S;
overhead(camera, 15.5, 10, 0.1);
table(scene, 40, 30, '#3a4258');
const TOP = 0.9;
mesh(new THREE.BoxGeometry(13.8, TOP, 6.6), mat('#5d6b4a', { roughness: 0.5 }), 0, TOP / 2, 0.1, scene);
const panel = (x, name) => { mesh(new THREE.BoxGeometry(4.3, 0.1, 6), '#2c3026', x, TOP, 0.1, scene); return decal(4.2, 0.6, (g, W, H) => words(g, name, W / 2, H / 2, 34, '#fff'), scene, x, TOP + 0.07, -2.55); };
panel(-4.6, 'WIRES  ·  hold to cut'); panel(0, 'SYMBOLS  ·  tap in order'); panel(4.6, 'DIAL  ·  hold and twist');
const tag = decal(5, 0.55, () => {}, scene, 0, TOP + 0.02, 3.7);

let bomb = null, parts = new THREE.Group(), cutter = new Cutter(), phase = 'setup', level = 1, cutterSlot = null, text = '', lastSec = 0, view = {};
const hand = tableHand(scene, '#fff'); hand.show(false);
let hi = null;                                          // outline around what the hand is over
const glow = new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.35, depthWrite: false });

function wireMesh(x, colour, cut) {
  const m = mat(colour, { roughness: 0.4 }), tube = (pts) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([dx, y, z]) => new THREE.Vector3(x + dx, y, z))), 24, 0.14, 10), m, 0, 0, 0, parts);
  const [a, b] = WIRE_Z, y = TOP + 0.45;
  if (!cut) tube([[0, TOP, a], [0.06, y, a + 0.9], [-0.06, y, b - 0.9], [0, TOP, b]]);
  else { tube([[0, TOP, a], [0.06, y, a + 0.9], [0.22, TOP + 0.2, -0.3]]); tube([[-0.22, TOP + 0.2, 0.7], [-0.06, y, b - 0.9], [0, TOP, b]]); }
  for (const z of [a, b]) mesh(new THREE.BoxGeometry(0.5, 0.3, 0.3), '#9aa3aa', x, TOP + 0.1, z, parts);
}
function build() {
  scene.remove(parts); parts.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map) o.material.map.dispose(); }); parts = new THREE.Group(); scene.add(parts); view = {};
  const [w, s, d] = bomb.modules, n = w.colours.length;
  w.colours.forEach((c, i) => {
    wireMesh(wireX(i, n), COLOURS[c], w.cut[i]);
    decal(0.75, 0.75, (g, W, H) => { words(g, i + 1, W / 2, H * 0.3, W * 0.5); words(g, c, W / 2, H * 0.78, W * 0.27, '#cfd6c4'); }, parts, wireX(i, n), TOP + 0.08, WIRE_Z[1] + 0.55);
  });
  s.keys.forEach((sym, i) => {
    const k = keyAt(i), done = s.pressed.includes(sym);
    mesh(new THREE.BoxGeometry(1.7, done ? 0.15 : 0.4, 1.7), done ? '#19b56b' : '#e9e2d0', k.x, TOP + (done ? 0.1 : 0.2), k.z, parts);
    decal(1.5, 1.5, (g, W, H) => words(g, sym, W / 2, H / 2, W * 0.72, '#1c1c24', 'sans-serif'), parts, k.x, TOP + (done ? 0.2 : 0.42), k.z);
  });
  if (d) {
    mesh(new THREE.CylinderGeometry(DIAL.r, DIAL.r * 1.08, 0.5, 40), d.done ? '#19b56b' : '#c9ced6', DIAL.x, TOP + 0.25, DIAL.z, parts);
    decal(2.4, 2.4, (g, W, H) => { words(g, d.value, W / 2, H / 2, W * 0.5, '#1c1c24'); const a = (d.value - 5) * 0.5; g.fillStyle = '#e8382f'; g.beginPath(); g.arc(W / 2 + Math.sin(a) * W * 0.39, H / 2 - Math.cos(a) * H * 0.39, W * 0.05, 0, 7); g.fill(); }, parts, DIAL.x, TOP + 0.52, DIAL.z);
    decal(3.4, 0.7, (g, W, H) => words(g, d.word, W / 2, H / 2, H * 0.8, '#ffc61a'), parts, DIAL.x, TOP + 0.08, -1.6);
  } else decal(3.6, 0.7, (g, W, H) => words(g, 'joins on bomb 2', W / 2, H / 2, H * 0.55, '#8b947c'), parts, DIAL.x, TOP + 0.08, 0.35);
  for (const [i, m] of bomb.modules.entries()) if (m.done) decal(1.2, 1.2, (g, W, H) => words(g, '✔', W / 2, H / 2, W * 0.8, '#5fe08a', 'sans-serif'), parts, [-4.6, 0, 4.6][i] + 1.65, TOP + 0.6, -2.55);
  tag.redraw((g, W, H) => words(g, `SERIAL ${bomb.serial}`, W / 2, H / 2, H * 0.7, '#fff'));
}
function clock() {
  const t = Math.ceil(bomb.time);
  $('clock').hidden = false; $('clock').classList.toggle('hurry', t <= 30);
  $('clock').firstElementChild.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  $('clock').lastElementChild.textContent = `Bomb ${bomb.level} · ${'✖'.repeat(bomb.strikes)}${'○'.repeat(3 - bomb.strikes)}`;
  if (t !== lastSec) { lastSec = t; if (t <= 30) sound('tick'); }
}
function hud() {
  if (phase !== 'play') return $('who').replaceChildren();
  const b = el('b', '', `${nameOf(cutterSlot)} has the cutters`); b.style.color = color(cutterSlot);
  $('who').replaceChildren(b, el('span', '', slots().length > 1 ? 'Everyone else: read your manual out loud.' : 'Your manual is on your phone.'));
}
function state(s) {
  const here = slots(), experts = here.filter((x) => x !== cutterSlot), solo = !experts.length;
  const m = { t: 'state', phase, level, text, role: phase !== 'play' ? 'none' : s === cutterSlot ? (solo ? 'both' : 'cut') : 'manual', cutter: phase === 'play' ? nameOf(cutterSlot) : '' };
  if (m.role === 'both') m.manual = manual(bomb, bomb.modules.map((x) => x.kind));
  if (m.role === 'manual') m.manual = manual(bomb, pages(bomb, experts.length)[experts.indexOf(s)] || []);
  return m;
}
const tell = (s) => link.send(s, state(s));
const tellAll = () => slots().forEach(tell);
const buzz = (p, c) => { if (cutterSlot != null) link.send(cutterSlot, { t: 'buzz', p, c }); };

function start() {
  const here = slots(); if (!here.length) return;
  // the cutters pass along after every bomb
  cutterSlot = cutterSlot == null || !here.includes(cutterSlot) ? here[0] : here[(here.indexOf(cutterSlot) + 1) % here.length];
  bomb = makeBomb(level); cutter = new Cutter(); phase = 'play'; text = '';
  hand.hand.g.traverse((o) => { if (o.material && o.geometry.type === 'CapsuleGeometry' && o.geometry.parameters.radius > 0.27) o.material.color.set(color(cutterSlot)); });
  hand.show(true); $('setup').hidden = true; build(); hud(); clock(); tellAll();
  flash(`Bomb ${level}`, `${nameOf(cutterSlot)} cuts. Go!`, 2);
}
function end(win) {
  phase = 'over'; hand.show(false); if (hi) { scene.remove(hi); hi = null; }
  if (win) { text = `Bomb ${level} defused with ${Math.ceil(bomb.time)} seconds left`; flash('Defused!', text, 3.5, '#5fe08a'); sound('win'); link.win(slots()); level++; }
  else { text = 'Boom! Everyone is covered in soot.'; flash('Boom!', text, 3.5, '#ff7a5c'); sound('crash'); $('clock').hidden = true; level = 1; }
  hud(); tellAll();
  setTimeout(() => { if (phase !== 'over') return; $('setup').hidden = false; $('msg').textContent = win ? `${text}. Next one is harder, and someone new cuts.` : `${text} Back to bomb 1.`; $('go').textContent = win ? 'Next bomb' : 'Try again'; }, 3800);
}
function handle(events) {
  for (const e of events) {
    if (e.type === 'press') { sound('clunk'); buzz(30); build(); }
    else if (e.type === 'snip') { sound('snap'); buzz(60); build(); }
    else if (e.type === 'click') { sound('tick'); buzz(12); build(); }
    else if (e.type === 'slip') { flash('', 'Slipped off. Hold still on the wire.', 1.2); }
    else if (e.type === 'module') { sound('good'); build(); flash('', 'Module safe', 1.4, '#5fe08a'); }
    else if (e.type === 'strike') { sound('bad'); buzz([80, 50, 80], '#ff5a36'); build(); flash('Strike', e.why, 1.8, '#ff7a5c'); clock(); }
    else if (e.type === 'safe') end(true);
    else if (e.type === 'boom') end(false);
  }
}
const link = connect({
  join(s) { tell(s); if (phase === 'play') { tellAll(); hud(); } lobby(); },
  leave(s) {
    if (phase === 'play') {
      if (s === cutterSlot) { grip(bomb, cutter, false); cutterSlot = slots()[0] ?? null; cutter = new Cutter(); }
      if (cutterSlot == null) { phase = 'setup'; $('setup').hidden = false; $('clock').hidden = true; hand.show(false); }
      hud(); tellAll();
    }
    lobby();
  },
  data(s, m) {
    if (m.t === 'start') { if (phase !== 'play') start(); return; }
    if (phase !== 'play' || s !== cutterSlot) return;
    const num = (v, lo, hi) => Math.min(hi, Math.max(lo, +v || 0));
    if (m.u != null) { cutter.x = num(m.u, -1, 1) * 7; cutter.z = 0.3 - num(m.v, -1, 1) * 3.4; cutter.r = num(m.r, -180, 180); }
    if (m.t === 'grip') handle(grip(bomb, cutter, !!m.on));
  },
});
function lobby() { if (phase !== 'play') $('go').textContent = slots().length ? (phase === 'over' ? $('go').textContent : 'Start the clock') : 'Waiting for a phone to join'; }
$('go').onclick = start;

function frame(dt) {
  if (phase !== 'play') return;
  handle(step(bomb, [cutter], dt));
  if (phase !== 'play') return;
  clock();
  const t = cutter.grip && cutter.on ? cutter.on : target(bomb, cutter.x, cutter.z);
  const key = t ? t.kind + t.i : '';
  if (view.hi !== key) {
    view.hi = key; if (hi) { scene.remove(hi); hi.geometry.dispose(); hi = null; }
    if (t) {
      const w = bomb.modules[0];
      hi = t.kind === 'wire' ? new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, WIRE_Z[1] - WIRE_Z[0]), glow) : t.kind === 'key' ? new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.05, 1.95), glow) : new THREE.Mesh(new THREE.CylinderGeometry(DIAL.r + 0.25, DIAL.r + 0.25, 0.05, 40), glow);
      if (t.kind === 'wire') hi.position.set(wireX(t.i, w.colours.length), TOP + 0.12, 0.1); else if (t.kind === 'key') hi.position.set(keyAt(t.i).x, TOP + 0.08, keyAt(t.i).z); else hi.position.set(DIAL.x, TOP + 0.08, DIAL.z);
      scene.add(hi);
    }
  }
  hand.set(dt, cutter.x, TOP + 0.45, cutter.z, cutter.r, cutter.grip, cutter.progress());
}
S.run(frame); lobby();
window.bombTest = { get bomb() { return bomb; }, get cutter() { return cutter; }, get cutterSlot() { return cutterSlot; }, get phase() { return phase; }, start, set level(v) { level = v; } };
