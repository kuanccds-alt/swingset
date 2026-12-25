// Shared by the flat (2D canvas) games' big-screen pages: canvas, clock, start screen and turn order.
import { $, el, connect, slots, color, nameOf, flash, sound, clamp, formCard } from './kit.js';
export { $, el, connect, slots, color, nameOf, flash, sound, clamp, formCard };
export const COLORS = window.parent.SEAT_COLORS;
export function canvas(step) {
  const c = $('c'), g = c.getContext('2d'), view = { g, W: 0, H: 0, time: 0 };
  const size = () => { const d = Math.min(devicePixelRatio, 1.75); view.W = innerWidth; view.H = innerHeight; c.width = view.W * d; c.height = view.H * d; g.setTransform(d, 0, 0, d, 0, 0); };
  addEventListener('resize', size); size();
  const cap = window.parent.location.search.includes('relay=') ? 0.4 : 0.05;
  let last = performance.now();
  requestAnimationFrame(function frame(now) {
    requestAnimationFrame(frame);
    const dt = clamp((now - last) / 1000, 0, cap); last = now; view.time += dt; step(dt, view);
  });
  return view;
}
export function text(g, s, x, y, size, fill = '#fff', align = 'center', big = true) {
  g.font = big ? `900 ${size}px Big, Impact, sans-serif` : `700 ${size}px Barlow, sans-serif`;
  g.textAlign = align; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = size * 0.14; g.strokeStyle = 'rgba(24,12,9,.75)'; g.strokeText(s, x, y); g.fillStyle = fill; g.fillText(s, x, y);
}
export function disc(g, x, y, r, fill) { g.fillStyle = fill; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 7); g.fill(); }
export function line(g, pts, stroke, width) { g.strokeStyle = stroke; g.lineWidth = width; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
// Start button, on the big screen and on any phone.
export function setup(label, ready) {
  const go = $('go');
  const refresh = () => { if ($('setup').hidden) return; const n = slots().length; go.textContent = n ? `${label} with ${n === 1 ? 'one player' : n + ' players'}` : 'Waiting for a phone to join'; };
  const start = () => { if (!slots().length || $('setup').hidden) return; $('setup').hidden = true; ready(slots()); };
  go.onclick = start;
  return { refresh, start, again(t = 'Play again') { $('setup').hidden = false; go.textContent = t; } };
}
export function options(id, list, state, key) {
  $(id).replaceChildren(...list.map(([n, v]) => { const b = el('button', '', n); b.setAttribute('aria-pressed', state[key] === v); b.onclick = () => { state[key] = v; options(id, list, state, key); }; return b; }));
}
