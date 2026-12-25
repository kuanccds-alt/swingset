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
    for (let l = 0; l < LAYERS; l++) for (let i = 0; i < 3; i++) {
      // No two real blocks are the same size. A slightly thin one carries less weight, so it slides easily.
      const h = H * (1 - rand() * 0.02), o = (i - 1) * 1.002, across = l % 2 === 1;
      const d = RAPIER.RigidBodyDesc.dynamic().setTranslation(across ? o : 0, l * H + h / 2, across ? 0 : o).setCcdEnabled(false);
      if (across) d.setRotation(qy(Math.PI / 2));
      const body = w.createRigidBody(d);
      w.createCollider(RAPIER.ColliderDesc.cuboid(L / 2, h / 2, W * 0.4995).setFriction(0.3 + rand() * 0.1).setRestitution(0.02).setDensity(1), body);
      this.blocks.push({ id: this.blocks.length, body, h, tone: rand(), rest: l * H + h / 2 });
    }
    // the hand: a fingertip and finger pushed around by a spring of limited strength, so it can't bulldoze
    const fd = RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 6, REACH_FAR).setGravityScale(0).lockRotations().setCcdEnabled(true).setAdditionalMass(0.5);
    this.finger = w.createRigidBody(fd);
    this.tip = w.createCollider(RAPIER.ColliderDesc.capsule(1.1, TIP).setTranslation(0, 0, 1.1).setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }).setFriction(0.6).setDensity(0), this.finger);
    this.pose = { x: 0, y: 0.5, d: 0, roll: 0 }; this.angle = 0; this.face = 0; this.held = null; this.gripping = false; this.acc = 0;
    for (let i = 0; i < 360; i++) w.step();
    this.blocks.forEach((b) => (b.rest = b.body.translation().y));
    this.moves = 0; this.fallen = false; this.begin();
  }
  emit(type, more = {}) { this.events.push({ type, ...more }); }
  drain() { return this.events.splice(0); }
  begin() { this.taken = null; this.settled = 0; this.start = this.blocks.map((b) => b.body.translation().y); }
  height() { return Math.max(...this.blocks.map((b) => { const p = b.body.translation(); return Math.hypot(p.x, p.z) < 2.5 && b !== this.held?.b ? p.y + b.h / 2 : 0; })); }
  ceiling() { return Math.max(12, this.height() + 2.6); }
  layerOf(b) { return Math.round((b.body.translation().y - H / 2) / H); }
  outside(b) { const p = b.body.translation(); return Math.hypot(p.x, p.z) > 2.1; }
  // the highest layer with all three blocks in it: it and everything above it stays put
  topFull() { const n = []; for (const b of this.blocks) if (!this.outside(b) && b !== this.held?.b) n[this.layerOf(b)] = (n[this.layerOf(b)] || 0) + 1; for (let i = n.length - 1; i >= 0; i--) if (n[i] === 3) return i; return 0; }
  mayTake(b) { return b === this.taken || (!this.taken && (this.outside(b) || this.layerOf(b) < this.topFull())); }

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
    if (!on) { if (this.held) { this.held = null; this.emit('release'); } return; }
    const b = this.under(); if (!b) return;
    if (!this.mayTake(b)) return this.emit('no', { why: this.taken ? 'Put your block on top first.' : 'Take one from lower down.' });
    const q = b.body.rotation(), x = rotate(q, { x: 1, y: 0, z: 0 });
    this.held = { b, off: sub(b.body.translation(), this.tipAt()), yaw: Math.atan2(-x.z, x.x), roll: this.pose.roll, angle: this.angle };
    this.tip.setEnabled(false); this.emit('grab');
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
    const g = this.held;
    if (!g) {                                                    // after letting go, the finger stays ghostly until clear
      if (!this.tip.isEnabled()) { let hit = false; this.world.intersectionsWithShape(f.translation(), f.rotation(), new this.R.Ball(TIP * 1.3), () => { hit = true; return false; }, undefined, undefined, undefined, f); if (!hit) this.tip.setEnabled(true); }
      return;
    }
    const body = g.b.body, m = MASS;
    let yaw = g.yaw + (this.pose.roll - g.roll) * Math.PI / 180 + (this.angle - g.angle);
    const near = Math.round(yaw / (Math.PI / 2)) * Math.PI / 2; if (Math.abs(yaw - near) < 0.14) yaw = near;       // it wants to sit square
    const off = rotate(qy(this.angle - g.angle), g.off), goal = add(f.translation(), off);
    const F = cap(add(sub(mul(sub(goal, body.translation()), m * 1600), mul(body.linvel(), m * 80)), { x: 0, y: m * G, z: 0 }), 5200);
    body.applyImpulse(mul(F, DT), true);
    // turn towards level and the wrist's heading
    let e = qmul(qy(yaw), qinv(body.rotation())); if (e.w < 0) e = { x: -e.x, y: -e.y, z: -e.z, w: -e.w };
    const av = body.angvel(), T = cap(sub(mul(e, 2 * 1400), mul(av, 55)), 2600);
    body.applyTorqueImpulse(mul(T, DT), true);
  }
  step(dt) {
    this.acc = Math.min(this.acc + dt, 0.1);
    while (this.acc >= DT) { this.drive(); this.world.step(); this.acc -= DT; }
    this.judge(dt);
  }
  judge(dt) {
    if (this.fallen) return;
    let dropped = 0;
    for (const b of this.blocks) if (b !== this.held?.b && b !== this.taken && (this.start[b.id] - b.body.translation().y > 0.8 || this.outside(b))) dropped++;
    if (dropped >= 2 || (dropped === 1 && this.taken && this.outside(this.taken))) { this.fallen = true; this.held = null; this.emit('fall'); return; }
    if (!this.taken) { this.taken = this.blocks.find((b) => this.outside(b)) || null; if (this.taken) this.emit('out'); return; }
    // done when the block you took is back on top, let go, and everything is still
    const t = this.taken, p = t.body.translation();
    const onTop = this.held?.b !== t && !this.outside(t) && p.y > this.start.reduce((a, y, i) => (i === t.id ? a : Math.max(a, y)), 0) - H * 0.7;
    const still = onTop && len(t.body.linvel()) < 0.25 && Math.max(...this.blocks.map((b) => len(b.body.linvel()))) < 0.5;
    this.settled = still ? this.settled + dt : 0;
    if (this.settled > 1.2) { this.moves++; this.begin(); this.emit('placed'); }
  }
}
