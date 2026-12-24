// Shared by the new games' big-screen pages: 3D stage, sound, text panels and the phone link.
import * as THREE from '../vendor/three.module.min.js';
export { THREE };
if (!window.parent.HUB) location.replace('../../');
export const HUB = window.parent.HUB;
export const $ = (id) => document.getElementById(id);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const ease = (dt, rate) => 1 - Math.exp(-dt * rate);
export const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
// Seeded random, so scenery is the same every time.
export const seeded = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const CAP = window.parent.location.search.includes('relay=') ? 0.4 : 0.05;       // automated tests draw slowly, so let their clock catch up
export function stage({ sky = ['#4a9ad8', '#cfe9f5'], fog = null, sun = [40, 60, 20], sunColor = '#fff1d6', ambient = 1.5, sunPower = 2.4, shadow = 30, far = 1200 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  if (sky) {
    const cv = document.createElement('canvas'); cv.width = 4; cv.height = 256; const g = cv.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
    sky.forEach((c, i) => gr.addColorStop(i / (sky.length - 1), c)); g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(far * 0.9, 24, 12, 0, 7, 0, Math.PI * 0.56), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, toneMapped: false, depthWrite: false }));
    dome.renderOrder = -1; scene.add(dome); scene.userData.dome = dome; scene.background = new THREE.Color(sky[sky.length - 1]);
  }
  if (fog) scene.fog = new THREE.Fog(...fog);
  scene.add(new THREE.HemisphereLight('#eaf4ff', '#5b5038', ambient));
  const light = new THREE.DirectionalLight(sunColor, sunPower); light.position.set(...sun); light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048); light.shadow.bias = -0.0004; light.shadow.normalBias = 0.03;
  Object.assign(light.shadow.camera, { left: -shadow, right: shadow, top: shadow, bottom: -shadow, near: 0.5, far: 260 });
  scene.add(light, light.target);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.05, far);
  const size = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener('resize', size); size();
  const sunAt = new THREE.Vector3(...sun);
  return { renderer, scene, camera, light,
    follow(p) { light.position.copy(p).add(sunAt); light.target.position.copy(p); },
    run(step) {
      let last = performance.now(), time = 0;
      (function frame(now) {
        requestAnimationFrame(frame);
        const dt = clamp((now - last) / 1000, 0, CAP); last = now; time += dt;
        step(dt, time); renderer.render(scene, camera);
      })(last);
    } };
}
export const mat = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });
export function mesh(geo, m, x = 0, y = 0, z = 0, parent = null, cast = true) {
  const o = new THREE.Mesh(geo, typeof m === 'string' ? mat(m) : m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; if (parent) parent.add(o); return o;
}
export function canvasTexture(w, h, draw, repeat) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); } return t;
}
// Follows a 3D point with an HTML label.
export function pin(node, v, camera, dy = 0) {
  const p = v.clone().project(camera); const on = p.z < 1 && Math.abs(p.x) < 1.1;
  node.style.visibility = on ? '' : 'hidden'; node.style.transform = `translate(-50%,-100%) translate(${(p.x + 1) / 2 * innerWidth}px,${(1 - p.y) / 2 * innerHeight + dy}px)`;
}

// ---- phones ----
const present = new Set();
export function connect(handlers) {
  const hub = HUB.attach({
    join(s) { present.add(s); handlers.join && handlers.join(s); },
    leave(s) { present.delete(s); handlers.leave && handlers.leave(s); },
    data(s, m) { handlers.data(s, m); },
  });
  return { send: hub.send, all: (m) => present.forEach((s) => hub.send(s, m)), win: hub.win };
}
export const slots = () => [...present].sort((a, b) => a - b);
export const color = (s) => HUB.color(s);
export const nameOf = (s) => HUB.name(s);

// ---- form card: how the last movement was judged ----
export function formCard(title, rows, tip, colorOf) {
  const box = $('form'); box.hidden = false; box.style.setProperty('--c', colorOf || '#fff');
  const list = el('div', 'rows');
  for (const [label, k, value] of rows) {
    const r = el('div', 'fr'), bar = el('i'); bar.style.setProperty('--k', clamp(k, 0.03, 1)); bar.className = k > 0.8 ? 'good' : k > 0.45 ? 'ok' : 'bad';
    r.append(el('span', '', label), bar, el('b', '', value)); list.append(r);
  }
  box.replaceChildren(el('h3', '', title), list, el('p', '', tip));
}
let flashT = 0;
export function flash(big, small = '', secs = 2.2, c = '#fff') {
  const n = $('flash'); n.replaceChildren(el('strong', '', big), el('span', '', small)); n.style.color = c; n.hidden = false;
  n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); clearTimeout(flashT); if (secs) flashT = setTimeout(() => (n.hidden = true), secs * 1000);
}
export { sound } from './sound.js';
