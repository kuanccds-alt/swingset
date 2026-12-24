// Sensor maths shared by the phone page and the tests.
(function (root) {
  'use strict';
  const RAD = Math.PI / 180;

  // Rotate a device-frame vector into the world frame using the W3C orientation angles (degrees).
  function toWorld(v, o) {
    const a = (o.alpha || 0) * RAD, b = (o.beta || 0) * RAD, g = (o.gamma || 0) * RAD;
    const cA = Math.cos(a), sA = Math.sin(a), cB = Math.cos(b), sB = Math.sin(b), cG = Math.cos(g), sG = Math.sin(g);
    return [
      (cA * cG - sA * sB * sG) * v[0] - cB * sA * v[1] + (cG * sA * sB + cA * sG) * v[2],
      (cG * sA + cA * sB * sG) * v[0] + cA * cB * v[1] + (sA * sG - cA * cG * sB) * v[2],
      -cB * sG * v[0] + sB * v[1] + cB * cG * v[2],
    ];
  }

  // Distance moved between two moments when the phone is (nearly) still at both.
  // samples: [{t: seconds, a: [x, y, z] m/s^2 without gravity}]
  // Accelerometer drift is removed by forcing the end velocity back to zero.
  function pullDistance(samples, tapGuard = 0.09) {
    if (samples.length < 6) return 0;
    const t0 = samples[0].t, T = samples[samples.length - 1].t - t0;
    if (T <= 2 * tapGuard) return 0;
    // The finger taps at both ends shake the phone, so ignore those instants.
    const s = samples.map(p => {
      const t = p.t - t0;
      return { t, a: (t < tapGuard || t > T - tapGuard) ? [0, 0, 0] : p.a };
    });
    const vel = [[0, 0, 0]];
    for (let i = 1; i < s.length; i++) {
      const dt = s[i].t - s[i - 1].t;
      vel.push(vel[i - 1].map((v, k) => v + (s[i].a[k] + s[i - 1].a[k]) / 2 * dt));
    }
    const end = vel[vel.length - 1];
    const fixed = vel.map((v, i) => v.map((x, k) => x - end[k] * s[i].t / T));
    let pos = [0, 0, 0], far = 0;
    for (let i = 1; i < s.length; i++) {
      const dt = s[i].t - s[i - 1].t;
      pos = pos.map((p, k) => p + (fixed[i][k] + fixed[i - 1][k]) / 2 * dt);
      far = Math.max(far, Math.hypot(...pos));
    }
    return far;
  }

  // Smallest signed difference a - b, in degrees.
  const angleDiff = (a, b) => ((a - b + 540) % 360) - 180;

  const api = { toWorld, pullDistance, angleDiff };
  if (typeof module !== 'undefined') module.exports = api; else root.Motion = api;
})(this);
