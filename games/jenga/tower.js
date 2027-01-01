// The tower, the hand and the rules. No drawing here, so it can be tested on its own.
// 1 unit is 2.5 cm, so a block is the real 7.5 x 1.5 x 2.5 cm and gravity is 392.
export const L = 3, H = 0.6, W = 1, LAYERS = 18, G = 392;
export const REACH_FAR = 6, REACH_NEAR = -2.4, SIDE = 4;
const DT = 1 / 240, TIP = 0.2, MASS = L * H * W;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k;
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z }), sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const mul = (a, k) => ({ x: a.x * k, y: a.y * k, z: a.z * k }), len = (a) => Math.hypot(a.x, a.y, a.z);
const cap = (v, m) => { const l = len(v); return l > m ? mul(v, m / l) : v; };
const qy = (a) => ({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) });
const qmul = (a, b) => ({ w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z, x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w });
const qinv = (q) => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });
export const rotate = (q, v) => { const r = qmul(qmul(q, { ...v, w: 0 }), qinv(q)); return { x: r.x, y: r.y, z: r.z }; };
// the four faces you can work from: n points from the tower out to you, r is your right
export const faceAxes = (a) => ({ n: { x: Math.sin(a), y: 0, z: Math.cos(a) }, r: { x: Math.cos(a), y: 0, z: -Math.sin(a) } });

export class Tower {
  constructor(RAPIER, rand = Math.random) {
    this.R = RAPIER; this.events = [];
    const w = this.world = new RAPIER.World({ x: 0, y: -G, z: 0 });
    w.timestep = DT; w.numSolverIterations = 4; w.integrationParameters.contact_natural_frequency = 120;
    w.createCollider(RAPIER.ColliderDesc.cuboid(30, 1, 30).setTranslation(0, -1, 0).setFriction(0.55));
    this.blocks = [];
    // a few, scattered up the tower, are a touch looser than the rest
    const loose = new Set(); while (loose.size < 8) loose.add(Math.floor(rand() * (LAYERS - 1) * 3));
    for (let l = 0; l < LAYERS; l++) for (let i = 0; i < 3; i++) {
      // No two real blocks are the same size. A slightly thin one carries less weight, so it slides easily.
      const slack = loose.has(this.blocks.length), h = H * (1 - rand() * 0.02 - (slack ? 0.01 : 0)), o = (i - 1) * 1.002, across = l % 2 === 1;
      const d = RAPIER.RigidBodyDesc.dynamic().setTranslation(across ? o : 0, l * H + h / 2, across ? 0 : o).setCcdEnabled(false);
      if (across) d.setRotation(qy(Math.PI / 2));
      const body = w.createRigidBody(d);
      w.createCollider(RAPIER.ColliderDesc.cuboid(L / 2, h / 2, W * 0.4995).setFriction(slack ? 0.27 : 0.3 + rand() * 0.1).setRestitution(0.02).setDensity(1), body);
      this.blocks.push({ id: this.blocks.length, body, h, tone: rand(), slack, rest: l * H + h / 2 });
    }
    // the hand: a fingertip and finger pushed around by a spring of limited strength, so it can't bulldoze
    const fd = RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 6, REACH_FAR).setGravityScale(0).lockRotations().setCcdEnabled(true).setAdditionalMass(0.5);
    this.finger = w.createRigidBody(fd);
    this.tip = w.createCollider(RAPIER.ColliderDesc.capsule(1.1, TIP).setTranslation(0, 0, 1.1).setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }).setFriction(0.6).setDensity(0), this.finger);
    this.pose = { x: 0, y: 0.5, d: 0, roll: 0 }; this.angle = 0; this.face = 0; this.held = null; this.placing = null; this.gripping = false; this.acc = 0;
    for (let i = 0; i < 360; i++) w.step();
    this.blocks.forEach((b) => (b.rest = b.body.translation().y));
    this.moves = 0; this.fallen = false; this.begin();
  }
  emit(type, more = {}) { this.events.push({ type, ...more }); }
  drain() { return this.events.splice(0); }
  begin() { this.taken = null; this.settled = 0; this.start = this.blocks.map((b) => b.body.translation().y); this.blocks.forEach((b) => (b.lost = this.outside(b))); }   // blocks already on the table stay out of the count
  busy(b) { return b === this.held?.b || b === this.placing?.b; }
  // Where a block held over the top belongs: square on, across the layer under it, in the nearest empty place.
  spot(b) {
    const p = b.body.translation(); if (Math.hypot(p.x, p.z) > 2.4) return null;
    const layers = this.layers(b), n = layers.length - 1; if (n < 0) return null;
    const open = layers[n].length < 3, base = layers[open ? n - 1 : n] || layers[n];
    const surface = Math.max(...base.map((o) => o.body.translation().y + o.h / 2)), y = surface + b.h / 2;
    if (p.y < y - 0.25) return null;                              // still below the top: leave it alone
    const heading = (o) => { const x = rotate(o.body.rotation(), { x: 1, y: 0, z: 0 }); return Math.atan2(-x.z, x.x); };
    // the heading of the layer this block will lie in (a block reads the same either way round)
    const yaw = open ? heading(layers[n][0]) : heading(layers[n][0]) + Math.PI / 2;
    const mid = base.reduce((a, o) => add(a, mul(o.body.translation(), 1 / base.length)), { x: 0, y: 0, z: 0 });
    const side = { x: Math.sin(yaw), z: Math.cos(yaw) };
    const free = [-1, 0, 1].map((i) => ({ x: mid.x + side.x * i * 1.01, y, z: mid.z + side.z * i * 1.01, yaw }))
      .filter((s) => !(open ? layers[n] : []).some((o) => Math.hypot(o.body.translation().x - s.x, o.body.translation().z - s.z) < 0.7));
    return free.sort((a, c) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(c.x - p.x, c.z - p.z))[0] || null;
  }
  height() { return Math.max(...this.blocks.map((b) => { const p = b.body.translation(); return Math.hypot(p.x, p.z) < 2.5 && !this.busy(b) ? p.y + b.h / 2 : 0; })); }
  ceiling() { return Math.max(12, this.height() + 2.6); }
  // the layers as they really stack, bottom first: blocks settle and squash, so counting by height would drift
  layers(skip) {
    const all = this.blocks.filter((b) => b !== skip && !this.busy(b) && !this.outside(b)).sort((a, b) => a.body.translation().y - b.body.translation().y), out = [];
    let from = -9;
    for (const b of all) { const y = b.body.translation().y; if (y - from > H / 2) { out.push([]); from = y; } out[out.length - 1].push(b); }
    return out;
  }
  outside(b) { const p = b.body.translation(); return Math.hypot(p.x, p.z) > 2.1; }
  // the highest layer with all three blocks in it: it and everything above it stays put
  topFull() { const l = this.layers(); for (let i = l.length - 1; i >= 0; i--) if (l[i].length === 3) return i; return 0; }
  mayTake(b) { return b === this.taken || (!this.taken && (this.outside(b) || this.layers().findIndex((l) => l.includes(b)) < this.topFull())); }

  target(d = this.pose.d) {
    const { n, r } = faceAxes(this.angle), p = this.pose, dist = lerp(REACH_FAR, REACH_NEAR, d), y = lerp(TIP + 0.05, this.ceiling(), p.y);
    return { x: n.x * dist + r.x * p.x * SIDE, y, z: n.z * dist + r.z * p.x * SIDE };
  }
  tipAt() { return this.finger.translation(); }
  // the block the fingertip is on, or nearly on
  under() {
    const at = this.tipAt(); let best = null, bd = 0.45;
    for (const b of this.blocks) {
      const q = b.body.rotation(), local = rotate(qinv(q), sub(at, b.body.translation()));
      const d = Math.hypot(Math.max(0, Math.abs(local.x) - L / 2), Math.max(0, Math.abs(local.y) - b.h / 2), Math.max(0, Math.abs(local.z) - W / 2));
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }
  grip(on) {
    if (on === this.gripping) return; this.gripping = on;
    if (!on) {
      const g = this.held; if (!g) return;
      // let go over the top and it is set down square rather than dropped
      const at = this.spot(g.b); this.held = null;
      if (at) this.placing = { b: g.b, at, y: g.b.body.translation().y, t: 0 };
      return this.emit('release');
    }
    const b = this.under(); if (!b) return;
    if (!this.mayTake(b)) return this.emit('no', { why: this.taken ? 'Put your block on top first.' : 'Take one from lower down.' });
    const q = b.body.rotation(), x = rotate(q, { x: 1, y: 0, z: 0 });
    this.held = { b, off: sub(b.body.translation(), this.tipAt()), yaw: Math.atan2(-x.z, x.x), roll: this.pose.roll, angle: this.angle };
    this.placing = null; this.tip.setEnabled(false); this.emit('grab');
  }
  // turning to another face of the tower
  turn(dir) {
    if (this.held && this.pose.d > 0.15) return this.emit('no', { why: 'Pull your hand back before you turn.' });
    this.face += dir; this.emit('turn');
  }

  drive() {
    const f = this.finger, want_a = this.face * Math.PI / 2, turning = Math.abs(want_a - this.angle) > 1e-6;
    // to go round to another face the hand draws back first, so it doesn't sweep through the tower
    const at = f.translation();
    if (turning && Math.hypot(at.x, at.z) > 4.6) this.angle += clamp(want_a - this.angle, -2.6 * DT, 2.6 * DT);
    const want = this.target(turning ? 0 : this.pose.d);
    f.setRotation(qy(this.angle), true);
    // the hand has weight and only so much strength
    const push = cap(sub(mul(sub(want, f.translation()), 5000), mul(f.linvel(), 100)), this.held ? 6000 : 4200);
    f.applyImpulse(mul(push, DT), true);
    this.settle();
    const g = this.held;
    if (!g) {                                                    // after letting go, the finger stays ghostly until clear
      if (!this.tip.isEnabled()) { let hit = false; this.world.intersectionsWithShape(f.translation(), f.rotation(), new this.R.Ball(TIP * 1.3), () => { hit = true; return false; }, undefined, undefined, undefined, f); if (!hit) this.tip.setEnabled(true); }
      return;
    }
    let yaw = g.yaw + (this.pose.roll - g.roll) * Math.PI / 180 + (this.angle - g.angle);
    const near = Math.round(yaw / (Math.PI / 2)) * Math.PI / 2; if (Math.abs(yaw - near) < 0.14) yaw = near;       // it wants to sit square
    const off = rotate(qy(this.angle - g.angle), g.off), goal = add(f.translation(), off);
    const at2 = this.spot(g.b);
    this.carry(g.b.body, at2 ? { x: at2.x, y: Math.max(goal.y, at2.y + 0.02), z: at2.z } : goal, at2 ? at2.yaw : yaw);
  }
  // push and twist a block towards where it is wanted
  carry(body, goal, yaw) {
    const F = cap(add(sub(mul(sub(goal, body.translation()), MASS * 1600), mul(body.linvel(), MASS * 80)), { x: 0, y: MASS * G, z: 0 }), 5200);
    body.applyImpulse(mul(F, DT), true);
    // turn towards level and the heading; either end can face forwards, so take the shorter way
    let e = qmul(qy(yaw), qinv(body.rotation())); if (Math.abs(e.w) < Math.SQRT1_2) e = qmul(qy(yaw + Math.PI), qinv(body.rotation()));
    if (e.w < 0) e = { x: -e.x, y: -e.y, z: -e.z, w: -e.w };
    const T = cap(sub(mul(e, 2 * 1400), mul(body.angvel(), 55)), 2600);
    body.applyTorqueImpulse(mul(T, DT), true);
  }
  // lower a released block into its place, then leave it to gravity
  settle() {
    const s = this.placing; if (!s) return;
    s.t += DT; s.y = Math.max(s.at.y, s.y - 2.5 * DT);
    this.carry(s.b.body, { x: s.at.x, y: s.y, z: s.at.z }, s.at.yaw);
    const p = s.b.body.translation();
    if (s.t > 2 || (s.y === s.at.y && p.y - s.at.y < 0.03 && Math.hypot(p.x - s.at.x, p.z - s.at.z) < 0.05)) { s.b.body.setLinvel({ x: 0, y: 0, z: 0 }, true); s.b.body.setAngvel({ x: 0, y: 0, z: 0 }, true); this.placing = null; }
  }
  step(dt) {
    this.acc = Math.min(this.acc + dt, 0.1);
    while (this.acc >= DT) { this.drive(); this.world.step(); this.acc -= DT; }
    this.judge(dt);
  }
  judge(dt) {
    if (this.fallen) return;
    let dropped = 0;
    for (const b of this.blocks) if (!this.busy(b) && !b.lost && b !== this.taken && (this.start[b.id] - b.body.translation().y > 0.8 || this.outside(b))) dropped++;
    // A knocked-out block or two is not a fall: the tower has come down when several blocks have gone with it.
    if (dropped >= 3) { this.fallen = true; this.held = null; this.placing = null; this.emit('fall'); return; }
    if (!this.taken) { this.taken = this.blocks.find((b) => !b.lost && this.outside(b)) || null; if (this.taken) this.emit('out'); return; }
    // done when the block you took is back on top, let go, and everything is still
    const t = this.taken, p = t.body.translation();
    const onTop = !this.busy(t) && !this.outside(t) && p.y > this.start.reduce((a, y, i) => (i === t.id ? a : Math.max(a, y)), 0) - H * 0.7;
    const still = onTop && len(t.body.linvel()) < 0.25 && Math.max(...this.blocks.map((b) => len(b.body.linvel()))) < 0.5;
    this.settled = still ? this.settled + dt : 0;
    if (this.settled > 1.2) { this.moves++; this.begin(); this.emit('placed'); }
  }
}
