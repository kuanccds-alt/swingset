// The three tracks: each arrow is also a note of the tune. No DOM, so it can be tested on its own.
// Directions: 0 up, 1 right, 2 down, 3 left.
export const ANGLE = [Math.PI / 2, 0, -Math.PI / 2, Math.PI];
export const DIRS = ['UP', 'RIGHT', 'DOWN', 'LEFT'];
export const COLORS = ['#19e6ff', '#ffb81f', '#ff2fb4', '#7dff3c'];
export const WINDOW = { perfect: 0.12, good: 0.27 };
const off = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
export const matches = (angle, d) => off(angle, ANGLE[d]) < 62 * Math.PI / 180;      // generous: diagonals count for both

// beats within a bar (4 beats) where an arrow falls, per section
const R = {
  easy: { a: [[0], [0, 2], [0], [0, 2]], b: [[0, 2], [0, 2], [0, 2], [0]] },
  mid: { a: [[0, 2], [0, 1, 2], [0, 2], [0, 2, 3]], b: [[0, 1, 2, 3], [0, 2], [0, 1, 2], [0, 2, 3]] },
  hard: { a: [[0, 1, 2], [0, 1.5, 2, 3], [0, 1, 2], [0, 1, 2, 2.5]], b: [[0, 1, 2, 2.5, 3], [0, 1.5, 2, 3.5], [0, 0.5, 1, 2, 3], [0, 1, 2, 3]] },
};
// swipes flow best when each one undoes the last, so phrases are built from there-and-back pairs
const PHRASES = [[3, 1, 3, 1], [2, 0, 2, 0], [3, 1, 2, 0], [1, 3, 0, 2], [2, 0, 3, 1], [3, 3, 1, 1], [2, 2, 0, 0], [1, 3, 2, 0]];
export const SONGS = [
  { id: 'lantern', name: 'Paper Lanterns', level: 'Easy', bpm: 92, root: 57, chords: [0, -4, 3, -2], form: 'ia a b a b', rhythm: 'easy', approach: 2.4, seed: 4, sky: ['#1a0b3d', '#ff4fa0'] },
  { id: 'tram', name: 'Night Tram', level: 'Medium', bpm: 112, root: 52, chords: [0, 0, -4, -2], form: 'ia a b a b b', rhythm: 'mid', approach: 2.0, seed: 9, sky: ['#04163a', '#19d3ff'] },
  { id: 'comet', name: 'Comet Run', level: 'Hard', bpm: 128, root: 54, chords: [0, -5, -2, -4], form: 'ia b a b b', rhythm: 'hard', approach: 1.8, seed: 2, sky: ['#14062e', '#ff7a2f'] },
];
const rand = (s) => () => { s = (s * 48271) % 2147483647; return s / 2147483647; };
const SCALE = [0, 3, 5, 7, 10, 12, 15];
export function build(song) {
  const beat = 60 / song.bpm, rnd = rand(song.seed * 7919), notes = [], bars = [];
  const sections = song.form.replace(/ /g, '').split('');
  let bar = 0, phrase = PHRASES[0], k = 0;
  for (const sec of sections) {
    const len = sec === 'i' ? 2 : 4;
    for (let b = 0; b < len; b++, bar++) {
      const chord = song.chords[bar % 4];
      bars.push({ t: bar * 4 * beat, chord, sec });
      if (sec === 'i') continue;
      for (const at of R[song.rhythm][sec][b]) {
        if (k % 4 === 0) phrase = PHRASES[Math.floor(rnd() * (song.rhythm === 'easy' ? 3 : PHRASES.length))];
        const d = phrase[k % 4]; k++;
        notes.push({ t: (bar * 4 + at) * beat, d, midi: song.root + 12 + chord + SCALE[(d * 2 + b + (sec === 'b' ? 2 : 0)) % SCALE.length] });
      }
    }
  }
  return { beat, notes, bars, end: bar * 4 * beat + 1.6 };
}

// Scoring for one player on one chart. Times are seconds into the song.
export class Track {
  constructor(notes) { this.notes = notes.map((n) => ({ ...n, hit: null })); this.i = 0; this.score = this.combo = this.best = this.points = 0; this.count = { perfect: 0, good: 0, miss: 0 }; this.lag = 0.09; this.recent = []; }
  // A swipe heard at `now` that peaked `age` seconds before the phone sent it. Returns the note it cut, if any.
  swipe(angle, now, age) {
    const at = now - age - this.lag;
    this.recent = this.recent.filter((t) => now - t < 1.5); this.recent.push(now);
    if (this.recent.length > 10) return null;                     // shaking the phone about cuts nothing
    let found = null;
    for (let i = this.i; i < this.notes.length && this.notes[i].t - at <= WINDOW.good; i++) {
      const n = this.notes[i];
      if (!n.hit && at - n.t <= WINDOW.good && matches(angle, n.d) && (!found || Math.abs(n.t - at) < Math.abs(found.t - at))) found = n;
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
