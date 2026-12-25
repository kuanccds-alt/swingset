import { $, connect, slots, color, nameOf, flash, sound, clamp, canvas, text, disc, line, setup } from '../../shared/flat.js';
const DIRS = ['left', 'right', 'up', 'down'], ARROW = { left: [-1, 0], right: [1, 0], up: [0, 1], down: [0, -1] }, HP = 5;
const CPU = -1;
let phase = 'setup', f = [], now = 0, round = 1, wait = 0, sparks = [];
const who = (p) => (p.s === CPU ? 'Black knight' : nameOf(p.s)), col = (p) => (p.s === CPU ? '#555b66' : color(p.s));
const other = (p) => f[1 - f.indexOf(p)];
const link = connect({
  join(s) { tell(s); S.refresh(); },
  leave(s) { S.refresh(); const p = f.find((q) => q.s === s); if (p && phase === 'fight') setTimeout(() => { if (phase === 'fight' && f.includes(p) && !slots().includes(s)) { p.s = CPU; p.think = now + 2; } }, 6000); },
  data(s, m) {
    if (m.t === 'start') { if (phase === 'setup' || phase === 'over') S.start(); return; }
    const p = f.find((q) => q.s === s); if (!p) return;
    if (m.t === 'pose' && Array.isArray(m.v)) p.v = m.v.slice(0, 3).map((n) => clamp(+n || 0, -1, 1));
    if (m.t === 'swing' && phase === 'fight' && DIRS.includes(m.dir)) swing(p, m.dir);
  },
});
const S = setup('Fight', start);
const fighter = (s) => ({ s, hp: HP, wins: 0, v: [0, 0.8, 0.6], cool: 0, stun: 0, hit: null, slash: null, hurt: 0, think: 2, say: '' });
function start(list) { f = [fighter(list[0]), fighter(list.length > 1 ? list[1] : CPU)]; round = 1; $('setup').hidden = true; bout(); }
function bout() { for (const p of f) { p.hp = HP; p.hit = p.slash = null; p.cool = now + 1.2; p.stun = 0; p.say = ''; p.think = now + 2.2; } phase = 'fight'; flash(`Round ${round}`, 'Swing to strike', 1.3); sound('ready'); tellAll(); }
function tell(s) {
  const menu = phase === 'setup' || phase === 'over', p = f.find((q) => q.s === s);
  link.send(s, { t: 'state', on: menu, mode: menu ? 'start' : p ? 'fight' : 'watch', title: menu ? (phase === 'over' && p ? (p.wins >= 2 ? 'You win' : 'You lose') : 'Sword clash') : p ? 'Fight!' : 'Watching', text: menu ? 'Your phone is your sword. Swing left, right, up or down.' : p ? 'Swing to strike. When an arrow shows, swing the way it points.' : 'You fight the winner next game.', touch: p && !menu ? 'Swipe to strike. When an arrow shows, swipe the same way.' : '', btn: menu ? 'Start' : p ? 'Swing your phone' : 'Wait' });
}
const tellAll = () => slots().forEach(tell);
const tellP = (p, m) => { if (p.s !== CPU) link.send(p.s, m); };
function swing(p, dir) {
  if (now < p.stun) return;
  const foe = other(p);
  p.slash = { dir, t: now };
  if (p.hit) {                                           // something is coming: this swing is a parry
    if (dir === p.hit.dir) {
      p.hit = null; foe.stun = now + 1.1; p.cool = now + 0.35; p.say = 'Parried! Strike now'; foe.say = 'Stunned'; sound('snap'); sound('clunk'); spark(f.indexOf(p)); tellP(p, { t: 'buzz', p: [30, 30, 60], c: '#fff' }); tellP(foe, { t: 'buzz', p: 200, c: '#ff7a5c' });
    } else p.say = `Wrong way, swing ${p.hit.dir}`;
    return;
  }
  if (now < p.cool || foe.hit) return;
  const open = now < foe.stun;                          // a stunned fighter cannot block
  foe.hit = { dir, at: now + (open ? 0.45 : p.s === CPU ? 1.5 : 1.15), from: now, open }; p.cool = now + 1.2; p.say = ''; foe.say = ''; sound('whoosh', 0.7); tellP(foe, { t: 'buzz', p: 60, c: '#ffc21a' });
}
function spark(side) { for (let i = 0; i < 24; i++) sparks.push({ side, x: 0, y: 0, vx: (Math.random() - 0.5) * 2, vy: -Math.random() * 1.6, t: 0 }); }
function strike(p) {
  p.hit = null; p.hp--; p.hurt = now; sound('drop'); spark(f.indexOf(p)); tellP(p, { t: 'buzz', p: 250, c: '#ff3b2f' }); tellP(other(p), { t: 'buzz', p: 50 });
  other(p).say = 'Hit!'; p.say = '';
  if (p.hp > 0) return;
  const win = other(p); win.wins++; sound('cheer');
  if (win.wins >= 2) { phase = 'over'; if (f.every((q) => q.s !== CPU)) link.win([win.s]); sound('win'); flash(`${who(win)} wins`, `${f[0].wins} to ${f[1].wins}`, 5, win.s === CPU ? '#fff' : col(win)); S.again(); tellAll(); return; }
  flash(`${who(win)}`, 'takes the round', 2, win.s === CPU ? '#fff' : col(win)); phase = 'between'; wait = 2.4; round++;
}
function cpu(p) {
  const foe = other(p);
  if (p.hit) { if (p.parry === undefined) p.parry = Math.random() < 0.45; if (p.parry && now > p.hit.at - 0.45) { p.parry = undefined; p.v = [0, 0.3, 0.9]; swing(p, p.hit.dir); } return; }
  p.parry = undefined;
  if (now > p.think && now > p.cool && now > p.stun && !foe.hit) { swing(p, DIRS[Math.random() * 4 | 0]); p.think = now + 2 + Math.random() * 1.8; }
}

// ---- drawing: one half per fighter, showing the other knight and your own sword ----
function blade(g, hx, hy, dx, dy, len, c, width) {
  line(g, [[hx, hy], [hx + dx * len, hy + dy * len]], '#4a4f57', width * 1.35); line(g, [[hx, hy], [hx + dx * len, hy + dy * len]], '#e8eef5', width);
  const l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l; line(g, [[hx - nx * width * 2.4, hy - ny * width * 2.4], [hx + nx * width * 2.4, hy + ny * width * 2.4]], c, width * 0.9); line(g, [[hx, hy], [hx - dx / l * width * 3, hy - dy / l * width * 3]], '#5a3a20', width * 1.1);
}
function knight(g, x, y, s, foe, me) {
  const hurt = now - foe.hurt < 0.3 ? Math.sin(now * 90) * s * 0.04 : 0, lean = now < foe.stun ? Math.sin(now * 8) * s * 0.05 : 0; x += hurt + lean;
  g.fillStyle = col(foe); g.beginPath(); g.moveTo(x - s * 0.3, y + s * 0.55); g.lineTo(x - s * 0.22, y - s * 0.08); g.lineTo(x + s * 0.22, y - s * 0.08); g.lineTo(x + s * 0.3, y + s * 0.55); g.fill();
  line(g, [[x - s * 0.12, y + s * 0.5], [x - s * 0.15, y + s * 0.85]], '#3a3f47', s * 0.13); line(g, [[x + s * 0.12, y + s * 0.5], [x + s * 0.15, y + s * 0.85]], '#3a3f47', s * 0.13);
  disc(g, x, y - s * 0.25, s * 0.19, '#aab3be'); g.fillStyle = '#22262c'; g.fillRect(x - s * 0.13, y - s * 0.29, s * 0.26, s * 0.05); line(g, [[x, y - s * 0.44], [x + s * 0.12, y - s * 0.56]], col(foe), s * 0.07);
  // their sword: drawn back ready, then sweeping the way you must swing to stop it
  let hx = x + s * 0.34, hy = y + s * 0.15, dx = 0.25, dy = -1;
  if (me.hit) {
    const k = clamp((now - me.hit.from) / (me.hit.at - me.hit.from), 0, 1), [ax, ay] = ARROW[me.hit.dir], e = k * k;
    hx = x + ax * s * 0.55 * (e * 2 - 1); hy = y - ay * s * 0.5 * (e * 2 - 1); dx = ax * (e * 2 - 1) || 0.2; dy = -ay * (e * 2 - 1) - 0.35;
  }
  if (now < foe.stun) { dx = 0.9; dy = 0.45; }
  blade(g, hx, hy, dx, dy, s * 0.6, col(foe), s * 0.045);
}
canvas((dt, view) => {
  const { g, W, H } = view; now += dt;
  if (phase === 'fight') for (const p of f) { if (p.s === CPU) cpu(p); if (p.hit && now >= p.hit.at) strike(p); if (phase !== 'fight') break; }
  if (phase === 'between') { wait -= dt; if (wait <= 0) bout(); }
  const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#2b2350'); sky.addColorStop(0.6, '#c2645a'); sky.addColorStop(0.61, '#6d5a4a'); sky.addColorStop(1, '#3b2f28'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(30,18,40,.55)'; for (let i = 0; i < 14; i++) { const x = i * W / 13; g.fillRect(x - W * 0.04, H * (0.43 + (i % 3) * 0.04), W * 0.075, H * 0.2); g.fillRect(x - W * 0.012, H * (0.38 + (i % 3) * 0.04), W * 0.022, H * 0.06); }
  const sides = f.length && phase !== 'setup' ? (f[1].s === CPU ? [f[0]] : f) : [];
  sides.forEach((p, i) => {
    const w = W / sides.length, x = w * i + w / 2, foe = other(p), s = Math.min(H * 0.5, w * 0.6);
    g.save(); g.beginPath(); g.rect(w * i, 0, w, H); g.clip();
    knight(g, x, H * 0.44, s, foe, p);
    const [r, u, fw] = p.v, sl = p.slash && now - p.slash.t < 0.22 ? p.slash : null;
    let dx = r, dy = -(u + fw * 0.45);
    if (sl) { const [ax, ay] = ARROW[sl.dir], k = (now - sl.t) / 0.22; dx = ax * (k * 2 - 1) || dx * 0.3; dy = -ay * (k * 2 - 1) - 0.3; g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 26 * (1 - k); g.beginPath(); g.moveTo(x - ax * s * 0.6, H * 0.6 + ay * s * 0.5); g.quadraticCurveTo(x, H * 0.5, x + ax * s * 0.6, H * 0.6 - ay * s * 0.5); g.stroke(); }
    blade(g, x + r * s * 0.15, H * 0.92, dx, dy, H * 0.36, col(p), Math.max(9, H * 0.017));
    if (p.hit) {
      const [ax, ay] = ARROW[p.hit.dir], left = clamp((p.hit.at - now) / (p.hit.at - p.hit.from), 0, 1), cy = H * 0.34, a = Math.min(H * 0.13, w * 0.16);
      const tip = [x + ax * a, cy - ay * a], tail = [x - ax * a, cy + ay * a];
      for (const [c, lw] of [['#2a100b', a * 0.55], [p.hit.open ? '#ff5a36' : '#ffc21a', a * 0.34]]) line(g, [tail, tip, [tip[0] - (ax * 0.6 - ay * 0.55) * a, tip[1] + (ay * 0.6 + ax * 0.55) * a], tip, [tip[0] - (ax * 0.6 + ay * 0.55) * a, tip[1] + (ay * 0.6 - ax * 0.55) * a]], c, lw);
      text(g, p.hit.open ? 'Too stunned to block' : `Swing ${p.hit.dir}!`, x, cy + a * 1.8, H * 0.055, '#fff');
      g.fillStyle = '#ffc21a'; g.fillRect(x - a, cy + a * 2.35, a * 2 * left, 9);
    }
    if (p.say) text(g, p.say, x, H * 0.19, H * 0.04, '#fff');
    if (now - p.hurt < 0.35) { g.fillStyle = `rgba(230,40,30,${0.5 * (1 - (now - p.hurt) / 0.35)})`; g.fillRect(w * i, 0, w, H); }
    for (const [j, q] of [[0, p], [1, foe]]) { const bw = w * 0.4, bx = w * i + (j ? w - bw - 20 : 20); text(g, j ? who(q) : `${who(q)} (you)`, j ? bx + bw : bx, H * 0.04, H * 0.03, '#fff', j ? 'right' : 'left'); for (let k = 0; k < HP; k++) { g.fillStyle = k < q.hp ? col(q) : 'rgba(0,0,0,.45)'; g.fillRect(bx + k * (bw / HP), H * 0.065, bw / HP - 5, 16); } for (let k = 0; k < 2; k++) disc(g, (j ? bx + bw - k * 26 - 10 : bx + k * 26 + 10), H * 0.115, 8, k < q.wins ? '#ffc21a' : 'rgba(0,0,0,.45)'); }
    for (const k of sparks) if (k.side === f.indexOf(p)) disc(g, x + k.x * s, H * 0.5 + k.y * s, 4 * (1 - k.t), '#ffe28a');
    g.restore();
    if (i) line(g, [[w, 0], [w, H]], '#fff6ec', 4);
  });
  for (let i = sparks.length - 1; i >= 0; i--) { const k = sparks[i]; k.t += dt * 1.6; k.x += k.vx * dt; k.y += k.vy * dt; k.vy += dt * 3; if (k.t >= 1) sparks.splice(i, 1); }
});
S.refresh();
window.swordTest = { get state() { return { phase, round, f: f.map((p) => ({ s: p.s, hp: p.hp, wins: p.wins, hit: p.hit && p.hit.dir, v: p.v, say: p.say })) }; } };
