// Regulation lane, pins and ball as rigid bodies. Metres and kilograms. The bowler stands at z = 0 and the pins are at -z.
import RAPIER from '../../vendor/rapier.mjs';
export const LANE = { W: 1.054, HEAD: -18.29, END: -19.32, OIL: -12.2, R: 0.1085, GUT: 0.235 };
const PIN_MASS = 1.55, BALL_MASS = 6.8, G = 9.81;
// Radius of a regulation pin at each height.
export const PROFILE = [[0, 0.0257], [0.019, 0.0358], [0.057, 0.0497], [0.086, 0.0563], [0.1143, 0.0605], [0.149, 0.0578], [0.184, 0.0471], [0.219, 0.0315], [0.254, 0.0228], [0.276, 0.0236], [0.3, 0.0277], [0.343, 0.0323], [0.368, 0.0262], [0.381, 0.008]];
export const SPOTS = []; for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) SPOTS.push([(i - r / 2) * 0.3048, LANE.HEAD - r * 0.264]);
export const DT = 1 / 180;
const LANE_BALL = 0x00010002, LANE_PIN = 0x00010004, BALL = 0x0002ffff, PIN = 0x0004ffff;         // the ball feels oil, which is added by hand below
export async function makeLane() {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -G, z: 0 }); world.timestep = DT; world.numSolverIterations = 8; world.lengthUnit = 0.1;       // pins are small, so contacts must be tighter than the default
  const L = 21, floor = (hx, hy, hz, x, y, z, f, e, group) => { const c = RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setFriction(f).setRestitution(e); if (group) c.setCollisionGroups(group); return world.createCollider(c); };
  const mid = LANE.END / 2 + 0.5;
  floor(LANE.W / 2, 0.05, (-LANE.END + 1) / 2, 0, -0.05, mid, 0, 0.1, LANE_BALL).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min);
  floor(LANE.W / 2, 0.05, (-LANE.END + 1) / 2, 0, -0.05, mid, 0.42, 0.35, LANE_PIN);
  for (const s of [-1, 1]) {
    floor(LANE.GUT / 2, 0.05, L / 2, s * (LANE.W / 2 + LANE.GUT / 2), -0.15, -L / 2 + 1, 0.2, 0.05);
    floor(0.03, 0.4, L / 2, s * (LANE.W / 2 + LANE.GUT + 0.03), 0.2 - 0.32, -L / 2 + 1, 0.2, 0.2);
    floor(0.03, 0.6, 1.2, s * (LANE.W / 2 + LANE.GUT + 0.03), 0.4, LANE.HEAD - 0.5, 0.25, 0.45);        // kickbacks beside the pins
  }
  floor(1, 0.05, 0.8, 0, -0.5, LANE.END - 0.75, 0.9, 0); floor(1, 1.2, 0.05, 0, 0.4, LANE.END - 1.35, 0.8, 0.02);
  const hull = (from, to) => { const p = []; for (const [y, r] of PROFILE.slice(from, to)) for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; p.push(Math.cos(a) * r, y - 0.147, Math.sin(a) * r); } return RAPIER.ColliderDesc.convexHull(new Float32Array(p)); };
  const pins = SPOTS.map(([x, z]) => {
    const b = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, 0.147, z).setCanSleep(true).setAngularDamping(0.12).setCcdEnabled(true)
      .setAdditionalMassProperties(PIN_MASS, { x: 0, y: 0, z: 0 }, { x: 0.0141, y: 0.0021, z: 0.0141 }, { x: 0, y: 0, z: 0, w: 1 }));
    for (const [a, c] of [[0, 8], [7, 10], [9, 14]]) world.createCollider(hull(a, c).setDensity(0).setFriction(0.32).setRestitution(0.62).setCollisionGroups(PIN), b);
    return { b, home: [x, z], up: true, spot: [x, z] };
  });
  const ball = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, -5, 3).setCcdEnabled(true).setCanSleep(false).setLinearDamping(0.01).setEnabled(false));
  const skin = world.createCollider(RAPIER.ColliderDesc.ball(LANE.R).setMass(BALL_MASS).setFriction(0.16).setRestitution(0.25).setCollisionGroups(BALL), ball);
  const events = new RAPIER.EventQueue(true); const api = { world, pins, ball, gutter: false, hits: 0,
    // speed m/s, heading in radians to the right, side spin rad/s (positive hooks left), loft m/s
    roll({ x, speed, heading, side, loft }) {
      skin.setCollisionGroups(BALL); ball.setEnabled(true); ball.setTranslation({ x, y: LANE.R + 0.004 + (loft > 0.2 ? 0.05 : 0), z: -0.05 }, true); ball.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
      ball.setLinvel({ x: Math.sin(heading) * speed, y: loft, z: -Math.cos(heading) * speed }, true); ball.setAngvel({ x: -speed * 0.35 / LANE.R, y: 0, z: side }, true); api.gutter = false; api.hits = 0;
    },
    step() {
      const p = ball.translation(), v = ball.linvel(), w = ball.angvel();
      if (ball.isEnabled() && !api.gutter && p.y < LANE.R + 0.012 && p.y > LANE.R - 0.03 && p.z > LANE.END && p.z < 0.5) {
        // sliding friction where the ball touches the lane: slick oil first, then dry boards, which is what makes a hook turn late
        const sx = v.x + w.z * LANE.R, sz = v.z - w.x * LANE.R, s = Math.hypot(sx, sz), mu = p.z > LANE.OIL ? 0.035 : 0.21;
        if (s > 0.01) { const j = Math.min(mu * BALL_MASS * G * DT, BALL_MASS * s * 2 / 7), fx = -sx / s * j, fz = -sz / s * j; ball.applyImpulse({ x: fx, y: 0, z: fz }, true); ball.applyTorqueImpulse({ x: -LANE.R * fz, y: 0, z: LANE.R * fx }, true); }
      }
      if (ball.isEnabled() && !api.gutter && Math.abs(p.x) > LANE.W / 2 && p.y < LANE.R - 0.02 && p.z > LANE.END) { api.gutter = true; skin.setCollisionGroups(0x00020001); }        // a gutter ball never counts, so it can't touch pins
      if (ball.isEnabled() && p.z < LANE.END - 0.3) ball.setLinvel({ x: v.x * 0.98, y: v.y, z: v.z * 0.97 }, true);
      // a pin nobody touched must not creep over from solver drift
      for (const q of pins) if (q.up && api.tilt(q) > 0.985) { const w = q.b.angvel(), l = q.b.linvel(); if (Math.hypot(w.x, w.y, w.z) < 0.3 && Math.hypot(l.x, l.y, l.z) < 0.05) { q.b.setAngvel({ x: 0, y: 0, z: 0 }, false); q.b.setLinvel({ x: 0, y: l.y, z: 0 }, false); } }
      world.step(events); events.drainCollisionEvents(() => {});
    },
    tilt(p) { const q = p.b.rotation(); return 1 - 2 * (q.x * q.x + q.z * q.z); },            // 1 upright, 0 on its side
    count() { let n = 0; for (const p of pins) if (p.up && (api.tilt(p) < 0.85 || p.b.translation().y < 0.05)) n++; return n; },
    still() { return pins.every((p) => { if (!p.up) return true; const v = p.b.linvel(), t = p.b.translation(); return t.z < LANE.END || t.y < -0.05 || Math.hypot(v.x, v.y, v.z) < 0.06; }); },
    // Clears fallen pins and stands the rest up where they are, or sets all ten.
    reset(all) {
      for (const p of pins) {
        if (all) { p.up = true; p.spot = p.home; } else if (p.up && (api.tilt(p) < 0.85 || p.b.translation().y < 0.05)) p.up = false; else if (p.up) { const t = p.b.translation(); p.spot = [t.x, t.z]; }
        p.b.setEnabled(p.up); if (p.up) { p.b.setTranslation({ x: p.spot[0], y: 0.1471, z: p.spot[1] }, true); p.b.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true); p.b.setLinvel({ x: 0, y: 0, z: 0 }, true); p.b.setAngvel({ x: 0, y: 0, z: 0 }, true); }
      }
      ball.setEnabled(false); ball.setTranslation({ x: 0, y: -5, z: 3 }, false);
    } };
  api.reset(true); return api;
}
// A judged delivery becomes a ball. Speeds are real: arm speed times arm length plus a walking approach.
export function throwFrom(r, { sens, x, aim }) {
  const w = r.speed * Math.PI / 180, late = Math.max(0, r.angle - 28), early = Math.max(0, -8 - r.angle);
  // A lane is narrow, so the arm steers gently: the first few degrees count as straight, and even a wild swing stays near the lane.
  const steer = Math.sign(r.path) * Math.min(1.7, Math.max(0, Math.abs(r.path) - 5) * 0.055 * (sens / 0.6));
  // Curve comes from turning the wrist on the way through: nothing for a small wobble, more the further you twist.
  const tw = r.twist || 0, side = Math.sign(tw) * Math.min(16, Math.max(0, Math.abs(tw) - 18) * 0.25);
  const speed = Math.min(12.5, w * 0.76 + 1.5) * (1 - Math.min(0.45, late * 0.012 + early * 0.012));
  return { x, speed: Math.max(2.2, speed), heading: (aim + steer) * Math.PI / 180, side, loft: Math.min(2.4, late * 0.055) };
}
