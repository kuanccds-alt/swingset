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
];
