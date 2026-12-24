// Every sound is made here in code, for the big screen and the phones.
let ac = null, out = null, noise = null;
export function unlock() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback';       // iPhones: play with the silent switch on
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      out = ac.createDynamicsCompressor(); out.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    ac.resume();
  } catch (e) {}
}
addEventListener('pointerdown', unlock); addEventListener('keydown', unlock); addEventListener('touchend', unlock);
if (navigator.userActivation && navigator.userActivation.hasBeenActive) unlock();
function env(node, t, vol, dur, pan) {
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  node.connect(g).connect(out);
}
const tone = (f, to, dur, type, vol, when = 0) => { const t = ac.currentTime + when, o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + dur); env(o, t, vol, dur); o.start(t); o.stop(t + dur + 0.02); };
const hiss = (f, to, dur, vol, when = 0, q = 1) => { const t = ac.currentTime + when, s = ac.createBufferSource(), b = ac.createBiquadFilter(); s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + dur); s.connect(b); env(b, t, vol, dur); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02); };
const S = {
  tick: () => tone(1200, 900, 0.03, 'square', 0.08),
  ready: () => { tone(520, 520, 0.08, 'sine', 0.3); tone(780, 780, 0.12, 'sine', 0.3, 0.08); },
  whoosh: (p) => hiss(300, 1200 + p * 1400, 0.22, 0.12 + p * 0.25, 0, 1.2),
  golf: (p) => { tone(2400, 900, 0.05, 'triangle', 0.5 * p + 0.2); hiss(3800, 1800, 0.06, 0.6 * p + 0.15, 0, 2); if (p > 0.6) tone(220, 90, 0.12, 'sine', 0.5); },
  putt: () => tone(900, 600, 0.05, 'triangle', 0.35),
  cup: () => { tone(420, 260, 0.09, 'square', 0.18); tone(300, 200, 0.12, 'square', 0.18, 0.1); tone(240, 170, 0.14, 'square', 0.14, 0.22); },
  land: () => hiss(500, 200, 0.12, 0.3),
  splash: (p = 1) => { hiss(900, 350, 0.5, 0.45 * p, 0, 0.7); hiss(2600, 900, 0.3, 0.2 * p, 0.04, 0.8); },
  pin: (p) => { tone(700 + Math.random() * 500, 300, 0.07, 'triangle', 0.15 + p * 0.35); hiss(1900, 900, 0.05, 0.12 + p * 0.3, 0, 2); },
  crash: () => { for (let i = 0; i < 9; i++) { hiss(1500 + Math.random() * 1500, 700, 0.09, 0.45, i * 0.028, 1.6); tone(500 + Math.random() * 700, 260, 0.08, 'triangle', 0.3, i * 0.03); } tone(120, 50, 0.35, 'sine', 0.6); },
  drop: () => { tone(110, 55, 0.22, 'sine', 0.8); hiss(300, 140, 0.18, 0.3); },
  gutter: () => { tone(150, 70, 0.5, 'sawtooth', 0.14); hiss(260, 160, 0.6, 0.3); },
  bite: () => { tone(880, 880, 0.08, 'square', 0.2); tone(880, 880, 0.08, 'square', 0.2, 0.13); tone(1175, 1175, 0.16, 'square', 0.22, 0.26); },
  reel: () => hiss(3200, 2800, 0.02, 0.18, 0, 5),
  snap: () => { hiss(4000, 1000, 0.1, 0.5, 0, 2); tone(900, 120, 0.25, 'sawtooth', 0.2); },
  clunk: () => { tone(260, 140, 0.09, 'square', 0.16); hiss(900, 400, 0.08, 0.3); },
  land2: () => { tone(330, 330, 0.07, 'triangle', 0.4); tone(660, 660, 0.18, 'triangle', 0.4, 0.07); },
  good: () => [523, 659, 784].forEach((f, i) => tone(f, f, 0.16, 'triangle', 0.34, i * 0.08)),
  bad: () => { tone(320, 240, 0.2, 'triangle', 0.3); tone(220, 150, 0.32, 'triangle', 0.3, 0.16); },
  win: () => [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, f, 0.24, 'triangle', 0.36, i * 0.13)),
  cheer: () => { for (let i = 0; i < 5; i++) hiss(700 + i * 260, 900 + i * 200, 1.5, 0.14, i * 0.06, 0.7); },
  gold: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, f, 0.3, 'sine', 0.3, i * 0.1)),
};
export function sound(name, p = 0.5) { if (ac && ac.state === 'running') try { S[name](p); } catch (e) {} }
