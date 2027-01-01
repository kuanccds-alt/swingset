// Songs built from two eight-bar parts, A and B, turn and turn about.
function endless(leads) { return [['intro', 4], ...leads.map((lead, i) => [i % 3 === 2 ? 'B' : 'A', lead, i ? 'big' : ''])]; }
// The tunes: well-known pieces whose composers are long out of copyright, arranged here for the game.
// A melody is bars split by |, each note "NAME:beats" (1 beat if not given), "-" is a rest. A bar is 4 beats.
// Chords are one per bar, or two joined with "_" for half a bar each.
export const TUNES = [
  { id: 'joy', name: 'Ode to Joy', by: 'Beethoven', level: 'Easy', bpm: 140, style: 'dance', sky: '#ff4fa0',
    parts: {
      A: { chords: 'C G C G C G C G_C', tune: 'E5 E5 F5 G5 | G5 F5 E5 D5 | C5 C5 D5 E5 | E5:1.5 D5:.5 D5:2 | E5 E5 F5 G5 | G5 F5 E5 D5 | C5 C5 D5 E5 | D5:1.5 C5:.5 C5:2' },
      B: { chords: 'G C_G G_C D7_G C G C G_C', tune: 'D5 D5 E5 C5 | D5 E5:.5 F5:.5 E5 C5 | D5 E5:.5 F5:.5 E5 D5 | C5 D5 G4:2 | E5 E5 F5 G5 | G5 F5 E5 D5 | C5 C5 D5 E5 | D5:1.5 C5:.5 C5:2' },
    },
    form: [['intro', 4], ['A', 'piano'], ['B', 'violin'], ['A', 'trumpet', 'big'], ['B', 'guitar', 'big'], ['A', 'xylo', 'big'], ['B', 'trumpet', 'big'], ['A', 'violin', 'big']] },
  { id: 'canon', name: 'Canon in D', by: 'Pachelbel', level: 'Easy', bpm: 132, style: 'pop', sky: '#19d3ff',
    parts: {
      A: { chords: 'D_A Bm_F#m G_D G_A', tune: 'F#5:2 E5:2 | D5:2 C#5:2 | B4:2 A4:2 | B4:2 C#5:2' },
      B: { chords: 'D_A Bm_F#m G_D G_A', tune: 'D5 F#5 A5 G5 | F#5 D5 F#5 E5 | D5 B4 D5 A5 | G5 B5 A5 G5' },
      C: { chords: 'D_A Bm_F#m G_D G_A', tune: 'F#5 D5:.5 E5:.5 F#5 D5:.5 E5:.5 | F#5:.5 F#4:.5 G4:.5 A4:.5 B4:.5 C#5:.5 D5:.5 E5:.5 | D5 B4:.5 C#5:.5 D5 D4:.5 E4:.5 | F#4:.5 G4:.5 F#4:.5 E4:.5 F#4:.5 D5:.5 C#5:.5 D5:.5' },
    },
    form: [['intro', 4], ['A', 'violin'], ['A', 'piano'], ['B', 'piano'], ['B', 'violin', 'big'], ['C', 'xylo', 'big'], ['C', 'violin', 'big'], ['B', 'trumpet', 'big'], ['C', 'piano', 'big'], ['C', 'trumpet', 'big'], ['B', 'guitar', 'big'], ['A', 'violin', 'big']] },
  { id: 'koro', name: 'Korobeiniki', by: 'Russian folk song', level: 'Medium', bpm: 158, style: 'dance', sky: '#7dff6a',
    parts: {
      A: { chords: 'E Am E Am', tune: 'E5 B4:.5 C5:.5 D5 C5:.5 B4:.5 | A4 A4:.5 C5:.5 E5 D5:.5 C5:.5 | B4:1.5 C5:.5 D5 E5 | C5 A4 A4:2' },
      B: { chords: 'Dm C E Am', tune: '-:.5 D5 F5:.5 A5 G5:.5 F5:.5 | E5:1.5 C5:.5 E5 D5:.5 C5:.5 | B4 B4:.5 C5:.5 D5 E5 | C5 A4 A4 -' },
      C: { chords: 'Am E Am E Am E Am E', tune: 'E5:2 C5:2 | D5:2 B4:2 | C5:2 A4:2 | G#4:2 B4:2 | E5:2 C5:2 | D5:2 B4:2 | C5 E5 A5:2 | G#5:4' },
    },
    form: [['intro', 4], ['A', 'piano'], ['B', 'piano'], ['A', 'violin', 'big'], ['B', 'violin', 'big'], ['C', 'horn'], ['A', 'trumpet', 'big'], ['B', 'trumpet', 'big'], ['A', 'xylo', 'big'], ['B', 'xylo', 'big'], ['C', 'violin'], ['A', 'guitar', 'big'], ['B', 'guitar', 'big']] },
  { id: 'king', name: 'Hall of the Mountain King', by: 'Grieg', level: 'Medium', bpm: 152, style: 'march', sky: '#a86bff',
    parts: {
      A: { chords: 'Bm C#_C Bm D', tune: 'B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4 | F4:.5 C#4:.5 F4 E4:.5 C4:.5 E4 | B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:.5 B4:.5 | A4:.5 F#4:.5 D4:.5 F#4:.5 A4:2' },
      B: { chords: 'F# A# F# F#', tune: 'F#4:.5 G#4:.5 A#4:.5 B4:.5 C#5:.5 A#4:.5 C#5 | D5:.5 A#4:.5 D5 C#5:.5 A#4:.5 C#5 | F#4:.5 G#4:.5 A#4:.5 B4:.5 C#5:.5 A#4:.5 C#5 | D5:.5 A#4:.5 D5 C#5:2' },
    },
    form: [['intro', 4], ['A', 'bass'], ['A', 'cello'], ['B', 'guitar'], ['A', 'piano', '', 1], ['A', 'xylo', 'big', 1], ['B', 'violin', 'big'], ['B', 'trumpet', 'big'], ['A', 'violin', 'big', 1], ['A', 'trumpet', 'big', 1], ['B', 'guitar', 'big', 1], ['A', 'violin', 'big', 1], ['A', 'trumpet', 'big', 1], ['B', 'violin', 'big', 1], ['A', 'xylo', 'big', 1]] },
  { id: 'cancan', name: 'Can-Can', by: 'Offenbach', level: 'Hard', bpm: 168, style: 'dance', sky: '#ff7a2f',
    parts: {
      A: { chords: 'C C_G G G_C C C_G G G_C', tune: 'C5:2 D5:.5 F5:.5 E5:.5 D5:.5 | G5 G5 G5:.5 A5:.5 E5:.5 F5:.5 | D5 D5 D5:.5 F5:.5 E5:.5 D5:.5 | C5:.5 C6:.5 B5:.5 A5:.5 G5:.5 F5:.5 E5:.5 D5:.5 | C5:2 D5:.5 F5:.5 E5:.5 D5:.5 | G5 G5 G5:.5 A5:.5 E5:.5 F5:.5 | D5 D5 D5:.5 F5:.5 E5:.5 D5:.5 | C5:.5 G5:.5 D5:.5 E5:.5 C5:2' },
      B: { chords: 'C G G C C G G C', tune: 'E5:.5 C5:.5 E5:.5 C5:.5 G5 E5 | D5:.5 B4:.5 D5:.5 B4:.5 G5 D5 | F5:.5 D5:.5 F5:.5 D5:.5 B5 G5 | E5:.5 G5:.5 C6 G5:2 | E5:.5 C5:.5 E5:.5 C5:.5 G5 E5 | D5:.5 B4:.5 D5:.5 B4:.5 G5 D5 | F5:.5 A5:.5 G5:.5 F5:.5 E5:.5 D5:.5 C5:.5 B4:.5 | C5 E5 C5:2' },
    },
    form: [['intro', 4], ['A', 'piano'], ['A', 'trumpet', 'big'], ['B', 'xylo'], ['A', 'violin', 'big'], ['B', 'guitar', 'big'], ['A', 'trumpet', 'big'], ['B', 'violin', 'big'], ['A', 'xylo', 'big']] },
  { id: 'tell', name: 'William Tell Gallop', by: 'Rossini', level: 'Hard', bpm: 152, style: 'gallop', sky: '#ffd21f',
    parts: {
      A: { chords: 'E E_B E B_E', tune: 'B4:.25 B4:.25 B4:.5 B4:.25 B4:.25 B4:.5 B4:.25 B4:.25 E5:.5 F#5:.5 G#5:.5 | B4:.25 B4:.25 B4:.5 B4:.25 B4:.25 E5:.5 G#5:.25 G#5:.25 F#5:.5 D#5:.5 B4:.5 | B4:.25 B4:.25 B4:.5 B4:.25 B4:.25 B4:.5 B4:.25 B4:.25 E5:.5 F#5:.5 G#5:.5 | E5:.25 G#5:.25 B5:1 A5:.25 G#5:.25 F#5:.25 E5:.25 G#5:.5 E5:.5 -:.5' },
      B: { chords: 'C#m C#m B B7', tune: 'G#5:.5 G#5:.25 G#5:.25 G#5:.5 C#5:.5 E5:.5 G#5:.5 C#6 | C#6:.5 B5:.5 A5:.5 G#5:.5 A5:.5 G#5:.5 E5 | F#5:.5 F#5:.25 F#5:.25 F#5:.5 B4:.5 D#5:.5 F#5:.5 B5 | A5:.5 G#5:.5 F#5:.5 E5:.5 D#5:.5 F#5:.5 B4' },
    },
    form: [['intro', 4], ['A', 'trumpet', 'big'], ['A', 'violin', 'big'], ['B', 'piano'], ['A', 'trumpet', 'big'], ['B', 'guitar', 'big'], ['A', 'xylo'], ['A', 'violin', 'big'], ['B', 'violin', 'big'], ['A', 'trumpet', 'big'], ['A', 'trumpet', 'big'], ['B', 'trumpet', 'big'], ['A', 'guitar', 'big'], ['B', 'xylo', 'big'], ['A', 'violin', 'big']] },
  { id: 'jingle', name: 'Jingle Bells', by: 'Pierpont', level: 'Easy', bpm: 156, style: 'pop', sky: '#ff6a6a',
    parts: {
      A: { chords: 'C C C C F C D7 G', tune: 'E5 E5 E5:2 | E5 E5 E5:2 | E5 G5 C5:1.5 D5:.5 | E5:4 | F5 F5 F5:1.5 F5:.5 | F5 E5 E5 E5:.5 E5:.5 | E5 D5 D5 E5 | D5:2 G5:2' },
      B: { chords: 'C C C C F C G C', tune: 'E5 E5 E5:2 | E5 E5 E5:2 | E5 G5 C5:1.5 D5:.5 | E5:4 | F5 F5 F5:1.5 F5:.5 | F5 E5 E5 E5:.5 E5:.5 | G5 G5 F5 D5 | C5:4' },
    }, form: endless(['xylo', 'piano', 'trumpet', 'violin', 'guitar', 'piano', 'trumpet']) },
  { id: 'susanna', name: 'Oh! Susanna', by: 'Foster', level: 'Easy', bpm: 150, style: 'gallop', sky: '#ffb347',
    parts: {
      A: { chords: 'C C C G C C C_G C', tune: 'E5 G5 G5:1.5 A5:.5 | G5 E5 C5:1.5 D5:.5 | E5 E5 D5 C5 | D5:3 C5:.5 D5:.5 | E5 G5 G5:1.5 A5:.5 | G5 E5 C5:1.5 D5:.5 | E5 E5 D5 D5 | C5:4' },
      B: { chords: 'F F C G C C C_G C', tune: 'F5:2 F5:2 | A5 A5:2 A5 | G5 G5 E5 C5 | D5:3 C5:.5 D5:.5 | E5 G5 G5:1.5 A5:.5 | G5 E5 C5:1.5 D5:.5 | E5 E5 D5 D5 | C5:4' },
    }, form: endless(['guitar', 'violin', 'piano', 'trumpet', 'xylo', 'violin', 'trumpet']) },
  { id: 'saints', name: 'When the Saints', by: 'Traditional', level: 'Medium', bpm: 164, style: 'pop', sky: '#5ad1ff',
    parts: {
      A: { chords: 'C C C C C C G G', tune: '-:1 C5 E5 F5 | G5:4 | -:1 C5 E5 F5 | G5:4 | -:1 C5 E5 F5 | G5:2 E5:2 | C5:2 E5:2 | D5:4' },
      B: { chords: 'C C C7 F C G C C', tune: '-:1 E5 E5 D5 | C5:3 C5 | E5:2 G5:2 | G5 F5:3 | -:1 E5 F5 G5 | E5:2 C5:2 | D5:4 | C5:4' },
    }, form: endless(['trumpet', 'piano', 'violin', 'guitar', 'trumpet', 'xylo', 'trumpet']) },
  { id: 'yankee', name: 'Yankee Doodle', by: 'Traditional', level: 'Medium', bpm: 160, style: 'march', sky: '#8fa8ff',
    parts: {
      A: { chords: 'C C_G C G C F G C', tune: 'C5 C5 D5 E5 | C5 E5 D5 G4 | C5 C5 D5 E5 | C5:2 B4:2 | C5 C5 D5 E5 | F5 E5 D5 C5 | B4 G4 A4 B4 | C5:2 C5:2' },
      B: { chords: 'F F C C F F G C', tune: 'A4:1.5 B4:.5 A4 G4 | A4 B4 C5:2 | G4:1.5 A4:.5 G4 F4 | E4:2 G4:2 | A4:1.5 B4:.5 A4 G4 | A4 B4 C5 A4 | G4 C5 B4 D5 | C5:2 C5:2' },
    }, form: endless(['xylo', 'violin', 'trumpet', 'piano', 'guitar', 'violin', 'xylo']) },
  { id: 'nacht', name: 'Little Night Music', by: 'Mozart', level: 'Medium', bpm: 148, style: 'pop', sky: '#c9a0ff',
    parts: {
      A: { chords: 'G G D7 D7 G G D7 D7', tune: 'G5 -:.5 D5:.5 G5 -:.5 D5:.5 | G5:.5 D5:.5 G5:.5 B5:.5 D6 -:1 | C6 -:.5 A5:.5 C6 -:.5 A5:.5 | C6:.5 A5:.5 F#5:.5 A5:.5 D5 -:1 | G5 -:.5 D5:.5 G5 -:.5 D5:.5 | G5:.5 D5:.5 G5:.5 B5:.5 D6 -:1 | C6 -:.5 A5:.5 C6 -:.5 A5:.5 | C6:.5 A5:.5 F#5:.5 A5:.5 D5 -:1' },
      B: { chords: 'G D7 G D7 G D7 G D7', tune: 'D5 G5:1.5 B5:.5 A5:.5 G5:.5 | G5:.5 F#5:.5 F#5 -:.5 A5:.5 C6:.5 F#5:.5 | A5:.5 G5:.5 G5 -:.5 B5:.5 A5:.5 G5:.5 | G5:.5 F#5:.5 F#5 -:.5 A5:.5 C6:.5 F#5:.5 | D5 G5:1.5 B5:.5 A5:.5 G5:.5 | G5:.5 F#5:.5 F#5 -:.5 A5:.5 C6:.5 F#5:.5 | A5:.5 G5:.5 G5 -:.5 B5:.5 A5:.5 G5:.5 | G5:.5 F#5:.5 F#5 -:.5 A5:.5 C6:.5 F#5:.5' },
    }, form: endless(['violin', 'violin', 'piano', 'violin', 'trumpet', 'xylo', 'violin']) },
  { id: 'turk', name: 'Turkish March', by: 'Mozart', level: 'Hard', bpm: 146, style: 'march', sky: '#ff5a8a',
    parts: {
      A: { chords: 'Am Am Am_E Am Am Em Em Em', tune: 'B4:.5 A4:.5 G#4:.5 A4:.5 C5:2 | D5:.5 C5:.5 B4:.5 C5:.5 E5:2 | F5:.5 E5:.5 D#5:.5 E5:.5 B5:.5 A5:.5 G#5:.5 A5:.5 | B5:.5 A5:.5 G#5:.5 A5:.5 C6:2 | A5 C6 B5 A5 | G5 A5 B5 A5 | G5 A5 B5 A5 | G5 F#5 E5:2' },
      B: { chords: 'C G7 C G C G7 C_G C', tune: 'E5 F5 G5 G5 | A5:.5 G5:.5 F5:.5 E5:.5 D5:2 | C5 D5 E5 E5 | F5:.5 E5:.5 D5:.5 C5:.5 B4:2 | E5 F5 G5 G5 | A5:.5 G5:.5 F5:.5 E5:.5 D5:2 | C5 D5 E5 D5 | C5:4' },
    }, form: endless(['piano', 'piano', 'violin', 'trumpet', 'xylo', 'guitar', 'piano']) },
  { id: 'surprise', name: 'Surprise mix', by: 'Written fresh every game', level: 'Medium', sky: '#3dffb0', make: compose },
];

// A brand new tune from a seed: chords from a few that always work, and a melody that lands on them on the beat.
function compose(seed) {
  let x = (seed % 2147483646) + 1; const rnd = () => { x = (x * 48271) % 2147483647; return x / 2147483647; }, any = (list) => list[Math.floor(rnd() * list.length)];
  const key = any([0, 2, 5, 7, 9]), NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const chordName = ([step, minor]) => NAMES[(key + step) % 12] + (minor ? 'm' : '');
  const I = [0], IV = [5], V = [7], vi = [9, true], ii = [2, true], PROGRESSIONS = [[I, V, vi, IV], [vi, IV, I, V], [I, vi, IV, V], [I, IV, V, IV], [ii, V, I, vi]];
  const SCALE = [0, 2, 4, 7, 9], ladder = []; for (let o = 5; o <= 6; o++) for (const s of SCALE) ladder.push(12 * (o + 1) + s + key);
  const name = (m) => NAMES[m % 12] + (Math.floor(m / 12) - 1);
  const SHAPES = [[1, 1, 1, 1], [1, 0.5, 0.5, 1, 1], [0.5, 0.5, 1, 0.5, 0.5, 1], [1.5, 0.5, 1, 1], [0.5, 0.5, 0.5, 0.5, 2], [1, 1, 2]];
  function part() {
    const prog = any(PROGRESSIONS), shapes = [any(SHAPES), any(SHAPES)]; let at = 3 + Math.floor(rnd() * 3);
    const bar = (b) => { const [step, minor] = prog[b % 4], tones = [0, minor ? 3 : 4, 7].map((n) => (key + step + n) % 12); let pos = 0;
      return shapes[b % 2].map((len) => { at = Math.max(0, Math.min(ladder.length - 1, at + any([-2, -1, -1, 1, 1, 2])));
        let m = ladder[at]; if (pos % 1 === 0 && !tones.includes(m % 12)) { for (const d of [1, -1, 2, -2, 3, -3]) if (tones.includes((m + d + 12) % 12)) { m += d; break; } }
        pos += len; return `${name(m)}:${len}`; }).join(' '); };
    const first = [0, 1, 2, 3].map(bar), again = [first[0], first[1], bar(2), bar(3)];       // a phrase, then the same with a new ending
    return { chords: [...prog, ...prog].map(chordName).join(' '), tune: [...first, ...again].join(' | ') };
  }
  const lead = () => any(['piano', 'violin', 'trumpet', 'guitar', 'xylo']);
  return { bpm: 140 + Math.floor(rnd() * 29), style: any(['dance', 'pop', 'gallop', 'march']), parts: { A: part(), B: part() }, form: endless([lead(), lead(), lead(), lead(), lead(), lead(), lead()]) };
}
