// One surgeon's hand: point to move it, hold to use whatever it is holding.
import { $, onMessage, send, live, buzz, say } from '../../shared/padkit.js';
import { handPad, gripButton, touch } from '../../shared/handpad.js';
let st = null, trail = 0, armed = false;
const playing = () => st && st.phase === 'play';
const pose = () => ({ u: Math.round(h.x * 1000) / 1000, v: Math.round(h.y * 1000) / 1000, r: Math.round(h.r) });
function moved() { if (!playing()) return; live({ t: 'h', ...pose() }); clearTimeout(trail); trail = setTimeout(() => send({ t: 'h', ...pose() }), 120); }
const h = handPad({ moved, halfYaw: 28, halfPitch: 22, drag: $('drag'), twist: $('twist'), centre: $('centre') });
$('twist').hidden = true;
const grab = gripButton($('main'), 'Hold to use', (on) => { if (playing()) send({ t: 'grip', on, ...pose() }); });
$('start').onclick = () => send({ t: 'start' });
function draw() {
  $('main').disabled = !playing(); $('start').hidden = playing();
  $('start').textContent = st.phase === 'over' ? (st.text.includes('saved') ? 'Next patient' : 'Try again') : 'Scrub in';
  if (!playing()) { say(st.phase === 'over' ? (st.text.includes('saved') ? 'Saved!' : 'Oh no') : 'Surgery Panic', st.phase === 'over' ? st.text : 'Hold the phone flat, pointing at the screen, like a TV remote.'); grab.reset(); armed = false; }
  else if (!st.tool) say('Get a tool', touch ? 'Drag down to the tray and tap the button.' : 'Point down at the tray and press the button.');
  else say(st.tool, st.how + '. Let go when they twitch.');
}
onMessage((m) => {
  if (m.t === 'state') { st = m; draw(); if (playing() && !armed) { armed = true; $('centre').onclick(); } }
  if (m.t === 'buzz') buzz(m.p, m.c || '#fff');
});
