// Three holes, drawn from the same shapes the ball rolls on. x is right of the tee line, d is distance from the tee (metres).
import { THREE, mesh, mat, canvasTexture, seeded } from '../../shared/kit.js';
export const HOLES = [
  { name: 'The Handshake', par: 4, path: [[0, 26], [0, 170], [26, 250], [40, 296]], width: 36, cup: [42, 303], green: [40, 300, 15, 13], slope: [-0.012, -0.012],
    bunkers: [[62, 290, 8, 10], [18, 292, 7, 6], [-24, 205, 9, 13]], water: [], wind: [1.5, 0], clear: 30 },
  { name: 'Carry On', par: 3, path: [[0, 118], [2, 130]], width: 26, cup: [-4, 136], green: [0, 134, 17, 12], slope: [0.016, -0.008],
    bunkers: [[-25, 134, 7, 9], [20, 146, 8, 5]], water: [[2, 72, 46, 32]], wind: [-2.5, 1], clear: 34 },
  { name: 'The Long Way Home', par: 5, path: [[0, 26], [6, 150], [0, 235], [-34, 330], [-52, 430]], width: 38, cup: [-56, 446], green: [-54, 443, 16, 14], slope: [0.01, -0.018],
    bunkers: [[34, 218, 9, 14], [-76, 440, 7, 11], [-33, 436, 6, 9]], water: [[-10, 283, 60, 11]], wind: [2, 2.5], clear: 34 },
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
  const trees = [];
  for (let i = 0; i < 1400 && trees.length < 330; i++) {
    const x = X0 + rnd() * W, d = D0 + rnd() * L, off = nearPath([[0, 0], ...h.path, h.cup], x, d);
    if (off < h.clear + rnd() * 10 || h.water.some((w) => inside([w[0], w[1], w[2] + 5, w[3] + 5], x, d)) || trees.some((t) => Math.hypot(t.x - x, t.d - d) < 4.5)) continue;
    trees.push({ x, d, r: 2.2 + rnd() * 1.6, h: 8 + rnd() * 8, tall: rnd() < 0.55 });
  }
  const pxm = Math.min(10, 4096 / L), paint = (c, w, hh) => {
    const sx = w / W, sy = hh / L, X = (x) => (x - X0) * sx, Y = (d) => hh - (d - D0) * sy;
    const oval = (e, grow = 0) => { c.beginPath(); c.ellipse(X(e[0]), Y(e[1]), (e[2] + grow) * sx, (e[3] + grow) * sy, 0, 0, 7); };
    const line = (wd, col) => { c.strokeStyle = col; c.lineWidth = wd * sx; c.lineCap = c.lineJoin = 'round'; c.beginPath(); h.path.forEach((p) => c.lineTo(X(p[0]), Y(p[1]))); c.stroke(); };
    c.fillStyle = '#3f7a35'; c.fillRect(0, 0, w, hh);
    for (let i = 0; i < 5000; i++) { c.fillStyle = rnd() < 0.5 ? 'rgba(25,60,22,.10)' : 'rgba(160,190,80,.09)'; c.beginPath(); c.arc(rnd() * w, rnd() * hh, 4 + rnd() * 26, 0, 7); c.fill(); }
    line(h.width + 5, '#4f913e'); line(h.width, '#6bb04c');
    c.save(); c.globalCompositeOperation = 'source-atop'; c.restore();
    // mowing stripes, clipped to the fairway by drawing short thick dashes across it
    c.save(); c.setLineDash([9 * sy, 9 * sy]); c.lineCap = 'butt'; c.strokeStyle = 'rgba(255,255,190,.10)'; c.lineWidth = h.width * sx; c.beginPath(); h.path.forEach((p) => c.lineTo(X(p[0]), Y(p[1]))); c.stroke(); c.restore();
    c.fillStyle = '#7cc258'; c.fillRect(X(-4), Y(5), 8 * sx, 10 * sy);
    for (const b of h.bunkers) { oval(b, 1); c.fillStyle = '#4a8a3a'; c.fill(); oval(b); c.fillStyle = '#ecd9a0'; c.fill(); }
    oval(h.green, 4); c.fillStyle = '#7cc258'; c.fill(); oval(h.green); c.fillStyle = '#97db70'; c.fill();
    for (const wt of h.water) { oval(wt, 1.6); c.fillStyle = '#c9b57a'; c.fill(); oval(wt); c.fillStyle = '#1f7fb0'; c.fill(); }
  };
  const tex = canvasTexture(Math.round(W * pxm), Math.round(L * pxm), paint);
  const ground = mesh(new THREE.PlaneGeometry(W, L), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }), (X0 + X1) / 2, 0, -(D0 + D1) / 2, g, false); ground.rotation.x = -Math.PI / 2;
  // fine grass grain, so the turf holds up when the camera is close
  const grain = canvasTexture(256, 256, (c) => { for (let i = 0; i < 9000; i++) { const v = rnd() < 0.5; c.strokeStyle = v ? 'rgba(10,40,10,.35)' : 'rgba(235,255,170,.28)'; const x = rnd() * 256, y = rnd() * 256; c.beginPath(); c.moveTo(x, y); c.lineTo(x + rnd() * 3 - 1.5, y - 3 - rnd() * 4); c.stroke(); } }, [W / 1.6, L / 1.6]);
  const over = mesh(new THREE.PlaneGeometry(W, L), new THREE.MeshStandardMaterial({ map: grain, transparent: true, opacity: 0.5, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), ground.position.x, 0.002, ground.position.z, g, false); over.rotation.x = -Math.PI / 2;
  const far = mesh(new THREE.CircleGeometry(1000, 40), '#4d8240', 0, -0.4, -200, g, false); far.rotation.x = -Math.PI / 2;
  for (const w of h.water) { const m = mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshStandardMaterial({ color: '#2b93c4', roughness: 0.12, metalness: 0.35 }), w[0], 0.03, -w[1], g, false); m.scale.set(w[2], w[3], 1); m.rotation.x = -Math.PI / 2; }
  // trees
  const dm = new THREE.Object3D(), kinds = [trees.filter((t) => t.tall), trees.filter((t) => !t.tall)];
  const inst = (geo, m, list, set) => { const im = new THREE.InstancedMesh(geo, m, list.length); im.castShadow = true; im.receiveShadow = true; list.forEach((t, i) => { set(t); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); im.setColorAt(i, new THREE.Color().setHSL(0.27 + rnd() * 0.07, 0.42, 0.24 + rnd() * 0.12)); }); g.add(im); };
  const bark = mat('#5d4430'), white = () => new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.95, flatShading: true });
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.34, 1, 6), bark, trees.length); trees.forEach((t, i) => { dm.position.set(t.x, t.h * 0.2, -t.d); dm.scale.set(1, t.h * 0.42, 1); dm.updateMatrix(); trunk.setMatrixAt(i, dm.matrix); }); trunk.castShadow = true; g.add(trunk);
  for (const [k, w] of [[0.42, 1], [0.66, 0.74], [0.86, 0.46]]) inst(new THREE.ConeGeometry(1, 1, 8), white(), kinds[0], (t) => { dm.position.set(t.x, t.h * k, -t.d); dm.scale.set(t.r * w, t.h * 0.42, t.r * w); });
  for (const [k, w, ox] of [[0.6, 1.15, 0], [0.8, 0.8, 0.5]]) inst(new THREE.IcosahedronGeometry(1, 1), white(), kinds[1], (t) => { dm.position.set(t.x + ox, t.h * k, -t.d + ox); dm.scale.set(t.r * w, t.h * 0.27, t.r * w); });
  // hills behind
  for (let i = 0; i < 16; i++) { const a = -Math.PI * (0.02 + i / 15 * 0.96), m = mesh(new THREE.SphereGeometry(1, 20, 10), new THREE.MeshStandardMaterial({ color: i % 2 ? '#5c8f6a' : '#4c7f5c', roughness: 1 }), Math.cos(a) * 620, -20, Math.sin(a) * 620 - 150, g, false); m.scale.set(170 + rnd() * 90, 45 + rnd() * 60, 90); }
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
  return { group: g, surface, tree, slope: h.slope, cup: h.cup, wind: [h.wind[0], -h.wind[1]], flag, cloth, arrows, drawMap, dispose() { tex.dispose(); grain.dispose(); } };
}
