import { THREE, $, el, stage, mesh, mat, pin, canvasTexture, connect, slots, color, nameOf, flash, sound, clamp, ease, seeded } from '../../shared/kit.js';
import { River, Rival, ROUND, RISE } from './river.js';
import { fishModel, fishLength } from './fish3d.js';
import { clock, grass, leaves, light } from '../golf/scenery.js';
const S = stage({ sky: ['#3d7fb8', '#f0c48e', '#ffe6bd'], fog: ['#f3d3a4', 170, 460], sun: [-26, 30, -30], sunColor: '#ffe0ad', ambient: 1.5, sunPower: 2.3, shadow: 20, far: 800 }), { scene, camera } = S, WIDE = 64, rnd = seeded(9);

// ---- the valley ----
const waterMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, eye: { value: camera.position }, rise: { value: 0 } },
  vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position,1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
  fragmentShader: `varying vec3 w; uniform float t, rise; uniform vec3 eye;
  float h(vec2 p){ return sin(p.x*1.3+t*1.1)*.5+sin(p.x*.7-p.y*1.9+t*.8)*.5+sin(p.x*3.1+p.y*2.3-t*1.7)*.25+sin(p.x*5.7-p.y*4.1+t*2.3)*.14+sin(p.x*11.+p.y*7.+t*3.)*.06; }
  void main(){ vec2 p = w.xz*vec2(.8,1.); float e=.04, a=h(p); vec3 n = normalize(vec3((a-h(p+vec2(e,0.)))*.055/e, 1., (a-h(p+vec2(0.,e)))*.055/e));
    vec3 v = normalize(eye-w); float f = pow(1.-max(dot(n,v),0.),3.); float d = smoothstep(1.,-20.,w.z);
    vec3 c = mix(vec3(.30,.55,.42), vec3(.05,.27,.33), d); c = mix(c, vec3(.98,.80,.58), clamp(f*.7,0.,.55));
    vec3 l = normalize(vec3(-.55,.5,-.68)); float s = pow(max(dot(reflect(-l,n),v),0.),160.); c += vec3(1.,.86,.6)*s*.3; c = mix(c, c*vec3(1.15,.92,.78), rise);
    c = mix(c, vec3(.95,.83,.64), smoothstep(170.,380.,length(eye-w))); float far = smoothstep(25.,130.,length(eye-w)); gl_FragColor = vec4(c, clamp(mix(.46,.9,far) + f*.35 + s, 0., 1.));
  #include <colorspace_fragment>
  }` });
const water = new THREE.Mesh(new THREE.PlaneGeometry(560, 134), waterMat); water.rotation.x = -Math.PI / 2; water.position.set(0, 0, -65.6); scene.add(water);
// Painted, speckled textures, so nothing is a flat block of colour.
const speckle = (base, specks, repeat, size = 3) => canvasTexture(256, 256, (c) => { c.fillStyle = base; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 4200; i++) { c.fillStyle = specks[Math.floor(rnd() * specks.length)]; c.globalAlpha = 0.35 + rnd() * 0.5; c.beginPath(); c.ellipse(rnd() * 256, rnd() * 256, 0.6 + rnd() * size, 0.6 + rnd() * size * 0.7, rnd() * 3, 0, 7); c.fill(); } c.globalAlpha = 1; }, repeat);
const turfTex = speckle('#5d7f36', ['#3f5f22', '#86a748', '#6f9140', '#a39a52', '#2f4a1c'], [60, 14]), sandTex = speckle('#c3a770', ['#e3cb98', '#8f7548', '#a99366', '#6f6250'], [110, 2], 4);
const bedTex = speckle('#37544a', ['#23382f', '#6a7256', '#8a7c58', '#4a6452', '#141f1c'], [40, 10], 9);
const lumps = (x, z) => Math.sin(x * 0.11 + z * 0.07) * 0.6 + Math.sin(x * 0.047 - z * 0.13 + 1.7) + Math.sin(x * 0.31 + z * 0.29) * 0.25;
// Banks that rise and roll as they leave the water.
const rise = (z) => (z > 0 ? Math.max(0, z - 2) : Math.max(0, -z - 133));
const ground = (x, z) => { const up = rise(z); return up <= 0 ? (z > -0.2 && z < 2.2 || z < -131 && z > -133.5 ? 0.1 : -0.1) : 0.14 + Math.min(1, up / 9) * (0.55 + (lumps(x, z) + 1.6) * (z > 0 ? 0.28 : 0.9)); };
const bank = (z0, z1, material, lift = 0) => { const g = new THREE.PlaneGeometry(560, Math.abs(z1 - z0), 320, Math.max(4, Math.round(Math.abs(z1 - z0) / 1.5))), p = g.attributes.position, mid = (z0 + z1) / 2; for (let i = 0; i < p.count; i++) p.setZ(i, ground(p.getX(i), mid - p.getY(i)) + lift + (rnd() - 0.5) * 0.06); g.computeVertexNormals(); const m = mesh(g, material, 0, 0, mid, scene, false); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; };
const turf = new THREE.MeshStandardMaterial({ map: turfTex, roughness: 1 }), sand = new THREE.MeshStandardMaterial({ map: sandTex, roughness: 1 });
bank(2, 34, turf); bank(-0.3, 2, sand, 0.02); bank(-133.3, -131, sand, 0.02); bank(-300, -133.3, turf);
{ const g = new THREE.PlaneGeometry(560, 136, 140, 40), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -1.5 + lumps(p.getX(i) * 2, p.getY(i) * 2) * 0.18); g.computeVertexNormals(); const bed = mesh(g, new THREE.MeshBasicMaterial({ map: bedTex, color: '#9db8a8' }), 0, 0, -65.6, scene, false); bed.rotation.x = -Math.PI / 2; }
const rock = new THREE.MeshStandardMaterial({ map: speckle('#8b8375', ['#5c564c', '#b7ae9d', '#6f7a4a', '#45413a'], [2, 2], 6), roughness: 1, flatShading: true });
const pebble = (r) => { const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.28 * Math.sin(p.getX(i) * 13 + p.getY(i) * 7) * Math.cos(p.getZ(i) * 11); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); return g; };
for (let i = 0; i < 70; i++) { const far = i > 34, r = 0.14 + rnd() * 0.5, m = mesh(pebble(r), rock, (rnd() - 0.5) * 76, 0.08, far ? -132 + rnd() * 1.6 : -0.1 + rnd() * 1.8, scene); m.scale.y = 0.6; m.rotation.y = rnd() * 6; }
{ const spots = [];                                        // tufts along both banks, taller at the water's edge
  for (let i = 0; i < 7000; i++) { const x = (rnd() - 0.5) * 120, z = 1.6 + Math.pow(rnd(), 1.4) * 20; if (z < 5 && Math.abs(x) < 13 && rnd() < 0.85) continue; spots.push({ x, d: -z, y: ground(x, z) - 0.04, s: (z < 5 && Math.abs(x) > 12 ? 0.55 : 0.2) + rnd() * 0.3 }); }
  for (let i = 0; i < 2600; i++) { const x = (rnd() - 0.5) * 240, z = -133 - rnd() * 9; spots.push({ x, d: -z, y: ground(x, z), s: 0.5 + rnd() * 0.7 }); }
  scene.add(grass(spots, rnd)); }
{ const trees = [];
  for (let i = 0; i < 230; i++) { const x = (rnd() - 0.5) * 340, z = -138 - rnd() * 52; trees.push({ x, d: -z, y: ground(x, z), r: 2 + rnd() * 1.6, h: 6 + rnd() * 8, tall: rnd() < 0.55, hue: rnd() < 0.18 ? 0.09 : 0.24 + rnd() * 0.08 }); }
  for (let i = 0; i < 60; i++) { const side = i % 2 ? 1 : -1, x = side * (36 + rnd() * 30), z = i < 30 ? 3 + rnd() * 20 : -136 - rnd() * 8; trees.push({ x, d: -z, y: ground(x, z), r: 2.2 + rnd() * 1.4, h: 7 + rnd() * 7, tall: rnd() < 0.4, hue: 0.24 + rnd() * 0.08 }); }
  const bark = mat('#5b4231'), trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.36, 1, 7), bark, trees.length), core = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: '#fff', roughness: 1, flatShading: true }), trees.length), dm = new THREE.Object3D();
  trees.forEach((t, i) => { dm.position.set(t.x, t.y + t.h * 0.25, -t.d); dm.scale.set(1, t.h * 0.55, 1); dm.updateMatrix(); trunk.setMatrixAt(i, dm.matrix); dm.position.y = t.y + t.h * (t.tall ? 0.55 : 0.66); dm.scale.set(t.r * (t.tall ? 0.45 : 0.7), t.h * (t.tall ? 0.34 : 0.18), t.r * (t.tall ? 0.45 : 0.7)); dm.updateMatrix(); core.setMatrixAt(i, dm.matrix); core.setColorAt(i, new THREE.Color().setHSL(t.hue, 0.45, 0.19)); });
  scene.add(trunk, core, leaves(trees, rnd).mesh); }
// wooded points reach into the river from both sides, so there is grass and leaves close enough to see
{ const trees = [], spots = [], hump = new THREE.SphereGeometry(1, 48, 16, 0, 6.2832, 0, 1.5708), p = hump.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.13 * Math.sin(x * 9 + z * 4) * Math.cos(z * 11 - x * 3); p.setXYZ(i, x * k, y * k, z * k); } hump.computeVertexNormals();
  for (const [x, z, rx, rz, hy] of [[-46, -28, 11, 14, 2.2], [47, -46, 12, 18, 2.6], [-50, -88, 14, 20, 3], [52, -104, 15, 16, 3]]) {
    const m = mesh(hump, turf, x, -0.3, z, scene, false); m.scale.set(rx, hy, rz); m.receiveShadow = true;
    const top = (dx, dz) => -0.3 + hy * Math.sqrt(Math.max(0, 1 - (dx / rx) ** 2 - (dz / rz) ** 2));
    for (let i = 0; i < 16; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 0.72, dx = Math.cos(a) * r * rx, dz = Math.sin(a) * r * rz; trees.push({ x: x + dx, d: -(z + dz), y: top(dx, dz) - 0.2, r: 1.5 + rnd() * 1.3, h: 4 + rnd() * 5, tall: rnd() < 0.4, hue: rnd() < 0.15 ? 0.09 : 0.24 + rnd() * 0.08 }); }
    for (let i = 0; i < 750; i++) { const a = rnd() * 6.283, r = 0.5 + rnd() * 0.5, dx = Math.cos(a) * r * rx, dz = Math.sin(a) * r * rz; spots.push({ x: x + dx, d: -(z + dz), y: top(dx, dz) - 0.08, s: 0.35 + rnd() * 0.55 }); }
    for (let i = 0; i < 9; i++) { const a = rnd() * 6.283, s2 = 0.3 + rnd() * 0.8, r2 = mesh(pebble(s2), rock, x + Math.cos(a) * rx * 1.02, 0, z + Math.sin(a) * rz * 1.02, scene); r2.scale.y = 0.6; }
  }
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.3, 1, 7), mat('#5b4231'), trees.length), dm = new THREE.Object3D();
  trees.forEach((t, i) => { dm.position.set(t.x, t.y + t.h * 0.27, -t.d); dm.scale.set(1, t.h * 0.58, 1); dm.updateMatrix(); trunk.setMatrixAt(i, dm.matrix); });
  scene.add(trunk, leaves(trees, rnd).mesh, grass(spots, rnd)); }
const shafts = light([], rnd); scene.add(shafts.group);
for (let i = 0; i < 9; i++) { const m = mesh(new THREE.ConeGeometry(34 + rnd() * 18, 26 + rnd() * 26, 6), new THREE.MeshStandardMaterial({ color: ['#7b8fa0', '#8b97a3', '#6f879a'][i % 3], flatShading: true, fog: true }), -300 + i * 75 + rnd() * 10, 14, -270 - rnd() * 30, scene, false); m.rotation.y = rnd() * 6; }

// ---- distance floats, so you can see how far you got and what lives there ----
const marks = [[10, 'Small'], [35, 'Medium'], [60, 'Big'], [90, 'Huge']].map(([d, name]) => {
  for (const x of [-24, 24]) { const b = mesh(new THREE.SphereGeometry(0.32 + d * 0.006, 14, 10), '#e8502e', x, 0.14, -d, scene, false); mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 6), '#fff6ec', 0, 0.4, 0, b); }
  const n = el('div', 'mark', `${d} m \u00b7 ${name}`); $('calls').append(n); return { n, at: new THREE.Vector3(-24, 0.9 + d * 0.01, -d) };
});

// ---- the fish that live here ----
const fishes = new Map();
function fishMesh(f) { const m = fishModel(f.old ? 'Old Moses' : f.kind.name); m.g.scale.setScalar(fishLength(f.lb) * (f.old ? 1.2 : 1)); m.depth = 0.3; scene.add(m.g); return m; }
const ringG = new THREE.RingGeometry(0.86, 1, 36), fx = [];
function ripple(x, d, size = 1, n = 2) { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.04, -d); scene.add(m); fx.push({ m, t: -i * 0.22, life: 1.1, f: (k) => { m.scale.setScalar(0.1 + k * size); m.material.opacity = k < 0 ? 0 : 0.75 * (1 - k); } }); } }
function drops(x, d, n) { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), new THREE.MeshBasicMaterial({ color: '#eefcff' })), a = rnd() * 6.3, s = 0.4 + rnd() * 1.6, u = 2 + rnd() * 3; scene.add(m); fx.push({ m, t: 0, life: 0.8, f: (k) => { const t = k * 0.8; m.position.set(x + Math.cos(a) * s * t, Math.max(0, u * t - 5 * t * t), -d + Math.sin(a) * s * t); } }); } }
const show = (f, len) => { const m = fishModel(f.old ? 'Old Moses' : f.kind.name); m.g.scale.setScalar(len); scene.add(m.g); return m; };
// landed: it flies in a flapping arc to the angler's hand
function leap(f, a) { const m = show(f, fishLength(f.lb) * 1.1), x0 = f.x, z0 = -f.d; fx.push({ m: m.g, t: 0, life: 1.3, f: (k) => { m.g.position.set(x0 + (a.x + 0.7 - x0) * k, 0.2 + Math.sin(k * 3.14) * 1.9 + k * 0.7, z0 + (0.9 - z0) * k); m.g.rotation.set(Math.sin(k * 9) * 0.3, 1.57, Math.sin(k * 14) * 0.5 - k); m.u.phase.value = k * 40; m.u.amp.value = 0.25; }, end() { m.dispose(); } }); }
function jump(x, d, f) { const m = show(f, fishLength(f.lb) * 1.15); drops(x, d, 16); ripple(x, d, 2.2, 2); fx.push({ m: m.g, t: 0, life: 1.1, f: (k) => { m.g.position.set(x + (k - 0.5) * 1.5, Math.sin(k * 3.14) * 2.4 - 0.2, -d); m.g.rotation.set((k - 0.5) * 2.4, 1.57, Math.sin(k * 25) * 0.4); m.u.phase.value = k * 45; m.u.amp.value = 0.3; }, end() { drops(x, d, 10); m.dispose(); } }); }

// ---- anglers ----
const T1 = new THREE.Vector3(), T2 = new THREE.Vector3(), ROD = 2.75, NODES = 24;
class Angler {
  constructor(s, npc) {
    this.s = s; this.npc = npc; this.c = npc ? '#8a8f98' : color(s); this.name = npc ? 'Gus (computer)' : nameOf(s); this.a = 15; this.side = 0; this.sa = 15; this.ss = 0; this.line = 7; this.note = ''; this.noteT = 0; this.big = ''; this.bigT = 0; this.fly = null; this.strokes = 0;
    const g = (this.g = new THREE.Group()), cl = mat(this.c), wader = mat('#4d5a3f'); mesh(new THREE.CapsuleGeometry(0.19, 0.42, 6, 14), cl, 0, 1.12, 0, g); mesh(new THREE.SphereGeometry(0.135, 18, 14), '#e2ad86', 0, 1.62, 0, g); mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.03, 20), '#c9b07a', 0, 1.7, 0, g); mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.13, 18), '#c9b07a', 0, 1.77, 0, g); for (const x of [-0.1, 0.1]) mesh(new THREE.CapsuleGeometry(0.095, 0.6, 4, 10), wader, x, 0.44, 0, g); scene.add(g);
    this.rod = new THREE.Group(); mesh(new THREE.CylinderGeometry(0.008, 0.022, ROD, 8), '#2b1a10', 0, ROD / 2, 0, this.rod); mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.07, 16), '#d8b04a', 0, -0.05, 0.07, this.rod).rotation.z = 1.57; this.arm = mesh(new THREE.CapsuleGeometry(0.055, 0.42, 4, 8), cl, 0.3, 1.24, -0.16, g); this.arm.rotation.x = -1.1; g.add(this.rod); this.rod.position.set(0.33, 1.2, -0.4);
    this.aim = 0; this.mark = mesh(new THREE.RingGeometry(0.75, 1.1, 36), new THREE.MeshBasicMaterial({ color: this.c, transparent: true, opacity: 0.8, depthWrite: false }), 0, 0.05, 0, scene, false); this.mark.rotation.x = -Math.PI / 2; this.mark.visible = false; this.dots = Array.from({ length: 8 }, () => { const m = mesh(new THREE.CircleGeometry(0.13, 10), new THREE.MeshBasicMaterial({ color: this.c }), 0, 0, 0, scene, false); m.rotation.x = -Math.PI / 2; m.visible = false; return m; }); this.step = 1; this.p = Array.from({ length: NODES }, () => new THREE.Vector3()); this.o = this.p.map((v) => v.clone()); this.geo = new THREE.BufferGeometry(); this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NODES * 6), 3)); this.geo.setIndex(Array.from({ length: NODES - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat()); this.ln = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ color: '#fffbe0', side: THREE.DoubleSide })); this.ln.frustumCulled = false; scene.add(this.ln); this.flyM = mesh(new THREE.SphereGeometry(0.075, 12, 10), new THREE.MeshBasicMaterial({ color: this.c }), 0, 0, 0, scene, false); this.tip = new THREE.Vector3(); this.call = el('div', 'call'); $('calls').append(this.call);
    this.board = el('div', 'b panel'); this.board.style.setProperty('--c', this.c); this.top = el('div', 'top'); this.now = el('div', 'now'); this.bar = el('div', 'bar'); this.bi = el('i'); this.bar.append(this.bi); this.st = el('div', 'stones'); this.board.append(this.top, this.now, this.bar, this.st); $('boards').append(this.board);
  }
  drop() { scene.remove(this.g, this.ln, this.flyM, this.mark, ...this.dots); this.call.remove(); this.board.remove(); }
  say(t, secs = 2.5) { this.note = t; this.noteT = secs; }
  update(dt, r, time) {
    this.mark.visible = !this.npc && r.state === 'cast' && !this.shot; this.mark.position.set(r.x + Math.sin(this.aim) * 24, 0.05, -Math.cos(this.aim) * 24); this.bigT -= dt;
    this.dots.forEach((m, i) => { const l = 3 + i * 2.7; m.visible = this.mark.visible; m.position.set(r.x + Math.sin(this.aim) * l, 0.05, -Math.cos(this.aim) * l); });
    if (this.npc && r.state === 'cast') this.a = 5 + Math.sin(time * 4.2) * 34; else if (this.npc) this.a = r.state === 'fight' ? 8 : 42;
    this.sa += (this.a - this.sa) * ease(dt, 24); this.ss += ((this.npc ? r.side : this.side) - this.ss) * ease(dt, 24); const bend = r.state === 'fight' ? r.tension * 26 : 0; if (this.npc && r.state !== 'cast') this.a = r.rod;
    this.g.position.set(r.x, 0.2, 0.75); this.rod.rotation.set(-(this.sa + bend) * Math.PI / 180, 0, -this.ss * Math.PI / 180); this.g.updateMatrixWorld(); this.tip.set(0, ROD, 0).applyMatrix4(this.rod.matrixWorld);
    const P = this.p, O = this.o, tip = this.tip;
    if (this.shot) { // the line rolls out over the water
      this.shot.t += dt / this.shot.secs; const f = this.shot, k = 1 - Math.pow(1 - Math.min(1, f.t), 1.7), ex = tip.x + (f.x - tip.x) * k, ez = tip.z + (-f.d - tip.z) * k, ey = tip.y * (1 - k) + 0.05 + Math.sin(k * 3.14) * (1 + f.dist * 0.08); for (let i = 0; i < NODES; i++) { const u = i / (NODES - 1), loop = Math.sin(u * 3.14) * (1 - k) * 2.4; P[i].set(tip.x + (ex - tip.x) * u, tip.y + (ey - tip.y) * u + loop, tip.z + (ez - tip.z) * u); } this.at = P[NODES - 1]; if (f.t >= 1) { f.done(); this.shot = null; }
    } else if (r.fly || r.fish) {
      const x = r.fish ? r.fish.x : r.fly.x, d = r.fish ? r.fish.d : r.fly.d, sag = r.fish ? Math.max(0, 0.7 - r.tension) * 1.6 : 1.3; for (let i = 0; i < NODES; i++) { const u = i / (NODES - 1); P[i].set(tip.x + (x - tip.x) * u, Math.max(0.05, tip.y * (1 - u) - Math.sin(u * 3.14) * sag), tip.z + (-d - tip.z) * u); }
    } else { // false casting: a rope on the end of the rod
      const seg = this.line / (NODES - 1), n = Math.max(1, Math.round(dt * 120)), h = dt / n; for (let q = 0; q < n; q++) { for (let i = 1; i < NODES; i++) { const p = P[i], o = O[i], vx = (p.x - o.x) * 0.988, vy = (p.y - o.y) * 0.988, vz = (p.z - o.z) * 0.988; o.copy(p); p.x += vx; p.y += vy - 3.4 * h * h; p.z += vz; if (p.y < 0.06 && p.z < 0.2) { p.y = 0.06; o.x += (p.x - o.x) * 0.05; } else if (p.y < 0.3 && p.z >= 0.2) p.y = 0.3; } P[0].copy(tip); for (let k = 0; k < 7; k++) for (let i = 1; i < NODES; i++) { const a = P[i - 1], b = P[i], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz) || 1e-6, e = (l - seg) / l, w = i === 1 ? 1 : 0.5; b.x -= dx * e * w; b.y -= dy * e * w; b.z -= dz * e * w; if (i > 1) { a.x += dx * e * 0.5; a.y += dy * e * 0.5; a.z += dz * e * 0.5; } } }
    }
    if (this.shot || r.fly || r.fish) for (let i = 0; i < NODES; i++) O[i].copy(P[i]);
    for (let i = 0; i < NODES; i++) { // a thin ribbon that always faces the camera, so it reads from across a room
      const v = P[i], a = P[Math.max(0, i - 1)], b = P[Math.min(NODES - 1, i + 1)]; T1.subVectors(b, a); T2.subVectors(camera.position, v); T1.cross(T2).normalize().multiplyScalar((this.shot ? 0.0024 : 0.0017) * T2.length()); this.geo.attributes.position.setXYZ(i * 2, v.x - T1.x, v.y - T1.y, v.z - T1.z); this.geo.attributes.position.setXYZ(i * 2 + 1, v.x + T1.x, v.y + T1.y, v.z + T1.z); }
    this.geo.attributes.position.needsUpdate = true; this.flyM.position.copy(P[NODES - 1]); this.flyM.visible = r.state !== 'fight'; if (r.fish == null && river.fish.some((f) => f.by === this.s && f.state === 'bite')) this.flyM.position.y = -0.06 + Math.sin(time * 30) * 0.06;
    this.ln.material.color.set(r.state === 'fight' && r.tension > 0.8 ? '#ff5a36' : '#fffbe0');
    this.noteT -= dt; this.top.replaceChildren(el('span', '', this.name), el('b', '', r.lb.toFixed(1) + ' lb'));
    const run = r.state === 'fight' && (r.cue === 'left' || r.cue === 'right'), near = river.fish.some((f) => f.by === this.s);
    this.now.textContent = this.noteT > 0 ? this.note : r.state === 'fight' ? `${r.cue === 'reel' ? 'It is resting. Wind!' : r.cue === 'bow' ? 'It is jumping. Point the rod at it!' : `Running ${r.dir > 0 ? 'right' : 'left'}. Stop winding, lean ${r.cue}.`} ${Math.max(0, r.len - 3).toFixed(0)} m to go.` : r.state === 'drift' ? (near ? 'A fish is close. Keep still.' : 'Fly on the water. Twitch it gently.') : this.npc ? 'Casting' : 'Ready to cast.';
    if (run) { this.splash = (this.splash || 0) - dt; if (this.splash < 0) { this.splash = 0.35; drops(r.fish.x, r.fish.d, 3); ripple(r.fish.x, r.fish.d, 1.2, 1); } }
    this.bar.className = 'bar' + (r.state === 'fight' && r.tension > 0.7 ? ' hot' : r.state === 'fight' && r.tension > 0.4 ? ' mid' : ''); this.bi.style.setProperty('--k', r.state === 'fight' ? clamp(r.tension, 0, 1) : 0); this.st.textContent = r.stones ? `${r.stones} ${r.stones === 1 ? 'stone' : 'stones'} to throw` : '\u00a0';
    const bite = river.fish.some((f) => f.by === this.s && f.state === 'bite'); let word = '', col = '#fff', where = this.flyM.position;
    if (this.shot) { word = `${Math.round(this.shot.dist * (1 - Math.pow(1 - Math.min(1, this.shot.t), 1.7)))} m`; col = '#ffc21a'; where = this.at || tip; }
    else if (bite) { word = 'Strike!'; col = '#ffc21a'; }
    else if (r.state === 'fight' && !this.npc) { word = r.tension > 0.85 ? 'Easy!' : r.tension < 0.2 ? 'Wind!' : { reel: 'Reel!', left: '\u25c0 Lean left', right: 'Lean right \u25b6', bow: 'Bow!' }[r.cue] || ''; col = r.ok ? '#5fe08a' : run || r.cue === 'bow' || r.tension > 0.85 ? '#ff7a5c' : '#fff'; where = T1.set(r.x, 3.5, 0.75); }
    else if (this.bigT > 0) { word = this.big; col = '#ffc21a'; }
    this.call.textContent = word; this.call.style.color = col; if (word) pin(this.call, where, camera, this.shot ? 70 : -20);
    else this.call.style.visibility = 'hidden';
  }
}
// ---- match ----
let river = new River(WIDE, () => {}), phase = 'setup', men = new Map(), rival = null, risen = false;
const link = connect({
  join(s) { if (phase === 'play' && !men.has(s)) { men.set(s, new Angler(s)); river.add(s, 0); place(); } tell(s); lobby(); }, leave(s) { if (phase === 'play' && river.anglers.has(s)) river.pickUp(s); lobby(); },
  data(s, m) {
    if (m.t === 'start') { if (phase !== 'play') start(); return; } const g = men.get(s), r = river.anglers.get(s); if (phase !== 'play' || !g || !r) return;
    const n = (v, a, b) => clamp(Number.isFinite(+v) ? +v : 0, a, b);
    if (m.t === 'rod') { g.a = n(m.a, -170, 170); g.side = n(m.s, -80, 80); r.rod = g.a; r.side = g.side; r.reel = n(m.r, 0, 3); }
    else if (m.t === 'aim') { g.aim = n(m.a, -0.28, 0.28); }
    else if (m.t === 'step') g.step = n(m.n, 1, 3);
    else if (m.t === 'pickup') { if (r.fly) ripple(r.fly.x, r.fly.d, 0.8, 1); river.pickUp(s); tell(s); }
    else if (m.t === 'cast' && r.state === 'cast' && !g.shot) { const dist = n(m.dist, 4, 120), dir = n(m.dir, -0.28, 0.28), neat = n(m.neat, 0, 1); sound('whoosh', 1); g.shot = { t: 0, dist, secs: 0.9 + dist / 60, x: r.x + Math.sin(dir) * dist, d: Math.max(3, Math.cos(dir) * dist), done() { const f = river.land(s, dist, dir, neat); if (!f) return; ripple(f.x, f.d, 1.6 + dist / 20, 3); drops(f.x, f.d, 10); sound('splash', 0.4); g.big = `${dist.toFixed(0)} m!`; g.bigT = 1.8; g.say(`${dist.toFixed(0)} m cast.`, 2); tell(s); } }; }
    else if (m.t === 'strike') river.strike(s); else if (m.t === 'stone') river.stone(s);
  },
});
const G = (a) => a && men.get(a.s);
function onRiver(type, a, f, lb) {
  const g = G(a), send = (m) => a && !g.npc && link.send(a.s, m);
  if (type === 'look') { g.say('A fish has seen your fly. Keep still.'); send({ t: 'look' }); }
  if (type === 'nibble') { ripple(a.fly.x, a.fly.d, 0.6, 1); g.say('A nibble. Not yet.', 1.2); send({ t: 'nibble' }); }
  if (type === 'spooked') { ripple(f.x, f.d, 1.2, 1); g.say('You moved and it swam off.'); send({ t: 'spooked' }); }
  if (type === 'bite') { ripple(a.fly.x, a.fly.d, 1.4); sound('bite'); send({ t: 'bite' }); }
  if (type === 'missed') { g.say('Too slow. It spat the fly out.'); send({ t: 'missed' }); }
  if (type === 'early') { g.say('Too early. You pulled it away.'); send({ t: 'early' }); }
  if (type === 'hooked') { drops(f.x, f.d, 14); sound('splash'); g.say(`${f.kind.name} on!`, 1.4); if (f.old) flash('Old Moses is on', `${g.name} has him`, 2.4, g.c); tell(a.s); }
  if (type === 'cue') { if (a.cue === 'bow') { jump(f.x, f.d, f); sound('splash'); } send({ t: 'cue', cue: a.cue }); }
  if (type === 'snap' || type === 'slack') { sound('snap'); g.say(type === 'snap' ? 'The line snapped. When it runs, stop winding and lean the other way.' : 'The line went slack and it threw the hook.', 4); if (f.old) flash('Old Moses got away', f.stamina < 0.6 ? 'He is tired now. Who wants him?' : 'He is still out there', 2.6); send({ t: 'lost', why: type }); tell(a.s); }
  if (type === 'catch') { leap(f, a); drops(f.x, f.d, 20); sound('good'); g.say(`${f.kind.name}, ${f.lb.toFixed(1)} lb${river.rise ? ', counts double' : ''}`, 4); if (f.old) { flash('Old Moses', `${g.name} landed the legend, ${lb.toFixed(0)} lb`, 3.5, '#ffc21a'); sound('gold'); sound('cheer'); } else if (f.lb > 5) flash(`${f.lb.toFixed(1)} lb`, `${f.kind.name} for ${g.name}`, 1.8, g.c); send({ t: 'caught', name: f.kind.name, lb: lb.toFixed(1) }); tell(a.s); }
  if (type === 'moses') { flash('Old Moses', 'The 22 lb gold trout is in the river', 3, '#ffc21a'); sound('gold'); }
  if (type === 'nostone') send({ t: 'nostone' });
  if (type === 'npccast') { const r = a; ripple(r.fly.x, r.fly.d, 1); }
  if (type === 'stone') { const b = f, tg = b.fish || b.fly, m = mesh(new THREE.DodecahedronGeometry(0.16), rock, 0, 0, 0, scene), x1 = tg.x, d1 = tg.d; fx.push({ m, t: 0, life: 0.8, f: (k) => m.position.set(a.x + (x1 - a.x) * k, 1.6 * (1 - k) + Math.sin(k * 3.14) * 3, -d1 * k), end() { drops(x1, d1, 26); ripple(x1, d1, 4, 3); sound('splash'); } }); G(b).say(`${g.name} threw a stone at your fish!`, 3); if (!G(b).npc) link.send(b.s, { t: 'stoned', by: g.name }); tell(a.s); }
}
function place() { const all = [...men.values()], n = all.length, gap = n > 2 ? 5 : 6; all.forEach((g, i) => { river.anglers.get(g.s).x = (i - (n - 1) / 2) * gap; }); }
function start() {
  if (!slots().length) return; men.forEach((g) => g.drop()); men = new Map(); fishes.forEach((f) => { scene.remove(f.g); f.dispose(); }); fishes.clear(); river = new River(WIDE, onRiver); slots().forEach((s) => { men.set(s, new Angler(s)); river.add(s, 0); }); rival = null; if (men.size === 1) { men.set(9, new Angler(9, true)); river.add(9, 0); rival = new Rival(river, 9); } place(); men.forEach((g) => { const x = river.anglers.get(g.s).x; g.p.forEach((v, i) => { v.set(x + 0.3, 2.5, -i * 0.3); g.o[i].copy(v); }); });
  phase = 'play'; risen = false; $('setup').hidden = true; $('clock').hidden = $('boards').hidden = false; flash('Lines in', 'Heaviest total in three minutes wins', 2.4); sound('ready'); slots().forEach(tell);
}
function lobby() { if (phase === 'setup') $('go').textContent = slots().length ? (slots().length === 1 ? 'Fish against the computer' : `Start with ${slots().length} players`) : 'Waiting for a phone to join'; }
$('go').onclick = start;
const winner = () => [...river.anglers.values()].sort((a, b) => b.lb - a.lb)[0];
function tell(s) { const r = river.anglers.get(s); link.send(s, { t: 'state', phase, at: r ? r.state : 'cast', stones: r ? r.stones : 0, title: phase === 'over' ? (winner().s === s && winner().lb > 0 ? 'You win' : `${r ? r.lb.toFixed(1) : 0} lb`) : 'Fly fishing' }); }
function over() { phase = 'over'; const w = winner(), g = G(w); if (men.size > 1 && !g.npc && w.lb > 0) link.win([w.s]); $('clock').hidden = true; sound('win'); sound('cheer'); flash(w.lb > 0 ? `${g.name} wins` : 'Nobody caught a thing', w.lb > 0 ? `${w.lb.toFixed(1)} lb from ${w.caught} fish, best ${w.big.toFixed(1)} lb` : '', 6, g.c); $('setup').hidden = false; $('go').textContent = 'Fish again'; slots().forEach(tell); }

let beat = 0, coached = '';
const steps = ['Hold the button', 'Swing the phone back', 'Flick it forward'];
function coach(humans) {
  const rows = humans.map((g) => {
    const r = river.anglers.get(g.s), bite = river.fish.some((f) => f.by === g.s && f.state === 'bite');
    const text = g.shot ? 'Flying...' : bite ? 'TAP YOUR PHONE!' : r.state === 'drift' ? (river.fish.some((f) => f.by === g.s) ? 'Keep still...' : 'Twitch gently and wait') : r.state === 'fight' ? { reel: 'Circle your thumb to wind it in', left: '\u25c0 Stop winding, tip LEFT', right: 'Stop winding, tip RIGHT \u25b6', bow: 'Point your phone at the screen' }[r.cue] || '' : '';
    return { g, text, step: text ? 0 : g.step };
  });
  const key = rows.map((x) => x.g.s + x.text + x.step).join('|'); if (key === coached) return; coached = key;
  $('coach').replaceChildren(...rows.map((x) => { const row = el('div', 'row'); row.style.setProperty('--c', x.g.c); if (rows.length > 1) row.append(el('b', 'who', x.g.name)); if (x.text) row.append(el('span', 'say', x.text)); else steps.forEach((t, i) => row.append(el('span', i + 1 === x.step ? 'step on' : 'step', `${i + 1}. ${t}`))); return row; }));
}
const want = new THREE.Vector3(), look = new THREE.Vector3(0, 0, -9), wl = new THREE.Vector3();
camera.position.set(0, 4.6, 9);
S.run((dt, time) => {
  waterMat.uniforms.t.value = time; waterMat.uniforms.rise.value += ((phase === 'play' && river.rise ? 1 : 0) - waterMat.uniforms.rise.value) * ease(dt, 0.6);
  if (phase === 'play') { for (let left = dt; left > 0; left -= 1 / 60) { const h = Math.min(left, 1 / 60); river.step(h); if (rival) rival.step(h); } const s = Math.max(0, Math.ceil(river.left)); $('clock').replaceChildren(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, el('small', '', river.rise ? 'Evening rise: every fish counts double' : river.moses ? 'Old Moses is in the river' : '')); if (river.rise && !risen) { risen = true; flash('Evening rise', 'Every fish counts double', 2.8, '#ffc21a'); sound('gold'); } if (river.left <= 0) over(); }
  else if (phase === 'setup') for (const f of river.fish) river.swim(f, dt);
  clock.value = time; shafts.update(time, [0, 0, -4]);
  for (const f of river.fish) {
    let m = fishes.get(f.id); if (!m) fishes.set(f.id, (m = fishMesh(f)));
    const near = f.state === 'bite' || f.state === 'nibble' || f.state === 'fight'; m.depth += ((near ? 0.1 : f.state === 'approach' || f.state === 'inspect' ? 0.18 : 0.34) - m.depth) * ease(dt, 3);
    m.g.position.set(f.x, -m.depth, -f.d); m.g.rotation.set(0, Math.PI - f.h, Math.sin(time * 1.3 + f.id) * 0.06);
    m.u.phase.value += dt * (4 + f.v * 6 + (f.state === 'fight' ? 9 : 0)); m.u.amp.value = 0.09 + Math.min(0.2, f.v * 0.05) + (f.state === 'fight' ? 0.08 : 0);
  }
  for (const [id, m] of fishes) if (!river.fish.some((f) => f.id === id)) { scene.remove(m.g); m.dispose(); fishes.delete(id); }
  men.forEach((g) => g.update(dt, river.anglers.get(g.s), time));
  for (let i = fx.length - 1; i >= 0; i--) { const e = fx[i]; e.t += dt; const k = e.t / e.life; if (k >= 1) { scene.remove(e.m); if (e.end) e.end(); fx.splice(i, 1); } else e.f(k); }
  const n = men.size, humans = [...men.values()].filter((g) => !g.npc), solo = humans.length === 1 ? humans[0] : null;
  let far = 0, fast = 2; for (const g of humans) { const r = river.anglers.get(g.s); if (phase === 'play') far = Math.max(far, g.shot ? g.shot.d * Math.min(1, g.shot.t) : r.fish ? r.fish.d : r.fly ? r.fly.d : 0); }
  want.set(phase === 'setup' ? -3 : 0, 5.4 + n * 0.25 + far * 0.08, Math.max(10, 8.5 + (n * 5) / camera.aspect * 0.9)); wl.set(0, phase === 'play' ? -1.1 : 0.2, phase === 'play' ? -10 - far * 0.45 : -12);
  if (phase === 'play' && solo) {
    const r = river.anglers.get(solo.s);
    if (solo.shot && solo.at) { const p = solo.at; want.set(p.x * 0.8, p.y + 3.5, p.z + 12); wl.set(p.x, 0.4, p.z - 6); fast = 5; }
    else if (r.state === 'drift') { want.set(r.fly.x * 0.8, 6, -r.fly.d + 14); wl.set(r.fly.x, 0, -r.fly.d); }
    else if (r.state === 'fight' && r.fish.d > 30) { want.set(r.fish.x * 0.8, 6.5, -r.fish.d + 18); wl.set(r.fish.x, 0, -r.fish.d); fast = 3; }
  }
  camera.position.lerp(want, ease(dt, fast)); look.lerp(wl, ease(dt, fast + 0.5)); camera.lookAt(look);
  for (const m of marks) pin(m.n, m.at, camera);
  coach(phase === 'play' ? humans : []);
  if (phase === 'play' && (beat += dt) > 0.2) { beat = 0; for (const g of humans) { const r = river.anglers.get(g.s); if (r.state === 'fight') link.send(g.s, { t: 'fight', m: Math.max(0, Math.round(r.len - 3)), T: Math.round(r.tension * 100) / 100, ok: r.ok }, true); } }
});
lobby();
window.fishTest = { get state() { return { phase, left: river.left, a: [...river.anglers.values()].map((a) => ({ s: a.s, x: a.x, st: a.state, lb: a.lb, len: a.len, cue: a.cue, side: a.side, reel: a.reel, dir: a.dir, T: a.tension, fly: a.fly })) }; }, get river() { return river; } };
