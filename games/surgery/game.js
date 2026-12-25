import { THREE, $, stage, mat, mesh, connect, slots, color, nameOf, flash, sound } from '../../shared/kit.js';
import { overhead, decal, words, tableHand, room } from '../../shared/tabletop.js';
import { makePatient, Hand, grip, step, stars, toolNear, TOOLS, TRAY_Z, BOWL, ARM } from './sim.js';

const S = stage({ sky: null, ambient: 1.9, sun: [-5, 14, 7], sunPower: 2, shadow: 12, far: 90 }), { scene, camera } = S;
overhead(camera, 16.4, 10.6, 0.5);
room(scene, { far: -4.2, near: 6, top: '#d5dde0', flecks: ['#c3ced2', '#e6ecee', '#aab7bd'] });
const Y = 0.7;                                                    // the top of the patient
const skin = mat('#f0b996', { roughness: 0.7 }), dark = mat('#3a1d14');
const soft = (rx, ry, rz, m, x, y, z) => { const o = mesh(new THREE.SphereGeometry(1, 28, 18), m, x, y, z, body); o.scale.set(rx, ry, rz); return o; };
const body = new THREE.Group(); scene.add(body);
mesh(new THREE.BoxGeometry(10, Y, 5.6), skin, 0.5, Y / 2 - 0.02, -0.15, body);                     // trunk
for (const z of [-2.95, 2.65]) { const c = mesh(new THREE.CylinderGeometry(Y / 2, Y / 2, 10, 14), skin, 0.5, Y / 2 - 0.05, z, body); c.rotation.z = Math.PI / 2; }
mesh(new THREE.BoxGeometry(1.7, Y + 0.08, 6.1), '#5f7fd0', 5.2, Y / 2, -0.15, body);                // shorts
soft(1.5, 0.8, 1.5, skin, -6.3, 0.6, -0.5);                                                         // head
for (const dz of [-0.45, 0.45]) soft(0.14, 0.08, 0.26, dark, -6.5, 1.37, -0.5 + dz);               // eyes
const nose = soft(0.28, 0.25, 0.28, mat('#e0806a'), -5.95, 1.35, -0.5);
const mouth = soft(0.16, 0.06, 0.4, dark, -5.45, 1.2, -0.5);
mesh(new THREE.CapsuleGeometry(0.45, 2.4, 6, 12), skin, ARM.x + 0.3, 0.45, ARM.z, body).rotation.z = Math.PI / 2;    // arm
const armRing = decal(2.2, 2.2, (g, W) => { g.strokeStyle = '#2f7bff'; g.lineWidth = 14; g.setLineDash([26, 16]); g.beginPath(); g.arc(W / 2, W / 2, W * 0.4, 0, 7); g.stroke(); words(g, 'ARM', W / 2, W / 2, W * 0.2, '#12306b'); }, scene, ARM.x, 0.93, ARM.z);
mesh(new THREE.CylinderGeometry(BOWL.r, BOWL.r * 0.75, 0.5, 32), mat('#c9ced6', { metalness: 0.5, roughness: 0.3 }), BOWL.x, 0.25, BOWL.z, scene);
decal(1.9, 1.9, (g, W) => words(g, 'BOWL', W / 2, W / 2, W * 0.2, '#2a3340'), scene, BOWL.x, 0.53, BOWL.z);

// the tools on the tray
mesh(new THREE.BoxGeometry(12.4, 0.2, 2.4), mat('#aab3bd', { metalness: 0.4, roughness: 0.35 }), 0, 0.1, TRAY_Z, scene);
function toolModel(id) {
  const g = new THREE.Group(), steel = mat('#e8edf2', { metalness: 0.7, roughness: 0.25 });
  const bar = (r, len, x, z, a = 0, m = steel) => { const c = mesh(new THREE.CapsuleGeometry(r, len, 4, 8), m, x, 0, z, g); c.rotation.set(Math.PI / 2, 0, a); return c; };
  if (id === 'needle') { bar(0.07, 1.4, 0, 0); mesh(new THREE.TorusGeometry(0.16, 0.05, 8, 20), steel, 0, 0, 0.85, g).rotation.x = Math.PI / 2; }
  else if (id === 'clamp') { bar(0.09, 1.1, -0.18, 0.1, -0.22); bar(0.09, 1.1, 0.18, 0.1, 0.22); for (const x of [-0.35, 0.35]) mesh(new THREE.TorusGeometry(0.22, 0.08, 8, 20), '#ff5a36', x, 0, 0.85, g).rotation.x = Math.PI / 2; }
  else if (id === 'tweezers') { bar(0.08, 1.4, -0.13, 0, -0.14); bar(0.08, 1.4, 0.13, 0, 0.14); }
  else { bar(0.22, 0.7, 0, 0.1, 0, mat('#8fd8ff', { transparent: true, opacity: 0.85 })); bar(0.04, 0.6, 0, -0.75); bar(0.1, 0.4, 0, 0.85); mesh(new THREE.BoxGeometry(0.6, 0.1, 0.14), steel, 0, 0, 1.15, g); }
  return g;
}
const lying = {};
TOOLS.forEach((t) => {
  lying[t.id] = toolModel(t.id); lying[t.id].position.set(t.x, 0.42, TRAY_Z - 0.3); lying[t.id].scale.setScalar(0.72); scene.add(lying[t.id]);
  decal(2.8, 0.55, (g, W, H) => words(g, t.name.toUpperCase(), W / 2, H / 2, H * 0.62, '#10202c'), scene, t.x, 0.22, TRAY_Z + 0.95);
});

let P = null, hands = new Map(), view = new Map(), ills = new Map(), phase = 'setup', level = 1, text = '', shake = 0, spurt = 0;
const unit = (p) => {
  let v = view.get(p); if (v) return v;
  v = tableHand(scene, color(p)); v.tools = {};
  for (const t of TOOLS) { const m = toolModel(t.id); m.position.set(0, -0.2, -0.45); m.visible = false; v.wrist.add(m); v.tools[t.id] = m; }
  v.show(false); view.set(p, v); return v;
};
const hand = (p) => { if (!hands.has(p)) hands.set(p, new Hand(p)); return hands.get(p); };

const JUNKC = { 'rubber duck': '#ffd21a', 'house key': '#d9a520', teaspoon: '#dfe6ee', 'toy car': '#e8382f', sock: '#f4efe6', 'fish bone': '#fff6dc' };
function junkModel(name) {
  const g = new THREE.Group(), m = mat(JUNKC[name], { roughness: 0.4 });
  const ball = (r, x, y, z, mm = m) => mesh(new THREE.SphereGeometry(r, 16, 12), mm, x, y, z, g);
  const box = (w, h, d, x, y, z, mm = m) => mesh(new THREE.BoxGeometry(w, h, d), mm, x, y, z, g);
  if (name === 'rubber duck') { ball(0.42, 0, 0.2, 0); ball(0.27, 0.28, 0.55, 0); box(0.3, 0.1, 0.2, 0.6, 0.5, 0, mat('#ff7a1a')); }
  else if (name === 'house key') { mesh(new THREE.TorusGeometry(0.26, 0.1, 8, 20), m, -0.35, 0.15, 0, g).rotation.x = Math.PI / 2; box(0.8, 0.14, 0.14, 0.3, 0.15, 0); box(0.14, 0.14, 0.3, 0.6, 0.15, 0.18); }
  else if (name === 'teaspoon') { ball(0.3, -0.45, 0.15, 0).scale.set(1.2, 0.5, 0.9); box(0.95, 0.1, 0.14, 0.2, 0.15, 0); }
  else if (name === 'toy car') { box(0.95, 0.25, 0.5, 0, 0.25, 0); box(0.45, 0.25, 0.45, -0.05, 0.48, 0, mat('#8fd8ff')); for (const x of [-0.3, 0.3]) for (const z of [-0.28, 0.28]) ball(0.14, x, 0.14, z, dark); }
  else if (name === 'sock') { box(0.42, 0.22, 0.85, -0.15, 0.15, -0.1); box(0.65, 0.22, 0.4, 0.08, 0.15, 0.35); box(0.44, 0.24, 0.16, -0.15, 0.15, -0.45, mat('#e8382f')); }
  else { box(1.1, 0.1, 0.1, 0, 0.12, 0); for (let i = -2; i <= 2; i++) box(0.08, 0.08, 0.6 - Math.abs(i) * 0.08, i * 0.2, 0.12, 0); ball(0.18, 0.62, 0.14, 0); }
  return g;
}
const label = (t, x, z, parent) => decal(2.3, 0.4, (g, W, H) => { g.fillStyle = 'rgba(20,12,10,.75)'; g.beginPath(); g.roundRect(4, 0, W - 8, H, H / 2); g.fill(); words(g, t, W / 2, H / 2, H * 0.62); }, parent, x, Y + 0.1, z);
function illModel(i) {
  const g = new THREE.Group(); scene.add(g);
  if (i.kind === 'cut') {
    const a = -Math.atan2(i.dz, i.dx);
    mesh(new THREE.BoxGeometry(i.len, 0.04, 0.26), '#a11d2b', i.x, Y + 0.01, i.z, g).rotation.y = a;
    g.userData.st = i.stitches.map((_, k) => { const s = ((k + 0.5) / i.stitches.length - 0.5) * i.len, m = mesh(new THREE.BoxGeometry(0.11, 0.08, 0.75), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.28 }), i.x + i.dx * s, Y + 0.07, i.z + i.dz * s, g, false); m.rotation.y = a; return m; });
    g.userData.label = label('NEEDLE: zigzag', i.x, i.z + 0.85, g);
  } else if (i.kind === 'bleeder') {
    g.userData.pool = mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.05, 28), mat('#c0152a', { roughness: 0.2 }), i.x, Y + 0.02, i.z, g);
    g.userData.drops = [0, 1, 2, 3, 4].map(() => mesh(new THREE.SphereGeometry(0.11, 8, 6), '#d0182e', i.x, Y, i.z, g, false));
    g.userData.label = label('CLAMP it!', i.x, i.z + 0.85, g);
  } else {
    mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.04, 28), '#b8574f', i.x, Y + 0.01, i.z, g);
    const j = junkModel(i.name); j.position.set(i.x, Y + 0.05, i.z); g.add(j); g.userData.junk = j;
    g.userData.label = label('TWEEZERS: pull', i.x, i.z + 1, g);
  }
  return g;
}
function clearIlls() { for (const g of ills.values()) { scene.remove(g); g.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map) o.material.map.dispose(); }); } ills = new Map(); }

function hud() {
  const on = phase === 'play'; $('vitals').hidden = $('left').hidden = !on; if (!on) return;
  $('vitals').firstElementChild.textContent = P.name;
  const bar = $('vitals').querySelector('i'); bar.style.width = P.health + '%'; bar.style.background = P.health > 50 ? '#5fe08a' : P.health > 25 ? '#ffc21a' : '#ff5a36';
  $('vitals').lastElementChild.textContent = P.warn > 0 ? '⚠ About to twitch. Let go!' : P.calm > 0 ? `Sleeping soundly (${Math.ceil(P.calm)}s)` : 'Patient is restless';
  $('left').firstElementChild.textContent = P.ills.filter((i) => !i.done).length;
}
const state = (s) => { const h = hands.get(s), t = h && TOOLS.find((x) => x.id === h.tool); return { t: 'state', phase, level, text, tool: t ? t.name : '', how: t ? t.how : '' }; };
const tell = (s) => link.send(s, state(s));
const tellAll = () => slots().forEach(tell);
const buzz = (p, pat, c) => link.send(p, { t: 'buzz', p: pat, c });
function start() {
  const here = slots(); if (!here.length) return;
  clearIlls(); hands = new Map(); here.forEach(hand);
  P = makePatient(level, here.length); phase = 'play'; text = ''; $('setup').hidden = true;
  view.forEach((v) => v.show(false)); hud(); tellAll();
  flash(P.name, 'Fix everything. Start at the tool tray.', 2.2);
}
function end(win) {
  phase = 'over'; hud();
  if (win) { const n = stars(P); text = `${P.name} is saved! ${'★'.repeat(n)}${'☆'.repeat(3 - n)}`; flash('Saved!', text, 3.5, '#5fe08a'); sound('win'); link.win(slots()); level++; }
  else { text = `${P.name} woke up grumpy and went home.`; flash('Oh no', text, 3.5, '#ff7a5c'); sound('bad'); level = 1; }
  tellAll();
  setTimeout(() => { if (phase !== 'over') return; $('setup').hidden = false; $('msg').textContent = win ? `${text} The next patient has more wrong with them.` : `${text} Back to the first patient.`; $('go').textContent = win ? 'Next patient' : 'Try again'; }, 3800);
}
function handle(events) {
  for (const e of events) {
    if (e.type === 'tool') { sound('clunk'); buzz(e.p, 30); tell(e.p); }
    else if (e.type === 'empty') { flash('', `${nameOf(e.p)}: pick up a tool from the tray first`, 1.6); }
    else if (e.type === 'taken') { flash('', 'Someone is already using that one', 1.4); }
    else if (e.type === 'grab') { sound('tick'); buzz(e.p, 30); }
    else if (e.type === 'stitch') { sound('reel'); sound('tick'); buzz(e.p, 20); }
    else if (e.type === 'fixed') { sound('good'); buzz(e.p, [30, 40, 30]); flash('', e.what, 1.4, '#5fe08a'); }
    else if (e.type === 'dropped') { sound('drop'); flash('', 'Dropped it. Let go over the bowl.', 1.6); }
    else if (e.type === 'warn') { sound('bite'); flash('Twitch!', 'Let go now', 1.7, '#ffc21a'); slots().forEach((s) => buzz(s, [60, 60, 60], '#ffc21a')); }
    else if (e.type === 'twitch') { shake = 0.7; sound('gutter'); }
    else if (e.type === 'jolt') { sound('bad'); buzz(e.p, 200, '#ff5a36'); flash('Ouch!', `${nameOf(e.p)} was still working`, 1.4, '#ff7a5c'); }
    else if (e.type === 'calm') { sound('ready'); flash('', 'Zzz. No twitching for a while.', 1.6, '#8fd8ff'); }
    else if (e.type === 'saved') end(true);
    else if (e.type === 'lost') end(false);
  }
}
const link = connect({
  join(s) { if (phase === 'play') hand(s); tell(s); lobby(); },
  leave(s) {
    const h = hands.get(s);
    if (h) { if (h.hold) { h.hold.held = null; h.hold.x = h.hold.hx; h.hold.z = h.hold.hz; } hands.delete(s); }
    if (view.has(s)) view.get(s).show(false);
    if (phase === 'play' && !hands.size) { phase = 'setup'; $('setup').hidden = false; hud(); }
    lobby();
  },
  data(s, m) {
    if (m.t === 'start') { if (phase !== 'play') start(); return; }
    if (phase !== 'play') return;
    const h = hand(s), num = (v) => Math.min(1, Math.max(-1, +v || 0));
    if (m.u != null) { h.x = num(m.u) * 8; h.z = 0.7 - num(m.v) * 4; h.r = Math.min(180, Math.max(-180, +m.r || 0)); }
    if (m.t === 'grip') { handle(grip(P, [...hands.values()], h, !!m.on)); hud(); }
  },
});
function lobby() { if (phase !== 'play') $('go').textContent = slots().length ? (phase === 'over' ? $('go').textContent : 'Scrub in') : 'Waiting for a phone to join'; }
$('go').onclick = start;

function frame(dt, time) {
  if (phase !== 'play') return;
  handle(step(P, [...hands.values()], dt));
  hud();
  shake = Math.max(0, shake - dt);
  const jx = shake ? Math.sin(time * 70) * 0.18 : P.warn > 0 ? Math.sin(time * 40) * 0.04 : 0;
  body.position.x = jx;
  mouth.scale.x = shake || P.warn > 0 ? 0.35 : 0.16; nose.scale.setScalar(0.27 + Math.sin(time * 2.5) * 0.015);
  armRing.visible = P.calm <= 0; armRing.material.opacity = 0.6 + Math.sin(time * 5) * 0.4;
  for (const i of P.ills) {
    let g = ills.get(i); if (!g) ills.set(i, (g = illModel(i)));
    const d = g.userData; g.position.x = i.held ? 0 : jx;
    if (i.kind === 'cut') { d.st.forEach((m, k) => { m.material.opacity = i.stitches[k] ? 1 : 0.28; m.material.color.set(i.stitches[k] ? '#14131a' : '#fff'); }); d.label.visible = !i.done; }
    else if (i.kind === 'bleeder') {
      g.visible = !i.done; d.pool.scale.setScalar(Math.min(1.5, 0.7 + i.t * 0.03) + Math.sin(time * 6) * 0.08);
      d.drops.forEach((m, k) => { const q = (time * 1.6 + k / 5) % 1, a = k * 2.4; m.position.set(i.x + Math.cos(a) * q * 0.9, Y + Math.sin(q * Math.PI) * 1.1, i.z + Math.sin(a) * q * 0.9); });
    } else {
      d.label.visible = !i.held && !i.done;
      if (i.done) d.junk.position.set(BOWL.x + (P.ills.indexOf(i) % 3 - 1) * 0.35, 0.55, BOWL.z + (P.ills.indexOf(i) % 2) * 0.4 - 0.2);
      else d.junk.position.set(i.x, Y + (i.held ? 0.55 : 0.05), i.z);
    }
  }
  const inUse = new Set();
  for (const h of hands.values()) {
    const v = unit(h.p); v.show(true);
    for (const t of TOOLS) v.tools[t.id].visible = h.tool === t.id;
    if (h.tool) inUse.add(h.tool);
    const need = h.tool === 'clamp' ? 1 : 1.2;
    v.set(dt, h.x, toolNear(h.x, h.z) ? 0.45 : Y + 0.15, h.z, h.r || 0, h.grip, h.work / need);
    v.label(camera, nameOf(h.p), TOOLS.find((t) => t.id === h.tool)?.name || 'empty hand');
  }
  for (const t of TOOLS) { lying[t.id].visible = !inUse.has(t.id); lying[t.id].scale.setScalar([...hands.values()].some((h) => toolNear(h.x, h.z) === t) ? 0.95 : 0.72); }
}
S.run(frame); lobby();
window.surgTest = { get P() { return P; }, get hands() { return hands; }, get phase() { return phase; }, start, set level(v) { level = v; } };
