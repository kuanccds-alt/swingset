import { THREE, $, el, stage, mesh, mat, canvasTexture, connect, slots, color, nameOf, flash, sound, clamp, ease, seeded } from '../../shared/kit.js';
const S = stage({ sky: ['#33245c', '#c2645a', '#f2b27a'], fog: ['#c98a6a', 18, 60], sun: [6, 12, 5], sunColor: '#ffd9b0', shadow: 9, far: 120 }), { scene, renderer } = S;
const CPU = -1, ARENA = 5, BLADE = 1.05, HILT = 0.14;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);

// ---- courtyard ----
const rnd = seeded(11);
const stone = canvasTexture(512, 512, (g) => { g.fillStyle = '#8d8174'; g.fillRect(0, 0, 512, 512); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = `hsl(30,${8 + rnd() * 10}%,${44 + rnd() * 16}%)`; g.fillRect(x * 64 + (y % 2) * 32 + 2, y * 64 + 2, 60, 60); } }, [4, 4]);
const floor = mesh(new THREE.CircleGeometry(16, 48), new THREE.MeshStandardMaterial({ map: stone, roughness: 0.95 }), 0, 0, 0, scene, false); floor.rotation.x = -Math.PI / 2;
const edge = mesh(new THREE.TorusGeometry(ARENA + 0.5, 0.09, 8, 72), '#ffc21a', 0, 0.02, 0, scene, false); edge.rotation.x = Math.PI / 2;
for (let i = 0; i < 28; i++) {
  const a = i / 28 * Math.PI * 2, x = Math.sin(a) * 12, z = Math.cos(a) * 12, wall = mesh(new THREE.BoxGeometry(2.8, 2.2 + (i % 4 === 0 ? 2.6 : 0), 0.9), i % 2 ? '#6e5a5a' : '#776262', x, 1.1 + (i % 4 === 0 ? 1.3 : 0), z, scene, false); wall.rotation.y = a;
  for (const k of [-0.9, 0, 0.9]) { const top = mesh(new THREE.BoxGeometry(0.55, 0.45, 0.9), '#776262', 0, 1.3 + (i % 4 === 0 ? 1.3 : 0), 0, wall, false); top.position.x = k; }
  if (i % 4 === 2) { const flag = mesh(new THREE.PlaneGeometry(0.9, 1.8), new THREE.MeshStandardMaterial({ color: i % 8 === 2 ? '#b8412c' : '#2f7bff', side: THREE.DoubleSide }), x * 0.955, 1.3, z * 0.955, scene, false); flag.rotation.y = a; }
}

// ---- knights ----
const steel = mat('#eef3fa', { metalness: 0.35, roughness: 0.25, emissive: '#3a4452' }), darkSteel = mat('#4a515c', { metalness: 0.6, roughness: 0.4 }), leather = mat('#5a3a20');
function makeKnight(c) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const cloth = mat(c, { roughness: 0.7 }), steelB = steel.clone(), darkB = darkSteel.clone(), leatherB = leather.clone(), parts = [cloth, steelB, darkB, leatherB];
  const add = (geo, m, x, y, z) => mesh(geo, m, x, y, z, body);
  const legs = [-0.14, 0.14].map((x) => { const leg = new THREE.Group(); leg.position.set(x, 0.85, 0); body.add(leg); mesh(new THREE.CapsuleGeometry(0.1, 0.62, 4, 10), darkB, 0, -0.4, 0, leg); mesh(new THREE.BoxGeometry(0.18, 0.1, 0.32), leatherB, 0, -0.8, -0.06, leg); return leg; });
  add(new THREE.CylinderGeometry(0.27, 0.22, 0.62, 16), cloth, 0, 1.16, 0); add(new THREE.CylinderGeometry(0.235, 0.29, 0.26, 16), cloth, 0, 0.8, 0);
  add(new THREE.TorusGeometry(0.23, 0.035, 8, 24), leatherB, 0, 0.93, 0).rotation.x = Math.PI / 2;
  for (const x of [-0.31, 0.31]) add(new THREE.SphereGeometry(0.13, 16, 10), steelB, x, 1.4, 0);
  add(new THREE.CylinderGeometry(0.16, 0.17, 0.26, 18), steelB, 0, 1.66, 0); add(new THREE.SphereGeometry(0.16, 18, 8, 0, 7, 0, Math.PI / 2), steelB, 0, 1.79, 0);
  add(new THREE.BoxGeometry(0.22, 0.035, 0.06), darkB, 0, 1.69, -0.15); add(new THREE.BoxGeometry(0.035, 0.14, 0.06), darkB, 0, 1.64, -0.15);
  add(new THREE.ConeGeometry(0.06, 0.3, 10), cloth, 0, 2.02, 0.03).rotation.x = 0.5;
  // arms are redrawn every frame so the hands stay on the hilt
  const arms = [0, 1].map(() => [mesh(new THREE.CylinderGeometry(0.065, 0.065, 1, 10), steelB, 0, 0, 0, root), mesh(new THREE.CylinderGeometry(0.055, 0.055, 1, 10), leatherB, 0, 0, 0, root)]);
  const sword = new THREE.Group(); scene.add(sword);
  const shape = new THREE.Shape(); shape.moveTo(-0.035, 0); shape.lineTo(-0.028, BLADE - 0.12); shape.lineTo(0, BLADE); shape.lineTo(0.028, BLADE - 0.12); shape.lineTo(0.035, 0);
  const blade = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 });
  mesh(blade, steel, 0, HILT, -0.006, sword); mesh(new THREE.BoxGeometry(0.28, 0.04, 0.06), mat('#d9a93c', { metalness: 0.7, roughness: 0.3 }), 0, HILT - 0.02, 0, sword);
  mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.22, 10), leather, 0, 0, 0, sword); mesh(new THREE.SphereGeometry(0.042, 12, 8), cloth, 0, -0.13, 0, sword);
  scene.add(root); return { root, body, legs, arms, sword, parts };
}
const between = (m, a, b) => { m.position.copy(a).add(b).multiplyScalar(0.5); const d = b.clone().sub(a), l = d.length() || 0.001; m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(UP, d.multiplyScalar(1 / l)); };

// ---- match ----
let phase = 'setup', f = [], now = 0, round = 1, wait = 0, sparks = [];
const who = (p) => (p.s === CPU ? 'Black knight' : nameOf(p.s)), col = (p) => (p.s === CPU ? '#3a3f4a' : color(p.s));
const other = (p) => f[1 - f.indexOf(p)];
// guard: blade up and a little forward
const guard = () => new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.55, 0, 0));
const link = connect({
  join(s) { tell(s); S2.refresh(); },
  leave(s) { S2.refresh(); const p = f.find((q) => q.s === s); if (p && phase === 'fight') setTimeout(() => { if (phase === 'fight' && f.includes(p) && !slots().includes(s)) p.s = CPU; }, 6000); },
  data(s, m) {
    if (m.t === 'start') { if (phase === 'setup' || phase === 'over') S2.start(); return; }
    const p = f.find((q) => q.s === s); if (!p || m.t !== 'pose') return;
    if (Array.isArray(m.q) && m.q.length === 4 && m.q.every(Number.isFinite)) p.want.set(...m.q).normalize();
    if (Array.isArray(m.m)) p.stick = [clamp(+m.m[0] || 0, -1, 1), clamp(+m.m[1] || 0, -1, 1)];
  },
});
const S2 = {
  refresh() { if ($('setup').hidden) return; const n = slots().length; $('go').textContent = n > 1 ? 'Fight, two players' : n ? 'Fight the black knight' : 'Waiting for a phone to join'; },
  start() { if (!slots().length || $('setup').hidden) return; const list = slots(); clear(); f = [fighter(list[0]), fighter(list.length > 1 ? list[1] : CPU)]; round = 1; $('setup').hidden = true; bout(); },
};
$('go').onclick = () => S2.start();
function fighter(s) { const p = { s, hp: 100, wins: 0, pos: V(), yaw: 0, q: guard(), want: guard(), stick: [0, 0], a: V(), b: V(), pa: V(), pb: V(), tip: 0, safe: 0, hold: 0, held: null, inside: false, hurt: 0, walk: 0, k: null, move: null, think: 2, seen: false }; p.k = makeKnight(col(p)); return p; }
function clear() { for (const p of f) scene.remove(p.k.root, p.k.sword); f = []; }
function bout() {
  f.forEach((p, i) => { p.hp = 100; p.pos.set(0, 0, i ? -1.05 : 1.05); p.yaw = i ? Math.PI : 0; p.q.copy(guard()); p.want.copy(guard()); p.stick = [0, 0]; p.safe = p.hold = 0; p.held = null; p.move = null; p.think = now + 2.5; p.seen = false; });
  phase = 'fight'; flash(`Round ${round}`, 'Cut them. Block with your blade.', 1.6); sound('ready'); tellAll();
}
function tell(s) {
  const menu = phase === 'setup' || phase === 'over', p = f.find((q) => q.s === s);
  link.send(s, { t: 'state', on: menu, mode: menu ? 'start' : p ? 'fight' : 'watch', title: menu ? (phase === 'over' && p ? (p.wins >= 2 ? 'You win' : 'You lose') : 'Sword clash') : p ? 'Fight!' : 'Watching', text: menu ? 'Your phone is your sword.' : p ? 'Your phone is the sword. Cut them, and block with your blade.' : 'You fight the winner next game.', touch: p && !menu ? 'Drag to swing. Thumb on the big pad to step around.' : '', btn: menu ? 'Start' : p ? 'Fight' : 'Wait' });
}
const tellAll = () => slots().forEach(tell);
const tellP = (p, m) => { if (p.s !== CPU) link.send(p.s, m); };

// ---- the computer knight ----
const CUTS = [[[-0.2, 0, -1.3], [-2.0, 0, 0.3]], [[0.4, 0, -1.5], [-1.5, 0, 1.6]], [[-1.4, 0, 1.4], [-1.7, 0, -1.3]], [[-1.4, 0, -1.4], [-1.7, 0, 1.3]]];   // wind-up, follow-through
const eq = (e) => new THREE.Quaternion().setFromEuler(new THREE.Euler(e[0], e[2] > 1 || e[2] < -1 ? e[2] * -0.35 : 0, e[2]));
function cpu(p, dt) {
  const foe = other(p), gap = p.pos.distanceTo(foe.pos);
  p.stick = [p.move ? 0 : Math.sin(now * 0.7) * 0.5, gap > 1.75 ? 0.6 : gap < 1.25 ? -0.6 : 0];
  if (p.move) {
    const k = now - p.move.t0;
    if (k < 0.65) p.want.copy(eq(p.move.cut[0])); else if (k < 0.95) p.want.slerpQuaternions(eq(p.move.cut[0]), eq(p.move.cut[1]), (k - 0.65) / 0.3); else if (k > 1.35) { p.move = null; p.think = now + 1.1 + Math.random() * 1.6; }
    return;
  }
  // puts its blade across the path of yours, not always in time
  if (foe.tip > 3 && !p.seen) { p.seen = true; p.blocks = Math.random() < 0.5; } if (foe.tip < 1.5) p.seen = false;
  if (p.seen && p.blocks) { const side = foe.b.clone().sub(p.pos).applyAxisAngle(UP, -p.yaw); p.want.setFromEuler(new THREE.Euler(-0.35, 0, clamp(-side.x * 2.2, -1.3, 1.3))); return; }
  p.want.copy(guard());
  if (now > p.think && gap < 2.1) p.move = { t0: now, cut: CUTS[Math.random() * CUTS.length | 0] };
}

// ---- moving and hitting ----
const tmp = V(), dir = V(), hand = V();
// where the hands are for a given blade direction: they reach the way the blade points. A blade held flat across
// the body is a guard, so the hands come up and over to cover the head.
function hilt(p, q, out) {
  dir.set(0, 1, 0).applyQuaternion(q); const flat = clamp((Math.abs(dir.x) - 0.5) * 2.2, 0, 1) * clamp(1.4 - Math.abs(dir.y) * 2, 0, 1) * clamp((dir.y + 0.3) * 4, 0, 1);
  out.set(0.1 + dir.x * (0.3 - 0.7 * flat), 1.18 + dir.y * 0.24 + 0.66 * flat, -0.34 + dir.z * 0.22 - 0.1 * flat).applyAxisAngle(UP, p.yaw).add(p.pos); return out;
}
function edges(p, q, a, b) { hilt(p, q, hand); dir.set(0, 1, 0).applyQuaternion(q).applyAxisAngle(UP, p.yaw); a.copy(hand).addScaledVector(dir, HILT); b.copy(hand).addScaledVector(dir, HILT + BLADE); }
const seg = new THREE.Line3(), c1 = V(), c2 = V();
function closest(a, b, c, d) {                      // distance between two blades
  let best = 9; const one = new THREE.Line3(a, b), two = new THREE.Line3(c, d);
  for (let i = 0; i <= 14; i++) { one.at(i / 14, c1); two.closestPointToPoint(c1, true, c2); const l = c1.distanceTo(c2); if (l < best) { best = l; spot.copy(c1).add(c2).multiplyScalar(0.5); } }
  return best;
}
const spot = V();
function onBody(p, a, b) {
  seg.set(a, b);
  for (const [y, r, part] of [[1.72, 0.19, 'head'], [1.32, 0.29, 'body'], [1.02, 0.27, 'body'], [0.72, 0.25, 'legs'], [0.35, 0.2, 'legs']]) { tmp.set(p.pos.x, y, p.pos.z); seg.closestPointToPoint(tmp, true, c1); if (c1.distanceTo(tmp) < r) { spot.copy(c1); return part; } }
  return null;
}
function burst(at, c, n = 14, v = 3) { for (let i = 0; i < n; i++) { const m = mesh(new THREE.SphereGeometry(0.018, 5, 4), new THREE.MeshBasicMaterial({ color: c }), at.x, at.y, at.z, scene, false); sparks.push({ m, v: V((Math.random() - 0.5) * v, Math.random() * v * 0.8, (Math.random() - 0.5) * v), t: 0 }); } }
// A blade that meets something stops there for a moment instead of passing through.
function stopAt(p, q, secs) { p.hold = now + secs; p.held = q.clone(); }
const prevQ = new THREE.Quaternion(), stepQ = new THREE.Quaternion(), a0 = V(), b0 = V(), a1 = V(), b1 = V();
function fight(dt) {
  for (const p of f) {
    if (p.s === CPU) cpu(p, dt);
    const foe = other(p);
    tmp.copy(foe.pos).sub(p.pos); p.yaw = Math.atan2(-tmp.x, -tmp.z);
    const fwd = V(-Math.sin(p.yaw), 0, -Math.cos(p.yaw)), right = V(Math.cos(p.yaw), 0, -Math.sin(p.yaw)), sp = p.s === CPU ? 1 : 1.8;
    p.pos.addScaledVector(right, p.stick[0] * sp * dt).addScaledVector(fwd, p.stick[1] * sp * dt);
    p.walk += Math.hypot(...p.stick) * dt * 8;
    const out = Math.hypot(p.pos.x, p.pos.z); if (out > ARENA) p.pos.multiplyScalar(ARENA / out);
  }
  const gap = tmp.copy(f[1].pos).sub(f[0].pos).length(); if (gap < 1.05) { tmp.multiplyScalar((1.05 - gap) / 2 / (gap || 1)); f[0].pos.sub(tmp); f[1].pos.add(tmp); }
  // turn each blade towards the phone in small steps, so a fast cut can't jump past anything
  const N = 6, from = f.map((p) => p.q.clone()), k = ease(dt / N, 22);
  for (let i = 0; i < N; i++) {
    const before = f.map((p) => p.q.clone());
    for (const p of f) { const target = now < p.hold ? p.held : p.want; p.q.slerp(target, p.s === CPU ? ease(dt / N, 14) : k); edges(p, p.q, p.a, p.b); }
    const [x, y] = f;
    if (closest(x.a, x.b, y.a, y.b) < 0.085 && now > x.hold && now > y.hold) {
      const moved = f.map((p, j) => p.q.angleTo(before[j]) * N / dt);
      if (Math.max(...moved) > 1.5) {
        const at = spot.clone();
        f.forEach((p, j) => { p.q.copy(before[j]); stopAt(p, before[j], moved[j] >= Math.max(...moved) ? 0.28 : 0.08); p.safe = Math.max(p.safe, now + (moved[j] >= Math.max(...moved) ? 0.45 : 0.1)); edges(p, p.q, p.a, p.b); tellP(p, { t: 'buzz', p: 45, c: '#fff' }); });
        burst(at, '#ffe28a', 16); sound('clunk'); sound('snap'); break;
      }
    }
    for (const p of f) {
      const foe = other(p), part = onBody(foe, p.a, p.b);
      if (!part) { p.inside = false; continue; }
      const speed = p.q.angleTo(before[f.indexOf(p)]) * N / dt * 1.3 + p.b.distanceTo(p.pb) / Math.max(dt, 0.016) * 0.2;
      if (p.inside || now < p.safe || speed < 3.2) { p.inside = true; continue; }
      p.inside = true; p.safe = now + 0.55;
      const dmg = Math.round(clamp(speed * 1.5, 8, 24) * (part === 'head' ? 1.4 : part === 'legs' ? 0.7 : 1));
      foe.hp = Math.max(0, foe.hp - dmg); foe.hurt = now; stopAt(p, p.q, 0.16); burst(spot, col(foe), 18, 2.4); sound('drop'); if (part === 'head') sound('clunk');
      tellP(foe, { t: 'buzz', p: 220, c: '#ff3b2f' }); tellP(p, { t: 'buzz', p: 60 });
      tmp.copy(foe.pos).sub(p.pos).setY(0).normalize(); foe.pos.addScaledVector(tmp, 0.16);
      if (foe.hp <= 0) return down(p);
    }
  }
  for (const p of f) { p.tip = p.b.distanceTo(p.pb) / Math.max(dt, 0.016); p.pb.copy(p.b); }
}
function down(win) {
  win.wins++; sound('cheer');
  if (win.wins >= 2) { phase = 'over'; if (f.every((q) => q.s !== CPU)) link.win([win.s]); sound('win'); flash(`${who(win)} wins`, `${f[0].wins} to ${f[1].wins}`, 5); $('setup').hidden = false; $('go').textContent = 'Fight again'; tellAll(); return; }
  flash(who(win), 'takes the round', 2.2); phase = 'between'; wait = 2.6; round++;
}

// ---- drawing ----
function pose(p) {
  const k = p.k; k.root.position.copy(p.pos); k.root.rotation.y = p.yaw;
  const lost = p.hp <= 0; k.root.rotation.x += ((lost ? 1.45 : 0) - k.root.rotation.x) * 0.08; k.root.rotation.order = 'YXZ';
  const m = Math.min(1, Math.hypot(...p.stick)); k.legs[0].rotation.x = Math.sin(p.walk) * 0.5 * m; k.legs[1].rotation.x = -k.legs[0].rotation.x;
  hilt(p, p.q, hand); k.sword.position.copy(hand); k.sword.quaternion.setFromAxisAngle(UP, p.yaw).multiply(p.q); k.sword.visible = !lost;
  const local = k.root.worldToLocal(hand.clone()), grip = V(0, 1, 0).applyQuaternion(p.q);
  k.arms.forEach(([up, low], i) => { const side = i ? 1 : -1, sh = V(side * 0.31, 1.4, 0), end = local.clone().addScaledVector(grip, i ? 0.05 : -0.07), elbow = sh.clone().add(end).multiplyScalar(0.5).add(V(side * 0.13, -0.14, 0.04)); between(up, sh, elbow); between(low, elbow, end); });
}
const cams = [new THREE.PerspectiveCamera(55, 1, 0.05, 150), new THREE.PerspectiveCamera(55, 1, 0.05, 150)];
const eye = [V(), V()], look = [V(), V()];
let started = false;
function view(i, dt, x, w, H) {
  const cam = cams[i], p = f[i];
  if (p) {
    const foe = other(p), fwd = tmp.copy(foe.pos).sub(p.pos).setY(0).normalize(), right = V(-fwd.z, 0, fwd.x);
    const want = p.pos.clone().addScaledVector(fwd, -1.3).addScaledVector(right, 0.78); want.y = 2.2; const aim = p.pos.clone().lerp(foe.pos, 0.8); aim.y = 1.2;
    if (!started) { eye[i].copy(want); look[i].copy(aim); }
    eye[i].lerp(want, ease(dt, 8)); look[i].lerp(aim, ease(dt, 10));
  } else { eye[i].set(Math.sin(now * 0.15) * 6, 3, Math.cos(now * 0.15) * 6); look[i].set(0, 1, 0); }
  cam.position.copy(eye[i]); cam.lookAt(look[i]); cam.aspect = w / H; cam.fov = w / H < 1.1 ? 66 : 55; cam.updateProjectionMatrix();
  // your own knight is see-through from your side, so it never hides the other one
  f.forEach((q) => q.k.parts.forEach((m) => { const see = q === p; m.transparent = see; m.opacity = see ? 0.3 : 1; m.depthWrite = !see; }));
  renderer.setViewport(x, 0, w, H); renderer.setScissor(x, 0, w, H); renderer.render(scene, cam);
}
function bars(split) {
  const box = $('bars'); if (!f.length || phase === 'setup') { box.replaceChildren(); $('split').hidden = true; return; }
  $('split').hidden = !split; const W = innerWidth, list = [];
  const bar = (p, x, w, right, you) => { const d = el('div', 'bar'); d.style.cssText = `left:${x}px;width:${w}px;--c:${col(p)};text-align:${right ? 'right' : 'left'}`; const i = el('i'), b = el('b'); b.style.width = p.hp + '%'; if (p.s === CPU) b.style.background = '#c9ced6'; if (right) b.style.marginLeft = 'auto'; i.append(b); d.append(el('span', '', who(p) + (you ? ' (you)' : '') + ' '), el('em', '', '★'.repeat(p.wins)), i); list.push(d); };
  const views = split ? 2 : 1; for (let i = 0; i < views; i++) { const vw = W / views, x = vw * i; bar(f[i], x + 16, vw * 0.4, false, split); bar(f[1 - i], x + vw * 0.6 - 16, vw * 0.4, true, false); }
  box.replaceChildren(...list);
}
let last = performance.now(), drawn = 0;
const CAP = window.parent.location.search.includes('relay=') ? 0.4 : 0.05;
requestAnimationFrame(function frame(t) {
  requestAnimationFrame(frame);
  const dt = clamp((t - last) / 1000, 0, CAP); last = t; now += dt;
  if (phase === 'fight' && !window.swordTest.paused) fight(dt);
  if (phase === 'between') { wait -= dt; if (wait <= 0) bout(); }
  f.forEach(pose);
  for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.t += dt; s.v.y -= 7 * dt; s.m.position.addScaledVector(s.v, dt); if (s.t > 0.55) { scene.remove(s.m); s.m.geometry.dispose(); s.m.material.dispose(); sparks.splice(i, 1); } }
  const W = innerWidth, H = innerHeight, split = f.length > 1 && f[0].s !== CPU && f[1].s !== CPU && phase !== 'setup';
  renderer.setScissorTest(true);
  if (split) { view(0, dt, 0, W / 2, H); view(1, dt, W / 2, W / 2, H); } else view(0, dt, 0, W, H);
  started = f.length > 0;
  if ((drawn += dt) > 0.1) { drawn = 0; bars(split); }
});
S2.refresh();
window.swordTest = { get state() { return { phase, round, f: f.map((p) => ({ s: p.s, hp: p.hp, wins: p.wins, pos: [+p.pos.x.toFixed(2), +p.pos.z.toFixed(2)], tip: p.b.toArray().map((n) => +n.toFixed(2)) })) }; }, put(i, x, z) { f[i].pos.set(x, 0, z); }, paused: false,
  // automated tests: play a move at a steady 60 frames a second
  play(from, to, guardQ, secs, pitchCut) { this.paused = true; const [a, b] = f, A = new THREE.Quaternion(...from), B = new THREE.Quaternion(...to), G = new THREE.Quaternion(...guardQ); a.pos.set(0, 0, 0.85); b.pos.set(0, 0, -0.85); a.q.copy(A); a.want.copy(A); b.q.copy(G); b.want.copy(G); a.hold = b.hold = a.safe = b.safe = 0; a.inside = b.inside = false; b.hp = a.hp = 100; edges(a, a.q, a.a, a.b); a.pb.copy(a.b); let blocked = false; for (let i = 0; i < secs * 60; i++) { now += 1 / 60; a.want.slerpQuaternions(A, B, Math.min(1, i / 16)); fight(1 / 60); if (a.hold > now) blocked = true; } return { foe: b.hp, stopped: blocked }; } };
