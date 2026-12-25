// A table seen from above with phone hands on it. Used by Bomb Squad and Surgery Panic.
import { THREE, mat, mesh, canvasTexture, ease } from './kit.js';
import { hand3d } from './hand3d.js';

// Keeps a w by d table (centred on x = 0) in view on any screen shape.
export function overhead(camera, w, d, cz = 0) {
  const set = () => {
    const t = Math.tan(camera.fov * Math.PI / 360), dist = Math.max(d / 2 / t, w / 2 / (t * camera.aspect)) * 1.08;
    camera.position.set(0, dist * 0.93, cz + dist * 0.37); camera.lookAt(0, 0, cz);
  };
  set(); addEventListener('resize', set);
}
// A flat printed panel lying on whatever is below it. redraw() repaints it when its words change.
export function decal(w, d, draw, parent, x, y, z, px = 90) {
  const tex = canvasTexture(Math.round(w * px), Math.round(d * px), (g, W, H) => draw(g, W, H));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); parent.add(m);
  m.redraw = (f = draw) => { const c = tex.image, g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); f(g, c.width, c.height); tex.needsUpdate = true; };
  return m;
}
export function words(g, text, x, y, size, colour = '#fff', font = 'Barlow', weight = 700) {
  g.font = `${weight} ${size}px ${font}, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = colour; g.fillText(text, x, y);
}
// The hand, the spot on the table it is over, and a ring that fills while an action takes hold.
export function tableHand(scene, colour) {
  const h = hand3d(colour, 0.62); scene.add(h.g);
  const flat = (geo, c, o = 1) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, depthTest: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.renderOrder = 5; scene.add(m); return m; };
  const spot = flat(new THREE.RingGeometry(0.22, 0.34, 28), colour, 0.95);
  const fill = flat(new THREE.RingGeometry(0.46, 0.68, 36, 1, 0, 0.01), '#fff');
  let shown = -1;
  return {
    hand: h,
    show(v) { h.g.visible = spot.visible = v; if (!v) fill.visible = false; },
    set(dt, x, y, z, roll, grip, progress = 0) {
      h.g.position.lerp(new THREE.Vector3(x, y + (grip ? 0.12 : 0.7), z), ease(dt, 25));
      h.g.rotation.set(-0.72, 0, 0); h.wrist.rotation.z = roll * Math.PI / 180;
      h.thumb.position.x += ((grip ? 0.2 : 0) - h.thumb.position.x) * ease(dt, 16); h.thumb.position.z += ((grip ? -0.4 : 0) - h.thumb.position.z) * ease(dt, 16);
      spot.position.set(x, y + 0.03, z);
      fill.visible = progress > 0.01; fill.position.set(x, y + 0.05, z);
      const p = Math.round(progress * 30) / 30;
      if (fill.visible && p !== shown) { shown = p; fill.geometry.dispose(); fill.geometry = new THREE.RingGeometry(0.46, 0.68, 36, 1, Math.PI / 2, -Math.PI * 2 * p); }
    },
  };
}
export function table(scene, w, d, colour, z = 0) { return mesh(new THREE.BoxGeometry(w, 1, d), mat(colour, { roughness: 0.65 }), 0, -0.5, z, scene, false); }
