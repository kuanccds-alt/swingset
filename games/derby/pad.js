import { $, onSample, send, live, sound, sensor, touch, pad, dragAim } from '../../shared/simplepad.js';
import { Pointer, Burst, heading, tip } from '../../shared/aim.js';
const aim = new Pointer(16, 14), burst = new Burst(330); let h = null, q = null, role = 'wait';
const p = pad({ state: (m) => {
  if (m.role !== role && q) { if (m.role === 'field') aim.centre(q); if (m.role === 'bat') h = heading(q); }
  role = m.role; $('centre').hidden = touch || role !== 'field'; if (touch) $('drag').hidden = role !== 'field'; $('main').hidden = m.mode !== 'start' && !(touch && role === 'bat');
} });
const r2 = (v) => Math.round(v * 100) / 100;
onSample((s, t) => {
  q = s; if (!h) h = heading(s); aim.read(s);
  if (role === 'field') live({ t: 'glove', x: r2(aim.x / 16), y: r2(aim.y / 14) }); else live({ t: 'pose', v: tip(s, h).map(r2) });
  const b = burst.add(s, sensor.w, h, t);
  if (b && role === 'bat') {
    // how much the tip of the bat was rising when it moved fastest
    const lift = Math.atan2(b.y, Math.hypot(b.x, b.z)) * 57.3;
    sound('whoosh', 0.9); send({ t: 'swing', power: r2(Math.min(1, (b.speed - 250) / 850)), lift: Math.round(lift), age: Math.round(performance.now() - b.t * 1000) });
  }
});
$('centre').onclick = () => { if (q) aim.centre(q); };
p.button(() => { if (touch && role === 'bat') send({ t: 'swing', power: 0.7, lift: 8, age: 0 }); });
if (touch) { dragAim($('drag'), (d) => live({ t: 'glove', x: r2(d.x / 16), y: r2(d.y / 14) }), 16, 14); $('drag').textContent = 'Drag here to run your glove'; $('drag').hidden = true; }
