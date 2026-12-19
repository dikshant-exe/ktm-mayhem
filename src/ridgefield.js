import * as THREE from 'three';

// REAL 2D HEIGHTFIELD for the mountain backdrop (session 19).
//
// Why: the old backdrop was four analytic cylinders whose entire shape was
// carved per-pixel from a 1D azimuth profile. Everything the shading could
// do was bolted onto an extrusion — flank lighting, gullies, patches — and
// no amount of 2D-pixel noise ever cured the "draped curtain" read, because
// the geometry itself was a curtain: one profile swept vertically. (Sessions
// 14-18 each proved another term couldn't fix it; the s17 terms viz was the
// final admission.)
//
// Now: one annulus mesh, r 250 -> 470 (city gameplay clamps at |x|,|z| <= 198,
// so the camera can never enter it), displaced on the CPU by a heightfield
// h(az, r) that is PERIODIC in azimuth (integer lattice frequencies, so the
// ring closes) and free in radius, with ridge crestlines that MEANDER
// radially via domain warp — contours become real curved ranges instead of
// concentric extrusions. Normals are baked from the same grid.
//
// The fragment shader keeps the terms that earned their place (elevation-band
// albedo, ragged absolute-elevation snowline that sheds off steep faces,
// gully/patch/strata 2D noise, flank alpenglow, nightK) but:
//  - lighting comes from the REAL baked normal (wrap diffuse), not a 1D
//    profile slope;
//  - aerial haze is REAL fragment-to-camera distance (1 - exp(-d k)), not a
//    per-ring uniform — near spurs stay crisp while the giants behind melt,
//    which is what actually separates depth layers.
//
// Lighting colours are supplied per-frame from Sky.update (sun/ambient), so
// the range tracks the day cycle with the rest of the scene.

// ---------- deterministic noise (integer lattice hash; JS-side bake) ----------
function ih(x, y, s) {
  let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n ^= n >>> 16;
  return (n >>> 0) / 4294967295;
}
// Value noise, periodic in u with integer period fu (keeps the ring closed).
function vn(tu, tv, fu, fv, s) {
  const x = tu * fu, y = tv * fv;
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const x0 = ((ix % fu) + fu) % fu, x1 = (x0 + 1) % fu;
  const a = ih(x0, iy, s), b = ih(x1, iy, s), c = ih(x0, iy + 1, s), d = ih(x1, iy + 1, s);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
// Ridged 2D: crests where the underlying value noise crosses 0.5.
function ridged2(tu, tv, fu, fv, s) {
  const v = vn(tu, tv, fu, fv, s) * 2 - 1;
  const r = 1 - Math.abs(v);
  return r * r;
}
function smooth(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
function lerp(a, b, t) { return a + (b - a) * t; }

const TAU = Math.PI * 2;
const SEED = 7137;

// Radial amplitude envelope — THE VALLEY PROFILE, calibrated against the
// street A/B (s19field.mjs ab): the first committed bake began rising at
// r=250 with ~240 m of amplitude, so from the city's south edge the
// foothill front stood only 100-200 m away at 30-60 deg elevation and the
// whole range filled the sky above the building line as a grey cloud-wall.
// The real valley read is a BAND: flat plain -> low crisp hill rim ->
// hazed giants, all inside ~8-22 deg above the horizon. So: flat farmland
// plain to r=415, rim ramping to ~60% amplitude through the 430-640 band,
// giants taking over past 660. Full amplitude x 420 gives giant p95 ~190 m
// at 700-950 m from the street = 10-17 deg.
function envelope(r) {
  // s21 edge-road view: the s19 street A/B pushed the rim out to 430+ to
  // cure the cloud-wall over street ends, but from the CITY EDGE the same
  // numbers left a dead pale forecourt (r 200-430) with the whole backdrop
  // one hazed sheet. Rim now fronting at 370 with more height — still a
  // plain band before it, but the range RISES right where the buildings end.
  const rise = smooth(370, 440, r);
  const rim = lerp(0.46, 0.80, smooth(390, 580, r));
  return rise * lerp(rim, 1.0, smooth(600, 780, r));
}
// Valley-floor plain: ~1 m terraced-field undulation over the whole flat
// annulus. Lifts the field 1 m clear of the dirt ground plane (which runs
// out to r=430) so the overlap can't z-fight, and reads as paddy bunds.
function plainH(t, r) {
  return (1.1 + (vn(t, r / 45, 90, 64, SEED + 55) - 0.5) * 1.7) * smooth(246, 262, r);
}

// The heightfield. az in radians (period TAU), r in metres. Returns metres.
export function heightAt(az, r) {
  const t = az / TAU;
  const env = envelope(r);
  if (env <= 0.0001) return plainH(t, r);

  // Radial coordinate in "ridge wavelengths" — one cycle ~ 240 m, so range
  // fronts come in big discrete tiers (s19 first bake used 170 m and read as
  // rounded blob rows — whipped cream — once the haze stopped hiding them).
  const v = r / 240.0;

  // Domain warp: tangential warp grows with radius (the far ranges fold
  // harder than the foothill front), plus a radial shear so crestlines
  // migrate in/out instead of staying concentric arcs.
  const warpGrow = lerp(0.25, 1.0, smooth(430, 760, r));
  const wu = (vn(t, v, 3, 4, SEED + 91) - 0.5) * 0.30 * warpGrow;
  const wv = (vn(t, v, 3, 4, SEED + 17) - 0.5) * 0.55 * warpGrow;
  const tu = t + wu, tvv = v + wv;

  // CORRELATED ridged multifractal (s20 fix). The s19 bake summed five
  // INDEPENDENT octaves with near-flat weights — each octave tiled the whole
  // ring with same-size ridged cones, so every radius band carried ~90
  // near-equal spikes (crest-spacing census: median 52 m, p10 19 m) and the
  // snowline whitewashed them all into a uniform sawtooth wall. Real ranges
  // chain: fine crag concentrates ON the dominant crests, cols stay smooth.
  // The gain term (weight scaled by the previous octave's signal) does that.
  // Azimuth frequencies grow x1.7 (rounded, stays integer so the ring
  // closes) while radial cells still double — high octaves become radial
  // spurs/gullies, not another azimuthal stripe grid.
  let acc = 0, amp = 0.50, fu = 6, fvv = 1, prev = 1.0;
  for (let k = 0; k < 5; k++) {
    const n = ridged2(tu, tvv, fu, fvv, SEED + 31 + k * 57);
    acc += amp * n * lerp(0.30, 1.0, prev);
    prev = n;
    amp *= 0.72; fvv *= 2;
    fu = Math.round(fu * 1.7);
  }

  // Massif envelope: 2D low-freq noise so whole radial sectors rise into
  // giants while others stay foothill (passes and gaps, like the real valley
  // rim — never a uniform amphitheatre). CALIBRATED: at these radii the
  // lattice only spans ~2 rows, so the sampled noise mean is ~0.6, not 0.5 —
  // the s19 bake assumed 0.5 and the giants came out 40% short (mean 51 m at
  // r=410, zero snow above 148 m anywhere on the ring). s20: vn^1.25 pushes
  // the lows lower (deep cols between distinct giants, not one bumpy slab).
  let massif = lerp(0.30, 1.52, Math.pow(vn(t, v * 0.6, 5, 2, SEED + 201), 1.25));
  // second envelope octave: whole-ring section heights vary too (s20 — the
  // 5-lattice alone left the crest TIPS stepping at a near-regular rhythm
  // along the top edge of the far ring)
  massif *= lerp(0.72, 1.28, vn(t, v * 0.35, 9, 1, SEED + 401));

  // Fine detail: terrain grain down to ~8 m so the baked normals carry
  // small-scale rock relief under the sun.
  const det = (vn(t, v * 2.6, 160, 20, SEED + 77) - 0.5) * 9.0
            + (vn(t, v * 5.1, 320, 40, SEED + 61) - 0.5) * 4.5
            + (vn(t, v * 9.7, 640, 80, SEED + 43) - 0.5) * 2.2;

  return env * 470.0 * massif * acc + det * smooth(420, 452, r) + plainH(t, r);
}

// Diagnostic: the height function's parts at one sample (tools use).
export function heightParts(az, r) {
  const t = az / TAU;
  const env = envelope(r);
  const v = r / 240.0;
  const warpGrow = lerp(0.25, 1.0, smooth(260, 400, r));
  const wu = (vn(t, v, 3, 4, SEED + 91) - 0.5) * 0.30 * warpGrow;
  const wv = (vn(t, v, 3, 4, SEED + 17) - 0.5) * 0.55 * warpGrow;
  let acc = 0, amp = 0.52, fu = 4, fvv = 1;
  for (let k = 0; k < 5; k++) {
    acc += amp * ridged2(t + wu, v + wv, fu, fvv, SEED + 31 + k * 57);
    amp *= 0.58; fu *= 2; fvv *= 2;
  }
  const massif = lerp(0.34, 1.30, vn(t, v * 0.6, 5, 2, SEED + 201));
  return { env, acc, massif, h: env * 300.0 * massif * acc };
}

const FIELD_VERT = `
varying vec3 vWorld;
varying vec3 vNorm;
void main() {
  vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
  vNorm = normalize(normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FIELD_FRAG = `
precision highp float;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uAmbCol;
uniform vec3 uHazeColor;
uniform float uNightK;
uniform float uGlowK;
uniform float uDayK;
uniform float uHazeK;
varying vec3 vWorld;
varying vec3 vNorm;

const float TAU = 6.28318530718;
float hash1(float n){ return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
float vnRing(float tu, float tv, float fu, float fv, float seed){
  vec2 xy = vec2(tu * fu, tv * fv);
  vec2 iv = floor(xy), f = fract(xy);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash1(mod(iv.x, fu) + seed + iv.y * 131.71);
  float b = hash1(mod(iv.x + 1.0, fu) + seed + iv.y * 131.71);
  float c = hash1(mod(iv.x, fu) + seed + (iv.y + 1.0) * 131.71);
  float d = hash1(mod(iv.x + 1.0, fu) + seed + (iv.y + 1.0) * 131.71);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

void main() {
  vec3 n = normalize(vNorm);
  float az = atan(vWorld.x, vWorld.z);
  float t = az / TAU;
  float y = max(vWorld.y, 0.0);
  float sunAz = atan(uSunDir.x, uSunDir.z);
  float steep = clamp(1.0 - n.y, 0.0, 1.0);

  // Elevation-band albedo: valley olive foothills -> slate green mid ->
  // gray-brown high ranges. Steep faces shed their soil and show rock
  // (below the snow zone only).
  vec3 foot = vec3(0.372, 0.388, 0.290);
  vec3 mid  = vec3(0.318, 0.352, 0.322);
  // s20: the high band was charcoal — dark slate albedo x shade flanks
  // stacked to a storm-cloud wall over the street ends. Distant giants live
  // in thick air and read pale blue-grey; the haze melt below leans on this.
  vec3 high = vec3(0.372, 0.398, 0.442);
  vec3 rock = vec3(0.303, 0.307, 0.273);
  vec3 alb = mix(foot, mid, smoothstep(16.0, 70.0, y));
  alb = mix(alb, high, smoothstep(105.0, 185.0, y));
  alb = mix(alb, rock, smoothstep(0.42, 0.72, steep) * (1.0 - smoothstep(105.0, 145.0, y)));

  // Gullies: dark rock streaks running down the face, broken by a second
  // noise so they never read as wallpaper stripes (s17 lesson, kept).
  float gul = vnRing(t + y * 0.0016, y * 0.010, 90.0, 100.0, 3.3)
            * vnRing(t - y * 0.0009, y * 0.006, 40.0, 60.0, 61.2);
  float gulK = smoothstep(0.45, 0.75, gul) * smoothstep(4.0, 30.0, y) * (0.5 + 0.5 * steep);
  alb *= 1.0 - gulK * 0.28;

  // Ragged snowline: absolute elevation + high-freq dither; steep faces shed.
  // s19 street A/B: 148 m put snow on HALF the giant bodies and the range
  // read as a white glacier/cloud bank. 208 m keeps snow to the giant tops
  // (p90+ of the 660-1150 band) — slate rock grounds the range into the plain.
  float dn = vnRing(t, y * 0.004, 160.0, 40.0, 47.9) * 0.6
           + vnRing(t, y * 0.002, 340.0, 20.0, 83.3) * 0.4;
  // s21 edge-road view: at 192 m snow climbed far enough down the giants
  // that cap-white met haze-white and the range read as pale paper teeth
  // against the sky. 232 m keeps snow to the true p95 tops and leaves dark
  // rock mass between the caps — the silhouette now separates from the sky.
  float line = 288.0 + (dn - 0.5) * 46.0;
  float snowK = smoothstep(line, line + 30.0, y) * smoothstep(0.62, 0.40, steep);
  // Rock ribs + couloirs stripe the snowfields (kept from the analytic pass)
  float rib = vnRing(t, y * 0.0035, 150.0, 50.0, 5.3) * vnRing(t, y * 0.002, 60.0, 30.0, 1.7);
  float couloir = smoothstep(0.35, 0.6, rib);

  // Lighting from the REAL normal: wrap diffuse keeps the anti-sun flanks
  // readable; sun term strengthened (0.10 + 1.45 wrap) so lit faces vs shade
  // faces SEPARATE — the street A/B had both converging on the sky's pale
  // tone and the range read as a cloud sheet.
  float ndl = dot(n, uSunDir);
  float wrap = clamp((ndl + 0.38) / 1.38, 0.0, 1.0);
  // ambient rises with elevation: high massifs sit in open skylight (the
  // analytic pass carried a dayClear screen lift for the same reason — here
  // the real geometry lets it be a light term)
  float skyLift = smoothstep(70.0, 210.0, y) * 0.30;
  vec3 col = alb * (uAmbCol * (0.55 + 0.42 * n.y + skyLift) + uSunCol * (0.10 + 1.30 * wrap));
  vec3 cap = vec3(0.957, 0.965, 0.973);
  // Snow shade is NOT white: sky-fill term drops with the normal so shaded
  // snowfields read pale blue-grey against lit caps (A/B: uniform snow shade
  // read as one flat white bank).
  vec3 snowCol = cap * (uAmbCol * (0.52 + 0.38 * n.y) + uSunCol * (0.22 + 1.10 * wrap));
  snowCol = mix(snowCol, snowCol * (alb * 2.2 + 0.35), snowK * couloir * 0.55);
  col = mix(col, snowCol, snowK);
  // s21 edge view: lit faces saturated to pure white (lit rock > 1.5 raw)
  // and the whole giant band read as one cream sheet. Soft highlight knee
  // after the snow mix — midtone contrast survives, the tops roll into the
  // haze instead of clipping.
  col = col * (1.0 + 0.45 * col) / (1.0 + col);

  // Broad 2D terrain patches (kept, faded by nothing — real geometry absorbs
  // these now that they don't have to fake relief).
  float pat = vnRing(t + y * 0.0006, y * 0.0025, 44.0, 30.0, 55.5)
            * vnRing(t, y * 0.004, 80.0, 50.0, 21.7);
  col *= mix(1.0, 0.86 + pat * 0.28, 0.7);

  // Alpenglow on the sun-side flanks at low sun (kept).
  float flank = clamp(0.5 + 0.5 * cos(az - sunAz), 0.0, 1.0);
  vec3 duskMult = mix(vec3(0.60, 0.55, 0.85), vec3(1.35, 1.00, 0.82), flank);
  col *= mix(vec3(1.0), duskMult, uGlowK * (0.55 + 0.30 * clamp(y / 200.0, 0.0, 1.0)));

  // Aerial perspective from REAL distance: near foothills stay crisp, far
  // giants melt into the horizon tone. The distance term starts at the
  // city edge (~230 m) — the s19 first bake ran 1-exp(-d/520) from the
  // camera and washed the ENTIRE range into the sky tone (fog soup, no
  // silhouette anywhere).
  float dist = max(length(vWorld - cameraPosition) - 235.0, 0.0);
  float hz = 1.0 - exp(-dist * uHazeK);
  // Valley haze hugs the base (1.32) and thins toward the peaks (0.72) —
  // the range must RISE OUT of the plain, not float on it (street A/B: a
  // uniform haze factor left white masses sitting on the horizon line).
  hz *= 1.32 - 0.78 * clamp(y / 260.0, 0.0, 1.0);
  // Noon thinning stays directional (s17): scatter strongest looking away
  // from the sun, sun-side headings keep their crispness.
  float dayClear = smoothstep(0.15, 0.55, uSunDir.y);
  hz *= 1.0 - dayClear * 0.62 * flank * uDayK;
  // s21: the day melt tint was near-white — looking away from the sun (full
  // haze, no clear-sky thinning) the whole giant band washed to a pale sheet
  // and the range read as a white tarp. Real aerial perspective goes BLUE.
  vec3 hazeTint = mix(uHazeColor, vec3(0.47, 0.60, 0.76), dayClear * uDayK * 0.55);
  col = mix(col, hazeTint, clamp(hz, 0.0, 1.0));

  col *= uNightK;
  gl_FragColor = vec4(col, 1.0);
}`;

export function buildRidgeField(scene) {
  const AZ = 1024;          // azimuth steps (closed ring)
  const RR = 120;           // radial steps (~7.5 m — resolves the rim front)
  const R0 = 250, R1 = 1150;
  const dr = (R1 - R0) / RR;

  // Height grid, azimuth-wrapping
  const H = new Float32Array(AZ * RR);
  for (let j = 0; j < RR; j++) {
    const r = R0 + (j + 0.5) * dr;
    for (let i = 0; i < AZ; i++) {
      H[j * AZ + i] = heightAt((i / AZ) * TAU, r);
    }
  }

  const positions = new Float32Array(AZ * RR * 3);
  const normals = new Float32Array(AZ * RR * 3);
  const dz = 2.0; // az sample step in metres for the normal finite difference
  for (let j = 0; j < RR; j++) {
    const r = R0 + (j + 0.5) * dr;
    for (let i = 0; i < AZ; i++) {
      const idx = j * AZ + i;
      const a = (i / AZ) * TAU;
      const ca = Math.cos(a), sa = Math.sin(a);
      positions[idx * 3] = sa * r;
      positions[idx * 3 + 1] = H[idx];
      positions[idx * 3 + 2] = ca * r;
      // Normal via central differences; azimuth wraps (i±1 mod AZ), radius
      // clamps at the grid edges.
      const hl = H[j * AZ + ((i - 1 + AZ) % AZ)];
      const hr = H[j * AZ + ((i + 1) % AZ)];
      const hd = H[Math.max(j - 1, 0) * AZ + i];
      const hu = H[Math.min(j + 1, RR - 1) * AZ + i];
      const dxdz = (hr - hl) / (2 * dz);       // dh along the tangent
      const dydz = (hu - hd) / (2 * dr);       // dh along the radius
      // tangent = (cos a, 0, -sin a); radial out = (sin a, 0, cos a)
      const tx = ca * dxdz, tz = -sa * dxdz;
      const rx = sa * dydz, rz = ca * dydz;
      let nx = -tx - rx, ny = 1, nz = -tz - rz;
      const il = 1 / Math.hypot(nx, ny, nz);
      normals[idx * 3] = nx * il;
      normals[idx * 3 + 1] = ny * il;
      normals[idx * 3 + 2] = nz * il;
    }
  }

  const indices = [];
  for (let j = 0; j < RR - 1; j++) {
    for (let i = 0; i < AZ; i++) {
      const i2 = (i + 1) % AZ;
      const a = j * AZ + i, b = j * AZ + i2, c = (j + 1) * AZ + i, d = (j + 1) * AZ + i2;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setIndex(indices);
  geo.computeBoundingSphere();

  const uniforms = {
    uSunDir: { value: new THREE.Vector3(0.4, 0.5, 0.2) },
    uSunCol: { value: new THREE.Color(1.0, 1.0, 0.95) },
    uAmbCol: { value: new THREE.Color(0.55, 0.58, 0.62) },
    uHazeColor: { value: new THREE.Color(0xd8dcc8) },
    uNightK: { value: 1 },
    uGlowK: { value: 0 },
    uDayK: { value: 1 },
    uHazeK: { value: 1 / 560 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: FIELD_VERT,
    fragmentShader: FIELD_FRAG,
    side: THREE.FrontSide,
    fog: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.name = 'ridgeField';
  scene.add(mesh);
  return { mesh, uniforms, heightAt };
}
