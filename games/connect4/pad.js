// One hand: point to move it, hold to pinch a counter, let go to drop it.
import { $, onMessage, send, live, buzz, say } from '../../shared/padkit.js';
import { handPad, gripButton, touch } from '../../shared/handpad.js';
let st = null, trail = 0, armed = false;
const playing = () => st && st.phase === 'play' && st.seat != null;
const pose = () => ({ u: Math.round(h.x * 1000) / 1000, v: Math.round(h.y * 1000) / 1000, r: Math.round(h.r) });
function moved() { if (!playing()) return; live({ t: 'h', ...pose() }); clearTimeout(trail); trail = setTimeout(() => send({ t: 'h', ...pose() }), 120); }
const h = handPad({ moved, halfYaw: 30, halfPitch: 24, drag: $('drag'), twist: $('twist'), centre: $('centre') });
const grab = gripButton($('main'), 'Grab', (on) => { if (playing()) send({ t: 'grip', on, ...pose() }); });
$('start').onclick = () => send({ t: 'start' });
function draw() {
  $('main').disabled = !playing(); $('start').textContent = st.phase === 'over' ? 'Play again' : 'New game';
  $('start').hidden = st.phase === 'play';
  if (st.phase !== 'play') { say(st.phase === 'over' ? st.text : 'Connect 4', 'Hold the phone flat, pointing at the screen, like a TV remote.'); grab.reset(); }
  else if (st.seat == null) say('Watch', 'Two can play at a time.');
  else if (st.turn) say(st.hold ? 'Got one' : 'Your go', st.hold ? 'Point up until the arrow shows your column, then let go.' : touch ? 'Drag down to your pile, tap Grab, drag up over a slot.' : 'Point down at your pile and hold GRAB.');
  else say(`You're ${st.colour}`, `${st.other} is playing.`);
}
onMessage((m) => {
  if (m.t === 'state') { st = m; if (!m.hold && !m.turn) grab.reset(); draw(); if (playing() && !armed) { armed = true; $('centre').onclick(); } if (m.phase !== 'play') armed = false; }
  if (m.t === 'buzz') buzz(m.p, m.c || '#fff');
});
