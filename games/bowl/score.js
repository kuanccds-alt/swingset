// Ten-pin scoring for any number of frames. Each frame is a list of rolls; the last frame can hold three.
export const newCard = (n) => Array.from({ length: n }, () => []);
export function frameDone(card, i) { const f = card[i], last = i === card.length - 1; if (!last) return f[0] === 10 || f.length === 2; return f.length === 3 || (f.length === 2 && f[0] + f[1] < 10); }
// Pins standing before the next roll of frame i.
export function standing(card, i) { const f = card[i]; if (!f.length) return 10; if (i < card.length - 1) return 10 - f[0]; if (f.length === 1) return f[0] === 10 ? 10 : 10 - f[0]; return f[0] === 10 ? (f[1] === 10 ? 10 : 10 - f[1]) : 10; }
export function scores(card) {           // running totals, null while a strike or spare is waiting on later balls
  const rolls = card.flat(), out = []; let r = 0, sum = 0;
  card.forEach((f, i) => {
    if (sum === null || !frameDone(card, i)) { sum = null; return out.push(null); }
    let v; if (i === card.length - 1) v = f.reduce((a, b) => a + b, 0);
    else if (f[0] === 10) v = rolls[r + 1] == null || rolls[r + 2] == null ? null : 10 + rolls[r + 1] + rolls[r + 2];
    else if (f[0] + f[1] === 10) v = rolls[r + 2] == null ? null : 10 + rolls[r + 2];
    else v = f[0] + f[1];
    r += f.length; sum = v === null ? null : sum + v; out.push(sum);
  }); return out;
}
export const totalSoFar = (card) => { const s = scores(card).filter((v) => v !== null); const done = s.length ? s[s.length - 1] : 0; let extra = 0; scores(card).forEach((v, i) => { if (v === null) extra += card[i].reduce((a, b) => a + b, 0); }); return done + extra; };
export function marks(card, i) { const f = card[i], m = []; f.forEach((v, k) => { const fresh = k === 0 || (i === card.length - 1 && (k === 1 ? f[0] === 10 : f[k-1] === 10 && (k !== 2 || f[0] === 10) || (k === 2 && f[0] !== 10))); m.push(v === 10 && fresh ? 'X' : !fresh && v + f[k-1] === 10 ? '/' : v || '-'); }); return m.join(' '); }
