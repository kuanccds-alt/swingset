// Turns phone sensor readings into a bat pose and bat velocity.
// Game frame for each player: x = right, y = up, z = towards the player (so the opponent is at -z).
const D = Math.PI / 180;
export const mul = (a, b) => [
  a[3]*b[0] + a[0]*b[3] + a[1]*b[2] - a[2]*b[1],
  a[3]*b[1] - a[0]*b[2] + a[1]*b[3] + a[2]*b[0],
  a[3]*b[2] + a[0]*b[1] - a[1]*b[0] + a[2]*b[3],
  a[3]*b[3] - a[0]*b[0] - a[1]*b[1] - a[2]*b[2]];
export const conj = q => [-q[0], -q[1], -q[2], q[3]];
export const rot = (q, v) => {
  const r = mul(mul(q, [v[0], v[1], v[2], 0]), conj(q));
  return [r[0], r[1], r[2]];
};
const axis = (x, y, z, a) => { const s = Math.sin(a/2); return [x*s, y*s, z*s, Math.cos(a/2)]; };
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const Z_UP_TO_Y_UP = axis(1, 0, 0, -Math.PI/2);

// W3C device orientation (intrinsic Z-X'-Y'') to a quaternion with y up.
export function fromEuler(alpha, beta, gamma) {
  const q = mul(mul(axis(0,0,1,alpha*D), axis(1,0,0,beta*D)), axis(0,1,0,gamma*D));
  return mul(Z_UP_TO_Y_UP, q);
}

const LEVER = 0.38;   // metres from the elbow/wrist pivot to the bat
export class BatTracker {
  constructor() { this.raw = null; this.yaw = [0,0,0,1]; this.w = [0,0,0]; this.lin = [0,0,0]; this.t = 0; this.flip = 0; this.mt = 0; }
  // Whatever way the back of the phone points now becomes "towards the opponent".
  aim() {
    if (!this.raw) return false;
    let f = rot(this.raw, [0,0,-1]);
    if (Math.hypot(f[0], f[2]) < 0.5) f = rot(this.raw, [0,1,0]);  // phone lying flat: use its top edge
    this.yaw = axis(0, 1, 0, Math.atan2(f[0], -f[2]));
    this.lin = [0,0,0];
    return true;
  }
  orientation(alpha, beta, gamma, ms) {
    const q = fromEuler(alpha, beta, gamma);
    if (this.raw) {
      const dt = (ms - this.t) / 1000;
      if (dt < 0.004) return;                    // duplicate event
      let d = mul(q, conj(this.raw));
      if (d[3] < 0) d = d.map(n => -n);
      const s = Math.hypot(d[0], d[1], d[2]);
      const k = s < 1e-6 || dt > 0.25 ? 0 : 2 * Math.atan2(s, d[3]) / s / dt;
      for (let i = 0; i < 3; i++) this.w[i] += (d[i]*k - this.w[i]) * 0.65;
    }
    this.raw = q; this.t = ms;
  }
  motion(acc, accG, ms) {
    if (!this.raw || !acc || acc.x == null) return;
    const dt = Math.min(0.05, Math.max(0, (ms - this.mt) / 1000)); this.mt = ms;
    // iPhones and Androids disagree on the sign of acceleration, so check it against gravity.
    if (accG && accG.x != null) {
      const up = rot(this.raw, [accG.x-acc.x, accG.y-acc.y, accG.z-acc.z])[1];
      this.flip += (Math.sign(up) - this.flip) * 0.1;
    }
    const a = rot(this.raw, [acc.x, acc.y, acc.z]), sg = this.flip < 0 ? -1 : 1, keep = Math.exp(-dt / 0.22);
    for (let i = 0; i < 3; i++) this.lin[i] = (this.lin[i] + a[i]*sg*dt) * keep;
  }
  read() {
    if (!this.raw) return null;
    const q = mul(this.yaw, this.raw);
    const spin = cross(this.w, rot(this.raw, [0, LEVER, 0]));
    const v = rot(this.yaw, spin.map((n, i) => n + this.lin[i]*0.7));
    return { q, v };
  }
}
