import { rot, CastSwing } from '../../shared/swing.js';
import { $, onSample, onMessage, send, live, buzz, say, card, sensor, swipe, hold, touch, sound } from '../../shared/padkit.js';
let st = null, fly = null, holding = false, biting = false, aim = 0, rodA = 20, rodS = 0, plane = null, fight = null, arrow = 0, lastYank = 0, lastTwitch = 0;
let ang = null, reel = 0, turns = 0;
const at = () => (st && st.phase === 'play' ? st.at : null);
function draw() {
  const menu = !st || st.phase !== 'play', fighting = at() === 'fight'; $('main').hidden = fighting; $('fight').hidden = !fighting; $('stone').hidden = menu || !st.stones; $('stone').textContent = `Throw a stone at a rival (${st ? st.stones : 0})`;
  $('aims').hidden = menu || fighting || biting;
  if (menu) { say(st ? st.title : 'Fly fishing', 'Hold the phone upright like a fishing rod, any way round.'); $('main').textContent = st && st.phase === 'over' ? 'Fish again' : 'Start'; return; }
  if (fighting) return;
  if (biting) { say('Bite!', 'Tap the big button, or flick the phone.'); $('main').textContent = 'STRIKE!'; return; }
  if (touch) { say(at() === 'drift' ? 'Wait for the bite' : 'Cast', 'Swipe up to cast, faster is further.'); $('main').textContent = 'Swipe up'; return; }
  if (holding) { $('main').textContent = 'Swing back, flick!'; return; }
  if (at() === 'drift') { say('Wait for the bite', 'A few seconds. Wiggle the phone to call a fish over.'); $('main').textContent = 'Hold to recast'; }
  else { say('Cast', 'Hold the button. Bring the phone back over your shoulder, then flick it forward. Further out means bigger fish.'); $('main').textContent = 'Hold to cast'; }
}
const WORDS = { reel: ['REEL!', 'Hold the wheel'], left: ['PULL LEFT', 'Tip the phone left'], right: ['PULL RIGHT', 'Tip the phone right'], yank: ['YANK!', 'Flick the phone up'] };
function cueUp() {
  const [w, how] = WORDS[fight.cue]; say(w, how); $('fight').dataset.cue = fight.cue;
  buzz(fight.cue === 'yank' ? [60, 30, 60, 30, 60] : fight.cue === 'reel' ? [50] : [180], fight.cue === 'reel' ? '#5fe08a' : fight.cue === 'yank' ? '#ffc21a' : '#ff5a36'); sound(fight.cue === 'yank' ? 'bite' : 'tick');
}
onMessage((m) => {
  if (m.t === 'state') { const was = at(); st = m; biting = false; if (at() === 'fight') holding = false; if (at() === 'fight' && was !== 'fight') { turns = reel = 0; buzz([80, 40, 80], '#ffc21a'); } if (at() !== 'fight') { fight = null; ang = null; arrow = 0; } draw(); }
  if (m.t === 'cue') { fight = { cue: m.cue }; cueUp(); }
  if (m.t === 'fight') { $('left').textContent = `${m.m} m to go`; const b = $('load'); b.style.setProperty('--k', m.T); b.className = m.T > 0.7 ? 'bad' : m.T > 0.4 ? 'ok' : 'good'; $('fight').classList.toggle('yes', !!m.ok); if (m.ok && fight && fight.cue !== 'reel') buzz(12, '#5fe08a'); }
  if (m.t === 'yanked') { buzz([40, 30, 120], '#5fe08a'); sound('good'); say(`+${m.m} m!`, 'Great pull.'); }
  if (m.t === 'bite') { biting = true; holding = false; draw(); buzz([90, 40, 90, 40, 90], '#ffc21a'); sound('bite'); }
  if (m.t === 'missed') { biting = false; draw(); say('Missed', 'Tap as soon as the phone buzzes.'); }
  if (m.t === 'lost') { buzz(300, '#ff5a36'); sound('snap'); setTimeout(() => say(m.why === 'snap' ? 'Line snapped' : 'It got away', m.why === 'snap' ? 'When it runs, tip the phone and let go of the wheel.' : 'Follow the big word on the screen.'), 60); }
  if (m.t === 'caught') { buzz([60, 40, 60, 40, 200], '#5fe08a'); sound('good'); setTimeout(() => say(m.name, `${m.lb} lb. You earned a stone.`), 60); }
  if (m.t === 'stoned') { buzz([40, 40, 200], '#ff5a36'); say('Splash!', `${m.by} threw a stone at you.`); }
  if (m.t === 'nostone') say('Hold on', 'No rival has a fly in the water yet.');
});
function strike() { if (!biting) return; biting = false; send({ t: 'strike' }); buzz(60); setTimeout(draw, 250); }
function throwLine(c) {
  const dir = Math.max(-0.75, Math.min(0.75, c.dir + aim));
  send({ t: 'cast', dist: Math.round(c.dist * 10) / 10, dir: Math.round(dir * 100) / 100, neat: Math.round(c.neat * 100) / 100 });
  buzz([30, 30, Math.round(40 + c.dist * 3)], '#5fe08a'); sound('whoosh', 1); say(`${c.dist.toFixed(0)} metres!`, c.tip);
  card([['Power', c.power, c.power > 0.7 ? 'strong' : c.power > 0.35 ? 'good' : 'soft'], ['Back swing', c.back, c.back > 0.6 ? 'full' : 'short']], c.tip);
  $('main').textContent = 'Hold to recast';
}
// The rod has flown: one swing, one cast. No need to time the button.
function release(c) { holding = false; plane = fly.arc.t ? { t: fly.arc.t, r: fly.arc.r } : plane; fly = null; throwLine(c); }
hold($('main'), () => {
  if (!st || st.phase !== 'play') return;
  if (biting) return strike();
  if (touch || !sensor.q) return;
  if (at() === 'drift') { send({ t: 'pickup' }); st.at = 'cast'; }
  fly = new CastSwing(sensor.q); holding = true; buzz(25); say('Back...', 'then flick forward.'); draw();
}, (e, cancelled) => {
  if (!st || st.phase !== 'play') return send({ t: 'start' });
  if (!holding) return; const c = !cancelled && fly.finish();
  if (c) return release(c);
  holding = false; fly = null; draw(); say('Swing it', 'Keep holding, bring the phone back, then flick it forward.');
});
onSample((q, t) => {
  if (!st || st.phase !== 'play') return;
  const spin = Math.hypot(...sensor.w) * 57.3, up = rot(q, [0, 1, 0]), deg = (v) => Math.asin(Math.max(-1, Math.min(1, v))) * 57.3;
  if (holding && fly) {
    const r = fly.add(q, t); ({ a: rodA, s: rodS } = fly.rod()); if (r) release(r);
  } else {
    // Which way the phone leans, measured from the direction of your own cast.
    const tt = plane ? up[0] * plane.t[0] + up[2] * plane.t[2] : Math.hypot(up[0], up[2]);
    rodA = Math.atan2(tt, up[1]) * 57.3; rodS = plane ? deg(up[0] * plane.r[0] + up[2] * plane.r[2]) : 0;
    if (biting && spin > 120) strike();
    else if (at() === 'fight' && fight && fight.cue === 'yank' && spin > 150 && t - lastYank > 0.8) { lastYank = t; send({ t: 'yank' }); }
    else if (at() === 'drift' && spin > 70 && t - lastTwitch > 0.9) { lastTwitch = t; send({ t: 'twitch' }); buzz(10); }
  }
  push();
});
const push = () => live({ t: 'rod', a: Math.round(rodA), s: Math.round(arrow ? arrow * 30 : rodS), r: Math.round(reel * 100) / 100 });
$('aims').querySelectorAll('button').forEach((b) => (b.onclick = () => { aim = Math.max(-0.6, Math.min(0.6, aim + +b.dataset.a * 0.15)); send({ t: 'aim', a: Math.round(aim * 100) / 100 }); buzz(10); }));
// Arrows do the same job as tipping the phone, for anyone who would rather tap.
for (const [id, d] of [['pl', -1], ['pr', 1]]) hold($(id), () => { arrow = d; if (fight && fight.cue === 'yank') send({ t: 'yank' }); push(); }, () => { arrow = 0; push(); });
// The wheel: hold it to reel, circle it to reel faster.
const wheel = $('spin'), R = $('reel'); let acc = 0, clicks = 0;
const angle = (e) => { const b = R.querySelector('svg').getBoundingClientRect(); return Math.atan2(e.clientY - b.top - b.height / 2, e.clientX - b.left - b.width / 2); };
R.addEventListener('pointerdown', (e) => { R.setPointerCapture(e.pointerId); ang = angle(e); reel = 1; push(); });
R.addEventListener('pointermove', (e) => { if (ang === null) return; const a = angle(e), d = Math.atan2(Math.sin(a - ang), Math.cos(a - ang)); ang = a; acc += Math.abs(d) / 6.283; });
for (const n of ['pointerup', 'pointercancel']) R.addEventListener(n, () => { ang = null; reel = 0; push(); });
setInterval(() => { reel = ang === null ? 0 : Math.max(1, Math.min(2, acc / 0.1)); acc = 0; if (reel) { turns += reel * 0.12; wheel.setAttribute('transform', `rotate(${turns * 360})`); if (turns - clicks > 0.4) { clicks = turns; sound('reel'); } } if (at() === 'fight') push(); }, 100);
$('stone').onclick = () => { send({ t: 'stone' }); };
if (touch) swipe($('main'), ({ speed, dx }) => { if (!biting && (at() === 'cast' || at() === 'drift')) { if (at() === 'drift') send({ t: 'pickup' }); send({ t: 'cast', dist: Math.min(60, 10 + speed * 16), dir: Math.max(-0.75, Math.min(0.75, dx * 0.6 + aim)), neat: 0.8 }); } });
