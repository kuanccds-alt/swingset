// Everything on the counter is solid. This gives things their shapes, keeps them out of each other,
// works out what rests on what, and cuts food along the knife.
import { PANTRY } from './pantry.js';
export const S = 1.3;                                    // the same as SIZE in sim.js
export const GRATE = 0.44;                               // a pan or pot on a burner stands clear of the flames
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const circle = (rx, rz = rx, n = 12) => Array.from({ length: n }, (_, i) => { const a = (i + 0.5) / n * Math.PI * 2; return [Math.cos(a) * rx, Math.sin(a) * rz]; });
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const at = (p, x, z) => p.map(([a, b]) => [a + x, b + z]);

// The outline and thickness of a whole piece of food.
export function foodShape(d, r, cracked) {
  if (cracked) return { poly: circle(r * 1.15), h: 0.14 };
  switch (d.shape) {
    case 'slab': return { poly: circle(r, r * 0.66, 14), h: 0.22 };
    case 'patty': return { poly: circle(r * 0.9, r * 0.9, 14), h: 0.25 };
    case 'long': { const w = r * 0.34, l = r * 0.75; return { poly: [[-l - w, -w * 0.5], [-l, -w], [l, -w], [l + w, -w * 0.5], [l + w, w * 0.5], [l, w], [-l, w], [-l - w, w * 0.5]], h: w * 2 }; }
    case 'block': return { poly: rect(-r * 0.7, -r * 0.5, r * 0.7, r * 0.5), h: r * 0.65 };
    case 'leaf': return { poly: circle(r * 0.75), h: Math.max(0.2, r * 0.55) };
    case 'bits': return { poly: circle(r), h: 0.22 };
    case 'mound': return { poly: circle(r * 0.85), h: r * 0.5 };
    case 'cake': return { poly: circle(r * 0.85, r * 0.85, 14), h: 0.5 };
    case 'fold': return { poly: circle(r * 0.95, r * 0.7), h: 0.24 };
    case 'egg': return { poly: circle(r * 0.9, r * 0.72), h: r * 1.3 };
    default: return { poly: circle(r * 0.8), h: r * 1.3 };
  }
}
export function area(p) { let a = 0; for (let i = 0; i < p.length; i++) { const [x1, z1] = p[i], [x2, z2] = p[(i + 1) % p.length]; a += x1 * z2 - x2 * z1; } return Math.abs(a) / 2; }
export function centroid(p) { let x = 0, z = 0, a = 0; for (let i = 0; i < p.length; i++) { const [x1, z1] = p[i], [x2, z2] = p[(i + 1) % p.length], k = x1 * z2 - x2 * z1; a += k; x += (x1 + x2) * k; z += (z1 + z2) * k; } return Math.abs(a) < 1e-9 ? p[0] : [x / (3 * a), z / (3 * a)]; }
// The part of a polygon on one side of a line through (px, pz) with normal (nx, nz).
export function clip(poly, px, pz, nx, nz) {
  const out = [], side = ([x, z]) => (x - px) * nx + (z - pz) * nz;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], da = side(a), db = side(b);
    if (da >= 0) out.push(a);
    if (da * db < 0) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}
export function inside(poly, x, z) { let s = 0; for (let i = 0; i < poly.length; i++) { const [x1, z1] = poly[i], [x2, z2] = poly[(i + 1) % poly.length], k = (x2 - x1) * (z - z1) - (z2 - z1) * (x - x1); if (k !== 0) { if (s && Math.sign(k) !== s) return false; s = Math.sign(k); } } return true; }
// Does the segment a-b pass over the polygon?
export function crosses(poly, a, b) {
  for (let i = 0; i <= 12; i++) if (inside(poly, a[0] + (b[0] - a[0]) * i / 12, a[1] + (b[1] - a[1]) * i / 12)) return true;
  return false;
}
// How far b has to move to stop overlapping a. Both are convex. Null when they do not touch.
export function push(a, b) {
  let ax0 = 1e9, ax1 = -1e9, az0 = 1e9, az1 = -1e9, out0 = 0, out1 = 0, out2 = 0, out3 = 0;
  for (const p of a) { if (p[0] < ax0) ax0 = p[0]; if (p[0] > ax1) ax1 = p[0]; if (p[1] < az0) az0 = p[1]; if (p[1] > az1) az1 = p[1]; }
  for (const p of b) { if (p[0] <= ax0) out0++; if (p[0] >= ax1) out1++; if (p[1] <= az0) out2++; if (p[1] >= az1) out3++; }
  if (out0 === b.length || out1 === b.length || out2 === b.length || out3 === b.length) return null;
  let best = 1e9, bx = 0, bz = 0;
  for (const p of [a, b]) for (let i = 0; i < p.length; i++) {
    const [x1, z1] = p[i], [x2, z2] = p[(i + 1) % p.length]; let nx = z2 - z1, nz = x1 - x2; const l = Math.hypot(nx, nz); if (l < 1e-9) continue; nx /= l; nz /= l;
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (const [x, z] of a) { const v = x * nx + z * nz; a0 = Math.min(a0, v); a1 = Math.max(a1, v); }
    for (const [x, z] of b) { const v = x * nx + z * nz; b0 = Math.min(b0, v); b1 = Math.max(b1, v); }
    const fwd = a1 - b0, back = b1 - a0; if (fwd <= 0 || back <= 0) return null;
    if (fwd < best) { best = fwd; bx = nx; bz = nz; } if (back < best) { best = back; bx = -nx; bz = -nz; }
  }
  return best > 1e8 ? null : [bx * best, bz * best, best];
}

// Vessels: where food sits, how high the rim is, and how much room there is inside (as a share of the outline).
export const VESSEL = { pan: { floor: 0.09, rim: 0.39, room: 0.93 }, pot: { floor: 0.09, rim: 1.26, room: 0.84 }, bowl: { floor: 0.13, rim: 0.86, room: 0.86 }, colander: { floor: 0.13, rim: 0.72, room: 0.86 }, plate: { floor: 0.09, rim: 0.18, room: 0.98 }, tray: { floor: 0.09, rim: 0.2 }, board: { floor: 0.18, rim: 0.18 } };
// The solid outlines of a thing that is not food, each with the heights it fills.
export function parts(o) {
  const y = o.y || 0;
  if (o.kind === 'pour') return [{ poly: at(circle(0.36), o.x, o.z), y0: y, y1: y + 1.5 }];
  const v = VESSEL[o.type]; if (!v) return [];
  const r = o.r, k = r / S;
  if (o.type === 'board') return [{ poly: at(rect(-1.1 * r, -0.75 * r, 1.1 * r, 0.75 * r), o.x, o.z), y0: y, y1: y + v.rim }];
  if (o.type === 'tray') return [{ poly: at(rect(-r, -0.7 * r, r, 0.7 * r), o.x, o.z), y0: y, y1: y + v.rim }];
  const body = [{ poly: at(circle(r, r, 16), o.x, o.z), y0: y, y1: y + v.rim }];
  if (o.type === 'pan') body.push({ poly: at(rect(-0.15, r, 0.15, (k + 1.07) * S), o.x, o.z), y0: y + 0.26, y1: y + 0.42 });
  return body;
}
// Things that are bolted down.
export function fixtures(K, SPOT, KNOBS) {
  const o = SPOT.oven, list = [
    { poly: at(circle(0.18), SPOT.tap.x, -4.35), y0: 0, y1: 1.6 }, { poly: at(circle(0.45), SPOT.bell.x, SPOT.bell.z), y0: 0, y1: 0.58 },
    ...KNOBS.map((k) => ({ poly: at(circle(0.34), k.x, k.z), y0: 0, y1: 0.32 })),
    { poly: rect(o.x - 1.4, o.z - 1.3, o.x + 1.4, o.z - 1.1), y0: 0, y1: 1.5 }, { poly: rect(o.x - 1.52, o.z - 1.2, o.x - 1.32, o.z + 1.15), y0: 0, y1: 1.5 }, { poly: rect(o.x + 1.32, o.z - 1.2, o.x + 1.52, o.z + 1.15), y0: 0, y1: 1.5 },
  ];
  if (!K.doorOpen) list.push({ poly: rect(o.x - 1.35, o.z + 1.16, o.x + 1.35, o.z + 1.24), y0: 0, y1: 1.45 });
  return list;
}
export const world = (f) => at(f.poly, f.x, f.z);
// The highest thing under a footprint, skipping whatever is in the hand.
export function surface(K, poly, skip = new Set(), fixed = []) {
  let top = 0;
  for (const p of fixed) if (p.y1 > top && push(p.poly, poly)) top = p.y1;
  for (const o of K.items.values()) {
    if (o.held != null || skip.has(o.id) || (o.in != null && skip.has(o.in))) continue;
    if (o.kind === 'food') { if ((o.y || 0) + o.h > top && push(world(o), poly)) top = (o.y || 0) + o.h; }
    else if (o.kind === 'tool') { const t = (o.y || 0) + (o.type === 'lid' ? 0.45 : 0.16); if (t > top && push(at(circle(o.type === 'lid' ? o.r : 0.25), o.x, o.z), poly)) top = t; }
    else for (const p of parts(o)) if (p.y1 > top && push(p.poly, poly)) top = p.y1;
  }
  return top;
}

// One pass of settling everything that nobody is holding.
export function arrange(K, SPOT, BURNERS, KNOBS) {
  const all = [...K.items.values()], fixed = fixtures(K, SPOT, KNOBS), solidParts = new Map(), outline = (o) => solidParts.get(o) || (solidParts.set(o, parts(o)), solidParts.get(o)), free = all.filter((o) => o.held == null);
  const follow = (v) => { for (const c of all) if (c.in === v.id && c.held == null) { c.x = v.x + (c.ox || 0); c.z = v.z + (c.oz || 0); } };
  const bound = (o, r) => { o.x = clamp(o.x, -8.7 + r, 8.7 - r); o.z = clamp(o.z, -4.95 + r, 5 - r * 0.5); };
  // Pots, pans, dishes and bottles: whichever was put down last makes way.
  const solid = free.filter((o) => o.kind === 'vessel' || o.kind === 'pour').sort((a, b) => (a.placed || 0) - (b.placed || 0) || a.id - b.id), done = [];
  for (const o of solid) {
    const burner = (o.type === 'pan' || o.type === 'pot') && BURNERS.some((b) => Math.hypot(b.x - o.x, b.z - o.z) < 0.05 && !done.some((d) => (d.type === 'pan' || d.type === 'pot') && Math.hypot(b.x - d.x, b.z - d.z) < 0.1));
    const board = o.kind === 'pour' && all.find((v) => v.type === 'board' && v.held == null && push(parts(v)[0].poly, parts(o)[0].poly));
    o.y = burner ? GRATE : board ? (board.y || 0) + VESSEL.board.rim : 0;
    if (!burner) {
      const x0 = o.x, z0 = o.z;
      for (let n = 0; n < 12; n++) {
        let moved = false;
        for (const q of [...fixed, ...done.filter((d) => !(o.kind === 'pour' && d.type === 'board')).flatMap(outline)]) for (const p of parts(o)) {
          if (p.y1 <= q.y0 + 0.01 || p.y0 >= q.y1 - 0.01) continue;
          const m = push(q.poly, p.poly); if (m && m[2] > 0.02) { o.x += m[0]; o.z += m[1]; moved = true; break; }
        }
        bound(o, o.kind === 'pour' ? 0.36 : o.r);
        if (!moved) break;
        if (n === 11) {                                        // wedged: take the nearest clear spot
          const clear = () => !parts(o).some((p) => [...fixed, ...done.flatMap(outline)].some((q) => p.y1 > q.y0 + 0.01 && p.y0 < q.y1 - 0.01 && push(q.poly, p.poly)?.[2] > 0.02));
          search: for (let d = 0.4; d < 9; d += 0.4) for (let a = 0; a < 6.28; a += 0.4) { o.x = x0 + Math.cos(a) * d; o.z = z0 + Math.sin(a) * d; bound(o, o.r); if (clear()) break search; }
        }
      }
      if (o.kind === 'vessel' && (o.x !== x0 || o.z !== z0)) follow(o);
    }
    done.push(o);
  }
  const standing = done.filter((o) => o.type !== 'board').flatMap(outline);
  // Food: side by side if there is room, on top of each other if there is not.
  const groups = new Map();
  for (const f of free) if (f.kind === 'food') { const k = f.in != null && K.items.has(f.in) ? f.in : 0; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(f); }
  for (const [vid, list] of groups) {
    const v = vid ? K.items.get(vid) : null, spec = v && VESSEL[v.type];
    const floor = v ? (v.held == null ? v.y || 0 : v.y || 0) + spec.floor : 0;
    list.sort((a, b) => (a.y || 0) - (b.y || 0) || a.id - b.id);
    // While there is room on the bottom, nothing stays perched on top of anything else.
    const roomy = !v || !spec.room || list.reduce((a, f) => a + area(f.poly), 0) < 0.85 * Math.PI * (v.r * spec.room) ** 2;
    if (!v || v.held == null) for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        if (Math.hypot(a.x - b.x, a.z - b.z) > a.r * 1.6 + b.r * 1.6 || (!roomy && ((b.y || 0) >= (a.y || 0) + a.h - 0.02 || (a.y || 0) >= (b.y || 0) + b.h - 0.02))) continue;
        const m = push(world(a), world(b)); if (!m || m[2] < 0.01) continue;
        if (a.x === b.x && a.z === b.z) { b.x += 0.02 * ((b.id % 5) - 2 || 1); b.z += 0.02 * ((b.id % 3) - 1 || 1); }
        const k = Math.min(0.5, 0.12 / m[2]);
        a.x -= m[0] * k; a.z -= m[1] * k; b.x += m[0] * k; b.z += m[1] * k;
      }
      for (const f of list) {
        if (spec && spec.room) {                                   // the walls of a round dish
          let worst = 0, dx = 0, dz = 0; const room = v.r * spec.room;
          for (const [x, z] of world(f)) { const d = Math.hypot(x - v.x, z - v.z); if (d - room > worst) { worst = d - room; dx = (x - v.x) / d; dz = (z - v.z) / d; } }
          const off = Math.hypot(f.x - v.x, f.z - v.z); worst = Math.min(worst, off);          // too big to fit: stay in the middle
          f.x -= dx * worst; f.z -= dz * worst;
        } else if (v) { const w = v.r * (v.type === 'board' ? 1.1 : 1), d = v.r * (v.type === 'board' ? 0.75 : 0.7); f.x = clamp(f.x, v.x - w + 0.15, v.x + w - 0.15); f.z = clamp(f.z, v.z - d + 0.15, v.z + d - 0.15); }
        else {
          for (const q of [...fixed, ...standing]) { if (q.y0 >= f.h || q.y1 <= 0) continue; const m = push(q.poly, world(f)); if (m) { f.x += m[0]; f.z += m[1]; } }
          bound(f, f.r * 0.7);
        }
        if (v) { f.ox = f.x - v.x; f.oz = f.z - v.z; }
      }
    }
    const placed = [];
    for (const f of list) {
      let y = floor; const p = world(f);
      if (!v) for (const b of done) if (b.type === 'board' && push(parts(b)[0].poly, p)) y = Math.max(y, (b.y || 0) + VESSEL.board.rim);
      for (const q of placed) { if (Math.hypot(q.f.x - f.x, q.f.z - f.z) > q.f.r * 1.6 + f.r * 1.6) continue; const m = push(q.p, p); if (m && m[2] > 0.09) y = Math.max(y, q.f.y + q.f.h); }
      f.y = y; placed.push({ f, p });
    }
  }
  // Tools lie on top of whatever is under them. A lid sits on its pan.
  for (const t of free) if (t.kind === 'tool') {
    if (t.type === 'lid') {
      const v = all.find((p) => (p.type === 'pan' || p.type === 'pot') && p.held == null && Math.hypot(p.x - t.x, p.z - t.z) < 0.5);
      if (v) { let y = (v.y || 0) + VESSEL[v.type].rim; for (const c of all) if (c.in === v.id && c.kind === 'food') y = Math.max(y, c.y + c.h); t.y = y; continue; }
    }
    const reach = t.type === 'lid' ? circle(t.r * 0.8) : circle(0.22);
    const spots = t.type === 'lid' ? [[0, 0]] : [[0, -0.6], [0, 0], [0, 0.6]].map(([x, z]) => [x * Math.cos(t.yaw || 0) + z * Math.sin(t.yaw || 0), z * Math.cos(t.yaw || 0) - x * Math.sin(t.yaw || 0)]);
    const dish = all.find((v) => v.kind === 'vessel' && v.type !== 'board' && v.held == null && Math.hypot(v.x - t.x, v.z - t.z) < v.r * 0.8);
    let y = dish ? (dish.y || 0) + VESSEL[dish.type].floor : 0;
    for (const [dx, dz] of spots) {
      const p = at(reach, t.x + dx, t.z + dz);
      for (const o of done) { if (o === dish) continue; for (const q of outline(o)) if (push(q.poly, p)) y = Math.max(y, q.y1); }
      for (const c of all) if (c.kind === 'food' && c.held == null && Math.abs(c.x - p[0][0]) < 2 && Math.abs(c.z - p[0][1]) < 2 && push(world(c), p)) y = Math.max(y, c.y + c.h);
      for (const q of fixed) if (push(q.poly, p)) y = Math.max(y, q.y1);
    }
    t.y = y;
  }
}

// Whatever is in a hand is carried over the top of everything else. Cheap enough to run every frame.
export function carry(K, SPOT, KNOBS) {
  const all = [...K.items.values()], fixed = fixtures(K, SPOT, KNOBS);
  // Whatever is in a hand is carried over the top of everything else.
  for (const h of K.hands.values()) {
    const o = h.holding && K.items.get(h.holding), group = o ? [o, ...(h.also || []).map((a) => K.items.get(a.id)).filter(Boolean)] : [], skip = new Set(group.map((g) => g.id));
    if (o) {
      const foot = o.kind === 'food' ? world(o) : o.kind === 'vessel' ? parts({ ...o, y: 0 })[0].poly : at(circle(0.35), o.x, o.z);
      const lean = Math.abs(Math.sin((o.tilt || 0) * Math.PI / 180)) * (o.kind === 'vessel' ? o.r : 0.6);
      const y = surface(K, foot, skip, fixed) + (o.kind === 'tool' ? 0.16 : 0.3) + lean;
      for (const g of group) g.y = y;
      if (o.kind === 'vessel') { for (const c of all) if (c.in === o.id && c.kind === 'food') c.y = y + VESSEL[o.type].floor; }
      h.y = y + (o.kind === 'food' ? o.h : o.kind === 'pour' ? 1.3 : o.kind === 'tool' ? 0.25 : VESSEL[o.type].rim) + 0.15;
    } else h.y = surface(K, at(circle(0.3), h.x, h.z), skip, fixed) + (h.grip ? 0.2 : 0.8);
    // hands pass over one another, never through
    for (const k of K.hands.values()) { if (k === h) break; if (Math.hypot(k.x - h.x, k.z - h.z) < 0.6) h.y = Math.max(h.y, (k.y || 0) + 0.45); }
  }
}

// ---- the knife ----
// The blade runs from 0.9 behind the hand to 0.65 in front of it, turned as the wrist is.
export function blade(k) { const s = Math.sin(k.yaw || 0), c = Math.cos(k.yaw || 0); return [[k.x - s * 0.91, k.z - c * 0.91], [k.x + s * 0.65, k.z + c * 0.65]]; }
// Cuts one piece of food along the blade. Gives back the two outlines, or null if the blade misses or only shaves it.
export function slice(f, knife) {
  const [a, b] = blade(knife), w = world(f); if (!crosses(w, a, b)) return null;
  const nx = Math.cos(knife.yaw || 0), nz = -Math.sin(knife.yaw || 0);
  const one = clip(w, a[0], a[1], nx, nz), two = clip(w, a[0], a[1], -nx, -nz);
  if (one.length < 3 || two.length < 3 || area(one) < 0.025 || area(two) < 0.025) return null;
  return { n: [nx, nz], halves: [one, two].map((p) => { const [x, z] = centroid(p); return { x, z, area: area(p), poly: p.map(([u, v]) => [u - x, v - z]) }; }) };
}
// What judging and naming see: the pieces of one carrot count as one carrot.
export function together(list) {
  const by = new Map();
  for (const f of list) { const k = f.src ?? f.id; if (!by.has(k)) by.set(k, []); by.get(k).push(f); }
  return [...by.values()].map((g) => {
    if (g.length === 1) return g[0];
    const mass = g.reduce((a, f) => a + f.mass, 0) || 1, mean = (k) => g.reduce((a, f) => a + f[k] * f.mass, 0) / mass, season = {};
    for (const f of g) for (const t in f.season) season[t] = (season[t] || 0) + f.season[t];
    const any = (k) => g.some((f) => f[k]);
    return { ...g[0], mass, season, core: mean('core'), a: mean('a'), b: mean('b'), stirred: mean('stirred'), temp: Math.max(...g.map((f) => f.temp)), cut: Math.max(...g.map((f) => f.cut)), raw: any('raw'), shells: any('shells'), fried: any('fried'), grated: g.reduce((a, f) => a + (f.grated || 0), 0), buttered: g.reduce((a, f) => a + (f.buttered || 0), 0), whole: g[0].whole };
  });
}
export const fullMass = (f) => f.whole || PANTRY[f.key]?.g || f.mass;
