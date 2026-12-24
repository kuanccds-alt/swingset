import { $, onSample, onMessage, send, live, buzz, say, card, sensor, swipe, hold, touch, sound } from '../../shared/padkit.js';
import { BowlSwing } from '../../shared/swing.js';
let st = null, swing = null, wait = 0;
function draw() {
  if (!st) return; const aim = st.phase === 'aim', menu = st.phase === 'setup' || st.phase === 'over'; $('moves').hidden = !aim; $('main').disabled = !aim && !menu;
  if (menu) { say(st.title, 'Let your arm hang down, phone in your hand, top edge to the floor and its back facing the big screen.'); $('main').textContent = st.phase === 'over' ? 'Bowl again' : 'Bowl'; return; }
  if (!aim) { say(st.phase === 'roll' ? 'Rolling' : st.phase === 'show' ? 'Pins down' : st.who + ' is up', st.phase === 'wait' ? 'You are next.' : ''); $('main').textContent = 'Wait'; return; }
  if (touch) { say(`${st.left} standing`, 'Swipe up on the button to roll. Faster is harder. Keep it straight.'); $('main').textContent = 'Swipe up'; return; }
  say(swing ? 'Swing' : `${st.left} standing`, swing ? 'Back, then through. Let go of the button as your hand passes your ankle.' : 'Arm hanging, back of the phone to the pins. Hold the button through the whole swing.'); $('main').textContent = swing ? 'Let go to release' : 'Hold to grip';
}
onMessage((m) => {
  if (m.t === 'state') { const turn = m.phase === 'aim' && (!st || st.phase !== 'aim'); st = m; if (turn) buzz([40, 40, 40]); if (m.phase !== 'aim') swing = null; draw(); }
  if (m.t === 'form') card(m.rows, m.tip); if (m.t === 'buzz') buzz(m.p, '#ffc21a');
});
hold($('main'), () => {
  if (!st || st.phase !== 'aim' || touch || !sensor.q) return; swing = new BowlSwing(sensor.q); buzz(25); draw();
}, (e, cancelled) => {
  if (st && (st.phase === 'setup' || st.phase === 'over')) return send({ t: 'start' });
  if (!swing) return; const r = cancelled ? { ok: false, why: 'Your grip slipped. Hold the button again.' } : swing.release(performance.now() / 1000); swing = null; draw();
  if (!r || !r.ok) { send({ t: 'drop' }); say('Try again', r ? r.why : 'Hold a little longer, then swing.'); buzz([30, 60, 30], '#ff7a5c'); return; }
  buzz(60); sound('land'); const m = { t: 'throw' }; for (const k of ['speed', 'angle', 'back', 'path', 'roll', 'wobble']) m[k] = Math.round(r[k] * 10) / 10; send(m);
});
onSample((q, t) => { if (swing) live({ t: 'pose', a: Math.round(swing.add(q, t).th) }); });
document.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => send({ t: b.dataset.m, d: +b.dataset.d })));
if (touch) swipe($('main'), ({ speed, dx }) => { if (st && st.phase === 'aim') send({ t: 'throw', speed: Math.min(620, speed * 170), angle: 10, back: 70, path: dx * 18, roll: 0, wobble: 0 }); });
