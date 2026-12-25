// A counter seen from the Kitchen's angle, with the Kitchen's phone hands on it. Used by Bomb Squad and Surgery Panic.
import { THREE, mat, mesh, canvasTexture, ease, el, pin } from './kit.js';

// Keeps a w by d counter (centred on x = 0) in view on any screen shape, tilted like the Kitchen.
export function overhead(camera, w, d, cz = 0) {
  const set = () => {
    const t = Math.tan(camera.fov * Math.PI / 360), need = Math.max(w / 2 / (t * camera.aspect), d / 2 / t);
    camera.position.set(0, need * 0.73, cz + need * 0.68); camera.lookAt(0, 0, cz);
  };
  set(); addEventListener('resize', set);
}
// The Kitchen's room: a speckled worktop, a tiled wall behind it and dark floor below.
export function room(scene, { far = -5.1, near = 5, width = 17.4, top = '#d9c7a8', flecks = ['#c9b595', '#e8dabf', '#b9a488'], wall = '#7fb8b0', grout = '#e8f2ef' } = {}) {
  scene.background = new THREE.Color('#2a1a14');
  const tex = canvasTexture(512, 512, (g) => { g.fillStyle = top; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 5000; i++) { g.fillStyle = flecks[i % 3]; g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2); } }, [3, 2]);
  mesh(new THREE.BoxGeometry(width, 0.6, near - far), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 }), 0, -0.3, (near + far) / 2, scene, false);
  mesh(new THREE.BoxGeometry(width, 3, 0.3), mat(wall), 0, 0.9, far, scene, false);
  for (let x = -8; x <= 8; x++) mesh(new THREE.BoxGeometry(0.04, 3, 0.02), mat(grout), x * 1.05, 0.9, far + 0.16, scene, false);
  mesh(new THREE.BoxGeometry(width + 3, 0.2, near - far + 4), mat('#4a3226'), 0, -3, 0, scene, false);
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
// The Kitchen's hand (blocky palm, three fingers and a thumb in the player's colour), the spot it is over,
// a ring that fills while an action takes hold, and a name tag above it.
export function tableHand(scene, colour) {
  const g = new THREE.Group(), wrist = new THREE.Group(), skin = mat(colour, { roughness: 0.55 }); g.add(wrist); scene.add(g);
  const box = (w, h, d, m, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z, wrist);
  box(0.62, 0.22, 0.55, skin, 0, 0, 0.1);
  mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.55, 24), mat('#fff'), 0, 0, 0.62, wrist).rotation.x = Math.PI / 2;
  const fingers = [0, 1, 2].map((i) => { const f = new THREE.Group(); f.position.set((i - 1) * 0.21, 0, -0.17); mesh(new THREE.CapsuleGeometry(0.095, 0.3, 4, 10), skin, 0, 0, -0.22, f).rotation.x = Math.PI / 2; wrist.add(f); return f; });
  mesh(new THREE.CapsuleGeometry(0.1, 0.24, 4, 10), skin, -0.38, -0.02, -0.02, wrist).rotation.set(Math.PI / 2, 0, 0.7);
  wrist.scale.setScalar(1.15);
  const flat = (geo, c, o = 1) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, depthTest: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.renderOrder = 5; scene.add(m); return m; };
  const spot = flat(new THREE.RingGeometry(0.28, 0.38, 28), colour, 0.9);
  const fill = flat(new THREE.RingGeometry(0.5, 0.72, 36, 1, 0, 0.01), '#fff');
  const tag = el('div', 'tag'); tag.style.color = colour; tag.hidden = true; document.body.append(tag);
  const at = new THREE.Vector3();
  let shown = -1;
  return {
    g, wrist,
    show(v) { g.visible = spot.visible = v; tag.hidden = !v; if (!v) fill.visible = false; },
    color(c) { skin.color.set(c); spot.material.color.set(c); tag.style.color = c; },
    label(camera, name, sub = '') {
      if (tag.dataset.t !== name + '|' + sub) { tag.dataset.t = name + '|' + sub; tag.replaceChildren(name, el('small', '', sub)); }
      pin(tag, at.set(g.position.x, 1.5, g.position.z - 0.3), camera);
    },
    set(dt, x, y, z, roll, grip, progress = 0) {
      g.position.lerp(at.set(x, y + (grip ? 0.2 : 0.9), z + 0.15), ease(dt, 20));
      wrist.rotation.z = roll * Math.PI / 180;
      fingers.forEach((f) => (f.rotation.x += ((grip ? -1.25 : -0.15) - f.rotation.x) * ease(dt, 20)));
      spot.position.set(x, y + 0.03, z);
      fill.visible = progress > 0.01; fill.position.set(x, y + 0.05, z);
      const p = Math.round(progress * 30) / 30;
      if (fill.visible && p !== shown) { shown = p; fill.geometry.dispose(); fill.geometry = new THREE.RingGeometry(0.5, 0.72, 36, 1, Math.PI / 2, -Math.PI * 2 * p); }
    },
  };
}
