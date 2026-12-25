import { THREE, $, stage, mat, mesh, canvasTexture, connect, slots, color, nameOf, flash, sound, clamp, ease, seeded } from '../../shared/kit.js';
import { hand3d } from '../../shared/hand3d.js';
import RAPIER from '../../vendor/rapier.mjs';
import { Tower, faceAxes, rotate, L, W } from './tower.js';

const S = stage({ sky: ['#2b1a12', '#5a3a26'], sun: [9, 26, 14], sunPower: 2.2, ambient: 1.5, shadow: 16, far: 200 }), { scene, camera } = S;
const rnd = seeded(11);
const grain = (base, line) => canvasTexture(256, 64, (g) => {
  g.fillStyle = base; g.fillRect(0, 0, 256, 64); g.strokeStyle = line;
  for (let i = 0; i < 22; i++) { g.globalAlpha = 0.15 + rnd() * 0.35; g.lineWidth = 0.6 + rnd() * 2; const y = rnd() * 64; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(80, y + rnd() * 8 - 4, 170, y + rnd() * 8 - 4, 256, y + rnd() * 6 - 3); g.stroke(); }
});
const table = mesh(new THREE.BoxGeometry(60, 1, 60), new THREE.MeshStandardMaterial({ map: canvasTexture(512, 512, (g) => { g.fillStyle = '#3f6b52'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 9000; i++) { g.fillStyle = rnd() > 0.5 ? '#477660' : '#386048'; g.fillRect(rnd() * 512, rnd() * 512, 2, 2); } }, [4, 4]), roughness: 0.95 }), 0, -0.5, 0, scene, false);
const woods = [grain('#e3b878', '#9a6a34'), grain('#d9aa6a', '#8a5a2a'), grain('#e9c48a', '#a8763c'), grain('#d4a060', '#7c4e22')];

let T = null, phase = 'setup', turn = 0, order = [], meshes = [], overText = '';
const hand = hand3d('#ff5a36'); hand.g.visible = false; scene.add(hand.g);
const guide = mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 8), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.55, depthWrite: false }), 0, 0, 0, scene, false);
const dot = mesh(new THREE.SphereGeometry(0.13, 12, 8), new THREE.MeshBasicMaterial({ color: '#fff', depthTest: false }), 0, 0, 0, scene, false); dot.renderOrder = 5;
guide.visible = dot.visible = false;

function build() {
  meshes.forEach((m) => scene.remove(m));
  T = new Tower(RAPIER, Math.random);
  meshes = T.blocks.map((b) => {
    const side = new THREE.MeshStandardMaterial({ map: woods[b.id % 4], roughness: 0.55 });
    side.color.setScalar(0.86 + b.tone * 0.18);
    const m = mesh(new THREE.BoxGeometry(L, b.h * 0.985, W * 0.985), side, 0, 0, 0, scene);
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: '#6b4522', transparent: true, opacity: 0.6 })));
    return m;
  });
  place();
}
function place() { T.blocks.forEach((b, i) => { meshes[i].position.copy(b.body.translation()); meshes[i].quaternion.copy(b.body.rotation()); }); }

const active = () => order[turn % order.length];
function start() {
  if (!slots().length) return;
  build(); order = slots(); turn = 0; phase = 'play'; $('setup').hidden = true; $('score').hidden = false; hand.g.visible = true;
  handFor(active()); flash(`${nameOf(active())}'s go`, 'Poke or grab a block, then put it on top', 2.5, color(active())); hud(); tellAll();
}
function handFor(s) {
  T.pose = { x: 0, y: 0.45, d: 0, roll: 0 }; T.grip(false);
  hand.wrist.children[hand.wrist.children.length - 1].material.color.set(color(s));
}
function hud() {
  $('who').replaceChildren(...(phase === 'play' ? [Object.assign(document.createElement('b'), { textContent: nameOf(active()) }), Object.assign(document.createElement('span'), { textContent: T.taken ? 'Put it on top' : 'Take a block' })] : []));
  if (phase === 'play') $('who').firstChild.style.color = color(active());
  $('score').firstChild.textContent = T ? T.moves : 0;
}
function over(by) {
  phase = 'over'; const others = order.filter((s) => s !== by);
  overText = order.length === 1 ? `The tower fell after ${T.moves} ${T.moves === 1 ? 'block' : 'blocks'}.` : `${nameOf(by)} brought it down after ${T.moves} blocks.`;
  flash('Timber', overText, 4, color(by)); sound('gutter'); if (others.length) link.win(others);
  guide.visible = dot.visible = hand.g.visible = false; hud(); tellAll();
  setTimeout(() => { if (phase === 'over') { $('setup').hidden = false; $('msg').textContent = overText; $('go').textContent = 'Build it again'; } }, 4500);
}

const state = (s) => ({ t: 'state', phase, mine: phase === 'play' && s === active(), turn: phase === 'play' ? nameOf(active()) : '', hold: !!(T && T.held), text: overText });
const tellAll = () => slots().forEach((s) => link.send(s, state(s)));
const buzz = (p, c) => link.send(active(), { t: 'buzz', p, c });
function next() {
  turn = (turn + 1) % order.length; handFor(active()); hud(); tellAll();
  if (order.length > 1) { flash(`${nameOf(active())}'s go`, '', 2, color(active())); sound('ready'); }
}
function handle() {
  for (const e of T.drain()) {
    if (e.type === 'grab') { sound('tick'); buzz(30); tellAll(); }
    else if (e.type === 'release') { sound('land'); tellAll(); }
    else if (e.type === 'no') { flash('', e.why, 1.8, '#ffd21a'); buzz([40, 60, 40], '#ffc21a'); }
    else if (e.type === 'turn') sound('whoosh', 0.3);
    else if (e.type === 'out') { sound('clunk'); hud(); }
    else if (e.type === 'placed') { sound('good'); flash('Nice', `${T.moves} moved`, 1.4); next(); }
    else if (e.type === 'fall') over(active());
  }
}
const link = connect({
  join(s) { if (phase === 'play' && !order.includes(s)) order.push(s); link.send(s, state(s)); lobby(); },
  leave(s) {
    if (phase === 'play') { const was = active(); order = order.filter((x) => x !== s); if (!order.length) { phase = 'setup'; $('setup').hidden = false; hand.g.visible = guide.visible = dot.visible = false; } else { turn = Math.max(0, order.indexOf(was === s ? order[turn % order.length] : was)); if (was === s) handFor(active()); } hud(); tellAll(); }
    lobby();
  },
  data(s, m) {
    if (m.t === 'start') { if (phase !== 'play') start(); return; }
    if (phase !== 'play' || s !== active()) return;
    const num = (v, lo, hi) => clamp(+v || 0, lo, hi);
    if (m.x != null) T.pose = { x: num(m.x, -1, 1), y: (num(m.y, -1, 1) + 1) / 2, d: num(m.d, 0, 1), roll: -num(m.r, -180, 180) };
    if (m.t === 'grip') { T.grip(!!m.on); handle(); link.send(s, state(s)); }
    if (m.t === 'turn') { T.turn(m.d < 0 ? -1 : 1); handle(); }
  },
});
function lobby() { if (phase === 'setup') $('go').textContent = slots().length ? `Build the tower${slots().length > 1 ? ` for ${slots().length}` : ''}` : 'Waiting for a phone to join'; }
$('go').onclick = start;

// ---- camera and hand ----
const look = new THREE.Vector3(0, 5, 0), eye = new THREE.Vector3(), tmp = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
let viewA = 0.5, top = 11, lit = null;
function frame(dt, time) {
  if (phase === 'play') {
    T.step(dt); handle();
    for (const b of T.blocks) if (b.body.translation().y < -5) b.body.setTranslation({ x: 9, y: 2, z: 0 }, true);
  } else if (phase === 'over') T.step(dt);
  if (T) place();
  top += ((T ? Math.max(10.5, phase === 'play' ? T.height() : 6) : 11) - top) * ease(dt, 2);
  // the view stands a little to one side of your hand, so you can judge how deep you are
  const want = (T && phase !== 'setup' ? T.angle : time * 0.12) + 0.52;
  viewA += (want - viewA) * ease(dt, 5);
  const t = Math.tan(camera.fov * Math.PI / 360), dist = Math.max((top + 5) / 2 / t, 9 / (t * camera.aspect)) * 1.08;
  eye.set(Math.sin(viewA) * dist, top / 2 + dist * 0.36, Math.cos(viewA) * dist);
  camera.position.copy(eye); look.set(0, top / 2 - 0.2, 0); camera.lookAt(look);
  if (phase !== 'play') return;
  const at = T.tipAt(), { n } = faceAxes(T.angle);
  hand.g.position.copy(at); hand.g.rotation.set(0, T.angle, 0); hand.wrist.rotation.z = T.pose.roll * Math.PI / 180;
  const pinch = T.gripping ? 1 : 0; hand.thumb.position.x += ((pinch ? 0.32 : 0) - hand.thumb.position.x) * ease(dt, 16); hand.thumb.position.z += ((pinch ? -0.75 : 0) - hand.thumb.position.z) * ease(dt, 16);
  // what the finger is lined up with
  let aim = T.held ? null : T.under(), far = 0;
  if (!T.held) {
    const dir = { x: -n.x, y: 0, z: -n.z };
    const hit = T.world.castRay(new RAPIER.Ray(at, dir), 12, true, undefined, undefined, undefined, T.finger);
    far = hit ? hit.timeOfImpact : 0;
    if (!aim && hit) aim = T.blocks.find((b) => b.body.collider(0).handle === hit.collider.handle) || null;
  }
  if (lit && lit !== aim) meshes[lit.id].material.emissive.set('#000');
  lit = aim; if (aim) meshes[aim.id].material.emissive.set(T.mayTake(aim) ? '#3c5a14' : '#6a1408');
  guide.visible = dot.visible = !T.held && far > 0.05;
  if (guide.visible) { guide.scale.set(1, far, 1); guide.position.set(at.x - n.x * far / 2, at.y, at.z - n.z * far / 2); guide.quaternion.setFromUnitVectors(UP, tmp.set(n.x, 0, n.z)); dot.position.set(at.x - n.x * far, at.y, at.z - n.z * far); }
}
(async () => {
  await RAPIER.init(); build(); lobby(); S.run(frame);
  window.jengaTest = { get T() { return T; }, get state() { return { phase, turn: order.length ? active() : -1, moves: T.moves }; }, start };
})();
