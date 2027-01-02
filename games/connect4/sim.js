// The frame, the counters, two hands and the computer player. No drawing here.
// 1 unit is about 3.7 cm, so a counter is coin sized and gravity is 260.
export const COLS = 7, ROWS = 6, GAP = 1.1, R = 0.47, THICK = 0.28, G = 260;
export const colX = (c) => (c - 3) * GAP, rowY = (r) => 1.0 + r * 1.02, TOP = rowY(ROWS - 1) + 0.56;
const DT = 1 / 120;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k;
const qy = (a) => ({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) });
const FLAT = { x: 0, y: 0, z: 0, w: 1 }, UPRIGHT = { x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 };
const qmul = (a, b) => ({ w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z, x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w });

// Where a phone's pointing (u, v from -1 to 1) puts the hand: low over the table in front, high over the frame.
export function handAt(u, v) {
  if (v <= 0) return { x: u * 6.4, y: 1.3, z: lerp(6.2, 2.4, v + 1) };
  const k = Math.min(1, v / 0.85);
  return { x: u * 6.4 * lerp(1, 0.72, k), y: lerp(1.3, TOP + 1.3, Math.min(1, k * 1.25)), z: lerp(2.4, 0, Math.max(0, (k - 0.35) / 0.65)) };
}

export class Connect {
  constructor(RAPIER, rand = Math.random) {
    this.R = RAPIER; this.rand = rand; this.events = []; this.acc = 0;
    const w = this.world = new RAPIER.World({ x: 0, y: -G, z: 0 });
    w.timestep = DT; w.integrationParameters.contact_natural_frequency = 90;
    const fixed = (hx, hy, hz, x, y, z) => w.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setFriction(0.5).setRestitution(0.2));
    fixed(9, 1, 8, 0, -1, 1.5); fixed(4.15, TOP / 2, 0.3, 0, TOP / 2, 0); fixed(0.3, 0.2, 1.4, -4.4, 0.2, 0); fixed(0.3, 0.2, 1.4, 4.4, 0.2, 0);
    for (const s of [-1, 1]) fixed(0.2, 0.5, 8, s * 9, 0.5, 1.5); fixed(9, 0.5, 0.2, 0, 0.5, 9.3); fixed(9, 0.5, 0.2, 0, 0.5, -6.3);
    this.discs = [];
    for (let p = 0; p < 2; p++) for (let i = 0; i < 21; i++) {
      const body = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setCcdEnabled(true));
      w.createCollider(RAPIER.ColliderDesc.cylinder(THICK / 2, R).setFriction(0.45).setRestitution(0.15).setDensity(1), body);
      this.discs.push({ id: this.discs.length, p, body, state: 'loose' });
    }
    this.hands = [0, 1].map((p) => ({ p, x: p ? 4 : -4, y: 2.5, z: 5, to: { x: p ? 4 : -4, y: 2.5, z: 5 }, roll: 0, grip: false, held: null, speed: 0 }));
    this.reset();
  }
  emit(type, more = {}) { this.events.push({ type, ...more }); }
  drain() { return this.events.splice(0); }
  pile(d, i = d.id % 21) {
    const side = d.p ? 1 : -1, col = i % 3, row = Math.floor(i / 3) % 3, high = Math.floor(i / 9);
    d.body.setBodyType(this.R.RigidBodyType.Dynamic, true); d.body.collider(0).setEnabled(true); d.state = 'loose';
    d.body.setTranslation({ x: side * (4.3 + col * 1.05) + (this.rand() - 0.5) * 0.2, y: THICK / 2 + 0.02 + high * (THICK + 0.05), z: 2.9 + row * 1.05 + (this.rand() - 0.5) * 0.2 }, true);
    d.body.setRotation(FLAT, true); d.body.setLinvel({ x: 0, y: 0, z: 0 }, true); d.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }
  reset() {
    this.hands.forEach((h) => { h.grip = false; h.held = null; });
    this.discs.forEach((d) => this.pile(d));
    this.board = Array.from({ length: COLS }, () => []); this.turn = 0; this.winner = null; this.line = null; this.falling = null; this.plan = null;
  }
  // ---- hands ----
  move(p, u, v, roll) { const h = this.hands[p]; h.to = handAt(u, v); h.roll = roll; }
  near(h) {
    let best = null, bd = 1.0;
    for (const d of this.discs) { if (d.state !== 'loose' || d.p !== h.p) continue; const q = d.body.translation(), k = Math.hypot(q.x - h.x, q.z - h.z); if (k < bd && q.y < h.y + 0.6) { bd = k - (q.y * 0.05); best = d; } }
    return best;
  }
  grip(p, on) {
    const h = this.hands[p]; if (on === h.grip) return; h.grip = on;
    if (on) {
      if (this.winner != null || p !== this.turn || this.falling) return this.emit('no', { p });
      const d = this.near(h); if (!d) return;
      d.state = 'held'; d.body.setBodyType(this.R.RigidBodyType.KinematicPositionBased, true); d.body.collider(0).setEnabled(false);
      h.held = d; h.roll0 = h.roll; this.emit('grab', { p });
    } else if (h.held) this.letGo(h);
  }
  yaw(h) { return (h.roll - h.roll0) * Math.PI / 180; }
  // Which column a counter let go here goes into, or -1. Anywhere lifted over the board counts, a bit short of it too.
  slot(h) {
    if (h.y < 2.2 || h.z > 2.6 || Math.abs(h.x) > colX(COLS - 1) + 0.9) return -1;
    const c = clamp(Math.round(h.x / GAP) + 3, 0, COLS - 1);
    return this.board[c].length < ROWS ? c : -1;
  }
  letGo(h) {
    const d = h.held, c = this.slot(h); h.held = null;
    if (c >= 0) {
      d.state = 'falling'; const at = d.body.translation();
      this.falling = { d, c, r: this.board[c].length, from: { ...at }, glide: 0, y: TOP + 0.7, x: colX(c), vy: 0, bounces: 0 };
      return this.emit('drop', { p: h.p, c });
    }
    d.state = 'loose'; d.body.setBodyType(this.R.RigidBodyType.Dynamic, true); d.body.collider(0).setEnabled(true);
    d.body.setLinvel({ x: clamp(h.vx || 0, -12, 12), y: clamp(h.vy || 0, -12, 12), z: clamp(h.vz || 0, -12, 12) }, true);
    this.emit('miss', { p: h.p });
  }
  moveHands(dt) {
    for (const h of this.hands) {
      const tx = h.to.x, tz = h.to.z, ty = h.grip && !h.held && h.to.y < 1.6 ? 0.45 : h.to.y;      // the hand dips to pick up
      const k = 1 - Math.exp(-dt * 12), ox = h.x, oy = h.y, oz = h.z;
      h.x += (tx - h.x) * k; h.y += (ty - h.y) * k; h.z += (tz - h.z) * k;
      // the frame is solid: go over it, not through it
      if (Math.abs(h.x) < 4.4 && Math.abs(h.z) < 0.9 && h.y < TOP + 0.55) { if (oy >= TOP + 0.5) h.y = TOP + 0.55; else h.z = oz >= 0 ? 0.9 : -0.9; }
      h.vx = (h.x - ox) / dt; h.vy = (h.y - oy) / dt; h.vz = (h.z - oz) / dt; h.speed = Math.hypot(h.vx, h.vy, h.vz);
      if (h.held) {
        const d = h.held, hang = h.y - 0.3;      // pinched by its top edge, it hangs upright
        d.body.setNextKinematicTranslation({ x: h.x, y: Math.max(R + 0.02, hang), z: h.z }); d.body.setNextKinematicRotation(qmul(qy(this.yaw(h)), UPRIGHT));
      }
    }
  }
  fall(dt) {
    const f = this.falling; if (!f) return;
    if (f.glide < 1) {                                      // first up and over to the mouth of the slot
      f.glide = Math.min(1, f.glide + dt / 0.18); const k = f.glide, a = f.from;
      f.d.body.setNextKinematicTranslation({ x: lerp(a.x, f.x, k), y: lerp(a.y, f.y, Math.sqrt(k)), z: lerp(a.z, 0, k * k) }); f.d.body.setNextKinematicRotation(UPRIGHT);
      return;
    }
    f.vy -= G * 0.45 * dt; f.y += f.vy * dt;
    const floor = rowY(f.r);
    if (f.y <= floor) { f.y = floor; if (-f.vy > 4 && f.bounces < 3) { f.vy = -f.vy * 0.24; f.bounces++; this.emit('clack', { hard: f.bounces === 1 }); } else return this.land(f); }
    f.d.body.setNextKinematicTranslation({ x: f.x, y: f.y, z: 0 }); f.d.body.setNextKinematicRotation(UPRIGHT);
  }
  land(f) {
    f.d.state = 'in'; f.d.body.setTranslation({ x: colX(f.c), y: rowY(f.r), z: 0 }, true); f.d.body.setRotation(UPRIGHT, true);
    this.board[f.c].push(f.d.p); this.falling = null; this.emit('clack', { hard: false });
    const line = winLine(this.board, f.c, f.r);
    if (line) { this.winner = f.d.p; this.line = line; return this.emit('win', { p: f.d.p }); }
    if (this.board.every((c) => c.length === ROWS)) { this.winner = -1; return this.emit('win', { p: -1 }); }
    this.turn = 1 - this.turn; this.emit('turn', { p: this.turn });
  }
  // open the bottom of the frame and let everything clatter out
  spill() {
    this.line = null;
    for (const d of this.discs) if (d.state === 'in') {
      d.state = 'loose'; const q = d.body.translation();
      d.body.setBodyType(this.R.RigidBodyType.Dynamic, true); d.body.setTranslation({ x: q.x, y: q.y, z: 0.62 + this.rand() * 0.1 }, true); d.body.collider(0).setEnabled(true);
      d.body.setLinvel({ x: (this.rand() - 0.5) * 3, y: 0, z: 2 + this.rand() * 3 }, true); d.body.setAngvel({ x: this.rand() * 4, y: 0, z: this.rand() * 4 }, true);
    }
  }
  step(dt) {
    this.acc = Math.min(this.acc + dt, 0.1);
    while (this.acc >= DT) { this.think(DT); this.moveHands(DT); this.fall(DT); this.world.step(); this.acc -= DT; }
    for (const d of this.discs) if (d.state === 'loose' && d.body.translation().y < -3) this.pile(d);
  }
  // ---- the computer: same hand, same counters ----
  think(dt) {
    const a = this.plan; if (!a) return;
    const h = this.hands[a.p]; a.t += dt;
    if (this.winner != null || this.turn !== a.p) { this.plan = null; return; }
    const go = (x, y, z, k = 4) => { h.to.x += clamp((x - h.to.x) * k * dt, -14 * dt, 14 * dt); h.to.y += clamp((y - h.to.y) * k * dt, -14 * dt, 14 * dt); h.to.z += clamp((z - h.to.z) * k * dt, -14 * dt, 14 * dt); return Math.hypot(h.x - x, h.z - z) < 0.12 && Math.abs(h.y - y) < 0.2; };
    if (a.step === 'reach') {
      const d = this.discs.filter((o) => o.p === a.p && o.state === 'loose').sort((m, n) => n.body.translation().y - m.body.translation().y)[0];
      if (!d) return; const q = d.body.translation();
      if (go(q.x, 1.3, q.z) && a.t > 0.7) { this.grip(a.p, true); if (h.held) { a.step = 'lift'; h.roll = h.roll0 = 0; } else h.grip = false; }
    } else if (!h.held) { h.grip = false; a.step = 'reach'; }
    else if (a.step === 'lift') { if (go(h.to.x, TOP + 1.3, h.to.z, 6)) a.step = 'over'; }
    else if (a.step === 'over') { if (go(colX(a.c), TOP + 1.1, 0, 5) && h.speed < 0.6) a.step = 'drop'; }
    else if (a.step === 'drop') { this.grip(a.p, false); this.plan = null; }
  }
  play(p, depth = 5) { this.plan = { p, c: bestMove(this.board, p, depth, this.rand), step: 'reach', t: 0 }; this.hands[p].grip = false; }
}

// ---- the rules ----
const at = (b, c, r) => (c < 0 || c >= COLS || r < 0 || r >= ROWS ? undefined : b[c][r]);
export function winLine(b, c, r) {
  const p = b[c][r];
  for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
    const run = [[c, r]];
    for (const s of [1, -1]) for (let k = 1; at(b, c + dx * k * s, r + dy * k * s) === p; k++) run.push([c + dx * k * s, r + dy * k * s]);
    if (run.length >= 4) return run;
  }
  return null;
}
function score(b, p) {
  let s = 0;
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
    let mine = 0, theirs = 0, k = 0;
    for (; k < 4; k++) { const x = c + dx * k, y = r + dy * k; if (x < 0 || x >= COLS || y < 0 || y >= ROWS) break; const v = b[x][y]; if (v === p) mine++; else if (v != null) theirs++; }
    if (k < 4 || (mine && theirs)) continue;
    s += [0, 1, 6, 40, 0][mine] - [0, 1, 7, 55, 0][theirs];
  }
  return s + b[3].reduce((a, v) => a + (v === p ? 4 : -4), 0);
}
function search(b, p, depth, a, z) {
  if (!depth) return score(b, p);
  let best = -Infinity, any = false;
  for (const c of [3, 2, 4, 1, 5, 0, 6]) {
    if (b[c].length >= ROWS) continue; any = true; b[c].push(p);
    const v = winLine(b, c, b[c].length - 1) ? 100000 + depth : -search(b, 1 - p, depth - 1, -z, -a);
    b[c].pop(); if (v > best) best = v; if (v > a) a = v; if (a >= z) break;
  }
  return any ? best : 0;
}
export function bestMove(board, p, depth = 5, rand = Math.random) {
  const b = board.map((c) => [...c]); let best = -Infinity, pick = 3;
  for (let c = 0; c < COLS; c++) {
    if (b[c].length >= ROWS) continue; b[c].push(p);
    const v = (winLine(b, c, b[c].length - 1) ? 200000 : -search(b, 1 - p, depth - 1, -Infinity, Infinity)) + rand() * 3;
    b[c].pop(); if (v > best) { best = v; pick = c; }
  }
  return pick;
}
