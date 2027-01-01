// Golf ball flight, bounce and roll. Metres, seconds. Checked against published tour carry distances.
const G = 9.81, M = 0.04593, R = 0.02135, K = 0.5 * 1.2 * Math.PI * R * R / M;
// club speed is a strong amateur's full swing (m/s); smash, launch (deg) and spin (rpm) are tour averages.
export const CLUBS = [
  { id: 'D', name: 'Driver', v: 46.5, smash: 1.48, launch: 10.9, spin: 2700, loft: 13 },
  { id: '3W', name: '3 wood', v: 44, smash: 1.48, launch: 9.6, spin: 3650, loft: 14 },
  { id: '5i', name: '5 iron', v: 38.6, smash: 1.41, launch: 12.6, spin: 5300, loft: 21 },
  { id: '7i', name: '7 iron', v: 37, smash: 1.33, launch: 16.5, spin: 7000, loft: 26 },
  { id: '9i', name: '9 iron', v: 35, smash: 1.28, launch: 20.6, spin: 8600, loft: 33 },
  { id: 'PW', name: 'Pitching wedge', v: 34, smash: 1.23, launch: 24.5, spin: 9200, loft: 38 },
  { id: 'SW', name: 'Sand wedge', v: 31, smash: 1.08, launch: 31, spin: 9800, loft: 47 },
  { id: 'P', name: 'Putter', putter: true },
];
const SURF = { green: { e: 0.34, keep: 0.6, roll: 0.75 }, fringe: { e: 0.34, keep: 0.52, roll: 3 }, tee: { e: 0.36, keep: 0.55, roll: 3.6 }, fairway: { e: 0.36, keep: 0.55, roll: 3.8 }, rough: { e: 0.18, keep: 0.35, roll: 10 }, bunker: { e: 0.04, keep: 0.15, roll: 14 } };
const HOLE = { catch: 0.16, pull: 0.65 };        // metres: a ball this close drops; one a little further off curls in
export class Ball {
  constructor(world) { this.w = world; this.p = [0, 0, 0]; this.v = [0, 0, 0]; this.moving = false; }
  launch({ speed, heading, launch, spin, tilt }) {
    const la = launch * Math.PI / 180, h = Math.cos(la) * speed;
    this.v = [Math.sin(heading) * h, Math.sin(la) * speed, -Math.cos(heading) * h];
    this.spin = spin; this.tilt = tilt; this.air = launch > 1; this.moving = true; this.t = 0; this.apex = 0; this.carry = null; this.from = this.p.slice(); this.dry = this.p.slice(); this.hitTree = null; this.last = [];
  }
  step(dt, on) { this.t += dt; if (this.air) this.fly(dt, on); else this.roll(dt, on); }
  fly(dt, on) {
    const p = this.p, v = this.v, wind = this.w.wind, k0 = Math.min(1, 0.35 + p[1] / 18);       // less wind near the ground
    const a = [v[0] - wind[0] * k0, v[1], v[2] - wind[1] * k0], s = Math.hypot(...a) || 1e-6;
    const S = this.spin * 2 * Math.PI / 60 * R / s, cd = 0.205 + 0.22 * S, cl = Math.min(0.36, 1.38 * S / (1 + 2.9 * S) + 0.03), k = K * s;
    const h = Math.hypot(a[0], a[2]) || 1e-6, rx = -a[2] / h, rz = a[0] / h, ct = Math.cos(this.tilt), st = Math.sin(this.tilt);
    const w = [rx * ct, -st, rz * ct];                                                              // spin axis; tilts right for a fade
    const L = [w[1]*a[2] - w[2]*a[1], w[2]*a[0] - w[0]*a[2], w[0]*a[1] - w[1]*a[0]];
    for (let i = 0; i < 3; i++) v[i] += (-k * cd * a[i] + k * cl * L[i] - (i === 1 ? G : 0)) * dt;
    for (let i = 0; i < 3; i++) p[i] += v[i] * dt;
    this.spin *= 1 - 0.04 * dt; this.apex = Math.max(this.apex, p[1]);
    if (this.w.surface(p[0], -p[2]) !== 'water') this.dry = p.slice();
    const tree = this.w.tree(p); if (tree && tree !== this.hitTree) { this.hitTree = tree; v[0] = v[0] * 0.2 + (p[0] - tree.x) * 1.2; v[2] = v[2] * 0.2; v[1] = Math.min(v[1], 0) * 0.3; this.spin = 0; on('tree'); }
    if (p[1] <= 0) this.land(on);
  }
  land(on) {
    const p = this.p, v = this.v, kind = this.w.surface(p[0], -p[2]); p[1] = 0;
    if (this.carry === null) this.carry = Math.hypot(p[0] - this.from[0], p[2] - this.from[2]);
    if (kind === 'water') { this.moving = false; return on('water'); }
    // dropping straight on the hole goes in
    const cup = this.w.cup; if (Math.hypot(p[0] - cup[0], p[2] + cup[1]) < 0.35 && -v[1] < 14) { this.moving = false; p[0] = cup[0]; p[2] = -cup[1]; return on('cup'); }
    const f = SURF[kind], h = Math.hypot(v[0], v[2]) || 1e-6, drop = -v[1];
    on('land', { kind, drop });
    // steep, spinning shots bite; shallow ones run on
    const next = h * f.keep - (kind === 'green' || kind === 'fringe' ? this.spin * 0.00055 : this.spin * 0.0002) * Math.min(1, drop / 18);
    v[0] *= next / h; v[2] *= next / h; v[1] = drop * f.e; this.spin *= 0.45;
    if (v[1] < 0.8) { v[1] = 0; this.air = false; }
  }
  roll(dt, on) {
    const p = this.p, v = this.v, kind = this.w.surface(p[0], -p[2]); if (kind === 'water') { this.moving = false; return on('water'); }
    const s = Math.hypot(v[0], v[2]), f = SURF[kind].roll, sl = kind === 'green' ? this.w.slope : [0, 0];
    const gx = sl[0] * G * 5 / 7, gz = -sl[1] * G * 5 / 7;
    const c = this.w.cup, ux = c[0] - p[0], uz = -c[1] - p[2], near = Math.hypot(ux, uz) || 1e-6, curl = near < HOLE.pull && s < 2.8;
    if (s < 0.05 && Math.hypot(gx, gz) < f && !curl) { this.moving = false; return on('stop'); }
    v[0] += (-v[0] / (s || 1) * Math.min(f, s / dt) + gx) * dt; v[2] += (-v[2] / (s || 1) * Math.min(f, s / dt) + gz) * dt;
    // close to the hole the ground dishes towards it, so a near miss curls round and rolls in
    if (curl) { const k = 2.6 + f; v[0] += ux / near * k * dt; v[2] += uz / near * k * dt; v[0] *= 1 - 2.2 * dt; v[2] *= 1 - 2.2 * dt; }
    p[0] += v[0] * dt; p[2] += v[2] * dt; this.dry = p.slice();
    if (Math.hypot(p[0] - c[0], p[2] + c[1]) < HOLE.catch && s < 2.6) { this.moving = false; p[0] = c[0]; p[2] = -c[1]; return on('cup'); }
  }
}
// Turns a judged swing into a launch. `forgive` scales how much face and path errors count.
export function launchFrom(club, hit, form, { full, forgive, lie }) {
  const rad = Math.PI / 180;
  // a putt is paced by the length of the stroke as much as its speed, so a jab cannot send it off the green
  if (club.putter) return { speed: Math.min(5.5, Math.min(hit.speed, Math.max(4, hit.back) * 6.5) * rad * 1.5), launch: 0, spin: 0, tilt: 0, turn: Math.max(-12, Math.min(12, hit.face * 0.35 * forgive)) * rad, power: 0 };
  const power = Math.min(1.08, Math.pow(Math.max(0, form.power), 0.7)) * (0.94 + 0.06 * form.tempo) * (0.94 + 0.06 * form.release);
  const lk = lie === 'rough' ? 0.86 : lie === 'bunker' ? (club.id === 'SW' ? 0.92 : 0.6) : 1;
  const face = Math.max(-25, Math.min(25, hit.face)) * forgive, path = Math.max(-25, Math.min(25, hit.path)) * forgive, miss = 1 - (1 - form.strike) * 0.35 * Math.min(1, forgive + 0.2);
  const tilt = Math.max(-0.8, Math.min(0.8, Math.atan2(Math.sin((face - path) * rad), Math.sin((club.launch + club.loft) / 2 * rad))));
  return { speed: club.v * power * club.smash * miss * lk, launch: club.launch * (0.75 + 0.25 * Math.min(1, power)), spin: club.spin * Math.min(1, power + 0.1) * (lie === 'rough' ? 0.6 : 1), tilt, turn: (face * 0.8 + path * 0.2) * rad, power, clubSpeed: club.v * power };
}
