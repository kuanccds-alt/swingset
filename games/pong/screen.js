// The shared screen: holds the game, draws it, and talks to the two phones.
import * as THREE from './vendor/three.js';
import { Game, TABLE, PLANE, aiQ } from './game.js';
import { hostLink } from './link.js';
import { unlock, audible, play } from './sound.js';
const { L, W, H, NET, R } = TABLE;
const $ = id => document.getElementById(id);
const NAMES = ['Red', 'Yellow'], COL = ['#ef4b43', '#ffc22e'];

/* ---------- 3D scene ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#10213d');
scene.fog = new THREE.Fog('#10213d', 7, 15);
scene.add(new THREE.HemisphereLight('#dfe9ff', '#33271c', 1.5));
const sun = new THREE.DirectionalLight('#fff4dd', 1.8);
sun.position.set(1.5, 5, 1); sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 });
sun.shadow.mapSize.set(1024, 1024);
scene.add(sun);
const mat = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...extra });
const add = (geo, m, x = 0, y = 0, z = 0, parent = scene) => {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o;
};
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const floor = add(new THREE.PlaneGeometry(40, 40), mat('#9c6b43')); floor.rotation.x = -Math.PI/2; floor.castShadow = false;
add(box(W*2, 0.04, L*2), mat('#1767a6', { roughness: 0.55 }), 0, H - 0.02, 0);
const white = mat('#f7f4ea');
for (const x of [-W + 0.01, 0, W - 0.01]) add(box(x ? 0.02 : 0.006, 0.004, L*2), white, x, H, 0);
for (const z of [-L + 0.01, L - 0.01]) add(box(W*2, 0.004, 0.02), white, 0, H, z);
add(box(W*2 + 0.3, NET, 0.004), mat('#dfe6f0', { transparent: true, opacity: 0.38 }), 0, H + NET/2, 0).castShadow = false;
add(box(W*2 + 0.3, 0.015, 0.012), white, 0, H + NET, 0);
for (const x of [-W - 0.15, W + 0.15]) add(box(0.02, NET + 0.02, 0.02), mat('#222b3a'), x, H + NET/2, 0);
for (const x of [-W + 0.12, W - 0.12]) for (const z of [-L + 0.25, L - 0.25]) add(box(0.05, H - 0.04, 0.05), mat('#222b3a'), x, (H - 0.04)/2, z);

const bats = COL.map(color => {
  const g = new THREE.Group(); scene.add(g);
  const disc = (r, t, m, z) => { const d = add(new THREE.CylinderGeometry(r, r, t, 40), m, 0, 0, z, g); d.rotation.x = Math.PI/2; return d; };
  disc(0.088, 0.012, mat('#c9925a'), 0);
  disc(0.082, 0.004, mat(color), 0.008); disc(0.082, 0.004, mat('#1b1b22'), -0.008);
  add(box(0.03, 0.1, 0.022), mat('#c9925a'), 0, -0.125, 0, g);
  return g;
});
const ball = add(new THREE.SphereGeometry(R*1.35, 24, 16), mat('#fff6e6', { emissive: '#8a5a18' }));
const shadow = add(new THREE.CircleGeometry(R*1.5, 24), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.45 }));
shadow.rotation.x = -Math.PI/2; shadow.castShadow = false;
const trail = Array.from({ length: 10 }, (_, i) => {
  const t = add(new THREE.SphereGeometry(R*(1.1 - i*0.08), 10, 8), new THREE.MeshBasicMaterial({ color: '#ffd28a', transparent: true, opacity: 0.32*(1 - i/10) }));
  t.castShadow = t.receiveShadow = false; return t;
});
// A ring that closes in on the spot where you should meet the ball.
const rings = COL.map(color => { const r = add(new THREE.RingGeometry(0.085, 0.1, 40), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthTest: false })); r.castShadow = false; return r; });
const cams = [0, 1, 2].map(() => new THREE.PerspectiveCamera(45, 1, 0.05, 40));

/* ---------- sound ---------- */
function unlockSound() { unlock(); setTimeout(() => { $('sound').hidden = audible(); }, 200); }
$('sound').onclick = unlockSound;
addEventListener('pointerdown', unlockSound);
addEventListener('keydown', unlockSound);
unlockSound();                                   // works straight away where the browser already allows it

/* ---------- effects ---------- */
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fx = [], strikes = [null, null];
let shake = 0;
// A short-lived mesh: `step(k, mesh)` draws it at k = 0..1 of its life.
function spawn(geo, color, secs, step) {
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  scene.add(m); fx.push({ m, step, born: performance.now(), secs }); step(0, m);
}
const ringGeo = new THREE.RingGeometry(0.8, 1, 32), sparkGeo = new THREE.BoxGeometry(0.012, 0.012, 0.012), bitGeo = new THREE.PlaneGeometry(0.035, 0.022);
function burst(x, y, z, color, power) {
  spawn(ringGeo, '#ffffff', 0.28, (k, m) => { m.position.set(x, y, z); m.scale.setScalar(0.04 + k*(0.18 + power*0.22)); m.material.opacity = 1 - k; });
  for (let i = 0; i < 8 + power*14; i++) {
    const a = Math.random()*Math.PI*2, v = 0.2 + Math.random()*(0.4 + power*0.6), up = Math.random()*0.5 - 0.1;
    spawn(sparkGeo, i % 3 ? color : '#ffffff', 0.42, (k, m) => { m.position.set(x + Math.cos(a)*v*k, y + up*k + Math.sin(a)*v*k*0.6, z); m.material.opacity = 1 - k; });
  }
}
const ripple = (x, z) => spawn(ringGeo, '#ffffff', 0.45, (k, m) => { m.position.set(x, H + 0.006, z); m.rotation.x = -Math.PI/2; m.scale.setScalar(0.02 + k*0.14); m.material.opacity = 0.8*(1 - k); });
function confetti(side) {
  if (calm) return;
  for (let i = 0; i < 90; i++) {
    const x = (Math.random() - 0.5)*2.4, z = side*(0.2 + Math.random()*1.4), y0 = H + 0.9 + Math.random()*0.7, spin = 4 + Math.random()*10, drift = (Math.random() - 0.5)*0.5;
    spawn(bitGeo, [COL[0], COL[1], '#f7f4ea', '#4fd1c5'][i % 4], 1.8 + Math.random(), (k, m) => {
      m.position.set(x + drift*k, y0 - k*1.5, z); m.rotation.set(k*spin, k*spin*0.7, 0); m.material.opacity = Math.min(1, (1 - k)*4);
    });
  }
}
function effects(now) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const e = fx[i], k = (now - e.born)/1000/e.secs;
    if (k >= 1) { scene.remove(e.m); e.m.material.dispose(); fx.splice(i, 1); } else e.step(k, e.m);
  }
  shake *= 0.86;
}
const pop = (el, cls = 'pop') => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
const resetTrail = () => trail.forEach(t => t.position.fromArray(game.ball.p));

/* ---------- game ---------- */
let mode = 'lobby', tvView = false, bannerUntil = 0;
const conns = [null, null], ready = [false, false], lags = [0.04, 0.04], tagUntil = [0, 0];
const send = (i, msg) => conns[i]?.send(msg);
function banner(title, sub = '', secs = 1.6) {
  $('banner').innerHTML = title ? `<div class="big">${title}</div><p>${sub}</p>` : '';
  bannerUntil = secs ? performance.now() + secs*1000 : Infinity;
  if (title) pop($('banner'));
}
function tag(i, text, secs = 0.7) { $('tag' + i).textContent = text; pop($('tag' + i)); tagUntil[i] = performance.now() + secs*1000; }
const who = i => game.p[i].ai ? 'Computer' : NAMES[i];
const WHY = { net: 'Into the net', out: 'Off the table', missed: 'Missed it', short: 'Did not get over' };
const game = new Game((type, d) => {
  if (type === 'hit') {
    play('hit', d.power);
    strikes[d.player] = { at: performance.now(), x: d.x, y: d.y, z: d.z };
    burst(d.x, d.y, d.z, COL[d.player], d.power);
    resetTrail();
    if (!calm && d.power > 0.6) shake = 0.03 + d.power*0.02;
    send(d.player, { t: 'fx', k: 'hit', power: d.power });
    if (!d.serve && !game.p[d.player].ai) tag(d.player, d.quality > 0.75 ? (d.power > 0.6 ? 'Smash!' : 'Sweet spot') : d.quality < 0.35 ? (d.off < 0 ? 'A bit late' : 'A bit early') : 'Nice');
  } else if (type === 'swing') {
    play('swing', Math.min(1, d.speed/6)); send(d.player, { t: 'fx', k: 'swing', power: Math.min(1, d.speed/6) });
  } else if (type === 'bounce') { play('bounce'); ripple(d.x, d.z); }
  else if (type === 'net') play('net');
  else if (type === 'whiff') { play('miss'); tag(d.player, { early: 'Swung too soon', late: 'Too late', reach: 'Bat not in line' }[d.why]); send(d.player, { t: 'fx', k: 'miss' }); }
  else if (type === 'point') {
    banner(`Point to ${who(d.winner)}`, WHY[d.why] + (d.rally > 5 ? `, after ${d.rally} shots` : ''));
    play('point'); play('cheer', Math.min(1, d.rally/10));
    hud(); pop($('score').children[d.winner], 'bump');
    [0, 1].forEach(i => send(i, { t: 'fx', k: i === d.winner ? 'win' : 'lose' }));
  } else if (type === 'serve') {
    const human = !game.p[d.player].ai;
    banner(`${who(d.player)} serves`, human ? 'Swing your phone to serve' : '', 2);
    resetTrail(); play('serve');
    tellPhones();
  } else if (type === 'over') {
    banner(`${who(d.winner)} wins!`, `${game.score[d.winner]} to ${game.score[1 - d.winner]}`, 0);
    play('win'); play('cheer', 1); confetti(d.winner ? -1 : 1);
    $('again').hidden = false; tellPhones();
    if (mode === 'game' && !game.p[d.winner].ai) window.HUBLINK?.win([d.winner]);
  }
});
function hud() {
  $('score').innerHTML = [0, 1].map(i => `<div style="--c:${COL[i]}">${who(i)}${game.server === i && game.phase !== 'over' ? ', serving' : ''}<b>${game.score[i]}</b></div>`).join('');
}
function tellPhones() {
  for (const i of [0, 1]) {
    let s = 'Point the back of your phone at the screen, then set your aim.';
    if (mode === 'game') s = game.phase === 'over' ? `${game.score[i] > game.score[1-i] ? 'You win' : 'You lose'} ${game.score[i]} to ${game.score[1-i]}`
      : game.server === i && game.phase === 'serve' ? 'Your serve. Swing!' : 'Get ready to return.';
    else if (ready[i]) s = ready[1 - i] ? '' : 'You are in. Waiting for the other player.';
    send(i, { t: 'state', text: s, mode, over: mode === 'game' && game.phase === 'over' });
  }
  if (mode === 'game') hud();
}
function start(ai) {
  mode = ai[0] && ai[1] ? 'demo' : 'game';
  game.pro = $('pro').checked; game.start(ai);
  $('lobby').hidden = true; $('again').hidden = true;
  $('score').hidden = $('view').hidden = $('quit').hidden = false;
  hud(); tellPhones();
}
function toLobby() {
  mode = 'lobby'; game.phase = 'lobby'; banner('');
  [0, 1].forEach(i => { ready[i] = ready[i] && !!conns[i]; game.p[i].ai = false; });
  $('lobby').hidden = false; $('score').hidden = $('view').hidden = $('quit').hidden = $('again').hidden = true;
  tellPhones(); seats();
}
const again = () => start([game.p[0].ai, game.p[1].ai]);
$('again').onclick = again; $('quit').onclick = toLobby;
$('view').onclick = () => { tvView = !tvView; };
$('demo').onclick = () => start([true, true]);
$('solo').onclick = () => start([!ready[0], !ready[1]]);

/* ---------- phones ---------- */
const id = 'swingpong-' + Array.from(crypto.getRandomValues(new Uint8Array(6)), n => 'abcdefghjkmnpqrstuvwxyz23456789'[n % 31]).join('');
const urls = [1, 2].map(n => new URL(`phone.html?h=${id}&p=${n}`, location.href).href);
let online = false;
function seats() {
  $('seats').innerHTML = [0, 1].map(i => {
    let inside = '<span>Making your code…</span>', text = '';
    if (conns[i]) { inside = `<span class="big">${ready[i] ? 'Ready!' : 'Joined'}</span>`; text = ready[i] ? 'Move your phone and watch your bat.' : 'Now set your aim on the phone.'; }
    else if (online) { inside = '<span>Empty seat</span>'; text = 'Join with the room code at the top.'; }
    return `<section class="seat" style="--c:${COL[i]}"><div class="blade"><div class="qr">${inside}</div></div><div class="handle"></div><h2>${NAMES[i]} player</h2><p>${text}</p>${online && !conns[i] ? `<a href="${urls[i]}" target="_blank" rel="noopener">Phone link</a>` : ''}</section>`;
  }).join('');
  $('solo').hidden = !(ready[0] || ready[1]);
  $('solo').textContent = ready[0] && ready[1] ? 'Start the match' : 'Play against the computer';
}
function fail(text) { $('err').textContent = text; $('err').hidden = !text; }
setTimeout(() => { if (!online) fail("Can't reach the connection service. Check your internet, then reload this page."); }, 12000);
hostLink(id, {
  ready() { if (online) return; online = true; fail(''); seats(); },
  join(i, c) {
    conns[i] = c;
    if (mode === 'demo') toLobby();
    if (mode === 'game' && !game.p[i].ai) banner(`${NAMES[i]} is back`);
    setTimeout(() => { seats(); tellPhones(); });
    return {
      data(m) {
        if (m.t === 'm') {
          if (!game.p[i].ai || mode === 'lobby') { game.p[i].ai = false; const far = parent.HUB.delay(i); game.p[i].delay = far; game.input(i, m.q, m.v, far ? 0.04 : lags[i]); }
        } else if (m.t === 'aim') {
          if (!ready[i]) play('ready');
          ready[i] = true; seats(); tellPhones();
          if (mode === 'lobby' && ready[0] && ready[1]) start([false, false]);
        } else if (m.t === 'pong') lags[i] = Math.min(0.3, lags[i]*0.7 + ((performance.now() - m.at)/2000 + 0.015)*0.3);
        else if (m.t === 'again' && game.phase === 'over') again();
      },
      gone() {
        if (conns[i] !== c) return;
        conns[i] = null; ready[i] = false; seats();
        if (mode === 'game' && !game.p[i].ai) { toLobby(); banner(`${NAMES[i]}'s phone dropped`, 'Reopen the page on the phone to rejoin', 4); }
      },
    };
  },
});
seats();

/* ---------- drawing ---------- */
const flip = new THREE.Quaternion(0, 1, 0, 0);
function place(now) {
  game.p.forEach((p, i) => {
    const bat = bats[i], s = i ? -1 : 1, g = bat;
    g.visible = mode !== 'lobby' || !!conns[i];
    const q = p.ai ? aiQ(Math.sin(now/900 + i)*0.15) : p.q;
    g.quaternion.fromArray(q);
    if (i) g.quaternion.premultiply(flip);
    g.position.set(p.x*s, p.y, p.z*s);
    const hit = strikes[i], k = hit ? (now - hit.at)/220 : 1;
    if (k < 1) {
      const reach = k < 0.25 ? 1 : 1 - (k - 0.25)/0.75;          // at the ball, then ease back
      g.position.lerp(new THREE.Vector3(hit.x, hit.y - 0.02, hit.z + 0.015*s), reach);
      g.rotateX(-Math.sin(k*Math.PI)*0.5);
    }
    g.scale.setScalar(1 + (k < 1 ? Math.sin(k*Math.PI)*0.18 : 0));
    const r = rings[i], n = p.next;
    r.visible = r.userData.on = mode === 'game' && !p.ai && !!n && n.t < 1 && n.t > -0.05;
    if (r.visible) { r.position.set(n.x*s, H + 0.25, PLANE*s); r.scale.setScalar(1 + Math.max(0, n.t - 0.08)*2.5); r.material.opacity = Math.abs(n.x - p.x) < 0.2 ? 1 : 0.45; }
  });
  const b = game.ball, show = mode !== 'lobby' && game.phase !== 'over';
  ball.visible = show; shadow.visible = show && Math.abs(b.p[0]) < W && Math.abs(b.p[2]) < L && b.p[1] > H;
  ball.position.fromArray(b.p); shadow.position.set(b.p[0], H + 0.004, b.p[2]);
  for (let i = trail.length - 1; i > 0; i--) trail[i].position.copy(trail[i-1].position);
  trail[0].position.copy(ball.position);
  const hot = b.power > 0.6;
  trail.forEach(t => { t.visible = show && game.phase === 'rally' && b.power > 0.15; t.material.color.set(hot ? '#ff6a3d' : '#ffd28a'); t.scale.setScalar(hot ? 1.35 : 1); });
}
function view(cam, x, w, h, kind, now) {
  cam.aspect = w / h;
  if (kind === 'side' || kind === 'orbit') {
    const a = kind === 'orbit' ? now/14000 : 0, d = 3.7;
    cam.fov = Math.max(34, 2*Math.atan(Math.tan(33*Math.PI/180)/cam.aspect)*180/Math.PI);
    cam.position.set(Math.cos(a)*d, 2.2, Math.sin(a)*d); cam.lookAt(0, H, 0);
  } else {
    const s = kind ? -1 : 1;
    cam.fov = Math.min(84, Math.max(46, 2*Math.atan(Math.tan(33*Math.PI/180)/cam.aspect)*180/Math.PI));
    cam.position.set(0, H + 0.95, (PLANE + 1.55)*s); cam.lookAt(0, H - 0.02, -0.15*s);
  }
  if (shake > 0.002) { cam.position.x += (Math.random() - 0.5)*shake; cam.position.y += (Math.random() - 0.5)*shake; }
  cam.updateProjectionMatrix();
  renderer.setViewport(x, 0, w, h); renderer.setScissor(x, 0, w, h);
  rings.forEach((r, i) => { r.quaternion.copy(cam.quaternion); r.visible = r.userData.on && (typeof kind !== 'number' || i === kind); });
  renderer.render(scene, cam);
}
let last = performance.now(), size = '';
function frame(now) {
  const dt = Math.min(0.1, (now - last)/1000); last = now;
  if (mode !== 'lobby') game.step(dt); else game.placeBats();
  if (mode === 'demo' && game.phase === 'over') again();
  const w = innerWidth, h = innerHeight;
  if (size !== w + 'x' + h) { renderer.setSize(w, h, false); size = w + 'x' + h; }
  place(now);
  effects(now);
  renderer.setScissorTest(true);
  const humans = [0, 1].filter(i => !game.p[i].ai), split = mode === 'game' && humans.length === 2 && !tvView && w > h*0.9;
  if (split) { view(cams[0], 0, w/2, h, 0, now); view(cams[1], w/2, w/2, h, 1, now); }
  else view(cams[2], 0, w, h, mode === 'lobby' ? 'orbit' : mode === 'demo' || tvView || humans.length === 2 ? 'side' : humans[0], now);
  $('divider').hidden = !split;
  for (const i of [0, 1]) {
    const e = $('tag' + i); e.hidden = now > tagUntil[i];
    e.style.left = split || tvView ? (i ? '75%' : '25%') : '50%'; e.style.color = COL[i];
  }
  if (now > bannerUntil) $('banner').innerHTML = '';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.pong = { game, urls, get mode() { return mode; }, frame: n => { game.step(n); } };
