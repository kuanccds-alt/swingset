// Draws the kitchen. It only reads the simulation.
import { THREE, mesh, mat, canvasTexture, color } from '../../shared/kit.js';
import { PANTRY } from './pantry.js';
import { BURNERS, SPOT, KNOBS, SIZE, liquidMass } from './sim.js';
import { blade } from './solid.js';
const V2 = (r, y) => new THREE.Vector2(r, y);
const box = (w, h, d, m, x, y, z, p, cast) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z, p, cast);
const cyl = (a, b, h, m, x, y, z, p, n = 24) => mesh(new THREE.CylinderGeometry(a, b, h, n), m, x, y, z, p);
const ball = (r, m, x, y, z, p, n = 16) => mesh(new THREE.SphereGeometry(r, n, Math.max(8, n - 4)), m, x, y, z, p);
const metal = mat('#c9ced3', { metalness: 0.75, roughness: 0.3 }), dark = mat('#2b2b30', { metalness: 0.5, roughness: 0.45 }), wood = mat('#c99255'), pale = mat('#f4efe6', { roughness: 0.35 });
const cache = new Map();
const tint = (c, o) => { const k = c + (o || ''); if (!cache.has(k)) cache.set(k, mat(c, o ? { transparent: true, opacity: o, depthWrite: false } : {})); return cache.get(k); };

export function room(scene) {
  const top = canvasTexture(512, 512, (g) => { g.fillStyle = '#d9c7a8'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 5000; i++) { g.fillStyle = ['#c9b595', '#e8dabf', '#b9a488'][i % 3]; g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2); } }, [3, 2]);
  box(17.4, 0.6, 10, new THREE.MeshStandardMaterial({ map: top, roughness: 0.55 }), 0, -0.3, 0, scene, false);
  box(17.4, 3, 0.3, '#7fb8b0', 0, 0.9, -5.1, scene, false);
  for (let i = -8; i <= 8; i++) box(0.04, 3, 0.02, '#e8f2ef', i * 1.05, 0.9, -4.94, scene, false);
  box(20, 0.2, 14, '#4a3226', 0, -3, 0, scene, false);
  // stove
  box(6.9, 0.08, 2.5, dark, -1.2, 0.04, -2.9, scene, false);
  const flames = BURNERS.map((b) => {
    const ring = mesh(new THREE.TorusGeometry(0.62, 0.07, 8, 32), '#111', b.x, 0.12, b.z, scene); ring.rotation.x = Math.PI / 2;
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78, p = box(0.1, 0.36, 0.34, '#111', b.x + Math.cos(a) * 0.86, 0.26, b.z + Math.sin(a) * 0.86, scene); p.rotation.y = -a + Math.PI / 2; }
    const f = new THREE.Group(); f.position.set(b.x, 0.12, b.z); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, c = mesh(new THREE.ConeGeometry(0.09, 0.4, 6), new THREE.MeshBasicMaterial({ color: i % 3 ? '#3f8cff' : '#ff9a2a', transparent: true, opacity: 0.9 }), Math.cos(a) * 0.82, 0.12, Math.sin(a) * 0.82, f, false); c.userData.i = i; } scene.add(f); return f;
  });
  // sink
  box(2.5, 0.06, 2.2, metal, SPOT.sink.x, 0.03, SPOT.sink.z, scene, false); box(2.1, 0.02, 1.8, '#7d858c', SPOT.sink.x, 0.07, SPOT.sink.z, scene, false);
  cyl(0.11, 0.14, 1.5, metal, SPOT.tap.x, 0.75, -4.35, scene); box(0.16, 0.14, 1.6, metal, SPOT.tap.x, 1.5, -3.65, scene);
  const handle = box(0.6, 0.12, 0.14, '#d8443a', SPOT.tap.x + 0.35, 0.95, -4.2, scene);
  const stream = cyl(0.09, 0.13, 1, new THREE.MeshBasicMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.7 }), SPOT.tap.x, 0.75, SPOT.sink.z - 0.05, scene, 10);
  // oven
  const o = SPOT.oven; box(2.7, 0.08, 2.3, '#3a3a42', o.x, 0.04, o.z, scene, false);
  box(2.8, 1.5, 0.2, '#55555f', o.x, 0.75, o.z - 1.2, scene); box(0.2, 1.5, 2.3, '#55555f', o.x - 1.42, 0.75, o.z, scene); box(0.2, 1.5, 2.3, '#55555f', o.x + 1.42, 0.75, o.z, scene);
  const coil = new THREE.MeshBasicMaterial({ color: '#552211' }); for (let i = -1; i <= 1; i++) box(2.2, 0.06, 0.08, coil, o.x, 0.45 + i * 0.3, o.z - 1.05, scene, false);
  const door = box(2.8, 0.14, 0.3, '#8a8a96', o.x, 0.2, SPOT.door.z, scene), pane = box(2.7, 1.3, 0.08, new THREE.MeshStandardMaterial({ color: '#9ad0ff', transparent: true, opacity: 0.22, depthWrite: false }), o.x, 0.8, o.z + 1.2, scene, false);
  // knobs
  const knobs = KNOBS.map((k) => { const g = new THREE.Group(); cyl(0.3, 0.34, 0.26, '#eee', 0, 0.13, 0, g); box(0.09, 0.08, 0.34, '#d8443a', 0, 0.28, -0.14, g); g.position.set(k.x, 0, k.z); scene.add(g); return g; });
  // bin, window, bell, crate
  cyl(0.8, 0.65, 0.5, '#4d6b57', SPOT.bin.x, 0.25, SPOT.bin.z, scene); cyl(0.66, 0.66, 0.02, '#14201a', SPOT.bin.x, 0.51, SPOT.bin.z, scene);
  const mark = (s, c, w, d) => { box(w, 0.02, d, tint(c, 0.45), s.x, 0.01, s.z, scene, false); };
  mark(SPOT.serve, '#ffc21a', 3.6, 3.2); mark(SPOT.delivery, '#8a5a2b', 3, 2.3);
  for (const dz of [-1.2, 1.2]) box(3.1, 0.25, 0.12, wood, SPOT.delivery.x, 0.12, SPOT.delivery.z + dz, scene);
  for (const dx of [-1.55, 1.55]) box(0.12, 0.25, 2.5, wood, SPOT.delivery.x + dx, 0.12, SPOT.delivery.z, scene);
  cyl(0.42, 0.45, 0.1, dark, SPOT.bell.x, 0.05, SPOT.bell.z, scene); mesh(new THREE.SphereGeometry(0.36, 20, 10, 0, 7, 0, Math.PI / 2), mat('#f2c14a', { metalness: 0.8, roughness: 0.25 }), SPOT.bell.x, 0.1, SPOT.bell.z, scene); ball(0.08, dark, SPOT.bell.x, 0.5, SPOT.bell.z, scene);
  const word = (t, x, z, w = 2) => { const tex = canvasTexture(256, 64, (g) => { g.fillStyle = 'rgba(60,35,20,.75)'; g.font = '900 30px sans-serif'; g.textAlign = 'center'; g.fillText(t, 128, 46); }); const p = mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshBasicMaterial({ map: tex, transparent: true }), x, 0.025, z, scene, false); p.rotation.x = -Math.PI / 2; };
  word('PANTRY CRATE', SPOT.delivery.x, 4.2, 2.6); word('SERVE', SPOT.serve.x, 4.35); word('BIN', SPOT.bin.x, -2.1, 1.2); word('SINK', SPOT.sink.x, -1.35, 1.4); word('OVEN', 4.2, -1.0, 1.4); word('TAP', SPOT.tap.x + 1.15, -4.3, 1); word('BELL', SPOT.bell.x, 1.3, 1.1);
  return (k) => {
    flames.forEach((f, i) => { const v = k.knob[i]; f.visible = v > 0.05; f.scale.set(1, 0.3 + v * 0.35, 1); f.children.forEach((c) => (c.scale.y = 0.75 + Math.random() * 0.3)); });
    knobs.forEach((g, i) => (g.rotation.y = -k.knob[i] * 4.4)); coil.color.set(k.knob[3] > 0.05 ? '#ff6a2a' : '#552211');
    stream.visible = k.water; if (k.water) { let end = 0.08; for (const v of k.items.values()) if (v.kind === 'vessel' && Math.hypot(v.x - stream.position.x, v.z - stream.position.z) < v.r) end = Math.max(end, (v.y || 0) + (v.held != null ? 1.3 : 0.2)); end = Math.min(end, 1.35); stream.scale.y = 1.45 - end; stream.position.y = (1.45 + end) / 2; } handle.rotation.y = k.water ? 1.2 : 0; pane.visible = !k.doorOpen; door.position.z = SPOT.door.z + (k.doorOpen ? 0.5 : -0.05); 
  };
}

// ---- food ----
// What a cut face looks like, where it differs from the skin.
const FLESH = { apple: '#f4e8c0', 'green-apple': '#eef2c4', pear: '#f2eec8', potato: '#f0e0a8', 'new-potato': '#f4e8b8', 'sweet-potato': '#e8823a', cucumber: '#d8ecb8', courgette: '#e4eec0', aubergine: '#eee6cc', banana: '#f8eec0', avocado: '#c8d870', watermelon: '#f0485a', melon: '#e8eeb0', kiwi: '#a0c838', 'red-onion': '#e8d0e0', onion: '#f4ecd0', mushroom: '#f0e4d4', lemon: '#fbf090', lime: '#d4ec90', orange: '#ffb828', peach: '#ffcc70', plum: '#e8b040', mango: '#ffb820', radish: '#fbf4f0', 'bread-slice': '#f8e4b0', sourdough: '#f4e4bc', baguette: '#f8e8c0', cake: '#f8e4a8', pineapple: '#f8dc60', coconut: '#fbf8ee', pumpkin: '#f8a838', 'butternut-squash': '#f8b050', tomato: '#f0604a', 'red-pepper': '#e85038' };
function pieceMesh(o, d, g) {
  const flesh = FLESH[o.key] || d.color, cap = mat(flesh), side = mat(d.color), shape = new THREE.Shape(o.poly.map(([x, z]) => V2(x * 0.97, -z * 0.97)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: o.h * 0.96, bevelEnabled: false }); geo.rotateX(-Math.PI / 2);
  mesh(geo, [cap, side], 0, 0.005, 0, g);
  g.userData = { d, top: cap, bottom: side, flesh }; return g;
}
const RAW_WHITE = new THREE.Color(), BROWN = new THREE.Color('#7a3f12'), BLACK = new THREE.Color('#14100c');
function shade(out, d, core, s) {
  out.set(d.color); if (!d.raw || d.cat !== 'Fruit') out.lerp(RAW_WHITE.set(d.done), Math.min(1, core) * (d.cat === 'Meat' || d.cat === 'Seafood' ? 0.9 : 0.45));
  out.lerp(BROWN, Math.min(0.85, Math.max(0, s - 0.15) * 0.8)); out.lerp(BLACK, Math.min(0.95, Math.max(0, s - 1.25) * 1.3)); return out;
}
function foodMesh(o) {
  const d = PANTRY[o.key] || PANTRY.flour, g = new THREE.Group(), top = mat(d.color), bottom = mat(d.color), r = o.r;
  const both = (geo, x, y, z, m = top) => mesh(geo, m, x, y, z, g);
  if (o.piece) return pieceMesh(o, d, g);
  if (d.shape === 'fold') { const b = both(new THREE.CylinderGeometry(r, r, 0.1, 28, 1, false, 0, Math.PI), 0, 0.06, 0, bottom), t = both(new THREE.CylinderGeometry(r * 0.96, r * 0.96, 0.1, 28, 1, false, 0, Math.PI), 0.04, 0.17, 0); b.rotation.y = t.rotation.y = 0.5; }
  else if (d.shape === 'cake') { both(new THREE.CylinderGeometry(r * 0.85, r * 0.85, 0.3, 30), 0, 0.16, 0, bottom); both(new THREE.SphereGeometry(r * 0.85, 30, 8, 0, 7, 0, Math.PI / 2), 0, 0.31, 0).scale.y = 0.25; }
  else if (d.shape === 'mound') { const m = both(new THREE.SphereGeometry(r * 0.85, 24, 12, 0, 7, 0, Math.PI / 2), 0, 0.02, 0); m.scale.y = 0.6; for (let i = 0; i < 10; i++) { const a = i * 2.4, rr = r * 0.5 * Math.sqrt(i / 10); ball(r * 0.17, i % 2 ? top : bottom, Math.cos(a) * rr, 0.04 + r * 0.45 * (1 - i / 14), Math.sin(a) * rr, g, 10); } }
  else if (o.key === 'pancake') { both(new THREE.CylinderGeometry(r, r, 0.09, 28), 0, 0.05, 0, bottom); both(new THREE.CylinderGeometry(r * 0.96, r * 0.96, 0.08, 28), 0, 0.13, 0, top); }
  else if (o.cracked) {
    const white = mat('#e8f0f4', { transparent: true, opacity: 0.75 }), yolk = mat('#ffb014', { roughness: 0.25 });
    const w = cyl(r * 1.7, r * 1.7, 0.06, white, 0, 0.04, 0, g, 11); const y = ball(r * 0.55, yolk, r * 0.2, 0.1, 0, g); y.scale.y = 0.6; const bits = new THREE.Group(); for (let i = 0; i < 9; i++) ball(0.11 + (i % 3) * 0.03, top, Math.cos(i * 2.4) * r * (0.3 + i % 4 * 0.3), 0.1, Math.sin(i * 2.4) * r * (0.3 + i % 4 * 0.3), bits, 8); bits.visible = false; g.add(bits); g.userData = { white: w, yolk: y, bits, whiteMat: white };
  } else if (d.shape === 'slab') { const m = both(new THREE.CylinderGeometry(r, r, 0.11, 14), 0, 0.06, 0, bottom); m.scale.z = 0.66; const t = both(new THREE.CylinderGeometry(r * 0.95, r, 0.1, 14), 0, 0.165, 0); t.scale.z = 0.66; }
  else if (d.shape === 'patty') { both(new THREE.CylinderGeometry(r * 0.9, r * 0.9, 0.12, 24), 0, 0.07, 0, bottom); both(new THREE.CylinderGeometry(r * 0.75, r * 0.9, 0.12, 24), 0, 0.19, 0); }
  else if (d.shape === 'long') { for (const [dz, m] of d.g >= 80 || d.cat !== 'Grains & pasta' ? [[0, top]] : [[-0.14, top], [0, top], [0.14, bottom]]) { const c = both(new THREE.CapsuleGeometry(d.cat === 'Grains & pasta' ? 0.045 : r * 0.34, r * 1.5, 4, 12), 0, r * 0.34, dz, m); c.rotation.z = Math.PI / 2; } }
  else if (d.shape === 'egg') { const m = both(new THREE.SphereGeometry(r * 0.72, 18, 14), 0, r * 0.62, 0); m.scale.set(1.25, 1, 1); }
  else if (d.shape === 'leaf') { for (let i = 0; i < 9; i++) { const a = i * 2.4, m = both(new THREE.IcosahedronGeometry(r * 0.48, 0), Math.cos(a) * r * 0.5 * (i % 3) / 2, 0.12 + i * 0.025, Math.sin(a) * r * 0.5 * (i % 3) / 2, i % 2 ? top : bottom); m.scale.y = 0.55; m.rotation.set(a, a * 2, 0); } }
  else if (d.shape === 'bits') { for (let i = 0; i < 26; i++) { const a = i * 2.4, rr = Math.sqrt(i / 26) * r, m = both(new THREE.SphereGeometry(0.09, 8, 6), Math.cos(a) * rr, 0.08 + (i % 4) * 0.04, Math.sin(a) * rr, i % 2 ? top : bottom); m.scale.x = 1.4; m.rotation.y = a; } }
  else if (d.shape === 'block') { both(new THREE.BoxGeometry(r * 1.4, r * 0.35, r), 0, r * 0.18, 0, bottom); both(new THREE.BoxGeometry(r * 1.38, r * 0.3, r * 0.98), 0, r * 0.5, 0); }
  else { const m = both(new THREE.SphereGeometry(r * 0.8, 20, 14), 0, r * 0.65, 0); m.scale.y = 0.85; cyl(0.04, 0.05, 0.14, '#4f7a2a', 0, r * 1.38, 0, g); }
  g.userData.d = d; g.userData.top = top; g.userData.bottom = bottom; return g;
}
function pourMesh(o) {
  const d = PANTRY[o.key], g = new THREE.Group(), c = tint(d.color, d.shape === 'bottle' ? 0.9 : 0);
  if (d.shape === 'bottle') { cyl(0.3, 0.32, 0.9, c, 0, 0.45, 0, g); cyl(0.11, 0.3, 0.25, c, 0, 1.02, 0, g); cyl(0.11, 0.11, 0.2, '#f4efe6', 0, 1.22, 0, g); cyl(0.33, 0.33, 0.28, '#f4efe6', 0, 0.45, 0, g); }
  else if (d.shape === 'shaker') { cyl(0.25, 0.28, 0.55, c, 0, 0.28, 0, g); cyl(0.26, 0.26, 0.16, metal, 0, 0.64, 0, g); }
  else { box(0.6, 0.85, 0.42, '#caa878', 0, 0.42, 0, g); box(0.62, 0.3, 0.44, c, 0, 0.5, 0, g); box(0.5, 0.12, 0.3, c, 0, 0.9, 0, g); }
  g.userData.tall = d.shape === 'bottle' ? 1.3 : d.shape === 'bag' ? 0.95 : 0.72; return g;
}
function lathe(pts, m, g) { const s = mesh(new THREE.LatheGeometry(pts.map(([r, y]) => V2(r, y)), 40), m, 0, 0, 0, g); s.material.side = THREE.DoubleSide; return s; }
function vesselMesh(o) {
  const g = new THREE.Group(), r = o.r / SIZE;
  if (o.type === 'board') { box(r * 2.2, 0.14, r * 1.5, mat('#d9a866'), 0, 0.07, 0, g); g.userData.floor = 0.14; }
  else {
    if (o.type === 'pan') { lathe([[0, 0.04], [r * 0.86, 0.04], [r, 0.3]], mat('#35353c', { metalness: 0.6, roughness: 0.4 }), g); box(0.22, 0.12, 1.15, '#8a4a2a', 0, 0.26, r + 0.5, g); g.userData.floor = 0.07; }
    if (o.type === 'pot') { lathe([[0, 0.04], [r * 0.82, 0.04], [r * 0.86, 0.95], [r * 0.92, 0.97]], mat('#c9ced3', { metalness: 0.7, roughness: 0.3 }), g); for (const s of [-1, 1]) box(0.35, 0.12, 0.45, dark, s * (r * 0.9 + 0.1), 0.8, 0, g); g.userData.floor = 0.07; }
    if (o.type === 'bowl') { lathe([[0, 0.02], [r * 0.45, 0.02], [r * 0.85, 0.3], [r, 0.66]], mat('#5aa0d8', { roughness: 0.3 }), g); g.userData.floor = 0.1; }
    if (o.type === 'colander') { lathe([[0, 0.02], [r * 0.45, 0.02], [r * 0.85, 0.3], [r, 0.55]], new THREE.MeshStandardMaterial({ color: '#d8dce0', metalness: 0.6, roughness: 0.4, wireframe: true }), g); g.userData.floor = 0.1; }
    if (o.type === 'plate') { lathe([[0, 0.05], [r * 0.7, 0.05], [r, 0.14]], mat('#fbf8f2', { roughness: 0.3 }), g); const e = mesh(new THREE.TorusGeometry(r * 0.99, 0.025, 6, 40), '#2f7bff', 0, 0.14, 0, g); e.rotation.x = Math.PI / 2; g.userData.floor = 0.07; }
    if (o.type === 'tray') { box(r * 2, 0.06, r * 1.4, dark, 0, 0.03, 0, g); for (const s of [-1, 1]) { box(r * 2, 0.14, 0.07, dark, 0, 0.09, s * r * 0.7, g); box(0.07, 0.14, r * 1.4, dark, s * r, 0.09, 0, g); } g.userData.floor = 0.07; }
    const liq = mesh(new THREE.CylinderGeometry(1, 1, 0.02, 32), new THREE.MeshStandardMaterial({ color: '#9fd4f4', transparent: true, opacity: 0.8, roughness: 0.15, depthWrite: false }), 0, 0.1, 0, g, false); liq.visible = false; g.userData.liq = liq;
  }
  return g;
}
function toolMesh(o) {
  const g = new THREE.Group();
  if (o.type === 'knife') { box(0.13, 0.05, 1.2, metal, 0, 0.09, -0.1, g); box(0.17, 0.12, 0.5, '#2a1a14', 0, 0.1, 0.75, g); }
  if (o.type === 'spatula') { box(0.6, 0.04, 0.55, metal, 0, 0.06, -0.55, g); box(0.1, 0.07, 1.0, '#d8443a', 0, 0.1, 0.2, g); }
  if (o.type === 'spoon') { const h = ball(0.25, wood, 0, 0.12, -0.55, g); h.scale.y = 0.45; box(0.12, 0.1, 1.1, wood, 0, 0.11, 0.15, g); }
  if (o.type === 'lid') { const d = mesh(new THREE.SphereGeometry(o.r / SIZE, 28, 8, 0, 7, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#e8eef2', metalness: 0.5, roughness: 0.2, transparent: true, opacity: 0.55 }), 0, 0, 0, g); d.scale.y = 0.3; ball(0.14, dark, 0, o.r / SIZE * 0.3 + 0.06, 0, g); }
  return g;
}
function handMesh(c) {
  const g = new THREE.Group(), wrist = new THREE.Group(), skin = mat(c, { roughness: 0.55 }); g.add(wrist);
  box(0.62, 0.22, 0.55, skin, 0, 0, 0.1, wrist); cyl(0.22, 0.26, 0.55, '#fff', 0, 0, 0.62, wrist).rotation.x = Math.PI / 2;
  const fingers = []; for (let i = 0; i < 3; i++) { const f = new THREE.Group(); f.position.set((i - 1) * 0.21, 0, -0.17); const seg = mesh(new THREE.CapsuleGeometry(0.095, 0.3, 4, 10), skin, 0, 0, -0.22, f); seg.rotation.x = Math.PI / 2; wrist.add(f); fingers.push(f); }
  const thumb = mesh(new THREE.CapsuleGeometry(0.1, 0.24, 4, 10), skin, -0.38, -0.02, -0.02, wrist); thumb.rotation.set(Math.PI / 2, 0, 0.7);
  const shadow = mesh(new THREE.RingGeometry(0.24, 0.32, 28), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85, depthTest: false }), 0, 0, 0, null, false); shadow.rotation.x = -Math.PI / 2; shadow.renderOrder = 5;
  wrist.scale.setScalar(1.15); shadow.scale.setScalar(1.15); g.userData = { wrist, fingers, shadow }; return g;
}

export function view(scene) {
  const things = new Map(), hands = new Map(), spillPool = [], puffs = [], drops = [], update = room(scene);
  const aim = new Map(), aimGeo = new THREE.RingGeometry(0.92, 1, 40), guides = new Map(), guideGeo = new THREE.BoxGeometry(0.03, 0.01, 1.56);
  const puffGeo = new THREE.SphereGeometry(0.14, 8, 6), dropGeo = new THREE.SphereGeometry(0.055, 6, 5), col = new THREE.Color();
  function particle(list, geo, c, x, y, z, v, life, o = 0.6) { if (list.length > 260) return; const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false })); m.position.set(x, y, z); scene.add(m); list.push({ m, v, t: 0, life, o }); }
  function step(list, dt, grav) { for (let i = list.length - 1; i >= 0; i--) { const p = list[i]; p.t += dt; p.v[1] -= grav * dt; p.m.position.x += p.v[0] * dt; p.m.position.y += p.v[1] * dt; p.m.position.z += p.v[2] * dt; p.m.material.opacity = p.o * (1 - p.t / p.life); if (grav === 0) p.m.scale.setScalar(1 + p.t); if (p.t > p.life || (p.floor != null && p.m.position.y < p.floor)) { scene.remove(p.m); p.m.material.dispose(); list.splice(i, 1); } } }
  const rnd = (a) => (Math.random() - 0.5) * a;
  return {
    burst(x, z, c, n = 14) { for (let i = 0; i < n; i++) particle(drops, dropGeo, c, x, 0.5, z, [rnd(3), 1.5 + Math.random() * 3, rnd(3)], 0.7, 1); },
    height(k, o) { return o.y || 0; },
    draw(k, dt, time) {
      update(k);
      for (const [id, g] of things) if (!k.items.has(id)) { scene.remove(g); things.delete(id); }
      for (const o of k.items.values()) {
        const sig = o.kind === 'food' ? `${o.ver}${o.cracked}${o.grated > 0.5}` : '';
        let g = things.get(o.id);
        if (g && g.userData.sig !== sig) { scene.remove(g); g = null; }
        if (!g) { g = o.kind === 'food' ? foodMesh(o) : o.kind === 'pour' ? pourMesh(o) : o.kind === 'vessel' ? vesselMesh(o) : toolMesh(o); g.userData.sig = sig; if (o.kind !== 'food') g.scale.setScalar(SIZE);
          if (o.grated > 0.5) for (let i = 0; i < 22; i++) { const a = i * 2.4, rr = Math.sqrt(i / 22) * o.r * 0.7; box(0.16, 0.03, 0.035, '#f6c94a', Math.cos(a) * rr, 0.3 + (i % 3) * 0.02, Math.sin(a) * rr, g).rotation.y = a * 2; }
          g.position.set(o.x, 0.02, o.z); g.rotation.order = 'ZXY'; scene.add(g); things.set(o.id, g); }
        const y = this.height(k, o), ease = 1 - Math.exp(-dt * 18);
        g.position.x += (o.x - g.position.x) * ease; g.position.z += (o.z - g.position.z) * ease; g.position.y = y > g.position.y ? y : g.position.y + (y - g.position.y) * ease;          // never dips through on the way up
        if (o.type === 'knife') { g.rotation.z = 0; g.rotation.y = o.yaw || 0; if (o.held != null && k.time - (o.chopped ?? -9) < 0.15) g.position.y -= 0.22; }
        else g.rotation.z += (-(o.tilt || 0) * Math.PI / 180 - g.rotation.z) * ease;
        const u = g.userData;
        if (o.kind === 'food') {
          const full = o.piece ? o.mass : o.whole || o.mass, shrink = u.d.melt ? Math.max(0.25, Math.sqrt(o.mass / full)) : 1, flat = o.melted || 0;
          g.scale.set(shrink * (1 + flat * 0.35), shrink * (1 - flat * 0.6), shrink * (1 + flat * 0.35));
          const d = u.d, down = o.down === 'a', low = down ? o.a : o.b, high = down ? o.b : o.a;
          if (o.cracked) {
            const s = (o.a + o.b) / 2; shade(u.top.color, d, o.core, s);
            u.whiteMat.color.set('#dfeaf0').lerp(col.set('#fdfdfa'), Math.min(1, o.core * 1.6)).lerp(BROWN, Math.min(0.8, Math.max(0, s - 0.5))).lerp(BLACK, Math.min(0.95, Math.max(0, s - 1.25) * 1.3)); u.whiteMat.opacity = 0.65 + Math.min(0.35, o.core);
            const mixed = o.stirred > 0.5; u.bits.visible = mixed; u.white.visible = u.yolk.visible = !mixed; if (mixed) shade(u.top.color, { color: '#ffcf30', done: '#ffd850', cat: '' }, o.core, (o.a + o.b) / 2);
          } else { shade(u.bottom.color, d, o.core, low); shade(u.top.color, u.flesh ? { ...d, color: u.flesh } : d, o.core, high); if (o.buttered > 2) u.top.color.lerp(col.set('#ffd84a'), 0.25); u.top.roughness = o.buttered > 2 || o.fried ? 0.35 : 0.8; }
          const hot = Math.max(o.a, o.b); if (hot > 1.3 && o.in != null && Math.random() < dt * 8) particle(puffs, puffGeo, '#333', o.x + rnd(0.5), y + 0.3, o.z + rnd(0.5), [rnd(0.3), 1.4, rnd(0.3)], 1.6, 0.55);
        }
        if (o.kind === 'vessel' && u.liq) {
          const m = liquidMass(o), liq = u.liq; liq.visible = m > 0.5;
          if (liq.visible) {
            col.setRGB(0, 0, 0); let r = 0, gg = 0, b = 0; for (const [key, grams] of Object.entries(o.liquid)) { const c = new THREE.Color(key === 'batter' ? '#f0d890' : PANTRY[key]?.color || '#ccc'), w = grams * (key === 'water' ? 0.3 : 1) / (m - (o.liquid.water || 0) * 0.7); r += c.r * w; gg += c.g * w; b += c.b * w; }
            liq.material.color.setRGB(Math.min(1, r), Math.min(1, gg), Math.min(1, b)).lerp(BROWN, Math.min(0.8, (o.scorch || 0) * 0.5)).lerp(BLACK, Math.max(0, (o.scorch || 0) - 1.6) * 0.6);
            const R = o.r / SIZE, full = o.type === 'pot' ? Math.min(1, m / 1500) : Math.min(1, m / 500), rad = o.type === 'pot' ? R * 0.83 : o.type === 'bowl' ? R * (0.5 + full * 0.45) : o.type === 'plate' ? R * (0.25 + full * 0.4) : R * (0.45 + full * 0.4);
            liq.scale.set(rad, 1, rad); liq.position.y = u.floor + (o.type === 'pot' ? full * 0.75 : o.type === 'bowl' ? full * 0.45 : 0.015);
          }
          if (!o.lid && o.temp > 97 && m > 30 && Math.random() < dt * 14) particle(drops, dropGeo, '#fff', o.x + rnd(o.r), y + liq.position.y * SIZE, o.z + rnd(o.r), [0, 0.7, 0], 0.35, 0.8);
          if (!o.lid && o.temp > 90 && m > 30 && Math.random() < dt * 5) particle(puffs, puffGeo, '#fff', o.x + rnd(o.r), y + 0.8, o.z + rnd(o.r), [rnd(0.2), 1.2, rnd(0.2)], 1.4, 0.3);
          if (!o.lid && o.fire > 0) for (let i = 0; i < 2; i++) if (Math.random() < dt * 30) particle(puffs, puffGeo, ['#ff5a10', '#ffb020', '#ffe060'][i + (Math.random() > 0.5)], o.x + rnd(o.r * 1.3), y + 0.2, o.z + rnd(o.r * 1.3), [rnd(0.5), 2 + Math.random() * o.fire, rnd(0.5)], 0.6, 0.9);
          if (!o.lid && o.temp > 150 && m < 5 && k.inside(o).length && Math.random() < dt * 8) particle(drops, dropGeo, '#ffe8b0', o.x + rnd(o.r), y + 0.15, o.z + rnd(o.r), [rnd(1), 1.2, rnd(1)], 0.3, 0.9);
        }
        if (o.pouring > 0) {
          const d = o.kind === 'pour' ? PANTRY[o.key] : null, c = d ? d.color : PANTRY[Object.keys(o.liquid)[0]]?.color || '#f0d890', n = Math.ceil(o.pouring * dt * 60);
          let stop = 0.02; for (const v of k.items.values()) if (v !== o && v.kind === 'vessel' && v.held == null && Math.hypot(v.x - o.x, v.z - o.z) < v.r) stop = Math.max(stop, (v.y || 0) + 0.12);
          for (let i = 0; i < n; i++) { particle(drops, dropGeo, c, o.x + rnd(d?.powder ? 0.25 : 0.06), y - 0.05, o.z + rnd(d?.powder ? 0.25 : 0.06), [0, -1.5 - Math.random(), 0], 0.5, 1); const p = drops[drops.length - 1]; if (p) p.floor = stop; }
        }
      }
      // hands
      for (const [seat, g] of hands) if (!k.hands.has(seat)) { scene.remove(g, g.userData.shadow); hands.delete(seat); }
      for (const h of k.hands.values()) {
        let g = hands.get(h.seat); if (!g) { g = handMesh(color(h.seat)); hands.set(h.seat, g); scene.add(g, g.userData.shadow); g.position.set(h.x, 1.6, h.z); }
        const o = h.holding && k.items.get(h.holding), e = 1 - Math.exp(-dt * 20);
        const y = h.y ?? 1.35;
        g.position.x += (h.x - g.position.x) * e; g.position.z += (h.z + 0.15 - g.position.z) * e; g.position.y = y > g.position.y ? y : g.position.y + (y - g.position.y) * e;
        g.userData.wrist.rotation.z = -h.roll * Math.PI / 180; g.userData.fingers.forEach((f) => (f.rotation.x += ((h.grip ? -1.25 : -0.15) - f.rotation.x) * e));
        g.userData.wrist.visible = h.stun <= 0 || Math.floor(time * 10) % 2 === 0; g.userData.shadow.position.set(h.x, 0.2, h.z);
      }
      // a ring round whatever an open hand would take
      for (const [seat, m] of aim) if (!k.hands.has(seat)) { scene.remove(m); aim.delete(seat); }
      for (const h of k.hands.values()) {
        let m = aim.get(h.seat); if (!m) { m = new THREE.Mesh(aimGeo, new THREE.MeshBasicMaterial({ color: color(h.seat), transparent: true, opacity: 0.9, depthTest: false })); m.rotation.x = -Math.PI / 2; m.renderOrder = 4; scene.add(m); aim.set(h.seat, m); }
        const t = !h.grip && !h.holding && k.under(h); m.visible = !!t; if (t) { m.position.set(t.x, this.height(k, t) + 0.15, t.z); m.scale.setScalar(t.r + 0.08); }
      }
      // where the knife will come down
      for (const [seat, m] of guides) if (!k.hands.has(seat)) { scene.remove(m); guides.delete(seat); }
      for (const h of k.hands.values()) {
        let m = guides.get(h.seat); if (!m) { m = new THREE.Mesh(guideGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, depthTest: false })); m.renderOrder = 6; scene.add(m); guides.set(h.seat, m); }
        const o = h.holding && k.items.get(h.holding); m.visible = !!o && o.type === 'knife';
        if (m.visible) { const [a, b] = blade(o); m.position.set((a[0] + b[0]) / 2, Math.max(0.05, (o.y || 0) - 0.2), (a[1] + b[1]) / 2); m.rotation.y = o.yaw || 0; }
      }
      // spills
      while (spillPool.length < k.spills.length) { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 18), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.7, depthWrite: false })); m.rotation.x = -Math.PI / 2; scene.add(m); spillPool.push(m); }
      spillPool.forEach((m, i) => { const s = k.spills[i]; m.visible = !!s; if (s) { m.position.set(s.x, 0.015 + i * 0.0004, s.z); m.scale.setScalar(s.r); m.material.color.set(s.color); m.material.opacity = Math.min(0.75, s.t / 8); } });
      step(puffs, dt, 0); step(drops, dt, 6);
    },
  };
}
