import { $, onSample, onMessage, send, live, buzz, say, card, sensor, swipe, hold, touch, sound } from '../../shared/padkit.js';
import { BowlSwing, Mirror, SetUp } from '../../shared/swing.js';
let st = null, swing = null, setup = null, thumb = false;
const mirror = new Mirror();
let base = null;      // which way is straight for this hand, taken from the first throw and kept
try { thumb = localStorage.getItem('ss-thumb') === '1'; } catch (e) {}
function draw() {
  if (!st) return; const aim = st.phase === 'aim', menu = st.phase === 'setup' || st.phase === 'over'; $('moves').hidden = !aim; $('main').disabled = !aim && !menu; $('mode').hidden = !aim || touch || !!swing || !!setup;
  if (menu) { base = null; say(st.title, 'Hold the phone in your bowling hand. Any way round is fine.'); $('main').textContent = st.phase === 'over' ? 'Bowl again' : 'Bowl'; return; }
  if (!aim) { say(st.phase === 'roll' ? 'Rolling' : st.phase === 'show' ? 'Pins down' : st.who + ' is up', st.phase === 'wait' ? 'You are next.' : ''); $('main').textContent = 'Wait'; return; }
  $('mode').textContent = thumb ? 'Release: my thumb' : 'Release: automatic';
  if (touch) { say(`${st.left} standing`, 'Swipe up on the button to roll. Faster is harder. Keep it straight.'); $('main').textContent = 'Swipe up'; return; }
  if (setup) { say('Arm down', 'Let your arm hang, top of the phone towards the floor, and hold still. It buzzes when you can swing.'); $('main').textContent = 'Wait for buzz'; return; }
  say(swing ? 'Swing' : `${st.left} standing`, swing ? (thumb ? 'Back, then through. Lift your thumb as your hand passes your leg.' : 'Swing back, then through, underhand. Twist your wrist on the way through to curve it.')
    : `${thumb ? 'Hold the button' : 'Tap the button'}, let your arm hang, wait for the buzz, then swing back and through underhand.`);
  $('main').textContent = swing ? (thumb ? 'Lift to release' : 'Swing now') : (thumb ? 'Hold to grip' : 'Tap, then swing');
}
onMessage((m) => {
  if (m.t === 'state') { const turn = m.phase === 'aim' && (!st || st.phase !== 'aim'); st = m; if (turn) buzz([40, 40, 40]); if (m.phase !== 'aim') swing = setup = null; draw(); }
  if (m.t === 'form') card(m.rows, m.tip); if (m.t === 'buzz') buzz(m.p, '#ffc21a');
});
function roll(r) {
  swing = setup = null; draw();
  if (!r || !r.ok) { send({ t: 'drop' }); say('Try again', r ? r.why : 'Swing back first, then forward.'); buzz([30, 60, 30], '#ff7a5c'); return; }
  const turn = (a) => ((a + 540) % 360) - 180;
  if (r.head !== null) {
    if (base === null || Math.abs(turn(r.grip - base)) > 35) base = r.grip;       // first throw, or the phone is held differently now
    r.path = turn(r.head - base); base = turn(base + turn(r.grip - base) * 0.15);
  }
  r.path = Math.max(-60, Math.min(60, r.path));
  buzz(60); sound('land'); const m = { t: 'throw' }; for (const k of ['speed', 'angle', 'back', 'path', 'roll', 'twist', 'wobble']) m[k] = Math.round(r[k] * 10) / 10; send(m);
}
hold($('main'), () => {
  if (!st || st.phase !== 'aim' || touch || !sensor.q || swing) return;
  setup = new SetUp(0.35); draw();
}, (e, cancelled) => {
  if (st && (st.phase === 'setup' || st.phase === 'over')) return send({ t: 'start' });
  if (!thumb) return;
  if (setup) { setup = null; draw(); return; }
  if (swing) roll(cancelled ? { ok: false, why: 'Your grip slipped. Hold the button again.' } : swing.release(performance.now() / 1000));
});
onSample((q, t) => {
  if (!st) return;
  const shown = mirror.read(q, t);
  if (setup && st.phase === 'aim' && setup.ready(q, t, Math.hypot(...sensor.w) * 57.3)) { setup = null; swing = new BowlSwing(q); buzz(60); sound('ready'); draw(); }
  if (!swing) { if (st.phase === 'aim') live({ t: 'pose', a: Math.round(shown) }); return; }
  const s = swing.add(q, t); live({ t: 'pose', a: Math.round(swing.arc.t ? s.th : -s.moved) });
  if (!thumb && swing.passed()) roll(swing.auto());
});
$('mode').onclick = () => { thumb = !thumb; try { localStorage.setItem('ss-thumb', thumb ? '1' : '0'); } catch (e) {} swing = null; draw(); };
document.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => send({ t: b.dataset.m, d: +b.dataset.d })));
if (touch) swipe($('main'), ({ speed, dx }) => { if (st && st.phase === 'aim') send({ t: 'throw', speed: Math.min(620, speed * 170), angle: 10, back: 70, path: dx * 30, roll: 0, wobble: 0 }); });
