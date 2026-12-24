// A part-full bottle as a rigid body. It is five times life size with gravity to match, which keeps the solver happy.
import RAPIER from '../../vendor/rapier.mjs';
export const B = { H: 1.12, R: 0.17, COM: 0.27, G: 25, TABLE: 0, END: -1.55 }, DT = 1 / 120;
export async function makeWorld() { await RAPIER.init(); const w = new RAPIER.World({ x: 0, y: -B.G, z: 0 }); w.timestep = DT; return w; }
export function addTable(w, x) { w.createCollider(RAPIER.ColliderDesc.cuboid(0.75, 0.1, 1.9).setTranslation(x, -0.1, -0.6).setFriction(0.9).setRestitution(0.05)); w.createCollider(RAPIER.ColliderDesc.cuboid(0.9, 0.1, 6).setTranslation(x, -2.6, -2).setFriction(0.8)); }
// How much of a full turn the flick makes. Near a whole number of turns it is forgiving, in between it is not.
export const turnsFor = (k) => Math.max(0.15, k - 0.68 * Math.sin(2 * Math.PI * k) / (2 * Math.PI));
export class Bottle {
  constructor(w, x) {
    this.w = w; this.x = x; const I = 0.09;
    this.b = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, B.COM, 1).setCcdEnabled(true).setAdditionalMassProperties(1, { x: 0, y: 0, z: 0 }, { x: I, y: 0.018, z: I }, { x: 0, y: 0, z: 0, w: 1 }));
    const add = (d, y) => w.createCollider(d.setTranslation(0, y - B.COM, 0).setDensity(0).setFriction(0.85).setRestitution(0.08), this.b);
    add(RAPIER.ColliderDesc.cylinder(0.38, B.R), 0.38); add(RAPIER.ColliderDesc.cone(0.12, B.R), 0.88); add(RAPIER.ColliderDesc.cylinder(0.09, 0.075), 1.03);
    this.home();
  }
  home() { this.state = 'ready'; const b = this.b; b.setTranslation({ x: this.x, y: B.COM + 0.002, z: 0.95 }, true); b.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); }
  flip({ k, level }) {
    const n = turnsFor(k), vy = 8.6 * Math.sqrt(Math.min(1.7, Math.max(0.5, 0.35 + 0.65 * k))), T = 2 * vy / B.G, side = (1 - level) * 1.5 * (Math.random() < 0.5 ? -1 : 1);
    this.b.setLinvel({ x: 0, y: vy, z: (B.END - 0.95) / T }, true); this.b.setAngvel({ x: -n * 2 * Math.PI / T, y: 0, z: side / T }, true);
    this.state = 'air'; this.t = 0; this.T = T; this.turns = n; this.calm = 0;
  }
  up() { const q = this.b.rotation(); return 1 - 2 * (q.x * q.x + q.z * q.z); }
  after(dt) {                         // call once per physics step; returns 'land', 'cap' or 'fall' when it settles
    if (this.state === 'ready') return null; this.t += dt; const p = this.b.translation();
    if (this.state === 'air' && this.t > this.T * 0.8) {
      const v = this.b.linvel(), low = p.y - Math.abs(this.up()) * B.COM < 0.12 || this.t > this.T * 1.05;
      if (low && v.y > -vyMax(this.T) * 0.7 || this.t > this.T * 1.04) { // touchdown: the water sloshes and soaks up most of the spin
        this.state = 'settle'; const w = this.b.angvel(), good = this.up() > 0.8 ? 0.06 : 0.45; this.b.setAngvel({ x: w.x * good, y: 0, z: w.z * good }, true); this.b.setLinvel({ x: v.x * 0.3, y: v.y * 0.3, z: v.z * 0.12 }, true); return 'touch';
      }
    }
    if (this.state === 'settle') {
      const v = this.b.linvel(), w = this.b.angvel(); this.calm = Math.hypot(v.x, v.y, v.z) < 0.12 && Math.hypot(w.x, w.y, w.z) < 0.25 ? this.calm + dt : 0;
      if (this.calm > 0.16 || this.t > this.T + 2.2 || p.y < -0.6) { this.state = 'done'; const u = p.y < -0.3 ? 0 : this.up(); return u > 0.96 ? 'land' : u < -0.96 ? 'cap' : 'fall'; }
    }
    return null;
  }
}
const vyMax = (T) => T * B.G / 2;
