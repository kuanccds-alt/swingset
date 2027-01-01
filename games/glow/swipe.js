// Turns the phone-as-a-sword into swipes. No DOM, so it can be tested on its own.
// Works in the player's own frame: x to their right, y up, -z towards the big screen. The phone's top edge is the blade.
import { rot, cross } from '../../shared/swing.js';
export const MIN = 3.4;                    // rad/s of blade tip travel across the screen that counts as a swipe
export class Swipe {
  constructor() { this.s = null; this.spent = null; this.t = null; }
  // q: blade orientation, w: spin in the same frame (rad/s), t: seconds. Returns { a, speed, t } once per stroke.
  add(q, w, t) {
    const dt = this.t === null ? 0 : Math.min(0.05, t - this.t); this.t = t;
    const v = cross(w, rot(q, [0, 1, 0])), x = v[0], y = v[1], speed = Math.hypot(x, y);
    if (this.spent) {                      // wait for the stroke to die down, or to turn round into the next one
      const [sx, sy] = this.spent;
      if (speed < MIN * 0.6 || (x * sx + y * sy < 0 && speed > MIN)) this.spent = null; else return null;
    }
    if (!this.s) { if (speed > MIN) this.s = { x: 0, y: 0, peak: speed, tPeak: t, t0: t }; else return null; }
    const s = this.s;
    s.x += x * dt; s.y += y * dt;
    if (speed > s.peak) { s.peak = speed; s.tPeak = t; }
    if (speed > s.peak * 0.8 && t - s.t0 < 0.11) return null;
    this.s = null;
    if (Math.hypot(s.x, s.y) < 0.12 && s.peak < MIN * 1.6) return null;      // a twitch
    const a = Math.hypot(s.x, s.y) > 0.02 ? Math.atan2(s.y, s.x) : Math.atan2(y, x);
    this.spent = [Math.cos(a), Math.sin(a)];
    return { a, speed: s.peak, t: s.tPeak };
  }
}
