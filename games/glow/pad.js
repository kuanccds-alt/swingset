import { $, onSample, send, live, sensor, touch, pad } from '../../shared/simplepad.js';
import { heading } from '../../shared/aim.js';
import { mul, axisAngle, rot, unit } from '../../shared/swing.js';
import { Swipe } from './swipe.js';
import { COLORS, ARROWS, nearest } from './songs.js';

const swipes = new Swipe();
let ways = 4;
let h = null, q = null, playing = false, shown = 0;
document.body.classList.toggle('touching', touch);
const p = pad({ state: (m) => {
  playing = !m.menu; ways = m.ways || 4; document.body.classList.toggle('playing', playing);
  $('pick').hidden = $('pick2').hidden = !m.menu; $('drag').hidden = !touch; if (!playing) $('last').textContent = '';
} });
// Start is a tap with the phone pointed at the screen, so it also sets which way is forward.
p.button(() => {});
$('main').addEventListener('pointerdown', () => centre(false));
// "Forward" is where the top of the phone points. If it is held straight up, go by the back of the phone instead.
function centre(say) {
  if (!q) return; const top = rot(q, [0, 1, 0]);
  h = Math.hypot(top[0], top[2]) > 0.45 ? unit([top[0], 0, top[2]]) : heading(q);
  if (say) send({ t: 'centred' });
}
$('centre').onclick = () => centre(true);
$('prev').onclick = () => send({ t: 'song', d: -1 });
$('next').onclick = () => send({ t: 'song', d: 1 });
$('easier').onclick = () => send({ t: 'level', d: -1 });
$('harder').onclick = () => send({ t: 'level', d: 1 });

function cut(a, speed, age) {
  send({ t: 'swipe', a: Math.round(a * 100) / 100, s: Math.round(speed * 10) / 10, age: Math.round(age * 1000) / 1000 });
  const d = nearest(a, ways);
  $('last').textContent = ARROWS[d]; $('last').style.color = COLORS[d];
  clearTimeout(shown); shown = setTimeout(() => ($('last').textContent = ''), 450);
}
onSample((s, t) => {
  q = s; if (!h) centre(false);
  const turn = axisAngle(0, 1, 0, Math.atan2(h[0], -h[2])), mine = mul(turn, s), w = rot(turn, sensor.w);
  const hit = swipes.add(mine, w, t); if (hit) cut(hit.a, hit.speed, Math.max(0, performance.now() / 1000 - hit.t));
  live({ t: 'pose', q: mine.map((n) => Math.round(n * 1000) / 1000) });
});
// No motion sensors: swipe on the pad instead.
if (touch) {
  let a = null; const node = $('drag'); node.hidden = false;
  node.addEventListener('pointerdown', (e) => { e.preventDefault(); try { node.setPointerCapture(e.pointerId); } catch (x) {} a = [e.clientX, e.clientY]; });
  node.addEventListener('pointermove', (e) => { if (!a) return; const dx = e.clientX - a[0], dy = a[1] - e.clientY; if (Math.hypot(dx, dy) > 45) { cut(Math.atan2(dy, dx), 7, 0); a = null; } });
  for (const n of ['pointerup', 'pointercancel']) node.addEventListener(n, () => (a = null));
}
