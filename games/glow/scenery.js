// A moonlit lake between mountains: sky with stars and aurora, a cratered moon, still water that mirrors it all, and lanterns.
import * as THREE from '../../vendor/three.module.min.js';
const rnd = ((s) => () => (s = (s * 48271) % 2147483647) / 2147483647)(20261231);
const V = THREE.Vector3;
// smooth noise, for ridges and moon seas
const perm = Array.from({ length: 512 }, () => rnd());
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = (p, q) => perm[((p * 57 + q * 131) % 512 + 512) % 512], s = (t) => t * t * (3 - 2 * t);
  return (a(i, j) * (1 - s(u)) + a(i + 1, j) * s(u)) * (1 - s(v)) + (a(i, j + 1) * (1 - s(u)) + a(i + 1, j + 1) * s(u)) * s(v); };
const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.28 + noise(x * 4.3, y * 4.3) * 0.12 + noise(x * 8.7, y * 8.7) * 0.05;
function texture(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const halo = texture(256, 256, (g) => { const r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(0.25, 'rgba(255,255,255,.28)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); });
const glowSprite = (color, size, opacity) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.scale.setScalar(size); return s; };

export function scenery(scene) {
  scene.fog = new THREE.FogExp2('#0b1430', 0.0095);
  const skyU = { time: { value: 0 }, tint: { value: new THREE.Color('#2fd6c3') }, beat: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform float time, beat; uniform vec3 tint; varying vec3 p;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+1.), f.x), f.y); }
      float fbm(vec2 p){ return n(p)*.55 + n(p*2.1)*.28 + n(p*4.3)*.17; }
      void main(){ vec3 d = normalize(p); float y = max(d.y, 0.);
        vec3 c = mix(vec3(.022,.052,.11), vec3(.002,.004,.016), smoothstep(0., .45, y));
        c += tint * .09 * exp(-y * 14.);
        float a = atan(d.x, -d.z);
        // aurora: two curtains with soft vertical rays
        for (int k = 0; k < 2; k++) { float K = float(k);
          float base = .09 + K * .07 + (fbm(vec2(a * 2.2 + K * 7. + time * .03, K)) - .5) * .12;
          float up = y - base; float band = smoothstep(-.012, .012, up) * exp(-max(up, 0.) * (11. - K * 3.));
          float rays = .35 + .65 * pow(fbm(vec2(a * 26. - time * .12 * (1. + K), y * 3.)), 2.) * 2.;
          c += mix(tint, vec3(.35, .18, .8), clamp(up * 7. + K * .4, 0., 1.)) * band * rays * fbm(vec2(a * 3.5 - time * .05, 9. + K)) * (.55 + beat * .2); }
        // stars, and a faint milky band
        vec2 g = vec2(a * 190., y * 190.); vec2 cell = floor(g); float s = h(cell);
        float star = step(.985, s) * smoothstep(.42, .05, length(fract(g) - .5)) * (.6 + .4 * sin(time * 2. + s * 90.));
        c += vec3(.8,.87,1.) * star * smoothstep(.02, .12, y) * (s - .985) * 90.;
        c += vec3(.05,.055,.09) * pow(fbm(vec2(a * 6., y * 14. + a * 5.)), 3.) * smoothstep(.12, .35, y);
        gl_FragColor = vec4(c, 1.); }` }));
  sky.renderOrder = -2; scene.add(sky);

  // the moon
  const face = texture(1024, 512, (g) => {
    const img = g.createImageData(1024, 512);
    for (let y = 0; y < 512; y++) for (let x = 0; x < 1024; x++) { const sea = fbm(x / 90 + 3, y / 90), grain = fbm(x / 12, y / 12), v = 208 - Math.max(0, sea - 0.45) * 250 + (grain - 0.5) * 50, i = (y * 1024 + x) * 4; img.data.set([v, v * 0.98, v * 0.94, 255], i); }
    g.putImageData(img, 0, 0);
    for (let i = 0; i < 130; i++) { const x = rnd() * 1024, y = 40 + rnd() * 430, r = 2 + Math.pow(rnd(), 3) * 26; g.fillStyle = 'rgba(70,66,62,.22)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,252,240,.35)'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, r, 2.6, 5.6); g.stroke(); }
  });
  const moonAt = new V(-34, 46, -190);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), new THREE.MeshBasicMaterial({ map: face, color: new THREE.Color(0.82, 0.84, 0.9), fog: false }));
  moon.position.copy(moonAt); moon.rotation.y = 2; scene.add(moon);
  const aura = glowSprite('#9fc2ff', 62, 0.3); aura.position.copy(moonAt); scene.add(aura);

  scene.add(new THREE.HemisphereLight('#4b6dae', '#0a0c14', 1.1));
  const moonlight = new THREE.DirectionalLight('#b7ccff', 2.6); moonlight.position.set(-30, 40, -20); scene.add(moonlight);

  // mountains: rings of ridges, nearer ones darker
  const rock = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, metalness: 0, vertexColors: true });
  for (const [radius, height, seed, color] of [[150, 40, 2, '#3a4f78'], [112, 25, 11, '#27365a'], [82, 11, 23, '#141d33']]) {
    const geo = new THREE.PlaneGeometry(1, 1, 220, 14), p = geo.attributes.position, col = [];
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5, a = -Math.PI * 0.62 + u * Math.PI * 1.24;
      // low where the lake runs out to the horizon, high to either side
      const valley = 0.3 + 0.7 * Math.min(1, Math.abs(a) * 1.7), ridge = Math.pow(fbm(u * 19 + seed, seed), 1.7) * 1.5 * valley * height;
      const y = v * ridge + (v > 0 && v < 1 ? (fbm(u * 60 + seed, v * 9) - 0.5) * height * 0.14 : 0) - 0.3, r = radius + (1 - v) * -height * 0.55 + (fbm(u * 45, v * 6 + seed) - 0.5) * 7;
      p.setXYZ(i, Math.sin(a) * r, y, -Math.cos(a) * r);
      const snow = height > 20 && v > 0.62 && fbm(u * 80, v * 12) > 0.47 ? 2.1 : 0.85 + fbm(u * 50, v * 8) * 0.35; col.push(snow, snow, snow * 1.04);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, rock(color)); m.material.side = THREE.DoubleSide; scene.add(m);
  }

  // stone lantern posts in the water on both sides
  const stone = new THREE.MeshStandardMaterial({ color: '#4a5263', roughness: 0.85 }), lamps = [];
  for (let i = 0; i < 9; i++) for (const side of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(side * 9.5, 0, -3 - i * 8.5); scene.add(g);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 2.1, 12), stone); post.position.y = 1.05;
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.32, 0.14, 8), stone); plate.position.y = 2.15;
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.42), new THREE.MeshBasicMaterial({ color: '#ffb45a' })); lamp.position.y = 2.45;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.38, 4), stone); roof.position.y = 2.86; roof.rotation.y = Math.PI / 4;
    const shine = glowSprite('#ffa040', 2.6, 0.45); shine.position.y = 2.45;
    g.add(post, plate, lamp, roof, shine); lamps.push({ lamp, shine });
  }
  // drifting fireflies
  const n = 90, at = new Float32Array(n * 3); for (let i = 0; i < n; i++) at.set([(rnd() < 0.5 ? -1 : 1) * (3.5 + rnd() * 12), 0.3 + rnd() * 4, -rnd() * 45], i * 3);
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(at, 3));
  const flies = new THREE.Points(fg, new THREE.PointsMaterial({ map: halo, color: new THREE.Color('#e9ffb0').multiplyScalar(1.4), size: 0.22, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(flies);

  // the water mirrors everything above it
  const mirror = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), eye = new THREE.PerspectiveCamera(), toMirror = new THREE.Matrix4(), look = new V();
  const waterU = { map: { value: mirror.texture }, m: { value: toMirror }, time: { value: 0 }, fogColor: { value: scene.fog.color } };
  const water = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), new THREE.ShaderMaterial({ uniforms: waterU,
    vertexShader: 'uniform mat4 m; varying vec4 q; varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position,1.); w = p.xyz; q = m * p; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `uniform sampler2D map; uniform float time; uniform vec3 fogColor; varying vec4 q; varying vec3 w;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+1.), f.x), f.y); }
      void main(){ vec2 ripple = vec2(n(w.xz * vec2(.7, 2.2) + vec2(time * .35, time * .6)) - .5, n(w.xz * vec2(1.1, 3.1) - vec2(time * .5, -time * .4)) - .5);
        float dist = length(cameraPosition - w);
        vec3 r = texture2D(map, q.xy / q.w + ripple * (.05 / (1. + dist * .05))).rgb;
        float fres = .34 + .62 * pow(1. - max(0., normalize(cameraPosition - w).y), 3.);
        vec3 c = vec3(.004,.010,.022) + r * fres;
        gl_FragColor = vec4(mix(c, fogColor, smoothstep(90., 210., dist) * .7), 1.); }` }));
  water.rotation.x = -Math.PI / 2; scene.add(water);

  return {
    tint(color) { skyU.tint.value.set(color).lerp(new THREE.Color('#38e0c0'), 0.4); },
    size(w, h) { mirror.setSize(Math.max(2, w / 2 | 0), Math.max(2, h / 2 | 0)); },
    update(time, beat) {
      skyU.time.value = time; skyU.beat.value = beat; waterU.time.value = time; flies.position.y = Math.sin(time * 0.6) * 0.2; flies.position.x = Math.sin(time * 0.23) * 0.3;
      for (const l of lamps) { l.lamp.material.color.setRGB(2.2 + beat * 1.2, 0.95 + beat * 0.5, 0.3); l.shine.material.opacity = 0.32 + beat * 0.28; }
    },
    // draw the world upside down from under the water, leaving out whatever is in `skip`
    reflect(renderer, camera, skip) {
      eye.position.set(camera.position.x, -camera.position.y, camera.position.z);
      camera.getWorldDirection(look); look.y = -look.y; look.add(eye.position); eye.up.set(0, 1, 0); eye.lookAt(look); eye.updateMatrixWorld();
      eye.projectionMatrix.copy(camera.projectionMatrix);
      toMirror.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
      const shown = skip.map((o) => o.visible); water.visible = false; skip.forEach((o) => (o.visible = false));
      renderer.setRenderTarget(mirror); renderer.render(scene, eye);
      water.visible = true; skip.forEach((o, i) => (o.visible = shown[i]));
    },
  };
}
