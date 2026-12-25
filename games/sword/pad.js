import { $, onSample, send, live, sound, sensor, touch, pad, buzz } from '../../shared/simplepad.js';
import { Burst, heading, tip, direction } from '../../shared/aim.js';
const burst = new Burst(280); let h = null, q = null;
const p = pad({ state: (m) => { $('centre').hidden = touch || m.mode !== 'fight'; } });
const r2 = (v) => Math.round(v * 100) / 100;
function strike(dir, power) { sound('whoosh', power); send({ t: 'swing', dir, power: r2(power) }); }
onSample((s, t) => {
  q = s; if (!h) h = heading(s);
  live({ t: 'pose', v: tip(s, h).map(r2) });
  const b = burst.add(s, sensor.w, h, t);
  if (b && p.st.mode === 'fight') strike(direction(b), Math.min(1, b.speed / 900));
});
$('centre').textContent = 'Point forward and tap to re-centre';
$('centre').onclick = () => { if (q) h = heading(q); };
p.button(() => {});
if (touch) { // no sensors: swipe on the pad
  let a = null; const d = $('drag'); d.hidden = false; d.textContent = 'Swipe here: left, right, up or down';
  d.addEventListener('pointerdown', (e) => { try { d.setPointerCapture(e.pointerId); } catch (x) {} a = [e.clientX, e.clientY]; });
  d.addEventListener('pointerup', (e) => { if (!a) return; const x = e.clientX - a[0], y = a[1] - e.clientY; a = null; if (Math.hypot(x, y) > 30) strike(direction({ x, y }), 0.7); });
}
