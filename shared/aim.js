// Turns any grip of the phone into "where is it pointing" and "which way did it just swing". No DOM, so it can be tested.
import { rot, cross, dot, unit, clamp } from './swing.js';
const D = Math.PI / 180, wrap = (a) => ((a + 540) % 360) - 180;
// The way the player faces, from how the phone is held right now: its top edge when flat, the back of it when upright.
export function heading(q) {
  const a = rot(q, [0, 1, -1]), h = [a[0], 0, a[2]];
  return Math.hypot(h[0], h[2]) < 0.1 ? [0, 0, -1] : unit(h);
}
// Pointing with the top of the phone, like a TV remote. x is degrees to the right, y degrees up from level.
// Turning past the side edge drags the centre along, so it is never lost.
export class Pointer {
  constructor(spanX = 18, spanY = 15) { this.spanX = spanX; this.spanY = spanY; this.yaw0 = null; this.pitch0 = 0; this.x = this.y = 0; }
  angles(q) { const p = rot(q, [0, 1, 0]); return [Math.atan2(p[0], -p[2]) / D, Math.asin(clamp(p[1], -1, 1)) / D]; }
  centre(q) { const [yaw, pitch] = this.angles(q); this.yaw0 = yaw; this.pitch0 = pitch; this.x = this.y = 0; }
  read(q) {
    const [yaw, pitch] = this.angles(q);
    if (Math.abs(pitch) > 68) return this;                      // held upright: which way it points is not known yet
    if (this.yaw0 === null) this.yaw0 = yaw;
    let x = wrap(yaw - this.yaw0), y = pitch - this.pitch0;
    if (Math.abs(x) > this.spanX) { this.yaw0 += x - Math.sign(x) * this.spanX; x = Math.sign(x) * this.spanX; }
    y = clamp(y, -this.spanY, this.spanY);                     // up and down stay true to level, so the centre never creeps
    this.x = x; this.y = y; return this;
  }
}
// The phone as something held by the handle, seen from the player: [right, up, forward] of its top edge.
export const tip = (q, h) => { const t = rot(q, [0, 1, 0]), r = cross(h, [0, 1, 0]); return [dot(t, r), t[1], dot(t, h)]; };
// Watches for a sharp swing or flick. Feed it every sample with the angular velocity in world axes (rad/s).
// Returns one result just after the fastest point: speed in deg/s, how far the top edge travelled, and when.
export class Burst {
  constructor(min = 300) { this.min = min; this.top = null; this.until = 0; this.last = 0; this.from = null; }
  add(q, w, h, t) {
    const speed = Math.hypot(...w) / D, tipAt = rot(q, [0, 1, 0]);
    if (speed < this.min * 0.5 && !this.top) this.from = tipAt;
    if (speed > this.min && (!this.top || speed > this.top.speed) && (t > this.until || speed > this.last * 1.25)) this.top = { speed, t };
    if (this.top && (speed < this.top.speed * 0.6 || t - this.top.t > 0.12)) {
      const b = this.top, a = this.from || tipAt, v = tipAt.map((n, i) => n - a[i]), r = cross(h, [0, 1, 0]);
      this.top = null; this.until = t + 0.4; this.last = b.speed; this.from = tipAt;
      return { speed: b.speed, t: b.t, x: dot(v, r), y: v[1], z: dot(v, h) };
    }
    return null;
  }
}
// A sideways slash also dips, so sideways wins unless the move is clearly up or down.
export const direction = (b) => (Math.abs(b.x) > Math.abs(b.y) * 0.7 ? (b.x > 0 ? 'right' : 'left') : b.y > 0 ? 'up' : 'down');
