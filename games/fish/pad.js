import { rot, CastSwing } from '../../shared/swing.js';
import { $, onSample, onMessage, send, live, buzz, say, card, sensor, swipe, hold, touch, sound } from '../../shared/padkit.js';
let st = null, fly = null, holding = false, biting = false, aim = 0, rodA = 20, rodS = 0, plane = null, fight = null, arrow = 0, calm = 0;
let ang = null, reel = 0, wound = 0, step = 1;
// The picture and the three steps say what to do, for someone nobody has explained it to.
function guide(g, n) {
  $('guide').dataset.g = g || ''; $('guide').hidden = !g; $('steps').hidden = !n;
  if (n) [...$('steps').children].forEach((c, i) => c.classList.toggle('on', i + 1 === n));
  if ((n || 1) !== step) { step = n || 1; send({ t: 'step', n: step }); }
}
const at = () => (st && st.phase === 'play' ? st.at : null);
function draw() {
  const menu = !st || st.phase !== 'play', fighting = at() === 'fight'; $('main').hidden = fighting; $('fight').hidden = !fighting; $('stone').hidden = menu || !st.stones; $('stone').textContent = `Throw a stone at a rival (${st ? st.stones : 0})`;
  $('aims').hidden = menu || fighting || biting || holding || at() === 'drift'; if (menu || fighting || biting || holding) $('card').hidden = true;
  if (menu) { say(st ? st.title : 'Fly fishing', 'Your phone is the fishing rod. Hold it upright.'); guide('cast'); $('main').textContent = st && st.phase === 'over' ? 'Fish again' : 'Start'; return; }
  if (fighting) return;
  if (biting) { say('Tap now!', 'A fish has your fly.'); guide('tap'); $('main').textContent = 'TAP!'; return; }
  if (touch) { say(at() === 'drift' ? 'Wait...' : 'Cast', 'Swipe up to cast, faster is further.'); guide(at() === 'drift' ? 'wait' : ''); $('main').textContent = 'Swipe up'; return; }
  if (holding) { if (step === 3) { say('Flick forward!', 'Fast, like throwing something far.'); guide('flick', 3); } else { say('Swing back', 'Tip the phone back over your shoulder.'); guide('back', 2); } $('main').textContent = 'Keep holding'; return; }
  if (at() === 'drift') { say(...(calm === 2 ? ['Keep still...', 'A fish is looking at your fly. Do not move.'] : ['Wait...', 'Twitch the rod gently to catch an eye. Tip it to move the fly.'])); guide('wait'); $('main').textContent = 'Hold to cast again'; return; }
  say('Cast your line', 'Hold the button, swing back, flick forward.'); guide('cast', 1); $('main').textContent = 'Hold here';
}
// cue: what the fish is doing, and so what you should do
const WORDS = { reel: ['REEL!', 'Wind the handle in circles with your thumb', 'reel'], left: ['STOP. LEAN LEFT', 'It is running. Let go of the handle and tip left', 'left'], right: ['STOP. LEAN RIGHT', 'It is running. Let go of the handle and tip right', 'right'], bow: ['BOW!', 'It is jumping. Point the rod at the screen', 'flick'] };
function cueUp() {
  const [w, how, pic] = WORDS[fight.cue]; say(w, how); guide(pic); $('card').hidden = true; $('fight').dataset.cue = fight.cue;
  buzz(fight.cue === 'bow' ? [60, 30, 60, 30, 60] : fight.cue === 'reel' ? [40] : [220], fight.cue === 'reel' ? '#5fe08a' : fight.cue === 'bow' ? '#ffc21a' : '#ff5a36'); sound(fight.cue === 'bow' ? 'bite' : 'tick');
}
onMessage((m) => {
  if (m.t === 'state') { const was = at(); st = m; biting = false; calm = 0; if (at() === 'fight') holding = false; if (at() === 'fight' && was !== 'fight') { reel = 0; wound = 0.25; buzz([80, 40, 80], '#ffc21a'); } if (at() !== 'fight') { fight = null; ang = null; arrow = 0; } draw(); }
  if (m.t === 'cue') { fight = { cue: m.cue }; cueUp(); }
  if (m.t === 'fight') { $('left').textContent = `${m.m} m to go`; $('needle').style.left = `${Math.min(100, m.T * 100)}%`; $('fight').classList.toggle('yes', !!m.ok); $('fight').classList.toggle('hot', m.T > 0.85); $('fight').classList.toggle('loose', m.T < 0.2); if (m.T > 0.85) buzz(30, '#ff5a36'); }
  if (m.t === 'look') { calm = 2; draw(); buzz(20, '#ffc21a'); }
  if (m.t === 'nibble') { buzz(25, '#ffc21a'); sound('tick'); say('A nibble...', 'Not yet. Keep still.'); }
  if (m.t === 'spooked') { calm = 0; draw(); say('It swam off', 'You moved. Hold still when a fish is close.'); buzz([40, 60, 40], '#ff7a5c'); }
  if (m.t === 'early') { calm = 0; draw(); say('Too early', 'Wait for the big buzz before you strike.'); buzz([40, 60, 40], '#ff7a5c'); }
  if (m.t === 'bite') { biting = true; holding = false; draw(); buzz([90, 40, 90, 40, 90], '#ffc21a'); sound('bite'); }
  if (m.t === 'missed') { biting = false; calm = 0; draw(); say('Missed', 'Tap or lift the rod as soon as it buzzes.'); }
  if (m.t === 'lost') { buzz(300, '#ff5a36'); sound('snap'); setTimeout(() => say(m.why === 'snap' ? 'Line snapped' : 'It got away', m.why === 'snap' ? 'Stop winding when it runs, and keep the needle in the green.' : 'The line went loose. Keep winding while it rests.'), 60); }
  if (m.t === 'caught') { buzz([60, 40, 60, 40, 200], '#5fe08a'); sound('good'); setTimeout(() => say(m.name, `${m.lb} lb. You earned a stone.`), 60); }
  if (m.t === 'stoned') { buzz([40, 40, 200], '#ff5a36'); say('Splash!', `${m.by} threw a stone at you.`); }
  if (m.t === 'nostone') say('Hold on', 'No rival has a fly in the water yet.');
});
function strike() { if (!biting) return; biting = false; send({ t: 'strike' }); buzz(60); setTimeout(draw, 250); }
function throwLine(c) {
  const dir = aim;                                  // the line goes where the ring is, every time
  send({ t: 'cast', dist: Math.round(c.dist * 10) / 10, dir: Math.round(dir * 100) / 100, neat: Math.round(c.neat * 100) / 100 });
  buzz([30, 30, Math.round(40 + c.dist * 3)], '#5fe08a'); sound('whoosh', 1); say(`${c.dist.toFixed(0)} metres!`, c.tip);
  card([['Flick', c.power, c.power > 0.7 ? 'huge' : c.power > 0.35 ? 'good' : 'soft'], ['Back swing', c.back, c.back > 0.6 ? 'full' : 'short']], c.tip);
  $('main').textContent = 'Hold to cast again'; guide('wait');
}
// The rod has flown: one swing, one cast. No need to time the button.
function release(c) { holding = false; plane = fly.arc.t ? { t: fly.arc.t, r: fly.arc.r } : plane; fly = null; throwLine(c); }
hold($('main'), () => {
  if (!st || st.phase !== 'play') return;
  if (biting) return strike();
  if (touch || !sensor.q) return;
  if (at() === 'drift') { send({ t: 'pickup' }); st.at = 'cast'; calm = 0; }
  fly = new CastSwing(sensor.q); holding = true; step = 1; buzz(25); guide('back', 2); draw();
}, (e, cancelled) => {
  if (!st || st.phase !== 'play') return send({ t: 'start' });
  if (!holding) return; const c = !cancelled && fly.finish();
  if (c) return release(c);
  holding = false; fly = null; draw(); say('Try again', 'Keep holding while you swing back, then flick forward.');
});
onSample((q, t) => {
  if (!st || st.phase !== 'play') return;
  const spin = Math.hypot(...sensor.w) * 57.3, up = rot(q, [0, 1, 0]), deg = (v) => Math.asin(Math.max(-1, Math.min(1, v))) * 57.3;
  if (holding && fly) {
    const r = fly.add(q, t); ({ a: rodA, s: rodS } = fly.rod()); if (r) release(r);
    else if (step === 2 && fly.low < -40) { buzz(40, '#ffc21a'); sound('tick'); guide('flick', 3); draw(); }
  } else {
    // Which way the phone leans, measured from the direction of your own cast.
    const tt = plane ? up[0] * plane.t[0] + up[2] * plane.t[2] : Math.hypot(up[0], up[2]);
    rodA = Math.atan2(tt, up[1]) * 57.3; rodS = plane ? deg(up[0] * plane.r[0] + up[2] * plane.r[2]) : 0;
    if (biting && spin > 130) strike();
  }
  push();
});
const push = () => live({ t: 'rod', a: Math.round(rodA), s: Math.round(arrow ? arrow * 30 : rodS), r: Math.round(reel * 100) / 100 });
$('aims').querySelectorAll('button').forEach((b) => (b.onclick = () => { aim = Math.max(-0.28, Math.min(0.28, aim + +b.dataset.a * 0.07)); send({ t: 'aim', a: Math.round(aim * 100) / 100 }); buzz(10); }));
// Arrows do the same job as tipping the phone, for anyone who would rather tap.
for (const [id, d] of [['pl', -1], ['pr', 1]]) { $(id).hidden = !touch; hold($(id), () => { arrow = d; push(); }, () => { arrow = 0; push(); }); }
// The reel: turn the handle with your thumb. Only going round counts, so scrubbing back and forth winds nothing.
const R = $('reel'), crank = $('crank'), spool = $('spool'); let turned = 0, shownAngle = -1.57, clicks = 0;
const angle = (e) => { const b = R.querySelector('svg').getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2; return Math.hypot(x, y) < b.width * 0.07 ? null : Math.atan2(y, x); };
const place = () => { crank.setAttribute('transform', `rotate(${shownAngle * 57.3 + 90})`); spool.setAttribute('transform', `rotate(${shownAngle * 57.3 * 1.8})`); };
R.addEventListener('pointerdown', (e) => { R.setPointerCapture(e.pointerId); ang = angle(e); if (ang !== null) { shownAngle = ang; place(); } });
R.addEventListener('pointermove', (e) => {
  if (!R.hasPointerCapture(e.pointerId)) return; const a = angle(e); if (a === null) return; if (ang === null) { ang = a; return; }
  const d = Math.atan2(Math.sin(a - ang), Math.cos(a - ang)); ang = a; turned += d / 6.283; shownAngle = a; place();
  clicks += Math.abs(d); if (clicks > 0.7) { clicks = 0; sound('reel'); buzz(8); }
});
for (const n of ['pointerup', 'pointercancel']) R.addEventListener(n, () => { ang = null; });
let recent = [];
setInterval(() => {
  recent.push(turned); turned = 0; if (recent.length > 4) recent.shift();
  reel = Math.min(3, Math.abs(recent.reduce((x, y) => x + y, 0)) / (recent.length * 0.1)); if (ang === null) reel = 0;
  if (at() === 'fight') { wound = Math.min(1, wound + reel * 0.008); $('line').setAttribute('r', (28 + wound * 30).toFixed(1)); push(); }
}, 100);
$('stone').onclick = () => { send({ t: 'stone' }); };
place();
if (touch) swipe($('main'), ({ speed, dx }) => { if (!biting && (at() === 'cast' || at() === 'drift')) { if (at() === 'drift') send({ t: 'pickup' }); send({ t: 'cast', dist: Math.min(120, 8 + speed * 22), dir: Math.max(-0.28, Math.min(0.28, dx * 0.2 + aim)), neat: 0.8 }); } });
