// Kart and driver models (all original, built from shapes).
import * as THREE from './vendor/three.module.js';
import { std, mesh, xform, merge, glow, canvasTex } from './gfx.js';

const tread = canvasTex(128, 32, (g) => { g.fillStyle = '#17171b'; g.fillRect(0, 0, 128, 32); g.fillStyle = '#34343c'; for (let x = 0; x < 128; x += 10) { g.save(); g.translate(x, 0); g.transform(1, 0, 0.35, 1, 0, 0); g.fillRect(0, 2, 5, 28); g.restore(); } });
const decal = (ch, n) => canvasTex(128, 128, (g) => {
  g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill();
  g.strokeStyle = '#' + ch.color.toString(16).padStart(6, '0'); g.lineWidth = 9; g.stroke();
  g.fillStyle = '#14142a'; g.font = 'italic 900 76px Trebuchet MS'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 62, 70);
}, { repeat: false });

export const CHARS = [
  { name: 'Pip', color: 0x2f7cf6, skin: 0x1d2233, kind: 'penguin' },
  { name: 'Moxie', color: 0xf2682a, skin: 0xf08a3c, kind: 'fox' },
  { name: 'Bramble', color: 0x2fbf4f, skin: 0x8fd36a, kind: 'frog' },
  { name: 'Tuk', color: 0x9b5de5, skin: 0x9a7b5f, kind: 'bear' },
  { name: 'Juno', color: 0xf15bb5, skin: 0xf4f0ea, kind: 'bunny' },
  { name: 'Rook', color: 0xe63946, skin: 0x3a3d47, kind: 'cat' },
  { name: 'Sable', color: 0x00b4d8, skin: 0x8d95a7, kind: 'bear' },
  { name: 'Ochre', color: 0xf7b801, skin: 0xd9a066, kind: 'cat' },
];

const S = new THREE.SphereGeometry(1, 20, 14);
const ball = (x, y, z, sx, sy = sx, sz = sx) => xform(S, x, y, z, 0, 0, 0, sx, sy, sz);
const bar = (x, y, z, r, len, rx = 0, ry = 0, rz = 0) => xform(new THREE.CapsuleGeometry(r, len, 4, 10), x, y, z, rx, ry, rz);

// rounded body from a side outline (z forward, y up)
function hull(points, width, bevel = 0.18) {
  const s = new THREE.Shape(); s.moveTo(...points[0]);
  for (const p of points.slice(1)) s.quadraticCurveTo(p[2] ?? p[0], p[3] ?? p[1], p[0], p[1]);
  const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, -(width - bevel * 2) / 2); g.rotateY(-Math.PI / 2);
  return g;
}

export function buildKart(ch) {
  const root = new THREE.Group(), tilt = new THREE.Group(), body = new THREE.Group();
  root.add(tilt); tilt.add(body);
  const paint = new THREE.MeshPhysicalMaterial({ color: ch.color, roughness: 0.28, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 });
  const dark = std(0x1a1c22, { roughness: 0.55, metalness: 0.4 });
  const chrome = std(0xd8dde8, { roughness: 0.15, metalness: 1 });
  const skin = std(ch.skin, { roughness: 0.7 }), white = std(0xffffff, { roughness: 0.4 }), black = std(0x0b0b0e, { roughness: 0.15 });
  const add = (geos, material) => { const m = mesh(merge(geos), material, 0, 0, 0, body); m.castShadow = true; return m; };

  add([
    hull([[-1.9, 0.55], [2.5, 0.5], [2.9, 0.8, 2.95, 0.5], [1.4, 1.25, 2.3, 1.2], [0.6, 1.05, 0.9, 1.05], [-0.7, 1.0, 0, 0.85], [-1.2, 1.55, -1.05, 1.0], [-1.95, 1.4, -1.8, 1.65]], 1.9),
    bar(-1.2, 0.8, 0.1, 0.34, 1.7, Math.PI / 2), bar(1.2, 0.8, 0.1, 0.34, 1.7, Math.PI / 2),
    xform(new THREE.BoxGeometry(2.9, 0.14, 0.75), 0, 2.1, -2.0, -0.12),
    ...[-1.45, 1.45].map((x) => xform(new THREE.BoxGeometry(0.1, 0.55, 0.85), x, 2.05, -2.0)),
  ], paint);
  add([
    xform(new THREE.BoxGeometry(2.2, 0.22, 3.9), 0, 0.45, 0.2),
    bar(0, 0.6, 2.85, 0.14, 2.4, 0, 0, Math.PI / 2), bar(0, 0.65, -2.05, 0.14, 2.2, 0, 0, Math.PI / 2),
    ...[-0.8, 0.8].map((x) => xform(new THREE.BoxGeometry(0.12, 0.95, 0.3), x, 1.6, -1.95, -0.15)),
    xform(new THREE.BoxGeometry(1.1, 1.2, 0.3), 0, 1.55, -1.05, -0.15),
    xform(new THREE.TorusGeometry(0.85, 0.09, 8, 20, Math.PI), 0, 1.75, -1.28),
    bar(0, 0.62, 1.75, 0.09, 2.5, 0, 0, Math.PI / 2), bar(0, 0.72, -1.3, 0.11, 2.7, 0, 0, Math.PI / 2),
    xform(new THREE.BoxGeometry(1.5, 0.55, 0.9), 0, 0.95, -1.75),
    xform(new THREE.TorusGeometry(0.42, 0.09, 10, 24), 0, 1.75, 0.45, -0.5),
  ], dark);
  add([
    ...[-0.6, 0.6].map((x) => xform(new THREE.CylinderGeometry(0.2, 0.24, 0.9, 14), x, 1.05, -2.15, Math.PI / 2.2)),
    ...[-0.45, 0.45].map((x) => ball(x, 0.95, 2.72, 0.17, 0.17, 0.1)),
    bar(0, 1.3, 0.75, 0.05, 0.8, -0.9),
  ], chrome);

  // engine block, stripes, fenders, headlamps and number plates
  add([0, 1, 2, 3, 4].map((i) => xform(new THREE.BoxGeometry(1.2, 0.09, 0.16), 0, 1.28, -1.45 - i * 0.18)), chrome);
  add([-0.24, 0.24].map((x) => xform(new THREE.BoxGeometry(0.2, 0.06, 1.25), x, 1.3, 1.95, 0.13)), white);
  add([-1, 1].flatMap((s) => [[1.75, 0.78, s * 1.55], [-1.3, 0.98, s * 1.65]].map(([z, r, x]) => xform(new THREE.TorusGeometry(r, 0.13, 8, 20, Math.PI * 0.75), x, r > 0.9 ? 0.82 : 0.64, z, 0, Math.PI / 2, 0, 1, 1, 2.4).rotateX(0))), paint);
  add([-0.55, 0.55].map((x) => ball(x, 0.98, 2.8, 0.2, 0.2, 0.14)), new THREE.MeshBasicMaterial({ color: 0xfff6c8 }));
  const plate = new THREE.MeshStandardMaterial({ map: decal(ch, CHARS.indexOf(ch) + 1), transparent: true, roughness: 0.4 });
  for (const [x, y, z, ry] of [[1.5, 0.82, 0.1, Math.PI / 2], [-1.5, 0.82, 0.1, -Math.PI / 2], [0, 1.05, -2.25, Math.PI]]) mesh(new THREE.CircleGeometry(0.36, 24), plate, x, y, z, body).rotation.y = ry;

  const wheels = [], steers = [];
  const tyre = (r, w) => merge([
    xform(new THREE.CylinderGeometry(r, r, w * 0.62, 24, 1, true), 0, 0, 0, 0, 0, Math.PI / 2),
    ...[-1, 1].map((s) => xform(new THREE.TorusGeometry(r * 0.76, r * 0.24, 10, 24), s * w * 0.31, 0, 0, 0, Math.PI / 2)),
  ]);
  const rim = (r, w) => merge([
    xform(new THREE.CylinderGeometry(r * 0.56, r * 0.56, w * 0.7, 20), 0, 0, 0, 0, 0, Math.PI / 2),
    ...[0, 1, 2].map((k) => xform(new THREE.BoxGeometry(w * 0.82, r * 1.12, r * 0.14), 0, 0, 0, (k * Math.PI) / 3)),
  ]);
  for (const [x, z, r, w, front] of [[-1.75, 1.75, 0.66, 0.78, 1], [1.75, 1.75, 0.66, 0.78, 1], [-1.9, -1.3, 0.86, 1.08], [1.9, -1.3, 0.86, 1.08]]) {
    const pivot = new THREE.Group(), spin = new THREE.Group(); pivot.position.set(x, r, z); pivot.add(spin); body.add(pivot);
    mesh(tyre(r, w), std(0xffffff, { map: tread, roughness: 0.9, side: THREE.DoubleSide }), 0, 0, 0, spin).castShadow = true;
    mesh(rim(r, w), chrome, 0, 0, 0, spin);
    wheels.push(spin); if (front) steers.push(pivot);
  }

  // driver
  add([ball(0, 1.75, -0.55, 0.68, 0.78, 0.55), ...[-1, 1].map((s) => bar(s * 0.58, 1.85, -0.05, 0.15, 0.75, 1.15, -s * 0.28))], paint);
  const head = new THREE.Group(); head.position.set(0, 3.05, -0.45); head.scale.setScalar(1.12); body.add(head);
  const part = (geos, material) => { const m = mesh(merge(geos), material, 0, 0, 0, head); m.castShadow = true; };
  const skinParts = [ball(0, 0, 0, 0.82)], whites = [], blacks = [];
  const frog = ch.kind === 'frog';
  for (const s of [-1, 1]) {
    whites.push(ball(s * 0.32, frog ? 0.68 : 0.14, frog ? 0.32 : 0.7, frog ? 0.3 : 0.2));
    blacks.push(ball(s * 0.32, frog ? 0.7 : 0.14, frog ? 0.61 : 0.88, 0.1));
    if (ch.kind === 'fox' || ch.kind === 'cat') skinParts.push(xform(new THREE.ConeGeometry(0.32, 0.72, 12), s * 0.48, 0.82, 0, 0, 0, -s * 0.3));
    if (ch.kind === 'bear') skinParts.push(ball(s * 0.6, 0.62, 0, 0.3, 0.3, 0.2));
    if (ch.kind === 'bunny') skinParts.push(bar(s * 0.3, 1.2, -0.1, 0.17, 0.95, 0, 0, -s * 0.16));
    skinParts.push(ball(s * 0.58, -1.05, 0.95, 0.19));
  }
  if (ch.kind === 'penguin') { whites.push(ball(0, -0.16, 0.42, 0.58, 0.52, 0.45)); part([xform(new THREE.ConeGeometry(0.2, 0.55, 12), 0, -0.1, 0.98, Math.PI / 2)], std(0xffa62b)); }
  if (ch.kind === 'fox' || ch.kind === 'cat' || ch.kind === 'bear') { whites.push(ball(0, -0.27, 0.6, 0.38, 0.28, 0.36)); blacks.push(ball(0, -0.15, 0.96, 0.11)); }
  part(skinParts, skin); part(whites, white); part(blacks, black);
  part([xform(new THREE.SphereGeometry(0.88, 20, 10, 0, Math.PI * 2, 0, 0.85), 0, 0.05, -0.08, -0.35)], paint);

  const flames = [-0.6, 0.6].map((x) => {
    const f = mesh(new THREE.ConeGeometry(0.3, 2, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xffb000, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }), x, 0.95, -3.45, body);
    f.rotation.x = -Math.PI / 2; f.visible = false;
    glow(f, 0xff6a00, 1.1, 0, -0.6, 0, 0.5);
    return f;
  });
  const shield = mesh(S, new THREE.MeshPhysicalMaterial({ color: 0x9be7ff, transparent: true, opacity: 0.25, roughness: 0.05, emissive: 0x2266aa, depthWrite: false }), 0, 1.6, 0, root);
  shield.scale.setScalar(3.2); shield.visible = false;
  const tag = glow(root, ch.color, 1.4, 0, 5.2, 0, 0); // coloured marker over human drivers

  return { root, tilt, body, head, wheels, steers, flames, shieldMesh: shield, tag };
}
