// Reads form from a phone's motion sensors. No drawing or networking, so it can be tested on its own.
// World frame: y up. The phone is treated as a stick: its top edge (+y) is the far end of the club, arm or rod,
// and the back of the phone (-z) faces the target when the player sets up.
const D = Math.PI / 180;
export const mul = (a, b) => [
  a[3]*b[0] + a[0]*b[3] + a[1]*b[2] - a[2]*b[1],
  a[3]*b[1] - a[0]*b[2] + a[1]*b[3] + a[2]*b[0],
  a[3]*b[2] + a[0]*b[1] - a[1]*b[0] + a[2]*b[3],
  a[3]*b[3] - a[0]*b[0] - a[1]*b[1] - a[2]*b[2]];
export const conj = (q) => [-q[0], -q[1], -q[2], q[3]];
export const rot = (q, v) => { const r = mul(mul(q, [v[0], v[1], v[2], 0]), conj(q)); return [r[0], r[1], r[2]]; };
export const axisAngle = (x, y, z, a) => { const s = Math.sin(a/2); return [x*s, y*s, z*s, Math.cos(a/2)]; };
export const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
export const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
export const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const sub = (a, b) => a.map((v, i) => v - b[i]);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const wrap = (a) => a - 360 * Math.round(a / 360);
const Z_UP_TO_Y_UP = axisAngle(1, 0, 0, -Math.PI/2), UP = [0, 1, 0];
export const fromEuler = (al, be, ga) => mul(Z_UP_TO_Y_UP, mul(mul(axisAngle(0,0,1,al*D), axisAngle(1,0,0,be*D)), axisAngle(0,1,0,ga*D)));

// Orientation and acceleration, cleaned up. Spin rate comes from orientation changes because phones
// disagree about the order and units of rotationRate.
export class Sensor {
  constructor() { this.past = []; this.q = null; this.w = [0,0,0]; this.acc = [0,0,0]; this.g = 9.8; this.t = 0; this.flip = 0; }
  orientation(al, be, ga, t) {
    const q = fromEuler(al || 0, be, ga || 0);
    if (this.q) {
      const dt = t - this.t;
      if (dt < 0.004) return false;                       // duplicate event
      // measured over about 40 ms, because phones often deliver readings in uneven clumps
      while (this.past.length > 1 && t - this.past[1].t > 0.036) this.past.shift();
      const old = this.past[0]; let d = mul(q, conj(old.q)); if (d[3] < 0) d = d.map((n) => -n);
      const s = Math.hypot(d[0], d[1], d[2]), k = s < 1e-6 || dt > 0.25 ? 0 : 2*Math.atan2(s, d[3])/s/(t - old.t);
      if (dt > 0.25) this.past = [];
      this.w = [d[0]*k, d[1]*k, d[2]*k];
    }
    this.q = q; this.t = t; this.past.push({ q, t }); return true;
  }
  motion(a, ag) {
    if (ag && ag.x != null) this.g = Math.hypot(ag.x, ag.y, ag.z);          // near 0 while in free fall
    if (!this.q || !a || a.x == null) return;
    if (ag && ag.x != null) {                             // iPhones and Androids disagree on the sign: check against gravity
      const up = rot(this.q, [ag.x-a.x, ag.y-a.y, ag.z-a.z])[1];
      this.flip += (Math.sign(up) - this.flip) * 0.1;
    }
    const s = this.flip < 0 ? -1 : 1; this.acc = rot(this.q, [a.x*s, a.y*s, a.z*s]);
  }
}

// Angles of the stick around a fixed set-up position.
export class Arc {
  constructor(q) {
    let t = rot(q, [0,0,-1]); if (Math.hypot(t[0], t[2]) < 0.35) t = rot(q, [0,1,0]);
    this.t = unit([t[0], 0, t[2]]); this.r = cross(this.t, UP);       // towards the target, and to its right
    const c = rot(q, [0,1,0]);
    this.d = unit(sub(c, this.t.map((v) => v * dot(c, this.t))));     // where the stick hangs at address
    this.m = cross(this.d, this.t); this.th = 0; this.last = null; this.face0 = 0;
    const s = this.read(q, 0); this.face0 = s.heading; this.last = null; this.th = 0;
  }
  read(q, t) {
    const c = rot(q, [0,1,0]), f = rot(q, [0,0,-1]);
    const raw = Math.atan2(dot(c, this.t), dot(c, this.d)) / D;
    this.th += wrap(raw - this.th);                                    // keeps counting past 180
    const s = { t, q, c, th: this.th, off: Math.asin(clamp(dot(c, this.m), -1, 1)) / D,
      heading: Math.atan2(dot(f, this.r), dot(f, this.t)) / D, rate: 0, path: 0, roll: 0 };
    s.face = wrap(s.heading - this.face0);
    const p = this.last;
    if (p && t > p.t) {
      const dt = t - p.t, v = sub(c, p.c);
      s.rate = (s.th - p.th) / dt; s.path = Math.atan2(dot(v, this.r), dot(v, this.t)) / D;
      let d = mul(q, conj(p.q)); if (d[3] < 0) d = d.map((n) => -n);
      s.roll = 2 * dot([d[0], d[1], d[2]], c) / dt / D;                // twist around the stick itself
    }
    this.last = s; return s;
  }
}
const mix = (a, b, k, key) => a[key] + (b[key] - a[key]) * k;
const mixAngle = (a, b, k, key) => wrap(a[key] + wrap(b[key] - a[key]) * k);

// A golf swing. Feed it samples after address; it reports the strike the moment the club is back at the ball,
// then the finish. The ball has gone by then, so the finish is coaching only, as in real golf.
export class GolfSwing {
  constructor(q, { putter = false } = {}) { this.arc = new Arc(q); this.putter = putter; this.min = putter ? 4 : 25; this.reset(); }
  reset() { this.state = 'ready'; this.low = 0; this.peak = 0; this.log = []; this.t0 = this.tTop = 0; this.prev = null; this.still = 0; }
  add(q, t) {
    const s = this.arc.read(q, t), p = this.prev; this.prev = s; this.s = s;
    if (!p) return null;
    if (this.state === 'ready') {
      if (s.th < (this.putter ? -1.5 : -6)) { this.state = 'back'; this.t0 = p.t; this.low = s.th; this.tTop = t; this.path = []; }
    } else if (this.state === 'back') {
      if (s.th < this.low) { this.low = s.th; this.tTop = t; }
      if (s.th > this.low + (this.putter ? 1 : 5) && s.rate > (this.putter ? 4 : 50)) {
        if (this.low > -this.min) { if (s.th > -2) this.reset(); return null; }           // a waggle, not a swing
        this.state = 'down'; this.peak = 0; this.log = [p];
      } else if (t - this.t0 > 6) this.reset();
    }
    if (this.state === 'down') {
      this.log.push(s); if (s.rate > this.peak) { this.peak = s.rate; this.tPeak = (s.t + p.t) / 2; }
      if (s.th < 0 && s.rate < (this.putter ? 0.5 : 20) && t - this.tTop > 0.25) { this.reset(); return { type: 'stopped' }; }
      if (p.th < 0 && s.th >= 0) return this.strike(p, s);
    } else if (this.state === 'through') {
      this.peakAfter = Math.max(this.peakAfter, s.rate); this.high = Math.max(this.high, s.th);
      if (t - this.hit.t > (this.putter ? 0.45 : 0.75)) { const r = { type: 'finish', through: this.high, late: this.peakAfter > this.hit.peak * 1.12 }; this.state = 'done'; return r; }
    }
    return null;
  }
  strike(p, s) {
    const k = clamp(-p.th / (s.th - p.th || 1), 0, 1), ti = p.t + (s.t - p.t) * k;
    const prior = this.log.length > 2 ? this.log[this.log.length - 3] : null;
    const back = this.tTop - this.t0, down = ti - this.tTop;
    // speed over the last few samples is steadier than one gap between readings
    const speed = prior && s.t > prior.t ? Math.max(s.rate, (s.th - prior.th) / (s.t - prior.t)) : s.rate;
    this.hit = { type: 'strike', t: ti, speed, peak: Math.max(this.peak, speed), back: -this.low, tBack: back, tDown: down, tempo: back / Math.max(0.05, down),
      face: mixAngle(p, s, k, 'face'), path: s.path, off: mix(p, s, k, 'off'), early: Math.max(0, ti - (this.tPeak || ti)) };
    this.state = 'through'; this.high = s.th; this.peakAfter = 0; return this.hit;
  }
}

// Scores a strike 0..1 for each part of the form. `full` is the swing speed (deg/s) that counts as 100%.
export function golfForm(h, { full, putter }) {
  const band = (v, ok, bad) => clamp(1 - (Math.abs(v) - ok) / (bad - ok), 0, 1);
  const f = { tempo: band(h.tempo - (putter ? 2 : 3), putter ? 0.7 : 0.8, putter ? 2 : 2.6), face: band(h.face, 2.5, 22), path: band(h.path, 3, 24),
    strike: band(h.off, 4, 22), release: clamp((h.speed / h.peak - 0.55) / 0.35, 0, 1) };
  const w = putter ? { tempo: 0.25, face: 0.5, path: 0.15, strike: 0.1 } : { tempo: 0.2, face: 0.25, path: 0.2, strike: 0.2, release: 0.15 };
  let total = 0; for (const k in w) total += f[k] * w[k];
  f.power = h.speed / full; f.total = total; return f;
}
export function golfTip(h, f, lefty) {
  const R = lefty ? 'left' : 'right', L = lefty ? 'right' : 'left', side = lefty ? -1 : 1;
  const tips = {
    tempo: h.tempo < 3 ? `You rushed the backswing (${h.tempo.toFixed(1)} to 1). Take it back slower: three counts up, one down.` : `Backswing too slow (${h.tempo.toFixed(1)} to 1). Aim for three counts up, one down.`,
    face: h.face * side > 0 ? `Club face was open, so it starts ${R}. Turn your wrists back to square by the ball.` : `Club face was closed, so it starts ${L}. Turn your wrists over a little later.`,
    path: h.path * side > 0 ? `You swung out to the ${R}. Swing along the target line.` : `You cut across the ball to the ${L}. Swing along the target line.`,
    strike: 'The club came back on a different line from where you set it down. Return to the same spot.',
    release: 'Your fastest point came before the ball. Hold your wrists back and speed up through it.',
  };
  let worst = null; for (const k in tips) if (f[k] != null && (worst === null || f[k] < f[worst])) worst = k;
  return f[worst] > 0.82 ? 'Great form. Do that again.' : tips[worst];
}

// A bowling delivery: press and hold with the arm hanging, swing back, swing through, let go of the button.
export class BowlSwing {
  constructor(q) { this.arc = new Arc(q); this.low = 0; this.log = []; this.fwd = false; }
  add(q, t) { const s = this.arc.read(q, t); this.log.push(s); if (this.log.length > 240) this.log.shift(); if (s.th < this.low) { this.low = s.th; this.tLow = t; } this.s = s; return s; }
  // Thumbs lift a little after the brain says so, hence the lead.
  release(t, lead = 0.035) {
    const L = this.log, at = t - lead; let i = L.length - 1; while (i > 1 && L[i].t > at) i--;
    if (i < 3) return null;
    const a = L[Math.max(0, i - 3)], b = L[i], c = L[Math.max(0, i - 1)], dt = b.t - a.t || 0.05;
    const speed = (b.th - a.th) / dt;
    if (this.low > -18) return { ok: false, why: 'No backswing. Swing your arm back first, then through.' };
    if (speed < 70) return { ok: false, why: 'Let go while your arm is still swinging forward.' };
    let wobble = 0; for (const s of L.slice(Math.max(0, i - 25), i + 1)) wobble = Math.max(wobble, Math.abs(s.off));
    const path = (b.path + c.path) / 2;
    let roll = 0, n = 0; for (const s of L.slice(Math.max(1, i - 4), i + 1)) { roll += s.roll; n++; }
    return { ok: true, speed, angle: b.th, back: -this.low, path, roll: -roll / n, wobble };   // roll > 0: hand turns anticlockwise from above
  }
}
export function bowlForm(r) {
  const band = (v, ok, bad) => clamp(1 - (Math.abs(v) - ok) / (bad - ok), 0, 1);
  const f = { release: band(r.angle - 10, 12, 50), line: band(r.path, 2.5, 20), swing: band(r.wobble, 8, 32), back: clamp((r.back - 15) / 40, 0, 1), power: r.speed / 450 };
  f.total = f.release * 0.35 + f.line * 0.35 + f.swing * 0.15 + f.back * 0.15; return f;
}
export function bowlTip(r, f) {
  const tips = {
    release: r.angle > 10 ? 'You let go late, so the ball was lofted. Release as your hand passes your ankle.' : 'You let go early, so the ball was dumped. Wait until your hand passes your ankle.',
    line: `Your arm swung ${r.path > 0 ? 'right' : 'left'} of the target. Swing straight at the pins.`,
    swing: 'Your arm wandered sideways. Keep it a straight pendulum close to your leg.',
    back: 'Short backswing. Let your arm swing back to about waist height.',
  };
  let worst = null; for (const k in tips) if (worst === null || f[k] < f[worst]) worst = k;
  return f[worst] > 0.8 ? 'Clean release. Do that again.' : tips[worst];
}

// Fly casting. Angles are measured from straight up: + is forward, - is behind. 10 o'clock = +35ish, 2 o'clock = -35ish.
export class FlyCast {
  constructor(q) {
    let t = rot(q, [0,0,-1]); if (Math.hypot(t[0], t[2]) < 0.35) t = rot(q, [0,-1,0]);
    this.t = unit([t[0], 0, t[2]]); this.r = cross(this.t, UP); this.line = 7; this.energy = 0; this.stroke = null; this.end = -9; this.last = null; this.dir = 0; this.casts = 0;
  }
  aim(q) { let t = rot(q, [0,0,-1]); if (Math.hypot(t[0], t[2]) < 0.35) t = rot(q, [0,-1,0]); this.t = unit([t[0], 0, t[2]]); this.r = cross(this.t, UP); }
  read(q, t) {
    const c = rot(q, [0,1,0]), a = Math.atan2(dot(c, this.t), c[1]) / D, side = Math.asin(clamp(dot(c, this.r), -1, 1)) / D;
    const p = this.last; const s = { t, a, side, rate: p && t > p.t ? wrap(a - p.a) / (t - p.t) : 0 }; this.last = s; return s;
  }
  // How long the line needs to straighten out: longer line, longer wait.
  ideal() { return 0.3 + this.line * 0.03; }
  add(q, t) {
    const s = this.read(q, t); let out = null; const k = this.stroke;
    if (!k) {
      if (Math.abs(s.rate) > 110) this.stroke = { dir: Math.sign(s.rate), t0: t, a0: s.a - s.rate / 60, peak: Math.abs(s.rate), tp: t, wait: t - this.end, side: s.side, sideMax: 0, samples: [Math.abs(s.rate)] };
      else if (this.energy > 0 && t - this.end > this.ideal() * 2.2 + 0.4) { this.energy = 0; this.line = 7; this.casts = 0; out = { type: 'collapse' }; }
    } else {
      const v = s.rate * k.dir; k.samples.push(v); k.sideMax = Math.max(k.sideMax, Math.abs(s.side - k.side));
      if (v > k.peak) { k.peak = v; k.tp = t; }
      if (v < k.peak * 0.25) {
        this.stroke = null; const arc = (s.a - k.a0) * k.dir;
        if (arc > 18 && k.peak > 150) out = this.judge(k, s, t, arc);
      }
    }
    return out;
  }
  judge(k, s, t, arc) {
    const band = (v, ok, bad) => clamp(1 - (Math.abs(v) - ok) / (bad - ok), 0, 1);
    const first = this.energy === 0, want = this.ideal();
    const f = { stop: band(t - k.tp, 0.085, 0.3), angle: k.dir > 0 ? band(s.a - 35, 18, 55) : band(s.a + 30, 18, 60), plane: band(k.sideMax, 14, 45),
      wait: first ? 1 : k.wait < want ? band(want - k.wait, 0.13, want * 0.95) : band(k.wait - want, 0.22, want * 1.6), power: clamp(k.peak / 420, 0, 1) };
    const q = (0.35*f.stop + 0.3*f.angle + 0.15*f.plane + 0.2*f.power) * (0.35 + 0.65*f.wait);
    this.energy = first ? q * 0.55 : clamp(this.energy * (0.35 + 0.35 * f.wait) + q * 0.5, 0, 1);
    this.line = clamp(7 + this.energy * 13, 7, 20); this.casts++; this.end = t;
    let tip = 'Nice tight loop.';
    const worst = Object.entries({ stop: f.stop, angle: f.angle, wait: f.wait, plane: f.plane }).sort((a, b) => a[1] - b[1])[0];
    if (worst[1] < 0.7) tip = { stop: 'Stop the rod sharply, like flicking paint off a brush.', plane: 'Keep the rod in one straight line, not a circle.',
      angle: k.dir > 0 ? (s.a > 35 ? 'You dropped the rod too low. Stop at 10 o\'clock.' : 'Drive a little further forward, to 10 o\'clock.') : (s.a < -30 ? 'Too far back. Stop at 2 o\'clock.' : 'Bring it back a little more, to 2 o\'clock.'),
      wait: k.wait < want ? 'Too quick. Wait for the line to straighten behind you.' : 'You waited too long and the line fell.' }[worst[0]];
    return { type: 'stroke', dir: k.dir, q, form: f, energy: this.energy, line: this.line, tip, peak: k.peak, casts: this.casts, wait: k.wait, want };
  }
  // Letting line go on the forward stop. Distance in metres and direction in degrees right of the set line.
  shoot(last, late) {
    const good = last && last.dir > 0, timing = good ? clamp(1 - Math.max(0, late - 0.12) / 0.6, 0, 1) : 0.15;
    const dist = 5 + (this.energy * 15 + (last ? last.q : 0) * 6) * (0.35 + 0.65 * timing);
    this.energy = 0; this.line = 7; this.casts = 0; return { dist, timing };
  }
}

// A flip. Works for a wrist flick in the hand and for a real toss onto something soft.
export class FlipRead {
  constructor() { this.reset(); }
  reset() { this.on = false; this.turn = [0,0,0]; this.peak = 0; this.air = 0; this.lift = 0; this.quiet = 0; this.t0 = 0; this.done = this.done || -9; }
  add(sensor, t, dt) {
    const w = sensor.w.map((v) => v / D), s = Math.hypot(...w);
    if (!this.on) {
      if (t - this.done < 0.6 || s < 170) return null;
      this.on = true; this.t0 = t; this.q0 = sensor.q; this.turn = [0,0,0]; this.peak = 0; this.air = 0; this.lift = 0; this.quiet = 0; this.axis = null;
    }
    for (let i = 0; i < 3; i++) this.turn[i] += w[i] * dt;
    if (s > this.peak) { this.peak = s; this.axis = unit(w); }
    if (sensor.g < 2.5) this.air += dt; else if (this.air < 0.12) { this.air = 0; this.lift = Math.max(this.lift, sensor.acc[1]); }
    this.quiet = s < Math.max(90, this.peak * 0.25) ? this.quiet + dt : 0;
    if (this.quiet > (this.air > 0.12 ? 0.12 : 0.045) || t - this.t0 > 1.6) {
      const r = { peak: this.peak, turn: Math.hypot(...this.turn), air: this.air > 0.12 ? this.air : 0, level: 1 - Math.abs(this.axis[1]), lift: this.lift };
      // bringing the phone back upright turns it the other way; that is not another flip
      const ax = rot(conj(this.q0), this.axis), back = this.way && dot(ax, this.way) < -0.5 && t - this.done < 3;
      this.on = false; if (back || r.turn < 35 || r.peak < 260) return null;
      this.done = t; this.way = ax; return r;
    }
    return null;
  }
}
