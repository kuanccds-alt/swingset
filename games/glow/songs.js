// Turns a tune into arrows, and scores them. No DOM, so it can be tested on its own.
// Directions: 0 up, 1 right, 2 down, 3 left, then the diagonals 4 up-right, 5 down-right, 6 down-left, 7 up-left.
// The opposite of any direction d is d ^ 2.
import { TUNES } from './tunes.js';
const Q = Math.PI / 4;
export const ANGLE = [2 * Q, 0, -2 * Q, 4 * Q, Q, -Q, -3 * Q, 3 * Q];
export const ARROWS = ['↑', '→', '↓', '←', '↗', '↘', '↙', '↖'];
export const DIRS = ['UP', 'RIGHT', 'DOWN', 'LEFT', 'UP RIGHT', 'DOWN RIGHT', 'DOWN LEFT', 'UP LEFT'];
export const COLORS = ['#19e6ff', '#ffb81f', '#ff2fb4', '#7dff3c', '#a56bff', '#ff4545', '#4d7dff', '#e8ecff'];
export const WINDOW = { perfect: 0.12, good: 0.27 };
// The ladder from gentle to busy. Any song can be played on any step.
// rate: arrows a second once the song gets going. gap: fewest seconds between two. slant: share of phrases with diagonals.
// reach: how many degrees off a swipe may be (tighter once diagonals are in play). ahead: seconds an arrow is on screen.
export const LEVELS = [
  { name: 'Easy 1', about: 'gentle, straight arrows only', rate: 0.75, gap: 0.8, slant: 0, reach: 62, ahead: 2.5, pairs: true, win: { perfect: 0.14, good: 0.31 } },
  { name: 'Easy 2', about: 'a little busier, straight arrows only', rate: 0.95, gap: 0.65, slant: 0, reach: 62, ahead: 2.4, pairs: true, win: { perfect: 0.14, good: 0.3 } },
  { name: 'Easy 3', about: 'any order of straight arrows', rate: 1.15, gap: 0.55, slant: 0, reach: 60, ahead: 2.25, win: { perfect: 0.13, good: 0.29 } },
  { name: 'Medium 1', about: 'faster, straight arrows only', rate: 1.38, gap: 0.45, slant: 0, reach: 58, ahead: 2.1, win: WINDOW },
  { name: 'Medium 2', about: 'fast, straight arrows only', rate: 1.62, gap: 0.37, slant: 0, reach: 56, ahead: 1.95, win: WINDOW },
  { name: 'Medium 3', about: 'fast, with a few diagonals', rate: 1.75, gap: 0.37, slant: 0.15, reach: 45, ahead: 1.95, win: WINDOW },
  { name: 'Hard 1', about: 'plenty of diagonals', rate: 1.95, gap: 0.37, slant: 0.35, reach: 41, ahead: 1.9, win: WINDOW },
  { name: 'Hard 2', about: 'the busiest, plenty of diagonals', rate: 2.35, gap: 0.34, slant: 0.42, reach: 43, ahead: 1.8, win: { perfect: 0.13, good: 0.29 } },
];
export const START = 2;                                       // where a new player begins: Easy 3
export const levelOf = (i) => LEVELS[i] || LEVELS[START];
const off = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
export const matches = (angle, d, reach = 62) => off(angle, ANGLE[d]) < reach * Math.PI / 180;
// which direction a swipe was, out of the four straight ones or all eight
export const nearest = (angle, ways = 8) => { let best = 0; for (let d = 1; d < ways; d++) if (off(angle, ANGLE[d]) < off(angle, ANGLE[best])) best = d; return best; };
export const SONGS = TUNES;

const PC = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
export const midiOf = (n) => { const m = /^([A-G]#?)(\d)$/.exec(n); if (!m) throw new Error('note ' + n); return 12 * (+m[2] + 1) + PC[m[1]]; };
export function chordOf(c) {
  const m = /^([A-G]#?)(m?)(7?)$/.exec(c); if (!m) throw new Error('chord ' + c);
  return { root: PC[m[1]], notes: [0, m[2] ? 3 : 4, 7, ...(m[3] ? [10] : [])] };
}
const bars = (tune) => tune.split('|').map((bar) => { let at = 0; return bar.trim().split(/\s+/).map((tok) => { const [n, len = '1'] = tok.split(':'); const o = { at, len: +len, midi: n === '-' ? null : midiOf(n) }; at += o.len; return o; }); });

// ---- arrows ----
// Every run of four arrows without three of a kind in a row: a little over two hundred phrases, dealt like cards.
export const PHRASES = [];
for (let i = 0; i < 256; i++) { const p = [i >> 6 & 3, i >> 4 & 3, i >> 2 & 3, i & 3]; if (!((p[0] === p[1] && p[1] === p[2]) || (p[1] === p[2] && p[2] === p[3]))) PHRASES.push(p); }
const opposite = (a, b) => (a ^ b) === 2;
const MIRROR = [0, 3, 2, 1, 7, 6, 5, 4];                       // left and right swapped
// the same phrases turned 45 degrees, in whole or from half way
export const DIAGONAL = PHRASES.flatMap((p) => [p.map((d) => d + 4), [p[0], p[1], p[2] + 4, p[3] + 4]]);
// Easy songs keep to there-and-back pairs and doubles, so there is always a natural way back.
const GENTLE = PHRASES.filter(([a, b, c, d]) => (a === b || opposite(a, b)) && (c === d || opposite(c, d)));
export const random = (s) => { let x = (s % 2147483646) + 1; return () => { x = (x * 48271) % 2147483647; return x / 2147483647; }; };
function dealer(pool, rnd) {
  let deck = [];
  return () => { if (!deck.length) { deck = pool.slice(); for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; } } return deck.pop(); };
}
// Gives each time an arrow. A new order every game.
export function arrows(times, level, seed, approachBeat = 0.5) {
  const lv = levelOf(level), rnd = random(seed), straight = dealer(lv.pairs ? GENTLE : PHRASES, rnd), slant = dealer(DIAGONAL, rnd), out = [];
  const deal = () => (rnd() < lv.slant ? slant() : straight());
  let phrase = [], k = 4, last = null, prevT = -9;
  for (const t of times) {
    if (k >= phrase.length) {
      // sometimes answer the last phrase with its mirror image, which feels like part of the tune
      phrase = phrase.length && rnd() < 0.25 ? phrase.map((d) => MIRROR[d]) : deal(); k = 0;
    }
    let d = phrase[k++];
    if (t - prevT < approachBeat * 0.8 && d === last) d ^= 2;          // too quick to swipe the same way twice
    out.push(d); last = d; prevT = t;
  }
  return out;
}
// The rhythm. Each bar has eight half-beats; the strong beats and the notes of the tune are likeliest to get an arrow.
const PULSE = [1, 0.22, 0.6, 0.22, 0.85, 0.22, 0.6, 0.3];
// `want` arrows in this bar, on average. A fraction left over becomes an extra arrow that often.
function rhythm(rnd, want, notes, wide) {                     // wide: half-beats are too close together to swipe both
  const count = Math.floor(want + rnd());
  const order = PULSE.map((w, i) => ({ at: i / 2, key: Math.pow(rnd(), 1 / ((wide && i % 2 ? 0.04 : w) + (notes.some((n) => Math.abs(n.at - i / 2) < 0.13) && !(wide && i % 2) ? 1.1 : 0))) }))
    .sort((a, b) => b.key - a.key).map((x) => x.at);                                  // most preferred first
  return { order, count: Math.max(1, count) };
}
export function build(song, seed = 1, level = START) {
  const tune = song.make ? { ...song, ...song.make(seed) } : song;
  const lv = levelOf(level), beat = 60 / tune.bpm, rnd = random(seed * 977 + 13), plan = [], times = [];
  let t = 0, n = 0, before = null;
  for (const [name, a, b, octave] of tune.form) {
    if (name === 'intro') { const first = tune.parts[tune.form[1][0]].chords.split(' '); for (let i = 0; i < a; i++, t += 4 * beat) plan.push({ t, intro: true, big: false, lead: 'piano', notes: [], chords: first[i % first.length].split('_').map(chordOf), first: i === 0, last: i === a - 1 }); continue; }
    const part = tune.parts[name], mel = bars(part.tune), chords = part.chords.split(' ');
    // the first part of a song starts a little calmer
    const opening = n++ === 0, gap = opening ? lv.gap * 1.25 : lv.gap, want = lv.rate * 4 * beat * (opening ? 0.75 : 1);
    mel.forEach((bar, i) => {
      const notes = bar.filter((x) => x.midi !== null).map((x) => ({ at: x.at, len: x.len, midi: x.midi + 12 * (octave || 0) }));
      plan.push({ t, intro: false, big: b === 'big', lead: a, notes, chords: chords[i].split('_').map(chordOf), first: i === 0, last: i === mel.length - 1 });
      // now and then a bar echoes the rhythm of the one before, so it can be felt coming
      const picked = before && rnd() < 0.3 ? before : rhythm(rnd, want, notes, beat / 2 < gap); before = picked;
      const here = [];
      for (const at of picked.order) { if (here.length >= picked.count) break; const when = t + at * beat; if ((!times.length || when - times[times.length - 1] >= gap - 0.01) && here.every((x) => Math.abs(x - when) >= gap - 0.01)) here.push(when); }
      times.push(...here.sort((x, y) => x - y));
      t += 4 * beat;
    });
  }
  plan.push({ t, outro: true, big: true, lead: 'piano', notes: [], chords: plan[plan.length - 1].chords.slice(-1), first: true, last: true });
  const d = arrows(times, level, seed * 31 + tune.bpm, beat);
  return { beat, plan, notes: times.map((when, i) => ({ t: when, d: d[i] })), end: t + 4 * beat + 0.4 };
}

// Scoring for one player on one chart. Times are seconds into the song.
export class Track {
  constructor(notes, level = START) { const lv = levelOf(level); this.reach = lv.reach; this.win = lv.win; this.notes = notes.map((n) => ({ ...n, hit: null })); this.i = 0; this.score = this.combo = this.best = this.points = 0; this.count = { perfect: 0, good: 0, miss: 0 }; this.lag = 0.09; this.recent = []; }
  // A swipe heard at `now` that peaked `age` seconds before the phone sent it. Returns the note it cut, if any.
  swipe(angle, now, age) {
    const at = now - age - this.lag;
    this.recent = this.recent.filter((t) => now - t < 1.5); this.recent.push(now);
    if (this.recent.length > 10) return null;                     // shaking the phone about cuts nothing
    let found = null;
    for (let i = this.i; i < this.notes.length && this.notes[i].t - at <= this.win.good; i++) {
      const n = this.notes[i];
      if (!n.hit && at - n.t <= this.win.good && matches(angle, n.d, this.reach) && (!found || Math.abs(n.t - at) < Math.abs(found.t - at))) found = n;
    }
    if (!found) return null;
    const err = at - found.t;
    found.hit = Math.abs(err) <= this.win.perfect ? 'perfect' : 'good'; found.err = err;
    // learn this phone's delay, so a slow link isn't the player's fault
    this.lag = Math.min(0.32, Math.max(0, this.lag + err * 0.18));
    this.count[found.hit]++; this.combo++; this.best = Math.max(this.best, this.combo);
    this.score += (found.hit === 'perfect' ? 100 : 60) * this.mult; this.points += found.hit === 'perfect' ? 1 : 0.7;
    return found;
  }
  // Notes that have gone by.
  sweep(now) {
    const gone = [];
    while (this.i < this.notes.length) {
      const n = this.notes[this.i];
      if (!n.hit) { if (now < n.t + this.win.good + this.lag + 0.12) break; n.hit = 'miss'; this.count.miss++; this.combo = 0; gone.push(n); }
      this.i++;
    }
    return gone;
  }
  get mult() { return Math.min(4, 1 + Math.floor(this.combo / 8)); }
  get accuracy() { return this.notes.length ? this.points / this.notes.length : 0; }
  get grade() { const a = this.accuracy; return a > 0.95 ? 'S' : a > 0.85 ? 'A' : a > 0.7 ? 'B' : a > 0.5 ? 'C' : 'D'; }
}
