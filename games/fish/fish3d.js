// Fish with real shapes: tapered bodies, fins, dark speckled backs and pale bellies, and a tail that swims.
import { THREE, canvasTexture, seeded } from '../../shared/kit.js';

const LOOK = {                                   // back, flank, belly, spots
  'Brook trout': ['#2f4022', '#6f7a3c', '#f0a860', '#f6e58a'],
  'Rainbow trout': ['#37503f', '#d9808a', '#eef0ea', '#1d231c'],
  'Brown trout': ['#4a3618', '#a67a34', '#e9d9a4', '#3a1c0c'],
  Salmon: ['#23384a', '#8fa6b4', '#f2f4f4', '#141c24'],
  'Old Moses': ['#8a5a06', '#f0b01c', '#ffefb0', '#7a3a06'],
};
const skins = {};
function skin(name) {
  if (skins[name]) return skins[name];
  const [back, side, belly, spot] = LOOK[name], rnd = seeded(name.length * 7);
  return (skins[name] = canvasTexture(256, 128, (c) => {      // across: nose to tail. down: round the body, the back in the middle
    const g = c.createLinearGradient(0, 0, 0, 128);
    for (const [k, col] of [[0, belly], [0.2, side], [0.38, back], [0.62, back], [0.8, side], [1, belly]]) g.addColorStop(k, col);
    c.fillStyle = g; c.fillRect(0, 0, 256, 128);
    c.strokeStyle = 'rgba(255,255,255,.10)'; for (let x = 0; x < 256; x += 7) for (let y = (x / 7) % 2 * 4; y < 128; y += 8) { c.beginPath(); c.arc(x, y, 4, -1.2, 1.2); c.stroke(); }
    c.fillStyle = spot; for (let i = 0; i < 260; i++) { const x = 30 + rnd() * 220, y = 30 + rnd() * 68; c.globalAlpha = 0.5 + rnd() * 0.5; c.beginPath(); c.arc(x, y, 0.8 + rnd() * 2.2, 0, 7); c.fill(); }
    if (name === 'Rainbow trout') { c.globalAlpha = 0.55; c.fillStyle = '#ff5a78'; c.fillRect(20, 26, 220, 9); c.fillRect(20, 93, 220, 9); }
    c.globalAlpha = 1;
    for (const y of [24, 104]) { c.fillStyle = '#f4e7b0'; c.beginPath(); c.arc(24, y, 7, 0, 7); c.fill(); c.fillStyle = '#0a0a0a'; c.beginPath(); c.arc(24, y, 4, 0, 7); c.fill(); }
  }));
}
// The body points along +z, one unit long, centred. Girth follows a fish: blunt head, deep shoulder, narrow wrist.
function bodyGeo() {
  const N = 28, M = 18, pos = [], uv = [], idx = [], girth = (u) => Math.max(0.012, u < 0.3 ? 0.125 * Math.sqrt(1 - Math.pow(1 - u / 0.3, 2)) : 0.125 * (1 - 0.82 * Math.pow((u - 0.3) / 0.7, 1.4)));
  for (let i = 0; i <= N; i++) { const u = i / N, r = girth(u); for (let j = 0; j <= M; j++) { const a = j / M * 6.2832 + 3.14159; pos.push(Math.sin(a) * r * 0.72, Math.cos(a) * r, 0.5 - u); uv.push(u, j / M); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function fin(points) { const g = new THREE.BufferGeometry(), pos = []; for (let i = 1; i < points.length - 1; i++) pos.push(...points[0], ...points[i], ...points[i + 1]); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; }
const BODY = bodyGeo(), FINS = [
  fin([[0, 0, -0.45], [0, 0.13, -0.66], [0, 0.03, -0.58], [0, -0.03, -0.58], [0, -0.13, -0.66]]),          // tail
  fin([[0, 0.1, 0.1], [0, 0.21, -0.02], [0, 0.085, -0.14]]),                                              // back fin
  fin([[0.05, -0.04, 0.2], [0.22, -0.08, 0.04], [0.07, -0.06, 0.08]]), fin([[-0.05, -0.04, 0.2], [-0.22, -0.08, 0.04], [-0.07, -0.06, 0.08]]),
  fin([[0, -0.07, -0.18], [0, -0.14, -0.3], [0, -0.05, -0.32]]),
];
// bend the body along its length: a travelling wave, strongest at the tail
function swim(material, u) {
  material.onBeforeCompile = (s) => { s.uniforms.uPhase = u.phase; s.uniforms.uAmp = u.amp;
    s.vertexShader = 'uniform float uPhase, uAmp;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float back = clamp(0.5 - position.z, 0.0, 1.2);
      transformed.x += sin(uPhase - back * 5.0) * back * back * uAmp;`); };
  return material;
}
export function fishModel(name) {
  const u = { phase: { value: 0 }, amp: { value: 0.1 } }, g = new THREE.Group(), [back, side] = LOOK[name];
  const body = swim(new THREE.MeshStandardMaterial({ map: skin(name), roughness: 0.35, metalness: 0.25, emissive: name === 'Old Moses' ? '#4a3000' : '#000000' }), u);
  const fins = swim(new THREE.MeshStandardMaterial({ color: name === 'Old Moses' ? '#e8a018' : side, roughness: 0.6, side: THREE.DoubleSide }), u);
  const b = new THREE.Mesh(BODY, body); g.add(b); for (const f of FINS) g.add(new THREE.Mesh(f, fins));
  g.traverse((o) => (o.frustumCulled = false));
  return { g, u, dispose() { body.dispose(); fins.dispose(); } };
}
export const fishLength = (lb) => 0.75 + 0.62 * Math.cbrt(lb);             // a little larger than life, to be seen across a room
