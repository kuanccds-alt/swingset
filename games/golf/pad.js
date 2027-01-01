import { $, onSample, onMessage, send, live, buzz, say, card, sensor, swipe, touch, shell, sound } from '../../shared/padkit.js';
import { GolfSwing, Mirror, SetUp } from '../../shared/swing.js';
let st = null, swing = null, setup = null;
let mirror = new Mirror();   // started afresh each turn: waving the phone about while waiting must not set the direction
const side = shell.lefty ? 'right' : 'left';
function draw() {
  if (!st) return;
  const aim = st.phase === 'aim', menu = st.phase === 'setup' || st.phase === 'over';
  $('clubs').hidden = $('aims').hidden = !aim || !!swing || !!setup; $('main').disabled = !aim && !menu; $('club').textContent = st.club || '';
  if (menu) { say(st.title, 'Hold the phone in both hands like a club. Any way round is fine.'); $('main').textContent = st.phase === 'over' ? 'Play again' : 'Tee off'; return; }
  if (!aim) { say(st.phase === 'flight' ? 'Watch it go' : st.who + ' is up', st.phase === 'flight' ? 'Hold your finish.' : 'You are next.'); $('main').textContent = 'Wait'; return; }
  if (touch) { say(st.club, `${st.dist} to go. Swipe up on the button to swing: faster is further, and keep it straight.`); $('main').textContent = 'Swipe up'; return; }
  if (setup) { say('Lower the club', 'Point the top of the phone at the floor and hold still. It buzzes when you can swing.'); $('main').textContent = 'Cancel'; }
  else if (swing) { say('Swing', st.putter ? 'Short and smooth. Back and through the same amount.' : 'Slow back, pause, then through the ball. Keep a firm grip.'); $('main').textContent = 'Cancel'; }
  else { say(st.dist + ' to go', `Stand side-on with the big screen on your ${side}. Tap, point the top of the phone at the floor, wait for the buzz, then swing back and through.`); $('main').textContent = 'Set club down'; }
}
onMessage((m) => {
  if (m.t === 'state') { const turn = !st || st.phase !== m.phase; st = m; if (m.phase !== 'aim') { setup = null; if (!swing || swing.state !== 'through') swing = null; } else if (turn) { swing = setup = null; mirror = new Mirror(); $('card').hidden = true; buzz([40, 40, 40]); } draw(); }
  if (m.t === 'form') card(m.rows, m.tip);
  if (m.t === 'buzz') buzz(m.p, '#ffc21a');
});
$('main').onclick = () => {
  if (!st) return; if (st.phase === 'setup' || st.phase === 'over') return send({ t: 'start' });
  if (st.phase !== 'aim' || touch) return;
  if (swing || setup) { swing = setup = null; send({ t: 'unset' }); }
  else if (sensor.q) { setup = new SetUp(0.45); mirror = new Mirror(); }
  draw();
};
onSample((q, t) => {
  if (!st) return;
  const shown = mirror.read(q, t);
  if (setup && st.phase === 'aim' && setup.ready(q, t, Math.hypot(...sensor.w) * 57.3)) { setup = null; swing = new GolfSwing(q, { putter: st.putter }); buzz(60); sound('ready'); send({ t: 'set' }); draw(); }
  if (!swing) { if (st.phase === 'aim') live({ t: 'pose', a: Math.round(shown) }); return; }
  const r = swing.add(q, t); live({ t: 'pose', a: Math.round(swing.arc.t ? swing.s.th : -swing.s.moved) });
  if (!r) return;
  if (r.type === 'strike') { buzz(st.putter ? 25 : 70); sound(st.putter ? 'putt' : 'golf', Math.min(1, r.speed / st.full)); const { type, t: _t, ...m } = r; for (const k in m) m[k] = Math.round(m[k] * 100) / 100; send({ t: 'strike', ...m }); }
  if (r.type === 'finish') { send({ t: 'finish', through: Math.round(r.through) }); swing = null; }
});
$('less').onclick = () => send({ t: 'club', d: -1 }); $('more').onclick = () => send({ t: 'club', d: 1 });
document.querySelectorAll('[data-a]').forEach((b) => (b.onclick = () => send({ t: 'aim', d: +b.dataset.a })));
if (touch) swipe($('main'), ({ speed, dx }) => { if (st && st.phase === 'aim') { const sp = st.putter ? speed * 45 : speed / 3.2 * st.full; send({ t: 'strike', speed: sp, peak: sp, back: 90, tempo: st.putter ? 2 : 3, face: dx * 40, path: dx * 20, off: 0 }); } });
