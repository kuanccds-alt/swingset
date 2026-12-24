import { $, onSample, onMessage, send, live, buzz, say, card, sensor, swipe, hold, touch, sound } from '../../shared/padkit.js';
import { FlyCast, dot } from '../../shared/swing.js';
let st = null, fly = null, holding = false, straight = null, last = null, biting = false, told = false, turns = 0, reel = 0, struck = 0, lean = 0, tapped = 0;
const at = () => (st && st.phase === 'play' ? st.at : null);
function draw() {
  const menu = !st || st.phase !== 'play', fight = at() === 'fight'; $('main').hidden = fight; $('reel').hidden = !fight; $('stone').hidden = menu || !st.stones; $('stone').textContent = `Throw a stone at a rival (${st ? st.stones : 0})`;
  if (menu) { say(st ? st.title : 'Fly fishing', 'Hold the phone upright like a rod, back of it facing the big screen.'); $('main').textContent = st && st.phase === 'over' ? 'Fish again' : 'Start'; return; }
  if (fight) return;
  if (touch) { say('Cast', 'Swipe up to cast. Tap when a fish bites.'); $('main').textContent = at() === 'drift' ? 'Tap on the bite' : 'Swipe up'; return; }
  if (holding) { $('main').textContent = 'Let go on the forward stop'; return; }
  if (at() === 'drift') { say('Wait for it', 'When it bites, lift the rod sharply. Hold the button to pick up and cast again.'); $('main').textContent = 'Hold to recast'; }
  else { say('Cast', 'Hold the button and cast: back to 2, pause, forward to 10, pause. Each good cast puts out more line.'); $('main').textContent = 'Hold the line'; }
}
onMessage((m) => {
  if (m.t === 'state') { const was = at(); st = m; biting = false; if (at() !== 'cast') holding = false; if (at() === 'fight' && was !== 'fight') { turns = reel = 0; say('Fish on', 'Circle your finger to reel. Keep the rod up.'); buzz([80, 40, 80], '#ffc21a'); } draw(); }
  if (m.t === 'bite') { biting = true; struck = 0; say('Strike!', touch ? 'Tap now.' : 'Lift the rod now.'); buzz([90, 40, 90, 40, 90], '#ffc21a'); sound('bite'); }
  if (m.t === 'missed') { biting = false; say('Missed', 'Lift as soon as it bites.'); }
  if (m.t === 'run') { say(m.d > 0 ? 'Running right' : 'Running left', touch ? 'Stop reeling until it rests.' : `Stop reeling and lean the rod ${m.d > 0 ? 'left' : 'right'}.`); buzz([200], '#ff5a36'); clearTimeout(told); told = setTimeout(() => at() === 'fight' && say('Reel', 'Bring it in while it rests.'), 1700); }
  if (m.t === 'lost') { buzz(300, '#ff5a36'); sound('snap'); setTimeout(() => say(m.why === 'snap' ? 'Line snapped' : 'It got away', m.why === 'snap' ? 'Stop reeling while the fish runs.' : 'Keep reeling when it rests, so the line stays tight.'), 60); }
  if (m.t === 'caught') { buzz([60, 40, 60, 40, 200], '#5fe08a'); sound('good'); setTimeout(() => say(m.name, `${m.lb} lb. You earned a stone.`), 60); }
  if (m.t === 'stoned') { buzz([40, 40, 200], '#ff5a36'); say('Splash!', `${m.by} threw a stone at you.`); }
  if (m.t === 'nostone') say('Hold on', 'No rival has a fly in the water yet.');
});
hold($('main'), () => {
  if (!st || st.phase !== 'play') return; tapped = performance.now();
  if (touch) { if (biting) send({ t: 'strike' }); return; }
  if (!sensor.q || biting) return; if (at() === 'drift') { send({ t: 'pickup' }); st.at = 'cast'; }
  if (at() !== 'cast') return; fly = new FlyCast(sensor.q); if (!straight) straight = fly.t; holding = true; last = null; buzz(25); say('Cast', 'Back, wait, forward, wait.'); draw();
}, (e, cancelled) => {
  if (!st || st.phase !== 'play') return send({ t: 'start' });
  if (!holding) return; holding = false; const now = sensor.t, mid = fly.stroke && fly.stroke.dir > 0;
  if (cancelled || (!last && !mid)) { send({ t: 'stroke', q: 0, line: 7, tip: 'Cast back and forward before you let go.' }); draw(); return; }
  if (mid) last = { dir: 1, q: 0.6 };
  const late = mid ? 0 : now - fly.end, side = Math.atan2(dot(fly.t, [-straight[2], 0, straight[0]]), dot(fly.t, straight)), q = last.q, s = fly.shoot(last, late);
  send({ t: 'cast', dist: Math.round(s.dist * 10) / 10, dir: Math.round(Math.max(-0.7, Math.min(0.7, side)) * 100) / 100, neat: Math.round(q * (0.4 + 0.6 * s.timing) * 100) / 100 });
  sound('whoosh', 0.8); say(`${s.dist.toFixed(0)} metres`, last.dir > 0 && s.timing > 0.5 ? 'Good release.' : 'Let go right as the forward cast stops.'); $('main').textContent = 'Hold to recast'; last = null;
});
onSample((q, t) => {
  if (!st || st.phase !== 'play') return; if (!fly) { fly = new FlyCast(q); }
  if (holding) {
    if (!fly.stroke && Math.abs(fly.last ? fly.last.rate : 0) < 60) fly.aim(q);
    const r = fly.add(q, t);
    if (r && r.type === 'stroke') { last = r; told = false; const f = r.form; card([['Stop', f.stop, f.stop > 0.8 ? 'crisp' : 'soft'], ['Angle', f.angle, f.angle > 0.8 ? '10 and 2' : 'too wide'], ['Pause', f.wait, `${Math.min(9, r.wait).toFixed(1)} s`], ['Line out', (r.line - 7) / 13, r.line.toFixed(0) + ' m']], r.tip); send({ t: 'stroke', q: Math.round(r.q * 100) / 100, line: Math.round(r.line * 10) / 10, tip: r.tip }); fly.cue = false; }
    if (r && r.type === 'collapse') { last = null; send({ t: 'stroke', q: 0, line: 7, tip: 'The line fell. Start the cast again.' }); }
    if (!fly.stroke && last && !fly.cue && t - fly.end > fly.ideal()) { fly.cue = true; buzz(18); sound('tick'); }         // the line is straight: go
    lean = fly.last.side;
  } else { const r = fly.read(q, t); lean = r.side; if (at() === 'drift' && Math.abs(r.rate) > 190 && t - struck > 0.5) { struck = t; if (biting) { biting = false; send({ t: 'strike' }); } } }
  live({ t: 'rod', a: Math.round(fly.last.a), s: Math.round(lean), r: Math.round(reel * 100) / 100 });
});
// Reel: finger circles, in turns per second.
let ang = null; const spin = $('spin'), R = $('reel'); let click = 0, acc = 0;
const angle = (e) => { const b = R.querySelector('svg').getBoundingClientRect(); return Math.atan2(e.clientY - b.top - b.height / 2, e.clientX - b.left - b.width / 2); };
R.addEventListener('pointerdown', (e) => { R.setPointerCapture(e.pointerId); ang = angle(e); });
R.addEventListener('pointermove', (e) => { if (ang === null) return; const a = angle(e), d = Math.atan2(Math.sin(a - ang), Math.cos(a - ang)); ang = a; acc += Math.abs(d) / 6.283; turns += d; spin.setAttribute('transform', `rotate(${turns * 57.3})`); if (Math.abs(turns - click) > 0.5) { click = turns; sound('reel'); } });
for (const n of ['pointerup', 'pointercancel']) R.addEventListener(n, () => (ang = null));
setInterval(() => { reel += (Math.min(3, acc / 0.1) - reel) * 0.4; acc = 0; if (reel < 0.03) reel = 0; if (touch && at() === 'fight') live({ t: 'rod', a: 0, s: 0, r: reel }); }, 100);
$('stone').onclick = () => { send({ t: 'stone' }); };
if (touch) swipe($('main'), ({ speed, dx }) => { if (at() === 'cast' || at() === 'drift') { if (at() === 'drift') send({ t: 'pickup' }); send({ t: 'cast', dist: Math.min(24, 5 + speed * 5), dir: Math.max(-0.7, Math.min(0.7, dx)), neat: 0.7 }); } });
