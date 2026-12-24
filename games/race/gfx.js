// Shared drawing helpers: procedural textures, geometry merging, particles.
import * as THREE from './vendor/three.module.js';

export const rnd = (a, b) => a + Math.random() * (b - a);

export function canvasTex(w, h, draw, { repeat = true, srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// speckled surface used for asphalt, sand, grass, snow, rock
export function grain(base, amount = 28, dots = 9000, size = 2) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < dots; i++) {
      const v = Math.random() < 0.5 ? 0 : 255;
      g.fillStyle = `rgba(${v},${v},${v},${(Math.random() * amount) / 255})`;
      g.fillRect(Math.random() * w, Math.random() * h, rnd(1, size * 2), rnd(1, size * 2));
    }
  });
}

export const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...o });

export function mesh(geo, material, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  if (parent) parent.add(m);
  return m;
}

export function xform(geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  const g = geo.clone();
  g.applyMatrix4(new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
  return g;
}

export function merge(list) {
  const pos = [], nor = [], uv = [];
  for (const src of list) {
    const g = src.index ? src.toNonIndexed() : src;
    pos.push(...g.attributes.position.array);
    nor.push(...g.attributes.normal.array);
    uv.push(...(g.attributes.uv ? g.attributes.uv.array : new Float32Array(g.attributes.position.count * 2)));
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return out;
}

export function instanced(parent, geo, material, list, shadow = true) {
  if (!list.length) return null;
  const im = new THREE.InstancedMesh(geo, material, list.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  list.forEach((t, i) => {
    m.compose(p.set(t.x, t.y, t.z), q.setFromEuler(e.set(t.rx || 0, t.ry || 0, t.rz || 0)), s.set(t.sx ?? t.s ?? 1, t.sy ?? t.s ?? 1, t.sz ?? t.s ?? 1));
    im.setMatrixAt(i, m);
    if (t.color !== undefined) im.setColorAt(i, c.set(t.color));
  });
  im.castShadow = shadow; im.receiveShadow = true;
  parent.add(im);
  return im;
}

export const glowTex = canvasTex(64, 64, (g) => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
}, { repeat: false });

export function glow(parent, color, size, x, y, z, opacity = 0.8) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.position.set(x, y, z); s.scale.setScalar(size); parent.add(s); return s;
}

// One draw call for all smoke, sparks, dust and weather.
export class Particles {
  constructor(scene, max, additive) {
    this.max = max; this.next = 0;
    this.list = Array.from({ length: max }, () => ({ life: 0, max: 1, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, size: 1, grow: 0, g: 0 }));
    const geo = new THREE.BufferGeometry();
    for (const [n, k] of [['position', 3], ['color', 3], ['psize', 1], ['alpha', 1]]) geo.setAttribute(n, new THREE.BufferAttribute(new Float32Array(max * k), k).setUsage(THREE.DynamicDrawUsage));
    this.points = new THREE.Points(geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { map: { value: glowTex }, scale: { value: 400 } },
      vertexShader: `attribute float psize; attribute float alpha; attribute vec3 color; varying vec3 vc; varying float va; uniform float scale;
        void main(){ vc=color; va=alpha; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=min(psize*scale/-mv.z, 120.0); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform sampler2D map; varying vec3 vc; varying float va;
        void main(){ float a=texture2D(map,gl_PointCoord).a*va; if(a<0.01) discard; gl_FragColor=vec4(vc,a);
        #include <colorspace_fragment>
        }`,
    }));
    this.points.frustumCulled = false;
    this._c = new THREE.Color();
    scene.add(this.points);
  }
  emit(x, y, z, color, { vx = 0, vy = 0, vz = 0, life = 0.6, size = 1, grow = 0, g = 0 } = {}) {
    const i = this.next; this.next = (this.next + 1) % this.max;
    Object.assign(this.list[i], { x, y, z, vx, vy, vz, life, max: life, size, grow, g });
    this._c.set(color).toArray(this.points.geometry.attributes.color.array, i * 3);
  }
  update(dt) {
    const a = this.points.geometry.attributes;
    this.list.forEach((p, i) => {
      if (p.life > 0) {
        p.life -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.size += p.grow * dt;
      }
      a.position.array.set([p.x, p.y, p.z], i * 3);
      a.psize.array[i] = p.size;
      a.alpha.array[i] = p.life > 0 ? Math.min(1, (p.life / p.max) * 1.8) * 0.85 : 0;
    });
    for (const k of ['position', 'color', 'psize', 'alpha']) a[k].needsUpdate = true;
  }
}

// normal map made from how light or dark a texture is
export function bumpFrom(tex, strength = 2) {
  const src = tex.image, w = src.width, h = src.height;
  const d = src.getContext('2d').getImageData(0, 0, w, h).data;
  const lum = (x, y) => d[(((y + h) % h) * w + ((x + w) % w)) * 4 + 1] / 255;
  const t = canvasTex(w, h, (g) => {
    const out = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const nx = (lum(x - 1, y) - lum(x + 1, y)) * strength, ny = (lum(x, y + 1) - lum(x, y - 1)) * strength;
      const l = Math.hypot(nx, ny, 1);
      out.data.set([(nx / l) * 127 + 128, (ny / l) * 127 + 128, (1 / l) * 127 + 128, 255], (y * w + x) * 4);
    }
    g.putImageData(out, 0, 0);
  }, { srgb: false });
  t.repeat.copy(tex.repeat);
  return t;
}

// one tile = the full road width by 22 units of length
export function roadTextures(style, base) {
  const W = 512, speck = (g, n, a) => { for (let i = 0; i < n; i++) { const v = Math.random() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${Math.random() * a})`; g.fillRect(Math.random() * W, Math.random() * W, rnd(1, 3), rnd(1, 3)); } };
  const cracks = (g, n, color, width) => {
    g.strokeStyle = color; g.lineWidth = width;
    for (let i = 0; i < n; i++) { let x = rnd(30, W - 30), y = rnd(30, W - 30); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += rnd(-22, 22); y += rnd(-4, 22); g.lineTo(x, y); } g.stroke(); }
  };
  let glowMap = null;
  const map = canvasTex(W, W, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, W, W);
    speck(g, 26000, 0.16);
    if (style === 'stone') { // cut basalt blocks
      g.strokeStyle = '#2a2024'; g.lineWidth = 5;
      for (let y = 0; y < 8; y++) for (let x = -1; x < 6; x++) { const ox = x * 100 + (y % 2) * 50; g.fillStyle = `rgba(0,0,0,${rnd(0, 0.18)})`; g.fillRect(ox, y * 64, 100, 64); g.strokeRect(ox, y * 64, 100, 64); }
    } else {
      for (const x of [0.22, 0.36, 0.64, 0.78]) { // tyre tracks
        const gr = g.createLinearGradient(x * W - 22, 0, x * W + 22, 0);
        const c = style === 'ice' ? '225,240,255' : '0,0,0';
        gr.addColorStop(0, `rgba(${c},0)`); gr.addColorStop(0.5, `rgba(${c},${style === 'ice' ? 0.3 : 0.2})`); gr.addColorStop(1, `rgba(${c},0)`);
        g.fillStyle = gr; g.fillRect(x * W - 22, 0, 44, W);
      }
      cracks(g, style === 'ice' ? 14 : 7, style === 'ice' ? 'rgba(235,248,255,.55)' : 'rgba(20,20,25,.45)', 1.5);
    }
    g.fillStyle = style === 'neon' ? '#7df9ff' : '#f4f1e6';
    g.fillRect(8, 0, 8, W); g.fillRect(W - 16, 0, 8, W);       // edge lines
    for (let y = 0; y < W; y += 128) g.fillRect(W / 2 - 5, y, 10, 64); // centre dashes
  });
  if (style === 'neon' || style === 'stone') {
    glowMap = canvasTex(W, W, (g) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, W, W);
      if (style === 'neon') {
        g.fillStyle = '#0a5a66'; g.fillRect(8, 0, 8, W); g.fillRect(W - 16, 0, 8, W);
        g.fillStyle = '#5a1450'; for (let y = 0; y < W; y += 128) { g.fillRect(W / 2 - 5, y, 10, 64); g.fillRect(20, y + 96, 60, 3); g.fillRect(W - 80, y + 96, 60, 3); }
      } else cracks(g, 16, '#ff5a0a', 2.5);
    });
  }
  return { map, normal: bumpFrom(map, style === 'stone' ? 4 : 2.2), glow: glowMap };
}

// Draws the frame into an HDR buffer, then adds glow around bright things and a soft vignette.
export function makePost(renderer) {
  const opts = { type: THREE.HalfFloatType, depthBuffer: false };
  const main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const half = new THREE.WebGLRenderTarget(4, 4, opts), qA = new THREE.WebGLRenderTarget(4, 4, opts), qB = new THREE.WebGLRenderTarget(4, 4, opts),
    eA = new THREE.WebGLRenderTarget(4, 4, opts), eB = new THREE.WebGLRenderTarget(4, 4, opts);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene();
  quad.frustumCulled = false; qs.add(quad);
  const shader = (uniforms, frag, o = {}) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.0,1.0); }', fragmentShader: 'varying vec2 v;\n' + frag, ...o });
  const bright = shader({ tex: { value: null } }, `uniform sampler2D tex; void main(){ vec3 c=texture2D(tex,v).rgb; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(min(c*smoothstep(0.9,1.8,l),vec3(6.0)),1.0); }`);
  const blur = shader({ tex: { value: null }, d: { value: new THREE.Vector2() } }, `uniform sampler2D tex; uniform vec2 d;
    void main(){ vec3 c=texture2D(tex,v).rgb*0.227; float w[4]; w[0]=0.195; w[1]=0.122; w[2]=0.054; w[3]=0.016;
      for(int i=0;i<4;i++){ vec2 o=d*float(i+1); c+=(texture2D(tex,v+o).rgb+texture2D(tex,v-o).rgb)*w[i]; } gl_FragColor=vec4(c,1.0); }`);
  const final = shader({ tex: { value: null }, a: { value: null }, b: { value: null }, power: { value: 0.6 } }, `uniform sampler2D tex,a,b; uniform float power;
    void main(){ vec3 c=texture2D(tex,v).rgb+(texture2D(a,v).rgb+texture2D(b,v).rgb*1.3)*power;
      vec2 q=v-0.5; c*=1.0-dot(q,q)*0.35; gl_FragColor=vec4(c,1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`);
  const pass = (material, target) => { quad.material = material; renderer.setRenderTarget(target); renderer.render(qs, cam); };
  const soft = (from, a, b) => {
    blur.uniforms.tex.value = from.texture; blur.uniforms.d.value.set(1 / a.width, 0); pass(blur, a);
    blur.uniforms.tex.value = a.texture; blur.uniforms.d.value.set(0, 1 / a.height); pass(blur, b);
  };
  return {
    target: main,
    setSize(w, h) {
      main.setSize(w, h); half.setSize(w >> 1, h >> 1);
      qA.setSize(w >> 2, h >> 2); qB.setSize(w >> 2, h >> 2); eA.setSize(w >> 3, h >> 3); eB.setSize(w >> 3, h >> 3);
    },
    finish(power) {
      main.scissorTest = false; main.viewport.set(0, 0, main.width, main.height);
      bright.uniforms.tex.value = main.texture; pass(bright, half);
      soft(half, qA, qB); soft(qB, eA, eB);
      final.uniforms.tex.value = main.texture; final.uniforms.a.value = qB.texture; final.uniforms.b.value = eB.texture; final.uniforms.power.value = power;
      pass(final, null);
    },
  };
}
