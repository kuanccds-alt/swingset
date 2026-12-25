import { THREE, $, stage, mat, mesh, canvasTexture, connect, slots, color, nameOf, flash, sound, clamp, ease, seeded } from '../../shared/kit.js';
import { hand3d } from '../../shared/hand3d.js';
import RAPIER from '../../vendor/rapier.mjs';
import { Connect, COLS, ROWS, GAP, R, THICK, TOP, colX, rowY } from './sim.js';

const S = stage({ sky: ['#162036', '#31476b'], sun: [-8, 22, 16], sunPower: 2.1, ambient: 1.6, shadow: 14, far: 150 }), { scene, camera } = S;
const rnd = seeded(5);
const cloth = canvasTexture(512, 512, (g) => { g.fillStyle = '#8a5a34'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 260; i++) { g.strokeStyle = rnd() > 0.5 ? '#9c6a40' : '#74492a'; g.globalAlpha = 0.5; g.lineWidth = 1 + rnd() * 3; const y = rnd() * 512; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(170, y + rnd() * 30 - 15, 340, y + rnd() * 30 - 15, 512, y); g.stroke(); } }, [2, 2]);
mesh(new THREE.BoxGeometry(18.4, 1, 16), new THREE.MeshStandardMaterial({ map: cloth, roughness: 0.6 }), 0, -0.5, 1.5, scene, false);

// the frame: two blue faces with a hole at every place a counter can sit
const BLUE = mat('#1d52c4', { roughness: 0.35 });
const face = new THREE.Shape(); face.moveTo(-4.1, 0.35); face.lineTo(4.1, 0.35); face.lineTo(4.1, TOP); face.lineTo(-4.1, TOP);
for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) { const hole = new THREE.Path(); hole.absarc(colX(c), rowY(r), R * 0.84, 0, Math.PI * 2, true); face.holes.push(hole); }
const faceGeo = new THREE.ExtrudeGeometry(face, { depth: 0.12, bevelEnabled: false, curveSegments: 28 });
mesh(faceGeo, BLUE, 0, 0, THICK / 2 + 0.03, scene); mesh(faceGeo, BLUE, 0, 0, -THICK / 2 - 0.15, scene);
for (let c = 0; c <= COLS; c++) mesh(new THREE.BoxGeometry(0.07, TOP - 0.35, THICK), BLUE, (c - 3.5) * GAP, (TOP + 0.35) / 2, 0, scene);
for (const s of [-1, 1]) { mesh(new THREE.BoxGeometry(0.45, TOP + 0.3, 0.75), BLUE, s * 4.32, (TOP + 0.3) / 2, 0, scene); mesh(new THREE.BoxGeometry(0.7, 0.35, 3), BLUE, s * 4.35, 0.18, 0, scene); }
// a marker over the slot you are lined up with
const arrow = mesh(new THREE.ConeGeometry(0.3, 0.55, 4), new THREE.MeshBasicMaterial({ color: '#fff' }), 0, TOP + 3, 0, scene, false); arrow.rotation.x = Math.PI; arrow.visible = false;

const HEX = ['#e8382f', '#ffc61a'], NAMES = ['Red', 'Yellow'];
const discGeo = new THREE.CylinderGeometry(R, R, THICK, 36), rimGeo = new THREE.TorusGeometry(R * 0.66, 0.045, 8, 32);
const discMats = HEX.map((c) => mat(c, { roughness: 0.3 }));
let K = null, meshes = [], hands = [], rings = [], phase = 'setup', players = [], text = '', first = 0, botT = 0;
const bot = (p) => players[p] == null;
const who = (p) => (bot(p) ? 'Computer' : nameOf(players[p]));

function setup() {
  K = new Connect(RAPIER);
  meshes = K.discs.map((d) => { const g = new THREE.Group(); mesh(discGeo, discMats[d.p], 0, 0, 0, g); for (const s of [-1, 1]) { const r = mesh(rimGeo, discMats[d.p], 0, s * THICK / 2, 0, g, false); r.rotation.x = Math.PI / 2; } scene.add(g); return g; });
  hands = [0, 1].map((p) => { const h = hand3d(HEX[p], 0.62); h.g.visible = false; scene.add(h.g); return h; });
  rings = [0, 1, 2, 3].map(() => { const r = mesh(new THREE.TorusGeometry(R * 1.05, 0.07, 8, 36), new THREE.MeshBasicMaterial({ color: '#fff' }), 0, 0, 0, scene, false); r.visible = false; return r; });
}
function start() {
  const here = slots(); if (!here.length) return;
  K.reset(); K.hands.forEach((h) => { h.x = h.to.x = h.p ? 4 : -4; h.y = h.to.y = 2.5; h.z = h.to.z = 5; });
  players = [here[0], here[1] ?? null];
  if (here.length > 1 && first % 2) players.reverse();          // take turns at going first
  K.turn = here.length > 1 ? 0 : first % 2; first++;
  phase = 'play'; $('setup').hidden = true; hands.forEach((h, p) => (h.g.visible = true));
  announce(); hud(); tellAll();
}
const announce = () => flash(`${who(K.turn)}'s go`, `${NAMES[K.turn]} counters`, 1.8, HEX[K.turn]);
function hud() {
  if (phase !== 'play') return $('who').replaceChildren();
  const b = document.createElement('b'), s = document.createElement('span'); b.textContent = who(K.turn); b.style.color = HEX[K.turn]; s.textContent = `${NAMES[K.turn]} to play`; $('who').replaceChildren(b, s);
}
const state = (s) => { const p = players.indexOf(s); return { t: 'state', phase, seat: p < 0 ? null : p, turn: phase === 'play' && p === K.turn, hold: p >= 0 && !!K.hands[p].held, colour: p < 0 ? '' : NAMES[p], other: phase === 'play' ? who(K.turn) : '', text }; };
const tell = (s) => link.send(s, state(s));
const tellAll = () => slots().forEach(tell);
const buzz = (p, pat, c) => { if (!bot(p)) link.send(players[p], { t: 'buzz', p: pat, c }); };
function handle() {
  for (const e of K.drain()) {
    if (e.type === 'grab') { sound('tick'); buzz(e.p, 25); if (!bot(e.p)) tell(players[e.p]); }
    else if (e.type === 'clack') sound(e.hard ? 'clunk' : 'tick');
    else if (e.type === 'miss' || e.type === 'slip') { sound('drop'); if (e.type === 'slip') flash('', 'It slipped. Move gently.', 1.6, HEX[e.p]); if (!bot(e.p)) tell(players[e.p]); }
    else if (e.type === 'drop') { sound('land'); if (!bot(e.p)) tell(players[e.p]); }
    else if (e.type === 'turn') { announce(); hud(); tellAll(); }
    else if (e.type === 'win') {
      phase = 'over'; arrow.visible = false;
      text = e.p < 0 ? 'A draw' : `${who(e.p)} wins`;
      flash(text, e.p < 0 ? 'The frame is full' : 'Four in a row', 4, e.p < 0 ? '#fff' : HEX[e.p]); sound(e.p >= 0 && bot(e.p) ? 'bad' : 'win');
      if (e.p >= 0 && !bot(e.p)) link.win([players[e.p]]);
      hud(); tellAll();
      setTimeout(() => { if (phase !== 'over') return; K.spill(); sound('gutter'); $('setup').hidden = false; $('msg').textContent = `${text}. The counters are back on the table.`; $('go').textContent = 'Play again'; }, 4500);
    }
  }
}
const link = connect({
  join(s) { if (phase === 'play' && !players.includes(s) && players[1] == null) { players[1] = s; K.plan = null; if (K.hands[1].held) K.grip(1, false); hud(); } tell(s); lobby(); },
  leave(s) {
    const p = players.indexOf(s);
    if (p >= 0) { if (K.hands[p].held) K.grip(p, false); K.hands[p].grip = false; players[p] = null; if (players.every((x) => x == null)) { phase = 'setup'; $('setup').hidden = false; hands.forEach((h) => (h.g.visible = false)); } hud(); tellAll(); }
    lobby();
  },
  data(s, m) {
    if (m.t === 'start') { if (phase !== 'play') start(); return; }
    const p = players.indexOf(s); if (phase !== 'play' || p < 0) return;
    const num = (v, lo, hi) => clamp(+v || 0, lo, hi);
    if (m.u != null) K.move(p, num(m.u, -1, 1), num(m.v, -1, 1), num(m.r, -180, 180));
    if (m.t === 'grip') {
      // start from where the phone is pointing now, not where the hand has got to
      const h = K.hands[p]; if (m.on) { h.x = h.to.x; h.z = h.to.z; }
      K.grip(p, !!m.on); handle(); tell(s);
    }
  },
});
function lobby() { if (phase === 'setup') $('go').textContent = slots().length ? (slots().length > 1 ? 'Play each other' : 'Play the computer') : 'Waiting for a phone to join'; }
$('go').onclick = start;

const look = new THREE.Vector3(0, 4.3, 0.9);
function camSet() { const t = Math.tan(camera.fov * Math.PI / 360), dist = Math.max(7 / t, 8.4 / (t * camera.aspect)); camera.position.set(0, look.y + dist * 0.38, dist * 0.93); camera.lookAt(look); }
camSet(); addEventListener('resize', camSet);
function frame(dt, time) {
  if (phase === 'play' && bot(K.turn) && !K.plan && !K.falling) { if ((botT += dt) > 0.9) { botT = 0; K.play(K.turn); } } else botT = 0;
  K.step(dt); handle();
  K.discs.forEach((d, i) => { meshes[i].position.copy(d.body.translation()); meshes[i].quaternion.copy(d.body.rotation()); });
  arrow.visible = false; rings.forEach((r) => (r.visible = false));
  K.hands.forEach((h, p) => {
    const m = hands[p];
    // fingers come down from above and behind the counter
    m.g.position.set(h.x, h.y + 0.05, h.z); m.g.rotation.set(-0.95, 0, 0); m.wrist.rotation.z = h.roll * Math.PI / 180;
    m.thumb.position.x += ((h.grip ? 0.2 : 0) - m.thumb.position.x) * ease(dt, 16); m.thumb.position.z += ((h.grip ? -0.45 : 0) - m.thumb.position.z) * ease(dt, 16);
    if (phase !== 'play' || p !== K.turn) return;
    if (h.held) { const c = K.slot(h); if (c >= 0) { arrow.visible = true; arrow.position.set(colX(c), TOP + 3.1 + Math.sin(time * 8) * 0.12, 0); arrow.material.color.set(HEX[p]); } }
    else if (!bot(p)) { const d = K.near(h); if (d) { rings[0].visible = true; rings[0].position.copy(d.body.translation()); rings[0].quaternion.copy(d.body.rotation()); rings[0].rotateX(Math.PI / 2); } }
  });
  if (K.line && phase === 'over') K.line.slice(0, 4).forEach(([c, r], i) => { rings[i].visible = Math.floor(time * 4) % 2 === 0; rings[i].position.set(colX(c), rowY(r), THICK / 2 + 0.18); rings[i].rotation.set(0, 0, 0); });
}
(async () => {
  await RAPIER.init(); setup(); lobby(); S.run(frame);
  window.c4Test = { get K() { return K; }, get state() { return { phase, turn: K.turn, winner: K.winner, board: K.board.map((c) => [...c]) }; }, start };
})();
