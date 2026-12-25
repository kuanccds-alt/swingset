// Bomb Squad rules. No drawing here, so it can be tested on its own.
export const COLOURS = { red: '#e8382f', blue: '#2f7bff', yellow: '#ffc61a', white: '#f4efe6', black: '#23232b', green: '#19b56b' };
export const SYMBOLS = ['★', '●', '▲', '◆', '♥', '✚', '♣', '♠', '■', '☾', '♫', '✿'];
export const WORDS = ['OTTER', 'MANGO', 'PIANO', 'ROCKET', 'PICKLE', 'CASTLE', 'WAFFLE', 'TIGER', 'BANJO', 'IGLOO'];
const NTH = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'];

// Where things are on the table.
export const WIRE_Z = [-1.9, 2.1];
export const wireX = (i, n) => -4.6 + (i - (n - 1) / 2) * 0.82;
export const keyAt = (i) => ({ x: (i % 2 ? 1.0 : -1.0), z: (i < 2 ? -0.85 : 1.15) });
export const DIAL = { x: 4.6, z: 0.35, r: 1.35 };

export function makeBomb(level, rnd = Math.random) {
  const int = (n) => Math.floor(rnd() * n), pick = (a) => a[int(a.length)];
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const n = Math.min(5, 3 + Math.floor(level / 2));
  const pool = shuffle(['red', 'blue', 'yellow', 'white', 'black']).slice(0, 4);
  const colours = Array.from({ length: n }, () => pick(pool));
  const serial = 'KX' + (10 + int(89)) + (int(9) + 1);
  const count = (c) => colours.filter((x) => x === c).length, last = +serial.at(-1);
  const at = (i) => `cut the ${NTH[i]} wire`;
  const makeRule = () => {
    const c = pick(pool), k = int(n);
    return pick([
      { text: `there is no ${c} wire`, ok: count(c) === 0, do: at(k), i: k },
      { text: `there is more than one ${c} wire`, ok: count(c) > 1, do: `cut the last ${c} wire`, i: colours.lastIndexOf(c) },
      { text: `there is exactly one ${c} wire`, ok: count(c) === 1, do: `cut the ${c} wire`, i: colours.indexOf(c) },
      { text: `the last wire is ${c}`, ok: colours[n - 1] === c, do: at(0), i: 0 },
      { text: `the serial number ends in an odd number`, ok: last % 2 === 1, do: at(k), i: k },
      { text: `the serial number ends in an even number`, ok: last % 2 === 0, do: at(k), i: k },
    ]);
  };
  const rules = [], seen = new Set();
  while (rules.length < Math.min(4, 2 + Math.ceil(level / 2))) { const r = makeRule(); if (!seen.has(r.text)) { seen.add(r.text); rules.push(r); } }
  const fallback = int(n), hit = rules.find((r) => r.ok);
  const wires = { kind: 'wires', colours, rules: rules.map((r) => `If ${r.text}, ${r.do}.`).concat(`Otherwise, ${at(fallback)}.`), answer: hit ? hit.i : fallback, cut: colours.map(() => false), done: false };

  const columns = [];
  const bag = shuffle(SYMBOLS);
  for (let c = 0; c < 3; c++) columns.push(shuffle(bag.slice(c * 4, c * 4 + 4).concat(bag[(c * 4 + 5) % 12])));
  const col = pick(columns), keys = shuffle(shuffle(col).slice(0, 4));
  const symbols = { kind: 'symbols', keys, columns, order: col.filter((s) => keys.includes(s)), pressed: [], done: false };

  const modules = [wires, symbols];
  if (level >= 2) {
    const nums = shuffle([0, 1, 2, 3, 4, 6, 7, 8, 9, 0]), word = pick(WORDS);
    modules.push({ kind: 'dial', word, table: WORDS.map((w, i) => [w, nums[i]]), answer: nums[WORDS.indexOf(word)], value: 5, done: false });
  }
  return { level, serial, modules, time: Math.max(120, 200 - level * 10), strikes: 0, state: 'live' };
}

// What the cutter's hand is over.
export function target(bomb, x, z) {
  const [w, s, d] = bomb.modules;
  if (!w.done && z > WIRE_Z[0] - 0.3 && z < WIRE_Z[1] + 0.3) {
    const n = w.colours.length; let best = -1, dist = 0.41;
    for (let i = 0; i < n; i++) { const e = Math.abs(x - wireX(i, n)); if (!w.cut[i] && e < dist) { best = i; dist = e; } }
    if (best >= 0) return { kind: 'wire', i: best };
  }
  if (!s.done) for (let i = 0; i < 4; i++) { const k = keyAt(i); if (Math.abs(x - k.x) < 0.95 && Math.abs(z - k.z) < 0.95) return { kind: 'key', i }; }
  if (d && !d.done && Math.hypot(x - DIAL.x, z - DIAL.z) < DIAL.r + 0.5) return { kind: 'dial' };
  return null;
}
const same = (a, b) => !!a && !!b && a.kind === b.kind && a.i === b.i;
export const SNIP = 0.8;

export class Cutter {
  constructor() { this.x = 0; this.z = 3.6; this.r = 0; this.grip = false; this.on = null; this.t = 0; }
  progress() { return this.on && this.on.kind === 'wire' ? Math.min(1, this.t / SNIP) : 0; }
}
export function grip(bomb, c, on) {
  if (on === c.grip) return [];
  c.grip = on; const out = [];
  if (bomb.state !== 'live') { c.on = null; return out; }
  if (on) {
    c.on = target(bomb, c.x, c.z); c.t = 0;
    const s = bomb.modules[1];
    if (c.on && c.on.kind === 'key') {
      const sym = s.keys[c.on.i];
      if (s.pressed.includes(sym)) return out;
      if (sym === s.order[s.pressed.length]) { s.pressed.push(sym); out.push({ type: 'press' }); if (s.pressed.length === 4) { s.done = true; out.push({ type: 'module', kind: 'symbols' }); } }
      else { s.pressed = []; strike(bomb, out, 'Wrong symbol. Start the order again.'); }
    } else if (c.on && c.on.kind === 'dial') { c.r0 = c.r; c.v0 = bomb.modules[2].value; out.push({ type: 'press' }); }
    else if (!c.on) out.push({ type: 'air' });
  } else {
    if (c.on && c.on.kind === 'dial') {
      const d = bomb.modules[2];
      if (d.value === d.answer) { d.done = true; out.push({ type: 'module', kind: 'dial' }); }
      else strike(bomb, out, `${d.value} is the wrong number.`);
    }
    c.on = null; c.t = 0;
  }
  finish(bomb, out);
  return out;
}
function strike(bomb, out, why) {
  bomb.strikes++; bomb.time = Math.max(1, bomb.time - 10); out.push({ type: 'strike', why });
  if (bomb.strikes >= 3) { bomb.state = 'boom'; out.push({ type: 'boom' }); }
}
function finish(bomb, out) { if (bomb.state === 'live' && bomb.modules.every((m) => m.done)) { bomb.state = 'safe'; out.push({ type: 'safe' }); } }
export function step(bomb, cutters, dt) {
  const out = [];
  if (bomb.state !== 'live') return out;
  bomb.time -= dt;
  if (bomb.time <= 0) { bomb.time = 0; bomb.state = 'boom'; out.push({ type: 'boom' }); return out; }
  for (const c of cutters) {
    if (!c.grip || !c.on) continue;
    if (c.on.kind === 'wire') {
      const w = bomb.modules[0];
      // slipping off the wire loses the snip, so hold still
      if (!same(target(bomb, c.x, c.z), c.on)) { c.on = null; c.t = 0; out.push({ type: 'slip' }); continue; }
      c.t += dt;
      if (c.t >= SNIP) {
        const i = c.on.i; w.cut[i] = true; c.on = null; out.push({ type: 'snip', i });
        if (i === w.answer) { w.done = true; out.push({ type: 'module', kind: 'wires' }); } else strike(bomb, out, 'Wrong wire!');
      }
    } else if (c.on.kind === 'dial') {
      const d = bomb.modules[2], v = Math.max(0, Math.min(9, Math.round(c.v0 - (((c.r - c.r0 + 540) % 360) - 180) / 17)));
      if (v !== d.value) { d.value = v; out.push({ type: 'click', v }); }
    }
    if (bomb.state !== 'live') break;
  }
  finish(bomb, out);
  return out;
}
// Splits the manual between the people who are not cutting.
export function pages(bomb, experts) {
  const kinds = bomb.modules.map((m) => m.kind), out = Array.from({ length: experts }, () => []);
  if (!experts) return out;
  kinds.forEach((k, i) => out[i % experts].push(k));
  for (let e = kinds.length; e < experts; e++) out[e].push(kinds[e % kinds.length]);
  return out;
}
export function manual(bomb, kinds) {
  return kinds.map((k) => { const m = bomb.modules.find((x) => x.kind === k); return k === 'wires' ? { kind: k, rules: m.rules } : k === 'symbols' ? { kind: k, columns: m.columns } : { kind: k, table: m.table }; });
}
