// A hand on the big screen: forearm, palm, thumb and fingers. The fingertip is at the group's origin and it points down -z.
import { THREE, mat, mesh } from './kit.js';
export function hand3d(colour, s = 1) {
  const g = new THREE.Group(), skin = mat('#e8b48f', { roughness: 0.6 }), sleeve = mat(colour, { roughness: 0.55 });
  const seg = (r, len, x, y, z, parent, m = skin) => { const c = mesh(new THREE.CapsuleGeometry(r * s, len * s, 4, 10), m, x * s, y * s, z * s, parent); c.rotation.x = Math.PI / 2; return c; };
  const wrist = new THREE.Group(); g.add(wrist);
  const index = new THREE.Group(); wrist.add(index); seg(0.17, 1.1, 0, 0, 0.72, index);
  const thumb = new THREE.Group(); wrist.add(thumb); seg(0.19, 0.75, -0.4, -0.3, 1.15, thumb);
  for (let i = 0; i < 3; i++) seg(0.17, 0.4, 0.34 + i * 0.3, -0.12 - i * 0.04, 1.35 + i * 0.05, wrist);
  mesh(new THREE.BoxGeometry(1.3 * s, 0.42 * s, 1.0 * s), skin, 0.25 * s, -0.05 * s, 1.95 * s, wrist);
  seg(0.42, 0.5, 0.25, -0.05, 2.75, wrist); seg(0.46, 1.1, 0.28, -0.05, 3.9, wrist, sleeve);
  return { g, wrist, index, thumb };
}
