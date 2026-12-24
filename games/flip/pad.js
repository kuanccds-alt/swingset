import { $, onSample, onMessage, send, buzz, say, sensor, swipe, touch, sound } from '../../shared/padkit.js';
import { FlipRead } from '../../shared/swing.js';
let st = null; const read = new FlipRead();
const playing = () => st && (st.phase === 'warm' || st.phase === 'play');
function draw() {
  const menu = st.phase === 'setup' || st.phase === 'over'; $('big').hidden = !playing(); $('big').textContent = st.score; $('main').disabled = !menu && !touch;
  if (menu) { say(st.title, 'Hold the phone upright like a bottle. Flick it over with your wrist and keep hold of it.'); $('main').textContent = st.phase === 'over' ? 'Go again' : 'Start'; }
  else { say(st.phase === 'warm' ? 'Warm up' : 'Flip', st.phase === 'warm' ? 'Find a flick that lands, then repeat it.' : 'Same flick every time. Twice as hard for a double.'); $('main').textContent = touch ? 'Swipe up to flip' : 'Flick the phone'; }
}
onMessage((m) => {
  if (m.t === 'state') { st = m; draw(); }
  if (m.t === 'result') { st.score = m.score; $('big').textContent = m.score; say(m.good ? (m.streak > 1 ? m.streak + ' in a row' : 'Landed') : 'Missed', m.note); buzz(m.good ? [30, 30, 60] : 120, m.good ? '#5fe08a' : '#ff7a5c'); sound(m.good ? 'land2' : 'clunk'); }
});
$('main').onclick = () => { if (st && (st.phase === 'setup' || st.phase === 'over')) send({ t: 'start' }); };
onSample((q, t, dt) => { const r = read.add(sensor, t, dt); if (r && playing()) { sound('whoosh'); send({ t: 'flip', peak: Math.round(r.peak), turn: Math.round(r.turn), air: Math.round(r.air * 100) / 100, level: Math.round(r.level * 100) / 100 }); } });
if (touch) swipe($('main'), ({ speed, dx }) => { if (playing()) send({ t: 'flip', peak: Math.max(210, speed * 210), turn: 90, air: 0, level: 1 - Math.min(1, Math.abs(dx)) }); });
