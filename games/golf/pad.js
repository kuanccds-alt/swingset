import { $, onSample, onMessage, send, live, buzz, say, card, sensor, swipe, touch, shell, sound } from '../../shared/padkit.js';
import { GolfSwing, rot } from '../../shared/swing.js';
let st = null, swing = null, done = false;
const side = shell.lefty ? 'right' : 'left';
function draw() {
  if (!st) return;
  const aim = st.phase === 'aim', menu = st.phase === 'setup' || st.phase === 'over';
  $('clubs').hidden = $('aims').hidden = !aim || !!swing; $('main').disabled = !aim && !menu; $('club').textContent = st.club || '';
  if (menu) { say(st.title, 'Hold the phone in both hands like a club, with the top of the phone towards the floor. Any way round is fine.'); $('main').textContent = st.phase === 'over' ? 'Play again' : 'Tee off'; return; }
  if (!aim) { say(st.phase === 'flight' ? 'Watch it go' : st.who + ' is up', st.phase === 'flight' ? 'Hold your finish.' : 'You are next.'); $('main').textContent = 'Wait'; return; }
  if (touch) { say(st.club, `${st.dist} to go. Swipe up on the button to swing: faster is further, and keep it straight.`); $('main').textContent = 'Swipe up'; return; }
  if (swing) { say('Swing', st.putter ? 'Short and smooth. Back and through the same amount.' : 'Slow back, pause, then through the ball. Keep a firm grip.'); $('main').textContent = 'Cancel'; }
  else { say(st.dist + ' to go', `Stand side-on with the big screen on your ${side}. Point the top of the phone at the floor, tap, then swing back first and through.`); $('main').textContent = 'Set club down'; }
}
onMessage((m) => {
  if (m.t === 'state') { const turn = !st || st.phase !== m.phase; st = m; if (m.phase !== 'aim') { if (!swing || swing.state !== 'through') swing = null; } else if (turn) { swing = null; $('card').hidden = true; buzz([40, 40, 40]); } draw(); }
  if (m.t === 'form') card(m.rows, m.tip);
  if (m.t === 'buzz') buzz(m.p, '#ffc21a');
});
$('main').onclick = () => {
  if (!st) return; if (st.phase === 'setup' || st.phase === 'over') return send({ t: 'start' });
  if (st.phase !== 'aim' || touch) return;
  if (swing) { swing = null; send({ t: 'unset' }); }
  else if (sensor.q && rot(sensor.q, [0, 1, 0])[1] > -0.35) { say('Point it down', 'The top of the phone should point at the floor, like the head of a club. Then tap again.'); return; }
  else if (sensor.q) { swing = new GolfSwing(sensor.q, { putter: st.putter }); buzz(40); sound('ready'); send({ t: 'set' }); }
  draw();
};
onSample((q, t) => {
  if (!swing) return;
  const r = swing.add(q, t); live({ t: 'pose', a: swing.state === 'ready' && Math.abs(swing.s.th) < 12 ? 0 : Math.round(swing.s.th) });
  if (!r) return;
  if (r.type === 'strike') { buzz(st.putter ? 25 : 70); sound(st.putter ? 'putt' : 'golf', Math.min(1, r.speed / st.full)); const { type, t: _t, ...m } = r; for (const k in m) m[k] = Math.round(m[k] * 100) / 100; send({ t: 'strike', ...m }); }
  if (r.type === 'finish') { send({ t: 'finish', through: Math.round(r.through) }); swing = null; }
});
$('less').onclick = () => send({ t: 'club', d: -1 }); $('more').onclick = () => send({ t: 'club', d: 1 });
document.querySelectorAll('[data-a]').forEach((b) => (b.onclick = () => send({ t: 'aim', d: +b.dataset.a })));
if (touch) swipe($('main'), ({ speed, dx }) => { if (st && st.phase === 'aim') { const sp = st.putter ? speed * 45 : speed / 3.2 * st.full; send({ t: 'strike', speed: sp, peak: sp, back: 90, tempo: st.putter ? 2 : 3, face: dx * 40, path: dx * 20, off: 0 }); } });
