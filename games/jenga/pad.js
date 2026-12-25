// One hand: point to move it, thumb to reach in, hold to grab.
import { $, onMessage, send, live, buzz, say } from '../../shared/padkit.js';
import { handPad, gripButton, touch } from '../../shared/handpad.js';
let st = null, d = 0, trail = 0;
const mine = () => st && st.phase === 'play' && st.mine;
const pose = () => ({ x: Math.round(h.x * 1000) / 1000, y: Math.round(h.y * 1000) / 1000, d: Math.round(d * 1000) / 1000, r: Math.round(h.r) });
function moved() { if (!mine()) return; live({ t: 'h', ...pose() }); clearTimeout(trail); trail = setTimeout(() => send({ t: 'h', ...pose() }), 120); }
const h = handPad({ moved, drag: $('drag'), twist: $('twist'), centre: $('centre') });
const grab = gripButton($('main'), 'Grab', (on) => { if (mine()) send({ t: 'grip', on, ...pose() }); });

// the reach bar moves by how far the thumb travels, so touching it never makes the hand jump
const bar = $('reach'); let from = null;
function reach(v) { d = Math.min(1, Math.max(0, v)); const room = bar.clientHeight - 52; bar.querySelector('b').style.bottom = d * room + 'px'; bar.querySelector('i').style.height = d * room + 'px'; bar.setAttribute('aria-valuenow', Math.round(d * 100)); moved(); }
bar.addEventListener('pointerdown', (e) => { e.preventDefault(); try { bar.setPointerCapture(e.pointerId); } catch (x) {} from = { y: e.clientY, d }; });
bar.addEventListener('pointermove', (e) => { if (from) reach(from.d + (from.y - e.clientY) / (bar.clientHeight - 52)); });
bar.addEventListener('pointerup', () => (from = null)); bar.addEventListener('pointercancel', () => (from = null));

$('ccw').onclick = () => { if (mine()) send({ t: 'turn', d: -1 }); };
$('cw').onclick = () => { if (mine()) send({ t: 'turn', d: 1 }); };
$('start').onclick = () => send({ t: 'start' });
let armed = 0;
function draw() {
  const on = mine(); $('main').disabled = $('ccw').disabled = $('cw').disabled = !on;
  $('start').parentNode.hidden = st.phase === 'play';
  if (st.phase !== 'play') { say(st.phase === 'over' ? 'It fell' : 'Jenga', st.phase === 'over' ? st.text : 'Hold the phone flat, pointing at the screen, like a TV remote.'); grab.reset(); reach(0); }
  else if (on) say(st.hold ? 'Got one' : 'Your go', st.hold ? 'Draw it out gently, lift it, set it on top and let go.' : touch ? 'Drag to move, slide Reach to poke, tap Grab to pinch.' : 'Point to move. Push in to poke. Hold GRAB to pinch.');
  else { say(st.turn + "'s go", 'Watch, and wait for your turn.'); grab.reset(); reach(0); }
}
onMessage((m) => {
  if (m.t === 'state') { const fresh = !st || st.phase !== m.phase || st.mine !== m.mine; st = m; draw(); if (fresh && mine() && Date.now() - armed > 500) { armed = Date.now(); $('centre').onclick(); reach(0); } }
  if (m.t === 'buzz') buzz(m.p, m.c || '#fff');
});
