import { $, onSample, onMessage, send, live, buzz, say, card, sensor, swipe, hold, touch, sound } from '../../shared/padkit.js';
import { BowlSwing, rot } from '../../shared/swing.js';
let st = null, swing = null, held = false, thumb = false;
try { thumb = localStorage.getItem('ss-thumb') === '1'; } catch (e) {}
function draw() {
  if (!st) return; const aim = st.phase === 'aim', menu = st.phase === 'setup' || st.phase === 'over'; $('moves').hidden = !aim; $('main').disabled = !aim && !menu; $('mode').hidden = !aim || touch || !!swing;
  if (menu) { say(st.title, 'Let your arm hang down with the phone in your hand, top of the phone towards the floor. Any way round is fine.'); $('main').textContent = st.phase === 'over' ? 'Bowl again' : 'Bowl'; return; }
  if (!aim) { say(st.phase === 'roll' ? 'Rolling' : st.phase === 'show' ? 'Pins down' : st.who + ' is up', st.phase === 'wait' ? 'You are next.' : ''); $('main').textContent = 'Wait'; return; }
  $('mode').textContent = thumb ? 'Release: my thumb' : 'Release: automatic';
  if (touch) { say(`${st.left} standing`, 'Swipe up on the button to roll. Faster is harder. Keep it straight.'); $('main').textContent = 'Swipe up'; return; }
  say(swing ? 'Swing' : `${st.left} standing`, swing ? (thumb ? 'Back, then through. Lift your thumb as your hand passes your leg.' : 'Swing back, then through, underhand. The ball leaves your hand by itself.')
    : `Arm hanging by your side. ${thumb ? 'Hold the button' : 'Tap the button'}, then swing back first and through, like rolling a ball underhand.`);
  $('main').textContent = swing ? (thumb ? 'Lift to release' : 'Swing now') : (thumb ? 'Hold to grip' : 'Tap, then swing');
}
onMessage((m) => {
  if (m.t === 'state') { const turn = m.phase === 'aim' && (!st || st.phase !== 'aim'); st = m; if (turn) buzz([40, 40, 40]); if (m.phase !== 'aim') swing = null; draw(); }
  if (m.t === 'form') card(m.rows, m.tip); if (m.t === 'buzz') buzz(m.p, '#ffc21a');
});
function roll(r) {
  swing = null; draw();
  if (!r || !r.ok) { send({ t: 'drop' }); say('Try again', r ? r.why : 'Swing back first, then forward.'); buzz([30, 60, 30], '#ff7a5c'); return; }
  buzz(60); sound('land'); const m = { t: 'throw' }; for (const k of ['speed', 'angle', 'back', 'path', 'roll', 'wobble']) m[k] = Math.round(r[k] * 10) / 10; send(m);
}
hold($('main'), () => {
  if (!st || st.phase !== 'aim' || touch || !sensor.q || swing) return;
  if (rot(sensor.q, [0, 1, 0])[1] > -0.25) { say('Point it down', 'Let your arm hang, top of the phone towards the floor. Then press again.'); return; }
  swing = new BowlSwing(sensor.q); held = true; buzz(25); draw();
}, (e, cancelled) => {
  if (st && (st.phase === 'setup' || st.phase === 'over')) return send({ t: 'start' });
  held = false; if (!swing || !thumb) return;
  roll(cancelled ? { ok: false, why: 'Your grip slipped. Hold the button again.' } : swing.release(performance.now() / 1000));
});
onSample((q, t) => {
  if (!swing) return; const s = swing.add(q, t); live({ t: 'pose', a: Math.round(s.th) });
  if (!thumb && swing.passed()) roll(swing.auto());
});
$('mode').onclick = () => { thumb = !thumb; try { localStorage.setItem('ss-thumb', thumb ? '1' : '0'); } catch (e) {} swing = null; draw(); };
document.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => send({ t: b.dataset.m, d: +b.dataset.d })));
if (touch) swipe($('main'), ({ speed, dx }) => { if (st && st.phase === 'aim') send({ t: 'throw', speed: Math.min(620, speed * 170), angle: 10, back: 70, path: dx * 18, roll: 0, wobble: 0 }); });
