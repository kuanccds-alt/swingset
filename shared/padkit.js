// Shared by the new games' phone pages: sensors, link, buttons, buzz and the form card.
import { Sensor } from './swing.js';
import { sound, unlock } from './sound.js';
export { sound };
export const $ = (id) => document.getElementById(id);
export const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
export const shell = window.SHELL, sensor = new Sensor(), touch = !shell.motion;
document.body.style.setProperty('--c', shell.color);
const listeners = [];
let last = 0;
addEventListener('deviceorientation', (e) => {
  if (e.beta == null) return; const t = e.timeStamp / 1000;
  if (!sensor.orientation(e.alpha, e.beta, e.gamma, t)) return;
  const dt = Math.min(0.1, t - (last || t)); last = t; listeners.forEach((f) => f(sensor.q, t, dt));
});
addEventListener('devicemotion', (e) => sensor.motion(e.acceleration, e.accelerationIncludingGravity));
export const onSample = (f) => listeners.push(f);
let handler = () => {}; const early = [];
const link = shell.attach((m) => (ready ? handler(m) : early.push(m))); let ready = false;
export const onMessage = (f) => { handler = f; ready = true; early.splice(0).forEach(f); };
export const send = (m) => link.send(m);
let sent = 0;
export function live(m) { const t = performance.now(); if (t - sent < Math.max(33, shell.gap)) return; sent = t; link.send(m, true); }   // pose for the big screen, may drop
export function buzz(pattern, c = '#fff') {
  if (navigator.vibrate) navigator.vibrate(pattern);                              // iPhones can't, so the screen flashes too
  const f = $('glow'); f.style.background = c; f.style.opacity = 0.75; setTimeout(() => (f.style.opacity = 0), 110);
}
export function say(title, text = '') { $('title').textContent = title; $('text').textContent = text; }
export function card(rows, tip) {
  const box = $('card'); box.hidden = false;
  box.replaceChildren(...rows.map(([label, k, value]) => { const r = el('div', 'fr'), bar = el('i', k > 0.8 ? 'good' : k > 0.45 ? 'ok' : 'bad'); bar.style.setProperty('--k', Math.min(1, Math.max(0.03, k))); r.append(el('span', '', label), bar, el('b', '', value)); return r; }), el('p', '', tip));
}
export function hold(node, down, up) {
  let on = false;
  node.addEventListener('pointerdown', (e) => { e.preventDefault(); unlock(); try { node.setPointerCapture(e.pointerId); } catch (x) {} on = true; node.classList.add('down'); down(e); });
  const off = (e) => { if (!on) return; on = false; node.classList.remove('down'); up(e, e.type !== 'pointerup'); };
  node.addEventListener('pointerup', off); node.addEventListener('pointercancel', off);
}
// For phones without motion sensors: a swipe up. speed is screen heights per second, dx is sideways drift.
export function swipe(node, fn) {
  let a = null; node.addEventListener('pointerdown', (e) => { a = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  node.addEventListener('pointerup', (e) => { if (!a) return; const dt = (performance.now() - a.t) / 1000, dy = a.y - e.clientY, dx = e.clientX - a.x; if (dy > 50) fn({ speed: dy / innerHeight / Math.max(0.05, dt), dx: dx / dy }); a = null; });
}
