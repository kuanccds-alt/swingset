import { $, onSample, send, live, sound, sensor, touch, pad, dragAim } from '../../shared/simplepad.js';
import { Pointer, Burst, heading, tip } from '../../shared/aim.js';
const aim = new Pointer(16, 14), swing = new Burst(330), arm = new Burst(240); let h = null, q = null, role = 'wait', held = false, spot = [0, 0];
const p = pad({ state: (m) => {
  if (m.role !== role) {
    held = false;
    if (q && m.role === 'field') { aim.centre(q); aim.pitch0 = 0; }
    if (q && (m.role === 'bat' || m.role === 'pitch')) h = heading(q);
    if (m.role === 'pitch') place(0, 0);
  }
  role = m.role;
  $('zone').hidden = role !== 'pitch'; $('centre').hidden = touch || role !== 'field'; $('drag').hidden = !(touch && role === 'field');
  $('main').hidden = !(m.mode === 'start' || role === 'pitch' || (touch && role === 'bat'));
} });
const r2 = (v) => Math.round(v * 100) / 100;
// where the pitcher wants it: -1..1 across and up the strike zone. Only their own phone shows this.
function place(x, y) { spot = [x, y]; $('spot').style.left = `${50 + x * 50}%`; $('spot').style.top = `${50 - y * 50}%`; send({ t: 'spot', x: r2(x), y: r2(y) }); }
let finger = null;
const touchAt = (e) => { const r = $('zone').getBoundingClientRect(), k = (v) => Math.max(-1, Math.min(1, v)); place(k((e.clientX - r.left) / r.width * 2 - 1), k(1 - (e.clientY - r.top) / r.height * 2)); };
$('zone').addEventListener('pointerdown', (e) => { e.preventDefault(); finger = e.pointerId; try { $('zone').setPointerCapture(finger); } catch (x) {} touchAt(e); });
$('zone').addEventListener('pointermove', (e) => { if (e.pointerId === finger) touchAt(e); });
for (const n of ['pointerup', 'pointercancel']) $('zone').addEventListener(n, () => (finger = null));
function pitch(speed) { held = false; sound('whoosh', 0.6); send({ t: 'pitch', x: r2(spot[0]), y: r2(spot[1]), speed: r2(speed) }); }
onSample((s, t) => {
  q = s; if (!h) h = heading(s); aim.read(s);
  if (role === 'field') live({ t: 'glove', x: r2(aim.x / 16), y: r2(aim.y / 14) }); else if (role === 'bat') live({ t: 'pose', v: tip(s, h).map(r2) });
  const b = swing.add(s, sensor.w, h, t), c = arm.add(s, sensor.w, h, t);
  if (b && role === 'bat') {
    // how much the tip of the bat was rising when it moved fastest
    const lift = Math.atan2(b.y, Math.hypot(b.x, b.z)) * 57.3;
    sound('whoosh', 0.9); send({ t: 'swing', power: r2(Math.min(1, (b.speed - 250) / 850)), lift: Math.round(lift), age: Math.round(performance.now() - b.t * 1000) });
  }
  if (c && role === 'pitch' && held && (c.z > 0 || c.y < 0)) pitch(Math.min(1, Math.max(0, (c.speed - 260) / 700)));
});
$('centre').onclick = () => { if (q) { aim.centre(q); } };
p.button(
  () => { if (role === 'bat' && touch) send({ t: 'swing', power: 0.7, lift: 8, age: 0 }); if (role === 'pitch') { held = true; if (q) h = heading(q); } },
  () => { if (role === 'pitch' && held) { if (touch) pitch(0.6); held = false; } });
if (touch) dragAim($('drag'), (d) => live({ t: 'glove', x: r2(d.x / 16), y: r2(d.y / 14) }), 16, 14);
