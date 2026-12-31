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
const off = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
// How far off a swipe may be. Easy has only straight arrows, so it is generous; with diagonals in play it has to be tighter.
export const REACH = { Easy: 62, Medium: 40, Hard: 40 };
export const matches = (angle, d, reach = 62) => off(angle, ANGLE[d]) < reach * Math.PI / 180;
// which direction a swipe was, out of the four straight ones or all eight
export const nearest = (angle, ways = 8) => { let best = 0; for (let d = 1; d < ways; d++) if (off(angle, ANGLE[d]) < off(angle, ANGLE[best])) best = d; return best; };
export const SONGS = TUNES.map((t) => ({ ...t, approach: t.level === 'Easy' ? 2.3 : t.level === 'Medium' ? 2 : 1.8 }));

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
const SHARE = { Easy: 0, Medium: 0.35, Hard: 0.5 };                    // how many phrases bring diagonals
// Easy songs keep to there-and-back pairs and doubles, so there is always a natural way back.
const GENTLE = PHRASES.filter(([a, b, c, d]) => (a === b || opposite(a, b)) && (c === d || opposite(c, d)));
export const random = (s) => { let x = (s % 2147483646) + 1; return () => { x = (x * 48271) % 2147483647; return x / 2147483647; }; };
function dealer(pool, rnd) {
  let deck = [];
  return () => { if (!deck.length) { deck = pool.slice(); for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; } } return deck.pop(); };
}
// Gives each time an arrow. A new order every game.
export function arrows(times, level, seed, approachBeat = 0.5) {
  const rnd = random(seed), straight = dealer(level === 'Easy' ? GENTLE : PHRASES, rnd), slant = dealer(DIAGONAL, rnd), out = [];
  const deal = () => (rnd() < SHARE[level] ? slant() : straight());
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
const GAP = { Easy: [1.6, 0.82], Medium: [0.75, 0.37], Hard: [0.6, 0.3] };     // fewest seconds between arrows: opening, later
export function build(song, seed = 1) {
  const beat = 60 / song.bpm, plan = [], times = [];
  let t = 0, n = 0;
  for (const [name, a, b, octave] of song.form) {
    if (name === 'intro') { const first = song.parts[song.form[1][0]].chords.split(' '); for (let i = 0; i < a; i++, t += 4 * beat) plan.push({ t, intro: true, big: false, lead: 'piano', notes: [], chords: first[i % first.length].split('_').map(chordOf), first: i === 0, last: i === a - 1 }); continue; }
    const part = song.parts[name], mel = bars(part.tune), chords = part.chords.split(' ');
    const [shortest, short] = GAP[song.level], gap = n++ === 0 ? shortest : short;
    mel.forEach((bar, i) => {
      const notes = bar.filter((x) => x.midi !== null).map((x) => ({ at: x.at, len: x.len, midi: x.midi + 12 * (octave || 0) }));
      plan.push({ t, intro: false, big: b === 'big', lead: a, notes, chords: chords[i].split('_').map(chordOf), first: i === 0, last: i === mel.length - 1 });
      // arrows follow the tune, thinned to what the level can swipe; long notes are filled from the beat
      const want = notes.map((x) => x.at);
      if (song.level !== 'Easy') for (let q = 0; q < 4; q++) if (!notes.some((x) => Math.abs(x.at - q) < 0.6) && (song.level === 'Hard' || q % 2 === 0)) want.push(q);
      for (const at of want.sort((x, y) => x - y)) { const when = t + at * beat; if (!times.length || when - times[times.length - 1] >= gap - 0.01) times.push(when); }
      t += 4 * beat;
    });
  }
  plan.push({ t, outro: true, big: true, lead: 'piano', notes: [], chords: plan[plan.length - 1].chords.slice(-1), first: true, last: true });
  const d = arrows(times, song.level, seed * 31 + song.bpm, beat);
  return { beat, plan, notes: times.map((when, i) => ({ t: when, d: d[i] })), end: t + 4 * beat + 0.4 };
}

// Scoring for one player on one chart. Times are seconds into the song.
export class Track {
  constructor(notes, level = 'Easy') { this.reach = REACH[level]; this.notes = notes.map((n) => ({ ...n, hit: null })); this.i = 0; this.score = this.combo = this.best = this.points = 0; this.count = { perfect: 0, good: 0, miss: 0 }; this.lag = 0.09; this.recent = []; }
  // A swipe heard at `now` that peaked `age` seconds before the phone sent it. Returns the note it cut, if any.
  swipe(angle, now, age) {
    const at = now - age - this.lag;
    this.recent = this.recent.filter((t) => now - t < 1.5); this.recent.push(now);
    if (this.recent.length > 10) return null;                     // shaking the phone about cuts nothing
    let found = null;
    for (let i = this.i; i < this.notes.length && this.notes[i].t - at <= WINDOW.good; i++) {
      const n = this.notes[i];
      if (!n.hit && at - n.t <= WINDOW.good && matches(angle, n.d, this.reach) && (!found || Math.abs(n.t - at) < Math.abs(found.t - at))) found = n;
    }
    if (!found) return null;
    const err = at - found.t;
    found.hit = Math.abs(err) <= WINDOW.perfect ? 'perfect' : 'good'; found.err = err;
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
      if (!n.hit) { if (now < n.t + WINDOW.good + this.lag + 0.12) break; n.hit = 'miss'; this.count.miss++; this.combo = 0; gone.push(n); }
      this.i++;
    }
    return gone;
  }
  get mult() { return Math.min(4, 1 + Math.floor(this.combo / 8)); }
  get accuracy() { return this.notes.length ? this.points / this.notes.length : 0; }
  get grade() { const a = this.accuracy; return a > 0.95 ? 'S' : a > 0.85 ? 'A' : a > 0.7 ? 'B' : a > 0.5 ? 'C' : 'D'; }
}
