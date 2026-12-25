// One phone, one hand. Point to move, twist to pour, flick to chop, hold to grip.
import { $, el, onSample, onMessage, send, live, buzz, say, sensor, touch, sound } from '../../shared/padkit.js';
import { unlock } from '../../shared/sound.js';
import { rot } from '../../shared/swing.js';
import { LIST, CATS, PANTRY } from './pantry.js';
const D = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = (a) => ((a + 540) % 360) - 180;
const FLICK = 200;                                          // degrees a second: faster than this nod is a flick, not aiming
const HALF_YAW = 30, HALF_PITCH = 22;                        // degrees of pointing that reach the edge of the counter
let st = null, x = 0, z = 0.3, r = 0, zero = null, gripping = false;
const past = [];                                            // where the hand just was, so a flick does not drag it

function read(q) {
  const f = rot(q, [0, 1, 0]), n = rot(q, [0, 0, 1]);                     // the way the phone points, and the way its screen faces
  const yaw = Math.atan2(f[0], -f[2]) / D, pitch = Math.asin(clamp(f[1], -1, 1)) / D;
  // twist: how far the screen has turned away from facing up, around the pointing direction
  let right = [-f[2], 0, f[0]]; const l = Math.hypot(...right); if (l < 0.2) return { yaw, pitch, roll: r }; right = right.map((v) => v / l);
  const up = [right[1] * f[2] - right[2] * f[1], right[2] * f[0] - right[0] * f[2], right[0] * f[1] - right[1] * f[0]];
  const roll = Math.atan2(n[0] * right[0] + n[1] * right[1] + n[2] * right[2], n[0] * up[0] + n[1] * up[1] + n[2] * up[2]) / D;
  return { yaw, pitch, roll };
}
let last = null, lastRaw = null, armed = 0;
onSample((q, t, dt) => {
  const s = read(q); lastRaw = s;
  if (!zero) zero = { yaw: s.yaw - x * HALF_YAW, pitch: s.pitch + z * HALF_PITCH };
  const rate = last && dt > 0 ? (s.pitch - last.pitch) / dt : 0; last = s;
  // A flick is a fast nod of the wrist. Aim is taken from just before it.
  if (Math.abs(rate) > FLICK && t - armed > 0.28) {
    armed = t; const was = past.find((p) => t - p.t < 0.16) || past[0];
    if (was) { x = was.x; z = was.z; }
    flick(rate < 0 ? -1 : 1, clamp((Math.abs(rate) - FLICK) / 450, 0.05, 1));
  }
  if (t - armed < 0.25) return;                             // hold still while the wrist comes back
  const dx = wrap(s.yaw - zero.yaw) / HALF_YAW, dz = -(s.pitch - zero.pitch) / HALF_PITCH;
  // Pointing past the edge drags the centre along, so the hand never gets lost out there.
  if (Math.abs(dx) > 1) zero.yaw += (dx - Math.sign(dx)) * HALF_YAW;
  if (Math.abs(dz) > 1) zero.pitch -= (dz - Math.sign(dz)) * HALF_PITCH;
  const tx = clamp(dx, -1, 1), tz = clamp(dz, -1, 1), k = clamp(Math.hypot(tx - x, tz - z) * 6, 0.18, 0.9);   // steady when still, quick when moving
  x += (tx - x) * k; z += (tz - z) * k; r += wrap(s.roll - r) * 0.5;
  past.push({ t, x, z }); while (past.length && t - past[0].t > 0.3) past.shift();
  moved();
});
const pose = () => ({ x: Math.round(x * 1000) / 1000, z: Math.round(z * 1000) / 1000, r: Math.round(r) });
const playing = () => st && (st.phase === 'play' || st.phase === 'free');
let trail = 0;
function moved() { if (!playing()) return; live({ t: 'h', ...pose() }); clearTimeout(trail); trail = setTimeout(() => send({ t: 'h', ...pose() }), 120); }
function flick(d, p) { if (!playing()) return; sound('whoosh', p * 0.6); send({ t: 'flick', d, p: Math.round(p * 100) / 100, ...pose() }); }
function grip(on) { gripping = on; if (!on) { latched = false; act(false); $('act').hidden = true; } $('main').classList.toggle('on', on); $('main').textContent = on ? 'Holding' : 'Grip'; if (playing()) { send({ t: 'grip', on, ...pose() }); if (navigator.vibrate) navigator.vibrate(on ? 15 : 8); } }

// Hold to grip and lift to let go, or tap once to grab and again to drop. Pointer events, so a second thumb still works.
let downAt = 0, latched = false, latchedAt = 0;
$('main').addEventListener('pointerdown', (e) => { e.preventDefault(); unlock(); if (latched) { latched = false; return grip(false); } downAt = performance.now(); grip(true); });
for (const n of ['pointerup', 'pointercancel']) $('main').addEventListener(n, () => { if (!gripping || latched || !downAt) return; if (performance.now() - downAt < 300) { latched = true; latchedAt = performance.now(); $('main').textContent = 'Tap to let go'; } else grip(false); downAt = 0; });
// The second button does whatever the thing in your hand is for.
let acting = false;
function act(on) { if (acting === on || !playing()) return; acting = on; $('act').classList.toggle('down', on); if (on && navigator.vibrate) navigator.vibrate(12); send({ t: 'act', on, ...pose() }); }
$('act').addEventListener('pointerdown', (e) => { e.preventDefault(); unlock(); try { $('act').setPointerCapture(e.pointerId); } catch (x) {} act(true); });
for (const n of ['pointerup', 'pointercancel']) $('act').addEventListener(n, () => act(false));
$('centre').onclick = () => { x = 0; z = 0.2; if (lastRaw) zero = { yaw: lastRaw.yaw, pitch: lastRaw.pitch + z * HALF_PITCH }; else { r = 0; $('tilt').value = 0; } moved(); };
if (touch) {
  $('drag').hidden = $('tilt').hidden = false;
  let a = null; const pad = $('drag');
  pad.addEventListener('pointerdown', (e) => { e.preventDefault(); try { pad.setPointerCapture(e.pointerId); } catch (y) {} a = [e.clientX, e.clientY]; });
  pad.addEventListener('pointermove', (e) => { if (!a) return; x = clamp(x + (e.clientX - a[0]) / (pad.clientWidth * 0.6), -1, 1); z = clamp(z + (e.clientY - a[1]) / (pad.clientHeight * 0.75), -1, 1); a = [e.clientX, e.clientY]; moved(); });
  pad.addEventListener('pointerup', () => (a = null)); pad.addEventListener('pointercancel', () => (a = null));
  $('tilt').oninput = () => { r = +$('tilt').value; moved(); };
}

// ---- pantry ----
let cat = CATS[0];
function shop() {
  const q = $('find').value.trim().toLowerCase();
  $('cats').replaceChildren(...CATS.map((c) => { const b = el('button', '', c); b.setAttribute('aria-pressed', !q && c === cat); b.onclick = () => { cat = c; $('find').value = ''; shop(); }; return b; }));
  $('items').replaceChildren(...LIST.filter((d) => (q ? d.name.toLowerCase().includes(q) : d.cat === cat)).map((d) => {
    const b = el('button'), i = el('i'); i.style.background = d.color; b.append(i, d.name); b.onclick = () => { send({ t: 'get', id: d.id }); $('shop').hidden = true; buzz(20, d.color); }; return b;
  }));
}
$('pantry').onclick = () => { if (gripping) grip(false); $('find').value = ''; shop(); $('shop').hidden = false; };
$('close').onclick = () => ($('shop').hidden = true);
$('find').oninput = shop;
$('find').placeholder = `Search ${Math.floor(LIST.length / 10) * 10} ingredients`;

$('open').onclick = () => send({ t: 'start' }); $('freeb').onclick = () => send({ t: 'start', free: 1 });
function draw() {
  const menu = !playing(); $('starts').hidden = !menu; $('main').disabled = $('pantry').disabled = menu;
  if (!menu && latched && !st.hold && performance.now() - latchedAt > 900) grip(false);       // it left the hand by itself, a cracked egg say
  const what = !menu && gripping && st.act; $('act').hidden = !what; if (what) $('act').textContent = st.act; else act(false);
  if (menu) say(st.phase === 'over' ? 'Closed' : 'Kitchen', 'Hold the phone flat, pointing at the screen, like a TV remote. Keep a firm grip.');
  else say(st.hold || (touch ? 'Your hand' : 'Point to move'), st.hold ? (st.act === 'Chop' ? 'Twist to turn the knife. The white line shows where it cuts.' : st.act ? 'Use the yellow button, or twist and flick.' : 'Move it where you want it, then let go.') : 'Hold or tap GRIP. A ring shows what you will take. A pan lifts by its handle.');
}
let asked = false;
onMessage((m) => {
  if (m.t === 'state') { const fresh = !st || st.phase !== m.phase; st = m; draw(); if (fresh && playing() && !asked) { asked = true; $('centre').onclick(); } }
  if (m.t === 'buzz') buzz(m.p, m.c || '#fff');
});
