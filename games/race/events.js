// Surprises: the circuit changes while you race, so no lap repeats the one before.
import * as THREE from './vendor/three.module.js';
import { std, mesh, glow, rnd } from './gfx.js';

const ROLLERS = { coral: ['BEACH BALLS LOOSE!', 0xff5d8f], frost: ['SNOWBALL AVALANCHE!', 0xffffff], ember: ['LAVA BOULDERS!', 0xff6a00], neon: ['ROGUE ENERGY ORBS!', 0x39ff88] };
const FINALE = { coral: ['frenzy', 'FINAL LAP: TURBO TIDE!'], frost: ['moon', 'FINAL LAP: MOON GRAVITY!'], ember: ['meteors', 'FINAL LAP: METEOR STORM!'], neon: ['frenzy', 'FINAL LAP: OVERDRIVE!'] };

export function createEvents(api) {
  let group = null, phase = 1, rollers = [], meteors = [], pads = [], timer = 0, party = 0;

  function clear() {
    if (group) { api.scene.remove(group); group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); }
    group = null; rollers = []; meteors = []; pads = []; phase = 1;
  }
  const closed = (world, i) => world.forkAt(i) || world.S[i].glue; // no hazards on splits, loops or corkscrews

  function addRollers(world) {
    const color = ROLLERS[world.def.id][1];
    const mat = std(color, { roughness: 0.35, emissive: color, emissiveIntensity: 0.35, flatShading: world.def.id !== 'coral' });
    const geo = new THREE.IcosahedronGeometry(1.9, world.def.id === 'coral' ? 2 : 1);
    for (let n = 0; n < 16; n++) {
      const m = mesh(geo, mat, 0, 0, 0, group); m.castShadow = true;
      rollers.push({ m, s: world.length * ((n + 0.6) / 16), lat: 0, base: rnd(-6, 6), wave: rnd(0, 6), speed: rnd(9, 18) });
    }
  }
  function addFrenzy(world) {
    const mat = new THREE.MeshBasicMaterial({ color: 0x5ef2ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    const geo = new THREE.PlaneGeometry(4.5, 9); geo.rotateX(-Math.PI / 2);
    for (let n = 0; n < 22; n++) {
      const i = world.free((n + 0.5) / 22), lat = [-6, 0, 6, 0][n % 4];
      world.place(mesh(geo, mat, 0, 0, 0, group), i, lat, 0.3);
      pads.push({ s: i * world.seg, lat });
    }
  }

  // lap: 1, 2 or 3
  function setPhase(next) {
    const world = api.world();
    while (phase < next) {
      phase++;
      if (!group) { group = new THREE.Group(); api.scene.add(group); }
      if (phase === 2) { addRollers(world); api.announce('LAP 2: ' + ROLLERS[world.def.id][0]); }
      if (phase === 3) {
        const [kind, text] = FINALE[world.def.id];
        if (kind === 'frenzy') addFrenzy(world);
        api.announce(text);
      }
    }
  }
  const finale = () => (phase === 3 ? FINALE[api.world().def.id][0] : null);

  function update(dt) {
    if (!group) return;
    const world = api.world();
    for (const b of rollers) {
      b.s = (b.s - b.speed * dt + world.length) % world.length;
      b.wave += dt; b.lat = b.base + Math.sin(b.wave * 1.3) * 3;
      const i = Math.floor(b.s / world.seg) % world.S.length;
      b.m.visible = !closed(world, i);
      if (!b.m.visible) continue;
      api.pos(b.s, b.lat, 1.9 + (world.def.id === 'coral' ? Math.abs(Math.sin(b.wave * 3)) * 2 : 0), b.m.position);
      b.m.rotation.x -= dt * b.speed * 0.5; b.m.rotation.y += dt;
      for (const k of api.karts()) if (k.air < 2.5 && api.near(k, b, 3.2)) api.hit(k);
    }
    if (finale() === 'meteors' && (timer -= dt) <= 0) {
      timer = 0.55;
      const all = api.karts(), k = all[Math.floor(rnd(0, all.length))];
      const s = k.s + rnd(40, 95), i = Math.floor((((s / world.seg) % world.S.length) + world.S.length) % world.S.length);
      if (!closed(world, i)) {
        const lat = rnd(-9, 9);
        const ring = mesh(new THREE.RingGeometry(2.4, 3.6, 24), new THREE.MeshBasicMaterial({ color: 0xff2d2d, side: THREE.DoubleSide }), 0, 0, 0, group);
        world.place(ring, i, lat, 0.35); ring.rotateX(-Math.PI / 2);
        const rock = mesh(new THREE.IcosahedronGeometry(1.7, 0), std(0x3b2b2b, { emissive: 0xff5a00, emissiveIntensity: 1.2, flatShading: true }), 0, 0, 0, group);
        glow(rock, 0xff7b00, 9, 0, 0, 0, 0.8);
        meteors.push({ s, lat, ring, rock, t: 1.5 });
      }
    }
    meteors = meteors.filter((m) => {
      m.t -= dt;
      api.pos(m.s, m.lat, 1 + Math.max(0, m.t) * 34, m.rock.position);
      if (m.t > 0) return true;
      for (const k of api.karts()) if (k.air < 3 && api.near(k, m, 4)) api.hit(k);
      api.burst(m.rock.position, 0xff7b00, 20, 14);
      for (const o of [m.ring, m.rock]) { group.remove(o); o.geometry.dispose(); o.material.dispose(); }
      return false;
    });
    // fireworks over the leaders on the last lap
    if (phase === 3 && (party -= dt) <= 0) {
      party = 0.45;
      const k = api.karts()[Math.floor(rnd(0, api.karts().length))];
      api.burst({ x: k.pos.x + rnd(-45, 45), y: k.pos.y + rnd(20, 34), z: k.pos.z + rnd(-45, 45) }, [0xff5d8f, 0xffd23f, 0x5ef2ff, 0x39ff88][Math.floor(rnd(0, 4))], 26, 16);
    }
  }

  return {
    clear, setPhase, update, finale,
    get phase() { return phase; },
    get pads() { return pads; },
    hazards: () => [...rollers.filter((b) => b.m.visible), ...meteors],
  };
}
