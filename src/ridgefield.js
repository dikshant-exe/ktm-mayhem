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
// Now: one annulus mesh, r 296 -> 1150 (city gameplay clamps at |x|,|z| <=
// WORLD.half, 244 since the s44 11x11 expansion — the 52m buffer beyond the
// clamp is kept, so the camera can still never enter it), displaced on the CPU by a heightfield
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

// s44 harsh re-judge: the smoothstep-interpolated value noise bilinearly
// rounds EVERY feature into a soft dome — the range read as soft-serve
// dunes from the air (s44 fresh-eyes closeup) and washed into the sky tone
// from street level. LINEAR interpolation leaves C1 creases at the lattice,
// so crests come to actual V points and faces carry planar facets — the
// angular read real rock has at distance.
function vnL(tu, tv, fu, fv, s) {
  const x = tu * fu, y = tv * fv;
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const x0 = ((ix % fu) + fu) % fu, x1 = (x0 + 1) % fu;
  const a = ih(x0, iy, s), b = ih(x1, iy, s), c = ih(x0, iy + 1, s), d = ih(x1, iy + 1, s);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
// Ridged on the linear lattice: crestlines are the |2v-1| zero crossings,
// which linear interp makes genuinely sharp instead of rounded.
function ridgedL(tu, tv, fu, fv, s) {
  const v = vnL(tu, tv, fu, fv, s) * 2 - 1;
  const r = 1 - Math.abs(v);
  return r * r;
}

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
  // s22 street sweep: the s21 rim (0.80 factor) let rim-band peaks reach
  // 250-350 m at r 370-580 — from the plaza those loomed as a dark slate
  // wall filling half the sky behind 3-storey buildings. The valley read
  // is: low olive foothill rim (green, readable), then the WHITE GIANTS
  // carry all the altitude, out past 660 where haze can do its work.
  const rise = smooth(400, 470, r); // s44: +30m with the grown city corner
  const rim = lerp(0.40, 0.55, smooth(390, 580, r));
  return rise * lerp(rim, 1.0, smooth(600, 780, r));
}
// Valley-floor plain: ~1 m terraced-field undulation over the whole flat
// annulus. Lifts the field 1 m clear of the dirt ground plane (which runs
// out to r=430) so the overlap can't z-fight, and reads as paddy bunds.
// s44: start pushed past the 11x11 city corner (230*sqrt(2) = 325 m) — the
// old 246 start buried the outer corner blocks' ground floors under ~2 m
// of paddy terrain.
function plainH(t, r) {
  return (1.1 + (vn(t, r / 45, 90, 64, SEED + 55) - 0.5) * 1.7) * smooth(332, 348, r);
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
  // migrate in/out instead of staying concentric arcs. s44: doubled — the
  // old 0.30/0.55 kept crestlines sweeping in long smooth arcs; real ranges
  // fold into jogs and S-bends between massifs.
  const warpGrow = lerp(0.35, 1.0, smooth(430, 760, r));
  const wu = (vnL(t, v, 3, 4, SEED + 91) - 0.5) * 0.55 * warpGrow;
  const wv = (vnL(t, v, 3, 4, SEED + 17) - 0.5) * 0.85 * warpGrow;
  const tu = t + wu, tvv = v + wv;

  // CORRELATED ridged multifractal (s20 fix) now on the LINEAR lattice.
  // Azimuth frequencies grow x1.7 (rounded, stays integer so the ring
  // closes) while radial cells still double — high octaves become radial
  // spurs/gullies, not another azimuthal stripe grid.
  let acc = 0, amp = 0.55, fu = 6, fvv = 1, prev = 1.0;
  for (let k = 0; k < 5; k++) {
    const n = ridgedL(tu, tvv, fu, fvv, SEED + 31 + k * 57);
    acc += amp * n * lerp(0.25, 1.0, prev);
    prev = n;
    // s22: fvv capped at 8 — the 5th octave's 15 m radial cells alias at the
    // 6.25 m mesh step (stripe noise).
    amp *= 0.68; fvv = Math.min(fvv * 2, 8);
    fu = Math.round(fu * 1.7);
  }
  // s44 VALLEY CARVE: acc^1.35 pushes mid-slopes down toward the cols while
  // crest values barely move — ranges gain ravine relief instead of sitting
  // on one bumpy slab (the smooth-serve root cause together with the bilinear
  // rounding).
  acc = Math.pow(acc, 1.35);

  // Massif envelope (wider range, linear lattice): whole radial sectors rise
  // into giants while others stay foothill — passes and gaps, never a uniform
  // amphitheatre.
  let massif = lerp(0.22, 1.62, Math.pow(vnL(t, v * 0.6, 5, 2, SEED + 201), 1.25));
  massif *= lerp(0.70, 1.30, vnL(t, v * 0.35, 9, 1, SEED + 401));

  // Fine detail: terrain grain so the baked normals carry small-scale rock
  // relief under the sun. Cells 10-25 m az x 25-33 m radial (grain elongated
  // along the range front); amplitude up 60% — under the sharper crests the
  // old grain vanished entirely.
  const det = (vnL(t, v * 2.4, 200, 4, SEED + 77) - 0.5) * 14.0
            + (vnL(t, v * 3.6, 250, 2, SEED + 61) - 0.5) * 6.0;

  // s44 RIM CRAG: the 420-700 band still read as one smooth sage dune from
  // the street — its relief came only from the 240 m radial first octave.
  // A band-limited mid-freq octave (az cells ~30-46 m, radial ~25-40 m —
  // 3x the 6.25 m mesh step) articulates the foothill front into actual
  // crest/valley forms instead of a bermed hump.
  const rimK = smooth(415, 445, r) * (1.0 - smooth(660, 730, r));
  // Sampled on the warped domain (tu, tvv): on raw t the fu=68 lattice
  // marched near-uniform tents across the west headings (s44 v3) — the
  // massif warp irregularises the spacing.
  const crag = (vnL(tu, tvv, 68, 6, SEED + 311) - 0.5) * 16.0
             + (vnL(tu, tvv * 1.7, 110, 6, SEED + 317) - 0.5) * 9.0
             + (vnL(tu, tvv * 2.6, 170, 5, SEED + 323) - 0.5) * 5.0;

  // RADIAL HEIGHT CAP: rim hills ~90 m, giants ~300 m (~20 deg at 850 m).
  // The cap sits ABOVE the typical peak now — tanh only rounds the rare
  // extreme tail, so crests keep their new V points.
  const hRaw = env * 440.0 * massif * acc
             + det * smooth(420, 452, r)
             + crag * rimK;
  const cap = 130.0 + 240.0 * smooth(560, 760, r);
  return cap * Math.tanh(hRaw / cap) + plainH(t, r);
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

  // s22: all (t, y)-keyed terms get a face-wobble offset from the baked
  // normal. Noise keyed only on (azimuth, height) is CONSTANT down each
  // azimuthal column — that was the drapery: every ray down the face got
  // the same streak. n.xz varies face to face, so faces at the same
  // azimuth but different orientation now sample different noise.
  float wob = (n.x + n.z) * 0.5;
  float wob2 = (n.x - n.z) * 0.5;
  float t2 = t + wob * 0.004;
  float y2 = y + wob2 * 120.0;

  // Gullies: dark streaks running down the face. s22: 1 m vertical cells
  // (y*0.010*100) blended into 25 m az cells — a warped 1 m stripe grid
  // = cloth. Now ~25 m az x 110 m vertical, plus a 14 m x 70 m octave.
  float gul = vnRing(t2 + y2 * 0.0004, y2 / 110.0, 214.0, 1.0, 3.3)
            * vnRing(t2 - y2 * 0.0003, y2 / 70.0, 380.0, 1.0, 61.2);
  float gulK = smoothstep(0.45, 0.75, gul) * smoothstep(4.0, 30.0, y) * (0.5 + 0.5 * steep);
  alb *= 1.0 - gulK * 0.30;

  // Ragged snowline: absolute elevation + high-freq dither; steep faces shed.
  // s19 street A/B: 148 m put snow on HALF the giant bodies and the range
  // read as a white glacier/cloud bank. 208 m keeps snow to the giant tops
  // (p90+ of the 660-1150 band) — slate rock grounds the range into the plain.
  // s22: dither rescaled to ~48 m az x 45-95 m vertical cells (was 35 m az
  // columns x 6 m vertical rows = white paint splashes down the faces), and
  // amplitude 46 -> 16 m. Snowline drops with the s22 radial height cap
  // (giant tops ~257 m): snow occupies only the top band of each giant.
  float dn = vnRing(t2, y2 / 45.0, 110.0, 1.0, 47.9) * 0.6
           + vnRing(t2, y2 / 95.0, 230.0, 1.0, 83.3) * 0.4;
  float line = 214.0 + (dn - 0.5) * 16.0;
  float snowK = smoothstep(line, line + 22.0, y) * smoothstep(0.62, 0.40, steep);
  // Rock ribs + couloirs stripe the snowfields (kept from the analytic pass;
  // s22: 2.9 m vertical cells -> 70-130 m, az 30-59 m)
  float rib = vnRing(t2, y2 / 70.0, 178.0, 1.0, 5.3) * vnRing(t2 + 0.13, y2 / 130.0, 90.0, 1.0, 1.7);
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
  // these now that they don't have to fake relief). s22: 13 m vertical rows
  // x 121 m az blobs -> 90-200 m x 89 m az patches.
  float pat = vnRing(t2 + y2 * 0.0004, y2 / 200.0, 60.0, 1.0, 55.5)
            * vnRing(t2, y2 / 90.0, 120.0, 1.0, 21.7);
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
  // s22 DIRECTIONAL FLIP: the s17 term THINNED haze looking toward the sun,
  // which rendered the sun-side headings (glance_ne) as dark crisp slate
  // walls — backwards physics. Forward-scatter (looking toward the sun)
  // is where airborne haze BRIGHTENS: sun-side headings now melt toward
  // the pale horizon tone, anti-sun headings keep their crispness.
  float dayClear = smoothstep(0.15, 0.55, uSunDir.y);
  hz *= 1.0 + dayClear * 0.55 * flank * uDayK;
  // Sun-side melt tint leans warm (the dust band the dome paints at the
  // horizon carries the same warmth).
  vec3 hazeTint = mix(uHazeColor, uHazeColor * vec3(1.06, 1.0, 0.88), flank * dayClear * uDayK);
  // Anti-sun headings: real aerial perspective goes BLUE (s21).
  hazeTint = mix(hazeTint, vec3(0.47, 0.60, 0.76), (1.0 - flank) * dayClear * uDayK * 0.55);
  col = mix(col, hazeTint, clamp(hz, 0.0, 1.0));

  col *= uNightK;
  gl_FragColor = vec4(col, 1.0);
}`;

export function buildRidgeField(scene) {
  const AZ = 1280;          // azimuth steps (closed ring)
  const RR = 144;           // radial steps (~6.25 m — resolves the rim front + det grain)
  const R0 = 336, R1 = 1150; // s44: inner edge past the 325m city corner (was 250 @ 9x9)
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

  // s22: one 3-tap smoothing lap over the normals (azimuth + radius) — the
  // bake is a finite difference of a band-limited grid; smoothing removes
  // the residual per-cell sawtooth that read as woven micro-texture.
  // s44: centre weight 2 -> 4. With the linear-lattice heightfield the old
  // 2/6 lap averaged the facet normals back toward the rounded dune read
  // the geometry just stopped having.
  {
    const S = new Float32Array(AZ * RR * 3);
    for (let j = 0; j < RR; j++) {
      for (let i = 0; i < AZ; i++) {
        const a = ((i - 1 + AZ) % AZ), b = (i + 1) % AZ;
        const jd = Math.max(j - 1, 0) * AZ, ju = Math.min(j + 1, RR - 1) * AZ, jc = j * AZ;
        for (let c = 0; c < 3; c++) {
          S[(jc + i) * 3 + c] = (normals[(jc + a) * 3 + c] + normals[(jc + b) * 3 + c]
            + normals[(jd + i) * 3 + c] + normals[(ju + i) * 3 + c]
            + normals[(jc + i) * 3 + c] * 4) / 8;
        }
      }
    }
    normals.set(S);
    for (let k = 0; k < normals.length; k += 3) {
      const il = 1 / Math.hypot(normals[k], normals[k + 1], normals[k + 2]);
      normals[k] *= il; normals[k + 1] *= il; normals[k + 2] *= il;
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
