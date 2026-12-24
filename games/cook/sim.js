// The kitchen itself: no drawing and no network, so it can be tested on its own.
// Coordinates are counter units: x runs -8 (left) to 8, z runs -4.5 (back) to 4.5 (the cooks' side).
import { PANTRY } from './pantry.js';
export const BOUNDS = { x: 8, z: 4.5 };
export const BURNERS = [{ x: -3.4, z: -2.9 }, { x: -1.2, z: -2.9 }, { x: 1.0, z: -2.9 }];
export const SPOT = {
  sink: { x: -6.4, z: -2.7, r: 1.25 }, tap: { x: -6.4, z: -4.15, r: 0.55 }, oven: { x: 4.2, z: -3.0, r: 1.25 }, door: { x: 4.2, z: -1.55, r: 0.5 },
  bin: { x: 7.2, z: -3.2, r: 0.85 }, serve: { x: 6.1, z: 2.6, r: 1.75 }, bell: { x: 7.4, z: 0.55, r: 0.55 }, delivery: { x: -6.5, z: 2.6, r: 1.4 },
};
export const KNOBS = [...BURNERS.map((b, i) => ({ x: b.x, z: -0.5, r: 0.45, i })), { x: 5.55, z: -1.55, r: 0.45, i: 3 }];
const R = { pan: 0.95, pot: 0.95, bowl: 0.85, plate: 0.85, tray: 1.05, colander: 0.8, board: 1.15 };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const TASTES = ['salt', 'sugar', 'sour', 'heat', 'umami', 'fat'];
const zero = () => ({ salt: 0, sugar: 0, sour: 0, heat: 0, umami: 0, fat: 0 });
export const isVessel = (o) => o.kind === 'vessel';
export const liquidMass = (v) => Object.values(v.liquid || {}).reduce((a, b) => a + b, 0);
export const oilMass = (v) => Object.entries(v.liquid || {}).reduce((a, [k, g]) => a + (PANTRY[k] && PANTRY[k].oil ? g : 0), 0);

// What boils: not oil, batter or anything dry.
export const waterMass = (v) => Object.entries(v.liquid || {}).reduce((a, [k, g]) => { const d = PANTRY[k]; return a + (!d || d.oil || d.shape === 'bag' || k === 'melted-butter' ? 0 : g); }, 0);
export class Kitchen {
  constructor() { this.items = new Map(); this.hands = new Map(); this.next = 1; this.knob = [0, 0, 0, 0]; this.water = false; this.doorOpen = false; this.events = []; this.spills = []; this.time = 0; this.mishaps = 0; this.setOut(); }
  emit(type, data = {}) { this.events.push({ type, ...data }); }
  drain() { return this.events.splice(0); }

  // ---- things ----
  add(o) { o.id = this.next++; o.held = null; o.in = o.in ?? null; this.items.set(o.id, o); return o; }
  vessel(type, x, z) { return this.add({ kind: 'vessel', type, name: { pan: 'Frying pan', pot: 'Pot', bowl: 'Bowl', plate: 'Plate', tray: 'Baking tray', colander: 'Colander', board: 'Board' }[type], x, z, r: R[type], liquid: {}, season: zero(), temp: 20, mixed: 0, raw: false, fire: 0, hot: 0, lid: false }); }
  tool(type, x, z) { return this.add({ kind: 'tool', type, name: { knife: 'Knife', spatula: 'Spatula', spoon: 'Wooden spoon', lid: 'Lid' }[type], x, z, r: type === 'lid' ? 0.9 : 0.5, raw: false }); }
  make(key, x, z) {
    const d = PANTRY[key]; if (!d) return null;
    if (d.kind === 'pour') return this.add({ kind: 'pour', key, name: d.name, x, z, r: 0.42 });
    return this.add({ kind: 'food', key, name: d.name, x, z, r: clamp(0.22 + Math.cbrt(d.g) * 0.055, 0.3, 0.95), mass: d.g, core: 0, a: 0, b: 0, down: 'a', cut: 0, temp: d.cat === 'Dairy & eggs' || d.cat === 'Meat' ? 6 : 18, season: zero(), raw: false, cracked: false, shells: false, stirred: 0 });
  }
  setOut() {
    this.vessel('board', -1.9, 1.0); this.vessel('board', 1.3, 1.0);
    this.vessel('pan', -3.4, -2.9); this.vessel('pan', -6.7, -0.4); this.vessel('pot', 1.0, -2.9); this.vessel('tray', 4.0, 0.2); this.vessel('bowl', -4.3, 0.4); this.vessel('colander', -4.5, -1.0);
    for (const x of [3.6, 5.3]) this.vessel('plate', x, 2.9);
    this.vessel('plate', 6.9, 2.6);
    this.tool('knife', -0.3, 2.7); this.tool('knife', 0.5, 2.7); this.tool('spatula', 1.5, 2.8); this.tool('spoon', 2.3, 2.8); this.tool('lid', 2.6, -1.4);
    this.make('salt', -3.9, 2.9); this.make('black-pepper', -3.0, 2.9); this.make('olive-oil', -2.1, 2.9); this.make('butter', -1.2, 3.6);
  }
  // Fetch from the pantry. It lands in the delivery crate, where someone has to pick it up.
  fetch(key) {
    if (!PANTRY[key]) return null;
    const S = SPOT.delivery, loose = [...this.items.values()].filter((o) => (o.kind === 'food' || o.kind === 'pour') && o.held == null && o.in == null);
    if (loose.length >= 45) this.remove(loose[0].id);
    const n = [...this.items.values()].filter((o) => dist(o, S) < S.r && o.held == null && o.in == null).length;
    const o = this.make(key, S.x - 0.9 + (n % 3) * 0.9, S.z - 0.6 + (Math.floor(n / 3) % 3) * 0.65);
    this.emit('fetch', { id: o.id, name: o.name }); return o;
  }
  inside(v) { return [...this.items.values()].filter((o) => o.in === v.id); }
  remove(id) { const o = this.items.get(id); if (!o) return; if (isVessel(o)) this.inside(o).forEach((c) => this.remove(c.id)); if (o.held != null) { const h = this.hands.get(o.held); if (h) h.holding = null; } this.items.delete(id); }

  // ---- hands ----
  hand(seat) { let h = this.hands.get(seat); if (!h) this.hands.set(seat, h = { seat, x: -4.5 + seat * 3, z: 1.8, roll: 0, grip: false, holding: null, stun: 0, dx: 0, dz: 0, vx: 0, vz: 0, turn: null }); return h; }
  drop(seat) { const h = this.hands.get(seat); if (h) { this.release(h); this.hands.delete(seat); } }
  move(seat, x, z, roll) {
    const h = this.hand(seat); if (h.stun > 0) return h;
    const nx = clamp(x, -BOUNDS.x, BOUNDS.x), nz = clamp(z, -BOUNDS.z, BOUNDS.z), dx = nx - h.x, dz = nz - h.z, dr = roll - h.roll;
    h.x = nx; h.z = nz; h.roll = roll;
    if (h.turn != null) {                                      // twisting a knob
      const i = h.turn, was = this.knob[i]; this.knob[i] = clamp(was + (Math.abs(dr) < 90 ? dr : 0) / 140, 0, 1);
      if (Math.floor(was * 8) !== Math.floor(this.knob[i] * 8)) this.emit('click', { i });
      return h;
    }
    const o = h.holding && this.items.get(h.holding); if (!o) return h;
    // A full pot is heavy: one hand drags it, two hands carry it.
    const helpers = [...this.hands.values()].filter((k) => k !== h && k.grip && k.helping === o.id).length, slow = o.type === 'pot' && liquidMass(o) + this.inside(o).length * 100 > 500 && !helpers ? 0.25 : 1;
    o.x += (h.x + h.dx - o.x) * slow; o.z += (h.z + h.dz - o.z) * slow;
    if (isVessel(o)) this.inside(o).forEach((c) => { c.x = o.x + (c.ox || 0); c.z = o.z + (c.oz || 0); });
    if (o.type === 'spoon' || o.type === 'spatula') this.stir(o, Math.hypot(dx, dz));
    return h;
  }
  // What the hand would take: food and bottles first, then tools, then the vessel underneath.
  under(h) {
    const at = [];
    for (const o of this.items.values()) {
      if (o.held != null) continue;
      let d = dist(o, h), reach = o.r + 0.15;
      if (o.type === 'pan') { const handle = Math.hypot(h.x - o.x, h.z - o.z - o.r - 0.35); if (handle < 0.55) d = Math.min(d, handle); reach = o.r + 0.1; }
      if (d > reach && !(o.type === 'pan' && d < 0.55)) continue;
      // Food in a pan or bowl is taken from the middle. Take the vessel by its rim or handle.
      const holder = o.in != null && this.items.get(o.in);
      if (holder && holder.type !== 'board' && dist(h, holder) > holder.r * 0.65) continue;
      const rank = o.kind === 'food' || o.kind === 'pour' ? (o.in != null ? 0 : 1) : o.kind === 'tool' ? 1 : o.type === 'board' ? 4 : 3;
      at.push({ o, k: rank * 10 + d });
    }
    return at.sort((a, b) => a.k - b.k)[0]?.o || null;
  }
  grip(seat, on) {
    const h = this.hand(seat); if (h.stun > 0 || h.grip === on) return; h.grip = on;
    if (!on) return this.release(h);
    const k = KNOBS.find((s) => dist(s, h) < s.r);
    if (k) { h.turn = k.i; return this.emit('knob', { seat, i: k.i }); }
    if (dist(SPOT.tap, h) < SPOT.tap.r) { this.water = !this.water; return this.emit('tap', { on: this.water }); }
    if (dist(SPOT.door, h) < SPOT.door.r) { this.doorOpen = !this.doorOpen; return this.emit('door', { open: this.doorOpen }); }
    if (dist(SPOT.bell, h) < SPOT.bell.r) return this.emit('bell', { seat });
    const heavy = [...this.items.values()].find((o) => o.type === 'pot' && o.held != null && dist(o, h) < o.r + 0.3);
    if (heavy) { h.helping = heavy.id; return this.emit('buzz', { seat, p: 30 }); }
    const o = this.under(h); if (!o) return;
    const v = o.in != null && this.items.get(o.in);
    if (v && o.kind === 'food' && (v.temp > 85 && waterMass(v) > 150)) return this.hurt(h, 'Boiling water! Tip it into the colander.');
    if (o.kind === 'food' && v) this.takeShare(v, o);
    o.in = null; o.held = seat; h.holding = o.id;
    h.dx = o.x - h.x; h.dz = o.z - h.z; if (Math.hypot(h.dx, h.dz) < o.r * 0.7 || o.kind !== 'vessel') { h.dx = h.dz = 0; o.x = h.x; o.z = h.z; }
    this.emit('grab', { seat, name: o.name });
  }
  release(h) {
    h.grip = false; h.turn = null; h.helping = null;
    const o = h.holding && this.items.get(h.holding); h.holding = null; if (!o) return;
    o.held = null;
    if (dist(o, SPOT.bin) < SPOT.bin.r) {
      if (o.kind === 'food' || o.kind === 'pour') { this.remove(o.id); return this.emit('bin', {}); }
      if (isVessel(o)) { this.inside(o).forEach((c) => this.remove(c.id)); o.liquid = {}; o.season = zero(); o.fire = 0; this.emit('bin', {}); }
    }
    for (const b of BURNERS) if ((o.type === 'pan' || o.type === 'pot') && dist(o, b) < 0.8) { const dx = b.x - o.x, dz = b.z - o.z; o.x = b.x; o.z = b.z; this.inside(o).forEach((c) => { c.x += dx; c.z += dz; }); }
    if (o.type === 'lid') { const v = [...this.items.values()].find((p) => (p.type === 'pan' || p.type === 'pot') && dist(p, o) < 0.8); if (v) { o.x = v.x; o.z = v.z; } }
    if (o.kind === 'food' || o.kind === 'pour') this.settle(o);
    this.emit('put', { seat: h.seat });
  }
  // Put a thing into whatever it was let go over.
  settle(o) {
    let best = null;
    for (const v of this.items.values()) if (isVessel(v) && dist(v, o) < v.r && (o.kind === 'food' || v.type === 'board') && (!best || (best.type === 'board' && v.type !== 'board') || dist(v, o) < dist(best, o))) best = v;
    if (!best || o.kind !== 'food') { o.in = null; return; }
    o.in = best.id; const d = dist(best, o), max = Math.max(0, best.r - o.r * 0.6); if (d > max) { o.x = best.x + (o.x - best.x) / d * max; o.z = best.z + (o.z - best.z) / d * max; } o.ox = o.x - best.x; o.oz = o.z - best.z;
    if (o.raw && !PANTRY[o.key].raw) best.raw = true;
    const d2 = PANTRY[o.key]; if (!d2.raw && o.core < 0.7 && (d2.cat === 'Meat' || d2.cat === 'Seafood')) best.raw = true;
    if (best.temp > 140 && (best.type === 'pan' || best.type === 'pot')) this.emit('sizzle', {});
  }
  takeShare(v, o) {
    const solids = this.inside(v).filter((c) => c.kind === 'food'), total = solids.reduce((a, c) => a + c.mass, 0) || 1, k = o.mass / total;
    for (const t of TASTES) { const s = v.season[t] * k; o.season[t] += s; v.season[t] -= s; }
  }
  hurt(h, why) { this.release(h); h.stun = 2.5; this.mishaps++; this.emit('ouch', { seat: h.seat, why }); }

  // ---- movements ----
  flick(seat, dir, power) {
    const h = this.hand(seat); if (h.stun > 0) return;
    const o = h.holding && this.items.get(h.holding); if (!o) return;
    if (dir < 0) {
      if (o.type === 'knife') return this.chop(h, o);
      if (o.kind === 'pour') return this.shake(o, power);
      if (o.kind === 'food' && PANTRY[o.key].shape === 'egg') return this.crack(h, o, power);
      return;
    }
    if (o.type === 'pan' && o.fire <= 0) {                                  // toss
      const all = this.inside(o); for (const c of all) c.down = c.down === 'a' ? 'b' : 'a';
      if (power > 0.85 && all.length) { const c = all[0]; this.takeShare(o, c); c.in = null; c.x = clamp(o.x + 1.4, -8, 8); c.z = clamp(o.z + 0.8, -4.5, 4.5); this.emit('splat', { name: c.name }); }
      return this.emit('toss', { id: o.id });
    }
    if (o.type === 'spatula') { const f = this.foodNear(o, o); if (f) { f.down = f.down === 'a' ? 'b' : 'a'; this.emit('flip', { id: f.id }); } }
  }
  foodNear(p, except) { return [...this.items.values()].filter((f) => f !== except && f.kind === 'food' && dist(f, p) < f.r + 0.4).sort((a, b) => dist(a, p) - dist(b, p))[0] || null; }
  chop(h, knife) {
    const f = this.foodNear(knife, knife);
    const fingers = [...this.hands.values()].find((k) => k !== h && dist(k, knife) < 0.4 && !k.holding);
    if (!f) { if (fingers) return this.hurt(fingers, 'Watch the fingers!'); return this.emit('tock', {}); }
    const d = PANTRY[f.key];
    if (d.shape === 'egg') return this.crack(f.held != null ? this.hands.get(f.held) : h, f, 0.5);
    if (f.cut >= 3) return this.emit('tock', {});
    f.cut++; f.core *= 1; if (!d.raw && (d.cat === 'Meat' || d.cat === 'Seafood') && f.core < 0.7) knife.raw = true;
    if (knife.raw && d.raw) f.raw = true;
    const board = f.in != null && this.items.get(f.in);
    if (board && board.type === 'board') { if (knife.raw) board.raw = true; if (board.raw && d.raw) f.raw = true; }
    this.emit('chop', { id: f.id, cut: f.cut });
    // Round things roll off unless another hand holds them still.
    if (f.held == null && (d.shape === 'ball' || d.shape === 'long') && f.cut === 1) { f.x = clamp(f.x + (f.id % 2 ? 0.8 : -0.8), -8, 8); f.z = clamp(f.z + 0.3, -4.5, 4.5); this.settle(f); this.emit('roll', { name: f.name }); }
  }
  crack(h, egg, power) {
    let v = null; for (const p of this.items.values()) if (isVessel(p) && p.type !== 'board' && dist(p, egg) < p.r && (!v || dist(p, egg) < dist(v, egg))) v = p;
    if (egg.cracked || (!v && power < 0.5)) return this.emit('tock', {});          // a gentle nod in mid-air is not a mistake worth an egg
    egg.cracked = true; egg.shells = power > 0.8; if (egg.held != null) { const k = this.hands.get(egg.held); if (k) { k.holding = null; k.grip = false; } egg.held = null; }
    egg.in = v ? v.id : null; if (v) { egg.ox = egg.x - v.x; egg.oz = egg.z - v.z; egg.raw = false; } else { this.spills.push({ x: egg.x, z: egg.z, color: '#f4d060', r: 0.6, t: 25 }); this.remove(egg.id); this.mishaps++; }
    this.emit('crack', { shells: egg.shells, missed: !v });
  }
  shake(o, power) { const d = PANTRY[o.key]; this.put(o, o, d.powder ? d.rate * (0.14 + power * 0.14) : d.rate * 0.12); this.emit('shake', { id: o.id }); }

  // Send grams of an ingredient to whatever is below a point.
  put(from, key, grams) {
    const d = PANTRY[key.key || key]; const at = from;
    let v = null; for (const p of this.items.values()) if (isVessel(p) && p !== from && dist(p, at) < p.r && (!v || (v.type === 'board' && p.type !== 'board') || (p.type !== 'board' && dist(p, at) < dist(v, at)))) v = p;
    const lone = !v && this.foodNear(at, from);
    const add = (season) => { for (const t of TASTES) if (d[t]) season[t] += d[t] * grams; };
    if (v && v.fire > 0) { if (d.id === 'water') { v.fire = Math.min(3, v.fire + grams / 25); this.emit('flare', {}); return; } if (d.id === 'salt' || d.id === 'baking-soda' || d.id === 'flour') { v.fire -= grams * (d.id === 'flour' ? -0.02 : 0.4); if (v.fire <= 0) { v.fire = 0; this.emit('out', {}); } } }
    if (v && v.type !== 'board') {
      add(v.season);
      if (d.shape === 'bottle' || d.shape === 'bag') { if (v.type !== 'colander') v.liquid[d.id] = (v.liquid[d.id] || 0) + grams; if (d.shape === 'bag') v.mixed = 0; if (v.temp > 130 && d.id === 'water') this.emit('sizzle', {}); }
    } else if (v || lone) { const f = lone || this.foodNear(at, from); if (f) add(f.season); else this.spill(at, d, grams); }
    else if (dist(at, SPOT.sink) > SPOT.sink.r && dist(at, SPOT.bin) > SPOT.bin.r) this.spill(at, d, grams);
  }
  spill(at, d, grams) {
    let s = this.spills.find((p) => p.color === d.color && dist(p, at) < 0.6);
    if (!s) { this.spills.push(s = { x: at.x, z: at.z, color: d.color, r: 0.08, t: 20 }); if (this.spills.length > 40) this.spills.shift(); }
    s.r = Math.min(0.9, s.r + grams * (d.powder ? 0.02 : 0.004)); s.t = 20;
  }
  // Tipping a vessel: liquid runs out, and past halfway the food slides out too.
  tipVessel(v, amount, dt) {
    let target = null; for (const p of this.items.values()) if (isVessel(p) && p !== v && p.type !== 'board' && dist(p, v) < p.r && (!target || dist(p, v) < dist(target, v))) target = p;
    const sink = dist(v, SPOT.sink) < SPOT.sink.r, total = liquidMass(v);
    if (total > 0) {
      const out = Math.min(total, 260 * amount * dt), k = out / total;
      for (const [key, g] of Object.entries(v.liquid)) {
        const move = g * k; v.liquid[key] -= move; if (v.liquid[key] < 0.2) delete v.liquid[key];
        if (target && target.type !== 'colander') target.liquid[key] = (target.liquid[key] || 0) + move;
        else if (!target && !sink) this.spill(v, PANTRY[key] || { color: '#e8d8a0' }, move);
      }
      for (const t of TASTES) { const s = v.season[t] * k; v.season[t] -= s; if (target && target.type !== 'colander') target.season[t] += s; }
    }
    v.spill = (v.spill || 0) - dt;
    if (amount > 0.45 && v.spill <= 0) {
      const c = this.inside(v)[0]; if (!c) return; v.spill = 0.22;
      this.takeShare(v, c); c.in = null; c.x = v.x + (c.id % 3 - 1) * 0.25; c.z = v.z + (c.id % 2 ? 0.2 : -0.2); this.settle(c);
    }
  }
  stir(tool, moved) {
    if (moved <= 0) return;
    for (const v of this.items.values()) {
      if (!isVessel(v) || v.type === 'board' || v.type === 'plate' || dist(v, tool) > v.r) continue;
      v.mixed = Math.min(4, v.mixed + moved * 0.25);
      for (const c of this.inside(v)) { c.stirred = Math.min(4, c.stirred + moved * 0.25); const m = (c.a + c.b) / 2, k = Math.min(1, moved * 0.3); c.a += (m - c.a) * k; c.b += (m - c.b) * k; if (moved > 0.2 && (c.stirred * 3 | 0) % 2) c.down = c.down === 'a' ? 'b' : 'a'; }
      if (v.mixed > 1.2) this.combine(v);
      return;
    }
  }
  // Flour plus something wet, well stirred, is batter.
  combine(v) {
    const flour = (v.liquid.flour || 0) + (v.liquid['bread-flour'] || 0), eggs = this.inside(v).filter((c) => c.cracked && PANTRY[c.key].tags.includes('egg'));
    const wet = ['milk', 'water', 'buttermilk', 'coconut-milk'].reduce((a, k) => a + (v.liquid[k] || 0), 0);
    if (flour < 40 || wet + eggs.length * 55 < 50) return;
    let g = 0; for (const [k, m] of Object.entries(v.liquid)) { g += m; delete v.liquid[k]; }
    for (const e of eggs) { g += e.mass; if (e.shells) v.shells = true; this.remove(e.id); }
    v.liquid.batter = g; this.emit('batter', {});
  }

  // ---- time ----
  update(dt) {
    this.time += dt;
    for (const h of this.hands.values()) {
      if (h.stun > 0) h.stun -= dt;
      const o = h.holding && this.items.get(h.holding); if (!o || h.stun > 0) continue;
      const tilt = Math.abs(h.roll); o.tilt = h.roll; o.pouring = 0;
      if (tilt > 40) {
        const k = clamp((tilt - 40) / 85, 0.08, 1);
        if (o.kind === 'pour') { this.put(o, o, PANTRY[o.key].rate * k * dt); o.pouring = k; }
        else if (isVessel(o) && o.type !== 'board') { if (liquidMass(o) > 0) o.pouring = k; this.tipVessel(o, k, dt); }
      }
    }
    for (const o of this.items.values()) if (o.held == null) { o.tilt = 0; o.pouring = 0; }
    const tap = SPOT.sink;
    if (this.water) for (const o of this.items.values()) {
      if (Math.hypot(o.x - tap.x, o.z - tap.z) > tap.r) continue;
      if (isVessel(o)) { if (o.type === 'pot' || o.type === 'bowl' || o.type === 'pan') { if (liquidMass(o) < (o.type === 'pot' ? 1500 : 500)) o.liquid.water = (o.liquid.water || 0) + 350 * dt; o.temp += (18 - o.temp) * Math.min(1, dt); } o.wash = (o.wash || 0) + dt; if (o.wash > 1.5 && o.raw) { o.raw = false; this.emit('clean', { name: o.name }); } if (o.fire > 0) { o.fire = Math.min(3, o.fire + dt * 4); } }
      else if (o.kind === 'tool' && o.raw) { o.wash = (o.wash || 0) + dt; if (o.wash > 1.5) { o.raw = false; o.wash = 0; this.emit('clean', { name: o.name }); } }
    }
    const lids = [...this.items.values()].filter((o) => o.type === 'lid' && o.held == null);
    for (const v of this.items.values()) if (isVessel(v)) this.heat(v, dt, lids.find((l) => dist(l, v) < 0.5));
    for (const f of this.items.values()) if (f.kind === 'food') this.cook(f, dt);
    for (const s of this.spills) s.t -= dt; this.spills = this.spills.filter((s) => s.t > 0);
  }
  heat(v, dt, lid) {
    v.lid = !!lid;
    let target = 20, rate = 0.035; v.oven = false;
    const b = BURNERS.findIndex((p) => dist(p, v) < 0.8);
    if (b >= 0 && v.held == null && (v.type === 'pan' || v.type === 'pot') && this.knob[b] > 0.05) { target = 80 + this.knob[b] * 220; rate = v.type === 'pot' ? 0.11 : 0.22; }
    if (v.held == null && dist(v, SPOT.oven) < SPOT.oven.r && !this.doorOpen && this.knob[3] > 0.05) { target = 100 + this.knob[3] * 160; rate = 0.15; v.oven = true; }
    const water = waterMass(v);
    if (water > 30) { if (v.temp > 96 && target > 100) { v.temp = 100; if (v.liquid.water) { v.liquid.water -= dt * (lid ? 1 : 4) * (target - 100) / 100; if (v.liquid.water <= 0) delete v.liquid.water; } } else v.temp += (Math.min(target, 101) - v.temp) * Math.min(1, rate * dt * (lid ? 2.6 : 1.4)); }
    else v.temp += (target - v.temp) * Math.min(1, rate * dt * (lid ? 1.2 : 1));
    // Oil left too hot catches fire.
    if (oilMass(v) > 3 && v.temp > 255) v.hot += dt; else v.hot = Math.max(0, v.hot - dt);
    if (v.hot > 7 && !v.fire && !lid) { v.fire = 1; this.mishaps++; this.emit('fire', {}); }
    if (v.fire > 0 && lid) { v.fire -= dt * 1.5; if (v.fire <= 0) { v.fire = 0; v.hot = 0; this.emit('out', {}); } }
    if (v.fire > 0) { v.temp = Math.max(v.temp, 280); for (const c of this.inside(v)) { c.a += dt * 0.12 * v.fire; c.b += dt * 0.12 * v.fire; } }
    // Batter poured into a hot pan sets into a pancake.
    if (v.type === 'pan' && v.held == null && v.temp > 110 && (v.liquid.batter || 0) > 40 && !this.inside(v).some((c) => c.key === 'pancake')) {
      const g = Math.min(v.liquid.batter, 120); v.liquid.batter -= g; if (v.liquid.batter < 1) delete v.liquid.batter;
      this.add({ kind: 'food', key: 'pancake', name: 'Pancake', x: v.x, z: v.z, ox: 0, oz: 0, r: clamp(0.3 + g / 260, 0.35, 0.8), mass: g, core: 0, a: 0, b: 0, down: 'a', cut: 0, temp: 20, season: zero(), raw: false, stirred: 0, in: v.id, shells: !!v.shells });
      this.emit('sizzle', {});
    }
  }
  cook(f, dt) {
    const d = PANTRY[f.key], v = f.in != null && this.items.get(f.in);
    const temp = v ? v.temp : 20;
    f.temp += (Math.min(temp, 100) - f.temp) * Math.min(1, (temp > 60 ? 0.08 : 0.008) * dt);
    if (!v || temp < 80) return;
    const water = waterMass(v), thick = [1, 1.35, 1.8, 2.3][f.cut], need = d.cook * 1.4;
    const power = clamp((temp - 80) / 100, 0, 2);                       // 1 at a medium-hot 180 degrees
    if (water > 100) {                                              // boiling and simmering never brown, but salty water seasons
      const soak = v.season.salt * Math.min(1, f.mass / water) * Math.min(1, dt / 25); f.season.salt += soak; v.season.salt -= soak;
      f.core += dt * thick / d.cook * (temp >= 96 ? 1 : 0.3); return;
    }
    if (d.boil && !v.oven) { f.a += dt / 25 * power; f.b += dt / 25 * power; return; }  // dry pasta just scorches
    if (v.oven) { f.core += dt * thick * power / need / 1.2; f.a += dt * power * 0.6 / need; f.b = f.a; return; }
    const oiled = oilMass(v) > 3 || (d.fat || 0) > 5 || d.cat === 'Meat';
    f.core += dt * thick * power / need * (v.lid ? 1.25 : 1);
    f[f.down] += dt * power * power * (oiled ? 0.6 : 1) / need * (f.core > 1.2 ? 1.3 : 1);
    if (d.melt && f.core > 1) { v.liquid['melted-butter'] = (v.liquid['melted-butter'] || 0) + (f.key === 'butter' ? f.mass : 0); if (f.key === 'butter') this.remove(f.id); }
  }
  // Words for the state of a piece of food.
  state(f) {
    const d = PANTRY[f.key] || { raw: 0 }, hi = Math.max(f.a, f.b);
    if (hi > 1.9) return 'burnt';
    if (hi > 1.35) return 'charred';
    if (d.cat === 'Bread & dough' && d.raw) return (f.a + f.b) / 2 >= 0.22 || hi >= 0.4 ? 'toasted' : 'soft';
    if (f.core > 1.9) return d.boil ? 'mushy' : 'overdone';
    if (f.core > 1.45) return 'a bit over';
    if (f.core >= 0.75) return 'done';
    if (d.rare && f.core >= 0.35) return 'pink';
    if (f.core > 0.2) return 'undercooked';
    return 'raw';
  }
}
