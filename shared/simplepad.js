// The phone side of the four aiming and swinging games. The big screen says what to show; this sends motion back.
import { $, onSample, onMessage, send, live, buzz, say, card, sensor, hold, touch, sound } from './padkit.js';
export { $, onSample, onMessage, send, live, buzz, say, card, sensor, touch, sound };
export function pad({ state, form } = {}) {
  let st = { on: false };
  onMessage((m) => {
    if (m.t === 'state') {
      st = m; say(m.title, touch && m.touch ? m.touch : m.text); $('main').textContent = m.btn; $('main').disabled = !m.on;
      if (m.buzz) buzz(m.buzz, m.flash || '#ffc21a'); if (m.sound) sound(m.sound); if (state) state(m);
    } else if (m.t === 'form') { card(m.rows, m.tip); if (form) form(m); }
    else if (m.t === 'buzz') { buzz(m.p, m.c); if (m.s) sound(m.s); }
  });
  return { get st() { return st; },
    button(down, up = () => {}) { hold($('main'), () => { if (st.on) { if (st.mode === 'start') send({ t: 'start' }); else down(); } }, (e, c) => { if (st.mode !== 'start') up(c); }); } };
}
// No motion sensors: drag anywhere on the pad to stand in for pointing.
export function dragAim(node, moved, spanX, spanY) {
  const p = { x: 0, y: 0 }; let a = null; node.hidden = false;
  node.addEventListener('pointerdown', (e) => { e.preventDefault(); try { node.setPointerCapture(e.pointerId); } catch (x) {} a = [e.clientX, e.clientY]; });
  node.addEventListener('pointermove', (e) => { if (!a) return; p.x = Math.max(-spanX, Math.min(spanX, p.x + (e.clientX - a[0]) / node.clientWidth * spanX * 1.6)); p.y = Math.max(-spanY, Math.min(spanY, p.y - (e.clientY - a[1]) / node.clientHeight * spanY * 1.6)); a = [e.clientX, e.clientY]; moved(p); });
  const off = () => (a = null); node.addEventListener('pointerup', off); node.addEventListener('pointercancel', off);
  return p;
}
