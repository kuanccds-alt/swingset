import { $, onSample, send, live, sound, sensor, touch, pad } from '../../shared/simplepad.js';
import { heading } from '../../shared/aim.js';
import { mul, axisAngle } from '../../shared/swing.js';
let h = null, q = null, fighting = false, stick = [0, 0], lastSwish = 0;
const p = pad({ state: (m) => {
  const now = m.mode === 'fight'; if (now && !fighting && q) h = heading(q); fighting = now;
  $('move').hidden = !now; $('centre').hidden = !now || touch; $('drag').hidden = !(now && touch); $('main').hidden = now;
} });
p.button(() => {});
// The sword is the phone, turned so that "the way you were facing" is "towards your opponent".
function pose(s) {
  const turn = Math.atan2(h[0], -h[2]), w = mul(axisAngle(0, 1, 0, turn), s);
  return w.map((n) => Math.round(n * 1000) / 1000);
}
let drag = null;
const sendNow = () => live({ t: 'pose', q: drag || (q ? pose(q) : null), m: stick });
onSample((s, t) => {
  q = s; if (!h) h = heading(s); sendNow();
  if (fighting && Math.hypot(...sensor.w) > 6 && t - lastSwish > 0.45) { lastSwish = t; sound('whoosh', Math.min(1, Math.hypot(...sensor.w) / 14)); }
});
$('centre').onclick = () => { if (q) h = heading(q); };
function area(node, moved, end) {
  let id = null;
  const at = (e) => { const r = node.getBoundingClientRect(); return [Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / (r.width * 0.33))), Math.max(-1, Math.min(1, -(e.clientY - r.top - r.height / 2) / (r.height * 0.33)))]; };
  node.addEventListener('pointerdown', (e) => { e.preventDefault(); id = e.pointerId; try { node.setPointerCapture(id); } catch (x) {} moved(at(e)); });
  node.addEventListener('pointermove', (e) => { if (e.pointerId === id) moved(at(e)); });
  const off = (e) => { if (e.pointerId === id) { id = null; end(); } }; node.addEventListener('pointerup', off); node.addEventListener('pointercancel', off);
}
function knob([x, y]) { $('knob').style.transform = `translate(${x * 90}px,${-y * 60}px)`; }
area($('move'), (v) => { stick = v.map((n) => Math.round(n * 100) / 100); knob(stick); sendNow(); }, () => { stick = [0, 0]; knob(stick); if (q) sendNow(); else live({ t: 'pose', q: drag, m: stick }); });
setInterval(() => { if (fighting && (stick[0] || stick[1] || touch)) sendNow(); }, 100);
// No motion sensors: the finger's position stands in for the way the sword points.
if (touch) area($('drag'), ([x, y]) => { drag = mul(axisAngle(0, 1, 0, -x * 1.4), axisAngle(1, 0, 0, -1.55 + y * 1.3)).map((n) => Math.round(n * 1000) / 1000); sendNow(); }, () => {});
