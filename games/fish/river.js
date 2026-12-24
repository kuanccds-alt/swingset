// The river's rules: fish, bites, fights, stones and Old Moses. No drawing, so it can be tested on its own.
// x is along the bank, d is distance out from it (metres). Weights in pounds.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const KINDS = [
  { name: 'Brook trout', lb: [0.6, 2], d: [6, 13], n: 5, pull: 0.5 },
  { name: 'Rainbow trout', lb: [2, 4.5], d: [11, 18], n: 4, pull: 0.72 },
  { name: 'Brown trout', lb: [4.5, 8], d: [16, 23], n: 3, pull: 0.92 },
  { name: 'Salmon', lb: [8, 14], d: [20, 26], n: 2, pull: 1.12 },
];
export const ROUND = 180, RISE = 45;
export class River {
  constructor(width, emit, random = Math.random) { this.w = width; this.emit = emit; this.r = random; this.t = 0; this.fish = []; this.anglers = new Map(); this.moses = null; this.next = 38; this.id = 1; for (const k of KINDS) for (let i = 0; i < k.n; i++) this.spawn(k, true); }
  get left() { return ROUND - this.t; } get rise() { return this.left < RISE; }
  spawn(k, now) { const f = { id: this.id++, kind: k, lb: k.lb[0] + this.r() * (k.lb[1] - k.lb[0]), x: (this.r() - 0.5) * this.w, d: k.d[0] + this.r() * (k.d[1] - k.d[0]), h: this.r() * 6.3, state: 'swim', wait: 0, stamina: 1, in: now ? 1 : 0, tx: 0, td: 0 }; this.wander(f); this.fish.push(f); return f; }
  wander(f) { f.tx = clamp(f.x + (this.r() - 0.5) * 11, -this.w / 2, this.w / 2); f.td = f.kind.d[0] + this.r() * (f.kind.d[1] - f.kind.d[0]); f.wait = 2 + this.r() * 4; }
  add(s, x) { this.anglers.set(s, { s, x, state: 'cast', fly: null, fish: null, lb: 0, caught: 0, big: 0, stones: 0, rod: 0, side: 0, reel: 0, tension: 0, slack: 0, hot: 0, run: 0, dir: 1, soak: 0, dist: 0 }); }
  // The fly lands. A poor delivery splashes down and scares whatever is near.
  land(s, dist, dir, neat) {
    const a = this.anglers.get(s); if (!a || a.state === 'fight') return null; this.pickUp(s);
    const x = a.x + Math.sin(dir) * dist, d = Math.max(3, Math.cos(dir) * dist); a.fly = { x, d }; a.state = 'drift'; a.soak = 0; a.dist = dist;
    if (neat < 0.45) for (const f of this.fish) if (f.state === 'swim' && Math.hypot(f.x - x, f.d - d) < 3) this.scare(f, x);
    return a.fly;
  }
  scare(f, x) { f.tx = clamp(f.x + (f.x < x ? -7 : 7), -this.w / 2, this.w / 2); f.wait = 3; f.fast = 1.4; if (f.state === 'chase' || f.state === 'bite') { f.state = 'swim'; } }
  pickUp(s) { const a = this.anglers.get(s); if (!a || a.state === 'fight') return; for (const f of this.fish) if (f.by === s) { f.by = null; if (f.state !== 'swim') { f.state = 'swim'; this.wander(f); } } a.fly = null; a.fish = null; a.state = 'cast'; }
  strike(s) {
    const a = this.anglers.get(s); if (!a || a.state !== 'drift') return; const f = this.fish.find((q) => q.by === s && q.state === 'bite');
    if (!f) { const c = this.fish.find((q) => q.by === s && q.state === 'chase'); if (c) { this.scare(c, a.fly.x); c.by = null; this.emit('early', a); } return; }
    f.state = 'fight'; a.state = 'fight'; a.fish = f; a.tension = 0.45; a.slack = a.hot = 0; a.run = 1.2 + this.r(); a.dir = this.r() < 0.5 ? -1 : 1; a.reel = 0; this.emit('hooked', a, f);
  }
  stone(s) {
    const a = this.anglers.get(s); if (!a || a.stones < 1) return; const foes = [...this.anglers.values()].filter((b) => b !== a && b.state !== 'cast'); if (!foes.length) return this.emit('nostone', a);
    const b = foes.sort((p, q) => (q.state === 'fight') - (p.state === 'fight') || q.lb - p.lb)[0]; a.stones--;
    if (b.state === 'fight') { b.run = 2.4; b.fish.stamina = Math.min(1, b.fish.stamina + 0.25); b.tension += 0.18; } else for (const f of this.fish) if (f.state !== 'fight' && Math.hypot(f.x - b.fly.x, f.d - b.fly.d) < 6) { this.scare(f, b.fly.x); f.by = null; }
    this.emit('stone', a, b);
  }
  step(dt) {
    this.t += dt;
    if (!this.moses && this.t > this.next && this.left > 25) { const k = { name: 'Old Moses', lb: [22, 22], d: [15, 22], n: 0, pull: 1.3 }; this.moses = this.spawn(k); this.moses.old = true; this.moses.stamina = this.tired ?? 1; this.moses.x = this.moses.tx = 0; this.gone = this.t + 55; this.emit('moses', null, this.moses); }
    if (this.moses && this.moses.state === 'swim' && this.t > this.gone) { this.tired = this.moses.stamina; this.fish.splice(this.fish.indexOf(this.moses), 1); this.moses = null; this.next = this.t + 25; }
    for (const f of this.fish) this.swim(f, dt);
    for (const a of this.anglers.values()) { if (a.state === 'drift') this.drift(a, dt); else if (a.state === 'fight') this.fight(a, dt); }
  }
  swim(f, dt) {
    f.in = Math.min(1, f.in + dt); if (f.state === 'fight') return; let sp = f.old ? 0.75 : 0.6;
    if (f.state === 'chase') { const a = this.anglers.get(f.by); if (!a || !a.fly) { f.state = 'swim'; f.by = null; } else { f.tx = a.fly.x; f.td = a.fly.d; sp = 1.5; if (Math.hypot(f.x - f.tx, f.d - f.td) < 0.35) { f.state = 'bite'; f.wait = 1.15; this.emit('bite', a, f); } } }
    else if (f.state === 'bite') { f.wait -= dt; if (f.wait <= 0) { const a = this.anglers.get(f.by); f.by = null; f.state = 'swim'; f.fast = 1; this.wander(f); if (a) this.emit('missed', a, f); } return; }
    else if ((f.wait -= dt) < 0) this.wander(f);
    if (f.fast > 0) { f.fast -= dt; sp = 4; }
    const dx = f.tx - f.x, dd = f.td - f.d, l = Math.hypot(dx, dd); if (l > 0.1) { const m = Math.min(l, sp * dt); f.x += dx / l * m; f.d += dd / l * m; const h = Math.atan2(dx, dd), e = Math.atan2(Math.sin(h - f.h), Math.cos(h - f.h)); f.h += e * Math.min(1, dt * 4); }
  }
  drift(a, dt) {
    a.soak += dt; a.fly.x = clamp(a.fly.x + dt * 0.28, -this.w / 2 - 2, this.w / 2 + 2);                            // the current carries it downstream
    if (a.soak < 0.7 || this.fish.some((f) => f.by === a.s)) return;
    let best = null, bd = this.rise ? 5.5 : 4.2; for (const f of this.fish) { if (f.state !== 'swim' || f.fast > 0) continue; const l = Math.hypot(f.x - a.fly.x, f.d - a.fly.d); if (l < bd) { bd = l; best = f; } }
    if (best && this.r() < dt * (1.5 - bd * 0.16)) { best.state = 'chase'; best.by = a.s; this.emit('look', a, best); }
    if (a.soak > 14) this.emit('stale', a), (a.soak = 6);
  }
  // Rod up and leaning against the run tires the fish. Reeling during a run, or a flat rod, loads the line.
  fight(a, dt) {
    const f = a.fish, k = f.kind.pull; a.run -= dt;
    if (a.run < -(1.5 + (1 - f.stamina) * 1.8)) { a.run = 0.9 + this.r() * 1.5 * (0.4 + f.stamina); a.dir = this.r() < 0.5 ? -1 : 1; this.emit('run', a, f); }
    const running = a.run > 0, up = a.rod < 42 && a.rod > -55, against = running && a.side * a.dir < -10, reel = clamp(a.reel, 0, 3);
    const want = 0.2 + (running ? 0.42 * k * (0.5 + 0.5 * f.stamina) : 0.1 * k) + reel * (running ? 0.36 : 0.115) + (up ? 0 : running ? 0.4 : 0.1) - (against ? 0.12 : 0) - (reel < 0.15 && !running ? 0.16 : 0);
    a.tension += (want - a.tension) * Math.min(1, dt * 2.6);
    f.stamina = Math.max(0, f.stamina - dt * (running ? (against ? 0.17 : up ? 0.09 : 0.03) : 0.035) / (0.45 + k * 0.8));
    const out = running ? k * (1.1 + f.stamina * 1.5) * (up ? 1 : 1.3) : 0, inn = running ? reel * 0.25 : reel * (1.55 - k * 0.45) * (1.25 - f.stamina * 0.6);
    const l = Math.hypot(f.x - a.x, f.d) || 1; let nl = Math.min(32, l + (out - inn) * dt); const side = running ? a.dir * dt * 1.6 : 0; f.x = clamp(a.x + (f.x - a.x) / l * nl + side, -this.w / 2 - 3, this.w / 2 + 3); f.d = Math.max(0.6, f.d / l * nl); a.len = nl; f.h = running ? a.dir * 1.2 : Math.PI;
    a.hot = a.tension > 0.92 ? a.hot + dt : Math.max(0, a.hot - dt * 2); a.slack = a.tension < 0.1 ? a.slack + dt : Math.max(0, a.slack - dt);
    if (a.hot > 0.65) return this.lose(a, 'snap'); if (a.slack > 1.7) return this.lose(a, 'slack'); if (nl < 2.2) this.catch(a);
  }
  lose(a, why) { const f = a.fish; f.state = 'swim'; f.by = null; f.fast = 1.5; this.wander(f); if (f.old) { this.gone = Math.max(this.gone, this.t + 25); } a.state = 'cast'; a.fly = null; a.fish = null; this.emit(why, a, f); }
  catch(a) { const f = a.fish, lb = f.lb * (this.rise ? 2 : 1); a.lb += lb; a.caught++; a.big = Math.max(a.big, f.lb); a.stones = Math.min(3, a.stones + 1); a.state = 'cast'; a.fly = null; a.fish = null; this.fish.splice(this.fish.indexOf(f), 1); if (f.old) { this.moses = null; this.next = 1e9; } else this.spawn(f.kind); this.emit('catch', a, f, lb); }
}
// A computer rival for solo play, using the same rules.
export class Rival {
  constructor(river, s, random = Math.random) { this.rv = river; this.s = s; this.r = random; this.wait = 6; this.react = 0; }
  step(dt) {
    const a = this.rv.anglers.get(this.s); this.wait -= dt;
    if (a.state === 'cast' && this.wait < 0) { const fs = this.rv.fish.filter((f) => f.state === 'swim' && f.d < 21), f = fs[Math.floor(this.r() * fs.length)]; if (!f) return; const dx = f.x + (this.r() - 0.5) * 3 - a.x, d = f.d + (this.r() - 0.5) * 3; this.rv.land(this.s, Math.hypot(dx, d), Math.atan2(dx, d), 0.7); this.rv.emit('npccast', a); this.wait = 11; this.react = 0; }
    else if (a.state === 'drift') { if (this.rv.fish.some((f) => f.by === this.s && f.state === 'bite')) { this.react += dt; if (this.react > 0.55) { this.react = 0; if (this.r() < 0.62) this.rv.strike(this.s); } } else if (this.wait < 0) { this.rv.pickUp(this.s); this.wait = 3; } }
    else if (a.state === 'fight') { const run = a.run > 0; a.rod = 5; a.side = run ? -a.dir * 20 : 0; a.reel = run ? 0 : a.tension < 0.6 ? 1.5 : 0.6; this.wait = 5; }
    if (a.stones > 0 && this.r() < dt * 0.05) this.rv.stone(this.s);
  }
}
