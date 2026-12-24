import { THREE, $, el, stage, mesh, mat, canvasTexture, pin, connect, slots, color, nameOf, flash, sound, clamp, ease } from '../../shared/kit.js';
import { makeWorld, addTable, Bottle, B, DT } from './bottle.js';
const S = stage({ sky: null, ambient: 2.1, sun: [3, 9, 6], sunPower: 2.4, shadow: 9, far: 60 }), { scene, camera } = S;
scene.background = new THREE.Color('#ffc21a'); scene.fog = new THREE.Fog('#ffc21a', 12, 30);
const wall = mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshBasicMaterial({ color: '#ffc21a' }), 0, 0, -14, scene, false);
const ground = mesh(new THREE.PlaneGeometry(60, 40), '#e9a90c', 0, -2.5, 0, scene, false); ground.rotation.x = -Math.PI / 2;
const wood = canvasTexture(256, 512, (g) => { g.fillStyle = '#f0dcb4'; g.fillRect(0, 0, 256, 512); for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(150,105,50,${0.05 + Math.random() * 0.1})`; g.lineWidth = 1 + Math.random() * 3; const x = Math.random() * 256; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 9, 170, x - 9, 340, x + 4, 512); g.stroke(); } });
const profile = [[0, 0.02], [0.13, 0], [0.17, 0.04], [0.165, 0.2], [0.17, 0.24], [0.17, 0.66], [0.165, 0.72], [0.12, 0.84], [0.075, 0.95], [0.07, 1.02]].map(([r, y]) => new THREE.Vector2(r, y - B.COM));
const shell = new THREE.LatheGeometry(profile, 36), plastic = new THREE.MeshPhysicalMaterial({ color: '#dff3ff', transparent: true, opacity: 0.34, roughness: 0.06, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
function makeBottle(c) {
  const g = new THREE.Group(), s = new THREE.Mesh(shell, plastic); s.castShadow = true; s.renderOrder = 2; g.add(s);
  mesh(new THREE.CylinderGeometry(0.171, 0.171, 0.26, 36, 1, true), new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, side: THREE.DoubleSide }), 0, 0.52 - B.COM, 0, g);
  mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.09, 24), mat(c, { roughness: 0.4 }), 0, 1.07 - B.COM, 0, g);
  const water = mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.36, 30), new THREE.MeshPhysicalMaterial({ color: '#3aa5e8', roughness: 0.05, transparent: true, opacity: 0.75 }), 0, 0.2 - B.COM, 0, g); g.userData.water = water; scene.add(g); return g;
}
// ---- match ----
let world = null, phase = 'setup', left = 0, players = [], acc = 0, bits = [];
const link = connect({
  join(s) { if (phase !== 'setup' && phase !== 'over' && !players.some((p) => p.s === s)) { add(s); place(); } tell(s); lobby(); },
  leave() { lobby(); },
  data(s, m) {
    if (m.t === 'start') { if (phase === 'setup' || phase === 'over') start(); return; }
    const p = players.find((q) => q.s === s); if (m.t !== 'flip' || !p || p.bottle.state !== 'ready' || (phase !== 'warm' && phase !== 'play')) return;
    const peak = clamp(+m.peak || 0, 0, 4000), turn = clamp(+m.turn || 0, 0, 3000), air = clamp(+m.air || 0, 0, 2), level = clamp(+m.level || 0, 0, 1); if (peak < 200) return;
    // A wrist flick is measured against your own usual flick, learned in the warm-up. A real toss uses the turn the phone really made.
    if (!air && phase === 'warm') { p.seen.push(peak); p.ideal = clamp([...p.seen].sort((a, b) => a - b)[p.seen.length >> 1], 380, 1300); }
    p.k = air ? clamp(turn / 360, 0.3, 3) : clamp(peak / p.ideal * 0.95, 0.4, 2.6); p.level = level; p.bottle.flip({ k: p.k, level: air ? Math.max(level, 0.7) : level }); sound('whoosh', clamp(p.k / 2, 0.2, 1)); p.note = '';
  },
});
function add(s) { const x = 0, b = new Bottle(world, x), t = el('div', 'tag'); $('tags').append(t); const table = new THREE.Group(); mesh(new THREE.BoxGeometry(1.5, 0.2, 3.8), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.6 }), 0, -0.1, -0.6, table); for (const [a, c] of [[-0.62, 1.1], [0.62, 1.1], [-0.62, -2.3], [0.62, -2.3]]) mesh(new THREE.CylinderGeometry(0.06, 0.05, 2.3, 10), '#2a100b', a, -1.35, c, table); const spot = mesh(new THREE.RingGeometry(0.25, 0.31, 40), new THREE.MeshBasicMaterial({ color: color(s) }), 0, 0.004, B.END, table, false); spot.rotation.x = -Math.PI / 2; scene.add(table); players.push({ s, bottle: b, mesh: makeBottle(color(s)), table, tag: t, score: 0, streak: 0, best: 0, ideal: 640, seen: [], wait: 0, note: 'Flip', lands: 0 }); }
function clear() { players.forEach((p) => { scene.remove(p.mesh, p.table); p.tag.remove(); }); players = []; }
function place() { const n = players.length, gap = 1.95; players.forEach((p, i) => { p.x = (i - (n - 1) / 2) * gap; p.bottle.x = p.x; p.table.position.x = p.x; if (p.bottle.state === 'ready') p.bottle.home(); addTable(world, p.x); }); }
async function start() { if (!slots().length || !ok) return; clear(); world = await makeWorld(); slots().forEach(add); place(); phase = 'warm'; left = 12; $('setup').hidden = true; $('clock').hidden = false; flash('Warm up', 'Flip a few so the game can learn your wrist', 3); tellAll(); }
let ok = false; makeWorld().then(() => { ok = true; lobby(); });
function lobby() { if (phase === 'setup') $('go').textContent = !ok ? 'Filling the bottles…' : slots().length ? `Start with ${slots().length === 1 ? 'one player' : slots().length + ' players'}` : 'Waiting for a phone to join'; }
$('go').onclick = start;
const endText = (s) => { const p = players.find((q) => q.s === s), best = Math.max(...players.map((q) => q.score)); return !p ? 'Time' : players.length > 1 && p.score === best && best ? 'You win' : `${p.score} points`; };
function tell(s) { const p = players.find((q) => q.s === s); link.send(s, { t: 'state', phase: p || phase === 'setup' ? phase : 'wait', title: phase === 'over' ? endText(s) : 'Bottle flip', score: p ? p.score : 0, streak: p ? p.streak : 0 }); }
const tellAll = () => slots().forEach(tell);
function result(p, r) {
  const n = Math.max(1, Math.round(p.bottle.turns)), live = phase === 'play', good = r === 'land' || r === 'cap'; p.wait = good ? 0.55 : 0.75;
  if (good) {
    p.streak++; p.lands++; p.best = Math.max(p.best, p.streak); const pts = r === 'cap' ? 10 : Math.min(5, p.streak) * (n > 1 ? 3 : 1); if (live) p.score += pts; p.note = `${r === 'cap' ? 'On its cap! ' : n > 1 ? 'Double flip! ' : ''}${live ? '+' + pts : 'Landed'}`; sound(r === 'cap' || n > 1 ? 'gold' : 'land2'); if (r === 'cap' || n > 1 || p.streak >= 3) confetti(p, r === 'cap' ? 60 : 20);
    if (live && p.streak === 5) flash('On fire', `${nameOf(p.s)}, five in a row`, 1.5);
  } else { p.streak = 0; const f = p.k % 1; p.note = p.level < 0.55 ? 'Twisted: flip it end over end' : f > 0.12 && f < 0.5 ? 'Too hard' : 'Too soft'; sound('clunk'); }
  link.send(p.s, { t: 'result', good, note: p.note, score: p.score, streak: p.streak });
}
const bitGeo = new THREE.PlaneGeometry(0.06, 0.1);
function confetti(p, n) { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(bitGeo, new THREE.MeshBasicMaterial({ color: ['#ff5a36', '#2f7bff', '#fff', '#19b56b'][i % 4], side: THREE.DoubleSide })); m.position.set(p.x, 0.9, B.END); scene.add(m); bits.push({ m, v: [(Math.random() - 0.5) * 4, 3 + Math.random() * 4, (Math.random() - 0.5) * 3], t: 0, r: Math.random() * 9 }); } }
function over() { phase = 'over'; $('clock').hidden = true; const best = Math.max(...players.map((p) => p.score)), won = players.filter((p) => p.score === best); if (players.length > 1 && best) link.win(won.map((p) => p.s)); sound('win'); sound('cheer'); flash(players.length > 1 && best ? won.map((p) => nameOf(p.s)).join(' and ') + (won.length > 1 ? ' tie' : ' wins') : `${best} points`, players.length > 1 ? `${best} points` : `${players[0].lands} landed, best streak ${players[0].best}`, 5); $('setup').hidden = false; $('go').textContent = 'Go again'; tellAll(); }

const want = new THREE.Vector3(0, 2.6, 6), v = new THREE.Vector3(); let beep = 0;
S.run((dt, time) => {
  if (phase === 'warm' || phase === 'play') {
    left -= dt; $('clock').textContent = phase === 'warm' ? 'Warm-up ' + Math.max(0, Math.ceil(left)) : Math.max(0, Math.ceil(left));
    if (phase === 'play' && left < 5.5 && Math.ceil(left) !== beep) { beep = Math.ceil(left); if (beep > 0) sound('tick'); }
    if (left <= 0) { if (phase === 'warm') { phase = 'play'; left = 60; players.forEach((p) => { p.streak = 0; p.score = 0; p.lands = p.best = 0; }); flash('Go', '', 1.2); sound('good'); tellAll(); } else if (players.every((p) => p.bottle.state === 'ready' || p.bottle.state === 'done') || left < -3) over(); }
    acc += dt; while (acc > DT) { world.step(); acc -= DT; for (const p of players) { const r = p.bottle.after(DT); if (r === 'touch') sound('clunk'); else if (r) result(p, r); if (p.bottle.state === 'done' && (p.wait -= DT) <= 0) p.bottle.home(); } }
  }
  for (const p of players) {
    const t = p.bottle.b.translation(), q = p.bottle.b.rotation(); p.mesh.position.set(t.x, t.y, t.z); p.mesh.quaternion.set(q.x, q.y, q.z, q.w);
    const air = p.bottle.state === 'air', w = p.mesh.userData.water; w.scale.y += ((air ? 1.75 : 1) - w.scale.y) * ease(dt, 9); w.position.y = 0.02 + 0.18 * w.scale.y - B.COM; w.material.opacity = air ? 0.45 : 0.75;
    p.tag.replaceChildren(el('b', '', p.score), el('span', '', nameOf(p.s)), el('div', 's', p.note || (p.streak > 1 ? `${p.streak} in a row` : ''))); pin(p.tag, v.set(p.x, -1.55, 1.35), camera);
  }
  for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t += dt; b.v[1] -= 9 * dt; b.m.position.x += b.v[0] * dt; b.m.position.y += b.v[1] * dt; b.m.position.z += b.v[2] * dt; b.m.rotation.set(b.r + b.t * 7, b.t * 5, 0); if (b.t > 1.8) { scene.remove(b.m); b.m.material.dispose(); bits.splice(i, 1); } }
  const n = Math.max(1, players.length); want.set(phase === 'setup' ? -1.6 : 0, 1.9, Math.max(5.6, (2.2 + n * 1.95) / camera.aspect / 0.62 + 1.2)); camera.position.lerp(want, ease(dt, 3)); camera.lookAt(camera.position.x, 0.35, -1.4);
});
camera.position.copy(want);
window.flipTest = { get state() { return { phase, left, players: players.map((p) => ({ s: p.s, score: p.score, streak: p.streak, note: p.note, st: p.bottle.state, ideal: p.ideal, k: p.k })) }; }, skip() { left = 0.01; } };
