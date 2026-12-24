// One big set-piece per circuit, so each map has its own identity.
import * as THREE from './vendor/three.module.js';
import { std, mesh, glow, canvasTex, merge, xform } from './gfx.js';

const D = THREE.DoubleSide;

export function landmarks(t, group, ctx) {
  const { S, ground, clearSpot, at, place } = ctx;
  const animated = [];
  const spot = clearSpot();
  const size = Math.min(1.6, Math.max(0.5, spot.room / 55));
  const g = new THREE.Group(); g.position.set(spot.x, ground, spot.z); g.scale.setScalar(size); group.add(g);

  if (t.id === 'coral') { // a pirate ship in the lagoon, leaping fish and a sea arch
    const wood = std(0x8a5a34, { roughness: 0.8 }), sail = std(0xfff4dc, { side: D, roughness: 0.9 });
    const hull = new THREE.Shape(); hull.moveTo(-22, 0); hull.lineTo(20, 0); hull.lineTo(30, 12); hull.lineTo(-25, 10);
    const h = mesh(new THREE.ExtrudeGeometry(hull, { depth: 14, bevelEnabled: true, bevelSize: 2, bevelThickness: 2 }), wood, 0, 0, -7, g); h.castShadow = true;
    for (const [x, ht] of [[-12, 40], [4, 52], [18, 34]]) {
      mesh(new THREE.CylinderGeometry(0.7, 1, ht, 8), wood, x, 10 + ht / 2, 0, g).castShadow = true;
      for (let k = 0; k < 2; k++) mesh(new THREE.CylinderGeometry(9 - k * 2, 9 - k * 2, ht * 0.3, 12, 1, true, -0.9, 1.8), sail, x - 6, 10 + ht * (0.45 + k * 0.34), 0, g).rotation.y = Math.PI / 2;
      mesh(new THREE.PlaneGeometry(6, 3.4), std(0x1b1b22, { side: D }), x + 3, 12 + ht, 0, g);
    }
    for (let k = 0; k < 9; k++) {
      const fish = mesh(merge([xform(new THREE.SphereGeometry(1, 12, 8), 0, 0, 0, 0, 0, 0, 0.8, 1, 2.2), xform(new THREE.ConeGeometry(1, 1.8, 4), 0, 0, -2.8, Math.PI / 2)]), std([0xff7b54, 0x4cc9f0, 0xffd23f][k % 3], { metalness: 0.4, roughness: 0.25 }), 0, 0, 0, group);
      const a = k * 0.7, r = spot.room * 0.6;
      animated.push((time) => {
        const p = (time * 0.35 + k / 9) % 1;
        fish.position.set(spot.x + Math.cos(a) * r + p * 14, ground - 2 + Math.sin(p * Math.PI) * 14, spot.z + Math.sin(a) * r);
        fish.rotation.set(-Math.cos(p * Math.PI), Math.PI / 2, 0);
      });
    }
  }

  if (t.id === 'frost') { // a giant peak, igloos and northern lights
    const peak = (x, z, r, h) => {
      mesh(new THREE.ConeGeometry(r, h, 9, 4), std(0x8a97b8, { flatShading: true }), x, ground + h / 2 - 3, z, group);
      mesh(new THREE.ConeGeometry(r * 0.42, h * 0.42, 9, 2), std(0xffffff, { flatShading: true }), x, ground + h * 0.79 - 2.6, z, group);
    };
    for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2; peak(Math.cos(a) * (ctx.reach + 290), Math.sin(a) * (ctx.reach + 290), 130 + (k % 3) * 40, 170 + (k % 4) * 45); }
    peak(spot.x, spot.z, spot.room * 0.8, 90 * size);
    for (const [dx, dz] of [[1, 0.2], [-0.8, 0.7], [0.1, -1]]) {
      const x = spot.x + dx * spot.room * 0.85, z = spot.z + dz * spot.room * 0.85;
      mesh(new THREE.SphereGeometry(5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), std(0xf2f8ff, { flatShading: true }), x, ground, z, group);
      mesh(new THREE.BoxGeometry(3, 2.6, 3), std(0xdcebfa), x, ground + 1.2, z + 5, group);
      glow(group, 0xffc46b, 5, x, ground + 1.6, z + 6.8, 0.8);
    }
    const curtain = canvasTex(256, 64, (c) => { for (let x = 0; x < 256; x++) { const gr = c.createLinearGradient(0, 0, 0, 64), v = 0.35 + 0.35 * Math.sin(x * 0.11) * Math.sin(x * 0.037); gr.addColorStop(0, 'rgba(120,80,255,0)'); gr.addColorStop(0.55, `rgba(60,255,170,${Math.max(0, v)})`); gr.addColorStop(1, 'rgba(60,255,170,0)'); c.fillStyle = gr; c.fillRect(x, 0, 1, 64); } });
    for (let k = 0; k < 3; k++) {
      const a = mesh(new THREE.CylinderGeometry(640 + k * 40, 640 + k * 40, 150, 48, 1, true, k * 2.1, 2.2), new THREE.MeshBasicMaterial({ map: curtain.clone(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: D, fog: false }), 0, 200 + k * 30, 0, group);
      animated.push((time) => { a.material.map.offset.x = time * 0.012 * (k + 1); a.rotation.y = Math.sin(time * 0.07 + k) * 0.2; });
    }
  }

  if (t.id === 'ember') { // an erupting volcano in the middle of the circuit, and ancient ribs over the road
    const rock = std(0x35222a, { flatShading: true, side: D });
    mesh(new THREE.CylinderGeometry(10, 46, 62, 14, 5, true), rock, 0, 31, 0, g).castShadow = true;
    mesh(new THREE.CircleGeometry(9.6, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff8a00 }), 0, 60, 0, g);
    for (let k = 0; k < 6; k++) {
      const a = k * 1.05;
      const flow = mesh(new THREE.PlaneGeometry(3 + (k % 3), 70, 1, 1), new THREE.MeshBasicMaterial({ color: k % 2 ? 0xff5a00 : 0xffa31a, side: D }), Math.cos(a) * 28.5, 30, Math.sin(a) * 28.5, g);
      flow.lookAt(g.localToWorld(new THREE.Vector3(Math.cos(a) * 80, 70, Math.sin(a) * 80)));
    }
    const plume = glow(g, 0xff6a00, 46, 0, 68, 0, 0.9);
    const bombs = Array.from({ length: 12 }, () => mesh(new THREE.DodecahedronGeometry(1.6), new THREE.MeshBasicMaterial({ color: 0xffb03a }), 0, 0, 0, g));
    animated.push((time) => {
      plume.scale.setScalar(44 + Math.sin(time * 6) * 8);
      bombs.forEach((b, k) => { const p = (time * 0.4 + k / 12) % 1, a = k * 2.4; b.position.set(Math.cos(a) * p * 34, 60 + p * 70 - p * p * 100, Math.sin(a) * p * 34); });
    });
    const bone = std(0xe8dcc0, { roughness: 0.7 }), rib = new THREE.TorusGeometry(17.5, 0.9, 8, 28, Math.PI * 1.15).rotateZ(-0.23);
    for (let k = 0; k < 7; k++) { const i = Math.round(S.length * 0.34) + k * 9; if (!ctx.blocked(i)) place(mesh(rib, bone, 0, 0, 0, group), i, 0).castShadow = true; }
  }

  if (t.id === 'neon') { // a turning ferris wheel and sweeping searchlights
    const wheel = new THREE.Group(); wheel.position.y = 40; g.add(wheel);
    for (const z of [-3, 3]) {
      mesh(new THREE.TorusGeometry(32, 0.7, 8, 64), new THREE.MeshBasicMaterial({ color: z > 0 ? 0xff2bd6 : 0x22f0ff }), 0, 0, z, wheel);
      for (let k = 0; k < 12; k++) mesh(new THREE.BoxGeometry(64, 0.4, 0.4), std(0x9aa4d0, { metalness: 0.7 }), 0, 0, z, wheel).rotation.z = (k / 12) * Math.PI;
    }
    const cabins = Array.from({ length: 16 }, (_, k) => {
      const c = mesh(new THREE.BoxGeometry(5, 4, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL(k / 16, 0.9, 0.6) }), 0, 0, 0, g);
      glow(c, 0xffffff, 8, 0, 0, 0, 0.3); return c;
    });
    for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(0.8, 1.6, 46, 8), std(0x6a74a0, { metalness: 0.7 }), s * 12, 20, 0, g).rotation.z = s * 0.29;
    animated.push((time) => {
      wheel.rotation.z = time * 0.16;
      cabins.forEach((c, k) => { const a = time * 0.16 + (k / 16) * Math.PI * 2; c.position.set(Math.cos(a) * 32, 40 + Math.sin(a) * 32 - 3, 0); });
    });
    for (let k = 0; k < 4; k++) {
      const beam = new THREE.Group(); beam.position.set(Math.cos(k * 1.7) * ctx.reach * 0.85, ground, Math.sin(k * 1.7) * ctx.reach * 0.85); group.add(beam);
      mesh(new THREE.CylinderGeometry(16, 1, 260, 20, 1, true).translate(0, 130, 0), new THREE.MeshBasicMaterial({ color: k % 2 ? 0x22f0ff : 0xff2bd6, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, side: D }), 0, 0, 0, beam);
      animated.push((time) => beam.rotation.set(Math.sin(time * 0.5 + k) * 0.5, 0, Math.cos(time * 0.37 + k * 2) * 0.5));
    }
  }
  return (time) => animated.forEach((f) => f(time));
}
