// The look of the course: textured turf and sand, swaying grass and leaves, moving water and shafts of light.
// Nothing here changes how the ball rolls.
import { THREE, canvasTexture, seeded } from '../../shared/kit.js';

export const clock = { value: 0 };

// Bends anything taller than its base in a slow rolling breeze. Gusts travel across the course.
function breeze(material, amount, rooted) {
  material.onBeforeCompile = (s) => {
    s.uniforms.uTime = clock;
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 at = vec3(instanceMatrix[3].xyz);
      float gust = sin(uTime * 1.7 + at.x * 0.19 + at.z * 0.13) + 0.5 * sin(uTime * 3.9 + at.x * 0.71 + at.z * 0.53 + at.y * 2.0);
      float lean = ${rooted ? 'position.y * position.y' : '1.0'} * ${amount.toFixed(3)};
      transformed.x += gust * lean; transformed.z += cos(uTime * 2.3 + at.x * 0.4 + at.z * 0.3) * lean * 0.6;`);
  };
  return material;
}

// ---- the ground: the painted map, with real grain laid over it wherever you look ----
const tile = (rnd, draw) => { const t = canvasTexture(256, 256, (c) => { c.fillStyle = '#808080'; c.fillRect(0, 0, 256, 256); draw(c, rnd); }, [1, 1]); t.colorSpace = THREE.NoColorSpace; return t; };
const dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
function grains(rnd) {
  const turf = tile(rnd, (c) => { for (let i = 0; i < 7000; i++) { const v = Math.floor(60 + rnd() * 150), x = rnd() * 256, y = rnd() * 256; c.strokeStyle = `rgb(${v},${v},${v})`; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + rnd() * 5 - 2.5, y - 2 - rnd() * 6); c.stroke(); } });
  const sand = tile(rnd, (c) => {
    for (let y = 0; y < 256; y += 1) { const v = 128 + Math.sin(y / 256 * Math.PI * 14) * 26; c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(0, y, 256, 1); }      // rake lines
    for (let i = 0; i < 6000; i++) { const v = Math.floor(70 + rnd() * 140); dot(c, rnd() * 256, rnd() * 256, 0.5 + rnd() * 1.2, `rgb(${v},${v},${v})`); }
  });
  const clumps = tile(rnd, (c) => { for (let i = 0; i < 900; i++) { const v = Math.floor(70 + rnd() * 120); dot(c, rnd() * 256, rnd() * 256, 2 + rnd() * 9, `rgba(${v},${v},${v},.55)`); } });
  return { turf, sand, clumps };
}
export function groundMaterial(map, mask, x0, d0, w, l) {
  const rnd = seeded(5), g = grains(rnd), m = new THREE.MeshStandardMaterial({ map, roughness: 1 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uMask: { value: mask }, uTurf: { value: g.turf }, uSand: { value: g.sand }, uClumps: { value: g.clumps }, uTime: clock });
    s.vertexShader = 'varying vec3 vAt;\n' + s.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n  vAt = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = 'uniform sampler2D uMask, uTurf, uSand, uClumps; uniform float uTime; varying vec3 vAt;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      vec3 kind = texture2D(uMask, vMapUv).rgb;                 // red sand, green mown, blue rough
      float fine = texture2D(uTurf, vAt.xz * 0.55).r, wide = texture2D(uTurf, vAt.xz * 0.09).r, clump = texture2D(uClumps, vAt.xz * 0.16).r;
      float grit = texture2D(uSand, vAt.xz * 0.45).r;
      float g = 1.0 + (fine - 0.5) * 0.75 + (wide - 0.5) * 0.35;
      g += kind.b * ((clump - 0.5) * 1.3);
      g += (texture2D(uClumps, vAt.xz * 0.045).r - 0.5) * 0.55;       // patches that still show far away
      g = mix(g, 1.0 + (fine - 0.5) * 0.28, kind.g);            // greens are cut short and smooth
      g = mix(g, 1.0 + (grit - 0.5) * 1.1 + (texture2D(uSand, vAt.xz * 0.11).r - 0.5) * 0.55, kind.r);
      float cloud = texture2D(uClumps, vAt.xz * 0.006 + vec2(uTime * 0.008, uTime * 0.003)).r;
      diffuseColor.rgb *= g * (1.0 + (cloud - 0.5) * 0.45);      // cloud shadows drifting over`);
  };
  return { material: m, dispose() { g.turf.dispose(); g.sand.dispose(); g.clumps.dispose(); } };
}

// ---- tufts of grass, rooted on the ground and moving ----
export function grass(spots, rnd) {
  const pos = [], col = [];
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * 6.283 + rnd(), r = 0.25 + rnd() * 0.35, x = Math.cos(a) * r, z = Math.sin(a) * r, w = 0.09;
    pos.push(x - w, 0, z, x + w, 0, z, x * 1.9, 0.75 + rnd() * 0.45, z * 1.9);
    col.push(0.12, 0.25, 0.06, 0.12, 0.25, 0.06, 0.4, 0.62, 0.17);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const m = breeze(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 0.3, true), bend = m.onBeforeCompile;
  m.onBeforeCompile = (sh) => { bend(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize(vNormal);'); };   // both sides of a blade are lit
  const im = new THREE.InstancedMesh(geo, m, spots.length), o = new THREE.Object3D(), c = new THREE.Color();
  spots.forEach((p, i) => { o.position.set(p.x, p.y, -p.d); o.rotation.y = rnd() * 6.283; o.scale.set(p.s, p.s * (0.7 + rnd() * 0.7), p.s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.setHSL(0.2 + rnd() * 0.1, 0.45, 0.55 + rnd() * 0.3)); });
  im.frustumCulled = false; im.receiveShadow = true; return im;
}

// ---- leaves: many small cards around each crown, each catching the light and the wind differently ----
export function leaves(trees, rnd) {
  const tex = canvasTexture(128, 128, (c) => {
    for (let i = 0; i < 46; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 50, v = 150 + Math.floor(rnd() * 105); c.save(); c.translate(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); c.rotate(rnd() * 6.283); c.fillStyle = `rgb(${v},${v},${v})`; c.beginPath(); c.ellipse(0, 0, 13, 6, 0, 0, 7); c.fill(); c.restore(); }
  });
  const list = [];
  for (const t of trees) {
    if (t.tall) for (let i = 0; i < 46; i++) { const k = rnd(), a = rnd() * 6.283, r = t.r * (1.05 - k * 0.85); list.push([t.x + Math.cos(a) * r, t.y + t.h * (0.25 + k * 0.78), -t.d + Math.sin(a) * r, t.r * (0.75 - k * 0.3), 0.3 + rnd() * 0.04, 0.3 + k * 0.14]); }
    else for (let i = 0; i < 52; i++) { const u = rnd() * 2 - 1, a = rnd() * 6.283, s = Math.sqrt(1 - u * u), r = 0.75 + rnd() * 0.35; list.push([t.x + Math.cos(a) * s * t.r * 1.15 * r, t.y + t.h * 0.66 + u * t.h * 0.27 * r, -t.d + Math.sin(a) * s * t.r * 1.15 * r, t.r * 0.62, t.hue + rnd() * 0.05, 0.34 + Math.max(0, u) * 0.2]); }
  }
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.5, 1.5), breeze(new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, emissive: '#24380c' }), 0.16, false), list.length), o = new THREE.Object3D(), c = new THREE.Color();
  list.forEach(([x, y, z, s, h, l], i) => { o.position.set(x, y, z); o.rotation.set(rnd() * 1.4 - 0.7, rnd() * 6.283, rnd() * 6.283); o.scale.setScalar(s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.setHSL(h, 0.55, l + rnd() * 0.08)); });
  im.frustumCulled = false; return { mesh: im, tex };
}

// ---- water with ripples, sky colour at a shallow angle and sun glitter ----
export function water() {
  return new THREE.ShaderMaterial({ uniforms: { t: clock }, transparent: true, fog: false,
    vertexShader: 'varying vec3 w; varying vec2 u; void main(){ u = position.xy; vec3 p = position; vec4 q = modelMatrix * vec4(p,1.); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }',
    fragmentShader: `varying vec3 w; varying vec2 u; uniform float t;
      float h(vec2 p){ return sin(p.x*1.1+t*1.3)*.5+sin(p.x*.6-p.y*1.7+t*.9)*.5+sin(p.x*2.9+p.y*2.1-t*2.0)*.25+sin(p.x*5.3-p.y*4.3+t*2.6)*.12; }
      void main(){ vec2 p = w.xz; float e=.05, a=h(p); vec3 n = normalize(vec3((a-h(p+vec2(e,0.)))*.09/e, 1., (a-h(p+vec2(0.,e)))*.09/e));
        vec3 v = normalize(cameraPosition-w); float f = pow(1.-max(dot(n,v),0.),3.); float edge = smoothstep(.78,1.,length(u));
        vec3 c = mix(vec3(.02,.22,.32), vec3(.12,.55,.58), edge); c = mix(c, vec3(.74,.86,.95), clamp(f*.6,0.,.55));
        float s = pow(max(dot(reflect(-normalize(vec3(.55,.5,.35)),n),v),0.),90.); c += vec3(1.,.9,.65)*s*1.3;
        c = mix(c, vec3(.9,.98,1.), edge*smoothstep(.5,1.,sin(length(u)*60.-t*2.5))*.55);
        gl_FragColor = vec4(c, .94);
        #include <colorspace_fragment>
      }` });
}

// ---- shafts of light through the trees, and pollen turning over in them ----
export function light(trees, rnd) {
  const group = new THREE.Group();
  const soft = canvasTexture(64, 256, (c) => {
    const across = c.createLinearGradient(0, 0, 64, 0); across.addColorStop(0, 'rgba(255,240,190,0)'); across.addColorStop(0.5, 'rgba(255,240,190,1)'); across.addColorStop(1, 'rgba(255,240,190,0)'); c.fillStyle = across; c.fillRect(0, 0, 64, 256);
    c.globalCompositeOperation = 'destination-in'; const down = c.createLinearGradient(0, 0, 0, 256); down.addColorStop(0, 'rgba(0,0,0,0)'); down.addColorStop(0.3, 'rgba(0,0,0,1)'); down.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = down; c.fillRect(0, 0, 64, 256);
  });
  const rays = [];
  for (let i = 0; i < trees.length && rays.length < 46; i += 5) {
    const t = trees[i], m = new THREE.Mesh(new THREE.PlaneGeometry(2.2 + rnd() * 3.5, 26), new THREE.MeshBasicMaterial({ map: soft, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    m.position.set(t.x + 2, t.y + t.h * 0.55, -t.d + 1); m.rotation.set(0, rnd() * 0.5 - 0.25, -0.62); m.userData.p = rnd() * 6.28; rays.push(m); group.add(m);
  }
  const N = 500, p = new Float32Array(N * 3), seed = [];
  for (let i = 0; i < N; i++) seed.push([(rnd() - 0.5) * 36, 0.3 + rnd() * 5, -rnd() * 40 + 8, rnd() * 6.28]);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const pollen = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#fff3b0', size: 0.045, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false })); pollen.frustumCulled = false; group.add(pollen);
  return { group, tex: soft, update(t, at) {
    for (const r of rays) r.material.opacity = 0.14 + 0.1 * (0.5 + 0.5 * Math.sin(t * 0.6 + r.userData.p));
    seed.forEach(([x, y, z, s], i) => p.set([at[0] + x + Math.sin(t * 0.5 + s) * 0.8, y + Math.sin(t * 0.9 + s * 2) * 0.35, at[2] + z + Math.cos(t * 0.4 + s) * 0.8], i * 3));
    geo.attributes.position.needsUpdate = true;
  } };
}
