// Every sound is made here in code, for the big screen and for the phones.
let ac = null, out = null, noise = null;
// Browsers only allow sound after a tap or click, so call this from one.
export function unlock() {
  if (navigator.audioSession) navigator.audioSession.type = 'playback';   // iPhones: play even with the silent switch on
  if (!ac) {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    ac = new A();
    out = ac.createDynamicsCompressor(); out.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random()*2 - 1;
  }
  ac.resume();
}
export const audible = () => !!ac && ac.state === 'running';
function env(node, t, vol, dur) {
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  node.connect(g).connect(out);
}
function tone(freq, to, dur, type, vol, when = 0) {
  const t = ac.currentTime + when, o = ac.createOscillator();
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
  env(o, t, vol, dur); o.start(t); o.stop(t + dur + 0.02);
}
function hiss(freq, to, dur, vol, when = 0, q = 1) {
  const t = ac.currentTime + when, s = ac.createBufferSource(), f = ac.createBiquadFilter();
  s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.Q.value = q;
  f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
  s.connect(f); env(f, t, vol, dur); s.start(t, Math.random()*0.5); s.stop(t + dur + 0.02);
}
const SOUNDS = {
  hit: p => { tone(900 + p*500, 320, 0.08, 'triangle', 0.6); hiss(2600, 1800, 0.05, 0.5, 0, 2); if (p > 0.6) tone(160, 60, 0.18, 'sine', 0.7); },
  swing: p => hiss(350, 1500 + p*900, 0.16, 0.22, 0, 1.4),
  bounce: () => { tone(1500, 1050, 0.045, 'sine', 0.35); hiss(4000, 3000, 0.025, 0.2, 0, 3); },
  net: () => { tone(150, 90, 0.2, 'sine', 0.6); hiss(700, 300, 0.2, 0.2); },
  miss: () => tone(300, 130, 0.25, 'sawtooth', 0.14),
  point: () => { tone(523, 523, 0.13, 'triangle', 0.35); tone(784, 784, 0.22, 'triangle', 0.35, 0.12); },
  cheer: p => { for (let i = 0; i < 4; i++) hiss(700 + i*260, 900 + i*200, 0.9 + p, 0.08 + p*0.1, i*0.05, 0.7); },
  lose: () => { tone(330, 300, 0.18, 'triangle', 0.3); tone(247, 200, 0.3, 'triangle', 0.3, 0.16); },
  win: () => [523, 659, 784, 1046, 784, 1046].forEach((f, n) => tone(f, f, 0.24, 'triangle', 0.35, n*0.13)),
  serve: () => tone(660, 880, 0.12, 'sine', 0.25),
  ready: () => { tone(440, 440, 0.09, 'sine', 0.3); tone(880, 880, 0.14, 'sine', 0.3, 0.09); },
};
export function play(name, power = 0.5) { if (audible()) SOUNDS[name](power); }
