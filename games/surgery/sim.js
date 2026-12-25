// Surgery Panic rules. No drawing here, so it can be tested on its own.
// The table is seen from above: x runs left to right, z from the far edge to the near edge.
export const TOOLS = [
  { id: 'needle', name: 'Needle', x: -4.5, how: 'Hold and zigzag across a cut' },
  { id: 'clamp', name: 'Clamp', x: -1.5, how: 'Hold on a spurting bleeder' },
  { id: 'tweezers', name: 'Tweezers', x: 1.5, how: 'Hold, carry it to the bowl, let go' },
  { id: 'syringe', name: 'Sleepy juice', x: 4.5, how: 'Hold on the arm to calm them' },
];
export const TRAY_Z = 4.3, BOWL = { x: 6.6, z: 0.4, r: 1.2 }, ARM = { x: -6.1, z: 2.1, r: 1.1 };
export const JUNK = ['rubber duck', 'house key', 'teaspoon', 'toy car', 'sock', 'fish bone'];
// The belly and chest, where all the trouble is.
export const overBody = (x, z) => x > -5.2 && x < 5.2 && z > -3 && z < 2.6;
export const PATIENTS = ['Mr. Noodleton', 'Mrs. Pudding', 'Captain Waffles', 'Professor Beans', 'Auntie Crumpet', 'Sir Wobbles'];

export function makePatient(level, players, rnd = Math.random) {
  const n = Math.min(9, 2 + level + Math.floor((players - 1) / 2));
  const spots = [];                                             // keep troubles apart
  const place = () => { let p, tries = 0; do { p = { x: -2.6 + rnd() * 6.4, z: -2.1 + rnd() * 3.9 }; } while (spots.some((s) => Math.hypot(s.x - p.x, (s.z - p.z) * 1.4) < 2.4) && ++tries < 200); spots.push(p); return p; };
  const ills = [];
  for (let i = 0; i < n; i++) {
    const kind = ['cut', 'junk', 'bleeder'][i % 3], p = place();
    if (kind === 'cut') ills.push(makeCut(p.x, p.z, rnd() * Math.PI, 4));
    else if (kind === 'junk') ills.push({ kind, x: p.x, z: p.z, hx: p.x, hz: p.z, name: JUNK[Math.floor(rnd() * JUNK.length)], held: null, done: false });
    else ills.push({ kind, x: p.x, z: p.z, t: 0, done: false });
  }
  return { level, name: PATIENTS[(level - 1) % PATIENTS.length], ills, health: 100, time: 0, calm: 0, next: 12, twitch: 0, warn: 0, state: 'live' };
}
function makeCut(x, z, a, stitches, len = 2.2) { return { kind: 'cut', x, z, dx: Math.cos(a), dz: Math.sin(a), len, stitches: Array(stitches).fill(false), done: false }; }

export class Hand {
  constructor(p) { this.p = p; this.x = -3 + p * 2; this.z = 3.2; this.px = this.x; this.pz = this.z; this.tool = null; this.grip = false; this.hold = null; this.work = 0; this.on = null; }
}
export const toolNear = (x, z) => (Math.abs(z - TRAY_Z) < 0.95 ? TOOLS.find((t) => Math.abs(x - t.x) < 1.35) : null);
const near = (ills, kind, x, z, r) => ills.find((i) => !i.done && i.kind === kind && !i.held && Math.hypot(i.x - x, i.z - z) < r);

export function grip(P, hands, h, on) {
  const out = [];
  if (on === h.grip) return out;
  h.grip = on; h.work = 0; h.px = h.x; h.pz = h.z;
  if (P.state !== 'live') return out;
  if (on) {
    const t = toolNear(h.x, h.z);
    if (t) {                                                   // pick a tool up, swapping it from whoever has it
      const other = hands.find((o) => o !== h && o.tool === t.id);
      if (other) return out.push({ type: 'taken', p: h.p }), out;
      h.tool = t.id; out.push({ type: 'tool', p: h.p, id: t.id }); return out;
    }
    if (!h.tool) return out.push({ type: 'empty', p: h.p }), out;
    if (h.tool === 'tweezers') { const j = near(P.ills, 'junk', h.x, h.z, 0.9); if (j) { j.held = h; h.hold = j; out.push({ type: 'grab', p: h.p }); } }
  } else if (h.hold) {
    const j = h.hold; h.hold = null; j.held = null;
    if (Math.hypot(h.x - BOWL.x, h.z - BOWL.z) < BOWL.r + 0.5) { j.done = true; out.push({ type: 'fixed', p: h.p, what: `Got the ${j.name} out` }); }
    else { j.x = j.hx; j.z = j.hz; out.push({ type: 'dropped', p: h.p }); }
  }
  finish(P, out);
  return out;
}
function hurt(P, out, n) { P.health = Math.max(0, P.health - n); if (P.health <= 0 && P.state === 'live') { P.state = 'lost'; out.push({ type: 'lost' }); } }
function finish(P, out) { if (P.state === 'live' && P.ills.every((i) => i.done)) { P.state = 'saved'; out.push({ type: 'saved' }); } }

// Did the needle cross the line of the cut between the last step and this one?
function stitch(c, h) {
  const side = (x, z) => -(x - c.x) * c.dz + (z - c.z) * c.dx;
  const a = side(h.px, h.pz), b = side(h.x, h.z);
  if (a === b || (a < 0) === (b < 0)) return false;
  const k = a / (a - b), x = h.px + (h.x - h.px) * k, z = h.pz + (h.z - h.pz) * k;
  const along = (x - c.x) * c.dx + (z - c.z) * c.dz;
  if (Math.abs(along) > c.len / 2 + 0.5) return false;
  const n = c.stitches.length;
  let best = -1, dist = 0.75;
  for (let i = 0; i < n; i++) { const e = Math.abs(along - ((i + 0.5) / n - 0.5) * c.len); if (!c.stitches[i] && e < dist) { best = i; dist = e; } }
  if (best < 0) return false;
  c.stitches[best] = true; return true;
}

export function step(P, hands, dt, rnd = Math.random) {
  const out = [];
  if (P.state !== 'live') return out;
  P.time += dt; P.calm = Math.max(0, P.calm - dt);
  // twitches: a warning first, so there is time to let go
  if (P.twitch > 0) P.twitch = Math.max(0, P.twitch - dt);
  else if (P.warn > 0) {
    P.warn -= dt;
    if (P.warn <= 0) {
      P.warn = 0; P.twitch = 0.7; out.push({ type: 'twitch' });
      for (const h of hands) if (h.grip && h.tool && h.tool !== 'syringe' && overBody(h.x, h.z)) {
        if (h.hold) { const j = h.hold; j.held = null; j.x = j.hx; j.z = j.hz; h.hold = null; }
        h.work = 0; out.push({ type: 'jolt', p: h.p }); hurt(P, out, 7);
      }
    }
  } else if (P.calm <= 0 && (P.next -= dt) <= 0) { P.warn = 1.8; P.next = Math.max(7, 15 - P.level) + rnd() * 5; out.push({ type: 'warn' }); }
  for (const i of P.ills) {
    if (i.done) continue;
    if (i.kind === 'bleeder') { i.t += dt; hurt(P, out, dt * 0.8); } else if (i.kind === 'cut') hurt(P, out, dt * 0.12);
  }
  for (const h of hands) {
    h.on = null;
    if (h.hold) { h.hold.x = h.x; h.hold.z = h.z; }
    if (h.tool === 'clamp') {
      const b = near(P.ills, 'bleeder', h.x, h.z, 0.9); h.on = b || null;
      if (h.grip && b) { h.work += dt; if (h.work >= 1) { h.work = 0; b.done = true; out.push({ type: 'fixed', p: h.p, what: 'Bleeding stopped. Now stitch it' }); P.ills.push(makeCut(b.x, b.z, rnd() * Math.PI, 2, 1.3)); } } else h.work = 0;
    } else if (h.tool === 'syringe') {
      const at = Math.hypot(h.x - ARM.x, h.z - ARM.z) < ARM.r + 0.3;
      if (h.grip && at && P.calm <= 0) { h.work += dt; if (h.work >= 1.2) { h.work = 0; P.calm = 18; P.warn = 0; out.push({ type: 'calm', p: h.p }); } } else h.work = 0;
    } else if (h.tool === 'needle' && h.grip) {
      for (const c of P.ills) if (!c.done && c.kind === 'cut' && stitch(c, h)) {
        out.push({ type: 'stitch', p: h.p });
        if (c.stitches.every(Boolean)) { c.done = true; P.health = Math.min(100, P.health + 4); out.push({ type: 'fixed', p: h.p, what: 'All stitched up' }); }
        break;
      }
    }
    h.px = h.x; h.pz = h.z;
    if (P.state !== 'live') break;
  }
  finish(P, out);
  return out;
}
export const stars = (P) => (P.health > 70 ? 3 : P.health > 35 ? 2 : 1);
