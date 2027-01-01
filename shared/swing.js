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

// Angles of the stick around its set-up position. The swing direction is not taken from which way the phone's
// screen faces (people grip it all sorts of ways): it is learned from the backswing, which is always the first move.
export class Arc {
  constructor(q, { commit = 18, up = false } = {}) {
    this.c0 = rot(q, [0,1,0]); this.f0 = rot(q, [0,0,-1]); this.commit = commit; this.up = up;
    this.t = null; this.th = 0; this.last = null; this.start = null; this.th0 = 0; this.best = 0; this.frozen = false;
  }
  moved(q) { return Math.acos(clamp(dot(rot(q, [0,1,0]), this.c0), -1, 1)) / D; }        // degrees from set-up
  anchor(q) { this.c0 = rot(q, [0,1,0]); this.f0 = rot(q, [0,0,-1]); this.forget(); this.start = null; }
  forget() { this.t = null; this.th = 0; this.last = null; this.best = 0; this.frozen = false; }
  // Which way is the target, if this point were the top of the back swing.
  aimFrom(c) { const k = dot(c, this.c0), b = [c[0] - (0.5 + 0.5 * k) * this.c0[0], 0, c[2] - (0.5 + 0.5 * k) * this.c0[2]]; return Math.hypot(b[0], b[2]) < 0.04 ? null : unit(b.map((v) => -v)); }
  learn(c) {
    const k = dot(c, this.c0), b = [c[0] - (0.5 + 0.5 * k) * this.c0[0], 0, c[2] - (0.5 + 0.5 * k) * this.c0[2]]; if (Math.hypot(b[0], b[2]) < 0.04) return;   // sideways from the set-up line, not from any lean in the grip
    this.t = unit(b.map((v) => -v)); this.r = cross(this.t, UP);                          // towards the target, and to its right
    this.d = this.up ? UP : unit(sub(this.c0, this.t.map((v) => v * dot(this.c0, this.t))));
    this.m = cross(this.d, this.t); this.th0 = this.th = Math.atan2(dot(this.c0, this.t), dot(this.c0, this.d)) / D;
    this.off0 = Math.asin(clamp(dot(this.c0, this.m), -1, 1)) / D;
    this.face0 = this.heading(this.f0);
  }
  heading(f) { return Math.atan2(dot(f, this.r), dot(f, this.t)) / D; }
  read(q, t) {
    const c = rot(q, [0,1,0]), f = rot(q, [0,0,-1]), moved = Math.acos(clamp(dot(c, this.c0), -1, 1)) / D;
    if (!this.t) {
      if (moved < 4 || this.start === null) this.start = t;
      if (moved >= this.commit) { this.learn(c); if (this.t) this.best = moved; }
      if (!this.t) return { t, q, c, th: 0, off: 0, face: 0, rate: 0, path: 0, roll: 0, moved };
    }
    // The further the back swing goes, the better it shows the direction, so keep learning until the downswing starts.
    // Coming back to the set-up position starts afresh: whichever way you go next is the back swing.
    let relearned = false;
    if (!this.frozen) {
      // Once there has been a real back swing its side is settled: swinging through, however far, never turns the game round.
      if (moved < 8) { if (this.best < 30) this.best = 0; }
      else if (moved >= this.commit && moved > this.best + 1 && moved < 60 && (this.best < 30 || (this.aimFrom(c) && dot(this.aimFrom(c), this.t || [0, 0, 0]) > 0))) { const had = this.t; this.learn(c); this.best = moved; relearned = had !== this.t; this.last = relearned ? null : this.last; }
    }
    const raw = Math.atan2(dot(c, this.t), dot(c, this.d)) / D;
    this.th += wrap(raw - this.th);                                    // keeps counting past 180
    const s = { t, q, c, th: this.th - this.th0, off: Math.asin(clamp(dot(c, this.m), -1, 1)) / D - this.off0, face: wrap(this.heading(f) - this.face0), rate: 0, path: 0, roll: 0, moved };
    const p = this.last;
    if (p && t > p.t) {
      const dt = t - p.t, v = sub(c, p.c);
      s.rate = (s.th - p.th) / dt; s.path = Math.atan2(dot(v, this.r), dot(v, this.t)) / D;
      let d = mul(q, conj(p.q)); if (d[3] < 0) d = d.map((n) => -n);
      s.roll = 2 * dot([d[0], d[1], d[2]], c) / dt / D;                // twist around the stick itself
    }
    s.relearned = relearned; this.last = s; return s;
  }
}
const mix = (a, b, k, key) => a[key] + (b[key] - a[key]) * k;
const mixAngle = (a, b, k, key) => wrap(a[key] + wrap(b[key] - a[key]) * k);

// Shows the phone as a club or arm hanging from the hand, all the time, with no tap needed. Returns degrees:
// negative is the back swing, positive the follow through.
export class Mirror {
  constructor() { this.arc = new Arc(axisAngle(0, 0, 1, 0), { commit: 6 }); this.arc.c0 = [0, -1, 0]; this.still = null; }
  read(q, t) {
    const c = rot(q, [0, 1, 0]);
    if (!this.still || dot(c, this.still.c) < Math.cos(3 * D)) this.still = { c, t };
    else if (t - this.still.t > 0.6 && c[1] < -0.8) this.arc.forget();            // resting at the bottom: start afresh
    this.arc.frozen = false; const keep = this.arc.best, s = this.arc.read(q, t); this.arc.best = Math.max(keep, this.arc.best);
    return this.arc.t ? s.th + this.arc.th0 : -s.moved;
  }
}

// The player taps, lowers the club or arm, and it is set up once the phone points down and holds still.
export class SetUp {
  constructor(down) { this.down = down; this.since = null; }
  ready(q, t, spin) {
    if (rot(q, [0, 1, 0])[1] > -this.down || spin > 45) { this.since = null; return false; }
    if (this.since === null) this.since = t; return t - this.since > 0.2;
  }
}

// A golf swing. Feed it samples after address; it reports the strike the moment the club is back at the ball,
// then the finish. The ball has gone by then, so the finish is coaching only, as in real golf.
export class GolfSwing {
  constructor(q, { putter = false } = {}) { this.arc = new Arc(q, { commit: putter ? 5 : 18 }); this.putter = putter; this.min = putter ? 4 : 35; this.reset(); }
  reset() { this.arc.frozen = false; this.state = 'ready'; this.low = 0; this.peak = 0; this.log = []; this.t0 = this.tTop = 0; this.prev = null; this.still = 0; }
  add(q, t) {
    let s = this.arc.read(q, t); const p = this.prev;
    // Back at the ball without a real backswing: forget the direction, so a waggle the wrong way never sticks.
    if (this.state === 'ready' && this.arc.t && s.moved < this.arc.commit * 0.4) { this.arc.forget(); s = this.arc.read(q, t); }
    // The hand settled somewhere new without swinging: that is the new set-up, not the start of a backswing.
    if (!this.rest || dot(s.c, this.rest.c) < Math.cos(2 * D)) this.rest = { c: s.c, at: t };
    else if (t - this.rest.at > 0.6 && s.moved > 3 && (this.state === 'ready' || (this.state === 'back' && -this.low < (this.putter ? 8 : 30)))) { this.arc.anchor(q); this.reset(); s = this.arc.read(q, t); this.rest = { c: s.c, at: t }; }
    this.prev = s; this.s = s;
    if (!p) return null;
    if (s.relearned && this.state === 'back') { this.low = s.th; this.tTop = t; return null; }         // a clearer back swing replaces what came before
    if (this.state === 'ready') {
      if (s.th < (this.putter ? -1.5 : -6)) { this.state = 'back'; this.t0 = this.arc.start ?? p.t; this.low = s.th; this.tTop = t; this.path = []; }
    } else if (this.state === 'back') {
      if (s.th < this.low) { this.low = s.th; this.tTop = t; }
      if (s.th > this.low + (this.putter ? 1 : 5) && s.rate > (this.putter ? 3 : 15)) {
        if (this.low > -this.min) { if (s.moved < this.arc.commit * 0.4) { this.reset(); this.arc.forget(); } return null; }           // a waggle, not a swing
        this.state = 'down'; this.arc.frozen = true; this.peak = 0; this.log = [p]; this.fastest = 0; this.on = { th: s.th, t };
      } else if (t - this.t0 > 6) this.reset();
    }
    if (this.state === 'down') {
      this.log.push(s);
      // Speed over at least 50 ms: phones deliver readings in clumps, and one short gap reads as a huge or a tiny speed.
      const v = this.windowed(s); if (v > this.fastest) { this.fastest = v; this.tPeak = s.t; }
      if (s.th > this.on.th + 2) this.on = { th: s.th, t };
      if (s.th < 0 && t - this.on.t > 0.8) { this.reset(); return { type: 'stopped' }; }
      if (p.th < 0 && s.th >= 0) return this.strike(p, s);
    } else if (this.state === 'through') {
      this.peakAfter = Math.max(this.peakAfter, s.rate); this.high = Math.max(this.high, s.th);
      if (t - this.hit.t > (this.putter ? 0.45 : 0.75)) { const r = { type: 'finish', through: this.high, late: this.peakAfter > this.hit.peak * 1.12 }; this.state = 'done'; return r; }
    }
    return null;
  }
  windowed(s) { const L = this.log; let i = L.length - 1; while (i > 0 && s.t - L[i].t < 0.05) i--; return s.t > L[i].t ? (s.th - L[i].th) / (s.t - L[i].t) : 0; }
  strike(p, s) {
    const k = clamp(-p.th / (s.th - p.th || 1), 0, 1), ti = p.t + (s.t - p.t) * k;
    const back = this.tTop - this.t0, down = ti - this.tTop;
    // Mostly the fastest part of the downswing, partly the speed at the ball, so easing off just before it is not ruinous.
    const at = Math.max(0, this.windowed(s)), top = Math.max(this.fastest, at), speed = 0.35 * at + 0.65 * top;
    this.hit = { type: 'strike', t: ti, speed, peak: top, back: -this.low, tBack: back, tDown: down, tempo: back / Math.max(0.05, down),
      face: mixAngle(p, s, k, 'face'), path: clamp(s.path, -90, 90), off: mix(p, s, k, 'off'), early: Math.max(0, ti - (this.tPeak || ti)) };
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

// A bowling delivery: arm hanging, swing back, swing through. The ball leaves the hand at the bottom by itself,
// or when the thumb lifts if the player would rather time it.
export class BowlSwing {
  constructor(q) { this.arc = new Arc(q); this.low = 0; this.log = []; }
  add(q, t) {
    let s = this.arc.read(q, t);
    if (this.arc.t && this.low > -28 && s.moved < 7) { this.arc.forget(); this.low = 0; this.log = []; s = this.arc.read(q, t); }
    if (s.relearned) { this.low = 0; this.log = []; }
    if (this.low <= -28 && s.th > this.low + 14) this.arc.frozen = true;
    this.log.push(s); if (this.log.length > 240) this.log.shift(); if (s.th < this.low) { this.low = s.th; this.tLow = t; } this.s = s; return s;
  }
  // True once the hand has come forward past the bottom of a real swing.
  passed() { const s = this.s; return !!s && this.low <= -28 && s.th >= 6 && s.rate > 60; }
  auto() { return this.release(this.s.t, 0); }
  // Thumbs lift a little after the brain says so, hence the lead.
  release(t, lead = 0.035) {
    const L = this.log, at = t - lead; let i = L.length - 1; while (i > 1 && L[i].t > at) i--;
    if (i < 3) return null;
    const a = L[Math.max(0, i - 3)], b = L[i], c = L[Math.max(0, i - 1)], dt = b.t - a.t || 0.05;
    const speed = (b.th - a.th) / dt;
    if (this.low > -18) return { ok: false, why: 'No backswing. Swing your arm back first, then through.' };
    if (speed < 60) return { ok: false, why: 'Let go while your arm is still swinging forward.' };
    let wobble = 0; for (const s of L.slice(Math.max(0, i - 25), i + 1)) wobble = Math.max(wobble, Math.abs(s.off));
    const path = (b.path + c.path) / 2;
    let roll = 0, n = 0; for (const s of L.slice(Math.max(1, i - 4), i + 1)) { roll += s.roll; n++; }
    // How far the wrist turned on the way through, which is what curves the ball.
    let j = i; while (j > 1 && L[j - 1].th > this.low + 10 && L[j - 1].t > this.tLow) j--;
    let twist = 0; for (let k = j; k <= i; k++) twist -= L[k].roll * (L[k].t - L[k - 1].t);
    // Where the arm went, measured against how the phone sat when you stood ready: 'head' is this throw, 'grip' the back swing.
    const f0 = [this.arc.f0[0], 0, this.arc.f0[2]]; let head = null, grip = null;
    if (Math.hypot(f0[0], f0[2]) > 0.3) {
      const ref = unit(f0), right = cross(ref, UP), angle = (v) => Math.atan2(dot(v, right), dot(v, ref)) / D;
      let h = i; while (h > 0 && b.t - L[h].t < 0.14) h--;
      head = angle(sub(b.c, L[h].c)); grip = angle(this.arc.t);
    }
    return { ok: true, speed, angle: b.th, back: -this.low, path: clamp(path, -60, 60), roll: -roll / n, twist, wobble, head, grip };   // roll, twist > 0: hand turns anticlockwise from above
  }
}
export function bowlForm(r) {
  const band = (v, ok, bad) => clamp(1 - (Math.abs(v) - ok) / (bad - ok), 0, 1);
  const f = { release: band(r.angle - 10, 12, 50), line: band(r.path, 6, 35), swing: band(r.wobble, 8, 32), back: clamp((r.back - 15) / 40, 0, 1), power: r.speed / 450 };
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

// Fly casting, made simple: swing the phone back, then forward. The harder the forward swing, the further the fly
// goes; a short pause at the back adds a little more and lands it softly. A swing that drifts sideways lands sideways.
export class CastSwing {
  constructor(q) { this.arc = new Arc(q, { commit: 18, up: true }); this.phase = 'ready'; this.low = 0; this.high = 0; this.best = null; this.peak = 0; this.hist = []; }
  add(q, t) {
    let s = this.arc.read(q, t);
    if (this.arc.t && this.phase === 'ready' && s.moved < 7) { this.arc.forget(); s = this.arc.read(q, t); }
    if (s.relearned && this.phase === 'back') { this.low = s.th; this.tLow = t; }
    this.s = s; this.now = t; this.hist.push({ t, th: s.th }); while (this.hist.length > 2 && t - this.hist[1].t > 0.1) this.hist.shift();
    if (this.phase === 'ready' || this.phase === 'back') {
      if (s.th < -28) { this.phase = 'back'; if (s.th < this.low) { this.low = s.th; this.tLow = t; } }
      if (this.phase === 'back' && s.th > this.low + 15 && s.rate > 120) { this.phase = 'forward'; this.arc.frozen = true; this.peak = 0; this.path = 0; this.pause = t - this.tLow; this.high = s.th; }
    }
    if (this.phase === 'forward') {
      // Speed over at least 60 ms. Phones deliver readings in clumps, and one short gap would look like a huge flick.
      let old = this.hist[0]; for (const h of this.hist) if (t - h.t >= 0.06) old = h; const v = (s.th - old.th) / Math.max(0.06, t - old.t);
      if (v > this.peak) { this.peak = v; this.path = s.path; }
      this.high = Math.max(this.high, s.th);
      if (s.rate < this.peak * 0.3 || s.rate < 40) {
        // Only a real flick casts by itself. Anything gentler is waving the rod about, unless the button lifts straight after.
        const flick = this.peak >= 320 && this.high - this.low >= 60, r = this.shot(); this.arc.frozen = false; this.phase = 'ready'; this.low = 0; this.tDone = t; if (r && flick) return r;
      }
    }
    return null;
  }
  // Where the rod is, 1:1 with the phone: a = degrees forward of upright (negative is behind), s = degrees to the right.
  rod() {
    const s = this.s; if (!s) return { a: 0, s: 0 };
    if (this.arc.t) return { a: s.th + this.arc.th0, s: s.off + this.arc.off0 };
    return { a: -Math.acos(clamp(s.c[1], -1, 1)) / D, s: 0 };       // the first movement is always the back swing
  }
  // The cast as it stands right now: the finished stroke, or the one in progress when the button lifts.
  shot() {
    if (this.peak < 160) return null;
    const power = clamp((this.peak - 130) / 1250, 0, 1), pause = this.pause || 0;
    const waited = clamp(1 - Math.abs(pause - 0.45) / 0.9, 0, 1), back = clamp((-this.low - 25) / 70, 0, 1);
    // 120 m takes a very fast flick, a full back swing and a short pause at the back, all at once
    const dist = clamp(8 + 112 * Math.pow(power, 1.1) * (0.72 + 0.18 * back + 0.1 * waited), 8, 120);
    const p = Math.abs(this.path) < 90 ? this.path : 0, dir = clamp(Math.sign(p) * Math.max(0, Math.abs(p) - 5) * 1.2, -35, 35) * D;
    const tip = power < 0.4 ? 'Flick forward faster to reach further.' : back < 0.5 ? 'Take it further back first.' : waited < 0.4 && pause < 0.45 ? 'A short pause at the back adds a little more.' : 'Lovely cast.';
    this.best = { dist, dir, neat: clamp(0.6 + waited * 0.4, 0, 1), power, waited, back, tip };
    return this.best;
  }
  // the button lifted: cast the stroke in progress, or one that ended a moment ago, and nothing older than that
  finish() { if (this.phase === 'forward') return this.shot(); return this.best && this.now - this.tDone < 0.5 ? this.best : null; }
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
