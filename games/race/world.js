// Builds one circuit: 3D road, scenery, sky, liquid and hazards.
import * as THREE from './vendor/three.module.js';
import { canvasTex, grain, std, mesh, xform, merge, instanced, glow, rnd, roadTextures, bumpFrom } from './gfx.js';
import { buildPath, N, HALF, WALL, FORK, bell } from './road.js';
import { landmarks } from './landmarks.js';
import { buildZones } from './zones.js';
export { N, HALF, WALL, FORK };
const GROUND = -6;

function skyDome(t) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color(t.sky[0]) }, low: { value: new THREE.Color(t.sky[1]) },
      sunDir: { value: new THREE.Vector3(...t.sunDir).normalize() }, sunColor: { value: new THREE.Color(t.sun[0]) },
      clouds: { value: t.clouds }, night: { value: t.night ? 1 : 0 }, time: { value: 0 },
    },
    vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position=p.xyww; }',
    fragmentShader: `uniform vec3 top,low,sunDir,sunColor; uniform float clouds,night,time; varying vec3 d;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ float v=0.0,a=0.5; for(int i=0;i<5;i++){ v+=a*n(p); p*=2.03; a*=0.5; } return v; }
      void main(){
        vec3 v=normalize(d); float up=max(v.y,0.0);
        vec3 c=mix(low,top,pow(up,0.55));
        float s=max(dot(v,sunDir),0.0);
        c+=sunColor*(pow(s,600.0)*3.0+pow(s,12.0)*0.25);
        vec2 q=v.xz/(up+0.18)*1.6+vec2(time*0.008,0.0);
        float cl=smoothstep(1.0-clouds*0.75,1.05,fbm(q)+0.12)*smoothstep(0.0,0.18,v.y);
        c=mix(c,mix(low,vec3(1.0),night>0.5?0.08:0.75),cl*0.85);
        if(night>0.5){ vec2 g=floor(v.xz/(up+0.3)*220.0); c+=vec3(step(0.996,h(g)))*up*(1.0-cl); }
        gl_FragColor=vec4(c,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 20), m);
  dome.frustumCulled = false; dome.renderOrder = -1;
  return dome;
}

function liquid(kind, t) {
  const lava = kind === 'lava';
  const m = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 }, sunDir: { value: new THREE.Vector3(...t.sunDir).normalize() },
      deep: { value: new THREE.Color(lava ? 0x2a0a04 : t.night ? 0x070a24 : 0x0b5c86) },
      light: { value: new THREE.Color(lava ? 0xff6a00 : t.night ? 0x2a2f7a : 0x35c2cf) },
      sky: { value: new THREE.Color(t.sky[1]) }, fogColor: { value: new THREE.Color(t.fog[0]) }, fogNear: { value: t.fog[1] }, fogFar: { value: t.fog[2] },
    },
    vertexShader: 'varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.0); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: `uniform float time,fogNear,fogFar; uniform vec3 sunDir,deep,light,sky,fogColor; varying vec3 w;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float wave(vec2 p){ return n(p*0.09+time*0.25)+0.5*n(p*0.23-time*0.4)+0.25*n(p*0.6+time*0.7); }
      void main(){
        vec2 p=w.xz; float a=wave(p);
        vec3 nor=normalize(vec3(a-wave(p+vec2(1.2,0.0)),0.55,a-wave(p+vec2(0.0,1.2))));
        vec3 v=normalize(cameraPosition-w);
        vec3 c;
        ${lava ? `float k=smoothstep(0.75,1.05,a); c=mix(light*1.6,deep,k); c+=vec3(1.0,0.75,0.2)*pow(1.0-k,6.0)*0.7;`
          : `float f=pow(1.0-max(dot(v,nor),0.0),3.0); c=mix(mix(deep,light,a*0.45),sky,f*0.8); c+=vec3(1.0,0.95,0.8)*pow(max(dot(reflect(-sunDir,nor),v),0.0),90.0)*1.2;`}
        float fg=smoothstep(fogNear,fogFar,length(cameraPosition-w)); c=mix(c,fogColor,fg);
        gl_FragColor=vec4(c,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600), m);
  p.rotation.x = -Math.PI / 2; p.position.y = GROUND - 0.8;
  return p;
}

export function buildWorld(t) {
  const group = new THREE.Group();
  const { S, length, seg, forks, glides } = buildPath(t);
  const at = (i) => ((Math.round(i) % N) + N) % N;
  const D = THREE.DoubleSide;

  // position on the road: i = sample (may be fractional), lat = right of centre, h = above the surface
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
  function point(i, lat, h = 0, out = new THREE.Vector3()) {
    const a = Math.floor(i), f = i - a, s0 = S[((a % N) + N) % N], s1 = S[(((a + 1) % N) + N) % N];
    out.copy(s0.p).lerp(s1.p, f);
    out.addScaledVector(tmpA.copy(s0.r).lerp(s1.r, f), lat);
    return out.addScaledVector(tmpB.copy(s0.u).lerp(s1.u, f), h);
  }
  const basis = new THREE.Matrix4(), left = new THREE.Vector3();
  function orient(object, i) { // make an object's up and forward match the road at i
    const s = S[at(i)];
    object.quaternion.setFromRotationMatrix(basis.makeBasis(left.copy(s.r).negate(), s.u, s.t));
    return object;
  }
  function place(object, i, lat, h = 0) { point(i, lat, h, object.position); return orient(object, i); }

  // split routes: two roads that pull apart and join again. br = -1 (left, low) or +1 (right, high)
  const wrapI = (i) => ((i % N) + N) % N;
  const forkAt = (i) => forks.find((f) => wrapI(i) >= f.a && wrapI(i) < f.a + f.len) || null;
  const inFork = (i, pad = 0) => forks.some((f) => wrapI(i) >= f.a - pad && wrapI(i) < f.a + f.len + pad);
  function branch(f, br, i) { // where that road's centre line sits at sample i
    const t = Math.max(0, Math.min(1, (wrapI(i) - f.a) / f.len));
    return { c: br * (FORK.base + FORK.spread * bell(t)), h: br > 0 ? FORK.rise * bell(t) : -0.02 };
  }
  // turn "lat on a branch" into a position on the main road frame, plus how the branch is angled
  function surf(i, lat, br) {
    if (!br) return { lat, h: 0, yaw: 0, pitch: 0 };
    const f = forkAt(i);
    if (!f) return { lat: lat + br * FORK.base, h: 0, yaw: 0, pitch: 0 };
    const a = branch(f, br, i - 2), b = branch(f, br, i + 2), n = branch(f, br, i);
    return { lat: lat + n.c, h: n.h, yaw: Math.atan2(b.c - a.c, 4 * seg), pitch: Math.atan2(b.h - a.h, 4 * seg) };
  }

  // a strip that follows the road between two (sideways, height) points
  function ribbon(latA, latB, hA, hB, material, { from = 0, to = N, step = 2, colorAt, vLen = 22, offset } = {}) {
    const pos = [], col = [], uv = [], c = new THREE.Color();
    for (let i = from; i < to; i += step) {
      const j = Math.min(to, i + step);
      const oi = offset ? offset(i) : { c: 0, h: 0 }, oj = offset ? offset(Math.min(j, to - 0.01)) : oi;
      const a = point(i, oi.c + latA, oi.h + hA), b = point(i, oi.c + latB, oi.h + hB), d = point(j, oj.c + latA, oj.h + hA), e = point(j, oj.c + latB, oj.h + hB);
      const v0 = (i * seg) / vLen, v1 = (j * seg) / vLen;
      for (const [v, u, vv] of [[a, 0, v0], [b, 1, v0], [d, 0, v1], [d, 0, v1], [b, 1, v0], [e, 1, v1]]) { pos.push(v.x, v.y, v.z); uv.push(u, vv); }
      if (colorAt) { c.set(colorAt(i)); for (let k = 0; k < 6; k++) col.push(c.r, c.g, c.b); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    if (colorAt) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    const m = mesh(g, material, 0, 0, 0, group); m.receiveShadow = true; return m;
  }

  // the single road, everywhere except where it is split
  function road(latA, latB, hA, hB, material, opts = {}) {
    let from = 0;
    for (const f of forks) { ribbon(latA, latB, hA, hB, material, { ...opts, from, to: f.a }); from = f.a + f.len; }
    ribbon(latA, latB, hA, hB, material, { ...opts, from, to: N });
  }

  // ── road: textured surface, kerbs, shoulders, barriers, underside ──
  const tex = roadTextures(t.style, t.road);
  const roadMat = std(0xffffff, { vertexColors: t.style === 'neon', map: tex.map, normalMap: tex.normal, roughness: t.style === 'ice' ? 0.45 : t.night ? 0.35 : 0.82, metalness: t.night ? 0.3 : 0.02,
    emissive: tex.glow ? 0xffffff : 0x000000, emissiveMap: tex.glow || null, emissiveIntensity: 1.6, side: D });
  const tint = t.style === 'neon' ? (i) => new THREE.Color().setHSL((i / N) * 3 % 1, 0.75, 0.62).getHex() : undefined;
  road(-HALF, HALF, 0.06, 0.06, roadMat, { step: 1, colorAt: tint });
  const paint = std(0xffffff, { vertexColors: true, roughness: 0.5, side: D });
  const lit = new THREE.MeshBasicMaterial({ vertexColors: true, side: D });
  const shoulderTex = grain(t.shoulder, 40, 9000, 2); shoulderTex.repeat.set(1, 4);
  const shoulderMat = std(0xffffff, { map: shoulderTex, normalMap: bumpFrom(shoulderTex, 2), roughness: 0.95, side: D });
  const wallTex = canvasTex(128, 64, (g) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 64);
    g.fillStyle = '#c9ccd4'; g.fillRect(0, 26, 128, 12);
    g.fillStyle = '#8a8f9c'; g.fillRect(0, 0, 8, 64); g.fillRect(64, 0, 8, 64);
    for (const x of [4, 68]) for (const y of [10, 52]) { g.fillStyle = '#555'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
  });
  const wallMat = t.night ? lit : std(0xffffff, { vertexColors: true, map: wallTex, roughness: 0.45, metalness: 0.3, side: D });
  const under = std(t.night ? 0x1a1c36 : 0x6d6a72, { roughness: 0.9, side: D });
  for (const s of [-1, 1]) {
    road(s * HALF, s * (HALF + 1.6), 0.1, 0.1, t.night ? lit : paint, { colorAt: (i) => t.curb[Math.floor(i / 4) % 2], step: 2 });
    road(s * (HALF + 1.6), s * WALL, 0.03, 0.03, shoulderMat, { step: 2 });
    road(s * WALL, s * WALL, 0, 1.5, wallMat, { colorAt: (i) => t.wall[Math.floor(i / 12) % 2], step: 3, vLen: 6 });
    road(s * WALL, s * (WALL + 0.8), 1.5, 1.5, t.night ? lit : paint, { colorAt: () => t.night ? 0xffffff : 0xd8dce6, step: 3 });
    road(s * (WALL + 0.8), s * (WALL - 2.5), 1.5, -2.2, under, { step: 3 });
  }
  road(-(WALL - 2.5), WALL - 2.5, -2.2, -2.2, under, { step: 3 });
  // the two branches of every split
  for (const f of forks) for (const br of [-1, 1]) {
    const o = { from: f.a, to: f.a + f.len, offset: (i) => branch(f, br, i) };
    const apart = { ...o, from: f.a + Math.round(f.len * 0.2), to: f.a + Math.round(f.len * 0.8) };
    const w = FORK.half;
    ribbon(-w + 2, w - 2, 0.06, 0.06, roadMat, { ...o, step: 1, colorAt: tint });
    for (const s of [-1, 1]) {
      ribbon(s * (w - 2), s * (w - 0.8), 0.1, 0.1, t.night ? lit : paint, { ...o, colorAt: (i) => br > 0 ? (Math.floor(i / 4) % 2 ? 0xffd23f : 0x222222) : t.curb[Math.floor(i / 4) % 2] });
      ribbon(s * (w - 0.8), s * w, 0.04, 0.04, shoulderMat, o);
      const run = s === br ? o : apart; // the inner barrier only exists once the roads have separated
      ribbon(s * w, s * w, 0, 1.4, wallMat, { ...run, colorAt: (i) => t.wall[Math.floor(i / 12) % 2], vLen: 6 });
      ribbon(s * w, s * (w - 2), 1.4, -2, under, run);
    }
    ribbon(-(w - 2), w - 2, -2, -2, under, o);
  }
  // signs that announce each choice
  const arrowSign = (text, color) => new THREE.MeshBasicMaterial({ side: THREE.FrontSide, map: canvasTex(512, 128, (g) => { g.fillStyle = color; g.fillRect(0, 0, 512, 128); g.fillStyle = '#fff'; g.font = 'italic 900 62px Trebuchet MS'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 68, 490); }, { repeat: false }) });
  const signs = [arrowSign('◀  BOXES', '#1d6fd8'), arrowSign('SKY BOOST  ▶', '#e4572e')];
  for (const f of forks) [-1, 1].forEach((br, k) => {
    const g = place(new THREE.Group(), f.a + 6, br * 7.5); group.add(g);
    mesh(new THREE.PlaneGeometry(11, 2.8), signs[k], 0, 8.5, 0, g).rotation.y = Math.PI;
    mesh(new THREE.CylinderGeometry(0.2, 0.2, 7, 8), std(0xdfe3ea, { metalness: 0.8 }), br * 5.6, 3.5, 0, g);
    mesh(new THREE.CylinderGeometry(0.2, 0.2, 7, 8), std(0xdfe3ea, { metalness: 0.8 }), -br * 5.6, 3.5, 0, g);
  });
  for (const [u0, u1] of t.ice || []) {
    ribbon(-HALF, HALF, 0.14, 0.14, std(0xbfeaff, { roughness: 0.04, metalness: 0.6, transparent: true, opacity: 0.7, side: D }),
      { from: Math.round(u0 * N), to: Math.round(u1 * N), step: 1 });
  }

  // support pillars under raised road, skipping places where another road passes below
  const clearBelow = (i) => { const p = S[i].p; return !S.some((o) => o.p.y < p.y - 8 && (o.p.x - p.x) ** 2 + (o.p.z - p.z) ** 2 < (WALL + 4) ** 2); };
  const pillars = [];
  for (let i = 0; i < N; i += 16) {
    const s = S[i];
    if (s.u.y > 0.75 && s.p.y > GROUND + 8 && !inFork(i) && clearBelow(i)) {
      const h = s.p.y - 2 - GROUND;
      pillars.push({ x: s.p.x, y: GROUND, z: s.p.z, sy: h, sx: 1, sz: 1 });
    }
  }
  const stone = grain(t.night ? '#343866' : '#a7a0a8', 50, 5000, 3); stone.repeat.set(2, 6);
  for (const f of forks) for (let i = f.a + 16; i < f.a + f.len; i += 18) for (const br of [-1, 1]) {
    const o = branch(f, br, i), p = point(i, o.c, o.h - 2);
    if (S[i].u.y > 0.75 && p.y > GROUND + 6 && clearBelow(i)) pillars.push({ x: p.x, y: GROUND, z: p.z, sy: p.y - GROUND, sx: 0.8, sz: 0.8 });
  }
  instanced(group, xform(new THREE.CylinderGeometry(1.7, 2.6, 1, 10), 0, 0.5, 0), std(0xffffff, { map: stone }), pillars);

  // ── ground and liquid ──
  const reach = Math.max(...S.map((s) => Math.hypot(s.p.x, s.p.z))) + 60;
  const groundMap = grain(t.ground, 55, 14000, 3); groundMap.repeat.set(70, 70);
  const ground = mesh(new THREE.CircleGeometry(t.liquid ? reach + 30 : 1000, 72), std(0xffffff, { map: groundMap, normalMap: bumpFrom(groundMap, 3), roughness: 1 }), 0, GROUND, 0, group);
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  let water = null;
  if (t.liquid) { water = liquid(t.liquid, t); group.add(water); }

  // ── start line, gantry with lights ──
  const checker = canvasTex(96, 16, (g) => { for (let x = 0; x < 12; x++) for (let y = 0; y < 2; y++) { g.fillStyle = (x + y) % 2 ? '#111' : '#fff'; g.fillRect(x * 8, y * 8, 8, 8); } });
  ribbon(-HALF, HALF, 0.13, 0.13, std(0xffffff, { map: checker, side: D }), { from: 0, to: 4, step: 1, vLen: 4 * seg });
  const sign = (text, bg, fg, w = 1024, h = 128) => canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = fg; g.font = `italic 900 ${Math.round(h * 0.56)}px Trebuchet MS`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 4, w - 40);
  }, { repeat: false });
  const metal = std(0xdfe3ea, { metalness: 0.8, roughness: 0.3 });
  {
    const g = place(new THREE.Group(), 6, 0); group.add(g);
    for (const s of [-1, 1]) for (const dz of [-0.9, 0.9]) mesh(new THREE.CylinderGeometry(0.35, 0.45, 13, 10), metal, s * (WALL + 1.2), 6.5, dz, g).castShadow = true;
    mesh(new THREE.BoxGeometry(WALL * 2 + 4, 4, 1.4), std(0x222233, { metalness: 0.6 }), 0, 12, 0, g).castShadow = true;
    const front = mesh(new THREE.PlaneGeometry(WALL * 2 + 2, 3.4), new THREE.MeshBasicMaterial({ map: sign('TILT TURBO · ' + t.name.toUpperCase(), t.night ? '#14103a' : '#e4572e', t.night ? '#22f0ff' : '#ffd23f') }), 0, 12, -0.75, g);
    front.rotation.y = Math.PI;
    for (let k = -3; k <= 3; k++) { mesh(new THREE.SphereGeometry(0.55, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff3b30 }), k * 2.2, 9.5, -0.3, g); glow(g, 0xff3b30, 3, k * 2.2, 9.5, -0.8, 0.6); }
  }

  // ── tunnels: ribbed shell with rings of light ──
  for (const [u0, u1] of t.tunnels || []) {
    const rib = std(t.style === 'ice' ? 0x9fd8ff : t.style === 'stone' ? 0x4a3038 : t.night ? 0x222650 : 0x8a5a3c, { roughness: t.style === 'ice' ? 0.15 : 0.85, metalness: t.style === 'ice' ? 0.4 : 0.1, flatShading: true, side: D });
    const arch = new THREE.CylinderGeometry(WALL + 1.2, WALL + 1.2, seg * 7.2, 14, 1, true, Math.PI / 2, Math.PI);
    arch.rotateX(Math.PI / 2);
    for (let i = Math.round(u0 * N), k = 0; i < u1 * N; i += 7, k++) {
      const shell = place(mesh(arch, rib, 0, 0, 0, group), i + 3.5, 0, 0);
      shell.receiveShadow = true;
      if (k % 3 === 0) {
        const lamp = place(mesh(new THREE.TorusGeometry(WALL + 0.7, 0.22, 6, 30, Math.PI), new THREE.MeshBasicMaterial({ color: k % 2 ? t.curb[0] : 0xfff0c0 }), 0, 0, 0, group), i, 0, 0);
        lamp.renderOrder = 1;
        for (const s of [-0.7, 0.7]) glow(group, 0xffe2a0, 7, 0, 0, 0, 0.55).position.copy(point(i, Math.sin(s) * WALL, Math.cos(s) * WALL));
      }
    }
  }
  // gateway arches spread round the lap for a sense of speed
  const archGeo = new THREE.TorusGeometry(WALL + 1.5, 0.8, 10, 40, Math.PI);
  for (const u of [0.22, 0.5, 0.86]) for (let k = 0; k < 3; k++) {
    if (inFork(Math.round(u * N) + k * 8, 12)) continue;
    const a = place(mesh(archGeo, t.night ? new THREE.MeshBasicMaterial({ color: t.curb[k % 2] }) : std(t.wall[k % 2], { roughness: 0.4, metalness: 0.3 }), 0, 0, 0, group), Math.round(u * N) + k * 8, 0);
    a.castShadow = true;
  }

  // ── billboards, lamps and flags along the barriers ──
  const ads = [['FIZZPOP SODA', '#ff006e', '#fff'], ['ZOOM TYRES', '#111', '#ffd23f'], ['PIP\'S FISH BAR', '#1d4ed8', '#fff'], ['FLOW ENERGY', '#06202a', '#5ef2ff'], ['CORAL AIR', '#f97316', '#fff']]
    .map(([a, b, c]) => new THREE.MeshBasicMaterial({ map: sign(a, b, c, 512, 128) }));
  const board = new THREE.PlaneGeometry(13, 3.4);
  for (let i = 70, k = 0; i < N - 20; i += 85, k++) {
    if (inFork(i, 10)) continue;
    const s = k % 2 ? 1 : -1;
    const g = place(new THREE.Group(), i, s * (WALL + 1.6)); group.add(g);
    const turn = -s * Math.PI / 2 + s * 0.45; // one face each way, so the lettering is never mirrored
    mesh(board, ads[k % ads.length], 0, 4.2, 0, g).rotation.y = turn;
    mesh(board, ads[k % ads.length], 0, 4.2, 0, g).rotation.y = turn + Math.PI;
    mesh(new THREE.CylinderGeometry(0.18, 0.18, 3, 8), metal, 0, 1.5, 0, g);
  }
  const posts = [], lamps = [];
  for (let i = 0; i < N; i += 14) for (const s of [-1, 1]) {
    if (inFork(i, 4)) continue;
    const p = point(i, s * (WALL + 0.4), 1.5);
    const q = orient(new THREE.Object3D(), i).rotation;
    posts.push({ x: p.x, y: p.y, z: p.z, rx: q.x, ry: q.y, rz: q.z });
    if (i % 56 === (s > 0 ? 0 : 28)) {
      const top = point(i, s * (WALL + 0.4), 7);
      glow(group, t.night ? (s > 0 ? 0xff2bd6 : 0x22f0ff) : 0xfff0c0, t.night ? 7 : 3.5, top.x, top.y, top.z, t.night ? 0.8 : 0.5);
      lamps.push({ x: top.x, y: top.y, z: top.z });
      const pole = mesh(new THREE.CylinderGeometry(0.16, 0.22, 5.6, 6), metal, 0, 0, 0, group);
      place(pole, i, s * (WALL + 0.4), 4.2);
    }
  }
  instanced(group, xform(new THREE.BoxGeometry(0.35, 0.8, 0.35), 0, 0.3, 0), metal, posts, false);
  instanced(group, new THREE.SphereGeometry(0.45, 10, 8), new THREE.MeshBasicMaterial({ color: t.night ? 0xffffff : 0xfff6d0 }), lamps, false);
  // tyre stacks on the outside of tight corners
  const tyres = [];
  for (let i = 0; i < N; i += 5) if (Math.abs(S[i].k) > 0.016 && S[i].u.y > 0.6 && !inFork(i, 4)) {
    for (let h = 0; h < 3; h++) {
      const lat = -Math.sign(S[i].k) * (WALL - 0.9), p = point(i, lat, 0.45 + h * 0.6);
      const q = orient(new THREE.Object3D(), i).rotation;
      tyres.push({ x: p.x, y: p.y, z: p.z, rx: q.x, ry: q.y, rz: q.z, color: h === 1 ? (i % 10 ? 0xffffff : 0xe63946) : 0x222226 });
    }
  }
  instanced(group, new THREE.TorusGeometry(0.62, 0.3, 8, 16).rotateX(Math.PI / 2), std(0xffffff, { roughness: 0.8 }), tyres);

  const inGlide = (i) => glides.some((g) => wrapI(i) >= g.a - 6 && wrapI(i) < g.a + g.len);
  const blocked = (i) => S[wrapI(i)].glue || inFork(i, 14) || inGlide(i);
  const free = (u) => { let i = Math.round(u * N); for (let n = 0; n < N && blocked(i); n += 4) i += 4; return wrapI(i); };

  // ── boost pads ──
  const arrowTex = canvasTex(64, 64, (g) => {
    g.fillStyle = '#ff6a00'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#fff3a0'; g.lineWidth = 10;
    for (const y of [8, 40]) { g.beginPath(); g.moveTo(8, y + 18); g.lineTo(32, y); g.lineTo(56, y + 18); g.stroke(); }
  });
  const pads = t.pads.map(([u, lat]) => ({ i: free(u), lat, br: 0 }));
  for (const f of forks) { // the high road is the fast one
    for (const q of [0.4, 0.62]) pads.push({ i: f.a + Math.round(f.len * q), lat: 0, br: 1 });
  }
  const arrowMat = new THREE.MeshBasicMaterial({ map: arrowTex, side: D });
  for (const pad of pads) ribbon(pad.lat - 3, pad.lat + 3, 0.18, 0.18, arrowMat, { from: pad.i - 6, to: pad.i + 6, step: 1, vLen: 6, offset: pad.br ? (i) => branch(forkAt(pad.i), pad.br, i) : undefined });

  // ── jump ramps ──
  const ramps = t.ramps.map(([u, lat]) => ({ i: free(u), lat }));
  const rampTex = canvasTex(64, 64, (g) => { g.fillStyle = '#ffb703'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#d9480f'; for (let y = 0; y < 64; y += 22) g.fillRect(0, y, 64, 9); });
  for (const r of ramps) {
    const shape = new THREE.Shape(); shape.moveTo(-3.5, 0); shape.lineTo(2.5, 0); shape.lineTo(2.5, 2.2); shape.lineTo(-3.5, 0.05);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 10, bevelEnabled: false }); geo.translate(0, 0, -5); geo.rotateY(-Math.PI / 2);
    rampTex.repeat.set(0.2, 0.3);
    const m = place(mesh(geo, std(0xffffff, { map: rampTex, roughness: 0.4, metalness: 0.2 }), 0, 0, 0, group), r.i, r.lat, 0.05); m.castShadow = true;
    for (const s of [-5.4, 5.4]) glow(group, 0xffd23f, 3.5, 0, 0, 0).position.copy(point(r.i, r.lat + s, 3));
  }

  // ── glider ramps with rings to fly through ──
  const rings = [];
  const wing = canvasTex(64, 16, (g) => { ['#ff5d8f', '#ffd23f', '#5ef2a0', '#4cc9f0'].forEach((c, i) => { g.fillStyle = c; g.fillRect(i * 16, 0, 16, 16); }); });
  for (const gl of glides) {
    const i = gl.a + 4;
    ramps.push({ i, lat: 0, glide: true });
    ribbon(-HALF, HALF, 0.2, 0.2, new THREE.MeshBasicMaterial({ map: wing, side: D }), { from: i - 7, to: i + 1, step: 1, vLen: 4 });
    for (const [time, h] of [[0.7, 5.9], [1.2, 7.2], [1.7, 5.9]]) {
      const j = i + Math.round((46 * time) / seg);
      const m = place(mesh(new THREE.TorusGeometry(4.6, 0.45, 10, 36), new THREE.MeshBasicMaterial({ color: 0xffd23f }), 0, 0, 0, group), j, 0, h + 1.5);
      glow(m, 0xffd23f, 13, 0, 0, 0, 0.25);
      rings.push({ i: j, h: h + 1.5 });
    }
  }

  // ── lava geysers and sliding barriers ──
  const geysers = (t.geysers || []).map(([u, lat], k) => {
    const i = free(u);
    const root = place(new THREE.Group(), i, lat); group.add(root);
    const ring = mesh(new THREE.RingGeometry(1.6, 3, 24), new THREE.MeshBasicMaterial({ color: 0xff5a00, transparent: true, opacity: 0.9, side: D }), 0, 0.2, 0, root);
    ring.rotation.x = -Math.PI / 2;
    const col = mesh(new THREE.CylinderGeometry(1.2, 2.4, 11, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0xff7b00, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, side: D }), 0, 5.5, 0, root);
    col.visible = false;
    return { i, lat, ring, col, offset: k * 1.37, on: false, warn: false };
  });
  const stripes = canvasTex(64, 64, (g) => { g.fillStyle = '#ffd23f'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#111'; for (let x = -64; x < 64; x += 24) { g.beginPath(); g.moveTo(x, 64); g.lineTo(x + 64, 0); g.lineTo(x + 76, 0); g.lineTo(x + 12, 64); g.fill(); } });
  const movers = (t.movers || []).map((u, k) => {
    const i = free(u);
    const m = orient(mesh(new THREE.BoxGeometry(5, 2.2, 1.6), std(0xffffff, { map: stripes, roughness: 0.4, emissive: 0x332200 }), 0, 0, 0, group), i);
    m.castShadow = true;
    return { i, lat: 0, m, lamp: glow(group, 0xff3b30, 4, 0, 0, 0), offset: k * 2.1 };
  });

  // ── scenery on the ground below ──
  let seed = 11; const r = (a, b) => a + ((seed = (seed * 16807) % 2147483647) / 2147483647) * (b - a);
  const farFromRoad = (x, z, d) => { for (let i = 0; i < N; i += 4) if ((S[i].p.x - x) ** 2 + (S[i].p.z - z) ** 2 < (d + (inFork(i, 8) ? 15 : 0)) ** 2) return false; return true; };
  function spots(count, near, far, limit = reach) {
    const out = [];
    for (let tries = 0, want = Math.round(count * 1.7); tries < want * 30 && out.length < want; tries++) {
      const i = Math.floor(r(0, N)), side = r(0, 1) < 0.5 ? -1 : 1, d = r(near, far), s = S[i], h = Math.hypot(s.r.x, s.r.z) || 1;
      const x = s.p.x + (s.r.x / h) * d * side, z = s.p.z + (s.r.z / h) * d * side;
      if (Math.hypot(x, z) < limit && farFromRoad(x, z, near - 0.5)) out.push({ x, z, y: GROUND, ry: r(0, 6.3), s: r(0.8, 1.7) });
    }
    return out;
  }
  const rockGeo = new THREE.DodecahedronGeometry(2.2, 1);
  const rockTex = grain('#ffffff', 90, 3000, 3);
  const rocks = (n, color, scale = 1) => instanced(group, rockGeo, std(color, { flatShading: true, map: rockTex }), spots(n, WALL + 6, 90).map((p) => ({ ...p, s: p.s * scale, sy: p.s * scale * r(0.5, 1.3), sx: p.s * scale, sz: p.s * scale, rx: r(0, 1) })));
  if (t.scenery === 'beach') {
    const trunk = merge([0, 1, 2, 3].map((k) => xform(new THREE.CylinderGeometry(0.42 - k * 0.05, 0.5 - k * 0.05, 2.6, 8), k * k * 0.12, 1.2 + k * 2.4, 0, 0, 0, -k * 0.08)));
    const leaf = new THREE.PlaneGeometry(1.8, 6, 2, 6);
    const a = leaf.attributes.position;
    for (let i = 0; i < a.count; i++) { const y = a.getY(i) + 3; a.setXYZ(i, a.getX(i) * Math.sin((y / 6) * Math.PI * 0.92 + 0.15), 1.2 * Math.sin((y / 6) * 2.4) - 0.04 * y * y, y); }
    leaf.computeVertexNormals();
    const crown = merge(Array.from({ length: 9 }, (_, k) => xform(leaf, 1.1, 9.8, 0, 0, (k / 9) * Math.PI * 2)));
    const palms = spots(170, WALL + 4, 75);
    instanced(group, trunk, std(0xffffff, { map: canvasTex(64, 64, (g) => { g.fillStyle = '#9a6b3f'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#6e4526'; for (let y = 0; y < 64; y += 12) g.fillRect(0, y, 64, 4); }), roughness: 1 }), palms);
    instanced(group, crown, std(0x2f9e44, { side: D }), palms);
    rocks(60, 0x9a8c98);
    const houses = spots(22, WALL + 10, 55).map((p, k) => ({ ...p, s: 1, color: [0xf4a261, 0x2a9d8f, 0xe76f51, 0xf15bb5, 0x4cc9f0][k % 5] }));
    instanced(group, xform(new THREE.BoxGeometry(9, 6, 8), 0, 3, 0), std(0xffffff), houses);
    instanced(group, xform(new THREE.ConeGeometry(7.6, 4.4, 4), 0, 8.2, 0, 0, Math.PI / 4), std(0xb8593c), houses.map((h) => ({ ...h, color: undefined })));
    const light = spots(1, WALL + 25, 60)[0] || { x: 0, z: 0 };
    for (let i = 0; i < 5; i++) mesh(new THREE.CylinderGeometry(5.4 - i * 0.6, 6 - i * 0.6, 9, 20), std(i % 2 ? 0xe63946 : 0xffffff), light.x, GROUND + 4 + i * 9, light.z, group).castShadow = true;
    glow(group, 0xfff3a0, 24, light.x, GROUND + 49, light.z);
  }
  if (t.scenery === 'snow') {
    const pine = merge([0, 1, 2].map((k) => xform(new THREE.ConeGeometry(3.6 - k * 0.8, 4.6, 9), 0, 3.4 + k * 2.6, 0)));
    const cap = merge([0, 1, 2].map((k) => xform(new THREE.ConeGeometry(1.9 - k * 0.4, 2.1, 9), 0, 4.75 + k * 2.6, 0)));
    const trees = spots(340, WALL + 3, 95, reach + 40);
    instanced(group, pine, std(0x1f5c46, { flatShading: true }), trees);
    instanced(group, cap, std(0xf4f9ff, { flatShading: true }), trees);
    instanced(group, xform(new THREE.CylinderGeometry(0.5, 0.6, 2.4, 6), 0, 1, 0), std(0x5a3b28), trees);
    rocks(70, 0xb8c4d6);
    const men = spots(14, WALL + 3, 34);
    instanced(group, merge([xform(new THREE.SphereGeometry(2, 14, 10), 0, 1.8, 0), xform(new THREE.SphereGeometry(1.4, 14, 10), 0, 4.6, 0), xform(new THREE.SphereGeometry(1, 14, 10), 0, 6.6, 0)]), std(0xffffff), men);
    instanced(group, xform(new THREE.ConeGeometry(0.25, 1.3, 8), 0, 6.6, 1.4, Math.PI / 2), std(0xff8c1a), men);
  }
  if (t.scenery === 'volcano') {
    rocks(200, 0x3b2b2b, 1.6);
    const spikes = spots(110, WALL + 7, 80);
    instanced(group, xform(new THREE.ConeGeometry(2.4, 13, 6), 0, 5, 0), std(0x241a1c, { flatShading: true }), spikes);
    const crystals = spots(50, WALL + 2, 30);
    instanced(group, xform(new THREE.OctahedronGeometry(1.2), 0, 2.4, 0, 0, 0, 0, 0.7, 1.9, 0.7), std(0xff7b00, { emissive: 0xff4400, emissiveIntensity: 1.4 }), crystals);
    const cone = mesh(new THREE.CylinderGeometry(30, 190, 160, 28, 6, true), std(0x2a1a1c, { flatShading: true, side: D }), 0, 72, reach + 240, group);
    cone.material.fog = false;
    glow(group, 0xff5a00, 150, 0, 160, reach + 240, 0.9);
  }
  if (t.scenery === 'city') {
    const win = canvasTex(64, 128, (g) => {
      g.fillStyle = '#0c0e24'; g.fillRect(0, 0, 64, 128);
      for (let y = 4; y < 128; y += 10) for (let x = 4; x < 64; x += 12) if (Math.random() < 0.45) { g.fillStyle = ['#ffd98a', '#8ae9ff', '#ff8ad8'][Math.floor(Math.random() * 3)]; g.fillRect(x, y, 6, 6); }
    });
    const towers = spots(190, WALL + 9, 120, reach + 100).map((p) => ({ ...p, y: GROUND, ry: 0, s: 1, sx: r(8, 17), sy: r(14, 75), sz: r(8, 17) }));
    instanced(group, xform(new THREE.BoxGeometry(1, 1, 1), 0, 0.5, 0), new THREE.MeshStandardMaterial({ map: win, emissiveMap: win, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.4, metalness: 0.3 }), towers, false);
    instanced(group, xform(new THREE.BoxGeometry(1.03, 0.012, 1.03), 0, 1, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), towers.map((p, k) => ({ ...p, color: k % 2 ? 0xff2bd6 : 0x22f0ff })), false);
  }
  // grandstand with a crowd, beside the start
  {
    const s = S[at(10)], g = new THREE.Group(); g.visible = !inFork(10, 30); g.position.copy(point(10, -(WALL + 8), 0)); g.rotation.y = s.h; group.add(g);
    for (let k = 0; k < 4; k++) mesh(new THREE.BoxGeometry(3, 1.6 + k * 0.01, 44), std(0x8d99ae, { roughness: 0.7 }), k * 3, k * 1.6 + 0.8, 0, g).castShadow = true;
    const fans = [];
    for (let k = 0; k < 4; k++) for (let j = -20; j <= 20; j += 1.6) fans.push({ x: k * 3, y: k * 1.6 + 2.4, z: j, color: new THREE.Color().setHSL(r(0, 1), 0.75, 0.6).getHex() });
    instanced(g, new THREE.CapsuleGeometry(0.45, 0.6, 3, 8), std(0xffffff), fans, false);
    mesh(new THREE.BoxGeometry(15, 0.5, 46), std(0xe4572e, { roughness: 0.5 }), 4.5, 12, 0, g).castShadow = true;
    for (const z of [-21, 21]) mesh(new THREE.CylinderGeometry(0.3, 0.3, 12, 8), metal, 11, 6, z, g);
  }
  // hot-air balloons drifting above the circuit
  const balloons = [];
  for (let k = 0; k < 7; k++) {
    const g = new THREE.Group(), stripesB = canvasTex(128, 64, (c) => { for (let x = 0; x < 128; x += 16) { c.fillStyle = x % 32 ? '#fff' : `hsl(${k * 53},85%,55%)`; c.fillRect(x, 0, 16, 64); } });
    mesh(new THREE.SphereGeometry(7, 20, 14), std(0xffffff, { map: stripesB, roughness: 0.5, emissive: 0xffffff, emissiveMap: stripesB, emissiveIntensity: t.night ? 0.5 : 0.12 }), 0, 0, 0, g);
    mesh(new THREE.BoxGeometry(2.4, 2, 2.4), std(0x7a4a28), 0, -10, 0, g);
    const a = (k / 7) * Math.PI * 2; g.position.set(Math.cos(a) * reach * 0.95, 55 + (k % 3) * 16, Math.sin(a) * reach * 0.95);
    group.add(g); balloons.push({ g, y: g.position.y, k });
  }

  // the biggest open patch of ground holds the circuit's landmark
  function clearSpot() {
    let best = { x: 0, z: 0, room: 0 };
    for (let x = -340; x <= 340; x += 20) for (let z = -340; z <= 340; z += 20) {
      if (Math.hypot(x, z) > reach - 50) continue;
      let room = Infinity;
      for (let i = 0; i < N; i += 6) room = Math.min(room, Math.hypot(S[i].p.x - x, S[i].p.z - z) - (inFork(i, 8) ? 32 : 17));
      if (room > best.room) best = { x, z, room };
    }
    return best;
  }
  const animate = landmarks(t, group, { S, ground: GROUND, clearSpot, at, place, blocked, reach });
  buildZones(t, group, { S, N, WALL, point, orient, place, farFromRoad, blocked, ground: GROUND });

  const sky = skyDome(t); group.add(sky);
  const hemi = new THREE.HemisphereLight(t.hemi[0], t.hemi[1], t.hemi[2]); group.add(hemi);
  const sun = new THREE.DirectionalLight(t.sun[0], t.sun[1]);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.6;
  Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 320 });
  group.add(sun, sun.target);
  const sunDir = new THREE.Vector3(...t.sunDir).normalize();

  function update(time) {
    sky.material.uniforms.time.value = time;
    if (water) water.material.uniforms.time.value = time;
    arrowTex.offset.y = -time * 1.8;
    animate(time);
    for (const b of balloons) b.g.position.y = b.y + Math.sin(time * 0.5 + b.k) * 3;
    for (const g of geysers) {
      const c = (time + g.offset) % 5;
      g.warn = c > 2.6 && c <= 3.4; g.on = c > 3.4 && c < 4.6;
      g.col.visible = g.on; g.col.scale.set(1 + Math.sin(time * 30) * 0.08, g.on ? Math.min(1, (c - 3.4) * 5) : 0.01, 1);
      g.ring.material.opacity = g.warn ? 0.5 + 0.5 * Math.sin(time * 28) : g.on ? 1 : 0.35;
      g.ring.scale.setScalar(g.warn ? 1.25 : 1);
    }
    for (const mv of movers) {
      mv.lat = Math.sin(time * 1.1 + mv.offset) * (HALF - 3);
      point(mv.i, mv.lat, 1.2, mv.m.position); point(mv.i, mv.lat, 3.2, mv.lamp.position);
    }
  }
  // keep shadows sharp by centring them on whoever this view follows
  function focus(v) { sun.target.position.copy(v); sun.position.copy(v).addScaledVector(sunDir, 140); sun.target.updateMatrixWorld(); }
  function dispose() {
    group.traverse((o) => {
      o.geometry?.dispose();
      for (const m of [].concat(o.material || [])) { for (const k of ['map', 'emissiveMap', 'normalMap']) if (m[k] && !o.isSprite) m[k].dispose(); m.dispose(); }
      o.shadow?.map?.dispose();
    });
  }
  // the sky moves on each lap: 1 = as built, 2 = sunset or storm, 3 = night
  const fog = new THREE.Fog(t.fog[0], t.fog[1], t.fog[2]);
  const MOODS = {
    coral: [[0x5b3a9e, 0xff9e6d, 0xff9a5a, 0xc98a80], [0x050b2e, 0x2b4a86, 0xaac4ff, 0x1b2c52]],
    frost: [[0x3d5272, 0x9fb1c9, 0xbcccea, 0x93a4bd], [0x03061c, 0x14584f, 0x9dffd8, 0x123a44]],
    ember: [[0x2b0508, 0xff3b12, 0xff6a3c, 0x7c1d10], [0x07030c, 0x4a1030, 0xc9a0ff, 0x2a0c1c]],
    neon: [[0x02101c, 0x0f6a72, 0x9ff6ff, 0x0d3a48], [0x14022a, 0x9a1f8f, 0xffd0f4, 0x3c0d4c]],
  };
  const u = sky.material.uniforms;
  const moods = [[t.sky[0], t.sky[1], t.sun[0], t.fog[0]], ...MOODS[t.id]].map((m) => m.map((c) => new THREE.Color(c)));
  function mood(phase, dt = 100) {
    const m = moods[phase - 1], k = Math.min(1, dt * 1.2);
    u.top.value.lerp(m[0], k); u.low.value.lerp(m[1], k); u.sunColor.value.lerp(m[2], k); sun.color.lerp(m[2], k); fog.color.lerp(m[3], k);
    u.night.value = t.night || phase === 3 ? 1 : 0;
    sun.intensity += (t.sun[1] * [1, 0.85, 0.7][phase - 1] - sun.intensity) * k;
    hemi.intensity += (t.hemi[2] * [1, 0.95, 1.05][phase - 1] - hemi.intensity) * k;
    if (water) { water.material.uniforms.sky.value.copy(u.low.value); water.material.uniforms.fogColor.value.copy(fog.color); }
  }

  update(0);
  return { def: t, mood, reach, group, S, at, point, orient, place, seg, length, pads, ramps, rings, forks, glides, forkAt, branch, surf, free, geysers, movers, sky, sun, update, focus, dispose,
    fog,
    ice: (i) => (t.ice || []).some(([a, b]) => i >= a * N && i <= b * N) };
}
export { rnd };
