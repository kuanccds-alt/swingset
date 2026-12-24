const Physics = (() => { const module = { exports: {} }; 
// 2D billiards physics. Units are metres and seconds. Origin is the top-left of the playing surface.
'use strict';
const W = 2.24, H = 1.12, R = 0.0286;
const ROLL_DECEL = 0.22;      // constant cloth friction, m/s^2
const DRAG = 0.35;            // speed-proportional loss, 1/s
const BALL_E = 0.95;          // ball-ball restitution
const RAIL_E = 0.78;          // cushion restitution
const MAX_SPEED = 6.0, MIN_SPEED = 0.25;

// ---- cushions and pockets (the 3D table is built from these same numbers) ----
const CW = 0.05;                        // cushion depth, from nose line to the wooden rail
const CORNER_END = 2.2 * 2 * R / Math.SQRT2; // cushion stops this far from a corner: mouth of 2.2 balls
const SIDE_END = 2.4 * R;               // half of a side mouth: 2.4 balls wide
const CORNER_CUT = 38, SIDE_CUT = 76;   // how sharply each jaw turns back, degrees
const KNUCKLE = 0.008;                  // radius of the rounded cushion tip
const LIP = 0.01, LIP_PULL = 0.8;       // the cloth slopes into the hole just outside its edge
// x, y, r is the hole itself: a ball drops when its centre goes over it.
const POCKETS = [
  { x: -0.015, y: -0.015, r: 0.072 }, { x: W / 2, y: -0.048, r: 0.066 }, { x: W + 0.015, y: -0.015, r: 0.072 },
  { x: -0.015, y: H + 0.015, r: 0.072 }, { x: W / 2, y: H + 0.048, r: 0.066 }, { x: W + 0.015, y: H + 0.015, r: 0.072 },
];

// Rounds the corner at k between the directions a->k and k->b.
function fillet(a, k, b, radius) {
  const unit = (x, y) => { const l = Math.hypot(x, y); return [x / l, y / l]; };
  const d1 = unit(k[0] - a[0], k[1] - a[1]), d2 = unit(b[0] - k[0], b[1] - k[1]);
  const turn = Math.acos(d1[0] * d2[0] + d1[1] * d2[1]), side = Math.sign(d1[0] * d2[1] - d1[1] * d2[0]);
  const t = radius * Math.tan(turn / 2), p1 = [k[0] - d1[0] * t, k[1] - d1[1] * t];
  const c = [p1[0] - d1[1] * side * radius, p1[1] + d1[0] * side * radius];
  const start = Math.atan2(p1[1] - c[1], p1[0] - c[0]);
  return [0, 1, 2, 3, 4].map(i => {
    const at = start + side * turn * i / 4;
    return [c[0] + Math.cos(at) * radius, c[1] + Math.sin(at) * radius];
  });
}

// One outline per cushion: jaw end, rounded tip, nose, rounded tip, jaw end. The playing side is to its left.
function cushion(k1, k2, cut1, cut2) {
  const len = Math.hypot(k2[0] - k1[0], k2[1] - k1[1]), u = [(k2[0] - k1[0]) / len, (k2[1] - k1[1]) / len];
  const n = [-u[1], u[0]];
  const back = (k, cut, way) => {
    const along = CW / Math.tan(cut * Math.PI / 180);
    return [k[0] + way * u[0] * along - n[0] * CW, k[1] + way * u[1] * along - n[1] * CW];
  };
  const a = back(k1, cut1, -1), b = back(k2, cut2, 1);
  return [a, ...fillet(a, k1, k2, KNUCKLE), ...fillet(k1, k2, b, KNUCKLE), b];
}

const c = CORNER_END, s = SIDE_END;
const CUSHIONS = [
  cushion([c, 0], [W / 2 - s, 0], CORNER_CUT, SIDE_CUT),
  cushion([W / 2 + s, 0], [W - c, 0], SIDE_CUT, CORNER_CUT),
  cushion([W, c], [W, H - c], CORNER_CUT, CORNER_CUT),
  cushion([W - c, H], [W / 2 + s, H], CORNER_CUT, SIDE_CUT),
  cushion([W / 2 - s, H], [c, H], SIDE_CUT, CORNER_CUT),
  cushion([0, H - c], [0, c], CORNER_CUT, CORNER_CUT),
];
const SEGMENTS = CUSHIONS.flatMap(line => line.slice(1).map((b, i) => {
  const a = line[i], ex = b[0] - a[0], ey = b[1] - a[1], len = Math.hypot(ex, ey);
  return { ax: a[0], ay: a[1], ex, ey, len2: len * len, nx: -ey / len, ny: ex / len };
}));
const HEAD = { x: W * 0.25, y: H / 2 }, FOOT = { x: W * 0.72, y: H / 2 };

function rackBalls(rand = Math.random) {
  const solids = [1, 2, 3, 4, 5, 6, 7], stripes = [9, 10, 11, 12, 13, 14, 15];
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  shuffle(solids); shuffle(stripes);
  // Triangle slots by row. Slot 4 (middle of row 3) is the 8; the two back corners are one of each kind.
  const order = new Array(15);
  order[4] = 8; order[10] = solids.pop(); order[14] = stripes.pop();
  const rest = shuffle([...solids, ...stripes]);
  for (let i = 0; i < 15; i++) if (order[i] === undefined) order[i] = rest.pop();
  const balls = [{ n: 0, x: HEAD.x, y: HEAD.y, vx: 0, vy: 0, in: false }];
  let k = 0;
  const gap = 2 * R + 0.0004;
  for (let row = 0; row < 5; row++)
    for (let i = 0; i <= row; i++) {
      balls.push({ n: order[k++], x: FOOT.x + row * gap * Math.sqrt(3) / 2, y: FOOT.y + (i - row / 2) * gap, vx: 0, vy: 0, in: false });
    }
  return balls.sort((a, b) => a.n - b.n);
}

const speedForPower = p => MIN_SPEED + (MAX_SPEED - MIN_SPEED) * Math.pow(Math.min(1, Math.max(0, p)), 1.4);

// Runs a whole shot. Mutates `balls` and returns frames for playback plus what happened.
function simulate(balls, angle, power, fps = 60) {
  const cue = balls[0];
  const v = speedForPower(power);
  cue.vx = Math.cos(angle) * v; cue.vy = Math.sin(angle) * v;
  const sub = 16, dt = 1 / (fps * sub);
  const ev = { firstHit: null, pocketed: [] };
  const frames = [], sounds = [];
  const snap = () => balls.map(b => b.in ? null : [+b.x.toFixed(4), +b.y.toFixed(4)]);
  frames.push(snap());
  for (let f = 0; f < fps * 30; f++) {
    for (let s = 0; s < sub; s++) step(balls, dt, ev, sounds, f);
    frames.push(snap());
    if (balls.every(b => b.in || (b.vx === 0 && b.vy === 0))) break;
  }
  for (const b of balls) { b.vx = 0; b.vy = 0; delete b.lip; delete b.lipTime; }
  return { frames, sounds, events: ev, fps };
}

function step(balls, dt, ev, sounds, frame) {
  for (const b of balls) {
    if (b.in) continue;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp === 0) continue;
    let ns = sp - (ROLL_DECEL + DRAG * sp) * dt;
    if (ns <= 0.005) {
      if (!b.lip) { b.vx = b.vy = 0; continue; }
      ns = Math.max(0, ns); // still tipping over the edge of a hole
    }
    b.vx *= ns / sp; b.vy *= ns / sp;
    b.x += b.vx * dt; b.y += b.vy * dt;
  }
  for (let i = 0; i < balls.length; i++) {
    const a = balls[i];
    if (a.in) continue;
    for (let j = i + 1; j < balls.length; j++) {
      const b = balls[j];
      if (b.in) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
      if (d2 >= 4 * R * R || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, over = (2 * R - d) / 2;
      a.x -= nx * over; a.y -= ny * over; b.x += nx * over; b.y += ny * over;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const imp = (1 + BALL_E) / 2 * rel;
      a.vx -= imp * nx; a.vy -= imp * ny; b.vx += imp * nx; b.vy += imp * ny;
      if (ev.firstHit === null && a.n === 0) ev.firstHit = b.n;
      if (rel > 0.08) sounds.push([frame, 'ball', +Math.min(1, rel / 3).toFixed(2)]);
    }
  }
  for (const b of balls) {
    if (b.in) continue;
    for (const g of SEGMENTS) bounce(b, g, frame, sounds);
    pocket(b, dt, ev, sounds, frame);
  }
}

// Ball against one straight piece of cushion (the ends of the piece act as rounded points).
function bounce(b, g, frame, sounds) {
  const px = b.x - g.ax, py = b.y - g.ay;
  const t = Math.min(1, Math.max(0, (px * g.ex + py * g.ey) / g.len2));
  const dx = px - g.ex * t, dy = py - g.ey * t, d = Math.hypot(dx, dy);
  if (d >= R) return;
  let nx = g.nx, ny = g.ny, gap = px * nx + py * ny;
  if ((t === 0 || t === 1) && d > 0) { nx = dx / d; ny = dy / d; gap = d; }
  b.x += nx * (R - gap); b.y += ny * (R - gap);
  const vn = b.vx * nx + b.vy * ny;
  if (vn >= 0) return;
  b.vx -= (1 + RAIL_E) * vn * nx; b.vy -= (1 + RAIL_E) * vn * ny;
  if (-vn > 0.15) sounds.push([frame, 'ball', +Math.min(0.6, -vn / 5).toFixed(2)]);
}

function pocket(b, dt, ev, sounds, frame) {
  b.lip = false;
  const speed = Math.hypot(b.vx, b.vy);
  // Safety net: nothing can get past the cushions and holes, but never let a ball leave the table.
  let drop = b.x < -CW || b.x > W + CW || b.y < -CW || b.y > H + CW;
  for (const p of POCKETS) {
    const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy);
    if (d >= p.r + LIP) continue;
    // A fast ball that only clips the edge skates across it; a slow one falls straight in.
    if (p.r - d > Math.min(0.01, speed * 0.003)) { drop = true; break; }
    b.lipTime = (b.lipTime || 0) + dt;
    if (b.lipTime > 3) continue; // wedged against a jaw: let it rest
    b.vx += dx / d * LIP_PULL * dt; b.vy += dy / d * LIP_PULL * dt;
    b.lip = true;
  }
  if (!drop) return;
  b.in = true; b.vx = b.vy = 0;
  ev.pocketed.push(b.n);
  sounds.push([frame, 'pocket', 1]);
}
// Is (x, y) a legal resting place for the cue ball?
function canPlace(balls, x, y) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  if (x < R || x > W - R || y < R || y > H - R) return false;
  return balls.every(b => b.n === 0 || b.in || Math.hypot(b.x - x, b.y - y) > 2 * R + 0.001);
}

module.exports = { W, H, R, CW, POCKETS, CUSHIONS, HEAD, FOOT, rackBalls, simulate, canPlace, speedForPower };

return module.exports; })();
const Rules = (() => { const module = { exports: {} }; const require = () => Physics;
// 8-ball rules (casual "bar" version of the standard game, no called pockets).
'use strict';
const P = require('./physics');

const groupOf = n => (n >= 1 && n <= 7) ? 'solids' : (n >= 9 && n <= 15) ? 'stripes' : null;
const other = p => p === 1 ? 2 : 1;

function newGame(breaker = 1, rand) {
  return {
    balls: P.rackBalls(rand), turn: breaker, groups: { 1: null, 2: null }, isBreak: true,
    ballInHand: false, winner: null, message: `Player ${breaker} breaks.`,
  };
}

const remaining = (game, group) => game.balls.filter(b => !b.in && groupOf(b.n) === group).map(b => b.n);

// The balls the given player is allowed to hit first.
function legalTargets(game, player) {
  const g = game.groups[player];
  if (!g) return game.balls.filter(b => !b.in && b.n !== 0 && b.n !== 8).map(b => b.n);
  const left = remaining(game, g);
  return left.length ? left : [8];
}

function spot(game, n, at) {
  const b = game.balls[n];
  let x = at.x;
  // Walk toward the foot rail, then back toward the head, until there is room.
  const free = px => game.balls.every(o => o === b || o.in || Math.hypot(o.x - px, o.y - at.y) > 2 * P.R + 0.001);
  for (let i = 0; i < 400 && !free(x); i++) x = i < 100 ? at.x + i * 0.006 : at.x - (i - 100) * 0.006;
  b.x = x; b.y = at.y; b.in = false;
}

// Applies the outcome of a shot. `targets` must be legalTargets() taken before the shot.
function resolveShot(game, ev, targets) {
  const me = game.turn, them = other(me), wasBreak = game.isBreak;
  game.isBreak = false;
  game.ballInHand = false;
  // Sinking the cue ball is the only foul. Missing, or hitting someone else's ball first, just ends the turn.
  const scratch = ev.pocketed.includes(0);
  const missed = !wasBreak && !targets.includes(ev.firstHit);

  if (ev.pocketed.includes(8)) {
    if (wasBreak) {
      spot(game, 8, P.FOOT);
    } else {
      const onEight = targets.length === 1 && targets[0] === 8;
      game.winner = (onEight && !scratch && !missed) ? me : them;
      game.message = game.winner === me ? `Player ${me} sinks the 8 and wins!`
        : `Player ${me} pocketed the 8 ${onEight ? 'on a bad shot' : 'too early'}. Player ${them} wins!`;
      return game;
    }
  }

  const potted = ev.pocketed.filter(n => n !== 0 && n !== 8);
  let claimed = '';
  if (!game.groups[me] && !wasBreak && !scratch && !missed && potted.length) {
    // The first ball hit decides the group when one of each drops.
    const kinds = potted.map(groupOf);
    const g = kinds.includes(groupOf(ev.firstHit)) ? groupOf(ev.firstHit) : kinds[0];
    game.groups[me] = g;
    game.groups[them] = g === 'solids' ? 'stripes' : 'solids';
    claimed = ` Player ${me} is ${g}.`;
  }

  if (scratch) {
    spot(game, 0, P.HEAD);
    game.turn = them;
    game.ballInHand = true;
    game.message = `Foul: cue ball pocketed. Player ${them} can place the cue ball.`;
    return game;
  }
  const mine = game.groups[me];
  const keep = !missed && (mine ? potted.some(n => groupOf(n) === mine) : potted.length > 0);
  if (!keep) game.turn = them;
  game.message = (potted.length ? `Pocketed ${potted.join(', ')}.` : 'Nothing dropped.') + claimed +
    (keep ? ` Player ${me} shoots again.` : ` Player ${them}'s turn.`);
  return game;
}

module.exports = { newGame, legalTargets, resolveShot, groupOf, remaining };

return module.exports; })();
const P = Physics;
// ---- game state ----
let game = Rules.newGame(1);
let selected = null;       // ball the current player is targeting
let aim = null;            // live aim angle in radians
let stage = 'select';      // select | aim | power
let busyTimer = null;      // set while balls are rolling
let lastShot = null;
let shotId = 0;
let nextBreaker = 2;
const clients = new Set(); // {ws, role: 'table' | 1 | 2}
let pull = 0;              // live pull-back shown on the table, 0..1

const connected = p => [...clients].some(c => c.role === p);

function snapshot() {
  return {
    table: { w: P.W, h: P.H, r: P.R, cw: P.CW, pockets: P.POCKETS, cushions: P.CUSHIONS },
    balls: game.balls.map(b => ({ n: b.n, x: b.x, y: b.y, in: b.in })),
    turn: game.turn, groups: game.groups, winner: game.winner, message: game.message,
    ballInHand: game.ballInHand, targets: Rules.legalTargets(game, game.turn),
    selected, aim, stage, rolling: !!busyTimer, shotId,
    players: { 1: connected(1), 2: connected(2) }, pull,
  };
}

function send(c, event, data) { if (c.ws.readyState === 1) c.ws.send(JSON.stringify({ event, data })); }
function broadcast(event = 'state', data = snapshot()) { for (const c of clients) send(c, event, data); }

function defaultAim() {
  const cue = game.balls[0];
  if (game.isBreak) return Math.atan2(P.FOOT.y - cue.y, P.FOOT.x - cue.x);
  const near = Rules.legalTargets(game, game.turn).map(n => game.balls[n])
    .sort((a, b) => Math.hypot(a.x - cue.x, a.y - cue.y) - Math.hypot(b.x - cue.x, b.y - cue.y))[0];
  return near ? Math.atan2(near.y - cue.y, near.x - cue.x) : 0;
}

function resetTurn() { selected = null; stage = 'select'; aim = defaultAim(); pull = 0; }
resetTurn();

function shoot(power) {
  const targets = Rules.legalTargets(game, game.turn);
  const shooter = game.turn;
  const angle = aim;
  const result = P.simulate(game.balls, angle, power);
  shotId++;
  lastShot = { id: shotId, frames: result.frames, sounds: result.sounds, fps: result.fps, angle, power, shooter };
  Rules.resolveShot(game, result.events, targets);
  resetTurn();
  const ms = result.frames.length / result.fps * 1000 + 800; // includes the cue's forward stroke on screen
  busyTimer = setTimeout(() => { busyTimer = null; broadcast(); }, ms);
  broadcast('shot', lastShot);
  broadcast();
}

// Returns an error string, or null when the action was applied.
function act(a) {
  if (a.type === 'newgame') {
    clearTimeout(busyTimer); busyTimer = null; lastShot = null;
    game = Rules.newGame(nextBreaker); nextBreaker = nextBreaker === 1 ? 2 : 1;
    resetTurn(); broadcast(); return null;
  }
  if (busyTimer) return 'balls are still rolling';
  if (game.winner) return 'game is over';
  // The computer (role "table") may pick balls and place the cue ball; only the shooter's phone aims and shoots.
  const fromShooter = a.player === game.turn;
  const fromTable = a.player === 'table';
  if (!fromShooter && !(fromTable && (a.type === 'select' || a.type === 'place'))) return 'not your turn';

  switch (a.type) {
    case 'select': {
      const b = game.balls[a.ball];
      if (!b || b.n === 0 || b.in) return 'that ball is not on the table';
      const cue = game.balls[0];
      selected = b.n; stage = 'aim';
      aim = Math.atan2(b.y - cue.y, b.x - cue.x);
      break;
    }
    case 'freeaim': selected = null; stage = 'aim'; aim = defaultAim(); break;
    case 'aim':
      if (!Number.isFinite(a.angle)) return 'bad angle';
      if (stage === 'power') return 'aim is locked';
      stage = 'aim'; aim = a.angle; break;
    case 'lock':
      if (!Number.isFinite(a.angle)) return 'bad angle';
      stage = 'power'; aim = a.angle; break;
    case 'pull':
      if (stage !== 'power' || !Number.isFinite(a.power)) return null;
      pull = Math.min(1, Math.max(0, a.power)); break;
    case 'back': pull = 0; stage = stage === 'power' ? 'aim' : 'select'; if (stage === 'select') selected = null; break;
    case 'shoot':
      if (stage !== 'power') return 'lock your aim first';
      if (!Number.isFinite(a.power)) return 'bad power';
      shoot(Math.min(1, Math.max(0, a.power))); return null;
    case 'place': {
      if (!game.ballInHand) return 'you cannot move the cue ball now';
      if (!P.canPlace(game.balls, a.x, a.y)) return 'no room there';
      game.balls[0].x = a.x; game.balls[0].y = a.y; game.balls[0].in = false;
      resetTurn(); break;
    }
    default: return 'unknown action';
  }
  broadcast();
  return null;
}

export { act, clients, broadcast };
