// Three holes, drawn from the same shapes the ball rolls on. x is right of the tee line, d is distance from the tee (metres).
import { THREE, mesh, mat, canvasTexture, seeded } from '../../shared/kit.js';
import { clock, groundMaterial, grass, leaves, water, light } from './scenery.js';
export const HOLES = [
  { name: 'The Handshake', par: 4, path: [[0, 26], [0, 170], [26, 250], [40, 296]], width: 36, cup: [42, 303], green: [40, 300, 15, 13], slope: [-0.012, -0.012],
    bunkers: [[62, 290, 8, 10], [18, 292, 7, 6], [-24, 205, 9, 13]], water: [], wind: [1.5, 0], clear: 30 },
  { name: 'Carry On', par: 3, path: [[0, 118], [2, 130]], width: 26, cup: [-4, 136], green: [0, 134, 17, 12], slope: [0.016, -0.008],
    bunkers: [[-25, 134, 7, 9], [20, 146, 8, 5]], water: [[4, 70, 27, 15]], wind: [-2.5, 1], clear: 34 },
  { name: 'The Long Way Home', par: 5, path: [[0, 26], [6, 150], [0, 235], [-34, 330], [-52, 430]], width: 38, cup: [-56, 446], green: [-54, 443, 16, 14], slope: [0.01, -0.018],
    bunkers: [[34, 218, 9, 14], [-76, 440, 7, 11], [-33, 436, 6, 9]], water: [[-14, 283, 34, 8]], wind: [2, 2.5], clear: 34 },
];
const inside = (e, x, d) => { const a = (x - e[0]) / e[2], b = (d - e[1]) / e[3]; return a * a + b * b < 1; };
function nearPath(path, x, d) {
  let best = 1e9; for (let i = 1; i < path.length; i++) { const [ax, ad] = path[i-1], [bx, bd] = path[i], vx = bx-ax, vd = bd-ad, k = Math.max(0, Math.min(1, ((x-ax)*vx + (d-ad)*vd) / (vx*vx + vd*vd))); best = Math.min(best, Math.hypot(x - ax - vx*k, d - ad - vd*k)); } return best;
}
export function buildHole(h, n) {
  const g = new THREE.Group(), rnd = seeded(77 + n * 13);
  const X0 = Math.min(...h.path.map((p) => p[0]), h.cup[0]) - 75, X1 = Math.max(...h.path.map((p) => p[0]), h.cup[0]) + 75, D0 = -40, D1 = h.cup[1] + 60, W = X1 - X0, L = D1 - D0;
  const surface = (x, d) => {
    for (const w of h.water) if (inside(w, x, d)) return 'water';
    if (inside(h.green, x, d)) return 'green';
    for (const b of h.bunkers) if (inside(b, x, d)) return 'bunker';
    if (Math.abs(x) < 4 && Math.abs(d) < 5) return 'tee';
    if (inside([h.green[0], h.green[1], h.green[2] + 4, h.green[3] + 4], x, d)) return 'fringe';
    return nearPath(h.path, x, d) < h.width / 2 ? 'fairway' : 'rough';
  };
  // Heights are for the eye: the fairway and green are level, sand is scooped out with a lip, water sits low in its
  // banks, and the ground rolls up into mounds away from the line of play.
  const smooth = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
  const radius = (e, x, d) => Math.hypot((x - e[0]) / e[2], (d - e[1]) / e[3]);
  const lumps = (x, d) => Math.sin(x * 0.071 + d * 0.033) * 0.6 + Math.sin(x * 0.029 - d * 0.057 + 2) + Math.sin(x * 0.19 + d * 0.17) * 0.18;
  const height = (x, d) => {
    let y = 0;
    for (const w of h.water) { const r = radius(w, x, d); if (r < 1.3) return -1.1 * (1 - smooth(0.86, 1.3, r)); }
    for (const b of h.bunkers) { const r = radius(b, x, d); if (r < 1.35) return r < 1 ? -0.55 * (1 - smooth(0.62, 1, r)) + 0.16 * smooth(0.75, 1, r) : 0.16 * (1 - smooth(1, 1.35, r)); }
    const off = Math.min(nearPath([[0, 0], ...h.path, h.cup], x, d) - h.width / 2, (radius(h.green, x, d) - 1) * Math.max(h.green[2], h.green[3]) - 5);
    if (off > 2) y = (lumps(x, d) + 1.1) * smooth(2, 34, off) * 1.9;
    for (const w of h.water) y *= smooth(1.3, 2.1, radius(w, x, d));
    return Math.max(-0.1, y);
  };
  const trees = [];
  for (let i = 0; i < 1400 && trees.length < 330; i++) {
    const x = X0 + rnd() * W, d = D0 + rnd() * L, off = nearPath([[0, 0], ...h.path, h.cup], x, d);
    if (off < h.clear + rnd() * 10 || h.water.some((w) => inside([w[0], w[1], w[2] + 5, w[3] + 5], x, d)) || trees.some((t) => Math.hypot(t.x - x, t.d - d) < 4.5)) continue;
    trees.push({ x, d, y: height(x, d), r: 2.2 + rnd() * 1.6, h: 8 + rnd() * 8, tall: rnd() < 0.55, hue: rnd() < 0.12 ? 0.1 : 0.24 + rnd() * 0.06 });
  }
  const pxm = Math.min(10, 4096 / L), paint = (c, w, hh) => {
    const sx = w / W, sy = hh / L, X = (x) => (x - X0) * sx, Y = (d) => hh - (d - D0) * sy;
    const oval = (e, grow = 0) => { c.beginPath(); c.ellipse(X(e[0]), Y(e[1]), (e[2] + grow) * sx, (e[3] + grow) * sy, 0, 0, 7); };
    const line = (wd, col) => { c.strokeStyle = col; c.lineWidth = wd * sx; c.lineCap = c.lineJoin = 'round'; c.beginPath(); h.path.forEach((p) => c.lineTo(X(p[0]), Y(p[1]))); c.stroke(); };
    c.fillStyle = '#3a7030'; c.fillRect(0, 0, w, hh);
    for (let i = 0; i < 5000; i++) { c.fillStyle = rnd() < 0.5 ? 'rgba(25,60,22,.10)' : 'rgba(160,190,80,.09)'; c.beginPath(); c.arc(rnd() * w, rnd() * hh, 4 + rnd() * 26, 0, 7); c.fill(); }
    line(h.width + 5, '#4f913e'); line(h.width, '#6bb04c');
    c.save(); c.globalCompositeOperation = 'source-atop'; c.restore();
    // mowing stripes, clipped to the fairway by drawing short thick dashes across it
    c.save(); c.setLineDash([9 * sy, 9 * sy]); c.lineCap = 'butt'; c.strokeStyle = 'rgba(255,255,190,.10)'; c.lineWidth = h.width * sx; c.beginPath(); h.path.forEach((p) => c.lineTo(X(p[0]), Y(p[1]))); c.stroke(); c.restore();
    c.fillStyle = '#7cc258'; c.fillRect(X(-4), Y(5), 8 * sx, 10 * sy);
    for (const b of h.bunkers) { oval(b, 1.2); c.fillStyle = '#5d9a3f'; c.fill(); oval(b, 0.3); c.fillStyle = '#b99a5c'; c.fill(); const sg = c.createRadialGradient(X(b[0]), Y(b[1]), 0, X(b[0]), Y(b[1]), Math.max(b[2], b[3]) * sx); sg.addColorStop(0, '#f6e4ab'); sg.addColorStop(1, '#dcbf78'); oval(b, -0.25); c.fillStyle = sg; c.fill(); }
    oval(h.green, 4); c.fillStyle = '#7cc258'; c.fill(); oval(h.green); c.fillStyle = '#97db70'; c.fill();
    // texture painted into the ground itself, so it still reads from the tee: blades and tufts on the grass
    const strokes = Math.min(90000, Math.round(w * hh / 55));
    for (let i = 0; i < strokes; i++) { const x = rnd() * w, y = rnd() * hh; c.strokeStyle = rnd() < 0.5 ? 'rgba(20,62,14,.30)' : 'rgba(206,232,120,.24)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + rnd() * 4 - 2, y - 2 - rnd() * 5); c.stroke(); }
    // sand: raked rings and grains
    for (const b of h.bunkers) {
      c.save(); oval(b, -0.15); c.clip();
      for (let k = 0.5; k < Math.max(b[2], b[3]); k += 0.8) { c.strokeStyle = 'rgba(140,105,50,.55)'; c.lineWidth = 0.25 * sx; c.beginPath(); c.ellipse(X(b[0] + b[2] * 0.25), Y(b[1]), k * sx, k * 0.8 * sy, 0, 0, 7); c.stroke(); c.strokeStyle = 'rgba(255,246,205,.7)'; c.beginPath(); c.ellipse(X(b[0] + b[2] * 0.25), Y(b[1]) + 0.25 * sy, k * sx, k * 0.8 * sy, 0, 0, 7); c.stroke(); }
      for (let i = 0; i < 2600; i++) { c.fillStyle = ['rgba(120,90,45,.5)', 'rgba(255,250,220,.7)', 'rgba(185,150,85,.6)'][i % 3]; c.fillRect(X(b[0] + (rnd() * 2 - 1) * b[2]), Y(b[1] + (rnd() * 2 - 1) * b[3]), 1 + rnd() * 2, 1 + rnd() * 2); }
      c.restore();
    }
    for (const wt of h.water) { oval(wt, 2.6); c.fillStyle = '#8a7448'; c.fill(); oval(wt, 0.6); c.fillStyle = '#5c5134'; c.fill(); oval(wt, -0.5); c.fillStyle = '#1d4a4c'; c.fill(); }
  };
  const tex = canvasTexture(Math.round(W * pxm), Math.round(L * pxm), paint);
  // a second, simple painting that says what each patch is made of, so it gets the right grain
  const maskTex = canvasTexture(Math.round(W * pxm / 4), Math.round(L * pxm / 4), (c, w, hh) => {
    const sx = w / W, sy = hh / L, X = (x) => (x - X0) * sx, Y = (d) => hh - (d - D0) * sy;
    const oval = (e, col, grow = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(X(e[0]), Y(e[1]), (e[2] + grow) * sx, (e[3] + grow) * sy, 0, 0, 7); c.fill(); };
    c.fillStyle = '#0000ff'; c.fillRect(0, 0, w, hh); c.strokeStyle = '#000000'; c.lineWidth = h.width * sx; c.lineCap = c.lineJoin = 'round'; c.beginPath(); h.path.forEach((p) => c.lineTo(X(p[0]), Y(p[1]))); c.stroke();
    oval(h.green, '#000000', 4); oval(h.green, '#00ff00'); for (const b of h.bunkers) oval(b, '#ff0000'); for (const wt of h.water) oval(wt, '#ff0000', 2);
  });
  maskTex.colorSpace = THREE.NoColorSpace;
  const skin = groundMaterial(tex, maskTex, X0, D0, W, L), geo = new THREE.PlaneGeometry(W, L, Math.round(W / 1.2), Math.round(L / 1.2)), at = geo.attributes.position;
  const mx = (X0 + X1) / 2, md = (D0 + D1) / 2;
  for (let i = 0; i < at.count; i++) at.setZ(i, height(mx + at.getX(i), md + at.getY(i)));
  geo.computeVertexNormals();
  const ground = mesh(geo, skin.material, mx, 0, -md, g, false); ground.rotation.x = -Math.PI / 2;
  const meadow = canvasTexture(256, 256, (c) => { c.fillStyle = '#3a6c30'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 3500; i++) { c.fillStyle = ['#2c5524', '#4b8238', '#5c8f3c', '#35632a'][i % 4]; c.beginPath(); c.ellipse(rnd() * 256, rnd() * 256, 1 + rnd() * 4, 1 + rnd() * 2, rnd() * 3, 0, 7); c.fill(); } }, [90, 90]);
  const far = mesh(new THREE.CircleGeometry(1000, 40), new THREE.MeshStandardMaterial({ map: meadow, roughness: 1 }), 0, -2.5, -200, g, false); far.rotation.x = -Math.PI / 2;
  for (const w of h.water) { const m = mesh(new THREE.CircleGeometry(1, 72), water(), w[0], -0.38, -w[1], g, false); m.scale.set(w[2] * 1.12, w[3] * 1.12, 1); m.rotation.x = -Math.PI / 2; m.receiveShadow = false; }
  // grass: thick in the rough and round the banks, short tufts on the tee and fairway edges
  const spots = [], tuft = (x, d, s) => { const k = surface(x, d); if (k === 'green' || k === 'bunker' || k === 'water' || k === 'fringe') return; spots.push({ x, d, y: height(x, d), s: k === 'rough' ? s : s * 0.22 }); };
  const line = [[0, -8], ...h.path, h.cup];
  for (let i = 1; i < line.length; i++) { const [ax, ad] = line[i - 1], [bx, bd] = line[i], len = Math.hypot(bx - ax, bd - ad) || 1, nx = (bd - ad) / len, nd = -(bx - ax) / len;
    for (let n2 = 0; n2 < len * 70; n2++) { const k = rnd(), side = rnd() < 0.5 ? -1 : 1, off = h.width / 2 - 1 + Math.pow(rnd(), 1.5) * 30; tuft(ax + (bx - ax) * k + nx * off * side, ad + (bd - ad) * k + nd * off * side, 0.13 + rnd() * 0.19); } }
  for (let i = 0; i < 2600; i++) tuft((rnd() - 0.5) * 26, rnd() * 34 - 8, 0.2 + rnd() * 0.2);
  for (const w of h.water) for (let i = 0; i < 900; i++) { const a = rnd() * 6.283, r = 1.14 + rnd() * 0.22, x = w[0] + Math.cos(a) * w[2] * r, d = w[1] + Math.sin(a) * w[3] * r; spots.push({ x, d, y: height(x, d) - 0.05, s: 0.2 + rnd() * 0.3 }); }
  for (const b of h.bunkers) for (let i = 0; i < 260; i++) { const a = rnd() * 6.283, x = b[0] + Math.cos(a) * b[2] * 1.12, d = b[1] + Math.sin(a) * b[3] * 1.12; tuft(x, d, 0.18 + rnd() * 0.12); }
  const blades = grass(spots, rnd); g.add(blades);
  // trees: a dark heart for shade, then leaves around it
  const dm = new THREE.Object3D(), kinds = [trees.filter((t) => t.tall), trees.filter((t) => !t.tall)];
  const inst = (geo2, list, set) => { const im = new THREE.InstancedMesh(geo2, new THREE.MeshStandardMaterial({ color: '#fff', roughness: 1, flatShading: true }), list.length); im.castShadow = true; im.receiveShadow = true; list.forEach((t, i) => { set(t); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); im.setColorAt(i, new THREE.Color().setHSL(t.hue, 0.45, 0.17 + rnd() * 0.07)); }); g.add(im); };
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.36, 1, 7), mat('#5d4430'), trees.length); trees.forEach((t, i) => { dm.position.set(t.x, t.y + t.h * 0.25, -t.d); dm.scale.set(1, t.h * 0.55, 1); dm.updateMatrix(); trunk.setMatrixAt(i, dm.matrix); }); trunk.castShadow = true; g.add(trunk);
  for (const [k, w] of [[0.45, 0.72], [0.68, 0.52], [0.88, 0.3]]) inst(new THREE.ConeGeometry(1, 1, 8), kinds[0], (t) => { dm.position.set(t.x, t.y + t.h * k, -t.d); dm.scale.set(t.r * w, t.h * 0.4, t.r * w); });
  inst(new THREE.IcosahedronGeometry(1, 1), kinds[1], (t) => { dm.position.set(t.x, t.y + t.h * 0.66, -t.d); dm.scale.set(t.r * 0.72, t.h * 0.18, t.r * 0.72); });
  const crown = leaves(trees, rnd); g.add(crown.mesh);
  const sun = light(trees.filter((t) => nearPath(h.path, t.x, t.d) < h.clear + 22), rnd); g.add(sun.group);
  // hills behind, dappled with woods
  const wooded = canvasTexture(256, 256, (c) => { c.fillStyle = '#5c8f6a'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 1500; i++) { c.fillStyle = ['#3f6e4d', '#6fa37a', '#4a7c58', '#7fae80'][i % 4]; c.beginPath(); c.arc(rnd() * 256, rnd() * 256, 1.5 + rnd() * 4, 0, 7); c.fill(); } }, [5, 3]);
  for (let i = 0; i < 16; i++) { const a = -Math.PI * (0.02 + i / 15 * 0.96), m = mesh(new THREE.SphereGeometry(1, 20, 10), new THREE.MeshStandardMaterial({ map: wooded, color: i % 2 ? '#c4e6cc' : '#a8d4b4', roughness: 1 }), Math.cos(a) * 620, -20, Math.sin(a) * 620 - 150, g, false); m.scale.set(170 + rnd() * 90, 45 + rnd() * 60, 90); }
  // flag and cup
  const [cx, cd] = h.cup, hole = mesh(new THREE.CircleGeometry(0.075, 28), new THREE.MeshBasicMaterial({ color: '#0a140a' }), cx, 0.012, -cd, g, false); hole.rotation.x = -Math.PI / 2;
  const rim = mesh(new THREE.RingGeometry(0.075, 0.09, 28), new THREE.MeshBasicMaterial({ color: '#ffffff' }), cx, 0.012, -cd, g, false); rim.rotation.x = -Math.PI / 2;
  const flag = new THREE.Group(); flag.position.set(cx, 0, -cd); g.add(flag);
  mesh(new THREE.CylinderGeometry(0.013, 0.013, 2.3, 8), '#ffffff', 0, 1.15, 0, flag);
  const cloth = mesh(new THREE.PlaneGeometry(0.75, 0.46, 8, 1), new THREE.MeshStandardMaterial({ color: '#ff5a36', side: THREE.DoubleSide }), 0.38, 2.05, 0, flag);
  for (const x of [-2.4, 2.4]) mesh(new THREE.SphereGeometry(0.09, 12, 8), '#ffffff', x, 0.09, 0, g);
  // slope arrows on the green, pointing the way a putt will drift
  const arrows = new THREE.Group(), am = new THREE.MeshBasicMaterial({ color: '#2f6f2b', transparent: true, opacity: 0.5 }), ang = Math.atan2(h.slope[0], h.slope[1]);
  const shape = new THREE.Shape([[0, 0.32], [0.16, -0.1], [0, 0], [-0.16, -0.1]].map((p) => new THREE.Vector2(...p)));
  for (let x = -h.green[2]; x <= h.green[2]; x += 3) for (let d = -h.green[3]; d <= h.green[3]; d += 3) if (inside([0, 0, h.green[2] - 1, h.green[3] - 1], x, d)) { const m = mesh(new THREE.ShapeGeometry(shape), am, h.green[0] + x, 0.008, -(h.green[1] + d), arrows, false); m.rotation.set(-Math.PI / 2, 0, -ang); }
  g.add(arrows);
  // the map in the corner reuses the painting
  function drawMap(cv) { const ch = 620, cw = Math.round(ch * W / L); cv.width = cw; cv.height = ch; return { X: (x) => (x - X0) / W * cw, Y: (z) => ch - (-z - D0) / L * ch, img: tex.image, cw, ch }; }
  const tree = (p) => { for (const t of trees) if (p[1] < t.h && p[1] > 0.3 && Math.abs(p[0] - t.x) < t.r && Math.hypot(p[0] - t.x, -p[2] - t.d) < (p[1] < t.h * 0.28 ? 0.4 : t.r * 0.62)) return t; return null; };
  return { group: g, surface, height, tree, update(t, eye) { clock.value = t; sun.update(t, eye); }, slope: h.slope, cup: h.cup, wind: [h.wind[0], -h.wind[1]], flag, cloth, arrows, drawMap, dispose() { tex.dispose(); maskTex.dispose(); skin.dispose(); crown.tex.dispose(); sun.tex.dispose(); meadow.dispose(); wooded.dispose(); g.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); } };
}
