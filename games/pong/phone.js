// The phone: reads its motion sensors and sends the bat pose to the screen.
import { BatTracker } from './pose.js';
import { phoneLink } from './link.js';
import { unlock, play } from './sound.js';
const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search), host = params.get('h'), seat = params.get('p') === '2' ? 2 : 1;
document.body.style.setProperty('--c', seat === 2 ? '#ffc22e' : '#ef4b43');
$('title').textContent = `${seat === 2 ? 'Yellow' : 'Red'} player`;
const tracker = new BatTracker();
let on = false, gotData = false, aimed = false, sent = 0;
const say = t => { if (t) $('msg').textContent = t; };

const STATUS = {
  connecting: 'Connecting…',
  direct: 'Connected',
  relay: 'Connected through the internet relay',
  lost: 'Reconnecting…',
  unreachable: "Can't reach the screen. Reload the page on the big screen and scan the new code.",
  taken: 'Another phone has taken this seat.',
};
let link = null;
const send = m => link?.send(m);
function connect() {
  if (!host) { $('link').textContent = ''; say('Scan the QR code on the big screen to join.'); $('go').hidden = true; return; }
  link = phoneLink(host, seat, {
    status: s => { $('link').textContent = STATUS[s]; },
    welcome: () => { if (aimed) send({ t: 'aim' }); },
    data: receive,
  });
}
function receive(m) {
  if (m.t === 'ping') send({ t: 'pong', at: m.at });
  else if (m.t === 'state') {
    if (aimed) say(m.text);
    $('again').hidden = !m.over;
  } else if (m.t === 'fx') {
    navigator.vibrate?.(m.k === 'hit' ? 25 + m.power*60 : m.k === 'win' ? [40, 60, 40] : 0);
    play(m.k === 'win' ? 'point' : m.k, m.power);          // iPhones can't vibrate, so the sound is the feedback
    if (m.k === 'hit') { document.body.classList.add('hit'); setTimeout(() => document.body.classList.remove('hit'), 90); }
  }
}
function orientation(e) {
  if (e.beta == null) return;
  gotData = true;
  tracker.orientation(e.alpha, e.beta, e.gamma, performance.now());
  const now = performance.now();
  if (now - sent < (link?.gap ?? 15)) return;
  sent = now;
  const r = tracker.read();
  send({ t: 'm', q: r.q.map(n => +n.toFixed(4)), v: r.v.map(n => +n.toFixed(2)) });
}
const motion = e => tracker.motion(e.acceleration, e.accelerationIncludingGravity, performance.now());

$('go').onclick = async () => {
  unlock();                                                // must happen inside the tap
  if (!window.isSecureContext) return say('Motion sensors only work on a secure (https) address.');
  try {
    // iPhones ask the person first, and only in response to a tap.
    const asks = [window.DeviceOrientationEvent, window.DeviceMotionEvent].map(E => E?.requestPermission?.()).filter(Boolean);
    if ((await Promise.all(asks)).some(r => r !== 'granted')) return say('Motion access was blocked. Close this tab, scan the code again and choose Allow.');
  } catch { return say("Your phone didn't allow motion access. Open this page in Safari or Chrome and try again."); }
  if (!on) { addEventListener('deviceorientation', orientation); addEventListener('devicemotion', motion); on = true; }
  navigator.wakeLock?.request('screen').catch(() => {});
  say('Reading your sensors…');
  setTimeout(() => {
    if (!gotData) return say("No motion readings. This needs a phone with a gyroscope, opened in Safari or Chrome.");
    $('go').hidden = true; $('aim').hidden = false;
    say('Point the back of your phone at the big screen, then tap the button.');
  }, 700);
};
function aim() {
  if (!tracker.aim()) return;
  unlock(); play('ready'); aimed = true; $('aim').hidden = true; $('reaim').hidden = false;
  say('Aim set. Turn or lean the phone to move your bat into the ring, then swing once.'); send({ t: 'aim' });
}
$('aim').onclick = aim; $('reaim').onclick = aim;
$('again').onclick = () => { unlock(); send({ t: 'again' }); };
addEventListener('touchend', unlock);                 // iPhones can pause sound; any tap wakes it
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (on) navigator.wakeLock?.request('screen').catch(() => {});
  link?.wake();
});
addEventListener('pagehide', () => send({ t: 'bye' }));
addEventListener('touchmove', e => e.preventDefault(), { passive: false });
connect();

if (window.SHELL.motion) $('go').click();       // the platform already asked for motion access
