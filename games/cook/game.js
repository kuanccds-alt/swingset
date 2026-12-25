import { THREE, $, el, stage, pin, connect, slots, color, nameOf, flash, sound, clamp, ease } from '../../shared/kit.js';
import { Kitchen, SPOT, isVessel, liquidMass } from './sim.js';
import { PANTRY } from './pantry.js';
import { RECIPES, judge, bestOrder, freeRecipe } from './recipes.js';
import { dishName } from './dish.js';
import { view } from './view.js';

const S = stage({ sky: null, ambient: 1.9, sun: [-5, 14, 7], sunPower: 2, shadow: 12, far: 90 }), { scene, camera } = S;
scene.background = new THREE.Color('#2a1a14');
const V = view(scene);
let K = new Kitchen(), phase = 'setup', mode = 'service', left = 0, orders = [], points = 0, served = 0, stars = 0, nextNo = 0, queue = [], verdictT = 0, newsList = [];
const SERVICE = 6 * 60;

// ---- orders ----
function shuffle() { const a = [...RECIPES]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function newOrder() {
  if (!queue.length) queue = shuffle();
  const i = Math.max(0, queue.findIndex((r) => !orders.some((o) => o.recipe === r)));
  // the first tickets are gentle ones
  const easy = nextNo < 1 ? queue.findIndex((r) => r.id === 'fried-egg' || r.id === 'salad') : -1;
  const [recipe] = queue.splice(easy >= 0 ? easy : i, 1), total = 130 + recipe.pts * 0.8;
  orders.push({ no: ++nextNo, recipe, left: total, total }); drawTickets();
}
function drawTickets() {
  $('tickets').replaceChildren(...(phase === 'play' ? orders : []).map((o) => {
    const t = el('div', 'tk'), ul = el('ul'), bar = el('div', 'bar'), fill = el('i'); o.fill = fill;
    const q = o.recipe; ul.append(...q.need.map((n) => el('li', '', n.label)), ...(q.liquid ? [el('li', '', q.liquid.label)] : []));
    bar.append(fill); t.append(el('h3', '', q.name), ul, el('p', '', q.how), bar); return t;
  }));
}
function news(text) { newsList.push({ text, t: 6 }); if (newsList.length > 4) newsList.shift(); drawNews(); }
const drawNews = () => $('news').replaceChildren(...newsList.map((n) => el('div', '', n.text)));

// ---- serving ----
function ring(seat) {
  sound('gold');
  const plates = [...K.items.values()].filter((o) => isVessel(o) && (o.type === 'plate' || o.type === 'bowl') && Math.hypot(o.x - SPOT.serve.x, o.z - SPOT.serve.z) < SPOT.serve.r && (K.inside(o).length || liquidMass(o) > 100));
  if (!plates.length) return news('Ding. There is nothing in the serving window.');
  for (const p of plates) {
    let order = null, result;
    if (phase === 'play') { const best = bestOrder(K, p, orders); if (!best) continue; order = best.o; result = best.r; }
    else { const recipe = freeRecipe(K, p, dishName(K, p)); order = { recipe }; result = judge(K, p, recipe); }
    // A plate that matches nothing stays put and costs nothing but time.
    if (result.score < 0.02 && !result.notes.length) continue;
    served++; stars += result.stars; points += result.points; verdict(order.recipe, result);
    sound(result.stars >= 4 ? 'cheer' : result.stars >= 2 ? 'good' : 'bad');
    K.inside(p).forEach((f) => K.remove(f.id)); p.liquid = {}; for (const t in p.season) p.season[t] = 0; p.raw = false; p.shells = false;
    if (phase === 'play') { orders.splice(orders.indexOf(order), 1); newOrder(); }
  }
  tellAll();
}
function verdict(recipe, r) {
  const box = $('verdict'); box.hidden = false; verdictT = 12; const ul = el('ul'); ul.append(...(r.notes.length ? r.notes.slice(0, 5) : ['Perfect. Compliments to the chefs']).map((n) => el('li', '', n)));
  box.replaceChildren(el('h3', '', recipe.name), el('div', 'stars', '★'.repeat(r.stars) + '☆'.repeat(5 - r.stars)), el('b', '', `+${r.points} points`), ul);
}

// ---- match ----
function start(m) {
  if (!slots().length) return;
  mode = m; K = new Kitchen(); phase = m === 'free' ? 'free' : 'play'; left = SERVICE; orders = []; queue = []; points = served = stars = nextNo = 0; newsList = []; drawNews();
  slots().forEach((s) => K.hand(s));
  $('setup').hidden = true; $('verdict').hidden = true; $('score').hidden = false;
  if (phase === 'play') { newOrder(); newOrder(); flash('Service', 'Plate it, slide it to the window, grip the bell', 3); } else flash('Free cooking', 'Make anything. Ring the bell to be judged', 3);
  drawTickets(); camSet(); tellAll();
}
function over() {
  phase = 'over'; drawTickets(); camSet(); $('setup').hidden = false; $('go').textContent = 'Open again';
  const avg = served ? (stars / served).toFixed(1) : '0';
  $('msg').textContent = `Service is over. ${served} plates, ${avg} stars on average, ${points} points.`; flash(`${points} points`, `${served} plates, ${avg} stars each`, 5); sound('win'); tellAll();
}
const state = (s) => { const h = K.hands.get(s), o = h && h.holding && K.items.get(h.holding); return { t: 'state', phase, act: K.actionFor(o), hold: o ? describe(o) : h && h.turn != null ? (h.turn === 3 ? 'Oven knob' : 'Stove knob') : '' }; };
const tell = (s) => link.send(s, state(s));
const tellAll = () => slots().forEach(tell);
function lobby() { if (phase === 'setup') $('go').textContent = slots().length ? `Open with ${slots().length === 1 ? 'one cook' : slots().length + ' cooks'}` : 'Waiting for a phone to join'; }

// ---- phones ----
const link = connect({
  join(s) { if (phase === 'play' || phase === 'free') K.hand(s); tell(s); lobby(); },
  leave(s) { K.drop(s); lobby(); },
  data(s, m) {
    if (m.t === 'start') { if (phase === 'setup' || phase === 'over') start(m.free ? 'free' : 'service'); return; }
    if (phase !== 'play' && phase !== 'free') return;
    const num = (v, lo, hi) => clamp(+v || 0, lo, hi);
    if (m.t === 'h') K.move(s, num(m.x, -1, 1) * 8, num(m.z, -1, 1) * 4.5, num(m.r, -180, 180));
    if (m.t === 'grip') { if (m.x != null) K.move(s, num(m.x, -1, 1) * 8, num(m.z, -1, 1) * 4.5, num(m.r, -180, 180)); K.grip(s, !!m.on); tell(s); }
    if (m.t === 'flick') { if (m.x != null) K.move(s, num(m.x, -1, 1) * 8, num(m.z, -1, 1) * 4.5, num(m.r, -180, 180)); K.flick(s, m.d < 0 ? -1 : 1, num(m.p, 0, 1)); tell(s); }
    if (m.t === 'act') { if (m.x != null) K.move(s, num(m.x, -1, 1) * 8, num(m.z, -1, 1) * 4.5, num(m.r, -180, 180)); K.act(s, !!m.on); tell(s); }
    if (m.t === 'get' && typeof m.id === 'string' && PANTRY[m.id]) { const o = K.fetch(m.id); if (o) news(`${nameOf(s)} fetched ${o.name.toLowerCase()}`); }
    handle();
  },
});
$('go').onclick = () => start('service'); $('free').onclick = () => start('free');

const buzz = (seat, p, c) => link.send(seat, { t: 'buzz', p, c });
function handle() {
  for (const e of K.drain()) {
    const h = e.seat != null && K.hands.get(e.seat);
    if (e.type === 'grab') { sound('tick'); buzz(e.seat, 25); tell(e.seat); }
    else if (e.type === 'put') sound('land');
    else if (e.type === 'chop') { sound('clunk'); K.hands.forEach((k) => { const o = k.holding && K.items.get(k.holding); if (o?.type === 'knife') buzz(k.seat, 40); }); const f = K.items.get(e.id); if (f) V.burst(f.x, f.z, PANTRY[f.key].color, 6); }
    else if (e.type === 'tock') sound('tick');
    else if (e.type === 'roll') news(`The ${e.name.toLowerCase()} rolled. Someone hold it still.`);
    else if (e.type === 'ouch') { sound('bad'); buzz(e.seat, [200, 80, 200], '#ff3020'); news(`${nameOf(e.seat)}: ${e.why}`); tell(e.seat); }
    else if (e.type === 'crack') { sound('clunk'); if (e.missed) news('Egg on the counter.'); else if (e.shells) news('Too hard. There is shell in it.'); }
    else if (e.type === 'sizzle') sound('whoosh', 0.9);
    else if (e.type === 'toss') sound('whoosh', 0.3);
    else if (e.type === 'splat') { sound('drop'); news(`The ${e.name.toLowerCase()} flew out of the pan.`); }
    else if (e.type === 'flip') sound('land');
    else if (e.type === 'shake') sound('reel');
    else if (e.type === 'click') sound('tick');
    else if (e.type === 'tap') { if (e.on) sound('splash', 0.4); }
    else if (e.type === 'door') sound('clunk');
    else if (e.type === 'bell') ring(e.seat);
    else if (e.type === 'fetch') sound('drop');
    else if (e.type === 'bin') sound('gutter');
    else if (e.type === 'clean') { sound('ready'); news(`${e.name} is clean.`); }
    else if (e.type === 'batter') { sound('good'); news('That is batter now. Pour it into a hot pan.'); }
    else if (e.type === 'fire') { sound('bad'); flash('Fire', 'Lid or salt on it. Not water!', 2.5, '#ff7a30'); }
    else if (e.type === 'flare') { sound('whoosh', 1); news('Water on a grease fire makes it worse!'); }
    else if (e.type === 'out') { sound('good'); news('Fire is out.'); }
    else if (e.type === 'knob') buzz(e.seat, 30);
    else if (e.type === 'noegg') { sound('tick'); if (e.seat != null) buzz(e.seat, [30, 60, 30], '#ffc21a'); news('Hold the egg over a pan or bowl to crack it.'); }
    else if (e.type === 'made') { sound('good'); news(e.name); }
    else if (e.type === 'melted') news(`The ${e.name.toLowerCase()} has melted.`);
    else if (e.type === 'boilover') { sound('whoosh', 0.8); news('The milk is boiling over! Stir it or lower the heat.'); }
    else if (e.type === 'spit') { sound('whoosh', 1); news('Water in hot oil. It spits!'); }
  }
}

// ---- labels ----
function describe(o) {
  if (o.kind === 'food') { const d = PANTRY[o.key], st = K.state(o), c = ['', 'sliced', 'diced', 'minced'][o.cut]; return [o.fried ? 'Fried' : '', o.buttered > 2 ? 'Buttered' : '', o.grated ? 'Cheesy' : '', o.cracked ? (o.stirred > 0.5 ? 'Stirred' : 'Cracked') : '', o.name, c ? ', ' + c : '', st !== 'raw' || !d.raw ? ', ' + st : ''].join(' ').replace(/\s+,/g, ',').trim(); }
  if (isVessel(o)) { const parts = Object.keys(o.liquid).map((k) => (PANTRY[k]?.name || k).toLowerCase()); const n = K.inside(o).length; if (n) parts.push(n === 1 ? K.inside(o)[0].name.toLowerCase() : n + ' things'); const dish = n > 1 && o.type !== 'board' && o.type !== 'colander' ? dishName(K, o) : ''; return (dish || o.name + (parts.length ? ' with ' + parts.slice(0, 3).join(', ') : '')) + (o.fire ? ', ON FIRE' : ''); }
  return o.name + (o.raw ? ' (raw meat on it)' : '');
}
const tags = new Map(), v3 = new THREE.Vector3();
function label(key, cls) { let t = tags.get(key); if (!t) { t = el('div', 'tag ' + cls); $('tags').append(t); tags.set(key, t); } t.used = true; return t; }
function set(t, a, b = '') { const s = a + '|' + b; if (t.dataset.s !== s) { t.dataset.s = s; t.replaceChildren(document.createTextNode(a), el('small', '', b)); } }
function labels() {
  tags.forEach((t) => (t.used = false));
  if (phase === 'play' || phase === 'free') {
    const near = new Set();
    for (const h of K.hands.values()) {
      const o = h.holding ? K.items.get(h.holding) : K.under(h);
      if (o) near.add(o.id);
      const t = label('h' + h.seat, 'hand'); set(t, nameOf(h.seat), o ? (h.holding ? '✊ ' : '') + describe(o) : ''); t.style.color = color(h.seat); pin(t, v3.set(h.x, 1.7, h.z - 0.3), camera);
    }
    const kind = (o) => `${o.in ?? 's' + o.src}:${o.key}`, named = new Set([...near].map((id) => K.items.get(id)).filter((o) => o?.kind === 'food').map(kind));
    for (const o of K.items.values()) {
      if (near.has(o.id)) continue;
      if (o.kind === 'food') { if (named.has(kind(o))) continue; named.add(kind(o)); }          // one label for all the pieces or all of one sort in a dish
      let a = '', b = '';
      if (o.kind === 'pour') a = o.name;
      else if (o.kind === 'food' && o.in != null && (o.core > 0.2 || o.a > 0.2 || o.b > 0.2)) b = K.state(o);
      else if (o.kind === 'food' && o.in == null) a = o.name;
      else if (isVessel(o)) { if ((o.type === 'plate' || o.type === 'bowl') && K.inside(o).length + Object.keys(o.liquid).length > 0) a = dishName(K, o); if (o.temp > 60) b = `${Math.round(o.temp / 5) * 5}°`; }
      if (a || b) { const t = label(o.id, ''); set(t, a, b); pin(t, v3.set(o.x, o.kind === 'pour' ? 0 : -0.05, o.z + (o.type === 'pot' || o.type === 'pan' ? o.r + 0.2 : 0.45)), camera, 14); }
    }
    KNOB_X.forEach((x, i) => { if (K.knob[i] > 0.02) { const t = label('k' + i, ''); set(t, i === 3 ? `${Math.round((100 + K.knob[3] * 160) / 5) * 5}°` : `${Math.round(K.knob[i] * 10)}`); pin(t, v3.set(x, 0.3, i === 3 ? -1.1 : -0.05), camera, 14); } });
  }
  tags.forEach((t, k) => { if (!t.used) { t.remove(); tags.delete(k); } });
}
const KNOB_X = [-3.9, -1.3, 1.3, 5.55];

function camSet() {
  // Fit the counter, whatever shape the screen is, looking down at about 47 degrees. During service the tickets sit on top, so the counter drops below them.
  const a = camera.aspect, t = Math.tan(camera.fov * Math.PI / 360), service = phase === 'play', need = Math.max(10 / (t * a), (service ? 6 : 5.2) / t);
  const look = service ? -1.2 : -0.1; camera.position.set(0, need * 0.73, look + need * 0.68); camera.lookAt(0, 0, look);
}
let tellT = 0;
function tick(dt) {
  if (phase === 'play' || phase === 'free') {
    K.update(dt); handle();
    if (phase === 'play') {
      left -= dt;
      for (const o of [...orders]) { o.left -= dt; if (o.fill) { const k = clamp(o.left / o.total, 0, 1); o.fill.style.width = k * 100 + '%'; o.fill.style.background = k > 0.4 ? '#19b56b' : '#e23b3b'; } if (o.left <= 0) { orders.splice(orders.indexOf(o), 1); points = Math.max(0, points - 30); news(`The ${o.recipe.name.toLowerCase()} customer left. -30`); sound('bad'); newOrder(); } }
      if (orders.length < 3 && SERVICE - left > 75) newOrder();
      if (left <= 0) over();
    }
    if ((tellT += dt) > 0.4) { tellT = 0; tellAll(); }
  }
  $('score').firstChild.textContent = points;
  $('score').lastChild.textContent = phase === 'play' ? `${Math.floor(Math.max(0, left) / 60)}:${String(Math.floor(Math.max(0, left) % 60)).padStart(2, '0')}` : phase === 'free' ? 'free cooking' : '';
  if (!$('verdict').hidden && (verdictT -= dt) <= 0) $('verdict').hidden = true;
  if (newsList.length) { newsList.forEach((n) => (n.t -= dt)); const n = newsList.length; newsList = newsList.filter((x) => x.t > 0); if (newsList.length !== n) drawNews(); }
}
camSet(); addEventListener('resize', camSet);
S.run((dt, time) => { tick(dt); V.draw(K, dt, time); labels(); });
window.cookTest = { get K() { return K; }, get state() { return { phase, points, served, stars, orders: orders.map((o) => o.recipe.id) }; }, skip(secs) { for (let i = 0; i < secs * 20; i++) tick(0.05); } };
