import { $, el, clamp, connect, slots, color, nameOf } from '../../shared/kit.js';
import * as THREE from '../../vendor/three.module.min.js';
import { SONGS, DIRS, ARROWS, COLORS, LEVELS, START, nearest, build, Track } from './songs.js';
import { score as compose, Player, FilePlayer, decode, load, fx, latency, unlock, running } from './music.js';
import { analyse, myChart } from './mytrack.js';
import { makeView } from './view.js';

const view = makeView($('c'));
let phase = 'menu', pick = 0, song = SONGS[0], who = [], tracks = null, player = null, t0 = 0, laneKey = '', ready = false;
// the level is remembered on this screen
let level = START; try { const v = localStorage.getItem('glow-level'); if (v !== null && LEVELS[+v]) level = +v; } catch (e) {}
let games = 0, seed = Math.floor(Math.random() * 1e6), chart = build(song, seed, level);
const songs = [...SONGS];                                       // grows by one when somebody brings their own
const songTime = () => (performance.now() - t0) / 1000 - latency();
// A far-off player sees the arrows late and their swipe arrives late, so their lane is judged that much behind.
const behind = (i) => (window.parent.HUB.delay ? window.parent.HUB.delay(who[i]) : 0);

const link = connect({
  join(s) { refresh(); tell(s); },
  leave(s) { setTimeout(refresh); },
  data(s, m) {
    const i = who.indexOf(s);
    if (m.t === 'pose') { if (i >= 0 && Array.isArray(m.q) && m.q.length === 4 && m.q.every(Number.isFinite)) view.pose(i, m.q); return; }
    if (m.t === 'swipe' && i >= 0 && Number.isFinite(m.a)) return swipe(i, m.a, clamp(+m.age || 0, 0, 0.4));
    if (phase !== 'menu' && phase !== 'over') return;
    if (m.t === 'start') start();
    else if (m.t === 'song') choose(pick + (m.d > 0 ? 1 : -1));
    else if (m.t === 'level') setLevel(level + (m.d > 0 ? 1 : -1));
    else if (m.t === 'centred') { fx('ready'); if (i >= 0) callout(i, 'Ready', color(s)); }
  },
});

// ---- the card under each lane ----
let tags = [];
function makeTags() {
  tags = who.map((s) => {
    const box = el('div', 'tag'); box.style.setProperty('--c', color(s));
    const name = el('span', 'name', nameOf(s)), pts = el('b', '', ''), combo = el('em', '', ''), pop = el('div', 'pop', '');
    box.append(name, pts, combo); const say = el('div', 'say'); say.append(pop); return { box, pts, combo, say, pop };
  });
  $('tags').replaceChildren(...tags.flatMap((t) => [t.box, t.say]));
}
function callout(i, text, c) { const p = tags[i] && tags[i].pop; if (!p) return; p.textContent = text; p.style.color = c; p.classList.remove('go'); void p.offsetWidth; p.classList.add('go'); }
function place() {
  const v = new THREE.Vector3(), at = (x, y, z) => { v.set(x, y, z).project(view.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };
  view.lanes.forEach((l, i) => {
    const t = tags[i]; if (!t) return;
    const [x, y] = at(l.x, 0, 1.2), [sx, sy] = at(l.x, 3, 0);
    t.box.style.transform = `translate(${x}px,${Math.min(y + 40, innerHeight - 8)}px) translate(-50%,-100%)`;
    t.say.style.transform = `translate(${sx}px,${sy}px) translate(-50%,-50%)`;
  });
}
// lanes follow who is here, except mid-song
function refresh() {
  if (phase === 'play' || phase === 'count') return;
  const here = slots(); const key = here.map((s) => s + nameOf(s) + color(s)).join();
  if (key !== laneKey) { laneKey = key; who = here; view.setLanes(who.map((s) => ({ color: color(s) }))); makeTags(); }
  $('go').disabled = !here.length || !ready; $('go').textContent = !ready ? 'Tuning the instruments…' : !here.length ? 'Waiting for a phone to join' : phase === 'over' ? 'Play again' : 'Start the song';
}
// a fresh deal of arrows for the chosen song
function deal() { seed++; chart = song.buffer ? myChart(song.analysis, song.buffer.duration, level, seed) : build(song, seed, level); }
function choose(i) {
  if (phase !== 'menu' && phase !== 'over') return;
  pick = (i + songs.length) % songs.length; song = songs[pick]; deal(); view.sky(song.sky);
  [...$('songs').children].forEach((b, k) => b.setAttribute('aria-pressed', k === pick));
  const on = $('songs').children[pick]; if (on) on.scrollIntoView({ block: 'nearest' });
  tellAll();
}
function button(s, i) { const b = el('button'), t = el('b', '', s.name); if (s.by) t.append(el('small', '', s.by)); b.append(t); b.onclick = () => choose(i); return b; }
$('songs').append(...songs.map(button));
// your own music: read and timed here in the browser, never uploaded
$('file').onchange = async () => {
  const f = $('file').files[0]; if (!f) return;
  $('own').textContent = 'Listening for the beat…';
  try {
    const buffer = await decode(await f.arrayBuffer()), mono = buffer.getChannelData(0), analysis = analyse(mono, buffer.sampleRate);
    const mine = { name: f.name.replace(/\.[^.]+$/, '').slice(0, 30), sky: '#19d3ff', buffer, analysis };
    if (songs.length > SONGS.length) { songs.pop(); $('songs').lastChild.remove(); }
    songs.push(mine); $('songs').append(button(mine, songs.length - 1)); $('own').textContent = 'Play a different file of yours'; choose(songs.length - 1);
  } catch (e) { console.warn(e); $('own').textContent = "That file wouldn't play. Try an MP3."; }
  $('file').value = '';
};
function setLevel(i) {
  if (phase !== 'menu' && phase !== 'over') return;
  level = Math.max(0, Math.min(LEVELS.length - 1, i)); try { localStorage.setItem('glow-level', level); } catch (e) {}
  [...$('levels').children].forEach((b, k) => b.setAttribute('aria-pressed', k === level));
  $('about').textContent = `${LEVELS[level].name}: ${LEVELS[level].about}`;
  deal(); tellAll();
}
$('levels').append(...LEVELS.map((l, i) => { const b = el('button', '', i + 1); b.setAttribute('aria-label', l.name); b.onclick = () => setLevel(i); return b; }));

function tell(s) {
  const menu = phase === 'menu' || phase === 'over', i = who.indexOf(s), t = tracks && tracks[i];
  link.send(s, { t: 'state', ways: LEVELS[level].slant ? 8 : 4, on: menu, mode: menu ? 'start' : 'play', menu,
    title: phase === 'over' && t ? `${t.grade} rank` : menu ? 'Glowblade' : i < 0 ? 'Next song' : 'Slash!',
    text: phase === 'over' && t ? `${t.score} points, best streak ${t.best}.` : menu ? `Point the top of your phone at the screen, then start. Song: ${song.name}. Level ${level + 1}, ${LEVELS[level].name}.` : i < 0 ? 'You join when this song ends.' : 'Swipe the way each arrow points as it reaches the ring.',
    touch: menu ? `Song: ${song.name}. Level ${level + 1}, ${LEVELS[level].name}.` : 'Swipe on the pad the way each arrow points.',
    btn: menu ? (phase === 'over' ? 'Play again' : 'Start') : 'Playing' });
}
const tellAll = () => slots().forEach(tell);

function start() {
  if (!ready || !slots().length || (phase !== 'menu' && phase !== 'over')) return;
  if (games++) deal();
  unlock(); phase = 'menu'; laneKey = ''; refresh(); phase = 'count';
  tracks = who.map(() => new Track(chart.notes, level)); if (player && player.stop) player.stop(); player = song.buffer ? new FilePlayer(song.buffer) : new Player(compose(song, chart));
  t0 = performance.now() + 2200; $('setup').hidden = $('result').hidden = true; $('progress').hidden = false;
  who.forEach((s, i) => callout(i, 'Get ready', color(s))); fx('ready'); tellAll(); hud();
}

function swipe(i, angle, age) {
  const s = who[i];
  if (phase !== 'play' && phase !== 'count') {                 // between songs: practise, and see what you did
    const d = nearest(angle, LEVELS[level].slant ? 8 : 4);
    callout(i, `${ARROWS[d]} ${DIRS[d]}`, COLORS[d]); return;
  }
  const n = tracks[i].swipe(angle, songTime() - behind(i), age);
  if (!n) return;
  view.shatter(i, n, angle);
  callout(i, n.hit === 'perfect' ? 'PERFECT' : n.err < 0 ? 'Good, early' : 'Good, late', n.hit === 'perfect' ? '#fff' : COLORS[n.d]);
  link.send(s, { t: 'buzz', p: n.hit === 'perfect' ? 45 : 25, c: COLORS[n.d] });
}

function hud() {
  tracks.forEach((t, i) => { const g = tags[i]; if (!g) return; g.pts.textContent = t.score.toLocaleString('en-US'); g.combo.textContent = t.combo > 1 ? `${t.combo} streak${t.mult > 1 ? `  ×${t.mult}` : ''}` : ''; });
}
function finish() {
  phase = 'over'; if (player.stop) player.stop();
  const top = Math.max(...tracks.map((t) => t.score));
  const order = tracks.map((t, i) => ({ t, s: who[i] })).sort((a, b) => b.t.score - a.t.score);
  if (who.length > 1 && top > 0) link.win(who.filter((s, i) => tracks[i].score === top));
  $('rows').replaceChildren(...order.map(({ t, s }) => { const r = el('div', 'row'); r.style.setProperty('--c', color(s)); r.append(el('strong', '', t.grade), el('span', 'name', nameOf(s)), el('b', '', t.score.toLocaleString('en-US')), el('small', '', `${Math.round(t.accuracy * 100)}% · ${t.count.perfect} perfect · ${t.count.good} good · ${t.count.miss} missed · streak ${t.best}`)); return r; }));
  $('result').hidden = false; $('setup').hidden = false; $('progress').hidden = true; fx('win');
  laneKey = ''; tellAll(); refresh();
}
$('go').onclick = () => start();

let last = performance.now();
requestAnimationFrame(function step(ms) {
  requestAnimationFrame(step);
  const dt = clamp((ms - last) / 1000, 0, 0.05); last = ms;
  let now = null;
  // the hub's own "click for sound" button counts as a click too
  if (!running() && navigator.userActivation && navigator.userActivation.hasBeenActive) unlock();
  $('mute').hidden = running();
  if (phase === 'count' || phase === 'play') {
    now = songTime();
    if (phase === 'count' && now >= 0) phase = 'play';
    player.tick(now);
    tracks.forEach((t, i) => t.sweep(now - behind(i)).forEach((n) => { view.miss(i, n); fx('miss'); callout(i, 'Miss', '#ff4d6a'); }));
    hud(); $('progress').firstChild.style.transform = `scaleX(${clamp(now / chart.end, 0, 1)})`;
    if (now > chart.end + Math.max(0, ...who.map((s, i) => behind(i)))) { finish(); now = null; }
  }
  view.side($('setup').hidden ? 0 : 0.17);
  view.draw(dt, now, tracks, chart.beat, LEVELS[level].ahead);
  place();
});
view.setLanes([]); choose(0); setLevel(level); refresh();
load((k) => { if (k >= 1) { ready = true; refresh(); } });
window.glowTest = { view, start, choose, setLevel, get state() { return { phase, now: phase === 'play' || phase === 'count' ? songTime() : null, who, tracks: tracks && tracks.map((t) => ({ score: t.score, combo: t.combo, lag: t.lag, ...t.count })), notes: chart.notes, end: chart.end }; }, jump(secs) { t0 -= secs * 1000; } };
