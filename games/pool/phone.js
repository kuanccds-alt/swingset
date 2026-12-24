'use strict';
const params = new URLSearchParams(location.search);
let me = params.get('p') === '2' ? 2 : 1;
let ws = null;
const $ = id => document.getElementById(id);
const COLORS = ['#f5f2ea', '#f2c417', '#1d5fd1', '#d9342b', '#6b2fa0', '#ee7a15', '#178a4c', '#8c1f2d', '#141414'];
const color = n => COLORS[n > 8 ? n - 8 : n];

let state = null, joined = false;
let orient = null, gotMotion = false;
let aim = 0, zero = null, aimBase = 0, aimKey = '';
let pulling = false, samples = [], touchStart = null, touchPull = 0;

function post(body) {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(body));
  else $('error').textContent = 'Not connected to the computer.';
}
let failures = 0;
function connect() {
  ws = new PhoneSocket(me, params);
  ws.onopen = () => { failures = 0; $('error').textContent = ''; };
  ws.onmessage = e => {
    const { event, data } = JSON.parse(e.data);
    if (event === 'state') { state = data; me = data.you || me; render(); }
    if (event === 'result') $('error').textContent = data.error || '';
  };
  ws.onclose = () => {
    $('msg').textContent = ++failures > 3 ? 'Cannot reach the table. Keep the table page open, or scan its code again.' : 'Reconnecting…';
    setTimeout(connect, 1500);
  };
}
const buzz = ms => navigator.vibrate && navigator.vibrate(ms);

// ---- saved preferences ----
for (const id of ['aimmode', 'sens', 'powermode', 'full']) {
  const saved = localStorage.getItem('pool-' + id);
  if (saved) $(id).value = saved;
  $(id).addEventListener('change', () => { localStorage.setItem('pool-' + id, $(id).value); recenter(); help(); });
}
function help() {
  $('aimhelp').textContent = {
    rotate: 'Hold the phone flat and turn it like a compass needle. Watch the line on the computer.',
    tilt: 'Tip the left or right edge down. Watch the line on the computer.',
    touch: 'Swipe left or right on the big button, then tap it.',
  }[$('aimmode').value];
  const touch = $('powermode').value === 'touch';
  $('powerhelp').textContent = touch ? 'Press the big button, drag down, and let go.'
    : 'Press and HOLD the big button, pull the phone straight back, stop, then LET GO to shoot. Keep a firm grip.';
  $('pull').textContent = touch ? 'Drag down from here' : pulling ? 'Let go to SHOOT' : 'Hold and pull back';
}

// ---- sensors ----
addEventListener('deviceorientation', e => {
  if (e.alpha === null && e.gamma === null) return;
  orient = { alpha: e.alpha, beta: e.beta, gamma: e.gamma };
  if (visible('s-aim') && $('aimmode').value !== 'touch') updateAim();
});
addEventListener('devicemotion', e => {
  const a = e.acceleration;
  if (!a || a.x === null) return;
  gotMotion = true;
  if (!pulling) return;
  const world = Motion.toWorld([a.x, a.y, a.z], orient || {});
  samples.push({ t: e.timeStamp / 1000, a: world });
  // Live preview only; the final number is drift-corrected on the second tap.
  if (samples.length % 4 === 0) showPower(Motion.pullDistance(samples, 0.05));
});

async function join() {
  try {
    // iPhone only grants these from a tap, so ask for both before waiting on either.
    const asks = [window.DeviceMotionEvent, window.DeviceOrientationEvent]
      .filter(E => E && E.requestPermission).map(E => E.requestPermission());
    await Promise.all(asks);
  } catch (err) { $('error').textContent = 'Motion access was refused. You can still play by swiping.'; }
  joined = true;
  $('s-join').classList.add('hidden');
  $('msg').textContent = 'Connecting…';
  connect();
  if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {});
  // Fall back to swiping if no sensor data shows up.
  setTimeout(() => {
    if (!orient) $('aimmode').value = 'touch';
    if (!gotMotion) $('powermode').value = 'touch';
    if (!orient || !gotMotion) $('error').textContent = 'No motion sensor data, so swipe controls are on.';
    help();
  }, 1500);
}
$('join').addEventListener('click', join);

// ---- screens ----
const visible = id => !$(id).classList.contains('hidden');
function show(id) {
  for (const s of ['s-join', 's-wait', 's-select', 's-aim', 's-power']) $(s).classList.toggle('hidden', s !== id);
}

function render() {
  if (!joined) return;
  const g = state.groups[me];
  $('who').textContent = `Player ${me}${g ? ' · ' + g : ''}`;
  $('msg').textContent = state.message;
  const mine = state.turn === me && !state.winner && !state.rolling;
  const placing = mine && state.ballInHand && state.stage === 'select';
  $('mini').classList.toggle('hidden', !placing);
  if (placing) drawMini();

  if (!mine) {
    stopPull();
    $('waittext').textContent = state.winner ? (state.winner === me ? 'You win! 🎱' : 'You lose this one.') + ' Press "New game" on the computer.'
      : state.rolling ? 'Balls rolling…' : `Waiting for Player ${state.turn}…`;
    if (visible('s-wait') === false) show('s-wait');
    return;
  }
  if (state.stage === 'select') { stopPull(); show('s-select'); drawGrid(); }
  if (state.stage === 'aim') {
    stopPull();
    const key = `${state.shotId}:${state.selected}`;
    if (!visible('s-aim') || key !== aimKey) { // new target: aim starts on that ball
      aimKey = key; aim = state.aim; recenter(); show('s-aim'); buzz(20);
    }
    drawDial();
  }
  if (state.stage === 'power' && !visible('s-power')) { show('s-power'); $('reading').innerHTML = '&nbsp;'; $('meter').firstChild.style.width = '0'; help(); }
}

function drawGrid() {
  $('balls').replaceChildren(...state.balls.filter(b => b.n && !b.in).map(b => {
    const el = document.createElement('button'), num = document.createElement('span');
    el.className = 'ball' + (state.targets.includes(b.n) ? '' : ' not-mine');
    el.style.background = b.n > 8 ? `linear-gradient(#fff 18%, ${color(b.n)} 18% 82%, #fff 82%)` : color(b.n);
    num.textContent = b.n; el.append(num);
    el.addEventListener('click', () => post({ type: 'select', ball: b.n }));
    return el;
  }));
}
$('freeaim').addEventListener('click', () => post({ type: 'freeaim' }));
for (const b of document.querySelectorAll('[data-back]')) b.addEventListener('click', () => { stopPull(); post({ type: 'back' }); });

// ---- cue ball placement ----
const mini = $('mini'), mctx = mini.getContext('2d');
function drawMini() {
  const k = mini.width / state.table.w;
  mctx.fillStyle = '#12804f'; mctx.fillRect(0, 0, mini.width, mini.height);
  for (const p of state.table.pockets) { mctx.beginPath(); mctx.arc(p.x * k, p.y * k, 12, 0, 7); mctx.fillStyle = '#000'; mctx.fill(); }
  for (const b of state.balls) if (!b.in) {
    const x = b.x * k, y = b.y * k, r = state.table.r * k * 1.3;
    mctx.beginPath(); mctx.arc(x, y, r, 0, 7); mctx.fillStyle = b.n > 8 ? '#f5f2ea' : color(b.n); mctx.fill();
    if (b.n > 8) { mctx.fillStyle = color(b.n); mctx.fillRect(x - r * 0.85, y - r * 0.5, r * 1.7, r); }
    if (b.n) {
      mctx.beginPath(); mctx.arc(x, y, r * 0.62, 0, 7); mctx.fillStyle = '#fff'; mctx.fill();
      mctx.fillStyle = '#111'; mctx.font = `700 ${r}px system-ui`; mctx.textAlign = 'center'; mctx.textBaseline = 'middle';
      mctx.fillText(b.n, x, y);
    }
  }
  $('msg').textContent = state.message + ' Tap the small table to place the cue ball.';
}
mini.addEventListener('click', e => {
  const r = mini.getBoundingClientRect();
  post({ type: 'place', x: (e.clientX - r.left) / r.width * state.table.w, y: (e.clientY - r.top) / r.height * state.table.h });
});

// ---- aiming ----
let lastSent = 0, pending = null;
function sendAim() {
  clearTimeout(pending);
  const wait = 60 - (performance.now() - lastSent);
  pending = setTimeout(() => { lastSent = performance.now(); if (visible('s-aim')) post({ type: 'aim', angle: aim }); }, Math.max(0, wait));
}
function recenter() { zero = orient && { ...orient }; aimBase = aim; }
function updateAim() {
  if (!orient) return;
  if (!zero) recenter();
  const k = +$('sens').value, mode = $('aimmode').value;
  // Turning the phone clockwise, or dipping its right edge, turns the aim clockwise on screen.
  const deg = mode === 'tilt' ? Motion.angleDiff(orient.gamma, zero.gamma) * k : -Motion.angleDiff(orient.alpha, zero.alpha) * k;
  const next = aimBase + deg * Math.PI / 180;
  if (Math.abs(next - aim) < 0.0015) return;
  aim = next; drawDial(); sendAim();
}
function drawDial() { $('dial').textContent = (((aim * 180 / Math.PI) % 360 + 360) % 360).toFixed(1) + '°'; }
function nudge(d) { aim += d; aimBase += d; drawDial(); sendAim(); }
$('left').addEventListener('click', () => nudge(-0.006));
$('right').addEventListener('click', () => nudge(0.006));
$('recenter').addEventListener('click', recenter);

let swipeX = null, swiped = false;
$('lock').addEventListener('pointerdown', e => { swipeX = e.clientX; swiped = false; });
$('lock').addEventListener('pointermove', e => {
  if (swipeX === null || $('aimmode').value !== 'touch') return;
  const dx = e.clientX - swipeX;
  if (!swiped && Math.abs(dx) < 6) return;
  swiped = true; swipeX = e.clientX;
  aim += dx * 0.004 * +$('sens').value; aimBase = aim; drawDial(); sendAim();
});
$('lock').addEventListener('pointerup', () => {
  swipeX = null;
  if (swiped) return;
  clearTimeout(pending); buzz(40);
  post({ type: 'lock', angle: aim });
});

// ---- power ----
const powerFor = dist => Math.min(1, dist / +$('full').value);
let lastPull = 0;
function sendPull(power) {
  if (performance.now() - lastPull < 100) return;
  lastPull = performance.now(); post({ type: 'pull', power });
}
function showPower(dist) {
  sendPull(powerFor(dist));
  $('meter').firstChild.style.width = powerFor(dist) * 100 + '%';
  $('reading').textContent = `about ${Math.round(dist * 100)} cm → ${Math.round(powerFor(dist) * 100)}% power`;
}
function stopPull() { pulling = false; samples = []; touchStart = null; touchPull = 0; }

// Hold the button to draw the cue back, let go to strike.
$('pull').addEventListener('pointerdown', e => {
  e.preventDefault();
  $('pull').setPointerCapture(e.pointerId);
  $('error').textContent = '';
  if ($('powermode').value === 'touch') { touchStart = e.clientY; touchPull = 0; return; }
  samples = []; pulling = true; buzz(30); help();
});
$('pull').addEventListener('pointermove', e => {
  if (touchStart === null) return;
  touchPull = Math.max(0, e.clientY - touchStart) / 260;
  $('meter').firstChild.style.width = Math.min(1, touchPull) * 100 + '%';
  $('reading').textContent = `${Math.round(Math.min(1, touchPull) * 100)}% power`;
  sendPull(Math.min(1, touchPull));
});
function release() {
  let power = 0;
  if (touchStart !== null) {
    if (touchPull > 0.03) power = Math.min(1, touchPull);
    touchStart = null;
  } else if (pulling) {
    pulling = false; help();
    const dist = Motion.pullDistance(samples);
    showPower(dist);
    if (dist < 0.02) $('error').textContent = 'No pull detected. Hold the button, pull the phone back, stop, then let go.';
    else power = powerFor(dist);
  } else return;
  if (!power) return post({ type: 'pull', power: 0 });
  buzz(80);
  post({ type: 'shoot', power });
}
$('pull').addEventListener('pointerup', release);
// A phone call or system gesture must not fire the shot.
$('pull').addEventListener('pointercancel', () => { stopPull(); help(); post({ type: 'pull', power: 0 }); });
$('pull').addEventListener('contextmenu', e => e.preventDefault());
help();

// Opened without a link from a table: ask for the room code.
if (!params.get('r')) {
  $('s-join').classList.add('hidden');
  $('s-room').classList.remove('hidden');
}
$('roomgo').addEventListener('click', () => {
  const code = $('roomcode').value.trim().toUpperCase();
  if (code.length !== 8) { $('error').textContent = 'The room code has 8 characters.'; return; }
  location.search = 'r=' + code + '&p=' + $('roomplayer').value + '&b=0';
});
$('hosthere').addEventListener('click', () => { sessionStorage.setItem('pool-host-here', '1'); location.href = './'; });

if (window.SHELL.motion) join();       // the platform already asked for motion access
