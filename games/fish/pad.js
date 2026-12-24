import { rot } from '../../shared/swing.js';
import { $, onSample, onMessage, send, live, buzz, say, card, sensor, swipe, hold, touch, sound } from '../../shared/padkit.js';
import { CastSwing } from '../../shared/swing.js';
let st = null, fly = null, holding = false, biting = false, told = false, turns = 0, reel = 0, pressed = false, lean = 0, aim = 0, rodA = 20;
const at = () => (st && st.phase === 'play' ? st.at : null);
function draw() {
  const menu = !st || st.phase !== 'play', fight = at() === 'fight'; $('main').hidden = fight; $('reel').hidden = !fight; $('stone').hidden = menu || !st.stones; $('stone').textContent = `Throw a stone at a rival (${st ? st.stones : 0})`;
  $('aims').hidden = menu || fight || biting;
  if (menu) { say(st ? st.title : 'Fly fishing', 'Hold the phone upright like a fishing rod. Any way round is fine.'); $('main').textContent = st && st.phase === 'over' ? 'Fish again' : 'Start'; return; }
  if (fight) return;
  if (biting) { say('Strike!', 'Tap the big button, or flick the rod up.'); $('main').textContent = 'STRIKE!'; return; }
  if (touch) { say(at() === 'drift' ? 'Wait for a bite' : 'Cast', 'Swipe up to cast, faster is further. Tap when a fish bites.'); $('main').textContent = 'Swipe up'; return; }
  if (holding) { $('main').textContent = 'Let go to cast'; return; }
  if (at() === 'drift') { say('Wait for a bite', 'The phone will buzz. To cast somewhere else, hold the button and cast again.'); $('main').textContent = 'Hold to recast'; }
  else { say('Cast', 'Hold the button, swing the phone back, then flick it forward and let go. Harder goes further.'); $('main').textContent = 'Hold to cast'; }
}
onMessage((m) => {
  if (m.t === 'state') { const was = at(); st = m; biting = false; if (at() === 'fight') holding = false; if (at() === 'fight' && was !== 'fight') { turns = reel = 0; say('Fish on', 'Hold the wheel to reel. Let go when it runs.'); buzz([80, 40, 80], '#ffc21a'); } draw(); }
  if (m.t === 'bite') { biting = true; holding = false; draw(); buzz([90, 40, 90, 40, 90], '#ffc21a'); sound('bite'); }
  if (m.t === 'missed') { biting = false; draw(); say('Missed', 'Tap as soon as the phone buzzes.'); }
  if (m.t === 'run') { say(m.d > 0 ? 'Running right' : 'Running left', 'Let go of the reel until it rests.'); buzz([200], '#ff5a36'); clearTimeout(told); told = setTimeout(() => at() === 'fight' && say('Reel', 'Bring it in while it rests.'), 1700); }
  if (m.t === 'lost') { buzz(300, '#ff5a36'); sound('snap'); setTimeout(() => say(m.why === 'snap' ? 'Line snapped' : 'It got away', m.why === 'snap' ? 'Let go of the reel while the fish runs.' : 'Hold the reel when it rests, so the line stays tight.'), 60); }
  if (m.t === 'caught') { buzz([60, 40, 60, 40, 200], '#5fe08a'); sound('good'); setTimeout(() => say(m.name, `${m.lb} lb. You earned a stone.`), 60); }
  if (m.t === 'stoned') { buzz([40, 40, 200], '#ff5a36'); say('Splash!', `${m.by} threw a stone at you.`); }
  if (m.t === 'nostone') say('Hold on', 'No rival has a fly in the water yet.');
});
function strike() { if (!biting) return; biting = false; send({ t: 'strike' }); buzz(60); setTimeout(draw, 120); }
function throwLine(c) {
  const dir = Math.max(-0.75, Math.min(0.75, c.dir + aim));
  send({ t: 'cast', dist: Math.round(c.dist * 10) / 10, dir: Math.round(dir * 100) / 100, neat: Math.round(c.neat * 100) / 100 });
  sound('whoosh', 0.8); say(`${c.dist.toFixed(0)} metres`, c.tip);
  card([['Power', c.power, c.power > 0.7 ? 'strong' : 'soft'], ['Back swing', c.back, c.back > 0.6 ? 'full' : 'short'], ['Pause', c.waited, c.waited > 0.6 ? 'good' : 'rushed']], c.tip);
}
hold($('main'), () => {
  if (!st || st.phase !== 'play') return; pressed = true;
  if (biting) { pressed = false; return strike(); }
  if (touch || !sensor.q) return;
  if (at() === 'drift') { send({ t: 'pickup' }); st.at = 'cast'; }
  fly = new CastSwing(sensor.q); holding = true; buzz(25); say('Cast', 'Back, then forward.'); draw();
}, (e, cancelled) => {
  if (!st || st.phase !== 'play') return send({ t: 'start' });
  if (!holding) return; holding = false; const c = !cancelled && fly && fly.finish(); fly = null;
  if (!c) { draw(); say('Swing it', 'While holding the button, swing the phone back and then forward.'); return; }
  throwLine(c); $('main').textContent = 'Hold to recast';
});
onSample((q, t) => {
  if (!st || st.phase !== 'play') return;
  const spin = Math.hypot(...sensor.w) * 57.3, up = rot(q, [0, 1, 0]);
  if (holding && fly) {
    const r = fly.add(q, t); rodA = fly.s.th; if (r) { buzz(15); sound('tick'); }
  } else { rodA = Math.acos(Math.max(-1, Math.min(1, up[1]))) * 57.3; if (biting && spin > 130) strike(); }
  live({ t: 'rod', a: Math.round(rodA), s: Math.round(aim * 57.3), r: Math.round(reel * 100) / 100 });
});
$('aims').querySelectorAll('button').forEach((b) => (b.onclick = () => { aim = Math.max(-0.6, Math.min(0.6, aim + +b.dataset.a * 0.15)); send({ t: 'aim', a: Math.round(aim * 100) / 100 }); buzz(10); }));
// Reel: finger circles, in turns per second.
let ang = null; const spin = $('spin'), R = $('reel'); let click = 0, acc = 0;
const angle = (e) => { const b = R.querySelector('svg').getBoundingClientRect(); return Math.atan2(e.clientY - b.top - b.height / 2, e.clientX - b.left - b.width / 2); };
R.addEventListener('pointerdown', (e) => { R.setPointerCapture(e.pointerId); ang = angle(e); });
R.addEventListener('pointermove', (e) => { if (ang === null) return; const a = angle(e), d = Math.atan2(Math.sin(a - ang), Math.cos(a - ang)); ang = a; acc += Math.abs(d) / 6.283; if (Math.abs(turns - click) > 0.5) { click = turns; sound('reel'); } });
for (const n of ['pointerup', 'pointercancel']) R.addEventListener(n, () => (ang = null));
setInterval(() => { const want = Math.max(ang === null ? 0 : 1.4, Math.min(3, acc / 0.1)); reel += (want - reel) * 0.5; acc = 0; if (reel < 0.03) reel = 0; if (ang !== null) { turns += reel * 0.1; spin.setAttribute('transform', `rotate(${turns * 360})`); } if (at() === 'fight') live({ t: 'rod', a: Math.round(rodA), s: 0, r: Math.round(reel * 100) / 100 }); }, 100);
$('stone').onclick = () => { send({ t: 'stone' }); };
if (touch) swipe($('main'), ({ speed, dx }) => { if (!biting && (at() === 'cast' || at() === 'drift')) { if (at() === 'drift') send({ t: 'pickup' }); send({ t: 'cast', dist: Math.min(30, 6 + speed * 7), dir: Math.max(-0.75, Math.min(0.75, dx * 0.6 + aim)), neat: 0.8 }); } });
