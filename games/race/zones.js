// Three themed districts per circuit, so a lap is a journey through different places.
import * as THREE from './vendor/three.module.js';
import { std, mesh, merge, xform, instanced } from './gfx.js';

// [name, kind, main colour, second colour]
export const ZONES = {
  coral: [['Lollipop Lagoon', 'lollipop', 0xff5d8f, 0xffffff], ['Bamboo Run', 'bamboo', 0x7bc043, 0x3f7d20], ['Sunken Temple', 'ruins', 0xd9c9a3, 0x4ecdc4]],
  frost: [['Crystal Garden', 'crystal', 0x7ae7ff, 0xc08cff], ['Windmill Ridge', 'windmill', 0xb5651d, 0xffffff], ['Lantern Village', 'lantern', 0xffb347, 0x8b1e3f]],
  ember: [['Mushroom Hollow', 'mushroom', 0xff4d6d, 0xffe8d6], ['Dragon Bones', 'bones', 0xefe6d5, 0xff7b00], ['Obsidian Shrine', 'crystal', 0xff3d00, 0x7b2cbf]],
  neon: [['Hologram Alley', 'hoops', 0x22f0ff, 0xff2bd6], ['Glow Forest', 'mushroom', 0x39ff88, 0x22f0ff], ['Candy Circuit', 'lollipop', 0xffd23f, 0xff2bd6]],
};
export const RANGES = [[0.12, 0.30], [0.42, 0.62], [0.72, 0.92]];

export function buildZones(t, group, { S, N, WALL, point, orient, place, farFromRoad, blocked, ground }) {
  ZONES[t.id].forEach(([, kind, a, b], z) => {
    const from = Math.round(RANGES[z][0] * N), to = Math.round(RANGES[z][1] * N);
    const glowing = t.night || kind === 'crystal' || kind === 'hoops';
    const matA = std(a, { roughness: 0.45, emissive: a, emissiveIntensity: glowing ? 0.9 : 0.12, flatShading: kind === 'crystal' });
    const matB = std(b, { roughness: 0.6, emissive: b, emissiveIntensity: glowing ? 0.7 : 0.08, side: THREE.DoubleSide });
    // beside the road, standing on a plinth that reaches down to the ground
    const spots = [], stems = [];
    let n = 0;
    for (let i = from; i < to; i += 11) for (const side of [-1, 1]) {
      const s = S[i]; n++;
      if (s.u.y < 0.8 || blocked(i)) continue;
      const p = point(i, side * (WALL + 6 + ((n * 7) % 9)), 0);
      if (!farFromRoad(p.x, p.z, WALL + 4)) continue;
      const size = 0.8 + ((n * 13) % 10) / 14;
      spots.push({ x: p.x, y: p.y - 1, z: p.z, ry: n, s: size });
      if (p.y - ground > 2) stems.push({ x: p.x, y: ground, z: p.z, sx: size, sz: size, sy: p.y - ground });
    }
    instanced(group, xform(new THREE.CylinderGeometry(1.4, 2.2, 1, 7), 0, 0.5, 0), std(t.night ? 0x2a2d55 : 0x8d8578, { flatShading: true }), stems, false);
    const put = (geo, mat) => instanced(group, geo, mat, spots);
    if (kind === 'lollipop') {
      put(xform(new THREE.CylinderGeometry(0.35, 0.35, 9, 8), 0, 4.5, 0), matB);
      put(xform(new THREE.TorusGeometry(2.2, 1.2, 10, 24), 0, 11.5, 0), matA);
      put(xform(new THREE.SphereGeometry(1.3, 12, 8), 0, 11.5, 0), matB);
    } else if (kind === 'bamboo') {
      put(merge([[0, 0, 15], [1.6, 0.8, 11], [-1.2, 1.4, 13]].map(([x, zz, h]) => xform(new THREE.CylinderGeometry(0.45, 0.55, h, 7), x, h / 2, zz))), matA);
      put(merge([[0, 0, 15], [1.6, 0.8, 11], [-1.2, 1.4, 13]].map(([x, zz, h]) => xform(new THREE.ConeGeometry(2.2, 3, 5), x, h + 0.5, zz))), matB);
    } else if (kind === 'ruins') {
      put(merge([xform(new THREE.CylinderGeometry(1.3, 1.5, 11, 8), 0, 5.5, 0), xform(new THREE.BoxGeometry(4, 1.2, 4), 0, 11.4, 0), xform(new THREE.BoxGeometry(4.4, 1, 4.4), 0, 0.5, 0)]), matA);
      put(xform(new THREE.OctahedronGeometry(1.4), 0, 14.5, 0), matB);
    } else if (kind === 'crystal') {
      put(merge([xform(new THREE.OctahedronGeometry(2), 0, 6, 0, 0, 0, 0, 0.9, 3.2, 0.9), xform(new THREE.OctahedronGeometry(1.4), 2, 2.5, 0.5, 0, 0, -0.5, 1, 2.2, 1)]), matA);
      put(xform(new THREE.OctahedronGeometry(1.2), -2, 2, -0.6, 0, 0, 0.6, 1, 2.4, 1), matB);
    } else if (kind === 'windmill') {
      put(xform(new THREE.CylinderGeometry(1.4, 2.6, 11, 8), 0, 5.5, 0), matA);
      put(merge([0, 1, 2, 3].map((k) => xform(new THREE.BoxGeometry(1.4, 7, 0.2), Math.sin(k * 1.5708) * 3.5, 11 + Math.cos(k * 1.5708) * 3.5, 2.1, 0, 0, -k * 1.5708))), matB);
    } else if (kind === 'lantern') {
      put(xform(new THREE.CylinderGeometry(0.25, 0.3, 10, 6), 0, 5, 0), matB);
      put(merge([xform(new THREE.SphereGeometry(1.8, 12, 10), 0, 11, 0, 0, 0, 0, 1, 1.25, 1)]), matA);
      put(xform(new THREE.ConeGeometry(2.4, 1.6, 8), 0, 13.6, 0), matB);
    } else if (kind === 'mushroom') {
      put(xform(new THREE.CylinderGeometry(0.9, 1.5, 8, 10), 0, 4, 0), matB);
      put(xform(new THREE.SphereGeometry(5, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0, 7.4, 0, 0, 0, 0, 1, 0.75, 1), matA);
    } else if (kind === 'bones') {
      put(xform(new THREE.TorusGeometry(6, 0.7, 6, 20, Math.PI * 0.7), 0, 1, 0, 0, 0, 0.45), matA);
      put(xform(new THREE.SphereGeometry(1, 10, 8), -5.5, 0.8, 0), matB);
    } else if (kind === 'hoops') {
      put(xform(new THREE.BoxGeometry(0.6, 12, 4), 0, 6, 0), matA);
      put(xform(new THREE.BoxGeometry(0.8, 1.6, 4.4), 0, 9, 0), matB);
    }
    // something overhead to drive through, different in every district
    const span = kind === 'hoops' || kind === 'ruins' || kind === 'lantern' || kind === 'crystal';
    for (let i = from + 8, k = 0; i < to; i += span ? 34 : 90, k++) {
      if (blocked(i)) continue;
      const g = place(new THREE.Group(), i, 0); group.add(g);
      if (kind === 'ruins') {
        for (const side of [-1, 1]) mesh(new THREE.BoxGeometry(2, 13, 2), matA, side * (WALL + 0.5), 6.5, 0, g);
        mesh(new THREE.BoxGeometry(WALL * 2 + 4, 2.2, 2.6), matA, 0, 13.5, 0, g);
      } else if (kind === 'lantern') {
        const rope = mesh(new THREE.TorusGeometry(WALL + 1, 0.12, 5, 30, Math.PI), matB, 0, 0, 0, g); rope.scale.y = 0.75;
        for (let j = 1; j < 8; j++) { const an = (j / 8) * Math.PI; mesh(new THREE.SphereGeometry(0.9, 10, 8), matA, Math.cos(an) * (WALL + 1), Math.sin(an) * (WALL + 1) * 0.75 - 0.9, 0, g); }
      } else {
        const hoop = mesh(new THREE.TorusGeometry(WALL + 1.2, kind === 'crystal' ? 1.1 : 0.5, kind === 'crystal' ? 4 : 8, kind === 'hoops' ? 6 : 24, Math.PI), k % 2 ? matB : matA, 0, 0, 0, g);
        if (kind !== 'hoops' && kind !== 'crystal') hoop.scale.y = 0.85;
      }
    }
  });
}
