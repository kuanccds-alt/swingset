// Lanes across the lake, arrow crystals, each player's bending blade, and what flies off when one is cut.
import * as THREE from '../../vendor/three.module.min.js';
import { bloom } from './bloom.js';
import { ANGLE, COLORS } from './songs.js';
import { scenery } from './scenery.js';
export const SPEED = 17;                                    // metres a second a crystal flies
const HIT_Y = 1.55, GAP = 2.7, LONG = 1.3;
const glowColor = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
const basic = (hex, k = 1, extra) => new THREE.MeshBasicMaterial({ color: glowColor(hex, k), ...extra });
const add = (hex, k, opacity) => basic(hex, k, { transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

export function makeView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1); renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const fx = bloom(renderer), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(52, 1, 0.1, 400);
  const world = scenery(scene);

  // ---- the arrow crystals ----
  const hex = (r) => { const s = new THREE.Shape(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); return s; };
  const bodyGeo = new THREE.ExtrudeGeometry(hex(0.62), { depth: 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 });
  const rimShape = hex(0.72); rimShape.holes.push(hex(0.63)); const rimGeo = new THREE.ShapeGeometry(rimShape);
  const arrow = new THREE.Shape(); [[0.46, 0], [0.02, 0.42], [0.02, 0.17], [-0.42, 0.17], [-0.42, -0.17], [0.02, -0.17], [0.02, -0.42]].forEach(([x, y], i) => arrow[i ? 'lineTo' : 'moveTo'](x, y)); arrow.closePath();
  const arrowGeo = new THREE.ShapeGeometry(arrow);
  const bodyMat = COLORS.map((c) => basic(c, 0.3, { transparent: true, opacity: 0.4, depthWrite: false })), rimMat = COLORS.map((c) => basic(c, 1.1)), white = basic('#ffffff', 0.9, { transparent: true, opacity: 0.92 });
  function crystal(d) {
    const g = new THREE.Group(), body = new THREE.Mesh(bodyGeo, bodyMat[d]), rim = new THREE.Mesh(rimGeo, rimMat[d]), ar = new THREE.Mesh(arrowGeo, white);
    body.position.z = -0.16; rim.position.z = 0.07; ar.position.z = 0.09; ar.rotation.z = ANGLE[d]; g.add(body, rim, ar); scene.add(g); return g;
  }

  // ---- lanes ----
  let lanes = [], aside = 0;
  function setLanes(players) {                              // players: [{ color }]
    lanes.forEach((l) => { scene.remove(l.root, l.blade); l.notes.forEach((m) => scene.remove(m)); });
    lanes = players.map((p, i) => {
      const x = (i - (players.length - 1) / 2) * GAP, root = new THREE.Group(); root.position.x = x; scene.add(root);
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 60), add(p.color, 0.45, 0.09)); strip.rotation.x = -Math.PI / 2; strip.position.set(0, 0.02, -28); root.add(strip);
      const rails = [];
      for (const s of [-0.97, 0.97]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 60), basic(p.color, 1.25)); rail.position.set(s, 0.04, -28); root.add(rail); rails.push(rail); }
      const ringShape = hex(0.88); ringShape.holes.push(hex(0.8));
      const ring = new THREE.Mesh(new THREE.ShapeGeometry(ringShape), add('#ffffff', 0.8, 0.4)); ring.position.set(0, HIT_Y, -0.02); root.add(ring);
      // the blade: a hot white core inside a soft coloured sheath, pointing wherever the phone points
      const blade = new THREE.Group(); blade.position.set(x, 0.55, 1.1); scene.add(blade);
      const tube = (r, mat) => { const g = new THREE.CylinderGeometry(r * 0.7, r, LONG, 12, 24, true); g.translate(0, LONG / 2 + 0.12, 0); const m = new THREE.Mesh(g, mat); m.userData.rest = g.attributes.position.array.slice(); m.frustumCulled = false; return m; };
      const core = tube(0.032, basic('#ffffff', 1.5)), sheath = tube(0.078, add(p.color, 2, 0.5));
      const tipCap = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), basic('#ffffff', 1.5)); tipCap.position.y = LONG + 0.12;
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 0.1), basic(p.color, 1.3)); guard.position.y = 0.08;
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.28, 10), basic('#2a2150')); grip.position.y = -0.08;
      blade.add(core, sheath, tipCap, guard, grip);
      const want = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0, 0)); blade.quaternion.copy(want);
      return { x, root, ring, blade, want, color: p.color, notes: new Map(), pulse: 0, bad: 0, strip, rails, tubes: [core, sheath], tipCap, tip: new THREE.Vector3(0, 1, 0).applyQuaternion(want), bend: new THREE.Vector2(), sway: new THREE.Vector2() };
    });
    frame();
  }
  function frame() {                                        // stand far enough back to fit every lane
    const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); world.size(w, h); const k = Math.min(1, 1600 / w); fx.size(Math.round(w * k), Math.round(h * k));
    camera.aspect = w / h; const shift = w / h > 1.2 ? aside : 0; if (shift) camera.setViewOffset(w, h, -w * shift, 0, w, h); else camera.clearViewOffset();
    const half = (Math.max(1, lanes.length) * GAP / 2 + 1.1) / (1 - shift * 1.6), tan = Math.tan(camera.fov * Math.PI / 360);
    const dist = Math.max(5.4, half / (tan * camera.aspect)); camera.position.set(0, 3.1 + dist * 0.24, dist); camera.lookAt(0, 0.95, -4); camera.updateProjectionMatrix();
  }
  addEventListener('resize', frame);

  // ---- things that fly apart ----
  const bits = [];
  const throwBit = (mesh, vx, vy, vz, spin, life, grav = 9, fade = false) => { scene.add(mesh); bits.push({ mesh, v: new THREE.Vector3(vx, vy, vz), spin, t: 0, life, grav, fade }); };
  const sparkGeo = new THREE.OctahedronGeometry(0.05);
  // the two halves of a hexagon, cut straight across
  const halfGeo = [1, -1].map((s) => { const h = new THREE.Shape(); [0, 1, 2, 3].forEach((k) => { const a = k / 3 * Math.PI; h[k ? 'lineTo' : 'moveTo'](Math.cos(a) * 0.66, Math.sin(a) * 0.66 * s); }); h.closePath(); return new THREE.ShapeGeometry(h); });
  function shatter(i, note, angle) {
    const l = lanes[i]; if (!l) return; l.pulse = 1;
    const m = l.notes.get(note); if (m) { scene.remove(m); l.notes.delete(note); }
    const z = m ? Math.min(0.2, m.position.z) : 0, c = COLORS[note.d];
    for (const s of [0, 1]) {
      const h = new THREE.Mesh(halfGeo[s], add(c, 1.1, 0.75)); h.position.set(l.x, HIT_Y, z); h.rotation.z = angle;
      const side = (s ? -1 : 1) * 3.2; throwBit(h, -Math.sin(angle) * side + Math.cos(angle) * 1.5, Math.cos(angle) * side + 1.5, 1, (s ? -5 : 5), 0.55, 9, true);
    }
    for (let k = 0; k < 18; k++) { const s = new THREE.Mesh(sparkGeo, add(c, 1.8, 0.9)); s.position.set(l.x, HIT_Y, z); const a = Math.random() * Math.PI * 2, v = 1.5 + Math.random() * 4; throwBit(s, Math.cos(a) * v, Math.sin(a) * v, (Math.random() - 0.3) * 4, 8, 0.55, 7, true); }
  }
  // the blade lags behind the hand and springs back, more towards the tip
  const tip = new THREE.Vector3(), lag = new THREE.Vector3(), inv = new THREE.Quaternion();
  function bendBlade(l, dt) {
    tip.set(0, 1, 0).applyQuaternion(l.blade.quaternion);
    lag.copy(l.tip).sub(tip).divideScalar(Math.max(dt, 0.008)).applyQuaternion(inv.copy(l.blade.quaternion).invert()); l.tip.copy(tip);
    const tx = THREE.MathUtils.clamp(lag.x * 0.032, -0.18, 0.18), tz = THREE.MathUtils.clamp(lag.z * 0.032, -0.18, 0.18), steps = Math.ceil(dt / 0.008);
    for (let k = 0; k < steps; k++) { const h = dt / steps; l.sway.x += ((tx - l.bend.x) * 420 - l.sway.x * 17) * h; l.sway.y += ((tz - l.bend.y) * 420 - l.sway.y * 17) * h; l.bend.x += l.sway.x * h; l.bend.y += l.sway.y * h; }
    for (const m of l.tubes) {
      const p = m.geometry.attributes.position, r = m.userData.rest;
      for (let i = 0; i < p.count; i++) { const u = Math.max(0, (r[i * 3 + 1] - 0.12) / LONG), k = u * u; p.setX(i, r[i * 3] + l.bend.x * k); p.setZ(i, r[i * 3 + 2] + l.bend.y * k); }
      p.needsUpdate = true;
    }
    l.tipCap.position.x = l.bend.x; l.tipCap.position.z = l.bend.y;
  }
  function miss(i, note) { const l = lanes[i]; if (!l) return; l.bad = 1; const m = l.notes.get(note); if (m) { m.userData.gone = true; } }

  let beat = 0, time = 0;
  return {
    setLanes, side(k) { if (k !== aside) { aside = k; frame(); } }, shatter, miss, camera,
    get lanes() { return lanes; },
    sky(color) { world.tint(color); },
    pose(i, q) { const l = lanes[i]; if (l) l.want.set(q[0], q[1], q[2], q[3]).normalize(); },
    // tracks[i].notes, song time now (or null between songs), beat length
    draw(dt, now, tracks, beatLen, approach) {
      beat = now === null || now < 0 ? Math.max(0, beat - dt * 2) : Math.pow(1 - (now / beatLen % 1), 3);
      time += dt; world.update(time, beat);
      lanes.forEach((l, i) => {
        l.blade.quaternion.slerp(l.want, Math.min(1, dt * 22)); bendBlade(l, dt);
        l.pulse = Math.max(0, l.pulse - dt * 4); l.bad = Math.max(0, l.bad - dt * 3);
        l.ring.scale.setScalar(1 + l.pulse * 0.16 + beat * 0.03);
        l.ring.material.color.set(l.bad > 0 ? '#ff2540' : '#ffffff').multiplyScalar(0.7 + l.pulse * 0.4 + l.bad);
        const t = tracks && tracks[i];
        if (!t || now === null) { l.notes.forEach((m) => scene.remove(m)); l.notes.clear(); return; }
        const reach = approach * 1.15;
        for (let k = Math.max(0, t.i - 4); k < t.notes.length; k++) {
          const n = t.notes[k], left = n.t - now; if (left > reach) break;
          if (n.hit === 'perfect' || n.hit === 'good') continue;
          let m = l.notes.get(n); if (!m) { if (left < -0.3) continue; m = crystal(n.d); l.notes.set(n, m); }
          const z = -left * SPEED; m.position.set(l.x, HIT_Y, z);
          const near = Math.max(0, 1 - Math.abs(left) / 0.25); m.scale.setScalar(m.userData.gone ? Math.max(0.01, 1 + left * 2.5) : 1 + near * 0.12);
          if (m.userData.gone) m.position.y += left * 2;
        }
        l.notes.forEach((m, n) => { if (n.t - now < -0.55) { scene.remove(m); l.notes.delete(n); } });
      });
      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i]; b.t += dt; b.v.y -= b.grav * dt; b.mesh.position.addScaledVector(b.v, dt);
        if (b.spin) b.mesh.rotation.z += b.spin * dt;
        const left = 1 - b.t / b.life;
        if (b.fade) b.mesh.traverse((o) => { if (o.material) { if (o.userData.o0 === undefined) o.userData.o0 = o.material.opacity; o.material.opacity = o.userData.o0 * Math.max(0, left); } });
        if (left <= 0) { scene.remove(b.mesh); b.mesh.traverse((o) => { if (o.material) o.material.dispose(); if (o.geometry && o.geometry !== sparkGeo && !halfGeo.includes(o.geometry)) o.geometry.dispose(); }); bits.splice(i, 1); }
      }
      // lanes and moving things are not mirrored: the water should show the night behind them
      world.reflect(renderer, camera, [...lanes.flatMap((l) => [l.strip, ...l.rails]), ...lanes.flatMap((l) => [...l.notes.values()]), ...bits.map((b) => b.mesh)]);
      fx.render(scene, camera);
    },
  };
}
