// The band: recorded instruments and a drum machine, played with WebAudio. The game's clock leads; this schedules ahead of it.
// Samples and their licences are listed in samples/CREDITS.md.
const BANK = {
  piano: [36, 39, 42, 45, 48, 51, 54, 57, 60, 63, 66, 69, 72, 75, 78, 81, 84], violin: [55, 60, 64, 67, 69, 72, 76, 79, 81, 84, 88], cello: [36, 40, 43, 48, 52, 55, 60, 64, 67],
  trumpet: [53, 57, 63, 65, 67, 74, 77, 81, 84], horn: [50, 53, 60, 74, 77], guitar: [40, 45, 48, 51, 54, 57, 60, 63, 66, 69, 72, 75], bass: [28, 31, 34, 37, 40, 43, 46, 49, 52], xylo: [67, 72, 79, 84, 91],
  drums: ['kick', 'snare', 'hat', 'open', 'clap', 'crash', 'tom1', 'tom2', 'tom3', 'shaker'],
};
const LOUD = { piano: 0.75, violin: 0.6, cello: 0.34, trumpet: 0.5, horn: 0.3, guitar: 0.5, bass: 0.75, xylo: 0.45 };
let ac = null, out = null, verb = null, song = null, files = null;
const buf = {};
function context() {
  if (ac) return ac;
  ac = new (window.AudioContext || window.webkitAudioContext)();
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.connect(ac.destination);
  out = ac.createGain(); out.gain.value = 0.68; out.connect(comp);
  // a room: decaying noise as its echo
  verb = ac.createConvolver(); const len = ac.sampleRate * 1.6 | 0, ir = ac.createBuffer(2, len, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
  verb.buffer = ir; const wet = ac.createGain(); wet.gain.value = 0.16; verb.connect(wet).connect(out);
  return ac;
}
export function unlock() { try { context().resume(); } catch (e) {} }
for (const n of ['pointerdown', 'keydown', 'touchend']) addEventListener(n, unlock);
if (navigator.userActivation && navigator.userActivation.hasBeenActive) unlock();
export const running = () => !!ac && ac.state === 'running';
export const latency = () => (running() ? (ac.outputLatency || ac.baseLatency || 0) : 0);

export function load(progress = () => {}) {
  if (files) return files;
  const list = Object.entries(BANK).flatMap(([inst, notes]) => notes.map((n) => [inst, n])); let done = 0;
  return (files = Promise.all(list.map(async ([inst, n]) => {
    try {
      const data = await (await fetch(`samples/${inst}/${n}.mp3`)).arrayBuffer();
      const b = await new Promise((ok, no) => context().decodeAudioData(data, ok, no)); (buf[inst] || (buf[inst] = {}))[n] = b;
    } catch (e) { console.warn('sample', inst, n, e); }
    progress(++done / list.length);
  })));
}
// One note on one instrument, at audio time t. Uses the nearest recording and retunes it.
function play(inst, midi, t, dur, vol = 1, room = true, release = 0.12) {
  const set = buf[inst]; if (!set) return;
  let near = null; for (const k in set) if (near === null || Math.abs(k - midi) < Math.abs(near - midi)) near = +k;
  const s = ac.createBufferSource(), g = ac.createGain(), v = vol * (LOUD[inst] || 0.6);
  s.buffer = set[near]; s.playbackRate.value = Math.pow(2, (midi - near) / 12);
  g.gain.setValueAtTime(v, t); g.gain.setValueAtTime(v, t + dur); g.gain.exponentialRampToValueAtTime(0.001, t + dur + release);
  s.connect(g); g.connect(out); if (room) g.connect(verb); s.start(t); s.stop(t + dur + release + 0.05);
}
function hit(name, t, vol, rate = 1) {
  const b = buf.drums && buf.drums[name]; if (!b) return;
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); g.connect(out); if (name === 'snare' || name === 'clap') g.connect(verb); s.start(t);
}
const near = (pc, lo) => lo + ((pc - lo) % 12 + 12) % 12;          // the pitch class `pc` in the octave starting at `lo`

// Everything that plays during a tune, as [seconds, function(audio time)].
export function score(tune, chart) {
  const ev = [], B = chart.beat, add = (t, f) => ev.push([t, f]), style = tune.style;
  for (const bar of chart.plan) {
    if (bar.outro) { add(bar.t, (a) => { hit('kick', a, 0.9); hit('crash', a, 0.5); const c = bar.chords[0]; for (const n of c.notes) { play('piano', near(c.root, 48) + n, a, B * 3, 0.8); play('cello', near(c.root, 48) + n, a, B * 3); play('trumpet', near(c.root, 60) + n, a, B * 2, 0.5); } play('bass', near(c.root, 28), a, B * 3); }); continue; }
    const chord = (i) => bar.chords[Math.floor(i / (4 / bar.chords.length))];
    const soft = style === 'soft', quiet = bar.intro;
    if (bar.first && !quiet) add(bar.t, (a) => hit('crash', a, bar.big ? 0.32 : 0.18));
    // drums
    for (let i = 0; i < 4; i++) {
      const t = bar.t + i * B;
      if (quiet) { add(t, (a) => hit('hat', a, 0.35)); if (bar.last) add(t, (a) => hit('snare', a, 0.25 + i * 0.1)); continue; }
      if (style === 'dance' || style === 'gallop' || i % 2 === 0) add(t, (a) => hit('kick', a, soft ? 0.5 : 0.85));
      if (i % 2) add(t, (a) => { hit('snare', a, soft ? 0.22 : 0.5); if (bar.big && !soft) hit('clap', a, 0.28); });
      add(t + B / 2, (a) => hit(bar.big && style === 'dance' ? 'open' : 'hat', a, bar.big ? 0.22 : 0.28));
      add(t, (a) => hit(style === 'march' ? 'shaker' : 'hat', a, 0.16));
      if (style === 'gallop') add(t + B * 0.75, (a) => hit('snare', a, 0.16));
      if (bar.big && !soft) for (const q of [0.25, 0.75]) add(t + B * q, (a) => hit('shaker', a, 0.14));
    }
    if (bar.last && !quiet) ['tom3', 'tom3', 'tom2', 'tom1'].forEach((n, k) => add(bar.t + (3 + k / 4) * B, (a) => hit(n, a, 0.4)));
    // bass, chords and strings
    for (let i = 0; i < 4; i++) {
      const c = chord(i), t = bar.t + i * B, low = near(c.root, 28);
      if (soft) add(t, (a) => play('bass', low + (i % 2 ? 7 : 0), a, B * 0.9, 0.7, false));
      else for (const half of [0, 1]) add(t + half * B / 2, (a) => play('bass', low + (half ? (style === 'march' ? 7 : 12) : 0), a, B * 0.4, quiet ? 0.5 : 0.85, false, 0.05));
      if (soft) for (const half of [0, 1]) add(t + half * B / 2, (a) => play('piano', near(c.root, 48) + [...c.notes, 12][(i * 2 + half) % 4], a, B * 0.8, 0.5, true, 0.3));
      else add(t + B / 2, (a) => { for (const n of c.notes) play(style === 'march' ? 'cello' : 'guitar', near(c.root, 48) + n, a, B * 0.22, style === 'march' ? 0.7 : 0.5, true, 0.08); });
    }
    bar.chords.forEach((c, k) => { const len = 4 * B / bar.chords.length; add(bar.t + k * len, (a) => { for (const n of c.notes) play(bar.big ? 'violin' : 'cello', near(c.root, bar.big ? 60 : 48) + n, a, len - 0.08, bar.big ? 0.2 : 0.45, true, 0.3); if (bar.big) play('horn', near(c.root, 48), a, len - 0.1, 0.8); }); });
    // the tune itself, out in front
    for (const n of bar.notes) add(bar.t + n.at * B, (a) => {
      const d = Math.max(0.09, n.len * B * 0.92), ring = bar.lead === 'piano' || bar.lead === 'xylo' || bar.lead === 'guitar' ? 0.35 : 0.1;
      play(bar.lead, n.midi, a, d, 1.25, true, ring);
      if (bar.big) play('piano', n.midi - 12, a, d, 0.6, true, 0.25);
    });
  }
  return ev.sort((a, b) => a[0] - b[0]);
}
export class Player {
  constructor(events) { this.ev = events; this.i = 0; }
  // call every frame with the song time; schedules the next 200 ms
  tick(now) {
    while (this.i < this.ev.length && this.ev[this.i][0] < now + 0.2) { const [t, f] = this.ev[this.i++]; if (running() && t > now - 0.05) f(ac.currentTime + Math.max(0.005, t - now)); }
  }
}
// The player's own song: decoded once, then started in step with the game clock.
export const decode = (data) => new Promise((ok, no) => context().decodeAudioData(data, ok, no));
export class FilePlayer {
  constructor(buffer) { this.buffer = buffer; this.src = null; }
  tick(now) {
    if (this.src || !running() || now < -0.15 || now > this.buffer.duration) return;
    this.src = ac.createBufferSource(); this.src.buffer = this.buffer; this.src.connect(out); this.src.start(ac.currentTime + Math.max(0, -now), Math.max(0, now));
  }
  stop() { try { if (this.src) this.src.stop(); } catch (e) {} }
}
export function fx(name, p = 0) {
  if (!running()) return; const t = ac.currentTime;
  if (name === 'cut') { hit('hat', t, 0.5, 1.7 + p * 0.4); play('xylo', 96, t, 0.05, 0.22 + p * 0.15); }
  else if (name === 'swish') hit('shaker', t, 0.25, 0.7);
  else if (name === 'miss') hit('tom1', t, 0.3, 0.6);
  else if (name === 'ready') { play('xylo', 79, t, 0.2); play('xylo', 86, t + 0.09, 0.3); }
  else if (name === 'win') [60, 64, 67, 72].forEach((m, i) => { play('trumpet', m + 12, t + i * 0.13, i === 3 ? 0.9 : 0.12); play('piano', m, t + i * 0.13, 0.8); });
}
