// The river's rules: fish, bites, fights, stones and Old Moses. No drawing, so it can be tested on its own.
// x is along the bank, d is distance out from it (metres). Weights in pounds.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const KINDS = [                                  // the further out, the bigger the fish
  { name: 'Brook trout', lb: [0.6, 2], d: [8, 35], n: 7, pull: 0.5 },
  { name: 'Rainbow trout', lb: [2, 4.5], d: [35, 60], n: 6, pull: 0.72 },
  { name: 'Brown trout', lb: [4.5, 8], d: [60, 90], n: 5, pull: 0.92 },
  { name: 'Salmon', lb: [8, 14], d: [90, 120], n: 5, pull: 1.12 },
];
export const FAR = 120;
export const chance = (dist) => 0.65 + 0.27 * clamp(dist / FAR, 0, 1);     // a long cast is a little more likely to be taken
export const ROUND = 180, RISE = 45;
export class River {
  constructor(width, emit, random = Math.random) { this.w = width; this.emit = emit; this.r = random; this.t = 0; this.fish = []; this.anglers = new Map(); this.moses = null; this.next = 38; this.id = 1; for (const k of KINDS) for (let i = 0; i < k.n; i++) this.spawn(k, true); }
  get left() { return ROUND - this.t; } get rise() { return this.left < RISE; }
  spawn(k, now) { const f = { id: this.id++, kind: k, lb: k.lb[0] + this.r() * (k.lb[1] - k.lb[0]), x: (this.r() - 0.5) * this.w, d: k.d[0] + this.r() * (k.d[1] - k.d[0]), h: this.r() * 6.3, state: 'swim', wait: 0, stamina: 1, in: now ? 1 : 0, tx: 0, td: 0 }; this.wander(f); this.fish.push(f); return f; }
  wander(f) { f.tx = clamp(f.x + (this.r() - 0.5) * 11, -this.w / 2, this.w / 2); f.td = f.kind.d[0] + this.r() * (f.kind.d[1] - f.kind.d[0]); f.wait = 2 + this.r() * 4; }
  add(s, x) { this.anglers.set(s, { s, x, state: 'cast', fly: null, fish: null, lb: 0, caught: 0, big: 0, stones: 0, rod: 0, side: 0, reel: 0, tension: 0, cue: '', cueT: 0, age: 0, idle: 0, ok: false, dir: 1, soak: 0, dist: 0 }); }
  // The fly lands. A poor delivery splashes down and scares whatever is near.
  land(s, dist, dir, neat) {
    const a = this.anglers.get(s); if (!a || a.state === 'fight') return null; this.pickUp(s);
    const x = a.x + Math.sin(dir) * dist, d = Math.max(3, Math.cos(dir) * dist); a.fly = { x, d }; a.state = 'drift'; a.soak = 0; a.dist = dist; a.take = this.r() < chance(dist); a.told = a.twitched = false;
    if (neat < 0.45) for (const f of this.fish) if (f.state === 'swim' && Math.hypot(f.x - x, f.d - d) < 3) this.scare(f, x);
    return a.fly;
  }
  scare(f, x) { f.tx = clamp(f.x + (f.x < x ? -7 : 7), -this.w / 2, this.w / 2); f.wait = 3; f.fast = 1.4; if (f.state === 'chase' || f.state === 'bite') { f.state = 'swim'; } }
  pickUp(s) { const a = this.anglers.get(s); if (!a || a.state === 'fight') return; for (const f of this.fish) if (f.by === s) { f.by = null; if (f.state !== 'swim') { f.state = 'swim'; this.wander(f); } } a.fly = null; a.fish = null; a.state = 'cast'; }
  strike(s) {
    const a = this.anglers.get(s); if (!a || a.state !== 'drift') return; const f = this.fish.find((q) => q.by === s && q.state === 'bite');
    if (!f) { const c = this.fish.find((q) => q.by === s && q.state === 'chase'); if (c) { this.scare(c, a.fly.x); c.by = null; this.emit('early', a); } return; }
    f.state = 'fight'; a.state = 'fight'; a.fish = f; a.tension = 0.15; a.idle = 0; a.reel = 0; a.len = Math.hypot(f.x - a.x, f.d); a.turn = 0; this.emit('hooked', a, f); this.cue(a, 'reel', 3);
  }
  stone(s) {
    const a = this.anglers.get(s); if (!a || a.stones < 1) return; const foes = [...this.anglers.values()].filter((b) => b !== a && b.state !== 'cast'); if (!foes.length) return this.emit('nostone', a);
    const b = foes.sort((p, q) => (q.state === 'fight') - (p.state === 'fight') || q.lb - p.lb)[0]; a.stones--;
    if (b.state === 'fight') { b.fish.stamina = Math.min(1, b.fish.stamina + 0.25); b.tension = Math.min(0.85, b.tension + 0.25); this.cue(b, this.r() < 0.5 ? 'left' : 'right', 2.6); } else for (const f of this.fish) if (f.state !== 'fight' && Math.hypot(f.x - b.fly.x, f.d - b.fly.d) < 6) { this.scare(f, b.fly.x); f.by = null; }
    this.emit('stone', a, b);
  }
  step(dt) {
    this.t += dt;
    if (!this.moses && this.t > this.next && this.left > 25) { const k = { name: 'Old Moses', lb: [22, 22], d: [55, 85], n: 0, pull: 1.3 }; this.moses = this.spawn(k); this.moses.old = true; this.moses.stamina = this.tired ?? 1; this.moses.x = this.moses.tx = 0; this.gone = this.t + 55; this.emit('moses', null, this.moses); }
    if (this.moses && this.moses.state === 'swim' && this.t > this.gone) { this.tired = this.moses.stamina; this.fish.splice(this.fish.indexOf(this.moses), 1); this.moses = null; this.next = this.t + 25; }
    for (const f of this.fish) this.swim(f, dt);
    for (const a of this.anglers.values()) { if (a.state === 'drift') this.drift(a, dt); else if (a.state === 'fight') this.fight(a, dt); }
  }
  swim(f, dt) {
    f.in = Math.min(1, f.in + dt); if (f.state === 'fight') return; let sp = f.old ? 0.75 : 0.6;
    if (f.state === 'chase') { const a = this.anglers.get(f.by); if (!a || !a.fly) { f.state = 'swim'; f.by = null; } else { f.tx = a.fly.x; f.td = a.fly.d; sp = 1.5; if (Math.hypot(f.x - f.tx, f.d - f.td) < 0.35) { f.state = 'bite'; f.wait = 3; this.emit('bite', a, f); } } }
    else if (f.state === 'bite') { f.wait -= dt; if (f.wait <= 0) { const a = this.anglers.get(f.by); f.by = null; f.state = 'swim'; f.fast = 1; this.wander(f); if (a) this.emit('missed', a, f); } return; }
    else if ((f.wait -= dt) < 0) this.wander(f);
    if (f.fast > 0) { f.fast -= dt; sp = 4; }
    const dx = f.tx - f.x, dd = f.td - f.d, l = Math.hypot(dx, dd); if (l > 0.1) { const m = Math.min(l, sp * dt); f.x += dx / l * m; f.d += dd / l * m; const h = Math.atan2(dx, dd), e = Math.atan2(Math.sin(h - f.h), Math.cos(h - f.h)); f.h += e * Math.min(1, dt * 4); }
  }
  drift(a, dt) {
    a.soak += dt; a.fly.x += dt * 0.15;                                                            // the current carries it downstream
    if (!a.take) { if (a.soak > 4.5 && !a.told) { a.told = true; this.emit('nobite', a); } return; }
    if (a.soak < 0.9 || this.fish.some((f) => f.by === a.s)) return;
    let best = null, bd = 9; for (const f of this.fish) { if (f.state !== 'swim' || f.fast > 0) continue; const l = Math.hypot(f.x - a.fly.x, f.d - a.fly.d); if (l < bd) { bd = l; best = f; } }
    if (!best && a.soak > 2.5) best = this.arrive(a.fly);
    if (best && (a.soak > 3 || this.r() < dt * 1.6)) { best.state = 'chase'; best.by = a.s; this.emit('look', a, best); }
  }
  // Empty water never stays empty: a fish of the size that lives at this distance turns up beside the fly.
  arrive(fly) {
    const k = KINDS.find((q) => fly.d < q.d[1]) || KINDS[KINDS.length - 1];
    const far = this.fish.filter((f) => f.kind === k && f.state === 'swim' && !f.old).sort((p, q) => Math.abs(q.d - fly.d) - Math.abs(p.d - fly.d))[0]; if (!far) return null;
    this.fish.splice(this.fish.indexOf(far), 1); const f = this.spawn(k); f.in = 0; f.x = clamp(fly.x + (this.r() - 0.5) * 8, -this.w / 2, this.w / 2); f.d = Math.max(4, fly.d + 2 + this.r() * 3); return f;
  }
  twitch(s) { const a = this.anglers.get(s); if (!a || a.state !== 'drift') return; a.soak = Math.max(a.soak + 1.2, 1); if (!a.take && !a.twitched && this.r() < 0.25) a.take = true; a.twitched = true; }
  // The fight is a string of cues. 'reel': wind it in. 'left'/'right': the fish runs, pull the rod that way. 'yank': it jumps, flick the rod up.
  cue(a, cue, secs) { a.cue = cue; a.cueT = secs; a.age = 0; a.ok = false; if (cue === 'left' || cue === 'right') a.dir = cue === 'left' ? 1 : -1; this.emit('cue', a, a.fish); }
  yank(s) {
    const a = this.anglers.get(s); if (!a || a.state !== 'fight' || a.cue !== 'yank') return; const gain = Math.min(a.len - 2, 3 + a.len * 0.16);
    this.move(a, -gain); a.fish.stamina = Math.max(0, a.fish.stamina - 0.2); a.idle = 0; a.tension = Math.max(0, a.tension - 0.3); this.emit('yanked', a, a.fish, gain); this.cue(a, 'reel', 2.5);
    if (a.len < 3) this.catch(a);
  }
  move(a, by) { const f = a.fish, l = Math.hypot(f.x - a.x, f.d) || 1; a.len = clamp(l + by, 1.5, FAR + 4); f.x = clamp(a.x + (f.x - a.x) / l * a.len, -this.w / 2 - 3, this.w / 2 + 3); f.d = Math.max(0.6, f.d / l * a.len); }
  next_cue(a) {
    const f = a.fish;
    if (a.cue !== 'reel') return this.cue(a, 'reel', 2 + this.r() * 1.2);
    a.turn++; if (a.turn % 2 === 0 && this.r() < 0.75) return this.cue(a, 'yank', 2);
    this.cue(a, this.r() < 0.5 ? 'left' : 'right', 1.6 + this.r() * (0.5 + f.stamina));
  }
  fight(a, dt) {
    const f = a.fish, k = f.kind.pull, reel = clamp(a.reel, 0, 3); a.cueT -= dt; a.age += dt;
    const grace = a.age < 0.7;                                                   // time to read the screen and react
    let go = 0, load = -0.22;
    if (a.cue === 'reel') { a.ok = reel > 0.3; go = a.ok ? -Math.min(reel, 1.6) * (4.6 - k * 1.9) * (1.15 - f.stamina * 0.3) * (1 + a.len / 35) : grace ? 0 : 0.4; f.stamina = Math.max(0, f.stamina - dt * 0.03); }
    else if (a.cue === 'yank') { a.ok = false; if (reel > 0.3 && !grace) load = 0.15; }
    else {
      a.ok = a.cue === 'left' ? a.side < -14 : a.side > 14;
      if (a.ok) { go = -0.8; f.stamina = Math.max(0, f.stamina - dt * 0.12 / k); } else if (!grace) { go = k * (1 + f.stamina * 1.6); load = 0.22; }
      if (reel > 0.3 && !grace) load = 0.6;
      f.x += a.dir * dt * (a.ok ? 0.5 : 1.8);                                    // you can see which way it is going
    }
    this.move(a, go * dt); f.h = a.cue === 'left' ? 1.2 : a.cue === 'right' ? -1.2 : Math.PI;
    a.tension = clamp(a.tension + load * dt, 0, 1); a.idle = a.ok ? 0 : a.idle + dt;
    if (a.tension >= 1) return this.lose(a, 'snap'); if (a.idle > 9) return this.lose(a, 'slack'); if (a.len < 3) return this.catch(a);
    if (a.cueT <= 0) { if (a.cue === 'yank') this.move(a, 2); this.next_cue(a); }
  }
  lose(a, why) { const f = a.fish; f.state = 'swim'; f.by = null; f.fast = 1.5; this.wander(f); if (f.old) { this.gone = Math.max(this.gone, this.t + 25); } a.state = 'cast'; a.fly = null; a.fish = null; this.emit(why, a, f); }
  catch(a) { const f = a.fish, lb = f.lb * (this.rise ? 2 : 1); a.lb += lb; a.caught++; a.big = Math.max(a.big, f.lb); a.stones = Math.min(3, a.stones + 1); a.state = 'cast'; a.fly = null; a.fish = null; this.fish.splice(this.fish.indexOf(f), 1); if (f.old) { this.moses = null; this.next = 1e9; } else this.spawn(f.kind); this.emit('catch', a, f, lb); }
}
// A computer rival for solo play, using the same rules.
export class Rival {
  constructor(river, s, random = Math.random) { this.rv = river; this.s = s; this.r = random; this.wait = 6; this.react = 0; }
  step(dt) {
    const a = this.rv.anglers.get(this.s); this.wait -= dt;
    if (a.state === 'cast' && this.wait < 0) { const fs = this.rv.fish.filter((f) => f.state === 'swim' && f.d < 70), f = fs[Math.floor(this.r() * fs.length)]; if (!f) return; const dx = f.x + (this.r() - 0.5) * 3 - a.x, d = f.d + (this.r() - 0.5) * 3; this.rv.land(this.s, Math.hypot(dx, d), Math.atan2(dx, d), 0.7); this.rv.emit('npccast', a); this.wait = 11; this.react = 0; }
    else if (a.state === 'drift') { if (this.rv.fish.some((f) => f.by === this.s && f.state === 'bite')) { this.react += dt; if (this.react > 0.55) { this.react = 0; if (this.r() < 0.62) this.rv.strike(this.s); } } else if (this.wait < 0) { this.rv.pickUp(this.s); this.wait = 3; } }
    else if (a.state === 'fight') { const slow = a.age < 0.8; a.side = slow ? 0 : a.cue === 'left' ? -25 : a.cue === 'right' ? 25 : 0; a.reel = !slow && a.cue === 'reel' ? 0.8 : 0; if (!slow && a.cue === 'yank' && this.r() < dt * 0.8) this.rv.yank(this.s); this.wait = 6; }
    if (a.stones > 0 && this.r() < dt * 0.05) this.rv.stone(this.s);
  }
}
