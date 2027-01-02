// The river's rules: fish that live in the water, how they come to a fly, the fight, stones and Old Moses. No drawing, so it can be tested on its own.
// x is along the bank, d is distance out from it (metres). Weights in pounds.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const KINDS = [                                  // the further out, the bigger the fish
  { name: 'Brook trout', lb: [0.6, 2], d: [6, 35], n: 17, pull: 0.5 },
  { name: 'Rainbow trout', lb: [2, 4.5], d: [35, 60], n: 12, pull: 0.72 },
  { name: 'Brown trout', lb: [4.5, 8], d: [60, 90], n: 11, pull: 0.92 },
  { name: 'Salmon', lb: [8, 14], d: [90, 120], n: 10, pull: 1.12 },
];
export const FAR = 120, SEE = 11;
export const chance = (dist) => 0.65 + 0.27 * clamp(dist / FAR, 0, 1);     // how keen a fish is: a long cast is a little keener
export const ROUND = 180, RISE = 45, STILL = 28;                           // STILL: rod movement (degrees a second) that frightens a close fish
export class River {
  constructor(width, emit, random = Math.random) {
    this.w = width; this.emit = emit; this.r = random; this.t = 0; this.fish = []; this.anglers = new Map(); this.moses = null; this.next = 38; this.id = 1;
    for (const k of KINDS) for (let i = 0; i < k.n; i++) this.add_fish(k, ((i + 0.2 + this.r() * 0.6) / k.n - 0.5) * width);
  }
  get left() { return ROUND - this.t; } get rise() { return this.left < RISE; }
  add_fish(k, hx, from) {
    const hd = k.d[0] + this.r() * (k.d[1] - k.d[0]), x = from === undefined ? hx + (this.r() - 0.5) * 4 : from;
    const f = { id: this.id++, kind: k, lb: k.lb[0] + this.r() * (k.lb[1] - k.lb[0]), home: [clamp(hx, -this.w / 2, this.w / 2), hd], x, d: hd + (this.r() - 0.5) * 3, h: this.r() * 6.3, v: 0, beat: this.r() * 6.3, state: 'cruise', wait: 0, t: 0, stamina: 1, tx: x, td: hd, by: null, shy: 0 };
    this.wander(f); this.fish.push(f); return f;
  }
  // Each fish keeps to its own patch of river.
  wander(f) { const hold = this.r() < 0.35; f.tx = hold ? f.x : clamp(f.home[0] + (this.r() - 0.5) * 9, -this.w / 2, this.w / 2); f.td = hold ? f.d : clamp(f.home[1] + (this.r() - 0.5) * 7, 4, FAR); f.wait = 2 + this.r() * 4; }
  add(s, x) { this.anglers.set(s, { s, x, state: 'cast', fly: null, fish: null, lb: 0, caught: 0, big: 0, stones: 0, rod: 0, side: 0, reel: 0, tension: 0, cue: '', motion: 0, rush: 0, ok: false, dir: 1, soak: 0, dist: 0, len: 0 }); }
  // The fly lands. A poor delivery splashes down and scares whatever is near.
  land(s, dist, dir, neat) {
    const a = this.anglers.get(s); if (!a || a.state === 'fight') return null; this.pickUp(s);
    const x = a.x + Math.sin(dir) * dist, d = Math.max(3, Math.cos(dir) * dist); a.fly = { x, d }; a.state = 'drift'; a.soak = 0; a.dist = dist; a.motion = a.rush = 0; a.trail = [];
    if (neat < 0.45) for (const f of this.fish) if (f.state === 'cruise' && Math.hypot(f.x - x, f.d - d) < 4) this.scare(f, x, d);
    return a.fly;
  }
  scare(f, x, d) {
    const away = Math.atan2(f.x - x || this.r() - 0.5, f.d - d || 1); f.state = 'flee'; f.by = null; f.t = 2.2; f.shy = 4;
    f.tx = clamp(f.x + Math.sin(away) * 9, -this.w / 2, this.w / 2); f.td = clamp(f.d + Math.cos(away) * 9, 4, FAR);
  }
  pickUp(s) { const a = this.anglers.get(s); if (!a || a.state === 'fight') return; for (const f of this.fish) if (f.by === s) { f.by = null; f.state = 'cruise'; this.wander(f); } a.fly = null; a.fish = null; a.state = 'cast'; }
  strike(s) {
    const a = this.anglers.get(s); if (!a || a.state !== 'drift') return; const f = this.fish.find((q) => q.by === s);
    if (!f) return;
    if (f.state !== 'bite') { if (f.state !== 'approach') { this.scare(f, a.fly.x, a.fly.d); this.emit('early', a); } return; }
    f.state = 'fight'; a.state = 'fight'; a.fish = f; a.tension = 0.45; a.over = a.slack = 0; a.moves = f.old ? 4 : f.lb > 4.5 ? 3 : 2; /* runs and jumps left in it */ a.reel = 0; a.len = Math.hypot(f.x - a.x, f.d); a.age = 0; a.cue = '';
    this.emit('hooked', a, f); this.act(a, 'rest', 2.2);
  }
  stone(s) {
    const a = this.anglers.get(s); if (!a || a.stones < 1) return; const foes = [...this.anglers.values()].filter((b) => b !== a && b.state !== 'cast'); if (!foes.length) return this.emit('nostone', a);
    const b = foes.sort((p, q) => (q.state === 'fight') - (p.state === 'fight') || q.lb - p.lb)[0]; a.stones--;
    if (b.state === 'fight') { b.fish.stamina = Math.min(1, b.fish.stamina + 0.25); b.tension = Math.min(0.85, b.tension + 0.2); this.act(b, 'run', 2.6); } else for (const f of this.fish) if (f.state !== 'fight' && Math.hypot(f.x - b.fly.x, f.d - b.fly.d) < 7) this.scare(f, b.fly.x, b.fly.d);
    this.emit('stone', a, b);
  }
  step(dt) {
    this.t += dt;
    if (!this.moses && this.t > this.next && this.left > 25) {      // Old Moses swims in from upstream, so you see him coming
      const k = { name: 'Old Moses', lb: [22, 22], d: [55, 85], n: 0, pull: 1.3 }; this.moses = this.add_fish(k, 0, -this.w / 2 - 4); this.moses.old = true; this.moses.stamina = this.tired ?? 1; this.moses.tx = 0; this.moses.td = this.moses.home[1]; this.moses.wait = 30; this.gone = this.t + 75; this.emit('moses', null, this.moses);
    }
    if (this.moses && this.moses.state === 'cruise' && this.t > this.gone) { this.moses.tx = this.w / 2 + 6; this.moses.wait = 9; if (this.moses.x > this.w / 2) { this.tired = this.moses.stamina; this.fish.splice(this.fish.indexOf(this.moses), 1); this.moses = null; this.next = this.t + 25; } }
    for (const a of this.anglers.values()) if (a.state === 'drift') this.drift(a, dt);
    for (const f of this.fish) this.swim(f, dt);
    for (const a of this.anglers.values()) if (a.state === 'fight') this.fight(a, dt);
  }
  // Fish turn like fish: a limited rate, a burst of the tail, then a glide.
  steer(f, dt, speed, turn = 2.6) {
    const dx = f.tx - f.x, dd = f.td - f.d, l = Math.hypot(dx, dd);
    let want = 0; if (l > 0.15) { const h = Math.atan2(dx, dd), e = Math.atan2(Math.sin(h - f.h), Math.cos(h - f.h)); f.h += clamp(e, -turn * dt, turn * dt); want = speed * clamp(l / 1.5, 0.25, 1) * Math.max(0.15, Math.cos(e)); }
    f.beat += dt * (1.2 + want); want *= 0.75 + 0.5 * Math.max(0, Math.sin(f.beat * 2)); f.v += (want - f.v) * Math.min(1, dt * 4);
    f.x += Math.sin(f.h) * f.v * dt; f.d = Math.max(2.5, f.d + Math.cos(f.h) * f.v * dt); return l;
  }
  swim(f, dt) {
    if (f.state === 'fight') return; f.shy -= dt;
    const a = f.by === null ? null : this.anglers.get(f.by), fly = a && a.fly;
    if (f.by !== null && !fly) { f.by = null; f.state = 'cruise'; this.wander(f); }
    if (!fly) {
      if (f.state === 'flee') { this.steer(f, dt, 5, 7); if ((f.t -= dt) < 0) { f.state = 'cruise'; this.wander(f); } return; }
      this.steer(f, dt, f.old ? 1.3 : 0.8); if ((f.wait -= dt) < 0 && !(f.old && this.t > this.gone)) this.wander(f); return;
    }
    const gap = Math.hypot(f.x - fly.x, f.d - fly.d);
    if (f.state === 'approach') { f.tx = fly.x; f.td = fly.d; this.steer(f, dt, gap > 4 ? 2.6 : 1, 3.4); if (gap < 1.5) { f.state = 'inspect'; f.t = 1 + this.r() * 1.6; f.side = this.r() < 0.5 ? -1 : 1; f.nibbles = this.r() < 0.6 ? 1 : 0; } }
    else if (f.state === 'inspect') {                      // circles the fly, looking it over
      const around = Math.atan2(f.x - fly.x, f.d - fly.d) + f.side * 0.9; f.tx = fly.x + Math.sin(around) * 1.2; f.td = fly.d + Math.cos(around) * 1.2; this.steer(f, dt, 1.1, 5); if ((f.t -= dt) < 0) { f.state = 'nibble'; f.t = 3; } }
    else if (f.state === 'nibble') {                       // darts in; the first touch may only be a taste
      f.tx = fly.x; f.td = fly.d; this.steer(f, dt, 2.4, 8); f.t -= dt;
      if (gap < 0.45 || f.t < 0) { if (f.nibbles-- > 0) { f.state = 'inspect'; f.t = 0.7 + this.r() * 1.2; this.emit('nibble', a, f); } else { f.state = 'bite'; f.t = 1.9; this.emit('bite', a, f); } } }
    else if (f.state === 'bite') { f.x += (fly.x - f.x) * Math.min(1, dt * 6); f.d += (fly.d - f.d) * Math.min(1, dt * 6); if ((f.t -= dt) <= 0) { this.scare(f, a.x, 0); this.emit('missed', a, f); } }
  }
  drift(a, dt) {
    a.soak += dt; a.fly.x += dt * 0.15;                                                   // the current carries it downstream
    // Moving the rod drags the fly: sideways swings it, drawing the rod back pulls it in.
    // Measured over a quarter of a second, so the small shake of a held phone does not count.
    const T = a.trail || (a.trail = []), [pa, ps] = T.length ? T[T.length - 1] : [a.rod, a.side], da = a.rod - pa, ds = a.side - ps;
    T.push([a.rod, a.side, this.t]); while (T.length > 2 && this.t - T[1][2] > 0.25) T.shift();
    a.fly.x += clamp(ds, -20, 20) * 0.035; if (da < 0) a.fly.d = Math.max(3, a.fly.d + clamp(da, -25, 0) * 0.04);
    const moved = Math.hypot(a.rod - T[0][0], a.side - T[0][1]); a.motion = Math.max(0, moved - 2.5) / 0.25;
    const mine = this.fish.find((f) => f.by === a.s);
    a.rush = a.motion > STILL && a.soak > 1 ? a.rush + dt : Math.max(0, a.rush - dt * 2);
    if (mine && mine.state !== 'bite' && a.rush > 0.35 && Math.hypot(mine.x - a.fly.x, mine.d - a.fly.d) < 5) { this.scare(mine, a.fly.x, a.fly.d); a.rush = 0; this.emit('spooked', a, mine); return; }
    if (mine || a.soak < 1.2) return;
    // Which fish can see it? A gentle twitch is noticed from further off.
    const reach = SEE + (a.motion > 4 && a.motion < STILL ? 4 : 0) + Math.max(0, a.soak - 4) * 3;
    let best = null, bd = reach; for (const f of this.fish) { if (f.state !== 'cruise' || f.shy > 0) continue; const l = Math.hypot(f.x - a.fly.x, f.d - a.fly.d); if (l < bd) { bd = l; best = f; } }
    if (best && this.r() < dt * chance(a.dist) * (a.soak > 5 ? 2 : 1)) { best.state = 'approach'; best.by = a.s; this.emit('look', a, best); }
  }
  // The fight. The fish rests, runs and jumps. Wind while it rests, give way while it runs, lean against the run,
  // lower the rod when it jumps. The line has to stay tight without ever getting too tight.
  act(a, what, secs) {
    a.act = what; a.actT = secs; a.actAge = 0;
    if (what === 'run') { a.dir = a.fish.x > a.x + 14 ? -1 : a.fish.x < a.x - 14 ? 1 : this.r() < 0.5 ? -1 : 1; }
  }
  next_act(a) {
    const f = a.fish, tired = f.stamina < 0.3;
    if (a.act !== 'rest') return this.act(a, 'rest', 3.5 + this.r() * 1.5);
    if (tired || a.moves-- <= 0) return this.act(a, 'rest', 5);          // spent: just wind it in
    if (a.len > 6 && this.r() < 0.24) return this.act(a, 'jump', 1.2);
    this.act(a, 'run', 1 + this.r() * (0.4 + f.stamina * 0.8));
  }
  fight(a, dt) {
    const f = a.fish, k = f.kind.pull, reel = clamp(a.reel, 0, 3); a.age += dt; a.actAge += dt; a.actT -= dt;
    const grace = a.actAge < 0.6, strength = 0.45 + 0.55 * f.stamina, against = a.side * a.dir < -14;
    let want, move = -reel * (2.3 - k) * (1 + a.len / 24) * 1.05, cue = 'reel';
    if (a.act === 'run') {
      cue = a.dir > 0 ? 'left' : 'right';
      want = 0.42 + 0.22 * k * strength + reel * 0.36 - (against ? 0.14 : -0.06) + (a.rod > 65 ? 0.14 : 0);
      move = move * 0.12 + k * 2.2 * strength * (against ? 0.25 : 1);                // it takes line
      a.ok = against && reel < 0.35; f.x = clamp(f.x + a.dir * dt * (against ? 0.8 : 2.4), -this.w / 2, this.w / 2);
      if (against) f.stamina = Math.max(0, f.stamina - dt * 0.11 / k);
    } else if (a.act === 'jump') {
      cue = 'bow'; const bowed = a.rod > 30; want = bowed ? 0.4 : 1.12; move *= 0.2; a.ok = bowed;
    } else {
      want = reel < 0.15 ? 0.08 : 0.36 + reel * 0.13 + 0.06 * k; a.ok = reel > 0.4 && a.tension < 0.85;
    }
    if (grace) { want = Math.min(want, 0.75); move = Math.min(move, 0); }
    a.tension = clamp(a.tension + (want - a.tension) * Math.min(1, dt * (a.act === 'jump' ? 4 : 2.6)), 0, 1.05);
    if (a.tension > 0.3 && a.tension < 0.85) f.stamina = Math.max(0, f.stamina - dt * 0.035);
    a.len = Math.max(0, a.len + move * dt); this.place(a, a.len, dt);
    f.h = a.act === 'run' ? Math.atan2(a.dir, 0.6) : Math.atan2(f.x - a.x, f.d) + Math.sin(a.age * 3) * 0.5; f.v = a.act === 'run' ? 3 : 0.7;
    a.over = a.tension >= 0.99 ? a.over + dt : Math.max(0, a.over - dt); a.slack = a.tension < 0.18 ? a.slack + dt : Math.max(0, a.slack - dt * 2);
    if (a.over > 0.45) return this.lose(a, 'snap'); if (a.slack > 3.5) return this.lose(a, 'slack'); if (a.len < 3) return this.catch(a);
    if (cue !== a.cue) { a.cue = cue; this.emit('cue', a, f); }
    if (a.actT <= 0) this.next_act(a);
  }
  // keep the fish on the end of a.len metres of line
  place(a, len) { const f = a.fish, ang = Math.atan2(f.x - a.x, Math.max(0.5, f.d)); f.x = a.x + Math.sin(ang) * len; f.d = Math.max(2, Math.cos(ang) * len); }
  lose(a, why) { const f = a.fish; a.state = 'cast'; a.fly = null; a.fish = null; this.scare(f, a.x, 0); if (f.old) this.gone = Math.max(this.gone, this.t + 25); this.emit(why, a, f); }
  catch(a) {
    const f = a.fish, lb = f.lb * (this.rise ? 2 : 1); a.lb += lb; a.caught++; a.big = Math.max(a.big, f.lb); a.stones = Math.min(3, a.stones + 1); a.state = 'cast'; a.fly = null; a.fish = null; this.fish.splice(this.fish.indexOf(f), 1);
    if (f.old) { this.moses = null; this.next = 1e9; } else this.add_fish(f.kind, f.home[0], (this.r() < 0.5 ? -1 : 1) * (this.w / 2 + 4));     // another swims in from the side
    this.emit('catch', a, f, lb);
  }
}
// A computer rival for solo play, using the same rules.
export class Rival {
  constructor(river, s, random = Math.random) { this.rv = river; this.s = s; this.r = random; this.wait = 6; this.react = 0; }
  step(dt) {
    const a = this.rv.anglers.get(this.s); this.wait -= dt;
    if (a.state === 'cast' && this.wait < 0) { const fs = this.rv.fish.filter((f) => f.state === 'cruise' && f.d < 70), f = fs[Math.floor(this.r() * fs.length)]; if (!f) return; const dx = f.x + (this.r() - 0.5) * 7 - a.x, d = f.d + (this.r() - 0.5) * 7; a.rod = 40; a.side = 0; this.rv.land(this.s, Math.hypot(dx, d), Math.atan2(dx, d), 0.7); this.rv.emit('npccast', a); this.wait = 16; this.react = 0; }
    else if (a.state === 'drift') { if (this.rv.fish.some((f) => f.by === this.s && f.state === 'bite')) { this.react += dt; if (this.react > 0.6) { this.react = 0; if (this.r() < 0.6) this.rv.strike(this.s); } } else if (this.wait < 0 && !this.rv.fish.some((f) => f.by === this.s)) { this.rv.pickUp(this.s); this.wait = 3; } }
    else if (a.state === 'fight') { const slow = a.actAge < 0.8; a.side = slow ? 0 : a.act === 'run' ? -25 * a.dir : 0; a.rod = a.act === 'jump' && !slow ? 45 : 15; a.reel = a.act === 'rest' && !slow ? 0.9 : 0; this.wait = 6; }
    if (a.stones > 0 && this.r() < dt * 0.05) this.rv.stone(this.s);
  }
}
