// A phone as a hand: point to move it, twist to turn it. Used by Jenga and Connect 4.
import { $, onSample, touch, hold } from './padkit.js';
import { rot } from './swing.js';
const D = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = (a) => ((a + 540) % 360) - 180;

function read(q) {
  const f = rot(q, [0, 1, 0]), n = rot(q, [0, 0, 1]);                     // the way the phone points, and the way its screen faces
  const yaw = Math.atan2(f[0], -f[2]) / D, pitch = Math.asin(clamp(f[1], -1, 1)) / D;
  let right = [-f[2], 0, f[0]]; const l = Math.hypot(...right); if (l < 0.2) return { yaw, pitch, roll: null }; right = right.map((v) => v / l);
  const up = [right[1] * f[2] - right[2] * f[1], right[2] * f[0] - right[0] * f[2], right[0] * f[1] - right[1] * f[0]];
  const roll = Math.atan2(n[0] * right[0] + n[1] * right[1] + n[2] * right[2], n[0] * up[0] + n[1] * up[1] + n[2] * up[2]) / D;
  return { yaw, pitch, roll };
}

// x runs -1 (left) to 1, y -1 (down) to 1, r is the twist in degrees. The hand trembles exactly as much as yours does.
export function handPad({ moved, halfYaw = 28, halfPitch = 24, drag, twist, centre }) {
  const h = { x: 0, y: 0, r: 0 }; let zero = null, raw = null;
  onSample((q) => {
    const s = read(q); raw = s;
    if (!zero) zero = { yaw: s.yaw - h.x * halfYaw, pitch: s.pitch - h.y * halfPitch };
    const dx = wrap(s.yaw - zero.yaw) / halfYaw, dy = (s.pitch - zero.pitch) / halfPitch;
    // pointing past the edge drags the centre along, so the hand never gets lost out there
    if (Math.abs(dx) > 1) zero.yaw += (dx - Math.sign(dx)) * halfYaw;
    if (Math.abs(dy) > 1) zero.pitch += (dy - Math.sign(dy)) * halfPitch;
    const tx = clamp(dx, -1, 1), ty = clamp(dy, -1, 1), k = clamp(Math.hypot(tx - h.x, ty - h.y) * 5, 0.08, 0.85);   // calm when still, quick when moving
    h.x += (tx - h.x) * k; h.y += (ty - h.y) * k; if (s.roll != null) h.r += wrap(s.roll - h.r) * 0.35;
    moved();
  });
  centre.onclick = () => { h.x = 0; h.y = 0; if (raw) zero = { yaw: raw.yaw, pitch: raw.pitch }; else { h.r = 0; twist.value = 0; } moved(); };
  if (touch) {                                             // no motion sensors: drag to move, slide to twist
    drag.hidden = twist.hidden = false; let a = null;
    drag.addEventListener('pointerdown', (e) => { e.preventDefault(); try { drag.setPointerCapture(e.pointerId); } catch (x) {} a = [e.clientX, e.clientY]; });
    drag.addEventListener('pointermove', (e) => { if (!a) return; h.x = clamp(h.x + (e.clientX - a[0]) / (drag.clientWidth * 0.7), -1, 1); h.y = clamp(h.y - (e.clientY - a[1]) / (drag.clientHeight * 0.9), -1, 1); a = [e.clientX, e.clientY]; moved(); });
    drag.addEventListener('pointerup', () => (a = null)); drag.addEventListener('pointercancel', () => (a = null));
    twist.oninput = () => { h.r = +twist.value; moved(); };
  }
  return h;
}
// Hold to grip with motion on; with no sensors the thumb is busy, so it toggles.
export function gripButton(node, label, changed) {
  let on = false;
  const set = (v) => { if (v === on) return; on = v; node.classList.toggle('down', on); node.textContent = on ? (touch ? 'Let go' : 'Holding') : label; if (navigator.vibrate) navigator.vibrate(on ? 15 : 8); changed(on); };
  if (touch) node.onclick = () => set(!on); else hold(node, () => set(true), () => set(false));
  return { get on() { return on; }, set, reset() { on = false; node.classList.remove('down'); node.textContent = label; } };
}
export { touch };
