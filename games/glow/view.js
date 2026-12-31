// The neon highway: lanes, arrow crystals, each player's blade, slashes and shards.
import * as THREE from '../../vendor/three.module.min.js';
import { bloom } from './bloom.js';
import { ANGLE, COLORS } from './songs.js';
export const SPEED = 17;                                    // metres a second a crystal flies
const HIT_Y = 1.55, GAP = 2.7;
const glowColor = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
const basic = (hex, k = 1, extra) => new THREE.MeshBasicMaterial({ color: glowColor(hex, k), ...extra });
const add = (hex, k, opacity) => basic(hex, k, { transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

export function makeView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1); renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const fx = bloom(renderer), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(52, 1, 0.1, 400);
  scene.background = new THREE.Color('#05020f'); scene.fog = new THREE.Fog('#0a0320', 22, 62);

  // sky: a gradient dome, a ringed moon and stars
  const skyU = { top: { value: new THREE.Color('#05020f') }, low: { value: new THREE.Color('#3a0d5e') } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top, low; varying vec3 p; void main(){ float h = normalize(p).y; gl_FragColor = vec4(mix(low, top, smoothstep(-.02, .32, h)), 1.); }' }));
  scene.add(sky);
  const moon = new THREE.Group(); moon.position.set(0, 14, -120); scene.add(moon);
  moon.add(new THREE.Mesh(new THREE.CircleGeometry(13, 64), basic('#ff4fa0', 0.75, { fog: false })));
  const halos = [16, 20.5, 26].map((r, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.16, 6, 96), add('#8a5bff', 1.6 - i * 0.4, 0.7)); m.material.fog = false; moon.add(m); return m; });
  const stars = new Float32Array(900 * 3); for (let i = 0; i < 900; i++) { const a = Math.random() * Math.PI * 2, e = Math.random() * 1.2 + 0.05, r = 180; stars.set([Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r], i * 3); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(stars, 3)); scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: glowColor('#cfe4ff', 1.3), size: 1.4, sizeAttenuation: false, fog: false })));

  // floor grid that runs towards the players
  const gridU = { run: { value: 0 }, beat: { value: 0 }, tint: { value: new THREE.Color('#6a2cff') } };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 140), new THREE.ShaderMaterial({ uniforms: gridU,
    vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position,1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `uniform float run, beat; uniform vec3 tint; varying vec3 w;
      float line(float c){ float f = abs(fract(c - .5) - .5) / fwidth(c); return 1. - min(f, 1.); }
      void main(){ float g = max(line(w.x / 2.7), line((w.z - run) / 4.)); float far = smoothstep(-55., -8., w.z);
        gl_FragColor = vec4(vec3(.012,.006,.035) + tint * g * (.35 + .65 * beat) * far, 1.); }` }));
  floor.rotation.x = -Math.PI / 2; floor.position.z = -55; scene.add(floor);

  // pylons down both sides, pulsing with the beat
  const pylons = [];
  for (let i = 0; i < 12; i++) for (const side of [-1, 1]) {
    const c = COLORS[(i + (side > 0 ? 2 : 0)) % 4], h = 2 + ((i * 7) % 5);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, h, 0.16), basic(c, 1.4)); m.position.set(side * 9, h / 2, -4 - i * 5); m.userData = { side, c, h }; scene.add(m); pylons.push(m);
  }
  const arches = [];
  for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.TorusGeometry(10, 0.07, 6, 6, Math.PI), add('#3d7bff', 1.8, 0.8)); m.position.set(0, 0, -12 - i * 10); scene.add(m); arches.push(m); }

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
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 60), add(p.color, 0.5, 0.16)); strip.rotation.x = -Math.PI / 2; strip.position.set(0, 0.02, -28); root.add(strip);
      for (const s of [-0.97, 0.97]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 60), basic(p.color, 1.7)); rail.position.set(s, 0.04, -28); root.add(rail); }
      const ringShape = hex(0.88); ringShape.holes.push(hex(0.8));
      const ring = new THREE.Mesh(new THREE.ShapeGeometry(ringShape), add('#ffffff', 0.8, 0.4)); ring.position.set(0, HIT_Y, -0.02); root.add(ring);
      // the blade: a hot white core inside a soft coloured sheath, pointing wherever the phone points
      const blade = new THREE.Group(); blade.position.set(x, 0.55, 1.1); scene.add(blade);
      const core = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 1.15, 4, 10), basic('#ffffff', 1.6)); core.position.y = 0.75;
      const sheath = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 1.15, 4, 12), add(p.color, 2.2, 0.55)); sheath.position.y = 0.75;
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 0.1), basic(p.color, 1.3)); guard.position.y = 0.08;
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.28, 10), basic('#2a2150')); grip.position.y = -0.08;
      blade.add(core, sheath, guard, grip);
      const want = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0, 0)); blade.quaternion.copy(want);
      return { x, root, ring, blade, want, color: p.color, notes: new Map(), pulse: 0, bad: 0 };
    });
    frame();
  }
  function frame() {                                        // stand far enough back to fit every lane
    const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); const k = Math.min(1, 1600 / w); fx.size(Math.round(w * k), Math.round(h * k));
    camera.aspect = w / h; const shift = w / h > 1.2 ? aside : 0; if (shift) camera.setViewOffset(w, h, -w * shift, 0, w, h); else camera.clearViewOffset();
    const half = (Math.max(1, lanes.length) * GAP / 2 + 1.1) / (1 - shift * 1.6), tan = Math.tan(camera.fov * Math.PI / 360);
    const dist = Math.max(5.4, half / (tan * camera.aspect)); camera.position.set(0, 3.1 + dist * 0.24, dist); camera.lookAt(0, 0.95, -4); camera.updateProjectionMatrix();
  }
  addEventListener('resize', frame);

  // ---- things that fly apart ----
  const bits = [];
  const throwBit = (mesh, vx, vy, vz, spin, life, grav = 9, fade = false) => { scene.add(mesh); bits.push({ mesh, v: new THREE.Vector3(vx, vy, vz), spin, t: 0, life, grav, fade }); };
  const sparkGeo = new THREE.OctahedronGeometry(0.055), halfGeo = [1, -1].map((s) => new THREE.RingGeometry(0.18, 0.66, 6, 1, s > 0 ? 0 : Math.PI, Math.PI));
  function slash(i, angle, color, big) {
    const l = lanes[i]; if (!l) return;
    const g = new THREE.Group(); g.position.set(l.x, HIT_Y, 0.25); g.rotation.z = angle;
    const arc = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.5 + (big ? 0.2 : 0.09), 40, 1, -0.72, 1.44), add(color || l.color, big ? 1.6 : 1.2, 0.7)); arc.position.x = -1.5; g.add(arc);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(2.3, big ? 0.09 : 0.045), add('#ffffff', 1.1, 0.7)); g.add(line);
    scene.add(g); bits.push({ mesh: g, v: new THREE.Vector3(Math.cos(angle) * 2.4, Math.sin(angle) * 2.4, 0), spin: null, t: 0, life: 0.24, grav: 0, fade: true });
  }
  function shatter(i, note, angle) {
    const l = lanes[i]; if (!l) return; l.pulse = 1;
    const m = l.notes.get(note); if (m) { scene.remove(m); l.notes.delete(note); }
    const z = m ? Math.min(0.2, m.position.z) : 0, c = COLORS[note.d];
    for (const s of [0, 1]) {                                // two halves, cut along the swipe
      const h = new THREE.Mesh(halfGeo[s], add(c, 1.1, 0.75)); h.position.set(l.x, HIT_Y, z); h.rotation.z = angle;
      const side = (s ? -1 : 1) * 3.2; throwBit(h, -Math.sin(angle) * side + Math.cos(angle) * 1.5, Math.cos(angle) * side + 1.5, 1, (s ? -5 : 5), 0.6, 9, true);
    }
    for (let k = 0; k < 16; k++) { const s = new THREE.Mesh(sparkGeo, add(c, 1.6, 0.9)); s.position.set(l.x, HIT_Y, z); const a = angle + (Math.random() - 0.5) * 1.6, v = 2 + Math.random() * 6; throwBit(s, Math.cos(a) * v, Math.sin(a) * v, (Math.random() - 0.3) * 4, 8, 0.55, 7, true); }
  }
  function miss(i, note) { const l = lanes[i]; if (!l) return; l.bad = 1; const m = l.notes.get(note); if (m) { m.userData.gone = true; } }

  let beat = 0, run = 0;
  return {
    setLanes, side(k) { if (k !== aside) { aside = k; frame(); } }, slash, shatter, miss, camera,
    get lanes() { return lanes; },
    sky(low) { skyU.low.value.set(low).multiplyScalar(0.55); gridU.tint.value.set(low).lerp(new THREE.Color('#5a2cff'), 0.55); },
    pose(i, q) { const l = lanes[i]; if (l) l.want.set(q[0], q[1], q[2], q[3]).normalize(); },
    // tracks[i].notes, song time now (or null between songs), beat length
    draw(dt, now, tracks, beatLen, approach) {
      beat = now === null || now < 0 ? Math.max(0, beat - dt * 2) : Math.pow(1 - (now / beatLen % 1), 3);
      run += dt * (now === null ? 1.5 : 7);
      gridU.run.value = run; gridU.beat.value = beat;
      halos.forEach((h, i) => h.scale.setScalar(1 + beat * 0.035 * (i + 1)));
      for (const p of pylons) { p.scale.y = 1 + beat * 0.35; p.material.color.copy(glowColor(p.userData.c, 0.8 + beat * 1.4)); }
      arches.forEach((a) => { a.position.z += dt * (now === null ? 1.5 : 7); if (a.position.z > -4) a.position.z -= 60; a.material.opacity = 0.25 + 0.55 * beat; });
      lanes.forEach((l, i) => {
        l.blade.quaternion.slerp(l.want, Math.min(1, dt * 22));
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
      fx.render(scene, camera);
    },
  };
}
