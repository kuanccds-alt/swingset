// Finds the beat in a song the player brings, and puts arrows on it. No DOM. The file never leaves the computer.
import { arrows, random, levelOf } from './songs.js';
const HOP = 512;
export function analyse(samples, rate) {
  // how much louder each slice is than the one before: drum hits and new notes stand out
  const n = Math.floor(samples.length / HOP), flux = new Float32Array(n);
  let prevLow = 0, prevHigh = 0, low = 0;
  for (let i = 0; i < n; i++) {
    let l = 0, h = 0;
    for (let k = i * HOP, e = k + HOP; k < e; k++) { low += (samples[k] - low) * 0.03; l += low * low; const d = samples[k] - (samples[k - 1] || 0); h += d * d; }
    l = Math.log(1 + 100 * Math.sqrt(l / HOP)); h = Math.log(1 + 100 * Math.sqrt(h / HOP));
    flux[i] = Math.max(0, l - prevLow) * 1.5 + Math.max(0, h - prevHigh); prevLow = l; prevHigh = h;
  }
  const fps = rate / HOP, mean = flux.reduce((a, b) => a + b, 0) / (n || 1), at = (x) => { const i = Math.floor(x); return i >= 0 && i + 1 < n ? flux[i] + (flux[i + 1] - flux[i]) * (x - i) : 0; };
  // the tempo is the spacing at which the hits line up best (70 to 180 a minute, leaning to the middle)
  let best = { score: -1, bpm: 120, phase: 0 };
  for (let bpm = 70; bpm <= 180; bpm += 0.25) {
    const step = fps * 60 / bpm; let top = -1, phase = 0;
    for (let p = 0; p < step; p += 1) { let s = 0, c = 0; for (let x = p; x < n; x += step, c++) s += Math.max(at(x), at(x - 1), at(x + 1)); if (s / c > top) { top = s / c; phase = p; } }
    const score = top * Math.exp(-0.5 * Math.pow(Math.log2(bpm / 120) / 0.9, 2));
    if (score > best.score) best = { score, bpm, phase };
  }
  return { flux, fps, mean, bpm: best.bpm, offset: (best.phase + 0.5) / fps };
}
// Arrows on the loudest beats and half-beats, as many a second as the level asks for, and not the same ones every game.
export function myChart(a, duration, level, seed) {
  const lv = levelOf(level), beat = 60 / a.bpm, max = Math.min(duration, 210), rnd = random(seed * 53), spots = [];
  const loud = (t) => { let m = 0; const c = Math.round(t * a.fps); for (let i = c - 3; i <= c + 3; i++) m = Math.max(m, a.flux[i] || 0); return m; };
  for (let k = 0, t = a.offset; t < max - 0.5; t = a.offset + ++k * beat / 2) {
    const l = loud(t);
    if (t >= 2.5 && l > a.mean * (k % 2 ? 2.5 : 1.2)) spots.push({ t, key: l * (k % 2 ? 0.4 : 1) * (0.5 + rnd()) });
  }
  const times = [], want = Math.round(lv.rate * (max - 3));
  for (const s of spots.sort((x, y) => y.key - x.key)) { if (times.length >= want) break; if (times.every((t) => Math.abs(t - s.t) >= lv.gap - 0.01)) times.push(s.t); }
  times.sort((x, y) => x - y);
  const d = arrows(times, level, seed, beat);
  return { beat, plan: [], notes: times.map((t, i) => ({ t, d: d[i] })), end: max + 0.6, first: a.offset % beat };
}
