// Glow: render the scene, keep the bright parts, blur them at two sizes and add them back.
import * as THREE from '../../vendor/three.module.min.js';
const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
export function bloom(renderer) {
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), qs = new THREE.Scene(); qs.add(quad); quad.frustumCulled = false;
  const sm = (fs, uniforms) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 v;' + fs, uniforms, depthTest: false, depthWrite: false });
  const bright = sm('uniform sampler2D t; void main(){ vec3 c = texture2D(t, v).rgb; float m = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.55, 1.2, m), 1.); }', { t: { value: null } });
  const blur = sm('uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t, v).rgb * .227; c += (texture2D(t, v + d * 1.385).rgb + texture2D(t, v - d * 1.385).rgb) * .316; c += (texture2D(t, v + d * 3.231).rgb + texture2D(t, v - d * 3.231).rgb) * .07; gl_FragColor = vec4(c, 1.); }', { t: { value: null }, d: { value: new THREE.Vector2() } });
  const mix = sm('uniform sampler2D s, a, b; void main(){ vec3 c = texture2D(s, v).rgb + texture2D(a, v).rgb * .85 + texture2D(b, v).rgb * 1.1; c = c / (1. + max(vec3(0.), c - .8) * .6); vec2 e = v - .5; c *= 1. - dot(e, e) * .45; gl_FragColor = vec4(pow(c, vec3(1. / 2.2)), 1.); }', { s: { value: null }, a: { value: null }, b: { value: null } });
  const rt = (samples) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples, depthBuffer: !!samples });
  const main = rt(4), lv = [[rt(0), rt(0), 4], [rt(0), rt(0), 10]];
  const pass = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(qs, cam); };
  return {
    size(w, h) { main.setSize(w, h); for (const [a, b, k] of lv) { a.setSize(Math.max(2, w / k | 0), Math.max(2, h / k | 0)); b.setSize(a.width, a.height); } },
    render(scene, camera) {
      renderer.setRenderTarget(main); renderer.render(scene, camera);
      let src = main.texture;
      for (const [a, b] of lv) {
        bright.uniforms.t.value = src; pass(src === main.texture ? bright : (blur.uniforms.t.value = src, blur.uniforms.d.value.set(0, 0), blur), a);
        for (let i = 0; i < 2; i++) { blur.uniforms.t.value = a.texture; blur.uniforms.d.value.set((1 + i) / a.width, 0); pass(blur, b); blur.uniforms.t.value = b.texture; blur.uniforms.d.value.set(0, (1 + i) / a.height); pass(blur, a); }
        src = a.texture;
      }
      mix.uniforms.s.value = main.texture; mix.uniforms.a.value = lv[0][0].texture; mix.uniforms.b.value = lv[1][0].texture; pass(mix, null);
    },
  };
}
