// Table tennis rules, ball flight and swing judging. No drawing or networking in here.
import { rot } from './pose.js';
export const TABLE = { L: 1.5, W: 0.88, H: 0.76, NET: 0.1525, R: 0.02 };   // a bit bigger than a real table: more ground to cover
const { L, W, H, NET, R } = TABLE;
export const PLANE = L + 0.24;                 // where each player meets the ball
const G = 7;                                   // a little under real gravity: gives people time to react
const SWING = 1.3, FULL = 6.5;                 // bat speed (m/s) that counts as a swing / as full power
const REST = 0.25;                              // a player's bat stays at this height above the table
const METRES_PER_RADIAN = 1.05;                  // how far the bat slides when the phone turns or leans
const QUIET = 0.22;                             // seconds without a forward stroke before another one counts
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const newPlayer = () => ({ q: [0,0,0,1], v: [0,0,0], lag: 0.04, armed: true, lastFast: -9, peak: 0, started: 0, swungAt: -9, locked: false, swing: null,
  x: 0, y: H + 0.25, z: PLANE, tta: null, ai: false, said: false });

export class Game {
  constructor(emit = () => {}, random = Math.random) {
    this.emit = emit; this.random = random; this.pro = false;
    this.p = [newPlayer(), newPlayer()];
    this.time = 0; this.score = [0, 0]; this.phase = 'lobby'; this.first = 0; this.server = 0; this.wait = 0; this.rally = 0;
    this.ball = { p: [0, H + 0.4, 0], v: [0,0,0], g: G, spin: 0, live: false };
    this.hist = []; this.pending = null;       // for a far-off player: where the ball has been, and a point not yet given
  }
  start(ai = [false, false]) {
    this.p.forEach((p, i) => { p.ai = ai[i]; p.swing = null; });
    this.score = [0, 0]; this.server = this.first; this.first = 1 - this.first;
    this.setupServe();
  }
  setupServe() {
    this.phase = 'serve'; this.wait = 0.7; this.rally = 0; this.hist = []; this.pending = null; this.ball.live = false; this.ball.spin = 0; this.ball.g = G;
    this.p.forEach(p => { p.swing = null; p.tta = null; p.locked = false; });
    this.emit('serve', { player: this.server });
  }
  // A new reading from player i's phone.
  input(i, q, v, lag) {
    const p = this.p[i]; p.q = q; p.v = v; if (lag != null) p.lag = lag;
    // Only strokes towards the table count, so drawing the phone back is free.
    const speed = v[2] < -0.3 ? Math.max(-v[2], Math.hypot(...v) * 0.4) : 0;
    if (speed >= SWING * 0.6) p.lastFast = this.time;
    if (p.started) {
      if (speed > p.peak) { p.peak = speed; p.peakV = v; p.peakQ = q; }
      if (speed < p.peak * 0.9 || this.time - p.started > 0.055) {
        p.swing = { t: this.time, speed: p.peak, v: p.peakV, q: p.peakQ, batX: p.x };
        p.started = 0; p.swungAt = this.time;
        this.emit('swing', { player: i, speed: p.peak });
      }
    } else if (p.armed && speed > SWING) {
      p.armed = false; p.started = this.time; p.peak = speed; p.peakV = v; p.peakQ = q;
    } else if (!p.armed && this.time - p.lastFast > QUIET) p.armed = true;     // shaking never goes quiet
  }
  step(dt) {
    dt = Math.min(dt, 0.1);
    const frame = dt;
    while (dt > 1e-6) { const h = Math.min(dt, 1/240); this.tick(h); dt -= h; }
    this.placeBats(frame);
  }
  tick(h) {
    this.time += h;
    const b = this.ball;
    if (this.phase === 'lobby' || this.phase === 'over') return;
    this.wait -= h;
    if (this.phase === 'serve') {
      const s = this.server ? -1 : 1, p = this.p[this.server];
      b.p = [(p.ai ? 0.22 : p.x) * s, H + 0.34 + Math.sin(this.time * 3) * 0.015, (PLANE - 0.02) * s];
      if (this.wait > 0) p.swing = null;
      else if (p.ai) { if (this.wait < -0.7) this.serve({ speed: 2 + this.random() * 2, q: aiQ(this.random() - 0.5), v: [0, 0.5, -2] }); }
      else if (p.swing) this.serve(p.swing);
      return;
    }
    this.fly(h);
    if (this.phase === 'rally') {
      const b = this.ball; this.hist.push({ t: this.time, p: [...b.p], v: [...b.v], g: b.g, bounces: b.bounces, serving: !!b.serveTo });
      while (this.hist.length && this.time - this.hist[0].t > 2) this.hist.shift();
      this.tryHit();
    }
    if (this.phase === 'rally' && this.pending && this.time >= this.pending.t) { const { winner, why } = this.pending; this.pending = null; this.point(winner, why, true); }
    if (this.phase === 'point' && this.wait <= 0) {
      const [a, c] = this.score;
      if (Math.max(a, c) >= 11 && Math.abs(a - c) >= 2) {
        this.phase = 'over'; b.live = false; this.emit('over', { winner: a > c ? 0 : 1 });
      } else {
        const n = a + c, opener = 1 - this.first;
        this.server = (a >= 10 && c >= 10 ? n : Math.floor(n / 2)) % 2 ? 1 - opener : opener;
        this.setupServe();
      }
    }
  }
  fly(h) {
    const b = this.ball, [x0, y0, z0] = b.p, a = -b.g;
    b.p = [x0 + b.v[0]*h, y0 + b.v[1]*h + a*h*h/2, z0 + b.v[2]*h];
    b.v[1] += a * h;
    const [x, y, z] = b.p;
    if (z0 * z < 0 && y < H + NET + R && y > H && Math.abs(x) < W + 0.1) {      // net
      b.p[2] = z0 > 0 ? R : -R; b.v = [b.v[0]*0.2, b.v[1]*0.3, -b.v[2]*0.08]; b.g = G;
      if (this.phase === 'rally') { b.net = true; this.emit('net', {}); }
    }
    if (y <= H + R && y0 > H + R && b.v[1] < 0 && Math.abs(x) <= W + R && Math.abs(b.p[2]) <= L + R) this.bounce();
    if (y < R && b.v[1] < 0) { b.p[1] = R; b.v = [b.v[0]*0.6, -b.v[1]*0.6, b.v[2]*0.6]; b.g = G; this.dead(); }
    else if (Math.abs(b.p[2]) > 5 || Math.abs(x) > 4) this.dead();
  }
  bounce() {
    const b = this.ball, side = b.p[2] > 0 ? 0 : 1;
    b.p[1] = H + R; this.emit('bounce', { x: b.p[0], z: b.p[2] });
    if (b.serveTo && this.phase === 'rally') {               // the serve's first bounce, on the server's own half
      b.v = launch(b.p, b.serveTo.to, b.serveTo.T, b.g); b.serveTo = null; return;
    }
    b.v = [b.v[0]*0.96, -b.v[1]*0.86, b.v[2] * (1 + clamp(b.spin, -1, 1) * 0.12)]; b.g = G;
    if (this.phase !== 'rally') return;
    if (side === b.by) return this.point(1 - b.by, b.net ? 'net' : 'short');
    if (++b.bounces > 1) this.point(b.by, 'missed');
  }
  dead() {
    if (this.phase !== 'rally') return;
    const b = this.ball;
    if (b.bounces) this.point(b.by, 'missed'); else this.point(1 - b.by, b.net ? 'net' : 'out');
  }
  point(winner, why, sure) {
    // A far-off receiver's swing is still on its way, so wait for it before calling a miss.
    const p = this.p[1 - winner];
    if (!sure && why === 'missed' && p.delay && !p.ai && !p.locked && 1 - winner !== this.ball.by) {
      if (!this.pending) this.pending = { t: this.time + p.delay + 0.15, winner, why };
      return;
    }
    if (this.pending && !sure) return;
    this.score[winner]++; this.phase = 'point'; this.wait = 1.7;
    this.emit('point', { winner, why, rally: this.rally, score: [...this.score] });
  }
  // Seconds until the ball reaches player i (negative once it has gone past), or null if it isn't coming.
  arrival(i) {
    const b = this.ball, s = i ? -1 : 1;
    if (this.phase !== 'rally' || b.by === i || b.net || b.v[2]*s <= 0.1) return null;
    if (b.serveTo) return 9;
    return (PLANE - b.p[2]*s) / (b.v[2]*s);
  }
  tryHit() {
    const i = 1 - this.ball.by, p = this.p[i], tta = this.arrival(i);
    if (p.delay && !p.ai) return this.lateHit(i);
    if (tta == null) return;
    if (p.ai) {
      if (this.ball.bounces && tta < 0.01 && !this.ball.judged) {
        this.ball.judged = true;
        const chance = 0.95 - this.ball.power * 0.22 - Math.abs(this.ball.p[0]) * 0.12;
        if (this.random() < chance) this.hit(i, { speed: 1.6 + this.random()*2.6, q: aiQ((this.random()-0.5)*1.1), v: [0, 0.6, -2] }, 0.3 + this.random()*0.7, 0);
      }
      return;
    }
    if (p.locked || !p.swing) return;
    // Fast shots and long rallies leave a smaller window, so every point ends eventually.
    const squeeze = Math.max(0.45, 1 - this.ball.power*0.18 - Math.max(0, this.rally - 6)*0.02);
    const early = (this.pro ? 0.24 : 0.34) * squeeze, late = (this.pro ? -0.14 : -0.2) * squeeze - p.lag;   // a slow connection delivers swings late
    // One swing per ball: swing too soon and that ball is gone, so waving the phone about doesn't work.
    const miss = why => { p.swing = null; p.locked = true; this.emit('whiff', { player: i, why }); };
    if (tta > early + 0.1 && this.time - p.swing.t < 0.05) return miss('early');   // judged when the swing is made
    if (!this.ball.bounces) return;                          // hold the swing until the ball has bounced
    if (tta < late) return miss('late');
    // A good swing is held until the ball reaches the bat, so the ball never turns round in mid-air.
    // A short ball that would drop before getting there is taken where it is.
    const b = this.ball, dropping = b.v[1] < 0 && b.p[1] < H + 0.07;
    if (tta > 0.015 && !dropping) return;
    const at = this.predict(i), gap = (at && tta > 0 ? at.x : b.p[0]*(i ? -1 : 1)) - p.swing.batX;   // ball relative to the bat
    if (Math.abs(gap) > (this.pro ? 0.17 : 0.25)) return miss('reach');
    p.swing.gap = gap;
    const off = tta + p.lag + (this.time - p.swing.t);       // what the player meant, before sensor and radio delay
    const mid = 0.09;
    this.hit(i, p.swing, clamp(1 - Math.abs(off - mid) / 0.3, 0, 1), off - mid);
    p.swing = null;
  }
  // The same judgement for a far-off player, made against the ball as it was on their screen when they swung.
  lateHit(i) {
    const p = this.p[i], b = this.ball, s = i ? -1 : 1;
    if (p.locked || !p.swing || b.net || !this.hist.length) return;
    const seen = p.swing.t - p.delay, tta = (h) => (!h.serving && h.v[2]*s > 0.1 ? (PLANE - h.p[2]*s) / (h.v[2]*s) : 9);
    let k = this.hist.length - 1; while (k > 0 && this.hist[k].t > seen) k--;
    const squeeze = Math.max(0.45, 1 - b.power*0.18 - Math.max(0, this.rally - 6)*0.02);
    const early = (this.pro ? 0.24 : 0.34) * squeeze, late = (this.pro ? -0.14 : -0.2) * squeeze;
    const miss = why => { p.swing = null; p.locked = true; this.emit('whiff', { player: i, why }); };
    const when = tta(this.hist[k]);
    if (when > early + 0.1) return miss('early');
    if (when < late) return miss('late');
    // the moment the ball met their bat, which by now is usually in the past
    const h = this.hist.slice(k).find((h) => h.bounces && (tta(h) <= 0.015 || (h.v[1] < 0 && h.p[1] < H + 0.07)));
    if (!h) return;
    const gap = h.p[0]*s - p.swing.batX;
    if (Math.abs(gap) > (this.pro ? 0.17 : 0.25)) return miss('reach');
    Object.assign(b, { p: [...h.p], v: [...h.v], g: h.g, bounces: h.bounces });
    p.swing.gap = gap;
    const off = when + 0.04, mid = 0.09;
    this.pending = null; this.hist = [];
    this.hit(i, p.swing, clamp(1 - Math.abs(off - mid) / 0.3, 0, 1), off - mid);
    p.swing = null;
  }
  // Which way the bat faces: angles in radians, right and up positive.
  face(q) {
    let n = rot(q, [0,0,-1]); if (n[2] > 0) n = n.map(c => -c);
    return { yaw: Math.atan2(n[0], Math.max(0.35, -n[2])), pitch: Math.asin(clamp(n[1], -1, 1)) };
  }
  shape(sw) {
    const f = this.face(sw.q), power = clamp((sw.speed - SWING) / (FULL - SWING), 0, 1), m = Math.max(1, Math.hypot(...sw.v));
    return { power, pitch: f.pitch, spin: clamp(sw.v[1] / m, -1, 1),
      // Sideways follow-through and where the ball met the bat steer the shot; the computer just turns its bat.
      aim: sw.gap == null ? f.yaw * 0.95 : clamp(sw.v[0] / m, -1, 1) * 0.5 + sw.gap * 1.6 };
  }
  hit(i, sw, quality, off) {
    const b = this.ball, s = i ? -1 : 1, k = this.shape(sw), pro = this.pro && !this.p[i].ai;
    const power = k.power * lerp(0.45, 1, quality);
    this.rally++;
    const lim = W - (pro ? 0.04 : 0.16), scatter = (this.random() - 0.5) * 1.1;   // the other player has to move for it
    const to = [clamp(k.aim + scatter, -lim, lim), H + R, -clamp(0.88 + power*0.35 + k.pitch*0.27, 0.5, pro ? 1.65 : 1.32)];
    const from = [b.p[0]*s, b.p[1], b.p[2]*s];
    let T = lerp(0.8, 0.44, power) * Math.max(0.74, 1 - this.rally * 0.012) * (b.p[1] > H + 0.42 ? 0.92 : 1);
    if (quality < 0.35) T *= 1.12;                           // mistimed: a slow, high ball the other player can attack
    const g = G * (1 + k.spin * 0.3);
    for (let n = 0; n < 40; n++, T *= 1.03) {
      const v = launch(from, to, T, g), t = -from[2] / v[2];
      if (from[1] + v[1]*t - g*t*t/2 > H + NET + R + 0.035) break;
    }
    const v = launch(from, to, T, g);
    if (pro) {                                               // a badly tilted face sends it into the net or long
      const tilt = k.pitch + k.spin * 0.25, over = Math.sign(tilt) * Math.max(0, Math.abs(tilt) - 0.45);
      v[1] += over * 1.9;
    }
    Object.assign(b, { p: [...b.p], v: [v[0]*s, v[1], v[2]*s], g, spin: k.spin, by: i, bounces: 0, net: false, judged: false, power, live: true });
    this.p[1 - i].locked = false; this.p[1 - i].swing = null;
    this.emit('hit', { player: i, power, quality, off, spin: k.spin, x: b.p[0], y: b.p[1], z: b.p[2] });
  }
  serve(sw) {
    const i = this.server, s = i ? -1 : 1, b = this.ball, k = this.shape(sw), x = b.p[0]*s;
    const land = [clamp(k.aim + (this.random() - 0.5) * 0.9, -0.65, 0.65) * s, H + R, -(0.82 + k.power*0.33) * s];
    const own = [lerp(b.p[0], land[0], 0.35), H + R, 0.8 * s], T1 = lerp(0.3, 0.24, k.power);
    this.p[1 - i].locked = false; this.p[1 - i].swing = null;
    Object.assign(b, { v: launch(b.p, own, T1, G), g: G, spin: 0, by: i, bounces: 0, net: false, judged: false, power: k.power * 0.6, live: true,
      serveTo: { to: land, T: lerp(0.74, 0.56, k.power) } });
    this.phase = 'rally'; this.rally = 1; this.p[i].swing = null;
    this.emit('hit', { player: i, power: k.power, quality: 1, off: 0, spin: 0, serve: true, x, y: b.p[1], z: b.p[2] });
  }
  // Where the ball will be when it reaches player i, in that player's own frame.
  predict(i) {
    const tta = this.arrival(i); if (tta == null || tta > 5 || tta < -0.3) return null;
    const b = this.ball, s = i ? -1 : 1; let [x, y, z] = b.p, [vx, vy, vz] = b.v, g = b.g, n = b.bounces, t = 0;
    if (tta <= 0) return { x: x*s, y, z: z*s, t: tta, good: n > 0 };
    while (z*s < PLANE && t < 2) {
      const h = 1/120; t += h; x += vx*h; y += vy*h - g*h*h/2; z += vz*h; vy -= g*h;
      if (y < H + R && vy < 0 && Math.abs(x) <= W + R && z*s > 0 && z*s <= L + R) { y = H + R; n++; vx *= 0.96; vy *= -0.86; vz *= 1 + clamp(b.spin, -1, 1)*0.12; g = G; }
    }
    return { x: x*s, y, z: PLANE, t, good: n === 1 };
  }
  // Where the phone is pointing or leaning, as a left-right bat position. null if it can't be told.
  steer(q) {
    // The side edge of the phone stays put when it tips forward in a stroke, unlike the way its back points.
    const side = rot(q, [1,0,0]), tip = rot(q, [0,1,0]);
    if (Math.hypot(side[0], side[2]) < 0.4) return null;
    return clamp((Math.atan2(side[2], side[0]) + Math.asin(clamp(tip[0], -1, 1))) * METRES_PER_RADIAN, -W - 0.15, W + 0.15);
  }
  // A player's bat moves only when their phone does. The computer's bat goes to the ball by itself.
  placeBats(dt = 1/60) {
    const ease = perFrame => 1 - (1 - perFrame) ** (dt * 60);   // same speed on a slow or fast screen
    this.p.forEach((p, i) => {
      const near = this.predict(i);
      p.next = near && near.good ? near : null; p.tta = near ? near.t : null;
      if (p.ai) {
        const serving = this.phase === 'serve' && this.server === i;
        const x = p.next ? p.next.x : serving ? 0.22 : 0.12, y = p.next ? clamp(p.next.y, H + 0.05, H + 0.75) : H + REST;
        const k = ease(near && near.t < 0.25 ? 0.4 : 0.14);
        p.x += (x - p.x)*k; p.y += (y - p.y)*k; p.z += (PLANE - p.z)*k;
        return;
      }
      // Hold still during a stroke, so that swinging doesn't drag the bat off the ball.
      const x = p.started || this.time - p.swungAt < 0.2 ? null : this.steer(p.q);
      if (x != null) p.x += (x - p.x) * ease(0.22);
      p.y = H + REST;
      p.z += (PLANE + clamp(p.v[2]*0.05, -0.3, 0.2) - p.z) * ease(0.3);
    });
  }
}
// Velocity that takes the ball from a to b in T seconds.
export function launch(a, b, T, g) { return [(b[0]-a[0])/T, (b[1]-a[1])/T + g*T/2, (b[2]-a[2])/T]; }
// The computer's bat pose, turned by `yaw` (positive aims right).
export function aiQ(yaw) { return [0, Math.sin(-yaw/2), 0, Math.cos(yaw/2)]; }
