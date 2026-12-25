import { $, onSample, send, live, sound, sensor, touch, pad, dragAim } from '../../shared/simplepad.js';
import { Pointer, Burst, heading } from '../../shared/aim.js';
const aim = new Pointer(20, 16), burst = new Burst(230); let q = null, held = false, past = [];
const p = pad({ state: (m) => { if (!m.on) held = false; $('centre').hidden = touch || !m.on; } });
const r1 = (v) => Math.round(v * 10) / 10;
function toss(x, y, speed) { held = false; past = []; sound('whoosh', 0.5); send({ t: 'toss', x: r1(x), y: r1(y), speed: Math.round(speed) }); }
onSample((s, t) => {
  q = s; const spin = Math.hypot(...sensor.w) * 57.3;
  aim.read(s);
  past.push({ t, x: aim.x, y: aim.y, spin }); while (past.length && t - past[0].t > 2) past.shift();
  live({ t: 'aim', x: r1(aim.x), y: r1(aim.y) });
  const b = burst.add(s, sensor.w, heading(s), t);
  // a forward flick tips the top of the phone forward and down; drawing the hand back does not count
  if (!b || !held || !(b.z > 0 || b.y < 0)) return;
  // The flick itself moves the phone, so the dart goes where the hand was resting just before it.
  // the latest spot where the hand had been still for a moment; the top of the back-swing is too brief to count
  const still = (k) => k.t < b.t - 0.12 && past.every((o) => o.t > k.t || o.t < k.t - 0.18 || o.spin < 40) && past[0].t <= k.t - 0.18;
  const at = [...past].reverse().find(still) || past.find((k) => b.t - k.t < 0.55) || past[0];
  toss(at.x, at.y, b.speed);
});
$('centre').onclick = () => { if (q) aim.centre(q); };
if (touch) dragAim($('drag'), (d) => { aim.x = d.x; aim.y = d.y; live({ t: 'aim', x: r1(d.x), y: r1(d.y) }); }, 20, 18);
p.button(() => { held = true; send({ t: 'hold' }); }, () => { if (!held) return; if (touch) return toss(aim.x, aim.y, 520); held = false; send({ t: 'ease' }); });
