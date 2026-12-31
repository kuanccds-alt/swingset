// Original backing tracks, made on the spot with WebAudio. The game's clock leads; this only schedules ahead of it.
let ac = null, out = null, echo = null, noise = null;
export function unlock() {
  try {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      out = ac.createDynamicsCompressor(); const vol = ac.createGain(); vol.gain.value = 0.8; out.connect(vol).connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      echo = ac.createDelay(1); const fb = ac.createGain(), wet = ac.createGain(); fb.gain.value = 0.32; wet.gain.value = 0.35; echo.delayTime.value = 0.27; echo.connect(fb).connect(echo); echo.connect(wet).connect(out);
    }
    ac.resume();
  } catch (e) {}
}
for (const n of ['pointerdown', 'keydown', 'touchend']) addEventListener(n, unlock);
if (navigator.userActivation && navigator.userActivation.hasBeenActive) unlock();
export const running = () => !!ac && ac.state === 'running';
export const latency = () => (running() ? (ac.outputLatency || ac.baseLatency || 0) : 0);
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
function env(node, t, vol, dur, to = out) { const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); node.connect(g).connect(to); return g; }
function osc(type, f, t, dur, vol, cut, send) {
  const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); let n = o;
  if (cut) { const l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.setValueAtTime(cut, t); l.frequency.exponentialRampToValueAtTime(cut * 0.3, t + dur); o.connect(l); n = l; }
  const g = env(n, t, vol, dur); if (send) g.connect(echo); o.start(t); o.stop(t + dur + 0.05);
}
function hiss(t, dur, vol, type, f, q = 1) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(); s.buffer = noise; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b); env(b, t, vol, dur); s.start(t, Math.random() * 0.4); s.stop(t + dur + 0.05); }
const kick = (t) => { const o = ac.createOscillator(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.13); env(o, t, 0.8, 0.22); o.start(t); o.stop(t + 0.26); };

// Everything that plays during a song, as [seconds, function].
export function score(song, chart) {
  const ev = [], B = chart.beat, add = (t, f) => ev.push([t, f]);
  for (const bar of chart.bars) {
    const intro = bar.sec === 'i', drop = bar.sec === 'b', root = song.root + bar.chord;
    for (let i = 0; i < 4; i++) {
      const t = bar.t + i * B;
      if (!intro) { add(t, kick); if (i % 2) add(t, (a) => { hiss(a, 0.14, 0.34, 'bandpass', 1800, 0.8); osc('triangle', 190, a, 0.09, 0.2); }); }
      add(t + B / 2, (a) => hiss(a, 0.05, intro ? 0.1 : 0.14, 'highpass', 7500));
      if (drop) add(t + B * 0.75, (a) => hiss(a, 0.03, 0.07, 'highpass', 9000));
      for (const half of [0, 0.5]) add(t + half * B, (a) => osc('sawtooth', hz(root - 12 + (half ? 12 : 0)), a, B * 0.42, intro ? 0.08 : 0.17, 900));
    }
    add(bar.t, (a) => { for (const n of [0, 3, 7]) osc('sawtooth', hz(root + 12 + n), a, B * 3.8, 0.028, 1600); });
    if (drop) for (let i = 0; i < 16; i++) add(bar.t + i * B / 4, (a) => osc('square', hz(root + 24 + [0, 7, 12, 7][i % 4]), a, B / 5, 0.022, 2600));
  }
  for (const n of chart.notes) add(n.t, (a) => { osc('square', hz(n.midi), a, 0.3, 0.1, 3200, true); osc('triangle', hz(n.midi + 12), a, 0.22, 0.08, 0, true); });
  return ev.sort((a, b) => a[0] - b[0]);
}
export class Player {
  constructor(events) { this.ev = events; this.i = 0; }
  // call every frame with the song time; schedules the next 200 ms
  tick(now) {
    while (this.i < this.ev.length && this.ev[this.i][0] < now + 0.2) { const [t, f] = this.ev[this.i++]; if (running() && t > now - 0.05) f(ac.currentTime + Math.max(0.005, t - now)); }
  }
}
export function fx(name, p = 0) {
  if (!running()) return; const t = ac.currentTime;
  if (name === 'cut') { hiss(t, 0.16, 0.22, 'bandpass', 3000 + p * 2500, 1.5); osc('sine', 1300 + p * 600, t, 0.18, 0.08, 0, true); }
  else if (name === 'swish') hiss(t, 0.14, 0.09, 'bandpass', 1100, 1);
  else if (name === 'miss') osc('sawtooth', 110, t, 0.18, 0.07, 500);
  else if (name === 'ready') { osc('sine', 660, t, 0.1, 0.2); osc('sine', 990, t + 0.09, 0.16, 0.2); }
  else if (name === 'win') [523, 659, 784, 1046].forEach((f, i) => osc('triangle', f, t + i * 0.12, 0.5, 0.2, 0, true));
}
