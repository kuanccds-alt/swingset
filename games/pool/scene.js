// The look of the game: textures drawn in code, the table, the cue, the room and the lights.
import * as THREE from 'three';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

// ---- textures ----
function canvas(w, h, draw, { repeat, color = true } = {}) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(...repeat);
  t.anisotropy = 8;
  return t;
}
const rand = (a, b) => a + Math.random() * (b - a);

function speckle(g, w, h, count, size, light, dark) {
  for (let i = 0; i < count; i++) {
    g.fillStyle = Math.random() < 0.5 ? light : dark;
    g.fillRect(rand(0, w), rand(0, h), size, size);
  }
}

function feltDraw(base) {
  return (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    g.lineWidth = 1; // the weave: fine threads both ways
    for (let i = 0; i < w; i += 3) {
      g.strokeStyle = i % 6 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.06)';
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.moveTo(0, i); g.lineTo(w, i); g.stroke();
    }
    speckle(g, w, h, 9000, 1.6, 'rgba(190,255,220,.09)', 'rgba(0,20,10,.13)');
  };
}

// Grain running along the canvas' x axis (or y when `upright`).
function woodDraw(base, dark, light, upright = false) {
  return (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    if (upright) { g.translate(w, 0); g.rotate(Math.PI / 2); [w, h] = [h, w]; }
    for (let i = 0; i < 150; i++) {
      const y = rand(0, h), amp = rand(1, 7), phase = rand(0, 6), k = Math.round(rand(1, 3)) * Math.PI * 2 / w;
      g.strokeStyle = Math.random() < 0.65 ? dark : light;
      g.globalAlpha = rand(0.12, 0.55); g.lineWidth = rand(0.6, 3.2);
      g.beginPath();
      for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x * k + phase) * amp + Math.sin(x * k * 3) * amp * 0.25);
      g.stroke();
    }
    g.globalAlpha = 1;
    speckle(g, w, h, 2500, 1.5, 'rgba(255,220,170,.08)', 'rgba(30,10,0,.2)');
  };
}

const leatherDraw = (g, w, h) => {
  g.fillStyle = '#3b2416'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1800; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,.28)' : 'rgba(255,205,160,.09)';
    g.beginPath(); g.arc(rand(0, w), rand(0, h), rand(1, 3.5), 0, 7); g.fill();
  }
};

const std = o => new THREE.MeshStandardMaterial(o);
const shadowed = (m, cast = true) => { m.castShadow = cast; m.receiveShadow = true; return m; };

// ---- renderer, lights and room ----
export function setUp(renderer, scene) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.42;
  scene.background = new THREE.Color('#100c0a');

  scene.add(new THREE.HemisphereLight('#ffe9cc', '#1c120a', 0.45));
  const key = new THREE.DirectionalLight('#fff1da', 1.25);
  key.position.set(0.35, 2.4, 0.45);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 5;
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.004;
  Object.assign(key.shadow.camera, { left: -1.7, right: 1.7, top: 1.2, bottom: -1.2, near: 1, far: 4 });
  scene.add(key);
  for (const x of [-0.55, 0.55]) { // the warm pools of light under the lamp
    const bulb = new THREE.PointLight('#ffd9a0', 0.75, 4, 2);
    bulb.position.set(x, 0.95, 0);
    scene.add(bulb);
  }

  buildRoom(scene);
  return buildLamp(scene);
}

function buildRoom(scene) {
  const planks = canvas(1024, 1024, (g, w, h) => {
    const n = 8, ph = h / n;
    for (let i = 0; i < n; i++) {
      const piece = document.createElement('canvas'); piece.width = w; piece.height = ph;
      woodDraw(['#4a2e1a', '#553620', '#412816'][i % 3], '#1d0f06', '#8a5a30')(piece.getContext('2d'), w, ph);
      g.drawImage(piece, 0, i * ph);
      g.fillStyle = '#160c05'; g.fillRect(0, i * ph, w, 3); g.fillRect((i * 397) % w, i * ph, 3, ph);
    }
  }, { repeat: [5, 5] });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), std({ map: planks, roughness: 0.55 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.82; floor.receiveShadow = true;
  scene.add(floor);

  const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.4), std({ roughness: 1, map: canvas(768, 512, (g, w, h) => {
    g.fillStyle = '#4c1618'; g.fillRect(0, 0, w, h);
    for (const [inset, c, lw] of [[14, '#b8904f', 10], [34, '#1e2440', 22], [56, '#b8904f', 4]]) {
      g.strokeStyle = c; g.lineWidth = lw; g.strokeRect(inset, inset, w - 2 * inset, h - 2 * inset);
    }
    speckle(g, w, h, 12000, 2, 'rgba(255,220,180,.07)', 'rgba(0,0,0,.18)');
  }) }));
  rug.rotation.x = -Math.PI / 2; rug.position.y = -0.815; rug.receiveShadow = true;
  scene.add(rug);

  // wallpaper above, wooden panelling below
  const wall = canvas(512, 512, (g, w, h) => {
    g.fillStyle = '#23352c'; g.fillRect(0, 0, w, h * 0.66);
    for (let x = 0; x < w; x += 32) { g.fillStyle = 'rgba(255,230,180,.05)'; g.fillRect(x, 0, 12, h * 0.66); }
    g.fillStyle = '#3a2214'; g.fillRect(0, h * 0.66, w, h * 0.34);
    g.strokeStyle = '#1e1008'; g.lineWidth = 6;
    for (let x = 0; x < w; x += 128) g.strokeRect(x + 14, h * 0.71, 100, h * 0.24);
    g.fillStyle = '#6a4526'; g.fillRect(0, h * 0.645, w, 14);
    speckle(g, w, h, 5000, 1.5, 'rgba(255,255,255,.04)', 'rgba(0,0,0,.14)');
  }, { repeat: [6, 1] });
  const room = new THREE.Mesh(new THREE.BoxGeometry(10, 3.6, 10), std({ map: wall, roughness: 0.95, side: THREE.BackSide }));
  room.position.y = -0.82 + 1.8;
  const hidden = new THREE.MeshBasicMaterial({ visible: false });
  room.material = [room.material, room.material, hidden, hidden, room.material, room.material];
  scene.add(room);
}

// The hanging lamp. Returned so it can be hidden when the camera looks down through it.
function buildLamp(scene) {
  const lamp = new THREE.Group();
  const brass = std({ color: '#b08a45', metalness: 1, roughness: 0.3 });
  const rod = (w, h, d, x, y, z, material = brass) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    m.position.set(x, y, z); lamp.add(m);
  };
  rod(1.3, 0.025, 0.025, 0, 1.2, 0);
  for (const x of [-0.55, 0, 0.55]) {
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.17, 0.13, 32, 1, true),
      std({ color: '#14402c', roughness: 0.25, metalness: 0.2, side: THREE.DoubleSide, emissive: '#06130c' }));
    shade.position.set(x, 1.11, 0);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff0c8' }));
    bulb.position.set(x, 1.07, 0);
    lamp.add(shade, bulb);
  }
  for (const x of [-0.5, 0.5]) rod(0.008, 0.8, 0.008, x, 1.6, 0);
  scene.add(lamp);
  return lamp;
}

// ---- the table ----
export function buildTable(scene, T) {
  const { w, h, cw, pockets, cushions } = T;
  const OUT = 0.14;                 // wooden rail reaches this far past the nose line
  const RAIL_TOP = 0.052;
  const V = (x, y) => new THREE.Vector2(x - w / 2, -(y - h / 2)); // table plan -> shape plane
  const add = (geo, material, y = 0, cast = false) => {
    const m = shadowed(new THREE.Mesh(geo, material), cast);
    m.position.y = y; scene.add(m); return m;
  };
  const flat = (shape, segments = 24) => new THREE.ShapeGeometry(shape, segments).rotateX(-Math.PI / 2);
  // A slab whose outline stays exactly as given, with rounded top and bottom edges.
  const slab = (shape, bottom, top, bevel) => new THREE.ExtrudeGeometry(shape, {
    depth: top - bottom - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel,
    bevelOffset: -bevel, bevelSegments: 3, curveSegments: 24,
  }).rotateX(-Math.PI / 2).translate(0, bottom + bevel, 0);

  // felt, with real holes
  const feltMap = canvas(512, 512, feltDraw('#10794b'), { repeat: [3.2, 3.2] });
  const felt = std({ map: feltMap, bumpMap: feltMap, bumpScale: 0.6, roughness: 0.96, envMapIntensity: 0.35 });
  const bed = new THREE.Shape([V(-OUT, -OUT), V(w + OUT, -OUT), V(w + OUT, h + OUT), V(-OUT, h + OUT)]);
  for (const p of pockets) {
    const hole = new THREE.Path(), at = V(p.x, p.y);
    hole.absarc(at.x, at.y, p.r, 0, Math.PI * 2, true);
    bed.holes.push(hole);
  }
  add(flat(bed, 48), felt);

  // spots and the head string
  const chalk = new THREE.MeshBasicMaterial({ color: '#cfe8d8', transparent: true, opacity: 0.35 });
  const line = new THREE.Mesh(new THREE.PlaneGeometry(0.004, h), chalk);
  line.rotation.x = -Math.PI / 2; line.position.set(-w / 4, 0.0006, 0); scene.add(line);
  for (const x of [-w / 4, w * 0.22]) {
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.008, 20), chalk);
    dot.rotation.x = -Math.PI / 2; dot.position.set(x, 0.0008, 0); scene.add(dot);
  }

  // cushions: the same outlines the balls bounce off
  const cushionMap = canvas(512, 512, feltDraw('#0d6a41'), { repeat: [6, 6] });
  const rubber = std({ map: cushionMap, bumpMap: cushionMap, bumpScale: 0.5, roughness: 0.92, envMapIntensity: 0.35 });
  for (const outline of cushions) add(slab(new THREE.Shape(outline.map(([x, y]) => V(x, y))), 0, 0.04, 0.007), rubber, 0, true);

  // the pocket edge of the rail: an arc round each hole
  const holeR = i => pockets[i].r + 0.004;
  const arc = (i, from, to) => { // table angles in degrees, y pointing down the plan
    const p = pockets[i], out = [];
    for (let k = 0; k <= 24; k++) {
      const a = (from + (to - from) * k / 24) * Math.PI / 180;
      out.push([p.x + Math.cos(a) * holeR(i), p.y + Math.sin(a) * holeR(i)]);
    }
    return out;
  };
  const deg = (i, x, y) => Math.atan2(y - pockets[i].y, x - pockets[i].x) * 180 / Math.PI;
  const cornerArc = i => {
    const p = pockets[i], left = p.x < w / 2, top = p.y < h / 2;
    const ex = left ? -cw : w + cw, ey = top ? -cw : h + cw;
    const reach = (off) => Math.sqrt(holeR(i) ** 2 - off ** 2);
    const onX = [ex, p.y + (top ? 1 : -1) * reach(ex - p.x)];   // where the arc meets the short edge
    const onY = [p.x + (left ? 1 : -1) * reach(ey - p.y), ey];  // and the long edge
    const a = deg(i, ...onX), b = deg(i, ...onY), mid = deg(i, p.x + (left ? -1 : 1), p.y + (top ? -1 : 1));
    // sweep from a to b through the outward direction
    const norm = v => ((v % 360) + 360) % 360;
    const sweep = norm(mid - a) < norm(b - a) ? norm(b - a) : norm(b - a) - 360;
    return { pts: arc(i, a, a + sweep), from: a, sweep };
  };
  const sideArc = i => {
    const p = pockets[i], top = p.y < h / 2, ey = top ? -cw : h + cw;
    const half = Math.sqrt(holeR(i) ** 2 - (ey - p.y) ** 2);
    const a = deg(i, p.x - half, ey), b = deg(i, p.x + half, ey);
    const norm = v => ((v % 360) + 360) % 360;
    const sweep = top ? norm(b - a) : -norm(a - b);
    return { pts: arc(i, a, a + sweep), from: a, sweep };
  };
  const tl = cornerArc(0), tm = sideArc(1), tr = cornerArc(2), bl = cornerArc(3), bm = sideArc(4), br = cornerArc(5);
  const rev = a => [...a].reverse();
  // clockwise round the plan: corner arcs run from their short edge to their long edge
  const inner = [...tl.pts, ...tm.pts, ...rev(tr.pts), ...br.pts, ...rev(bm.pts), ...rev(bl.pts)];

  const railMap = canvas(1024, 256, woodDraw('#5b2c14', '#1f0c04', '#a4602c'), { repeat: [1.4, 5] });
  const lacquer = new THREE.MeshPhysicalMaterial({ map: railMap, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.28 });
  const rounded = (x0, y0, x1, y1, r) => {
    const s = new THREE.Shape(), a = V(x0, y0), b = V(x1, y1);
    s.moveTo(a.x + r, a.y);
    s.lineTo(b.x - r, a.y); s.quadraticCurveTo(b.x, a.y, b.x, a.y - r);
    s.lineTo(b.x, b.y + r); s.quadraticCurveTo(b.x, b.y, b.x - r, b.y);
    s.lineTo(a.x + r, b.y); s.quadraticCurveTo(a.x, b.y, a.x, b.y + r);
    s.lineTo(a.x, a.y - r); s.quadraticCurveTo(a.x, a.y, a.x + r, a.y);
    return s;
  };
  const rails = rounded(-OUT, -OUT, w + OUT, h + OUT, 0.06);
  rails.holes.push(new THREE.Path(inner.map(([x, y]) => V(x, y))));
  add(slab(rails, -0.03, RAIL_TOP, 0.009), lacquer, 0, true);

  // pockets: leather lining, a dark well, and a stitched lip along the rail
  const leatherMap = canvas(256, 256, leatherDraw, { repeat: [4, 1] });
  const leather = std({ map: leatherMap, bumpMap: leatherMap, bumpScale: 2, roughness: 0.7, side: THREE.DoubleSide, envMapIntensity: 0.3 });
  const wellMap = canvas(64, 256, (g, cw2, ch) => {
    const fade = g.createLinearGradient(0, 0, 0, ch);
    fade.addColorStop(0, '#3a2417'); fade.addColorStop(0.45, '#120a06'); fade.addColorStop(1, '#000');
    g.fillStyle = fade; g.fillRect(0, 0, cw2, ch);
    speckle(g, cw2, ch * 0.5, 500, 2, 'rgba(255,200,150,.08)', 'rgba(0,0,0,.3)');
  });
  const well = new THREE.MeshBasicMaterial({ map: wellMap, side: THREE.BackSide });
  const black = new THREE.MeshBasicMaterial({ color: '#000' });
  [tl, tm, tr, bl, bm, br].forEach((a, i) => {
    const p = pockets[i], x = p.x - w / 2, z = p.y - h / 2;
    const tube = add(new THREE.CylinderGeometry(p.r, p.r * 0.86, 0.13, 40, 1, true), well, -0.065);
    tube.position.x = x; tube.position.z = z; tube.receiveShadow = false;
    const floor = add(new THREE.CircleGeometry(p.r * 0.86, 32).rotateX(-Math.PI / 2), black, -0.129);
    floor.position.x = x; floor.position.z = z;
    // table angle a (from +x towards +z) is cylinder angle 90 - a
    const from = (90 - Math.max(a.from, a.from + a.sweep)) * Math.PI / 180, length = Math.abs(a.sweep) * Math.PI / 180;
    const wall = add(new THREE.CylinderGeometry(p.r + 0.0035, p.r + 0.0035, RAIL_TOP, 40, 1, true, from, length), leather, RAIL_TOP / 2);
    wall.position.x = x; wall.position.z = z;
    const lip = new THREE.CatmullRomCurve3(a.pts.map(([px, py]) => new THREE.Vector3(px - w / 2, RAIL_TOP, py - h / 2)));
    add(new THREE.TubeGeometry(lip, 48, 0.0085, 10), leather, 0, true);
  });

  // metal caps over the pocket corners of the rail
  const steel = std({ color: '#a9adb5', metalness: 1, roughness: 0.42, envMapIntensity: 0.8 });
  const cap = points => add(slab(new THREE.Shape(points.map(([x, y]) => V(x, y))), RAIL_TOP - 0.004, RAIL_TOP + 0.005, 0.003), steel, 0, true);
  const curve = (pts, grow, i) => pts.map(([x, y]) => { // push an arc outwards a touch, clear of the lip
    const p = pockets[i], d = Math.hypot(x - p.x, y - p.y);
    return [p.x + (x - p.x) * (d + grow) / d, p.y + (y - p.y) * (d + grow) / d];
  });
  const far = OUT - 0.004, reach = 0.115;
  for (const [i, a] of [[0, tl], [2, tr], [3, bl], [5, br]]) {
    const p = pockets[i], sx = p.x < w / 2 ? -1 : 1, sy = p.y < h / 2 ? -1 : 1;
    const cx = sx < 0 ? 0 : w, cy = sy < 0 ? 0 : h;
    cap([
      ...curve(a.pts, 0.008, i),
      [cx - sx * reach, cy + sy * (cw + 0.004)], [cx - sx * reach, cy + sy * far],
      [cx + sx * (far - 0.05), cy + sy * far], [cx + sx * far, cy + sy * (far - 0.05)],
      [cx + sx * far, cy - sy * reach], [cx + sx * (cw + 0.004), cy - sy * reach],
    ]);
  }
  for (const [i, a] of [[1, tm], [4, bm]]) {
    const sy = pockets[i].y < h / 2 ? -1 : 1, edge = sy < 0 ? 0 : h;
    cap([
      ...curve(a.pts, 0.008, i),
      [w / 2 + 0.11, edge + sy * (cw + 0.004)], [w / 2 + 0.11, edge + sy * far],
      [w / 2 - 0.11, edge + sy * far], [w / 2 - 0.11, edge + sy * (cw + 0.004)],
    ]);
  }

  // diamond sights
  const pearl = new THREE.MeshPhysicalMaterial({ color: '#f4efe2', roughness: 0.15, metalness: 0.25, clearcoat: 1, iridescence: 0.6 });
  const sight = (x, y, alongX) => {
    const gem = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.002, 4), pearl);
    gem.scale.set(alongX ? 0.6 : 1, 1, alongX ? 1 : 0.6);
    gem.position.set(x - w / 2, RAIL_TOP + 0.0004, y - h / 2); scene.add(gem);
  };
  const mid = (cw + OUT) / 2;
  for (const k of [1, 2, 3, 5, 6, 7]) { sight(w * k / 8, -mid, true); sight(w * k / 8, h + mid, true); }
  for (const k of [1, 2, 3]) { sight(-mid, h * k / 4, false); sight(w + mid, h * k / 4, false); }

  // apron boards, trim and turned legs
  const apronMap = canvas(1024, 256, woodDraw('#4a220f', '#180903', '#8c4f24'), { repeat: [1, 1] });
  const apron = new THREE.MeshPhysicalMaterial({ map: apronMap, roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.25 });
  const box = (bw, bh, bd, x, y, z, material = apron) => {
    const m = add(new THREE.BoxGeometry(bw, bh, bd), material, y, true); m.position.x = x; m.position.z = z; return m;
  };
  const brass = std({ color: '#b48d48', metalness: 1, roughness: 0.32 });
  const fx = w / 2 + OUT - 0.028, fz = h / 2 + OUT - 0.028;
  for (const s of [-1, 1]) {
    box(2 * fx, 0.15, 0.035, 0, -0.105, s * fz);
    box(0.035, 0.15, 2 * fz, s * fx, -0.105, 0);
    box(2 * fx + 0.04, 0.008, 0.04, 0, -0.17, s * fz, brass);
    box(0.04, 0.008, 2 * fz + 0.04, s * fx, -0.17, 0, brass);
  }
  const profile = [[0.001, 0], [0.048, 0], [0.052, 0.03], [0.036, 0.055], [0.05, 0.085], [0.038, 0.11], [0.045, 0.16],
    [0.068, 0.34], [0.074, 0.42], [0.05, 0.47], [0.064, 0.49], [0.05, 0.51], [0.075, 0.54], [0.08, 0.56], [0.001, 0.56]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const turned = new THREE.LatheGeometry(profile, 32);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (fx - 0.09), z = sz * (fz - 0.06);
    const leg = add(turned, apron, -0.815, true); leg.position.x = x; leg.position.z = z;
    box(0.16, 0.085, 0.16, x, -0.215, z);
  }
}

// ---- the cue ----
// Points along -x from the tip, which sits at x = 0.
export function buildCue() {
  const cue = new THREE.Group();
  const gloss = o => new THREE.MeshPhysicalMaterial({ roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.12, ...o });
  let at = 0;
  const part = (len, front, back, material) => {
    const m = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(front, back, len, 32, 1), material));
    m.rotation.z = -Math.PI / 2; m.position.x = -(at + len / 2); at += len; cue.add(m);
  };
  const ring = (r, material, len = 0.004) => part(len, r, r, material);

  const chalk = std({ color: '#2f6fd0', roughness: 1 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), chalk);
  dome.rotation.z = -Math.PI / 2; dome.scale.y = 0.55; dome.position.x = -0.0034; cue.add(dome);
  at = 0.0034;
  part(0.008, 0.0062, 0.0063, std({ color: '#3c6aa8', roughness: 0.85 }));
  part(0.026, 0.0064, 0.0067, gloss({ color: '#f4f0e4' }));                       // ferrule

  // maple shaft: long straight grain
  const maple = canvas(128, 1024, woodDraw('#e2bd85', '#a8773f', '#f7dfae', true));
  part(0.68, 0.0067, 0.0105, gloss({ map: maple }));

  const brass = std({ color: '#d0a95c', metalness: 1, roughness: 0.22 });
  const ivory = gloss({ color: '#efe6d0' }), ebony = gloss({ color: '#120b08' });
  ring(0.0108, brass); ring(0.0108, ebony, 0.008); ring(0.0108, ivory, 0.003); ring(0.0108, brass);

  // forearm: dark wood with four long points inlaid, aiming at the tip
  const points = (g, w, h) => {
    woodDraw('#4a1d10', '#140604', '#83391c', true)(g, w, h);
    g.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 0; i < 4; i++) {
      const cx = (i + 0.5) * w / 4;
      for (const [half, tall, c] of [[28, 0.86, '#f0e3c2'], [21, 0.76, '#111'], [14, 0.68, '#e8c27a'], [6, 0.5, '#1f4f9a']]) {
        g.fillStyle = c; g.beginPath(); g.moveTo(cx - half, h); g.lineTo(cx, h * (1 - tall)); g.lineTo(cx + half, h); g.fill();
      }
    }
  };
  part(0.31, 0.0108, 0.0128, gloss({ map: canvas(256, 1024, points) }));
  ring(0.0131, brass); ring(0.0131, ivory, 0.006); ring(0.0131, brass);

  // wrapped linen grip
  const linen = canvas(128, 1024, (g, w, h) => {
    g.fillStyle = '#1b1a1c'; g.fillRect(0, 0, w, h);
    for (let y = -w; y < h; y += 7) {
      g.strokeStyle = 'rgba(235,228,215,.34)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 14); g.stroke();
    }
    speckle(g, w, h, 5000, 2, 'rgba(255,255,255,.28)', 'rgba(0,0,0,.5)');
  });
  part(0.27, 0.0132, 0.0141, std({ map: linen, bumpMap: linen, bumpScale: 3, roughness: 0.95 }));
  ring(0.0143, brass); ring(0.0143, ivory, 0.006); ring(0.0143, brass);

  // butt sleeve: diamonds of pearl in ebony
  const sleeve = canvas(512, 256, (g, w, h) => {
    g.fillStyle = '#170d09'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) {
      const cx = (i + 0.5) * w / 6;
      for (const [k, c] of [[1, '#d0a95c'], [0.75, '#f0ead8'], [0.35, '#1f4f9a']]) {
        g.fillStyle = c; g.beginPath();
        g.moveTo(cx, h / 2 - 95 * k); g.lineTo(cx + 26 * k, h / 2); g.lineTo(cx, h / 2 + 95 * k); g.lineTo(cx - 26 * k, h / 2); g.fill();
      }
    }
  });
  part(0.11, 0.0143, 0.0148, gloss({ map: sleeve }));
  ring(0.0151, brass);
  part(0.018, 0.015, 0.0135, std({ color: '#0d0d0d', roughness: 0.9 }));          // rubber bumper
  return cue;
}
