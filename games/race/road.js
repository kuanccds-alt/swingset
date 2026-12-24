// Turns a track definition into evenly spaced samples, each with its own forward/right/up frame.
// This is what lets the road climb, bank, loop and roll upside down.
import * as THREE from './vendor/three.module.js';

export const HALF = 11;   // road half-width
export const WALL = 15.5; // barrier
export const N = 2000;
const Y = new THREE.Vector3(0, 1, 0);
const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

export function buildPath(def) {
  const curve = new THREE.CatmullRomCurve3(def.ctrl.map((p) => new THREE.Vector3(...p)), true, 'centripetal');
  const M = 4000, P = [], T = [], U = [], H = [];
  for (let i = 0; i < M; i++) P.push(curve.getPointAt(i / M));
  for (let i = 0; i < M; i++) {
    const t = P[(i + 1) % M].clone().sub(P[(i + M - 1) % M]).normalize();
    T.push(t); H.push(Math.atan2(t.x, t.z));
  }
  // banked corners, from how fast the heading turns (positive bank leans into a right turn)
  const step = curve.getLength() / M;
  const raw = H.map((h, i) => -Math.atan2(Math.sin(H[(i + 6) % M] - H[(i + M - 6) % M]), Math.cos(H[(i + 6) % M] - H[(i + M - 6) % M])) / (12 * step));
  for (let i = 0; i < M; i++) {
    let k = 0; for (let o = -40; o <= 40; o += 4) k += raw[(i + o + M) % M]; k /= 21;
    const u = i / M;
    let roll = Math.max(-0.55, Math.min(0.55, k * 22)) * Math.min(1, Math.min(u, 1 - u) * 25);
    for (const [a, b] of def.twists) if (u > a && u < b) roll += smooth((u - a) / (b - a)) * Math.PI * 2;
    const up = Y.clone().addScaledVector(T[i], -T[i].y).normalize();
    U.push(up.applyAxisAngle(T[i], roll));
  }
  // splice vertical loops in; each one drifts sideways so its entry and exit do not collide
  const pts = [], ups = [], head = [], glue = [];
  const twisted = (i) => def.twists.some(([a, b]) => i / M > a - 0.012 && i / M < b + 0.012);
  const loops = def.loops.map(([u, r]) => ({ at: Math.round(u * M), r }));
  const side = WALL * 2 + 11, ease = Math.round(130 / step);
  for (let i = 0; i < M; i++) {
    const off = new THREE.Vector3();
    for (const l of loops) {
      const d = i - l.at;
      if (d > 0 && d < ease) {
        const t0 = T[l.at], right = new THREE.Vector3(-t0.z, 0, t0.x).normalize();
        off.addScaledVector(right, side * (1 - smooth(d / ease)));
      }
    }
    const loop = loops.find((l) => l.at === i);
    if (loop) {
      const t0 = T[i].clone().setY(0).normalize(), right = new THREE.Vector3(-t0.z, 0, t0.x), steps = 140;
      for (let s = 0; s <= steps; s++) {
        const a = (s / steps) * Math.PI * 2;
        pts.push(P[i].clone().addScaledVector(t0, Math.sin(a) * loop.r).addScaledVector(Y, (1 - Math.cos(a)) * loop.r).addScaledVector(right, side * smooth(s / steps)));
        ups.push(Y.clone().multiplyScalar(Math.cos(a)).addScaledVector(t0, -Math.sin(a)));
        head.push(H[i]); glue.push(true);
      }
      continue;
    }
    pts.push(P[i].clone().add(off)); ups.push(U[i]); head.push(H[i]);
    glue.push(twisted(i) || loops.some((l) => Math.abs(i - l.at) * step < 25));
  }
  // resample evenly
  const dist = [0];
  for (let i = 1; i <= pts.length; i++) dist.push(dist[i - 1] + pts[i % pts.length].distanceTo(pts[i - 1]));
  const length = dist[pts.length], seg = length / N;
  const S = [];
  for (let i = 0, j = 0; i < N; i++) {
    const want = i * seg;
    while (dist[j + 1] < want) j++;
    const f = (want - dist[j]) / (dist[j + 1] - dist[j] || 1), k = (j + 1) % pts.length;
    S.push({ p: pts[j].clone().lerp(pts[k], f), u: ups[j].clone().lerp(ups[k], f), h: head[j], glue: glue[j] });
  }
  for (let i = 0; i < N; i++) {
    const s = S[i];
    s.t = S[(i + 1) % N].p.clone().sub(S[(i + N - 1) % N].p).normalize();
    s.u.addScaledVector(s.t, -s.u.dot(s.t)).normalize();
    s.r = new THREE.Vector3().crossVectors(s.t, s.u);
  }
  // k = how sharply the road turns (seen from the driver), used to keep karts following it
  for (let i = 0; i < N; i++) S[i].k = S[(i + 2) % N].t.clone().sub(S[(i + N - 2) % N].t).dot(S[i].r) / (4 * seg);
  const forks = findForks(S, def);
  const glides = findGlides(S, def, forks);
  return { S, length, seg, forks, glides };
}

// ── split routes and glider jumps are put on the calmest free stretches of each circuit ──
export const FORK = { len: 130, half: 10, base: 5.5, spread: 14, rise: 9 };
export const bell = (t) => smooth(t / 0.32) * smooth((1 - t) / 0.32);
function calm(S, from, len, maxBend) {
  let sum = 0;
  for (let i = from - 8; i < from + len + 8; i++) {
    const s = S[((i % N) + N) % N];
    if (s.glue || s.u.y < 0.6 || Math.abs(s.k) > maxBend) return Infinity;
    sum += Math.abs(s.k);
  }
  return sum;
}
const inTunnel = (def, from, len) => (def.tunnels || []).some(([a, b]) => from < b * N + 10 && from + len > a * N - 10);
function clearOfOthers(S, from, len) { // a split is wide: nothing else may pass close by
  for (let i = from; i < from + len; i += 4) for (let j = 0; j < N; j += 3) {
    const along = Math.min(Math.abs(j - i), N - Math.abs(j - i));
    if (along < 90) continue;
    const a = S[i].p, b = S[j].p;
    if ((a.x - b.x) ** 2 + (a.z - b.z) ** 2 < 45 * 45 && Math.abs(a.y - b.y) < 18) return false;
  }
  return true;
}
function findForks(S, def) {
  const found = [];
  for (const maxBend of [0.022, 0.03, 0.04, 0.055]) {
    const options = [];
    for (let a = 60; a < N - FORK.len - 60; a += 6) {
      const score = calm(S, a, FORK.len, maxBend);
      if (score < Infinity && !inTunnel(def, a, FORK.len) && clearOfOthers(S, a, FORK.len)) options.push({ a, score });
    }
    options.sort((x, y) => x.score - y.score);
    for (const o of options) if (found.length < 3 && found.every((f) => Math.abs(f.a - o.a) > FORK.len + 60)) found.push({ a: o.a, len: FORK.len });
    if (found.length === 3) break;
  }
  return found.sort((x, y) => x.a - y.a);
}
function findGlides(S, def, forks) {
  const len = 85, options = [];
  for (let a = 60; a < N - len - 30; a += 5) {
    const score = calm(S, a, len, 0.04);
    if (score < Infinity && !inTunnel(def, a, len) && forks.every((f) => a + len + 20 < f.a || a - 20 > f.a + f.len)) options.push({ a, score });
  }
  options.sort((x, y) => x.score - y.score);
  const out = [];
  for (const o of options) if (out.length < 3 && out.every((g) => Math.abs(g.a - o.a) > 420)) out.push({ a: o.a, len });
  return out;
}
