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

// s75: mixed-interpolation twin — LINEAR in u (azimuth) so broad-octave
// cells keep their vertical slab-edge creases, SMOOTH in v (radius) so the
// lattice rows never bench a cone flank horizontally (r ~ height on a cone,
// so radial creases = contour terraces — the s70 lesson at octave scale).
function vnXL(tu, tv, fu, fv, s) {
  const x = tu * fu, y = tv * fv;
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const uy = fy * fy * (3 - 2 * fy);
  const x0 = ((ix % fu) + fu) % fu, x1 = (x0 + 1) % fu;
  const a = ih(x0, iy, s), b = ih(x1, iy, s), c = ih(x0, iy + 1, s), d = ih(x1, iy + 1, s);
  return a + (b - a) * fx + (c - a) * uy + (a - b - c + d) * fx * uy;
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
  // s45 v5: the giant band sits at 540-880 with a SLOW amplitude ramp —
  // v4's inner-band giants (470+, env 0.45 by 520) put a 300m cone 250m
  // from the ring road on the worst heading: a cropped dark wall over the
  // street. Now inner-band peaks scale like big foothills; full-amplitude
  // giants are 600+ m out where 25 deg of elevation reads as distant.
  const rise = smooth(400, 470, r); // s44: +30m with the grown city corner
  const rim = lerp(0.35, 0.42, smooth(390, 560, r));
  return rise * lerp(rim, 1.0, smooth(580, 780, r));
}
// Valley-floor plain: ~1 m terraced-field undulation over the whole flat
// annulus. Lifts the field 1 m clear of the dirt ground plane (which runs
// out to r=430) so the overlap can't z-fight, and reads as paddy bunds.
// s44: start pushed past the 11x11 city corner (230*sqrt(2) = 325 m) — the
// old 246 start buried the outer corner blocks' ground floors under ~2 m
// of paddy terrain.
function plainH(t, r) {
  // s47b: the old ±1.1 m "undulation" was invisible from 40 m up — the
  // closeup foreground stayed a poured sheet because it WAS one. Real
  // valley floors roll: erosion knolls 0-10 m at 50-150 m wavelengths.
  // Fades in past the city annulus (flat at y=0.01, so the roll is ~0 at
  // r=336) and is floored at +0.3 so the surface never dips under it.
  const k = smooth(336, 420, r);
  // s75 CONTOUR-BAND ROOT CAUSE (s75_hprobe2: curvature spikes at r 456 /
  // 504 / 552 / 600 — exactly the 48 and 150 lattice rows): the roll's
  // LINEAR lattice has C1 crease rows, and the roll ran at full strength on
  // the mountain flanks past r 470 — every slope carried horizontal
  // derivative breaks at 11-22 deg slope jumps, rendered as the pale
  // contour band across the foothill rim plus general terracing. Paddy roll
  // belongs on the plain only: fade it out where the peak field takes over.
  const rollK = k * (1.0 - smooth(415, 470, r));
  const roll = (vnL(t, r / 150, 240, 1, SEED + 23) - 0.5) * 7.0
             + (vnL(t, r / 48, 620, 1, SEED + 87) - 0.5) * 2.4;
  return k * 5.0 + roll * rollK;
}

// ---------- s45 EXPLICIT PEAK FIELD ----------
// s45 verdict: summed noise octaves — smoothstep OR linear-lattice — cannot
// make an angular mountain range. Ten rebuilds plateaued at cloth: rounded
// silhouettes, fabric-fold stripes, snow keyed on nothing but elevation.
// So the range is now EXPLICIT GEOMETRY: deterministic peak nodes (cones
// with straight flanks, grouped into lobed massifs) blended by a power-mean
// smooth-max that bridges adjacent peaks into connected arêtes and drops
// the gaps between massifs to highland. Noise octaves survive only as
// surface grain — relief under the sun, never form.
const PEAKS = [];
{
  // Giants: 30 azimuth slots; a per-sector massif weight makes some slots
  // tall compound massifs and others low ground — passes and gaps between
  // range blocks. Heights are pre-envelope; envelope scales them down in
  // the rim band the same way it scaled the old noise field.
  const GS = 30;
  for (let i = 0; i < GS; i++) {
    const h1 = ih(i, 1, SEED + 901), h2 = ih(i, 2, SEED + 902),
          h3 = ih(i, 3, SEED + 903), h4 = ih(i, 4, SEED + 904),
          h5 = ih(i, 5, SEED + 905), h6 = ih(i, 6, SEED + 906);
    const az = ((i + 0.5 + (h1 - 0.5) * 0.7) / GS) * TAU;
    const sector = 0.38 + Math.pow(h5, 1.6) * 1.05; // 0.38..1.43
    const r = 540 + h2 * 340;
    const H = (170 + h3 * 210) * sector;            // ~65..543 before env
    const base = 200 + h4 * 270;                    // tangential half-width, m
    // Fluting: spur ridges radiating from the summit (gullies between).
    // Without it every cone is one smooth ramp — v2's "big smooth wall".
    const P = {
      t: az / TAU, r, H, base,
      nS: 4 + Math.floor(ih(i, 7, SEED + 908) * 4),  // 4-7 major spurs
      ph: ih(i, 8, SEED + 908) * TAU,
      // s46 ASYMMETRY: every silhouette was an equilateral toy triangle.
      // Real peaks are scalene — one flank 30-60% longer than the other.
      // The signed-dt division below stretches one side of the footprint.
      as: (ih(i, 9, SEED + 908) - 0.5) * 0.9,
      sq: 0.59,                                      // radial squeeze (1.7x front elongation)
      fs: SEED + 921 + (i % 16),                     // per-peak facet-noise seed
    };
    // s91 CRAGGY FACES — the s90 addendum's standing verdict: every shading
    // lever was exhausted and the aerial-noon satin read is owned by the
    // bake-level FORM (cone + flutes gives no macro face boundary for the
    // noon light to exploit; three s90 bake attempts — smooth dents, shared-
    // envelope pyramids, sector exponents — all reverted with verdicts).
    // Each giant now carries 4-6 AUTHORED PLANAR FACES: true planes (one
    // constant normal across the whole face) evaluated as barycentric
    // height over a triangle from an apex near the summit down to a ground
    // base arc. The max() junction between two faces is a straight ARETE —
    // the primary geometry the verdict asked for. Per the s90 revert
    // lessons: (a) faces reach h=0 inside their own footprint, so no
    // between-face corners hold height at the base (the v2 plateau-slab
    // failure needed a SHARED cone envelope; per-face footprints fix it);
    // (b) faces are true planes with per-face slope, not smooth dents on a
    // smooth cone (v1: invisible through 60-70% haze) and not exponent
    // variety on a shared radial profile (v3: no face boundary in frame);
    // (c) 4-6 faces with laterally scattered apexes, so any view catches
    // 2-3 arêtes (v3's 4 pie sectors gave ~1 face per giant).
    // Slope spread is deliberate: corner radial reaches 0.42-1.4x the face
    // height give 35-67 deg pre-envelope faces — steep walls shed snow
    // (dark gneiss through the existing steep/patch gates), shallow ramps
    // hold it, and the noon wrap (un-muted on faces, see the shader note)
    // separates them. Flutes/cones stay as the apron detail below the
    // faces via the plain max().
    {
      // s91c: 4-5 faces (was 3-4). The s91b needle-blade failure was narrow
      // faces + wide apex scatter; with 0.55-1.0-base wide faces and tight
      // scatter the extra max() junction adds interior arêtes + coverage
      // (700-900 band ownFrac stalled at 0.091 on 3-4 faces).
      const NF = 5 + Math.floor(ih(i, 30, SEED + 930) * 2); // 5-6 faces
      const faces = [];
      for (let k = 0; k < NF; k++) {
        const s = SEED + 931;
        const f1 = ih(i, 31 + k * 7, s), f2 = ih(i, 32 + k * 7, s),
              f3 = ih(i, 33 + k * 7, s), f4 = ih(i, 34 + k * 7, s),
              f5 = ih(i, 35 + k * 7, s), f6 = ih(i, 36 + k * 7, s),
              f7 = ih(i, 37 + k * 7, s), f8 = ih(i, 38 + k * 7, s);
        // k=0 pins the main summit face over the peak centre so the summit
        // itself is an authored face, not the cone's rounded s74 tip dome.
        // Corners stored in the SQUASHED eval frame (y is pre-multiplied by
        // p.sq in peakField); radial reaches keep true slopes at
        // atan(ah / (reach/0.59)).
        // s91b NEEDLE-BLADE FIX (first aerial verdict: 4-6 narrow faces with
        // wide apex scatter rendered each giant as a comb of thin paper
        // blades — the s74 needle-crown lesson at massif scale): FEWER
        // faces, WIDE half-widths (0.45-0.95 base — a face spans most of
        // the massif), tight apex scatter — broad overlapping faces whose
        // max() junctions criss-cross the interior into arêtes.
        const ax = k === 0 ? 0 : (f1 - 0.5) * 0.70 * base;
        const ay = k === 0 ? 0 : (f2 - 0.5) * 0.20 * base * 0.59;
        // Main face 5% over H so the summit region is face-owned (the
        // cone's s74 tip dome + fl noise otherwise reclaim the apex).
        // s91c COVERAGE FIX (bake probe tools/tmp/s91_facecover.mjs: faces
        // won only 7-12% of the 560-900 band — the faces lost nearly
        // everywhere to the fluted cone, so most giants kept the s90 satin
        // read; the s91b aerial verdict's ONE passing giant was the lucky
        // one whose front caught a face). Secondary faces go taller
        // (0.62-1.17 H) and wider (0.55-1.0 base half-widths) so the max()
        // junctions criss-cross the whole upper body; the base-anchored
        // barycentric fall still guarantees h=0 at the base line (no v2
        // plateau-slab regression).
        const ahF = k === 0 ? 1.05 : 0.62 + 0.55 * f3;
        const wB = base * (0.62 + 0.40 * f4);
        const wC = base * (0.62 + 0.40 * f5);
        // Reach spread 0.32-1.04x ah (slopes ~37-72 deg pre-envelope):
        // steep walls shed snow through the existing steep/patch gates
        // (dark gneiss), shallow ramps hold it — per-face slope variety is
        // what gives noon lighting face boundaries to separate.
        // s91c: reaches lengthened to 0.45-1.2x ah (slopes ~40-66 deg) —
        // the s91b reach spread died at mid-flank (faces lost to the cone
        // below the summit lens; 700-900 band ownFrac 0.069), the satin
        // read's second owner.
        const rB = ahF * H * (0.45 + 0.75 * f6) * 0.59;
        const rC = ahF * H * (0.45 + 0.75 * f7) * 0.59;
        faces.push({
          ax, ay, ah: ahF * H,
          bx: ax - wB, by: ay - rB,
          cx: ax + wC, cy: ay - rC,
          // Straighter than the cone's profK=1.31 concavity: a face at
          // bend ~1 drops LINEARLY, so it overtakes the sagging cone flank
          // below the summit and owns the upper body (bend >1 made every
          // face lose everywhere — measured face-own frac 0.000).
          bend: 0.85 + 0.30 * f8,
        });
      }
      P.faces = faces;
    }
    PEAKS.push(P);
    // Lobes: every giant is 2-4 overlapping horns — never a lone cone.
    // s74 NEEDLE-CROWN FIX: lobes offset up to ~0.7*base sideways with base
    // 0.32-0.66*main meant a narrow lobe tucked at the SUMMIT showed only
    // its cone tip past the main silhouette — 3-4 thin needles combed every
    // giant tip (s74v_crown crop; the s64 apex-calms never touched it because
    // the spikes are OTHER CONES, not flutes). Lobes now sit on the FLANK:
    // pushed ~50% farther out laterally/radially (below the shoulder line),
    // wider footprints (0.42-0.82), lower heights (0.26-0.70) — shoulder
    // bumps that build a massif instead of summit needles.
    const nL = 2 + Math.floor(h6 * 2);
    for (let k = 0; k < nL; k++) {
      const l1 = ih(i, 10 + k * 3, SEED + 907),
            l2 = ih(i, 11 + k * 3, SEED + 907),
            l3 = ih(i, 12 + k * 3, SEED + 907);
      PEAKS.push({
        // s81 SILHOUETTE CARRY: lobes offset up to 2.1 half-base-widths sat
        // INSIDE the main cone's footprint from every front view — the
        // silhouette stayed one clean triangle ("lobes near-coincident",
        // s80). Push the lateral offset to 2.6 and lift heights
        // (0.26+0.44 -> 0.32+0.46): shoulder horns now break the skyline
        // line beside the main crest while staying below it — a massif,
        // not needles (the s74 crown pushed lobes DOWN because narrow
        // summit-tucked lobes combed the tip; these stay on the flank and
        // keep the s74 wide footprints).
        t: az / TAU + (l1 - 0.5) * base * 2.6 / (TAU * r),
        r: r + (l2 - 0.5) * base * 0.75,
        // s48: wider lobe height spread (was 0.42+0.42) — with the plain max
        // joining cones, equal-height lobes are what made the wall read as
        // corrugation; now some lobes are mere satellite bumps.
        H: H * (0.32 + l3 * 0.46),
        base: base * (0.42 + l1 * 0.40),
        nS: 4 + Math.floor(l2 * 4),
        ph: l3 * TAU,
        as: (l3 - 0.5) * 0.9,
        sq: 0.59,
        fs: SEED + 937 + (k * 7 + 1),
      });
    }
  }
  // Foothill front: small crisp cones in the 430-640 band (the old rim).
  // s46: the old 11-40 m effective cones with 95-245 m bases blended into
  // ONE smooth green skirt (the universal mid-band failure). Narrower and
  // taller so each cone owns a silhouette, and less front-elongation
  // (sq 0.85) so they don't pancake into a berm.
  const FS = 46;
  for (let i = 0; i < FS; i++) {
    const h1 = ih(i, 21, SEED + 911), h2 = ih(i, 22, SEED + 911),
          h3 = ih(i, 23, SEED + 911), h4 = ih(i, 24, SEED + 911);
    const az = ((i + 0.4 + (h1 - 0.5) * 0.8) / FS) * TAU;
    PEAKS.push({
      // s46: taller/narrower (was 45+90h / 70+110h base) — at 430-570 m the
      // old cones subtended 10-15 deg as low smooth lumps; the front read as
      // one rolling berm line. ~25-35 deg tall, ~12-20 deg wide each.
      t: az / TAU, r: 408 + h2 * 160, H: 60 + h3 * 115, base: 58 + h4 * 95,
      nS: 4 + Math.floor(h4 * 4), ph: h1 * TAU,
      as: (h2 - 0.5) * 0.9,
      sq: 0.85,
      fs: SEED + 951 + (i % 12),
    });
  }
}

// s96: module flag — set from buildRidgeField's ?frontgeo=0 debug query
// (guarded: Node-side probes import heightAt without a location).
let _frontGeoOff = false;
let _peakGeoOff = false;
let _apronOff = false;

// Azimuth buckets: peakField runs ~184k times per bake and scrub/teleport
// probes call it too; scanning all ~170 peaks per sample was ~1 s of
// startup. Each peak is registered in every cell its footprint could
// reach (worst case at the smallest field radius, r≈403).
const AZ_CELLS = 128;
const BUCKETS = new Array(AZ_CELLS);
for (let i = 0; i < AZ_CELLS; i++) BUCKETS[i] = [];
for (const p of PEAKS) {
  // s91: faces scatter their apexes up to ~0.5 base and carry half-widths
  // to ~0.6 base — the face footprint reaches ~1.15x the cone's, so the
  // bucket registration widens for faced peaks or edge cells lose faces.
  const w = Math.min(0.5, (p.faces ? 1.15 : 1.0) * p.base / (TAU * 403) + 0.004);
  const c0 = Math.floor((p.t - w) * AZ_CELLS), c1 = Math.floor((p.t + w) * AZ_CELLS);
  for (let c = c0; c <= c1; c++) BUCKETS[((c % AZ_CELLS) + AZ_CELLS) % AZ_CELLS].push(p);
}

// s91: barycentric height of the tallest authored face covering (x, y) in
// the peak's local metric frame (x = tangential arc metres at p.r, y = the
// squashed radial offset). Returns -1 when no face covers the point. Each
// face is a triangle apex(A, ah) -> ground corners B, C (h=0); the linear
// interpolant over the triangle IS the plane, w = apex barycentric weight,
// and pow(w, bend) sags it slightly concave (Himalayan profile) while the
// boundaries stay straight arêtes.
function faceHeightAt(p, x, y) {
  let best = -1;
  const Fs = p.faces;
  for (let fi = 0; fi < Fs.length; fi++) {
    const F = Fs[fi];
    const v0x = F.bx - F.ax, v0y = F.by - F.ay;
    const v1x = F.cx - F.ax, v1y = F.cy - F.ay;
    const v2x = x - F.ax, v2y = y - F.ay;
    const d00 = v0x * v0x + v0y * v0y;
    const d01 = v0x * v1x + v0y * v1y;
    const d11 = v1x * v1x + v1y * v1y;
    const d20 = v2x * v0x + v2y * v0y;
    const d21 = v2x * v1x + v2y * v1y;
    const den = d00 * d11 - d01 * d01;
    if (den > -1e-6 && den < 1e-6) continue;
    const u = (d11 * d20 - d01 * d21) / den;   // B weight
    const v = (d00 * d21 - d01 * d20) / den;   // C weight
    const w = 1 - u - v;                       // apex weight
    if (u < -0.03 || v < -0.03 || w < 0) continue;
    const fh = F.ah * Math.pow(w, F.bend);
    if (fh > best) best = fh;
  }
  return best;
}

// Peak field at (t in [0,1) azimuth, r metres). Straight-sided cones,
// footprints elongated ~1.7x along the range front (mountain fronts run
// tangentially). s48: the old cubic power mean raised a ~1.26x SMOOTH bump
// wherever two lobes overlapped — foot-to-crest wavy vertical folds that
// read as drapery (the carried-forward east verdict; the s48 flute/meander
// fix did NOT touch them because the fold scale is 150-250 m = lobe spacing,
// not flute spacing). A plain MAX joins two cones in a crisp natural arête
// (the cones' intersection line), which is what real side-by-side peaks do.
function peakField(t, r) {
  let mx = 0;
  // s96 DEBUG: ?frontgeo=0 drops the foothill-front band (unfaced peaks,
  // r < 580) from the bake — ownership test for the midband drape carry
  // (s96ab: pure macro normals still drape, so the bands are in the HEIGHT).
  if (_frontGeoOff && r < 580) {
    _apexK = 0; _lastFlute = 0; _lastSpur = 0; _lastFace = 0;
    return 0;
  }
  // s96 DEBUG: ?peakgeo=0 flattens the ENTIRE peak field (plain + pedestal
  // only) — the end of the drape-ownership chain: if bands survive every
  // shading/albedo kill AND this, they live in the shader itself.
  if (_peakGeoOff) {
    _apexK = 0; _lastFlute = 0; _lastSpur = 0; _lastFace = 0;
    return 0;
  }
  // s64b: max cone-centre proximity (c^8) across the footprint — a tight
  // halo around every summit, read by heightAt to calm the surface grain.
  // The s64 height-keyed calm never fired on mid-envelope giants (their
  // apexes sit under 150 m pre-envelope), so the needle comb survived.
  let apex = 0;
  // s77: gully depth of the WINNING cone (the one that produced the max h).
  // Read by heightAt into _lastFlute right after the call — the bake then
  // stores it per vertex so the shader can anchor its couloir shadows to
  // the actual carved gullies instead of painting free-floating noise blobs.
  let winFlute = 0;
  let winSpur = 0;
  // s91: face dominance of the winning peak (0 = cone owns the surface,
  // 1 = an authored planar face owns it) — stored per vertex and read by
  // the shader to relax the noon flute-mute and (via winFlute/winSpur
  // scaling) switch off every gully-anchored shade family on faces.
  let winDom = 0;
  const rMin = Math.min(r, 1050);
  const list = BUCKETS[Math.floor((((t % 1) + 1) % 1) * AZ_CELLS)];
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    // s45 FIX: the old wrap mapped x=0 -> 0.5 (INVERTED) — every earlier
    // version of this field silently rendered each peak half a turn away
    // from its node (harmless for a ring, lethal for buckets).
    // s46: SIGNED offset — p.as stretches one flank, shrinking the other,
    // so silhouettes are scalene triangles instead of equilateral toys.
    const dts = ((t - p.t + 0.5) % 1 + 1) % 1 - 0.5; // signed, [-0.5, 0.5)
    const da = Math.abs(dts) * TAU * rMin / (1.0 + p.as * (dts >= 0 ? 1 : -1));
    // s91: faced peaks skip the cone-only bail — their faces reach ~1.15x
    // the cone footprint tangentially (the face inside-test decides).
    if (da >= p.base * (p.faces ? 1.5 : 1.0)) continue;
    const dv = (r - p.r) * p.sq;
    const c = 1 - Math.sqrt(da * da + dv * dv) / p.base;
    if (c <= 0) {
      // s91: faces may cover ground outside the cone footprint — their
      // base arcs land ON the plain (h=0 at the base line), so a face here
      // is a ground-anchored planar spur, never a floating wall. Max it in
      // with gully storage zeroed (planar faces carry no flutes).
      if (p.faces) {
        const fh = faceHeightAt(p, dts * TAU * p.r, dv);
        if (fh > mx) { mx = fh; winFlute = 0; winSpur = 0; winDom = 1; }
      }
      continue;
    }
    const c8 = c * c * c * c * c * c * c * c;
    if (c8 > apex) apex = c8;
    // s46 ANGULAR RELIEF: the old carve SUBTRACTED a cubed sine from the
    // cone, leaving every flank a smooth concave drape (the s46 closeup
    // read as folded silk; the s44 "wrinkled bedsheet" never died, it just
    // moved to the flutes). Now: a TRIANGLE wave in the flank angle —
    // linear faces, cusp V gullies AND cusp spur crests — with spurs
    // ADDING as well as gullies SUBTRACTING, so the flank corrugates into
    // planar faces like real rock instead of deforming one smooth cone.
    const th = Math.atan2(dv, da);
    // s46 v3: v2's constant-angle pleats read as a fringe of vertical
    // tassels on every summit. Real fronts have a FEW MAJOR spurs that
    // meander: the spur lines drift with slow noise, per-spur depth is
    // picked by another noise (some gullies are gorges, some are slumps),
    // and the corrugation calms toward the apex instead of sawblading it.
    // s48 MARBLE-SWIRL FIX: the 0.7 meander over 260 m cells bent every flute
    // into smooth S-curves — on snow faces that pattern read as LIQUID MARBLE
    // swirls (s48 closeup verdict) and on rock faces as wavy drapery folds
    // (the s47b carried-forward east verdict). Real gullies run STRAIGHT
    // courses: meander cut to 0.3 and stretched to 520 m.
    // s78 CHEVRON DECORRELATION (s78 closeup term battery: NO single shader
    // kill removes the zigzag ribbons, all killed cleans them — the bands are
    // the baked flute carving shaded by several stacked dark terms, and every
    // flute bent IN PHASE because mw depended only on (t, r): all gullies of a
    // cone meandered with the same wave, so their lit/shade bands aligned into
    // a family of congruent chevrons wrapping the whole face). Real gullies
    // meander independently: the meander is now keyed per flute (index of the
    // triangle wave, smoothly blended across flute boundaries so the C1
    // continuity the s75/s77 crease fixes bought is kept).
    // s75 FLUTE-JOIN CREASES (the s74 carry "faint contour-band arcs on the
    // left giant's snow face"): these three slow modulating fields were
    // LINEAR-lattice — C1 crease rows at every lattice line, which on a cone
    // flank (r ~ height) rendered as faint horizontal arcs across the
    // carving. They only modulate amplitude/phase, never form, so smoothstep
    // interpolation is strictly better here: same variation, no crease rows.
    // (The gully/spur triangle wave stays linear — those cusps ARE the rock.)
    // s64b IRREGULAR SPACING: uniform flute rhythm = pleated drapery, the
    // exact fabric read that keeps coming back on the snow faces. A slow
    // spacing warp slides the gully lines apart and together so the rhythm
    // is irregular the way real spurs are.
    const sw = (vn(t * 2.3, r / 260, 19, 2, p.fs + 71) - 0.5) * 1.6;
    const u0 = (th * p.nS + p.ph + sw) / Math.PI;
    const k0 = Math.floor(u0);
    const mf = u0 - k0;
    const mb = mf * mf * (3 - 2 * mf);
    const mwA = (vn(k0 * 0.913, r / 520, 41, 2, p.fs + 131) - 0.5) * 0.3;
    const mwB = (vn((k0 + 1) * 0.913, r / 520, 41, 2, p.fs + 131) - 0.5) * 0.3;
    const mw = mwA + (mwB - mwA) * mb;
    // s89 FLUTE DROPOUT + DEPTH PICK (the geometry carve the s83/s87 carries
    // pointed at after three shader levers proved inert): every flute carved
    // at similar depth made the front's baked corrugation read as CORDUROY —
    // congruent vertical pleats, the drapery verdict alive at noon aerial +
    // midband closeup (s88 sweep). Real dissected fronts have gullies that
    // come and go: ~25% of flutes drop out entirely (the corrugation
    // flattens to a broad planar face between the survivors) and surviving
    // depths are picked per flute (0.55-1.6x). Keyed per flute index + slow
    // radius so one gully dies for a stretch then resumes; blended across the
    // flute boundary with the same mb weight as the meander, so the depth
    // step lands inside the gully trough (a C1-continuous carve, the s75
    // join-crease lesson).
    const gdA = vn(k0 * 0.913, r / 520, 41, 2, p.fs + 213);
    const gdB = vn((k0 + 1) * 0.913, r / 520, 41, 2, p.fs + 213);
    // s90 GIANT DROPOUT DEEPENED (noon-aerial term isolation, s90_iso/iso2:
    // with EVERY shader band killed the vertical drape survived — the baked
    // flute lit/shade itself owns the drip read at high sun, and the s89
    // 25% dropout still leaves ~5 parallel survivors per giant face). On
    // the giant band the dropout threshold rises so ~half the flutes
    // flatten to true planar sheets; the foothill front keeps the accepted
    // s89 carve (threshold blend keyed by the same 560-700 ramp as giantK).
    const giantGeo = smooth(560.0, 700.0, r);
    const dlo = 0.24 + 0.08 * giantGeo, dhi = 0.48 + 0.12 * giantGeo;
    const dropA = smooth(dlo, dhi, gdA), dropB = smooth(dlo, dhi, gdB);
    const dropK = dropA + (dropB - dropA) * mb;
    const dpA = 0.55 + 1.05 * vn(k0 * 0.913, r / 520, 41, 2, p.fs + 251);
    const dpB = 0.55 + 1.05 * vn((k0 + 1) * 0.913, r / 520, 41, 2, p.fs + 251);
    const depthK = dpA + (dpB - dpA) * mb;
    const x = th * p.nS + p.ph + mw * p.nS + sw;
    const tri = Math.abs(((x / Math.PI) % 2 + 2) % 2 - 1); // 0 gully .. 1 spur crest
    const sel = vn(th / 4.0 + p.ph, r / 320, 5, 2, p.fs + 47);
    // Medium facet grain: LINEAR lattice noise inside each cone breaks the
    // corrugations into planar breaks (det's ±13 m was invisible on a 300 m
    // flank — the s46 closeup had zero rock structure). ~40-200 m cells.
    // s77: facet grain moved vnL -> vnXL as well — its 63 m radial lattice
    // rows (240/190*3) benched the giant flanks at r ~633/696/760, the same
    // contour-row class as the det fix below; azimuth facet breaks stay.
    const f = vnXL(t, r / 190, 23, 3, p.fs);
    // Gullies deepen toward the toe (real drainage cuts grow downslope) and
    // run right into the apron — the s45 carry-forward toe aprons were the
    // old fade-out zone. Apex keeps its calm (sharp carving at a summit tip
    // read as sawblade teeth in v2). s46 v2: SMALL cones (foothills, base
    // <~170 m) sit entirely in mid-flank — the giant-tuned apex/toe calm
    // smoothed them into sagging drapes (the v1 south_band verdict), so
    // they carve at nearly full strength everywhere above the foot.
    const small = 1.0 - smooth(90.0, 170.0, p.base);
    const fade = lerp(
      // s46 v3: toe floor 0.18 -> 0.45 — corrugation dying at the foot left
      // every giant lobe a smooth sagging apron (the v2 north/west drape).
      // s64: apex floor 0.45 -> 0.26 — converging spur crests at 45% strength
      // stacked on the fine det grain and combed every summit into a crown of
      // needle spikes (the s64 street-gap crop: paper crown of teeth). A real
      // summit is ONE clean point: flutes die almost fully at the apex.
      // s74: 0.26 still left a visible needle coronet on every giant tip
      // (s74_mtn_north_eye / s74_golden_street crops — the crown survived).
      // The flutes converge at the tip by construction, so even a quarter
      // strength there reads as spikes. Floor 0.07: the summit is one clean
      // point; the flanks keep their carving.
      // s75 HERRINGBONE FIX (s75 closeup after the tint kill exposed it):
      // 0.07 still left ~3% flute deviation on the upper face — on snow that
      // resolved as periodic chevron zigzag shading (woven herringbone) at
      // closeup range. With fade actually applied, tips rounded and facet
      // noise calmed (the real needle fixes), the floor can go near zero:
      // flutes die completely at the tip, the flanks keep everything.
      smooth(0.06, 0.16, c) * (0.02 + 0.79 * smooth(1.0, 0.5, c)),
      smooth(0.04, 0.12, c),
      small);
    // s48 IRON-SHEET FIX: amp now swings 0.28..1.0 — weak spurs carve as
    // shallow slumps, leaving wide PLANAR faces between deep gullies (the
    // uniform-corrugation read was the drapery's other half: every flute
    // the same depth = corrugated iron). sel² already favoured deep spurs;
    // widening the swing makes the selection visible.
    const amp = lerp(0.28 + 0.72 * sel * sel, 0.45 + 0.55 * sel * sel, small);
    const gully = Math.pow(1 - tri, 1.6) * amp;
    const spur = Math.pow(tri, 2.4) * amp;
    // s74 NEEDLE-CROWN ROOT CAUSE: the facet-noise factor ran at FULL
    // strength at the apex (only the gully/spur terms had the s64 apex
    // fade). f's 40-200 m cells are ~the bake grid pitch at the giant band,
    // so adjacent tip samples jumped +-15% of H and the tip triangulated
    // into a comb of thin needles (s74v_crown: survived the lobe re-layout
    // and the flute floors — the spikes are GRID SAMPLING of f, not flutes
    // or lobes). Calm f in the top band; the flanks keep their planar
    // breaks.
    const facCalm = 1.0 - 0.9 * smooth(0.55, 0.93, c);
    // s75 GIANT SAWTOOTH CALM (s75z_nosnowtex probe: with the snow texture
    // masked the left giant's face shows periodic zigzag lit/shade — the
    // BAKED flute carving itself, meander-bent into chevrons, shading on
    // snow where shader stripes used to hide it). The giants' form comes
    // from cones/arêtes/lobes and the shader's couloir stripes; their flute
    // corrugation only adds the sawtooth read at distance. Calm the flute
    // deviations 40% for giant-band samples; foothills (430-640) keep
    // everything — their crisp facet carving is what makes the front read.
    // s78 CALM DEEPENED: the closeup with per-flute meander still shows
    // uniform-strength wax-drip bands on the giant faces — the corrugation
    // itself, not its alignment, is the toy read at 500-900 m. The giants'
    // form comes from cones/arêtes/lobes and the shader's own couloir
    // stripes (independent of baked amplitude), so the baked flute
    // deviations calm 0.4 -> 0.62 in the giant band; foothills keep
    // everything.
    const giantK = 1.0 - smooth(560.0, 700.0, r) * 0.62;
    // s74: `fade` was computed but NEVER APPLIED — the fl refactor dropped
    // the multiplication, so every s64/s74 apex-calm tuning was dead code
    // and converging flute crests carved the tips at full strength (the
    // immortal needle crown). Applied to the flute deviations again.
    // s89: dropK * depthK gates the whole corrugation (spur AND gully — a
    // dropped flute takes its crest pair with it, leaving the planar sheet).
    const fl = (1 + fade * giantK * dropK * depthK * (0.20 * spur - (0.22 + 0.22 * (1 - c)) * gully))
             * (1 + (f - 0.5) * 0.3 * facCalm * giantK);
    // s81 SILHOUETTE (the s80 carry: "giant silhouettes are still single
    // clean triangles"): cr is LINEAR in c, so every cone's front view is
    // one straight-sided triangle no matter what the flutes/lobes do — the
    // meringue-cone read that survived s73-s80. Real massifs are concave in
    // profile: broad sagging lower aprons, steep shoulders into the summit
    // (look at any Himalayan giant end-on). Key a profile exponent to base
    // size so ONLY the giants bend (foothill cones, base 58-153, keep their
    // crisp straight flanks — the s46 verdict that made the front read):
    // base 200 -> k 1.09, base 320+ -> k 1.31. c=0.5 drops to 0.44-0.39:
    // the foot reaches much farther out relative to the crest, which is
    // where "huge" comes from. Flute/fade/amp gates stay on the raw c so
    // carving behaviour is untouched — only the height mapping bends.
    const profK = 1.0 + smooth(170.0, 320.0, p.base) * 0.31;
    const cc = Math.pow(c, profK);
    // s74 TIP ROUND: the silhouetted "needle crown" was a cluster of separate
    // cone tips, each ~3 px wide at city distance — a comb of congruent thin
    // triangles. Parabolic ease-out over the top 15% (zero slope at the apex)
    // turns each point into a small dome — bulkier tips that hold snow.
    // s77 JOIN CREASE FIX: the dome must be C1 at the join or its ring shows
    // as contour arcs on the giants' snow faces. Hermite
    // f(w) = -w^3+w^2+w, w=(cc-0.85)/0.15: same endpoints (cr(0.85)=0.85,
    // cr(1)=1), slope 1 at the join and 0 at the apex — dome survives, ring
    // dies. (s81: keyed on the profile-bent cc so the join stays C1 on the
    // concave giants too.)
    const w = (cc - 0.85) / 0.15;
    const cr = cc <= 0.85 ? cc : 0.85 + 0.15 * (-w * w * w + w * w + w);
    const hCone = p.H * cr * fl;
    // s91 FACE MAX: the authored faces take the surface wherever they stand
    // proud of the fluted cone — upper bodies and summits become planar
    // faces joined by straight arêtes; the cone keeps the apron below and
    // any flank a face doesn't cover. dom (0..1) = face dominance, fed to
    // the shader via _lastFace and used to scale the stored gully depth —
    // a face-owned vertex carries no flutes, so every vFlute-anchored
    // shade family (couloir, gullyShade, rockGully, scrub, buttress) dies
    // there instead of painting drip streaks over a planar wall.
    let h = hCone;
    let dom = 0;
    if (p.faces) {
      const fh = faceHeightAt(p, dts * TAU * p.r, dv);
      if (fh > h) { h = fh; dom = fh / Math.max(fh, hCone, 1e-3); }
    }
    // s80: store the gully depth WITHOUT the s78 giantK corrugation calm —
    // s78 calmed the baked HEIGHT deviations (the wax-drip bands) but its
    // note always meant the shader's couloir stripes to stay independent of
    // baked amplitude. giantK inside winFlute silently multiplied every
    // giant's vFlute by ~0.38, so the couloir gate smoothstep(0.08, 0.28,
    // vFlute) collapsed to near-zero coverage on exactly the band (r>560)
    // where the satin-meringue read lives (s80 crops: zero stripes on the
    // giants, faint ones only on the 430-560 foothill front). The corrugation
    // calm is untouched — only the stripe-gate signal is restored.
    // s90: the stored gully/spur depth folds in the dropout at the giant
    // band — shader shade terms (couloir, gullyShade, buttK, scrub) may only
    // fire on SURVIVING gullies (the s77 free-floating-shade lesson: shading
    // a dropped flute paints smudges on a planar sheet). Foothill storage
    // unchanged (the accepted front's rockGully gates were tuned WITH the
    // old storage; giantBand's relaxed gates were firing on dropped flutes).
    if (h > mx) {
      mx = h;
      const drG = lerp(1.0, dropK, giantGeo);
      // s91: a face-owned vertex carries no flutes — scale the stored
      // gully/spur depth by cone ownership (1 - dom).
      winFlute = fade * gully * drG * (1 - dom);
      winSpur = fade * spur * drG * (1 - dom);
      winDom = dom;
    }
  }
  _apexK = apex;
  _lastFlute = winFlute;
  _lastSpur = winSpur;
  _lastFace = winDom;
  return mx;
}
// s64b: apex halo written by the last peakField call (single-threaded bake).
let _apexK = 0;
// s77: gully depth of the last peakField call's winning cone — heightAt
// copies it out so the bake can store one flute value per grid vertex.
let _lastFlute = 0;
// s83: spur-crest strength of the winning cone — the buttress swath signal
// (50-150 m alternation between carved spur crests and gully floors), the
// broad-scale structure the s82 carry named as the next lever for the soft
// noon giant body.
let _lastSpur = 0;
// s91: face dominance of the last peakField call's winning peak — stored
// per grid vertex as aFace so the shader can tell authored planar faces
// from fluted cone surface.
let _lastFace = 0;

// The heightfield. az in radians (period TAU), r in metres. Returns metres.
// s77: after each call, fluteAt() returns the winning cone's gully depth
// (0 = uncarved). The bake reads it right after heightAt — single-threaded,
// sequential, no extra peakField pass.
export function fluteAt() { return _lastFlute; }
export function spurAt() { return _lastSpur; }
export function faceAt() { return _lastFace; }
export function heightAt(az, r) {
  const t = az / TAU;
  const env = envelope(r);
  if (env <= 0.0001) { _lastFlute = 0; _lastSpur = 0; _lastFace = 0; return plainH(t, r); }

  // Highland pedestal under the giant band: massif gaps are passes at
  // ~14 m, not flat floor — the range never cuts to zero. (v2: 14 m and
  // later start — v1's 30 m ped domed the whole midground into a berm.)
  const ped = 14.0 * smooth(500, 680, r);

  let h = ped + peakField(t, r);

  // Surface grain (form comes from the peaks; this is rock relief so
  // the baked normals catch the sun per-facet). s46: amps up ~60% and a
  // new 40-115 m octave — ±13 m was invisible on 150-300 m flanks (the
  // apron read as one poured sheet); frontal slopes need 30-80 m relief.
  const inBand = smooth(415, 460, r);
  const v = r / 240.0;
  // s46 v2: amps up again (20/8/10/3.5 -> 28/12/14/5) — the v1 midband
  // still read as one poured sheet between the carved cones.
  // s64b APEX-HALO CALM: the fine octaves kept carving right up to the
  // summits and the silhouette came out as a comb of needle spikes (s64
  // street-gap crops — twice). Calm keys on cone-centre proximity (_apexK,
  // written by the peakField call above); the height-keyed first attempt
  // never fired on mid-envelope giants whose apexes sit under 150 m of
  // pre-envelope height. The c^8 halo hugs the summit; flanks keep grain.
  const calm = 1.0 - _apexK * 0.92;
  // s70 SNOW-BURY: the fine octaves kept carving through the snow band, and
  // on the giants' uniform white faces the contour-following grain resolved
  // as wavy topographic terraces (s70 noon eye crop — pixel-identical after
  // the shader strata gate, proving the bands were BAKED, not shader).
  // Real snow buries metre-scale relief: calm the grain above the snowline
  // like the apex halo does. The shader's couloir ribs + wind-scour stay
  // and keep the snowfields from reading as satin (s64 lesson).
  // s74: 0.85 -> 0.94 — applying the long-dead `fade` calm cleaned the tips,
  // and the faces under the snowline resolved the det octaves as wavy
  // CONTOUR TERRACES on the now-smooth snow (the s70 artifact, back with a
  // vengeance in s74v_crown5). Snow buries metre-scale relief: nearly all
  // of it. Surface interest at distance is the shader's snow texture +
  // couloir terms, not baked grain.
  // s77 SNOW-RAMP BAND FIX (the s74 carry re-attributed at term level: the
  // two broad dark arcs on the NEAREST giant's face survive every shader
  // kill — snowtex/strat/pat/gul/haze/couloir/scour/patch/detrelief — so
  // they are baked). The near giant (r 560-700) is the only one where
  // farCalm hasn't yet buried the det octaves, so its sub-snowline flank
  // carries full-strength det that then fades out across the H-KEYED
  // smooth(150,205,h) ramp — and any h-keyed amplitude ramp on a cone flank
  // is a CONTOUR-ALIGNED band. s74 already ruled the giants carry no fine
  // grain ("fine baked grain belongs to the foothill band"), so key the
  // burial on r with a WIDE span: det fades over 545-700 (155 m, ~3x the
  // old height band) — the tone change per metre drops below the band-
  // perception threshold and merges with farCalm into one soft depth fade.
  // Foothills (r < 540, h < 150) are untouched either way.
  // s105: spans tightened 700 -> 620 and strengths completed (0.94 -> 0.97,
  // farCalm 0.85 -> 0.95 below): the partial-burial band left the NEAR giant
  // (r 540-700 — the one every street camera sees first) carrying ~7-15 m of
  // fine det, which its wrap rendered as wavy horizontal contour terraces
  // across the cap (s105 crops; ?killfield=vnorm flattening removes the
  // bands, proving the carrier is baked normals, not a painted term).
  // Past 700 the burial was already ~complete, so the aerial verdicts keep
  // their look; the s75 broad-slab octave survives separately via broadCalm.
  const snowCalm = 1.0 - smooth(545.0, 620.0, r) * 0.97;
  // s74 CONTOUR-TERRACE FIX (band probes s74_bandprobe: the wavy bands on
  // the giants survive no_snowtex AND no_snowrelief — they are BAKED det,
  // sub-snowline where snowCalm never fires). At giant distance every
  // 40-115 m octave resolves as a lit/shade contour terrace on the now-smooth
  // flutes-calm faces. The giants get their form from cones/arêtes/flutes and
  // the shader's couloir/patch/texture terms; fine baked grain belongs to the
  // foothill band, where it still reads as facets.
  const farCalm = 1.0 - smooth(560.0, 640.0, r) * 0.95;
  const calmAll = calm * snowCalm * farCalm;
  // s75 BROAD SLAB FORM (the s74 carry "giant faces read slightly flat"):
  // farCalm buried ALL baked relief past r 700 — the s74 terrace fix threw
  // out the form with the noise. Every surviving shader term on a giant is
  // either a stripe (couloir) or dither; real massifs read at distance
  // through 200-400 m SLABS — whole flank segments standing proud or sunk,
  // catching the sun as facets. One broad, near-isotropic octave (~250 m
  // cells: 17 az cells at the giant band + r/240*0.96 radial), far too wide
  // to alias into contour terraces (each cell spans the whole flank). Calmed
  // at the apex like everything else, only half-buried under snow (broad
  // ridge undulation shows through real snowfields; it was the 40-115 m
  // octaves that terraced), and it survives farCalm — that's its whole job.
  // s77: its half-burial moves from the h ramp (a contour band, same class
  // as the snowCalm fix above) to the same wide r fade.
  const broadCalm = calm * (0.30 + 0.70 * farCalm)
                  * (1.0 - smooth(545.0, 700.0, r) * 0.45);
  h += (vnXL(t, v * 0.96, 17, 1, SEED + 55) - 0.5) * 26.0 * broadCalm * inBand;
  // The broad 92-lattice octave keeps a floor at the crest (a perfectly
  // clean edge = extruded plastic); fine octaves die into the halo.
  // s77: all four det octaves moved from vnL to vnXL — the LINEAR radial
  // lattice benched cone flanks at every constant-r lattice row (100/67/229/
  // 39 m rows) and the near giant's lower flank (the only place farCalm≈1)
  // wore them as horizontal slope bands (s77_ny_map — row creases at r 600/
  // 686). Azimuth stays linear: the planar facet raggedness is untouched.
  const det = (vnXL(t, v * 2.4, 200, 4, SEED + 77) - 0.5) * 28.0 * calmAll
            + (vnXL(t, v * 3.6, 250, 2, SEED + 61) - 0.5) * 12.0 * calmAll
            + (vnXL(t, v * 1.05, 92, 2, SEED + 33) - 0.5) * 14.0 * farCalm * (0.30 + 0.70 * calmAll)
            + (vnXL(t, v * 6.2, 320, 3, SEED + 45) - 0.5) * 5.0 * calmAll;
  h += det * inBand;

  // s48b APRON DRAINAGE: the 380-600 m apron (between the city edge and the
  // foothill front) kept reading as draped cloth in the closeups. Root cause
  // chain: its only relief was (a) smoothstep-lattice det = smooth bumps and
  // (b) per-pixel shader relief = aliasing when given sharp shapes (the s48b
  // ridged-detH attempt turned the whole band into contour-map spaghetti).
  // Real dissected slopes have DRAINAGE: V-gullies running down-slope, which
  // is a GEOMETRY feature — carve radial gullies here, where the bake grid
  // (2.2 m az x 5.7 m radial at r=450) lowpasses them correctly. ~39 m
  // spacing at the apron, meandered, per-gully depth picked by a second
  // lattice; spurs between gullies lift slightly so the cuts read.
  const apron = smooth(355, 430, r) * (1.0 - smooth(540, 680, r));
  // s106 DEBUG: ?aprongully=0 drops the apron drainage carve — ownership test
  // for the ring-aerial radial rays (the s101(b) carry).
  if (apron > 0.001 && !_apronOff) {
    const gw = (vnL(t, r / 130, 60, 2, SEED + 555) - 0.5) * 3.2;
    const gx = t * 61 + gw;
    const tri = Math.abs((((gx % 1) + 1) % 1) * 2 - 1); // 1 at gully centre-line
    const gd = vnL(t, r / 210, 24, 2, SEED + 777);
    // s75 CURTAIN FIX: 72 uniformly-present gullies = one regular radial
    // corrugation around the whole valley — at grazing angles that IS a
    // theater curtain, whatever the intent. Two changes: (1) DRAINAGE
    // CLIMBS — gullies only carve where the ground actually rises (cone
    // toes, the rim ramp); on the flat inter-cone apron the old field kept
    // carving full-depth channels over horizontal ground, the exact
    // "radiating folds on a flat sheet" read. (2) DROPOUT — ~half the
    // gullies (low gd) are absent: one deep channel, then quiet surface,
    // then another — clumpy drainage instead of uniform pleats. Spacing
    // 72 -> 61 so the surviving channels read individually.
    const gullOn = smooth(0.28, 0.52, gd);
    const climbK = smooth(8.0, 26.0, h);
    const gully = Math.pow(tri, 1.7) * (0.35 + 0.65 * gd * gd) * 16.0 * gullOn * climbK;
    const spur = Math.pow(1 - tri, 2.2) * 4.0 * (0.3 + 0.7 * gd) * gullOn * climbK;
    h += (-gully + spur) * apron;
  }

  // RADIAL HEIGHT CAP: rim hills ~90 m, giants ~380 m (~25 deg at 800 m).
  // The cap sits ABOVE the typical peak — tanh rounds only the extreme
  // tail (v2: cap grew with the closer, taller band; v1's 370 m cap was
  // eating every typical crest through tanh).
  const cap = 200.0 + 380.0 * smooth(480, 760, r);
  return cap * Math.tanh(h * env / cap) + plainH(t, r);
}

// Diagnostic: the height function's parts at one sample (tools use).
export function heightParts(az, r) {
  const t = az / TAU;
  const env = envelope(r);
  const peak = peakField(t, r);
  return { env, peak, h: env * peak };
}

const FIELD_VERT = `
attribute float aFlute;
attribute float aButt;
attribute float aFace;
attribute vec3 aMacro;
varying vec3 vWorld;
varying vec3 vNorm;
varying float vFlute;
varying float vButt;
varying float vFace;
void main() {
  vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
  // s94 DRAPE FIX (root cause at bake level, tools/tmp/s94_ab*.mjs): rounds
  // 1-5 killed every painted term (couloir/gully/wrap/patch), the sastrugi,
  // det, rock/snow texture normals — the aerial snow bands survived ALL of
  // them pixel-identical; only blending vNorm toward world-up removed them.
  // So the drapes are the BAKED flute corrugation inside the per-vertex
  // normals, lit by the direct sun (the flutes alternate in azimuth every
  // 50-150 m -> dot(n,sun) is a dense azimuthal comb -> full-height parallel
  // lit/shade bands on every face). Fix: blend toward aMacro — a LOW-PASS
  // normal baked from the flute-smoothed height grid — as the vertex's
  // distance to the camera grows. Macro normals keep the real form shading
  // (cone slopes, aretes, slab undulation — they live at 150-400 m) and drop
  // only the dense ripple. Near vertices (foothills from a close cam) keep
  // the fluted normals as local texture. ?macronorm=0 disables for A/B.
  float macroK = smoothstep(80.0, 220.0, distance(position.xz, cameraPosition.xz));
  vNorm = normalize(mix(normal, aMacro, macroK));
  // s96 AZIMUTHAL WASH (midband drape carry, s96fr_nofront ownership shot:
  // with the whole foothill front killed the curtain SURVIVED — full-height
  // bright/shade stripes hanging off the giants' lobed aprons at 240-580 m,
  // present in PURE macro normals, i.e. baked into the 150-250 m lobe-cone
  // form itself; s90 narrowed the same carry to "lobe-cone FORM"). Every
  // cone lights as a vertical lit/shade pair, and a quasi-regular comb of
  // cones reads as drapery no matter which normal set shades it. Real
  // mid-distance ranges lose exactly this lateral contrast to atmospheric
  // scattering while slope shading (silhouette form) survives. So mute the
  // TANGENTIAL component of the shading normal in the mid-distance band,
  // keeping the radial/slope component. Fades back out past ~650 m where
  // the range's own haze already washes contrast (street views of the
  // giants keep their judged look).
  float distXZw = distance(position.xz, cameraPosition.xz);
  float azMute = smoothstep(150.0, 320.0, distXZw) * (1.0 - smoothstep(650.0, 1000.0, distXZw)) * 0.62;
  vec3 radialDir = normalize(vec3(position.x, 0.0, position.z));
  vec3 tangDir = normalize(cross(vec3(0.0, 1.0, 0.0), radialDir));
  vNorm = normalize(vNorm - tangDir * dot(vNorm, tangDir) * azMute);
  vFlute = aFlute;
  vButt = aButt;
  vFace = aFace;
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
uniform float uHazeBase;
uniform float uHazeAnchor;
uniform float uFogNear;
uniform float uFogFar;
// s73 REAL TEXTURES (Poly Haven cliff_side + snow_02, CC0)
uniform sampler2D uRockDiff;
uniform sampler2D uRockNor;
uniform sampler2D uSnowDiff;
uniform sampler2D uSnowNor;
varying vec3 vWorld;
varying vec3 vNorm;
varying float vFlute;
varying float vButt;
varying float vFace;

const float TAU = 6.28318530718;
float hash1(float n){ return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
// s108: plain 2D value noise on world-xz cell coordinates (the paddy mosaic
// block needs interior + district noise; vnRing's mod() lattice trap bit the
// first cut — fu=1 collapsed the x axis to 1D stripes). Coordinates must be
// pre-scaled to cells by the caller.
float vn2(vec2 p, float seed){
  vec2 iv = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash1(iv.x * 57.31 + iv.y * 131.71 + seed);
  float b = hash1((iv.x + 1.0) * 57.31 + iv.y * 131.71 + seed);
  float c = hash1(iv.x * 57.31 + (iv.y + 1.0) * 131.71 + seed);
  float d = hash1((iv.x + 1.0) * 57.31 + (iv.y + 1.0) * 131.71 + seed);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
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
// s46: LINEAR-lattice twin. Every streak/couloir term used smoothstep
// noise — the s45 verdict (smoothstep rounds every feature into cloth)
// applied in the shader too: the closeup read as brushed silk because the
// gully stripes were smooth-wavy. Linear interp gives angular raggedness.
float vnRingL(float tu, float tv, float fu, float fv, float seed){
  vec2 xy = vec2(tu * fu, tv * fv);
  vec2 iv = floor(xy), f = fract(xy);
  float a = hash1(mod(iv.x, fu) + seed + iv.y * 131.71);
  float b = hash1(mod(iv.x + 1.0, fu) + seed + iv.y * 131.71);
  float c = hash1(mod(iv.x, fu) + seed + (iv.y + 1.0) * 131.71);
  float d = hash1(mod(iv.x + 1.0, fu) + seed + (iv.y + 1.0) * 131.71);
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
// s46 ROCK RELIEF: per-pixel detail height (noise units ~ metres). Two
// linear-lattice octaves, ~13 m and ~6 m cells — the baked grid resolves
// ~10 m+ wavelengths, below that every flank is a mathematically flat
// sheet, which is the poured-clay read in every closeup so far.
float detH(float tu, float ty){
  float a = vnRingL(tu, ty, 340.0, 1.0, 91.7) - 0.5;
  float b = vnRingL(tu, ty, 690.0, 1.0, 17.3) - 0.5;
  return a * 3.0 + b * 1.5;
}
// s73 SNOW GRAIN: sastrugi/crevasse relief on the snowfields. s64c killed
// detH on snow (its 13/6 m cells dotted into contour trails at giant
// distance) — which left every cap a mathematically FLAT sheet, the satin
// verdict. This octave is ~2x coarser per axis (26 m cells, +-2.2 m) so it
// stays >5 px at street-to-giant distance and fades with far2 like the
// other relief; snow reads as textured ice, not poured plastic.
float snowN(float tu, float ty){
  return (vnRingL(tu, ty, 120.0, 1.0, 471.1) - 0.5) * 5.5;
}
// s47b: plain 2D lattice value noise in WORLD metres. vnRing's fu is both
// frequency AND wrap modulus, so it can't run unwrapped over the 2300 m
// plain (1e6-scale coordinates lose integer precision in the hash). The
// plain never wraps, so key lattice corners directly — p stays < 120, well
// inside exact float range.
float vn2(vec2 p, float seed){
  vec2 iv = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash1(iv.x + iv.y * 131.71 + seed);
  float b = hash1(iv.x + 1.0 + iv.y * 131.71 + seed);
  float c = hash1(iv.x + (iv.y + 1.0) * 131.71 + seed);
  float d = hash1(iv.x + 1.0 + (iv.y + 1.0) * 131.71 + seed);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

void main() {
  vec3 n = normalize(vNorm);
  float az = atan(vWorld.x, vWorld.z);
  float t = az / TAU;
  float y = max(vWorld.y, 0.0);
  float sunAz = atan(uSunDir.x, uSunDir.z);
  float steep = clamp(1.0 - n.y, 0.0, 1.0);
  // s80 GIANT-BAND GATES (root cause of the satin giants): steep = 1-n.y,
  // and the giants' 35-40 deg flanks measure only 0.15-0.35 — BELOW the
  // 0.28-0.52 gates that switch on strata, couloirs and rock relief. Every
  // structure term was silently OFF on exactly the band where the satin
  // read lives, while the crisper foothill front (steeper fluted faces)
  // kept it. The giants always sit past r 540 (s45 band placement), so
  // key a radius gate and give the giants steep thresholds calibrated to
  // their gentler normals instead of distance-melting the terms away.
  float rBand = length(vWorld.xz);
  // s105 RE-RAMP (measured, tools/s105_probe.mjs): kills of couloir, gully
  // and butt at the street mountain camera moved ZERO pixels and rockGully
  // only sd 12.4 -> 10.8 — the whole structure family was still dead where
  // the satin read lives. Owner: this gate ramped 600-720 while the giants
  // sit at r 540-880 (s45's own placement), so the NEAREST, most-visible
  // massif front (toe ~460, crest face 540-700) sat at giantBand ~0 and took
  // the foothill vFlute gates that s84 proved fire ~0 on calmed giant flutes.
  // The ramp now opens at the band's own front. The s80 600-720 numbers were
  // calibrated against the AERIAL's far side; every street camera sees the
  // near front first.
  float giantBand = smoothstep(540.0, 660.0, rBand);
  float steepGate = mix(smoothstep(0.30, 0.52, steep), smoothstep(0.14, 0.30, steep), giantBand);

  // s101 PLAIN-AIR (the aerial "blue sea + sandy coastline" root cause chain,
  // owned term-by-term from the s101t_140/520 rigs): every distance-keyed melt
  // and haze term here was calibrated on STREET sightlines — long, grazing
  // paths through the low dust layer. A camera above the floor points DOWN:
  // the path through that same dust layer is short, so the plain hazes far
  // less. vert = view verticality (0 grazing -> ~1 straight down); plainAir
  // keys it to floor fragments only (mountain flanks, y>25, keep every
  // street-calibrated term untouched). Declared up here because the s88/s89
  // noon cuts below need the same key.
  float vert = clamp((cameraPosition.y - vWorld.y)
                   / max(length(vWorld - cameraPosition), 1.0), 0.0, 1.0);
  // y gate at 14-30: the plain's highland pedestal (r 500-680) sits at ~14 m
  // and is still FLOOR from every camera — with a 10-25 gate the far plain
  // kept its haze and read as a blue band past the mosaic (s101t_520 pass 3).
  float plainAir = vert * (1.0 - smoothstep(14.0, 30.0, y));

  // Elevation-band albedo: valley olive foothills -> slate green mid ->
  // gray-brown high ranges. Steep faces shed their soil and show rock
  // (below the snow zone only).
  // s85: foot/mid deepened ~11% after the s84 dark giants — the front
  // rendered (139) BRIGHTER than the giant bodies (117), an inverted depth
  // read (A/B s85_ab: 139.2 -> 133.3 street front; giants untouched).
  vec3 foot = vec3(0.330, 0.350, 0.264);
  vec3 mid  = vec3(0.284, 0.316, 0.282);
  // s20: the high band was charcoal — dark slate albedo x shade flanks
  // stacked to a storm-cloud wall over the street ends. Distant giants live
  // in thick air and read pale blue-grey; the haze melt below leans on this.
  vec3 high = vec3(0.372, 0.398, 0.442);
  vec3 rock = vec3(0.268, 0.256, 0.236);
  vec3 alb = mix(foot, mid, smoothstep(16.0, 70.0, y));
  alb = mix(alb, high, smoothstep(105.0, 185.0, y));
  // s46 v4: rock tint now reaches the APRON's corrugated faces (steep
  // 0.30+) — the mid-band was one uniform soft-green clay sheet because
  // its faces never crossed the old 0.42 steep gate; gullies and spur
  // sides now carry grey rock streaks, breaking the green up.
  // s82: the 105-145 elevation kill also hit the giants' visible rock strip
  // (130-172 m) — above 145 the body fell back to the pale 'high' albedo,
  // one half of the "smooth-pale body" read (s82_yElev). The reach extends
  // to ~200 m on the giant band only (foothill band unchanged); continuous
  // snow still paints over it via snowK, and thin-patch snow thins toward
  // this darker rock exactly as s74's "patches thin toward rock" meant.
  alb = mix(alb, rock, smoothstep(0.30, 0.62, steep)
    * (1.0 - mix(smoothstep(105.0, 145.0, y), smoothstep(165.0, 200.0, y), giantBand)));

  // s79 SCRUB KEYING (s79_mtnterms: nogul/nodet/nofar2/nopat/nostrat all
  // leave the front's read — the "draped cloth" verdict on the foothill band
  // is a UNIFORM-SAGE problem, not a missing-term problem: every cone wears
  // the same tone, so its baked flutes light up as congruent silk folds on a
  // one-colour sheet). Two albedo breaks, both keyed below the snow zone:
  // (1) darker scrub green in the actual carved gullies (vFlute = winning
  // cone's gully depth — vegetation follows drainage), so the folds split
  // into gully-vs-spur tone pairs instead of pure lit/shade;
  // (2) broad dry-grass patches (~500 x 260 m) from a smoothstep field —
  // adjacent cones pick different greens/browns the way real fronts do.
  // s79 FIX: this block samples (t2, y2), which used to be declared ~130
  // lines further down (s22 face-wobble). Declaring them here — identical
  // terms, moved not changed. Declared-after-use killed the WHOLE fragment
  // program (GLSL has no hoisting), so the ridge mesh rendered nothing:
  // every mountain vanished behind a silently-failed shader compile.
  float wob = (n.x + n.z) * 0.5;
  float wob2 = (n.x - n.z) * 0.5;
  float t2 = t + wob * 0.004;
  float y2 = y + wob2 * 120.0;
  // s96 DISTANCE HOIST + AZIMUTH-COLUMN FADE (root cause at BISECT level,
  // tools/tmp/s96f_alb*.mjs): pure elevation albedo (alb0) and the stack
  // through coneTint (alb1) render CLEAN at the aerial cam; adding the paddy
  // block + gull (alb2) brings the full-height vertical drapes back — and
  // yet killing paddy alone (?killfield=all) or gull alone (?killfield=gul,
  // both replaces verified live, tools/tmp/s96_live.mjs) leaves the drapes
  // pixel-identical. So there is no single drape term: scrub, dry grass,
  // cone tones, buttress swaths, geoB bands AND the gull streaks EACH paint
  // the same read, because every one of them is keyed on the azimuth lattice
  // (t2, fu = 42-380 cells) with one-or-two VERTICAL cells over a whole face
  // (fv = 1, y2 / 140-320) — the s22 drapery disease the wobble was meant to
  // cure, re-introduced by each anti-flat term since s79. At 400-900 m these
  // 13-120 m stripes are few-pixel and just alias through mip + grade into
  // the satin curtain every sweep since s84 keeps failing. The macro form
  // shading (lobes, aretes, cone slopes) already carries distance structure;
  // the fine column family fades out by 560 m and keeps full strength under
  // ~280 m, where the foothill front's crisp carving read (s85, accepted)
  // lives. azFade multiplies every member of the family below.
  float distAz = length(vWorld - cameraPosition);
  float azFade = 1.0 - smoothstep(280.0, 560.0, distAz);
  float scrubG = smoothstep(0.04, 0.30, vFlute)
               * smoothstep(4.0, 20.0, y) * (1.0 - smoothstep(110.0, 200.0, y));
  // s85 CURTAIN BREAK (mask census tools/s85_mask.mjs at the noon closeup
  // camera: m_scrub rendered the s79 anti-drapery term itself as CONGRUENT
  // FULL-HEIGHT VERTICAL CURTAINS — every carved flute wears the same
  // continuous scrub drape, which IS the silk-fold read s79 targeted; and
  // m_dry collapsed to ONE giant drape because 260 m vertical cells are a
  // single cell over the whole front). Two fixes, both front-elevation
  // gated so the giants and valley floor keep their accepted reads:
  // (1) a two-octave segment dropout (~55 x 130 m cells) cuts each curtain
  // into discrete patches — coverage comes and goes ALONG the gully instead
  // of running apex-to-toe;
  float segN = vnRingL(t2 * 2.2 + 0.13, y2 / 55.0, 71.0, 1.0, 371.9)
             * vnRingL(t2 * 0.9 - 0.4, y2 / 130.0, 96.0, 1.0, 211.3);
  scrubG *= mix(0.25, 1.0, smoothstep(0.30, 0.55, segN));
  alb = mix(alb, vec3(0.268, 0.286, 0.208), scrubG * 0.5 * azFade);
  // (2) the dry-grass field re-keyed to two octaves at 90/170 m — patch
  // scale instead of one full-height column.
  float dryN = vnRing(t2 + 0.31, y2 / 90.0, 52.0, 1.0, 555.1)
             * vnRingL(t2 * 0.55 + 0.7, y2 / 170.0, 48.0, 1.0, 613.7);
  alb = mix(alb, vec3(0.412, 0.386, 0.262),
            smoothstep(0.30, 0.55, dryN) * (1.0 - smoothstep(70.0, 160.0, y)) * 0.4 * azFade);
  // s88 NOON CREAM FIX (the last carried mountain defect, root-caused this
  // session at the PIPELINE level): the front band's noon read — pale cream
  // with sd 7.6 through the composer vs 124.9/20.7 in a raw render — was
  // NOT haze and NOT bloom (s88_iso: bloom/grade/GTAO toggles each move the
  // region <2 points). It is VALUE. Lit sage albedo (~0.30) under the noon
  // light terms sits at ~0.5 LINEAR, and the composer's OutputPass
  // faithfully ACES-maps that to ~0.75 sRGB — the cream satin (s84's noon
  // verdict on the giant band: "lit rock > 1.5 raw ... nothing can contrast
  // against white"). s84 cured the giants with dark gneiss; the front body
  // BELOW them never got the same treatment. Compress the front-band body
  // value at high sun only — noonK's own smoothstep makes every other
  // regime (morning/golden/dusk/night/rain) provably untouched — while the
  // paddy plain (y<10) and the giant band keep their accepted reads.
  float noonDeep = smoothstep(0.45, 0.80, uSunDir.y);
  // s88b: the gate reaches DOWN to the paddy plain (y 2-10 ramp) — the
  // midband debug frame showed the drape's lower half is the plain+terrace
  // mosaic ring at dist~0, pinned at the same ACES noon asymptote (~208)
  // while the city's own ground plane beside it reads dusty olive ~150.
  // The city edge view and both diagnostic cams judge that band directly.
  // s88c CONTOUR-BAND FIX (the s75/s77 lesson, relearned live): keying the
  // plain's coverage on y drew sinuous dark contour lines across the whole
  // plain — every roll trough crossing the ramp became a tonal contour
  // band. The plain part keys on RADIUS (smooth ring, no wobble); the hill
  // part keeps the y ramp (y>8 there is real elevation, not roll).
  float frontBody = (1.0 - giantBand)
                  * max(smoothstep(330.0, 390.0, rBand), smoothstep(8.0, 40.0, y))
                  * (1.0 - smoothstep(150.0, 220.0, y));
  // s88 magnitude note (debug-gate frame): the gates fire at strength 1.0 on
  // the whole cream band, yet x0.52 albedo moved the composited band only
  // -10 points — noon light (~2.5x albedo, s21's "lit rock > 1.5 raw") puts
  // col at ~1.0 LINEAR and the soft knee + ACES(1.28) compress everything
  // above ~0.5 linear into the 195-215 sRGB asymptote. Proportional levers
  // die in the roll-off; only a near-s84-magnitude cut (the giants went to
  // 0.09-0.11) brings the band below the knee's shoulder. Target: the front
  // lands ~170 sRGB — darkER than the hazed giants (~190) at LAST matching
  // aerial-perspective depth order, and above the dark paddy plain.
  // s89: measured 189 after s88c (aerial cam, front box) — still cream, and
  // the midband drape read mint (G>R+8). 0.34 -> 0.26 moved the composited
  // band only -2.5 pts (189.0 -> 186.5): still ON the knee shoulder (the s88
  // note, now measured twice). Near-s84-magnitude cut 0.19/0.225/0.20 with
  // the G trim; the plain (rBand 390+) rides the same gate toward the dark
  // paddy target instead of staying a cream sheet.
  // s101: that cut owns the aerial moat — from above, the relieved haze
  // exposes the plain at 19-22% albedo: a near-black slate ring around the
  // city (measured (83,106,112) vs the pancake's (164,160,130)). The cut is
  // an ACES-noon value fix for GRAZING sightlines; downward views of the
  // floor relax it (mountain flanks y>25 keep every street verdict).
  alb = mix(alb, alb * vec3(0.19, 0.225, 0.20), frontBody * noonDeep * (1.0 - plainAir));
  // s85 CONE TONE PICKS (s79's "adjacent cones pick different greens/browns
  // the way real fronts do" — the dry field was supposed to carry this and
  // collapsed to a drape instead). Broad warm-tan <-> cool-green chroma
  // patches at 100-260 m, the scale that survives mip and haze as patch
  // structure (s84 lesson: hue bands survive the grade, luminance bands
  // die). Front-gated: below the giant band, above the paddy plain.
  float coneN = vnRingL(t2, y2 / 140.0, 96.0, 1.0, 811.1) * 0.6
              + vnRingL(t2 * 0.5 + 0.23, y2 / 260.0, 48.0, 1.0, 877.3) * 0.4;
  vec3 coneTint = mix(vec3(0.88, 0.96, 0.84), vec3(1.18, 1.06, 0.86),
                      smoothstep(0.30, 0.70, coneN));
  alb *= mix(vec3(1.0), coneTint, (1.0 - giantBand)
           * smoothstep(10.0, 24.0, y) * (1.0 - smoothstep(140.0, 220.0, y)) * azFade);

  // s47: fragment distance is needed EARLY now — the paddy plain below fades
  // its patch contrast with it, same as the snow dither does later.
  // s46 v2: the 235 m subtraction anchors haze for STREET cameras. From a
  // high camera it flatters every distance — the plain sat at ~55% haze
  // while the fogged Lambert ground beyond was at 100%, a crisp disc edge
  // (aerial verdict). uHazeBase now follows the game camera down to 0 as
  // it climbs, so high views converge on full haze like everything else.
  // s48: uHazeBase still gates the tint/parity terms (hbK below), but the
  // distance SUBTRACTION moved to uHazeAnchor, which follows the camera
  // outward (main.js) — at-city-edge cameras now haze by true distance.
  float dist = max(length(vWorld - cameraPosition) - uHazeAnchor, 0.0);
  // v4: fade starts closer — the 280-750 band still left dither speckles
  // on the far ring from a 430 m aerial (s46v2_aerial_high).
  float far = smoothstep(160.0, 620.0, dist);
  // s106 HIGH-CAM RAY KEY (root cause, tools/s106g_m_rockrib + s106i masks):
  // hbK = camera-height key, 1 at street (uHazeBase 235), ~0 from any high
  // camera. The whole frib/flute-anchored stripe family — rockRib, rockGully,
  // pat, couloirTot, gullyShade, faceCouloir rock-through — reads as a fan of
  // radial god-rays from a high cam (the ribbons elongate RADIALLY: 20 m az
  // x 120 m r cells), while street cams see side-on ravines. Melts below key
  // on this.
  float hbK = clamp(uHazeBase / 235.0, 0.0, 1.0);
  // s48b: far starts melting at 160 m — right for the snow-dither and paddy
  // fades, but the SAME curve drove the relief (detGate) and lit/shade
  // contrast (wrap compression) fades, so the 400-700 m foothill band lost
  // both exactly where the closeup verdicts keep failing ("draped cloth"):
  // the GEOMETRY has gullies and cones there (plan-view relief evidence),
  // the shading erased them. far2 keeps the aerial melt (identical past
  // ~820 m) while the mid band keeps its sun.
  float far2 = smoothstep(340.0, 820.0, dist);

  // s47 PADDY PLAIN: the valley floor (y under ~11 m) was one uniform olive
  // sheet from the city edge to the rim (fresh-eyes verdicts s45/s46/s47:
  // "empty tan disc" aerial, "smooth apron" closeup, bare tan void at the
  // new city edge). The real valley floor is a MOSAIC of paddy fields —
  // growing green, ripe gold, stubble tan — split by darker mud bunds.
  // Hard-edged cell picks in world (arc, radial) metres so the pattern sits
  // still; contrast melts with distance.
  float plainK = smoothstep(11.0, 5.0, y);
  // s48b TERRACED TOE: fields climb the gentle lower slopes of the apron
  // (real valley toes are contour terraces, not grass). At grazing angles
  // shading collapses and hue patchwork is the cue that survives — the
  // uniform sage sheet in the drone closeups was exactly this band with
  // one albedo.
  float terraceK = smoothstep(8.0, 14.0, y) * (1.0 - smoothstep(40.0, 95.0, y))
                 * (1.0 - smoothstep(0.20, 0.38, steep));
  // s79 TERRACE BAND (s79_mtnterms: nofield is the ONLY kill that cleans the
  // pale stripe across the range base — it is the mosaic, not haze, not
  // albedo): terraceK paints mosaic on a NARROW horizontal strip of the toe,
  // so from any street-side camera (toe at ~190-250 m) the 34 m cells are
  // mip-blurred into their warm pale MEAN while the hillside above stays
  // olive — a crisp pale stripe with the mosaic still at ~85% strength
  // (s76's fieldMelt ramp 150-460 barely starts there). Terraces are a
  // CLOSE-RANGE cue: melt the terrace leg with distance and keep the FLAT
  // plain mosaic, which reads as fields at range because it is bounded by
  // the tan ground, not by its own hillside.
  // s85: (110,240) left the mosaic unmelted at 130-300 m — the crisp pale
  // stripe across the range base in every mid-band closeup (m_alb census).
  // Terraces are a close-range cue; gone by ~140 m.
  // s93 EYE-LEVEL GUARD: a y-keyed strip seen from a camera INSIDE its own
  // height slice is unseeable as terraces — it resolves as one edge-on pale
  // band across the frame (the s93 midband carry: straight full-width line,
  // camera y=12 sitting in the 8-14 band, mosaic cells 34 m wide read as a
  // flat smear at 32-42 m). s88c's lesson (coverage keyed within a y ramp
  // draws contour bands) applied camera-relative: fade the strip within
  // ~2.5 m of the camera's own height. Street cams (y~2.5) keep the strip
  // (toe at y 8-14 is 5.5+ m away from them); high cams never reach it.
  float terraceEye = smoothstep(2.5, 6.0, abs(vWorld.y - cameraPosition.y));
  float terraceMelt = (1.0 - smoothstep(60.0, 140.0, dist)) * terraceEye;
  float fieldK = max(plainK, terraceK * terraceMelt);
  if (fieldK > 0.02) {
    // s47b GRID FIX: the cells were keyed in POLAR space (arc, radial) and
    // the eye read exactly that — concentric field bands curving around the
    // whole valley (south_band evidence).
    // s48b FINGERPRINT FIX: the wobbled GRID still read as quilting — the
    // bund is a fully-connected LINE between every pair of neighbours, and
    // with 54% of cells picking stubble tan the mosaic resolved as tan
    // ground with dark curvy lines (fingerprint whorls on south_band +
    // aerial margins). Real paddies are irregular PATCHES: Voronoi cells
    // from a jittered ~34 m point grid — patch shapes with no preferred
    // direction, bund only along the thin F2-F1 seam.
    vec2 g = vWorld.xz;
    // s108 DOMAIN WARP: the straight 34 m jittered Voronoi quilted the plain
    // into same-size polygon tiles — the biggest remaining "facet" cue after
    // the interior mottling landed (cells kept one size, straight edges, full
    // coverage). Warp the lattice coordinate with a ~130 m noise so cells
    // stretch to ~19-55 m with ragged, non-parallel edges.
    vec2 gw = vec2(vn2((g + 550.0) / 117.0, 229.3) - 0.5,
                   vn2((g + 550.0) / 143.0, 353.9) - 0.5) * 1.1;
    vec2 gp = g / 34.0 + gw;
    vec2 base_cell = floor(gp);
    float d1 = 1e9, d2 = 1e9;
    vec2 id1 = vec2(0.0);
    for (int dy = -1; dy <= 1; dy++)
      for (int dx = -1; dx <= 1; dx++) {
        vec2 cid = base_cell + vec2(float(dx), float(dy));
        vec2 pt = cid + vec2(
          hash1(cid.x * 57.31 + cid.y * 131.71 + 7.7) - 0.5,
          hash1(cid.x * 23.77 + cid.y * 269.5 + 43.1) - 0.5) * 0.92;
        float dd = length(pt - gp);
        if (dd < d1) { d2 = d1; d1 = dd; id1 = cid; }
        else if (dd < d2) d2 = dd;
      }
    float f1 = hash1(id1.x * 57.31 + id1.y * 131.71);
    float f2 = hash1(id1.x * 23.77 + id1.y * 269.5 + 91.3);
    // s47b PALETTE: the s47 picks (0.30,0.40,0.20 green / 0.50,0.44,0.23
    // gold) are saturated CONFETTI against the dusty plain (north/east eye
    // verdicts). Real valley paddies read dusty: muted rice green, ripe
    // gold dulled by dust, stubble tan; plus per-field brightness jitter
    // so adjacent same-type fields don't merge into stripes.
    vec3 grow = vec3(0.300, 0.330, 0.225);
    vec3 stub = vec3(0.356, 0.330, 0.260);
    vec3 ripe = vec3(0.402, 0.365, 0.235);
    // s88: the palette above is the s47b dusty set DEEPENED ~12% — the
    // aerial/red-probe isolation showed the lower toe band's composited
    // cream (mean 215 in the region stats) is the mosaic's warm pale MEAN
    // (stub 0.402 sits +22% over the olive base 0.330), unmelted at dist≈0
    // wherever the camera anchor cancels the distance (the s87 aerial
    // regime, any high camera). Fields stay; the mean tone lands nearer
    // the olive base so the band can't read as a cream drape.
    // s48b: 54% stub made the floor a tan sheet; a working valley in season
    // reads mostly growing rice — ~42% grow / 33% stub / 25% ripe.
    // s108 CROP DISTRICTS: the per-cell pick made neighbours independent —
    // from the air the plain resolved as confetti (the strongest remaining
    // "facet" cue after interior mottling). Real paddies cluster: whole
    // neighbourhoods plant the same crop. Sample a ~160 m district noise at
    // the cell centre and blend it 55/45 with the per-cell hash, so fields
    // group into same-crop patches while keeping per-cell variety.
    float district = vn2((id1.x * 34.0 + 550.0) / 160.0, 93.1);
    float pick = mix(f1, district, 0.55);
    vec3 palb = pick < 0.42 ? grow : (pick < 0.75 ? stub : ripe);
    palb *= 0.90 + 0.20 * hash1(id1.x * 91.7 + id1.y * 47.9 + 5.1);
    // s108 FLAT-CELL FIX (aerial "diorama dome" carry, ownership PROVEN by
    // the first cut: keying this block changed exactly the condemned facet
    // field — the "sky-dome polygons" were these Voronoi cells all along;
    // 34 m at the ring-aerial's ~320 m sightline is ~140 px, the observed
    // facet size). First cut also FAILED its own judgment: fu=1.0 collapsed
    // vnRing's x-lattice (mod(iv.x,1)=0 -> 1D z-stripes) so cells stayed
    // flat, and a +-18% r-boost turned the hue lean into pink/mint confetti.
    // This cut: a real 2D value noise (own bilinear hash, no vnRing mod
    // trap) at 12 m + 30 m for interior wet/dry mottling; per-cell cultivation
    // rows along a per-cell angle (~3.2 m, band-limited); hue lean capped at
    // +-12% and swung toward wet-green/dry-tan, never pink. Keyed on
    // plainAir so the accepted street reads stay untouched.
    if (plainAir > 0.02) {
      vec2 mc = (g + 550.0) / 12.0;
      vec2 mi = floor(mc), mf = fract(mc);
      vec2 mu = mf * mf * (3.0 - 2.0 * mf);
      float mA = hash1(mi.x * 57.31 + mi.y * 131.71 + 311.7);
      float mB = hash1((mi.x + 1.0) * 57.31 + mi.y * 131.71 + 311.7);
      float mC = hash1(mi.x * 57.31 + (mi.y + 1.0) * 131.71 + 311.7);
      float mD = hash1((mi.x + 1.0) * 57.31 + (mi.y + 1.0) * 131.71 + 311.7);
      float mot = mix(mix(mA, mB, mu.x), mix(mC, mD, mu.x), mu.y) * 0.65;
      vec2 sc = (g + 550.0) / 30.0;
      vec2 si = floor(sc), sf = fract(sc);
      vec2 su = sf * sf * (3.0 - 2.0 * sf);
      float sA = hash1(si.x * 57.31 + si.y * 131.71 + 819.1);
      float sB = hash1((si.x + 1.0) * 57.31 + si.y * 131.71 + 819.1);
      float sC = hash1(si.x * 57.31 + (si.y + 1.0) * 131.71 + 819.1);
      float sD = hash1((si.x + 1.0) * 57.31 + (si.y + 1.0) * 131.71 + 819.1);
      mot += mix(mix(sA, sB, su.x), mix(sC, sD, su.x), su.y) * 0.35;
      palb *= 1.0 + (mot - 0.5) * 0.34;
      // cultivation rows: stripes across the cell along a per-cell angle,
      // ~3.2 m spacing, soft-banded so mip can melt them cleanly at range
      float ang = f2 * 6.2832;
      float rows = sin(dot(g, vec2(cos(ang), sin(ang))) * (6.2832 / 3.2) + f1 * 10.0);
      palb *= 1.0 + smoothstep(0.2, 0.9, rows) * 0.10 - 0.05;
      // wet/dry hue lean per cell: greener where wet, dustier where dry
      float hueK = (f2 - 0.5) * 2.0;
      palb.r *= 1.0 + hueK * 0.10;
      palb.g *= 1.0 + hueK * 0.14;
      palb.b *= 1.0 - hueK * 0.08;
    }
    // s89 NOON PLAIN CUT (root cause by elimination: the s89b outer-ring
    // Lambert x0.28 cut moved the composited plain ZERO points — the plain
    // the mountain cams see is THIS mosaic, repainted AFTER the s88 frontBody
    // line, so the albedo cut never reached it). Same ACES-noon saturation:
    // the warm pale mean (stub 0.356/ripe 0.402) x noon light lands ~200
    // sRGB no matter what the base albedo does. Darken the mosaic toward the
    // dusty-olive band at high sun only (noonDeep gates it — every other
    // regime keeps the accepted palette).
    // s101: same aerial relaxation as the frontBody cut — without it the
    // mosaic cells stay at 44-48% while the base lifts, inverting the field
    // contrast into dark speckle on a bright sheet.
    palb *= mix(vec3(1.0), vec3(0.44, 0.48, 0.44), noonDeep * (1.0 - plainAir));
    // mud bunds: dark rim ONLY along the Voronoi seam (F2-F1 small), thin
    // and subtle — a mud bund between fields, not the grid's dark line
    // network over the whole floor.
    float seam = smoothstep(2.6, 0.7, d2 - d1);
    palb *= 1.0 - seam * mix(0.16, 0.30, plainAir);
    // s47: the seam-fixed mosaic read as a crisp pixel-quilt from the city
    // edge (27 m cells surviving at 55% contrast half a kilometre out);
    // distant fields must melt toward the haze the way real paddies do.
    // s73: the mosaic ran at full strength on GRAZING faces too — at the
    // closeup camera the (t,y)-keyed cells stretched into vertical
    // watercolor curtains down the apron folds. Fields live on near-flat
    // ground; grazing slopes melt back to terrain albedo.
    // s76 THE PALE BAND (plainmid/oblique term kills: nofield + noterrace
    // clean, nohz/nogentle/noparity leave it -> ALBEDO mean, not haze): the
    // palette's mean tone sits lighter and warmer than the olive base, so a
    // HALF-faded mosaic — cells blurred by mip, strength still ~50% —
    // resolved as one flat pale stripe with hard edges at the terrace ramps
    // (and the same class was the aerial carry "plain melts into olive
    // blobs"). Fix: melt the palette toward the LOCAL base albedo with
    // distance — pattern amplitude and mean tone converge together, so
    // blurred cells can never leave a tone step.
    // s101: the 150-460 melt is a GRAZING-view number (a 34 m cell at 460 m
    // street distance is sub-pixel). Straight down from 300-520 m the same
    // cell is 60-100 px wide — the melt was erasing a fully-resolvable mosaic,
    // the flat tan pancake of the aerial carry. Relax it by plainAir.
    float fieldMelt = smoothstep(150.0, 460.0, dist) * (1.0 - 0.8 * plainAir);
    // s101: the (1-far*0.62) leg left 38% mosaic at aerial range — and since
    // the palette mean sits ON the base albedo (s47b dusty palette), 38% of a
    // 1.3x hue spread is invisible: the relieved plain read as one uniform
    // sage sheet. Downward views keep ~85% mosaic instead.
    alb = mix(alb, mix(palb, alb, fieldMelt), fieldK * mix(1.0 - far * 0.62, 0.85, plainAir)
                           * (0.25 + 0.75 * smoothstep(0.30, 0.52, n.y)));
  }
  // s101 PLAIN VALUE MATCH: the plain's street-calibrated albedo (foot olive,
  // ~0.33 linear) is half the brightness of the dusty tan it meets at the city
  // edge, so every aerial relief pass so far just revealed a DARK moat around
  // the tan pancake (s101t_520 verdict). From downward views the floor lifts
  // toward the dry-season valley read — pale dusty fields, slightly darker
  // than the bare dirt at the city edge. Multiplicative so mosaic cells keep
  // their relative contrast; street grazing (plainAir ~ 0) untouched.
  alb = mix(alb, alb * vec3(1.62, 1.50, 1.30), plainAir);

  // s22: all (t, y)-keyed terms get a face-wobble offset from the baked
  // normal. Noise keyed only on (azimuth, height) is CONSTANT down each
  // azimuthal column — that was the drapery: every ray down the face got
  // the same streak. n.xz varies face to face, so faces at the same
  // azimuth but different orientation now sample different noise.
  // (wob/wob2/t2/y2 now declared up at the s79 scrub block, their first use.)

  // Gullies: dark streaks running down the face. s22: 1 m vertical cells
  // (y*0.010*100) blended into 25 m az cells — a warped 1 m stripe grid
  // = cloth. Now ~25 m az x 110 m vertical, plus a 14 m x 70 m octave.
  // s46: linear lattice — the smoothstep twins waved these into silk.
  float gul = vnRingL(t2 + y2 * 0.0004, y2 / 110.0, 214.0, 1.0, 3.3)
            * vnRingL(t2 - y2 * 0.0003, y2 / 70.0, 380.0, 1.0, 61.2);
  // s48: the geometry now carries real flutes; the shader's regular full-height
  // dark streaks STACKED a second stripe system on the first (double drapery).
  // A 2D dropout mask makes the streaks come and go, and the amplitude drops.
  float gulMask = vnRingL(t2 * 3.0 + 0.37, y2 / 300.0, 71.0, 1.0, 91.1);
  // s101: the painted streaks fired on the FLAT plain too (y 5-14 crosses the
  // old gate; there are no carved gullies out there to anchor them) — from a
  // high cam they radiate as false drainage rays over the fields. Downward
  // views of the floor drop them; street grazing keeps every accepted read.
  float gulK = smoothstep(0.45, 0.75, gul) * smoothstep(4.0, 30.0, y) * (0.5 + 0.5 * steep)
             * smoothstep(0.34, 0.55, gulMask) * (1.0 - plainAir);
  alb *= 1.0 - gulK * 0.15 * azFade;

  // s46 STRATA: horizontal rock layering (~11 m bands) on steep faces.
  // Sedimentary banding is the single strongest distance cue for "rock" —
  // without it every steep face is a uniform clay sheet. Slight blue-grey
  // tint shift per band, stronger where the face is steeper.
  // s70: the bands ran at FULL strength over the snowy giants — the noon
  // eye-level crop showed every white face striped with wavy blue-grey
  // lines following the contours (topographic-map drapery). Real snowfields
  // bury strata: the bands die above the snowline (~172 m) and relax on
  // the lower steep rock that s46 was built for. A second, taller vertical
  // octave breaks the pure contour-following regularity on lower rock.
  float strat = vnRingL(t2, y2 / 11.0, 170.0, 1.0, 71.1)
              * (0.45 + 0.55 * vnRingL(t2 + 0.11, y2 / 34.0, 170.0, 1.0, 143.9));
  // s80: the giants' rock bodies (the big slate sheet under every snowline in
  // the s80 crops) got strata only at half strength — at ~70% haze nothing of
  // a 0.45 multiplier survives. Full strength BELOW the snow zone (real cliff
  // bands are at their boldest through valley haze); the 148-185 m snow-zone
  // kill above stays (s70 topo-map verdict).
  // s82: BOTH of these gates proved wrong for the giants — s82_gates2 shows
  // the smoothstep noise gate AND coverage dead on the giant bodies, and the
  // visible body is the 130-172 m strip (foothill front occludes the rest),
  // exactly where the melt + fade buried it. StratK is recomputed below,
  // after snowK exists, keyed to SNOW COVERAGE instead of an elevation guess.

  // s91 FACE OWNERSHIP (declared here, first use): the bake's face
  // dominance — 1 on authored planar faces, 0 on fluted cone surface.
  // Broad faces are normal-STABLE across dozens of pixels, so the
  // distance melts built for 1 px cone-tip aliasing must relax there.
  float faceOwn = smoothstep(0.55, 0.85, vFace);
  // Ragged snowline: absolute elevation + high-freq dither; steep faces shed.
  // s19 street A/B: 148 m put snow on HALF the giant bodies and the range
  // read as a white glacier/cloud bank. 208 m keeps snow to the giant tops
  // (p90+ of the 660-1150 band) — slate rock grounds the range into the plain.
  // s22: dither rescaled to ~48 m az x 45-95 m vertical cells (was 35 m az
  // columns x 6 m vertical rows = white paint splashes down the faces), and
  // amplitude 46 -> 16 m. Snowline drops with the s22 radial height cap
  // (giant tops ~257 m): snow occupies only the top band of each giant.
  // s46: dither melts out with distance — near views keep the ragged line,
  // aerial views get a smooth band instead of polka dots.
  float dn = vnRing(t2, y2 / 45.0, 110.0, 1.0, 47.9) * 0.6
           + vnRing(t2, y2 / 95.0, 230.0, 1.0, 83.3) * 0.4
  // s104 HEM RAGGEDNESS: the 45/95 m octaves leave the far snowline one
  // gentle wave (the aerial hem read as a smooth sweeping curve — the
  // "straight-line hat" edge). A ~20 m vertical octave adds the jagged
  // finger/rib rhythm real snowlines carry; it is 5-9 px at giant distance,
  // above the s64c aliasing floor, and keys as pure threshold dither.
           + (vnRing(t2 * 2.4 + 0.7, y2 / 20.0, 280.0, 1.0, 97.9) - 0.5) * 0.5;
  // s80: the full dither melt (1.0 - far) straightened every giant's
  // snowline into a perfect horizontal contour at range — the painted-band
  // read in the s80 crops (a 600 px dead-straight edge across the left
  // giant). The s46 polka-dot aliasing this melt targeted came from ~35 m az
  // x 6 m vert cells; these octaves are 45-95 m vertical, which is 10-20 px
  // even at giant distance and cannot alias — keep half the wander at range.
  // s81: the 22 m transition band read as a soft airbrushed gradient on the
  // front-lit giant (s81 crop) — real snowlines are crisp to their ragged
  // edge. Tighten to 14 m and keep more dither wander at range (melt 0.5 ->
  // 0.35, amp 24 -> 30): a hard but crooked line, never a straight contour.
  // s104: the s104 aerial still feathered the hem — the 14 m band is 12 px at
  // giant distance, and 65% dither retention left one gentle wave. Keep 85%
  // of the wander at range and tighten the transition to ~8 m there (near
  // views keep the accepted 14 m: the far tighten keys on the far term alone).
  float line = 172.0 + (dn - 0.5) * 30.0 * (1.0 - far * 0.15);
  float snowBand = mix(14.0, 8.0, far);
  // s64c SUMMIT TEETH FIX (root cause found by zooming 5x + term bisection):
  // the steep-shed gate aliased on distant narrow summits — the baked
  // per-vertex steepness flickers above/below the 0.62-0.40 threshold at
  // ~1px scale on a cone tip, spraying white/rock teeth over every peak
  // (three geometry-side "fixes" — apex calm, det calm, apex-halo calm —
  // never touched it because the TEETH WERE NOT GEOMETRY). The shed melts
  // with distance like every other fine gate; real distant horns carry
  // their snow to the tip anyway.
  float shed = smoothstep(0.62, 0.40, steep);
  // s91: the s64c full melt at range killed the only value contrast a noon
  // giant can carry — with every face snowed, all planes converge on the
  // same white and the satin read survives ANY geometry (s91c evidence).
  // Faces are broad and normal-stable: their steep walls keep shedding at
  // distance (dark gneiss through the s84 albedo), cone tips keep the
  // anti-alias melt.
  shed = mix(shed, 1.0, far * 0.85 * (1.0 - faceOwn * 0.9));
  float snowK = smoothstep(line, line + snowBand, y) * shed;
  // s73 PATCHY SNOW (the cardboard/satin verdict, fresh sweep): above the
  // line the snow still painted ONE continuous blanket — elevation-keyed
  // coverage with no spatial structure, so every cap was a smooth white
  // sheet and the giants read as cardboard cutouts from the city and bent
  // plastic up close. Real Himalayan faces hold snow in PATCHES: basins
  // and flutes white, ridges/spurs/couloir walls showing dark rock.
  // s74 CURTAIN FIX (term probes s74_termprobe: no_snowpatch cleans the
  // face, every other kill leaves the bands): s73's cells were VERTICAL BY
  // CONSTRUCTION (~55 m arc x 150 m vert, + 28 x 90) — every patch ran
  // apex-to-toe as a full-height drape, and where patchK cut snowK the DARK
  // rock albedo bled through mix(col, snowCol, snowK) in exactly those
  // bands. The satin-vs-curtain trap: coverage structure needs cells that
  // are ROUGHLY ISOTROPIC in arc x height, and the rock-through floor must
  // stay high (patches THIN the snow toward rock, never open to full slate).
  // Two octaves: ~42x42 m structure + ~165x90 m broad basin layout (cells
  // keyed on (t, y) scale arc with radius; at the giant band these are
  // near-square). Wider threshold transition — hard 0.28-0.74 gate drew
  // crisp band edges; 0.30-0.60 melts them.
  float snowPatch = vnRingL(t2 * 1.1 + 0.19, y2 / 42.0, 96.0, 1.0, 311.7) * 0.45
              + vnRingL(t2 * 0.55 + 0.44, y2 / 90.0, 48.0, 1.0, 331.3) * 0.55;
  float patchK = mix(0.55, 1.0, smoothstep(0.30, 0.60, snowPatch));
  // s91: the steep-thin also keeps working on faces at range (same
  // normal-stability argument as the shed above).
  patchK *= mix(1.0, 0.78, smoothstep(0.48, 0.72, steep) * (1.0 - far * 0.7 * (1.0 - faceOwn)));
  snowK *= patchK;
  // s82 STRATA RE-KEY (the "smooth-pale body" carry, term-isolated in
  // s82_gates/gates2/probe2): from every street camera the foothill front
  // occludes the giants below ~140 m, so the ONLY visible rock body is the
  // 130-172 m strip — precisely where the old absolute-elevation strata
  // gates (melt 148-185, strength fade 130->175) buried it, while the raw
  // smoothstep(0.52,0.80) noise gate also fires ~0 on the giant band's
  // (t,y) rows. Real cliff bands are at their BOLDEST right under the
  // snowline and die under continuous snow — so gate on snowK itself, not
  // on a guessed elevation. Threshold relaxes on the giant band (the 11 m
  // rows sampled there read empty at the 0.52 gate), strength holds at the
  // s80 full 0.9, and gains a noon boost: frontal noon light compresses ndl
  // contrast (s81b carry), so albedo structure must carry more at high sun;
  // low sun keeps structure on geometry lit/shade alone.
  float stratK = mix(smoothstep(0.52, 0.80, strat), smoothstep(0.40, 0.70, strat), giantBand)
               * steepGate
               * (1.0 - snowK * 0.85)
               // s91d FACE STRATA KILL (s91c aerial verdict): with faces now
               // owning ~30% of the giant band, the 11 m rows fired on the
               // planar faces as bold regular horizontal terracing (wedding-
               // cake bands, the s70 topo-map read again — at giant distance
               // the rows are ~15 px, no longer sub-pixel texture). A true
               // authored face carries ONE normal and no contour rows; keep
               // a 15% ghost so faces aren't sterile slabs.
               // s105: the 15% ghost is retired — the s91d "sterile slabs"
               // worry is answered by the face couloirs + rock-through now,
               // and at street-to-giant range the 11/34 m rows resolved as
               // the wavy contour terraces across the caps (s105 crop).
               * (1.0 - faceOwn);
  float noonK = mix(1.0, 1.30, smoothstep(0.45, 0.75, uSunDir.y));
  alb = mix(alb, alb * vec3(0.55, 0.60, 0.66), stratK * 0.9 * noonK);
  // s83 BUTTRESS SWATHS (the s82 carry: "further gains need either
  // broader-scale structure (buttress shading, 50-150 m) or less haze on the
  // giant band, not finer texture" — the 11 m strata rows are 2-3 px at
  // 600-800 m and subside under the mips). The bake now stores the winning
  // cone's spur-crest strength (aButt/vButt — the same per-flute triangle
  // wave that carves the gullies, so the swaths sit on REAL buttresses, the
  // s77 free-floating-blob lesson). Spur crests lift slightly warm (real
  // buttresses catch the sun); gully floors keep the s82 rockGully cold
  // shade — together they alternate at the flute spacing, which at the
  // giant band is exactly the 50-150 m the carry named. Giant-band only
  // (the accepted foothill front keeps its crisp carving read), dies under
  // continuous snow, distance-melted like rockGully.
  float buttK = smoothstep(0.08, 0.30, vButt) * giantBand
              * (1.0 - snowK * 0.85) * (1.0 - far * 0.3);
  alb = mix(alb, alb * vec3(1.22, 1.16, 1.08), buttK * 0.95 * azFade);
  // s84 BROAD GEOLOGIC BANDING (the satin carry's last lever — the s83
  // buttress verdict killed the 50-150 m scale as sub-perceptual through
  // the haze, and the haze cut + gully boost measured only +6-12% sd):
  // 120-180 m tone bands, the scale that survives both mip and ~60% haze
  // as broad patch structure. Giant-band rock only; dies under snow.
  float geoBand = vnRingL(t2, y2 / 180.0, 42.0, 1.0, 97.3) * 0.55
                + vnRingL(t2 * 0.5 + 0.3, y2 / 320.0, 21.0, 1.0, 53.1) * 0.45;
  // s84 verdict on the lost session's ±12% luminance bands: INVISIBLE. A/B
  // (tools/tmp/s84_ab: base vs ±32% chroma bands) measured sd 8 -> 8 — at
  // 70-85% giant-band haze, ±30% albedo moves the final pixel ~2-3 points.
  // What DID move pixels (s84fx8: sd 8 -> 13): DARKENING the giant-band rock
  // body itself. The noon light terms sum to ~4x ("lit rock > 1.5 raw",
  // s21), so the pale 0.37-0.44 'high' albedo renders near-white pre-haze
  // and rock, snow and hazeTint all converge — nothing can contrast against
  // white. Real high Himalaya rock is dark gneiss (~0.10 albedo); through
  // the haze it melts to exactly the mid-tone that carries banding. The
  // bands ride on it with warm/cool chroma (luminance-only bands die in
  // the grade; hue bands survive). Foothill band untouched (its crisp
  // carving read is the accepted front).
  alb = mix(alb, vec3(0.090, 0.096, 0.110), giantBand * 0.85);
  float geoB = mix(0.68, 1.32, smoothstep(0.30, 0.70, geoBand));
  alb *= mix(vec3(1.0), vec3(geoB * 1.06, geoB, geoB * 0.90), giantBand * (1.0 - snowK * 0.75) * azFade);
  // Rock ribs + couloirs stripe the snowfields. s64 REBUILD — the s46
  // version is what kept every giant cap a satin sheet from the street:
  // (a) the rib product field ran on ~18 m az cells then thresholded —
  // 700 m out those stripes subside under a few pixels and the (1-far*0.5)
  // fade killed what was left; (b) the steep gate 0.45-0.65 excluded the
  // giants' broad flutes. New field: WIDE cells (~27 m az x 110-170 m vert,
  // so a couloir stays >10 px at street-to-giant distance), thresholded
  // HARD (0.42-0.52 — crisp carved edges, not airbrush), barely distance-
  // faded, and gated on much gentler slopes. Deep couloirs read as cold
  // blue shadow bands sweeping down the white face — the single strongest
  // "real mountain" cue at distance.
  float rib = vnRingL(t2 * 2.6, y2 / 110.0, 160.0, 1.0, 5.3)
            * vnRingL(t2 * 2.6 + 0.17, y2 / 170.0, 160.0, 1.0, 1.7);
  // s64c: the steep gates under the rib fields melt with distance too —
  // sub-pixel steep flicker turned them into radiating white spikes with
  // dotted dark rows on the summits (5x zoom evidence).
  // s84 COULOIR GATE COLLAPSE (mask census tools/tmp/s84_mask, one seed):
  // m_couloir (couloir*snowK) rendered near-BLACK across the whole giant
  // band while m_rib (rib threshold alone) fired broadly and m_flute showed
  // the foothill band white but the giants near-zero — the baked vFlute
  // signal the final gate requires was calmed to ~0.38 by s78's giantK
  // corrugation calm (s80 restored only the STORE, the values stay small:
  // fade*amp*sel^2 on planar faces lands just under the 0.08-0.28 gate).
  // s78's design note says the shader stripes are SUPPOSED to carry the
  // giants — so on the giant band the gate relaxes (foothills keep the
  // full s77 anchoring) and the cores push to full strength: at 70-85%
  // haze only near-1.0 pre-haze terms survive (that is why the 0/1
  // thresholded m_rib read through the same haze its softened product
  // did not).
  float couloir = smoothstep(0.32, 0.46, rib) * (1.0 - far * 0.18)
                * mix(mix(smoothstep(0.28, 0.50, steep), 0.5, far * 0.6),
                      smoothstep(0.14, 0.30, steep), giantBand)
  // s77 FLUTE ANCHOR (term isolation in s77_iso: with every other term
  // killed the two dark arcs on the near giant's smooth crest face tracked
  // EXACTLY to this term — the rib product painted free-floating shadow
  // blobs where nothing is carved, and the eye reads them as smudges).
  // The bake now stores each vertex's gully depth (aFlute/vFlute, 0 on
  // smooth faces) — couloir shadow may only paint inside actual carved
  // gullies, which is what s64's "gated on the giants' broad flutes"
  // meant all along.
                * mix(smoothstep(0.08, 0.28, vFlute), smoothstep(0.03, 0.08, vFlute), giantBand);
  // s90 COULOIR INTERMITTENCE (s90a verdict: after the wrap mute the caps'
  // drips are the snowShadow couloir/gullyShade bands — every surviving
  // gully shaded full-height at the same gate-saturated width reads as a
  // parallel drip family). Real gully systems are intermittent: a couloir
  // deepens over one stretch then fades over the next. A broad irregular
  // course gate (t, y cells ~120-240 m — WIDE enough to survive haze,
  // the s84 lesson) varies each band's intensity along its run; strength
  // also keys to the gully's true stored depth so bands stop reading equal.
  float gCourse = vnRingL(t2 * 1.3 + 0.21, y2 / 240.0, 34.0, 1.0, 617.7);
  float gDepth = smoothstep(0.10, 0.30, vFlute);
  couloir *= mix(1.0, (0.30 + 0.70 * smoothstep(0.30, 0.62, gCourse))
                        * mix(0.55, 1.20, gDepth), giantBand);
  couloir = min(couloir * mix(1.0, 3.0, giantBand), 1.0);
  // s105 FACE COULOIRS (measured root cause, tools/s105_mask.mjs): the
  // s91-authored planar faces own the giants' upper bodies and carry
  // vFlute = 0 over their ENTIRE visible area (mask census: the giant renders
  // solid black in vFlute*4). Every flute-anchored shade term — couloir,
  // gullyShade, buttress — is therefore structurally dead exactly where the
  // satin-cap verdict lives, and s80's "front-lit giants are carried by
  // their gully system" is vacuous on faces that have no gullies. Real
  // front-lit Himalayan faces read through their COULOIR SYSTEM anyway:
  // intermittent cold-shadow ribbons sweeping down the snow, and dark gneiss
  // ribs crossing it. Paint them from a dedicated warped ribbon field on the
  // giant band (the flute anchor stays for the foothills, where carving
  // exists and the s77 free-floating-blob lesson applies). The s90 parallel-
  // drip trap is designed against, not inherited: the columns MEANDER in
  // azimuth as they descend (fw warp — straight vertical columns were the
  // first verdict's failure) and HARD-DROPOUT along the run (70 m course
  // cells — the first cut's broad 240 m gCourse left every ribbon the same
  // strength over its whole height, which is what made them read as drips).
  // Warp magnitude: 0.00006 t-units = ~0.26 m of arc per m of descent at
  // r 700 (~15 deg slant). The first cut used 0.0009 = ~4 m/m (~76 deg) and
  // the ribbons rendered as near-horizontal streaks (s105 crop 2).
  float fw = t2 + y2 * 0.00006;
  // Ribbon cells ~21 m az (fw*1.5 x fu 140 -> 210 columns, ~19 px at 700 m)
  // x 120/190 m long — elongated down-slope, the shape a couloir actually
  // holds in projection.
  float frib = vnRingL(fw * 1.5, y2 / 120.0, 140.0, 1.0, 9.7)
             * vnRingL(fw * 1.5 + 0.23, y2 / 190.0, 140.0, 1.0, 33.1);
  float fCourse = vnRingL(fw * 1.4 + 0.4, y2 / 70.0, 40.0, 1.0, 717.7);
  float faceCouloir = smoothstep(0.26, 0.38, frib)
                    * smoothstep(0.22, 0.50, fCourse)
                    * (1.0 - far * 0.18);
  float couloirTot = max(couloir, faceCouloir * giantBand);
  // s106 HIGH-CAM RAY MELT: the snow-side twin of the rockRib melt —
  // faceCouloir rides the same radial-elongated frib field and is why the
  // ring-aerial rays survived the rock-side kills (s106i mask: rockRib ~0,
  // rays unchanged). One melt for the whole shade family.
  couloirTot *= mix(1.0, 0.15, 1.0 - hbK);
  // s64 WIND-SCOUR: irregular patches where the cap thins to bare rock
  // (steep-biased, hard thresholded). Without any rock through the snow the
  // cap is one continuous white blanket — the "pasted cardboard" read.
  // s64b: wider coverage (the first pass showed almost none — the gates
  // stacked to near zero on the giants' broad flanks).
  float scour = vnRingL(t2 * 3.1 + y2 * 0.0011, y2 / 80.0, 190.0, 1.0, 271.3);
  float scourK = smoothstep(0.55, 0.70, scour)
               * mix(smoothstep(0.16, 0.40, steep), 0.55, far * 0.6)
               * smoothstep(0.30, 0.70, snowK);

  // s46 ROCK RELIEF: per-pixel normal perturbation from detH. The lighting
  // that separated lit/shade faces ran on the BAKED normal, which is smooth
  // above 10 m — the relief carried no per-facet sun. Gate: steep faces
  // only, faded with distance (haze-melted giants must stay smooth), calmed
  // on snowfields (snow is smooth; ribs there read as drips).
  // s64c: the residual 0.15 detGate on far snow is exactly the dotted dark
  // rows in the 5x summit zoom — detH's 13/6 m cells are 2-4 px at giant
  // distance and the bilinear lattice aliases into dot trails. The 13/6 m
  // band must be FULLY dead on distant/snow surfaces (near rock keeps it).
  // s70: the 0.96 kill left a ~28% detGate residual at STREET-to-giant
  // distance, where snowK plateaus ~0.75 (shed melt + partial far) — the
  // 13/6 m detH lattice then aliased into wavy contour bands across the
  // white faces (s70 noon eye crop; the flat-white probe proved the bands
  // were this term, not strata and not baked grain). Snow buries detH HARD
  // as it appears.
  float detGate = steep * (1.0 - far2 * 0.78) * (1.0 - smoothstep(0.30, 0.65, snowK));
  // s47: gentle ground gets relief too — the valley floor and toe aprons
  // were mathematically flat sheets (detGate was steep-only; the s46
  // carried "smooth apron" verdict). Field terraces catch the sun.
  detGate = max(detGate, max(plainK * 0.30, terraceK * 0.35) * (1.0 - far * 0.7));
  // s47b APRON BAND: the closeup verdict survived s47 because the toe
  // aprons sit ABOVE the paddy plain (y ~14-150, gentle) — plainK is zero
  // there and the steep gate never fires, so the whole mid apron stayed a
  // poured-clay sheet (mtn_closeup_n, south drape). Gentle mid-low ground
  // now gets the same relief, faded out on the giants' high shoulders.
  float gentleK = (1.0 - smoothstep(0.26, 0.48, steep))
                * smoothstep(9.0, 22.0, y)
                * (1.0 - smoothstep(150.0, 260.0, y))
                * 0.55 * (1.0 - far2 * 0.55);
  detGate = max(detGate, gentleK);
  if (detGate > 0.02) {
    float rad = max(length(vWorld.xz), 320.0);
    float em = 0.9;                        // gradient sample step, metres
    float et = em / (TAU * rad);           // matching step in azimuth turns
    float h0 = detH(t2, y2 / 13.0);
    float gx = detH(t2 + et, y2 / 13.0) - h0;          // per em along tangent
    float gy = detH(t2, (y2 + em) / 13.0) - h0;        // per em vertically
    vec3 T = vec3(cos(az), 0.0, -sin(az));             // +tangent dir
    n = normalize(n - detGate * 1.15 * ((gx / em) * T + (gy / em) * vec3(0.0, 1.0, 0.0)));
  }

  // s73 SNOW GRAIN apply: same gradient trick as detH relief, gated by the
  // PATCHY snow coverage (bare rock keeps detH), faded with far2 so aerial
  // crawl stays dead. The lighting wrap below runs on this n — texture now
  // reaches the caps.
  float snowGate = snowK * (1.0 - far2 * 0.55);
  if (snowGate > 0.02) {
    float rad2 = max(length(vWorld.xz), 320.0);
    float em2 = 2.5;
    float et2 = em2 / (TAU * rad2);
    float s0 = snowN(t2, y2 / 26.0);
    float sx2 = snowN(t2 + et2, y2 / 26.0) - s0;
    float sy2 = snowN(t2, (y2 + em2) / 26.0) - s0;
    vec3 T2 = vec3(cos(az), 0.0, -sin(az));
    n = normalize(n - snowGate * 1.25 * ((sx2 / em2) * T2 + (sy2 / em2) * vec3(0.0, 1.0, 0.0)));
  }

  // s73 REAL TEXTURE SAMPLE — the step change ten noise rebuilds could not
  // give: photographic grain. Every procedural octave plateaued at satin
  // cloth because value noise reads as math and the baked normal grid
  // lowpasses all sub-10 m detail; a real cliff photo carries fracture
  // lines, sediment pockets and lichen stains at every scale, and hardware
  // mipmaps handle the distance falloff for free. u spans the full ring
  // (620 integer repeats — seamless at the az wrap), v is world metres.
  // Rock: all steep/non-snow faces. Snow: replaces the flat cap tone with
  // snow_02's blue-shadowed grain. Both fade with the far gate so the aerial ring
  // stays haze-smooth; the texture multiplies the existing albedo so all
  // macro terms (strata, scour, patch snow) survive on top.
  // v1 lesson: cliff_side's fine strata at 6.4 m/tile aliased into a
  // rust-brown corduroy over every face including the gentle apron. rock_06
  // (grey fractured, no regular banding) at 16 m/tile, and the gate now
  // demands genuinely steep faces — the green apron keeps its procedural
  // albedo.
  vec2 tuv = vec2(t2 * 620.0, y / 16.0);
  vec3 Tg = vec3(cos(az), 0.0, -sin(az));
  // s74: far fade -> HARD distance gate. rock_06 at the giant band is
  // 7 mm/texel; the mipped residual was a dense grey SPECKLE CARPET on the
  // giants' lower faces (s74v_mtn_closeup), and the old far-fades never
  // reached zero there (the giants are 400 m+ out from EVERY reachable
  // camera, so far plateaus below 1). Grain lives inside ~300 m; gone by
  // ~520 m where the foothill front's own facets take over.
  float rockTexK = smoothstep(0.30, 0.55, steep) * (1.0 - smoothstep(0.35, 0.75, snowK))
                 * (1.0 - smoothstep(300.0, 520.0, dist));
  // s75 TINT REMOVED (root cause, s75 term kills): the rock_06 DIFFUSE tint
  // was the dark scrawl/smudge stain on every foothill face in every view —
  // at 16 m/tile it mips into mud marks well inside its old gates, and its
  // usable window (inside ~120 m) is unreachable: no gameplay camera gets
  // within 300 m of these faces. Killed outright; the fracture NORMALS stay
  // (lighting-only, no stain possible) with the same distance gate.
  if (rockTexK > 0.02) {
    vec3 rn = texture2D(uRockNor, tuv).xyz * 2.0 - 1.0;
    n = normalize(n + rockTexK * 0.5 * (rn.x * Tg + rn.y * vec3(0.0, 1.0, 0.0)));
  }
  // s74: far fade 0.45 -> 0.25 — with baked det buried under the snow
  // (terrace fix) the photographic grain is the only surface interest the
  // caps have at city distance; melting 45% of it off left them satin.
  // s99 SPECKLE FIX: the old far fade PLATEAUS below 1 on the giants (they
  // sit 400 m+ from every reachable camera), so snow_02 kept sampling at
  // ~1.6 cm/texel against ~0.6 m pixels — its dot motif point-sampled into
  // a regular moire CARPET on every cap (the "TV static" verdict, s99zoom
  // kills: ?killfield=snowtex cleans the face; snown/sasn/det do not — the
  // carrier is the diffuse, not any normal family). Same hard gate the rock
  // side got in s74: grain lives inside ~250 m, gone by ~420 m. At city
  // distance the caps' surface interest is carried by the procedural
  // terraces + couloir/gully shade (s75-s90 stack) — the kill frame shows
  // they hold the read without the grain.
  float snowTexK = snowK * (1.0 - far * 0.25) * (1.0 - smoothstep(250.0, 420.0, dist));

  // Lighting from the REAL normal: wrap diffuse keeps the anti-sun flanks
  // readable; sun term strengthened (0.10 + 1.45 wrap) so lit faces vs shade
  // faces SEPARATE — the street A/B had both converging on the sky's pale
  // tone and the range read as a cloud sheet.
  float ndl = dot(n, uSunDir);
  // s46: wrap tightened 0.38 -> 0.28 and sun 1.30 -> 1.50 — the soft wrap
  // was flattening lit/shade faces toward each other, which is half of why
  // the flanks read as one smooth sheet regardless of the geometry carve.
  float wrap = clamp((ndl + 0.28) / 1.28, 0.0, 1.0);
  // s48 DRAPERY FIX: lit/shade alternation between adjacent flutes is what
  // turned the corrugation into drapery folds at distance. Aerial perspective
  // compresses exactly this: beyond ~200 m the lit/shade gap slides toward a
  // common midtone (near flanks keep full contrast — the s18 lesson: shadows
  // must read as shadows close-in).
  // s73: compression 0.42 -> 0.26 — it flattened ALL broad form in the
  // 450-800 m band (the closeup read watercolor cloth no matter what the
  // normals carried). High-frequency fold suppression moves to the relief
  // amplitude fades instead.
  // s80: 0.26 -> 0.12 for the ROCK side — with the giants sitting at ~70%
  // haze (s76/s77 accepted), only the strongest pre-haze contrast survives,
  // and the s73 measurement made 0.26 already flatten broad face form in
  // the 450-800 m band. The high-frequency fold suppression this compression
  // once carried lives in the relief amplitude fades; the silk-curtain
  // verdicts (s48) came from flute ALIGNMENT, fixed per-flute in s78.
  wrap = mix(wrap, 0.52, far2 * 0.12);
  // s90 NOON CORRUGATION MUTE (s90_iso/iso2 root cause: the aerial-noon
  // "vertical drip streaks" are the BAKED flute corrugation shaded by the
  // wrap — every shader band kill left the drape intact). At high sun on
  // the giant band the lit/shade spread of the small corrugation normals is
  // the wax-drip read; compress wrap contrast toward a midtone pivot and
  // compensate the mean with a flat sun boost, so the face keeps its
  // brightness while the parallel folds lose ~60% of their shading swing.
  // Gated by uSunDir.y: morning/golden/dusk (the accepted low-sun looks)
  // keep the crisp wrap — there the macro lit/shade boundary is the look.
  // s91: the mute exists to kill FLUTE-fold swing — authored faces carry
  // real macro face boundaries (one constant normal per face, arête edges)
  // and are exactly what noon lighting should separate, so the mute relaxes
  // where a face owns the surface (faceOwn, declared at the snowline).
  float noonFlat = giantBand * smoothstep(0.55, 0.85, uSunDir.y) * (1.0 - faceOwn);
  wrap = mix(wrap, 0.62 + (wrap - 0.62) * 0.25, noonFlat);
  // ambient rises with elevation: high massifs sit in open skylight (the
  // analytic pass carried a dayClear screen lift for the same reason — here
  // the real geometry lets it be a light term)
  float skyLift = smoothstep(70.0, 210.0, y) * 0.30;
  vec3 col = alb * (uAmbCol * (0.55 + 0.42 * n.y + skyLift) + uSunCol * (0.08 + 1.50 * wrap + 0.30 * noonFlat));
  vec3 cap = vec3(0.957, 0.965, 0.973);
  // s73 snow texture: real snow grain (blue shadows, wind texture) instead
  // of the flat tone — this is what replaces the "satin cap" read.
  if (snowTexK > 0.02) {
    cap *= mix(vec3(1.0), texture2D(uSnowDiff, tuv).rgb * 1.85, snowTexK);
    vec3 sn = texture2D(uSnowNor, tuv).xyz * 2.0 - 1.0;
    n = normalize(n + snowTexK * 0.9 * (sn.x * Tg + sn.y * vec3(0.0, 1.0, 0.0)));
  }
  // Snow shade is NOT white: sky-fill term drops with the normal so shaded
  // snowfields read pale blue-grey against lit caps (A/B: uniform snow shade
  // read as one flat white bank).
  // s80 CRISP FACES (the satin-meringue verdict, s80 crops + pixel probes):
  // snow reused the rock wrap (0.28 offset, then midtone-compressed by far2,
  // then 55% un-compressed) — net result ~20% post-tonemap difference
  // between a giant's sunward and anti-sun flanks at noon, so every cap
  // read as ONE poured sheet regardless of orientation. Real snow holds the
  // crispest directional contrast of any surface (albedo extreme, no micro
  // relief to catch ambient): give snow its own TIGHT wrap. Lit/shade flank
  // ratio goes ~1.2 -> ~1.9 post-tonemap, which is what draws the face
  // boundary on every real Himalayan giant. Ambient fill untouched so shade
  // faces stay pale blue, never black.
  float wrapS = clamp((ndl + 0.10) / 1.10, 0.0, 1.0);
  // s90: same corrugation mute for the snow's tight wrap — at noon aerial
  // the crisp snow wrap is what turned the surviving flute normals into
  // white-on-white drips. Mean-compensated in the snowCol sun term below.
  wrapS = mix(wrapS, 0.60 + (wrapS - 0.60) * 0.25, noonFlat);
  // s104 SNOW HEADROOM (the s103 "straight-line snowcap hat" carry, measured):
  // noon lit snow summed ~2.6-3.0 linear and ACES pinned EVERY wrap/couloir
  // variation to 1.0 — the s104 aerial measured 43.8% of the cap fully
  // clipped (255,255,255), so the designed 1.9 lit/shade flank ratio and the
  // couloir/gully shade families never survive tonemap: each cap reads as one
  // satin white hat. Real sunlit snow holds 230-245 sRGB against 150-190
  // blue-grey shade; that headroom is what lets face boundaries exist.
  // Compress ONLY the sun term, high-sun gated (the golden alpenglow caps —
  // measured 0% clip, accepted read — keep their full key). The ambient/shade
  // side is untouched, so shade snow stays where it was and the contrast
  // ratio rises.
  float snowHead = mix(1.0, 0.72, smoothstep(0.50, 0.80, uSunDir.y));
  vec3 snowCol = cap * (uAmbCol * (0.52 + 0.38 * n.y) + uSunCol * snowHead * (0.15 + 1.45 * wrapS + 0.28 * noonFlat));
  // s64 couloir shadow: not a tint of the lit colour — a separate ambient-
  // only cold-blue shade so the bands read as DEEP shadow, which is what
  // makes the stripe system carve instead of stain.
  vec3 snowShadow = cap * uAmbCol * (0.40 + 0.28 * n.y) * vec3(0.42, 0.50, 0.70);
  snowCol = mix(snowCol, snowShadow, snowK * couloirTot * 0.95);
  // s80 BROAD GULLY SHADE (front-lit giants, s80c crop): with the sun behind
  // the camera, face-direction contrast vanishes on BOTH flanks and the cap
  // read reverts to satin — front-lit real peaks are carried by their gully
  // system casting cold shade. The couloir rib product above fires on only
  // a few % of the face (product of two noises over 0.32); the restored
  // vFlute now tracks EVERY carved gully, so shade them broadly at half
  // strength. Meander is per-flute since s78, so the bands no longer bend
  // in phase; wide smoothstep keeps them soft ravines, not drapery folds.
  // s84: same vFlute gate collapse as the couloir term above — the broad
  // gully shade was equally dead on the giants. Relaxed + boosted there,
  // foothills keep the anchored gate.
  float gullyShade = min(mix(smoothstep(0.06, 0.32, vFlute), smoothstep(0.03, 0.08, vFlute), giantBand)
                       * mix(1.0, 1.8, giantBand), 1.0) * (1.0 - far * 0.3);
  // s90: same intermittence + depth keying as the couloir (shared gCourse/
  // gDepth fields — the two shade systems must come and go TOGETHER or the
  // cap shows two disjoint drip families).
  gullyShade *= mix(1.0, (0.30 + 0.70 * smoothstep(0.30, 0.62, gCourse))
                       * mix(0.55, 1.20, gDepth), giantBand);
  // s106 HIGH-CAM RAY MELT (see hbK above).
  gullyShade *= mix(1.0, 0.15, 1.0 - hbK);
  snowCol = mix(snowCol, snowShadow, snowK * gullyShade * 0.80);
  // Bare rock in the deepest cuts and the scoured patches: snow must BREAK
  // somewhere, or the whole cap reads as one continuous white sheet.
  vec3 snowRock = alb * (uAmbCol * (0.60 + 0.30 * n.y) + uSunCol * (0.08 + 1.20 * wrapS));
  float rockThrough = max(smoothstep(0.46, 0.58, rib) * smoothstep(0.42, 0.62, steep) * 0.75, scourK * 0.85);
  // s70: the breaks ran at full strength at street-to-giant range, where
  // their thresholded product field is a few px wide — it aliased into
  // nested wavy contour squiggles across the white faces (s70 noon eye
  // crop; term-level probes: no_snow AND no_rockthrough clean the face,
  // no_couloir doesn't). Real distant snow shows couloirs, not rock
  // breaks — melt the breaks with distance; near snow keeps them.
  // s105: melt completes at 300 m (was 250-450). The near giant's cap sits
  // at 300-450 m from every street camera, where the old ramp kept 50-0% of
  // the rib/scour product live — and the s105 term census (killfield=rockthr
  // cleans the face; mask = snowK*rockThrough IS the banding) proved that
  // residual is exactly the wavy horizontal terrace bands across the caps.
  // The s70 few-px aliasing rationale held at 450+, but the field terraces
  // long before it aliases. Intentional rock structure lives in the
  // faceCouloir-core addition below.
  rockThrough *= 1.0 - smoothstep(200.0, 300.0, dist);
  // s105 FACE ROCK-THROUGH: the m_snowk census shows snowK = 1 across the
  // whole cap above the hem — one continuous blanket, the pasted-cardboard
  // half of the satin verdict. The s70 distance melt kills the breaks by
  // 450 m, exactly where the giants sit from every street camera; but at
  // that range the breaks are ~14-20 px wide (rib cells 27 m az), far above
  // the s70 few-px aliasing that motivated the melt. Open the ribs as dark
  // gneiss crossings on the giant band, melting out only past ~700 m
  // (aerial keeps the accepted smooth caps).
  rockThrough = max(rockThrough, smoothstep(0.55, 0.85, faceCouloir) * giantBand
                  * (1.0 - smoothstep(450.0, 700.0, dist)));
  // s106 HIGH-CAM RAY MELT (see hbK above): the gneiss cores ride the same
  // radial ribbon field.
  rockThrough *= mix(1.0, 0.15, 1.0 - hbK);
  snowCol = mix(snowCol, snowRock, snowK * rockThrough);
  col = mix(col, snowCol, snowK);
  // s82 ROCK GULLY SHADE (the gameplay-camera half of the "smooth-pale body"
  // carry; s82_ab measured the strip's sd ~13 both before AND after the
  // strata re-key — banding alone survives ~70% haze as texture, not form):
  // the snow side got its broad gully shade in s80, bare rock kept none —
  // and at noon every baked normal on a front-lit face points at the sun
  // (wrap ~1), so a carved gully reads exactly as flat as the spur beside
  // it. Same vFlute anchor as the s80 snow term (only real carved gullies
  // shade), ambient-only cold shade so it reads as ravine depth, not stain;
  // dies under snow (the snow term takes over there).
  // s85 GATE RE-KEY: the front's baked vFlute measures 0.12 +- 0.075
  // (m_vflute census), so the 0.10-0.30 gate fired at ~3% strength almost
  // everywhere on it — soft partial pleats, the cloth read. On the front
  // band (r 400-600, below the giants) the gate re-keys to that real
  // distribution with a HARD transition (crisp ravines, s84 lesson: only
  // near-1.0 pre-haze terms survive), strength up 0.70 -> 0.85; giants keep
  // the accepted gate. Spur crests (near-zero vFlute) lift warm — chroma
  // alternation survives the grade where luminance dies.
  float frontK = (1.0 - giantBand) * smoothstep(400.0, 470.0, rBand);
  float rockGully = mix(smoothstep(0.10, 0.30, vFlute), smoothstep(0.13, 0.19, vFlute), frontK)
                  * mix(1.0 - far * 0.3, 1.0, giantBand);
  // s106 HIGH-CAM RAY MELT (see the hbK definition above).
  rockGully *= mix(1.0, 0.35, 1.0 - hbK);
  // s90: the rock side of the same intermittence (bare-rock gully shade on
  // the giants' slate bodies — third drip family if left uniform).
  rockGully *= mix(1.0, (0.30 + 0.70 * smoothstep(0.30, 0.62, gCourse))
                      * mix(0.55, 1.20, gDepth), giantBand);
  col = mix(col, col * vec3(0.58, 0.64, 0.80), rockGully * (1.0 - snowK) * mix(0.85, 0.95, giantBand));
  // s84 ROCK RIB SHADE (the snow-side couloir has a rock-side twin now):
  // m_snowk (s84 census) showed the street-facing giant flanks are mostly
  // ROCK (snowK≈0 — only the caps hold snow), so snow-only striping could
  // never structure them. The same hard-thresholded rib field, painted as
  // an ambient-only cold shade on bare rock, giant-band gated. Strength
  // keyed to survive 70-85% haze (the s84 lesson: only near-1.0 pre-haze
  // contrast reads at street-to-giant range).
  // s105: the rock side rides the SAME warped ribbon field as the snow side
  // (one carved system, not two disjoint stripe families); threshold lowered
  // so the body gets wide ravines, not slivers; strength up from the s84
  // 0.35 floor — with the band re-ramp the near giant's body sits at
  // giantBand ~1 and the old floor left it the flattest surface in the frame
  // (s105 base crop: smooth slate gradient, no interior).
  float rockRib = min(smoothstep(0.26, 0.40, frib) * mix(1.0, 2.2, giantBand), 1.0)
                * (1.0 - snowK) * (1.0 - far * 0.15);
  // s106 HIGH-CAM RAY MELT (the s101(b) ring-aerial radial-ray carry, root
  // cause measured with gate-field masks, tools/s106g_m_rockrib): the frib
  // ribbons elongate RADIALLY (20 m az x 120 m r cells) — correct as ravines
  // on a street cam's side-on view of the giants, but any high camera sits
  // close enough to the band (azFade ~1 at 300-400 m, where street cams see
  // azFade ~0) that the whole ribbon system projects as a fan of god-rays
  // converging at the city. Same failure family as s101's painted drainage
  // rays, one band higher. melt keyed on hbK (camera height: 1 street, 0
  // high) — a hair of texture stays so the body isn't dead flat from drones.
  rockRib *= mix(1.0, 0.15, 1.0 - hbK);
  // s107 CURTAIN FIX (tools/s107_mask census at the street mountain pose):
  // the s84 0.50 strength floor paints the band BELOW the giants (r < 540,
  // giantBand 0) — and azFade only survives inside 560 m of the camera, so
  // from every street camera the floor's entire visible output is regular
  // light/dark CURTAINS down the 280-560 m foothill front (kill census:
  // rockrib0 metric 1.27 -> 0.90 and the stripes gone; pat/rockGully/sun
  // kills move nothing there). The giants themselves sit past azFade's
  // 560 m wall from street cams, so the floor bought them nothing at street
  // range; their ravines (s105) live at giantBand ~1, inside 560 m. Re-key
  // the floor to the giant band: giants byte-similar, foothill front clean
  // (its ravine system is rockGully's vFlute anchoring, untouched).
  col = mix(col, col * vec3(0.50, 0.57, 0.78), rockRib * mix(0.0, 0.95, giantBand) * azFade);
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
  // s46 v3: 0.75 -> 0.5 — the broad soft blobs resolved as dark smudge
  // stains over the smoothed midband (v2 north/west verdict).
  col *= mix(1.0, 0.84 + pat * 0.30, 0.5 * azFade * mix(1.0, 0.35, 1.0 - hbK));

  // Alpenglow on the sun-side flanks at low sun (kept).
  float flank = clamp(0.5 + 0.5 * cos(az - sunAz), 0.0, 1.0);
  vec3 duskMult = mix(vec3(0.60, 0.55, 0.85), vec3(1.35, 1.00, 0.82), flank);
  col *= mix(vec3(1.0), duskMult, uGlowK * (0.55 + 0.30 * clamp(y / 200.0, 0.0, 1.0)));

  // s49 low-sun key, shared by the backlit shadow lift below and the
  // golden-hour haze regime further down. Peaks as the sun grazes the rim,
  // dies with uDayK at night (dayClear switches off above sun 0.15-0.55).
  float lowSun = smoothstep(0.45, 0.08, uSunDir.y) * uDayK;
  // s83: the game's "Golden hour" label band (time ~0.70) sits at sun ~25 deg
  // (sy 0.43) — ABOVE this shader's low-sun regime, so every warm key built on
  // lowSun was inert there (warmLean ~neutral, tint stayed fog-blue) and the
  // giants read grey-pale inside a gold street (west2: tint owned 65% of the
  // verdict). goldenK covers the whole label band and stays 1 through true
  // sunset, where lowSun takes over. Noon (sy 0.96) = 0, night gated by uDayK.
  float goldenK = smoothstep(0.60, 0.25, uSunDir.y) * uDayK;

  // s49 BACKLIT SHADOW LIFT: ambI*alb*nightK crushes the anti-sun flanks to
  // ~0.06-0.11 raw at low sun — below the visual floor, so every shading cue
  // dies and the foothill band reads as one flat cutout shape (s49
  // golden_west). A low-sun-gated gamma lift pulls the wrap/shading
  // variation back above that floor (0.06 -> ~0.14) without touching noon,
  // where dayClear contrast is already correct.
  col = mix(col, pow(col, vec3(0.68)), lowSun * 0.85);

  // Aerial perspective from REAL distance: near foothills stay crisp, far
  // giants melt into the horizon tone. The distance term starts at the
  // city edge (~230 m) — the s19 first bake ran 1-exp(-d/520) from the
  // camera and washed the ENTIRE range into the sky tone (fog soup, no
  // silhouette anywhere). (dist computed early for the snow-dither fade.)
  float hz = 1.0 - exp(-dist * uHazeK);
  // s46 v3: haze K rises with range. The uniform was tuned so the 700-900 m
  // giants melt correctly — but the same K washed the 450-600 m foothill
  // band 45-90% toward the flat haze tone, erasing every shading cue and
  // leaving a pale sagging drape. Near-band relief must stay readable.
  // Gated by uHazeBase so high cameras (anchor 0) keep the full-haze plain
  // that hides the ground-disc seam.
  // (hbK itself is defined earlier — s106 moved it up above the rockGully /
  // rockRib block so the high-cam ray melts can key on it.)
  // s84 SATIN GIANTS (the s82/s83 carry, judged again in s84_noon_street):
  // the far cap rose to 1.0 — the giants sat at full haze and every body
  // term died under it. The lost session's cap at 0.85 measured NO visible
  // change (s84_ab: identical frames); s84fz proved the region sits at
  // ~85%+ haze where only the largest pre-haze swings survive, so the cap
  // goes to 0.68. The plain below keeps its own melt (the y-melt at y~0 is
  // 1.32 — the ground-disc seam stays hidden; the plain is untouched by
  // this term in every A/B frame).
  float bandK = 0.50 + 0.18 * smoothstep(540.0, 800.0, rBand);
  hz *= mix(1.0, bandK, hbK);
  // Valley haze hugs the base (1.32) and thins toward the peaks (0.72) —
  // the range must RISE OUT of the plain, not float on it (street A/B: a
  // uniform haze factor left white masses sitting on the horizon line).
  // s101: the 1.32 base boost is a grazing-sightline number (a street cam's
  // ray to the plain skims metres of dust); a high cam's ray to the floor
  // crosses the dust layer once. Relax it for downward views or the plain
  // stays buried under the boost from every aerial (the s101t_140 blue sea).
  hz *= mix(1.32 - 0.78 * clamp(y / 260.0, 0.0, 1.0), 1.0, plainAir);
  // s47b FOG PARITY: the exp haze saturates FASTER than scene fog, so from
  // a high camera the ridge plain hit ~85-100% haze while the Lambert base
  // plane beside it sat at 43% fogged warm tan — a crisp bright DISC whose
  // edge was exactly the colour-convergence line (s47b aerial verdict; the
  // "ocean" was this plus a blue fog colour). Above the city the ridge haze
  // swaps to the scene fog's own linear factor (uFogNear/uFogFar are fed
  // from applyFog, the one source of truth), so ridge and ground converge
  // at the same rate to the same colour and no boundary can exist.
  float fogF = clamp((dist - uFogNear) / max(uFogFar - uFogNear, 1.0), 0.0, 1.0);
  hz = mix(fogF, hz, hbK);
  // s22 DIRECTIONAL FLIP: the s17 term THINNED haze looking toward the sun,
  // which rendered the sun-side headings (glance_ne) as dark crisp slate
  // walls — backwards physics. Forward-scatter (looking toward the sun)
  // is where airborne haze BRIGHTENS: sun-side headings now melt toward
  // the pale horizon tone, anti-sun headings keep their crispness.
  float dayClear = smoothstep(0.15, 0.55, uSunDir.y);
  // s49 GOLDEN-HOUR AIRLIGHT: dayClear dies below sun ~0.2 elevation, so at
  // low sun every directional haze term switched OFF and the backlit flanks
  // rendered as near-black paper cutouts (s49 golden_west verdict: one flat
  // 15-RGB shape, no texture, no lift, full frame width). Backwards physics —
  // low sun is when dust forward-scatters HARDEST. lowSun (defined above the
  // alpenglow block) peaks as the sun grazes the rim, dies with uDayK.
  float airK = max(dayClear, lowSun);
  hz *= mix(1.0, 1.0 + airK * (0.55 + 0.30 * lowSun) * flank * uDayK, hbK);
  // Sun-side melt tint leans warm (the dust band the dome paints at the
  // horizon carries the same warmth). At low sun the lean goes full amber —
  // the melt tone has to match the FOG_SUNSET veil the ground beside it wears.
  vec3 warmLean = mix(vec3(1.06, 1.0, 0.88), vec3(1.30, 0.94, 0.66), max(lowSun, goldenK));
  vec3 hazeTint = mix(uHazeColor, uHazeColor * warmLean, flank * airK * uDayK);
  // Anti-sun headings: real aerial perspective goes BLUE (s21).
  // s48 DARK-WALL FIX: the east-heading midband read as one dark slate wall —
  // anti-sun flanks get grazing sun only, sit on ~0.4-0.7 albedo x low light,
  // and the s22 flip deliberately kept them crisp. A shadowed valley wall in
  // hazy air is BLUE-GREY and pale, not slate: the blue tint doubles and the
  // haze factor itself gains a mild anti-sun lift. Day-gated: at low sun the
  // anti-sun airlight is warm dust, not blue — see the lowSun lift below.
  // s101: this blue was calibrated on mountain WALLS seen from street cams.
  // From any camera above the floor it painted the whole valley PLAIN
  // slate-blue — the "blue sea" half of the aerial carry (the plain sits
  // anti-sun from half the headings and carries y<25, so it wore the tint at
  // 0.8+ strength). Downward views of the floor keep the dust tint.
  hazeTint = mix(hazeTint, vec3(0.47, 0.60, 0.76), (1.0 - flank) * dayClear * uDayK * 0.9 * (1.0 - goldenK) * (1.0 - plainAir));
  // s49: golden-hour anti-sun lift, stronger than the noon one — at sunset
  // the whole air volume between camera and ridge glows, not just the
  // sun-side line of sight.
  hz *= mix(1.0, 1.0 + dayClear * 0.35 * (1.0 - flank) * uDayK + lowSun * 0.85 * (1.0 - flank) * uDayK, hbK);
  // s47b: the tints break colour parity with the fogged Lambert ground, so
  // they fade out with hbK — the aerial plain melts to EXACT fog colour.
  hazeTint = mix(uHazeColor, hazeTint, hbK);
  // s78 RIM PARITY: hbK is a CAMERA-HEIGHT gate — from a high camera it
  // leaves ~17% of the directional tint in the fully-hazed tone, so the
  // plain's rim never lands on the uHazeColor the dome paints at the
  // horizon. Same uniforms, different pixels -> a straight value/hue step
  // exactly at the ridge rim (s78 closeup; measured 136,156,171 vs the
  // dome's 155,163,164 from the SAME fog uniform). Parity must key on the
  // haze factor itself: wherever the sightline is fully hazed the colour is
  // EXACTLY the dome's fog tone, tint or no tint. The directional tints
  // keep working in the partial-haze band where they read.
  hazeTint = mix(hazeTint, uHazeColor, smoothstep(0.80, 0.98, hz));
  // s101 FINAL FLOOR RELIEF (after parity, deliberately): whatever the tint
  // regime, a downward ray to the floor crosses the dust layer once — cap the
  // plain's haze under high cameras at ~45% so the paddy mosaic and the scrub
  // read. Street rims (vert ~ 0) are untouched and keep the s47b/s78 parity
  // verdicts byte-for-byte.
  hz *= 1.0 - 0.55 * plainAir;
  col = mix(col, hazeTint, clamp(hz, 0.0, 1.0));

  col *= uNightK;
  gl_FragColor = vec4(col, 1.0);
}`;

const WHITE1 = (() => {
  const d = new Uint8Array([255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 1, 1);
  t.needsUpdate = true;
  return t;
})();

export function buildRidgeField(scene) {
  // s96 DEBUG knob (no effect without the flag; typeof-guarded for Node):
  try {
    _frontGeoOff = new URLSearchParams(location.search).get('frontgeo') === '0';
    _peakGeoOff = new URLSearchParams(location.search).get('peakgeo') === '0';
  } catch { _frontGeoOff = false; _peakGeoOff = false; }
  try {
    _apronOff = new URLSearchParams(location.search).get('aprongully') === '0';
  } catch { _apronOff = false; }
  // s104 MESH RESOLUTION (the silhouette stair-step carry): at AZ 1280 the
  // azimuth cell is 3.9 m at the giant band — ~3.4 px from a 240 m aerial and
  // 1-2 px from the street, and every diagonal silhouette resolved as a
  // regular stair of uniform risers (the "flat low-poly" tell, s104 crops:
  // steps identical on the snow flank AND the grey rock flank, i.e. mesh,
  // not shader). 2048 x 168 puts cells at 2.5 x 4.8 m: risers shrink to ~2 px
  // and the finer flute/spur sampling makes the edge irregular instead of
  // tiled. Cost: 389k -> 721k tris (+330k, ~+8% phone frame tris — accepted
  // against the s98 monitor; one static draw), bake 196k -> 363k heightAt
  // calls (boot +~40 ms, measured s104_boottime).
  const AZ = 2048;          // azimuth steps (closed ring)
  const RR = 168;           // radial steps (~4.8 m at the giant band)
  const R0 = 336, R1 = 1150; // s44: inner edge past the 325m city corner (was 250 @ 9x9)
  const dr = (R1 - R0) / RR;
  // s47 AERIAL RIM FIX: the old mesh ENDED at 1150. From any high camera the
  // far edge sat at ~92% haze (dist~1450, K=1/560) — the residual 8% plain
  // tone drew a crisp circular rim against the dome below the horizon, and
  // white cloud specks floated past it (s47 aerial verdicts; the s46
  // "disc edge gone" claim only held for the aims it was checked at).
  // Extended coarse apron: ~16% radius growth per row out to 2600 m, where
  // EVERY gameplay-reachable camera sees >=99% haze — the plain converges
  // into the horizon tone and the rim disappears. heightAt past the peak
  // band is pedestal + paddy undulation, so the apron is flat by design.
  const radExtra = [];
  for (let r = R1 * 1.16; r < 2600; r *= 1.16) radExtra.push(r);
  const RRt = RR + radExtra.length;
  const radii = [];
  for (let j = 0; j < RR; j++) radii.push(R0 + (j + 0.5) * dr);
  for (const r of radExtra) radii.push(r);

  // Height grid, azimuth-wrapping
  const H = new Float32Array(AZ * RRt);
  // s77: per-vertex gully depth of the winning cone — the shader anchors its
  // couloir shadows to actual carved gullies (s77 couloir-blob attribution:
  // the (t,y)-keyed rib product painted two free-floating dark blobs on the
  // near giant's smooth crest face, term-isolated in s77_iso).
  const FL = new Float32Array(AZ * RRt);
  // s83: winning cone's spur-crest strength per vertex — the buttress swath
  // attribute (see spurAt).
  const SP = new Float32Array(AZ * RRt);
  // s91: face dominance per vertex (see faceAt) — the shader's flute-mute
  // relax and gully-shade deaths key on it.
  const FA = new Float32Array(AZ * RRt);
  for (let j = 0; j < RRt; j++) {
    const r = radii[j];
    for (let i = 0; i < AZ; i++) {
      H[j * AZ + i] = heightAt((i / AZ) * TAU, r);
      FL[j * AZ + i] = fluteAt();
      SP[j * AZ + i] = spurAt();
      FA[j * AZ + i] = faceAt();
    }
  }

  // s107 ARETE RELAX (the s106 "ziggurat notch" carry, root cause s106's
  // own diagnosis: an s91 face-plane max() junction — a straight diagonal
  // arete at constant slope — sampled on the mesh grid quantizes into
  // UNIFORM risers + treads; from the street the eye reads 10+ identical
  // steps as a stepped pyramid because haze suppresses every competing
  // cue. The s104 AZ-2048 fix shrank the steps to ~2 px but kept them
  // perfectly regular, which is exactly the tell.) Band-limit the stored
  // height in azimuth with a 1-2-1 kernel (applied twice, wrap-safe): a
  // 1-cell stair becomes a two-ramp chamfer and the diagonal reads as a
  // line. Flutes span 12-60 az cells (s94 kernel math) and radial gullies
  // live in the radial direction — both survive a 2-cell az blur; the
  // detailed normals bake AFTER this from the relaxed grid, so shading
  // stays consistent with the relaxed form. ?hrelax=0 reverts for A/B.
  if (new URLSearchParams(typeof location !== 'undefined' ? location.search : '').get('hrelax') !== '0') {
    const HR = new Float32Array(AZ * RRt);
    for (let pass = 0; pass < 2; pass++) {
      for (let j = 0; j < RRt; j++) {
        const base = j * AZ;
        for (let i = 0; i < AZ; i++) {
          const im = base + (i + AZ - 1) % AZ, ip = base + (i + 1) % AZ;
          HR[base + i] = (H[im] + 2 * H[base + i] + H[ip]) * 0.25;
        }
      }
      H.set(HR);
    }
  }

  // s94 MACRO NORMALS: a second normal set baked from a LOW-PASS copy of the
  // height grid (flutes smoothed out), blended into vNorm by camera distance
  // in the vertex shader (see FIELD_VERT for the root-cause story). The
  // smoothing is an r-scaled separable box blur: flute wavelength is 50-150 m
  // IN AZIMUTH, and the azimuth cell size is 2*pi*r/AZ (1.6 m at the rim,
  // 4.4 m at the giants), so the azimuth kernel must scale with r to reach
  // half a flute period everywhere. s94 round 2: halfwidth 16000/r (±80 m at
  // the giants) still let broad flute bands through — aMacro carried them at
  // macroK=1 (s94f aerial verdict). 3 azimuth passes at 20000/r + ±8-row
  // radial box x2 kills the whole 50-150 m family; the remaining macro
  // structure is the intentional 250 m slab form. One-time bake cost ~30M
  // adds — fine at startup.
  const HM = new Float32Array(H);
  const MAC = new Float32Array(AZ * RRt * 3);
  {
    const azR = new Int32Array(RRt);
    for (let j = 0; j < RRt; j++) {
      azR[j] = Math.max(10, Math.min(64, Math.round(20000 / radii[j])));
    }
    // azimuth pass, x3 (running-sum box per row, wrap-safe)
    for (let pass = 0; pass < 3; pass++) {
      const T = new Float32Array(AZ * RRt);
      for (let j = 0; j < RRt; j++) {
        const k = azR[j];
        const w = 2 * k + 1;
        let run = 0;
        for (let d = -k; d <= k; d++) run += HM[j * AZ + ((d + AZ) % AZ)];
        for (let i = 0; i < AZ; i++) {
          T[j * AZ + i] = run / w;
          run += HM[j * AZ + ((i + k + 1) % AZ)] - HM[j * AZ + ((i - k + AZ) % AZ)];
        }
      }
      HM.set(T);
    }
    // radial pass x2 (17-tap box including the centre row, clamped at the
    // grid edges — a centre-less 2-tap comb would ring between rows)
    for (let pass = 0; pass < 2; pass++) {
      const T = new Float32Array(AZ * RRt);
      for (let j = 0; j < RRt; j++) {
        for (let i = 0; i < AZ; i++) {
          let sum = 0;
          for (let d = -8; d <= 8; d++) sum += HM[Math.min(RRt - 1, Math.max(0, j + d)) * AZ + i];
          T[j * AZ + i] = sum / 17;
        }
      }
      HM.set(T);
    }
    // macro normals: the same central-difference code as the detailed bake,
    // on HM (constant dz=2.0 approximation fine — macro normals only need
    // the low-frequency gradient).
    const dz = 2.0;
    for (let j = 0; j < RRt; j++) {
      const r = radii[j];
      for (let i = 0; i < AZ; i++) {
        const idx = j * AZ + i;
        const a = (i / AZ) * TAU;
        const ca = Math.cos(a), sa = Math.sin(a);
        const hl = HM[j * AZ + ((i - 1 + AZ) % AZ)];
        const hr = HM[j * AZ + ((i + 1) % AZ)];
        const hd = HM[Math.max(j - 1, 0) * AZ + i];
        const hu = HM[Math.min(j + 1, RRt - 1) * AZ + i];
        const dxdz = (hr - hl) / (2 * dz);
        const drUp = radii[Math.min(j + 1, RRt - 1)] - r;
        const drDn = r - radii[Math.max(j - 1, 0)];
        const dydz = (hu - hd) / (drUp + drDn);
        const tx = ca * dxdz, tz = -sa * dxdz;
        const rx = sa * dydz, rz = ca * dydz;
        let nx = -tx - rx, ny = 1, nz = -tz - rz;
        const il = 1 / Math.hypot(nx, ny, nz);
        MAC[idx * 3] = nx * il;
        MAC[idx * 3 + 1] = ny * il;
        MAC[idx * 3 + 2] = nz * il;
      }
    }
    // one 3-tap lap so the macro normals carry no residual per-cell sawtooth
    const S2 = new Float32Array(AZ * RRt * 3);
    for (let j = 0; j < RRt; j++) {
      for (let i = 0; i < AZ; i++) {
        const a2 = ((i - 1 + AZ) % AZ), b2 = (i + 1) % AZ;
        const jd = Math.max(j - 1, 0) * AZ, ju = Math.min(j + 1, RRt - 1) * AZ, jc = j * AZ;
        for (let c = 0; c < 3; c++) {
          S2[(jc + i) * 3 + c] = (MAC[(jc + a2) * 3 + c] + MAC[(jc + b2) * 3 + c]
            + MAC[(jd + i) * 3 + c] + MAC[(ju + i) * 3 + c] + MAC[(jc + i) * 3 + c] * 2) / 6;
        }
      }
    }
    MAC.set(S2);
    for (let k = 0; k < MAC.length; k += 3) {
      const il = 1 / Math.hypot(MAC[k], MAC[k + 1], MAC[k + 2]);
      MAC[k] *= il; MAC[k + 1] *= il; MAC[k + 2] *= il;
    }
  }

  const positions = new Float32Array(AZ * RRt * 3);
  const normals = new Float32Array(AZ * RRt * 3);
  const dz = 2.0; // az sample step in metres for the normal finite difference
  for (let j = 0; j < RRt; j++) {
    const r = radii[j];
    for (let i = 0; i < AZ; i++) {
      const idx = j * AZ + i;
      const a = (i / AZ) * TAU;
      const ca = Math.cos(a), sa = Math.sin(a);
      positions[idx * 3] = sa * r;
      positions[idx * 3 + 1] = H[idx];
      positions[idx * 3 + 2] = ca * r;
      // Normal via central differences; azimuth wraps (i±1 mod AZ), radius
      // clamps at the grid edges. s47: radial spacing now VARIES (coarse
      // apron rows), so the radial term divides by the true row gap.
      const hl = H[j * AZ + ((i - 1 + AZ) % AZ)];
      const hr = H[j * AZ + ((i + 1) % AZ)];
      const hd = H[Math.max(j - 1, 0) * AZ + i];
      const hu = H[Math.min(j + 1, RRt - 1) * AZ + i];
      const dxdz = (hr - hl) / (2 * dz);       // dh along the tangent
      const drUp = radii[Math.min(j + 1, RRt - 1)] - r;
      const drDn = r - radii[Math.max(j - 1, 0)];
      const dydz = (hu - hd) / (drUp + drDn);  // dh along the radius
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
  // s44 raised the centre weight to 4 to keep the old facets from rounding;
  // s45 v4 drops it back to 2 — with peak-field geometry the strong lap was
  // smoothing the flutes into dune folds (v3 verdict).
  {
    const S = new Float32Array(AZ * RRt * 3);
    for (let j = 0; j < RRt; j++) {
      for (let i = 0; i < AZ; i++) {
        const a = ((i - 1 + AZ) % AZ), b = (i + 1) % AZ;
        const jd = Math.max(j - 1, 0) * AZ, ju = Math.min(j + 1, RRt - 1) * AZ, jc = j * AZ;
        for (let c = 0; c < 3; c++) {
          S[(jc + i) * 3 + c] = (normals[(jc + a) * 3 + c] + normals[(jc + b) * 3 + c]
            + normals[(jd + i) * 3 + c] + normals[(ju + i) * 3 + c]
            + normals[(jc + i) * 3 + c] * 2) / 6;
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
  for (let j = 0; j < RRt - 1; j++) {
    for (let i = 0; i < AZ; i++) {
      const i2 = (i + 1) % AZ;
      const a = j * AZ + i, b = j * AZ + i2, c = (j + 1) * AZ + i, d = (j + 1) * AZ + i2;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('aFlute', new THREE.BufferAttribute(FL, 1));
  geo.setAttribute('aButt', new THREE.BufferAttribute(SP, 1));
  geo.setAttribute('aFace', new THREE.BufferAttribute(FA, 1));
  geo.setAttribute('aMacro', new THREE.BufferAttribute(MAC, 3));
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
    uHazeBase: { value: 235 },
    uHazeAnchor: { value: 235 },
    uFogNear: { value: 70 },
    uFogFar: { value: 470 },
    // s73 REAL TEXTURES (Poly Haven, CC0): photographic grain on the rock
    // and snow — every procedural octave so far plateaued at "satin cloth"
    // because the baked normal grid lowpasses everything under ~10 m and
    // value noise reads as math. White 1x1 placeholders swap in on load
    // (shader multiplies by them = no-op until then).
    uRockDiff: { value: WHITE1 },
    uRockNor: { value: WHITE1 },
    uSnowDiff: { value: WHITE1 },
    uSnowNor: { value: WHITE1 },
  };
  const loader = new THREE.TextureLoader();
  const tex = (url, srgb, onLoad) => {
    const t = loader.load(url, (tt) => {
      tt.wrapS = tt.wrapT = THREE.RepeatWrapping;
      tt.anisotropy = 4;
      if (srgb) tt.colorSpace = THREE.SRGBColorSpace;
      if (onLoad) onLoad(tt);
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  };
  // s75: rock_06 DIFFUSE no longer loaded (tint removed — scrawl root cause);
  // uRockDiff stays as a white 1x1 placeholder (probe harness keys on it).
  tex('textures/ridge_cliff_nor.jpg', false, (t) => { uniforms.uRockNor.value = t; });
  tex('textures/ridge_snow_diff.jpg', true, (t) => { uniforms.uSnowDiff.value = t; });
  tex('textures/ridge_snow_nor.jpg', false, (t) => { uniforms.uSnowNor.value = t; });

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: FIELD_VERT,
    fragmentShader: FIELD_FRAG,
    side: THREE.FrontSide,
    fog: false,
  });
  // s93 DEBUG (tools/tmp A/B probes): ?killfield=terrace|plain|all zeroes the
  // paddy-mosaic gates; ?eyeguard=0 disables the s93 camera-height guard —
  // string-replaced into the fragment shader so term-isolation shots don't
  // need a rebuild per hypothesis. (Done as replaces, NOT ${} injection:
  // the minifier flattens the big shader template into a plain string and
  // literal ${} text broke GLSL compilation — the s93_ab4 all-hazed boots.)
  // No effect without the flags.
  const killField = new URLSearchParams(location.search).get('killfield');
  const eyeOff = new URLSearchParams(location.search).get('eyeguard') === '0';
  if (eyeOff) {
    mat.fragmentShader = mat.fragmentShader.replace(
      'float terraceMelt = (1.0 - smoothstep(60.0, 140.0, dist)) * terraceEye;',
      'float terraceMelt = (1.0 - smoothstep(60.0, 140.0, dist));');
  }
  // s101 DEBUG: ?aerialfloor=0 reverts the plainAir verticality relief to the
  // pre-s101 aerial regime (term-isolation A/B for the pancake carry).
  if (new URLSearchParams(location.search).get('aerialfloor') === '0') {
    mat.fragmentShader = mat.fragmentShader.replace(
      'float plainAir = vert * (1.0 - smoothstep(14.0, 30.0, y));',
      'float plainAir = 0.0;');
  }
  // s106 DEBUG: ray bisect at the ring-aerial pose. ?killfield=kfalb0 flattens
  // the composed albedo after the field-mosaic block; ?killfield=kfcol0
  // flattens the lit colour just before the haze mix; ?killfield=kfhz0 drops
  // the haze mix entirely. Whichever arm kills the plain rays owns them.
  if (killField === 'kfalb0') {
    mat.fragmentShader = mat.fragmentShader.replace(
      'alb *= 1.0 - gulK * 0.15 * azFade;',
      'alb = vec3(0.35, 0.36, 0.30);\n  alb *= 1.0 - gulK * 0.15 * azFade;');
  }
  if (killField === 'kfcol0') {
    mat.fragmentShader = mat.fragmentShader.replace(
      'col = mix(col, hazeTint, clamp(hz, 0.0, 1.0));',
      'col = vec3(0.5);\n  col = mix(col, hazeTint, clamp(hz, 0.0, 1.0));');
  }
  if (killField === 'kfhz0') {
    mat.fragmentShader = mat.fragmentShader.replace(
      'col = mix(col, hazeTint, clamp(hz, 0.0, 1.0));',
      'col = mix(col, hazeTint, 0.0);');
  }
  // s94 DEBUG: ?macronorm=0 reverts the vertex shader to the raw baked
  // normals; ?macronorm=full forces pure aMacro (diagnoses whether band
  // residue lives in the blend or in the macro bake itself).
  const macroQ = new URLSearchParams(location.search).get('macronorm');
  if (macroQ === '0') {
    mat.vertexShader = mat.vertexShader.replace(
      'vNorm = normalize(mix(normal, aMacro, macroK));',
      'vNorm = normalize(normal);');
  } else if (macroQ === 'full') {
    mat.vertexShader = mat.vertexShader.replace(
      'vNorm = normalize(mix(normal, aMacro, macroK));',
      'vNorm = normalize(aMacro);');
  }
  // s96 DEBUG: ?azmute=k,hi0,hi1 overrides the s96 azimuthal-wash strength
  // and off-ramp (baked default: 0.62 strength, wash on from 150-320 m, off
  // 650-1000 m). ?azmute=full = strength 1.0 with the off-ramp pushed to
  // 1400-1900 m — the aerial giants sit at 700-1000 m from the aerial cam,
  // where the default wash has mostly faded out.
  const azQ = new URLSearchParams(location.search).get('azmute');
  if (azQ) {
    let k = 1.0, hi0 = 1400, hi1 = 1900;
    if (azQ !== 'full') { [k, hi0, hi1] = azQ.split(',').map(Number); }
    mat.vertexShader = mat.vertexShader.replace(
      'float azMute = smoothstep(150.0, 320.0, distXZw) * (1.0 - smoothstep(650.0, 1000.0, distXZw)) * 0.62;',
      'float azMute = ' + k.toFixed(2) + ' * smoothstep(150.0, 320.0, distXZw) * (1.0 - smoothstep(' + hi0 + '.0, ' + hi1 + '.0, distXZw));');
  }
  // s96 DEBUG: ?normtest=noy keeps the normal's horizontal components but
  // pins n.y at a constant slope (kills any banding riding the VERTICAL
  // deviation); ?normtest=horiz does the inverse (pure up-ish normal —
  // uniform lighting, sanity arm). Applied after the azMute line.
  const normQ = new URLSearchParams(location.search).get('normtest');
  if (normQ === 'noy') {
    mat.vertexShader = mat.vertexShader.replace(
      'vNorm = normalize(vNorm - tangDir * dot(vNorm, tangDir) * azMute);',
      'vNorm = normalize(vNorm - tangDir * dot(vNorm, tangDir) * azMute);\n  vNorm = normalize(vec3(vNorm.x, 0.75, vNorm.z));');
  } else if (normQ === 'horiz') {
    mat.vertexShader = mat.vertexShader.replace(
      'vNorm = normalize(vNorm - tangDir * dot(vNorm, tangDir) * azMute);',
      'vNorm = normalize(vNorm - tangDir * dot(vNorm, tangDir) * azMute);\n  vNorm = normalize(vec3(0.0, 1.0, 0.0));');
  } else if (normQ === 'alb0' || normQ === 'alb1' || normQ === 'alb2' || normQ === 'alb3' || normQ === 'alb4') {
    // s96 ALBEDO BISECT: gl_FragColor = alb (no lighting, no haze) returned
    // at successive depths of the albedo stack — alb0 (elevation+rock only),
    // alb1 (+scrub/dry/frontBody/cone), alb2 (+paddy mosaic/gull), alb3
    // (+strata/butt/geoB), alb4 (full albedo). Stripes at a depth pin the
    // band to the terms added between that depth and the previous one.
    const anchors = {
      alb0: '  float wob = (n.x + n.z) * 0.5;',
      alb1: '  // s47: fragment distance is needed EARLY',
      alb2: '  // s82 STRATA RE-KEY',
      alb3: '  // Rock ribs + couloirs stripe the snowfields. s64 REBUILD',
      alb4: '  vec3 col = alb * (uAmbCol * (0.55 + 0.42 * n.y + skyLift)',
    };
    mat.fragmentShader = mat.fragmentShader.replace(
      anchors[normQ],
      '  gl_FragColor = vec4(alb, 1.0); return;\n' + anchors[normQ]);
  } else if (['colA', 'colB', 'colC', 'colD'].includes(normQ)) {
    // s105 COLOUR BISECT: return col at successive stages of the lighting
    // pipeline (A: raw alb*lighting, B: after snow override, C: after rock
    // gully/rib shade, D: after the highlight knee) to locate a banding
    // artifact's painting stage.
    const anchors = {
      colA: '  vec3 cap = vec3(0.957, 0.965, 0.973);',
      colB: '  // s82 ROCK GULLY SHADE (the gameplay-camera half',
      colC: '  // s21 edge view: lit faces saturated to pure white',
      colD: '  // Broad 2D terrain patches (kept, faded by nothing',
    };
    mat.fragmentShader = mat.fragmentShader.replace(
      anchors[normQ],
      '  gl_FragColor = vec4(col, 1.0); return;\n' + anchors[normQ]);
  } else if (normQ === 'litflat' || normQ === 'litflatns') {
    // s96 LIGHTING BISECT: flatten albedo to a constant right before the col
    // line — anything striped in this render is painted by the LIGHTING
    // normal or the SNOW family (snowCol/couloir/rib, which ride cap, not
    // alb). litflatns additionally kills the snow override mix.
    mat.fragmentShader = mat.fragmentShader.replace(
      '  vec3 col = alb * (uAmbCol * (0.55 + 0.42 * n.y + skyLift)',
      '  alb = vec3(0.5);\n  vec3 col = alb * (uAmbCol * (0.55 + 0.42 * n.y + skyLift)');
    if (normQ === 'litflatns') {
      mat.fragmentShader = mat.fragmentShader.replace(
        'col = mix(col, snowCol, snowK);', 'col = mix(col, snowCol, 0.0);');
    }
  }
  if (killField) {
    if (killField === 'terrace') {
      mat.fragmentShader = mat.fragmentShader.replace(
        'float fieldK = max(plainK, terraceK * terraceMelt);',
        'float fieldK = plainK;');
    } else if (killField === 'plain') {
      mat.fragmentShader = mat.fragmentShader.replace(
        'float fieldK = max(plainK, terraceK * terraceMelt);',
        'float fieldK = terraceK * terraceMelt;');
    } else if (killField === 'all') {
      mat.fragmentShader = mat.fragmentShader.replace(
        'float fieldK = max(plainK, terraceK * terraceMelt);',
        'float fieldK = 0.0;');
    } else if (killField === 'front') {
      mat.fragmentShader = mat.fragmentShader.replace(
        'alb = mix(alb, alb * vec3(0.19, 0.225, 0.20), frontBody * noonDeep);',
        'alb = mix(alb, alb * vec3(0.19, 0.225, 0.20), 0.0);');
    }
  }
  // s94 SNOW-STRIPE ISOLATION (?killfield=couloir|gully|fold|snowshade): the
  // s94 aerial carry — the giants' snow faces read as parallel full-height
  // bands — is painted by three stacked families (couloir shadow, broad
  // gully shade, surviving flute-corrugation normals through wrapS). One
  // kill at a time; no effect without the flag.
  const killSnow = {
    couloir: ['snowCol = mix(snowCol, snowShadow, snowK * couloirTot * 0.95);',
              'snowCol = mix(snowCol, snowShadow, 0.0);'],
    gully: ['snowCol = mix(snowCol, snowShadow, snowK * gullyShade * 0.80);',
            'snowCol = mix(snowCol, snowShadow, 0.0);'],
    fold: ['wrapS = mix(wrapS, 0.60 + (wrapS - 0.60) * 0.25, noonFlat);',
           'wrapS = mix(wrapS, 0.60, noonFlat * giantBand);'],
    // s94 round 2: couloir/gully/wrap kills left the bands IDENTICAL, so the
    // stripes ride a different path. Isolate the remaining carriers: the
    // whole snow override (rock path alone), the snow textures, the shed
    // gate (steep-wall rock-through), and the rock gully albedo stripes.
    snow: ['col = mix(col, snowCol, snowK);', 'col = mix(col, snowCol, 0.0);'],
    snowtex: ['cap *= mix(vec3(1.0), texture2D(uSnowDiff, tuv).rgb * 1.85, snowTexK);',
              'cap *= vec3(1.0);'],
    shed: ['float shed = smoothstep(0.62, 0.40, steep);', 'float shed = 1.0;'],
    gul: ['alb *= 1.0 - gulK * 0.15 * azFade;', 'alb *= 1.0;'],
    patch: ['snowK *= patchK;', '/*s94: patchK killed*/'],
    // s94 round 4: couloir/gully/patch kills all left the bands — the only
    // remaining n-feeds are the snowGate sastrugi relief normals (below),
    // the rock/snow texture normals, and the baked vNorm itself.
    sasn: ['n = normalize(n - snowGate * 1.25 * ((sx2 / em2) * T2 + (sy2 / em2) * vec3(0.0, 1.0, 0.0)));',
           '/*s94: sastrugi normals killed*/'],
    // s94 round 5: sasn/patch kills left the bands pixel-identical, so the
    // carrier is not any painted term nor the sastrugi relief. Last
    // candidates: detGate relief normals, the rock/snow TEXTURE normals,
    // and the baked vNorm itself (per-vertex flute corrugation lit by the
    // direct sun). vnorm blends the lighting normal toward world-up.
    det: ['n = normalize(n - detGate * 1.15 * ((gx / em) * T + (gy / em) * vec3(0.0, 1.0, 0.0)));',
          '/*s94: detGate normals killed*/'],
    // s96: cone tone picks + dry-grass field — the only albedo families the
    // s94/s96 matrices never killed. Both key on t2 (azimuth) with ~1-2
    // vertical cells over a whole face (fv=1), so each paints full-height
    // vertical stripes at ~50 m azimuth wavelength. ?killfield=cone|dry
    cone: ['alb *= mix(vec3(1.0), coneTint, (1.0 - giantBand)\n           * smoothstep(10.0, 24.0, y) * (1.0 - smoothstep(140.0, 220.0, y)) * azFade);',
           '/*s96: coneTint killed*/'],
    dry: ['alb = mix(alb, vec3(0.412, 0.386, 0.262),\n            smoothstep(0.30, 0.55, dryN) * (1.0 - smoothstep(70.0, 160.0, y)) * 0.4 * azFade);',
          '/*s96: dryN killed*/'],
    rockn: ['n = normalize(n + rockTexK * 0.5 * (rn.x * Tg + rn.y * vec3(0.0, 1.0, 0.0)));',
            '/*s94: rock texture normals killed*/'],
    snown: ['n = normalize(n + snowTexK * 0.9 * (sn.x * Tg + sn.y * vec3(0.0, 1.0, 0.0)));',
            '/*s94: snow texture normals killed*/'],
    vnorm: ['vec3 n = normalize(vNorm);',
            'vec3 n = normalize(mix(vNorm, vec3(0.0, 1.0, 0.0), 0.7));'],
    vnorm30: ['vec3 n = normalize(vNorm);',
              'vec3 n = normalize(mix(vNorm, vec3(0.0, 1.0, 0.0), 0.3));'],
    // s105 couloir-chain isolation: which factor zeroes the couloir field at
    // the street mountain camera? Each kill forces one gate fully open.
    ribgate: ['float couloir = smoothstep(0.32, 0.46, rib)',
              'float couloir = 0.75'],
    vflutegate: ['* mix(smoothstep(0.08, 0.28, vFlute), smoothstep(0.03, 0.08, vFlute), giantBand);',
                 '* 1.0;'],
    gcourse: ['couloir *= mix(1.0, (0.30 + 0.70 * smoothstep(0.30, 0.62, gCourse))\n                        * mix(0.55, 1.20, gDepth), giantBand);',
              '/*s105: gcourse forced open*/'],
    noonmute: ['float noonFlat = giantBand * smoothstep(0.55, 0.85, uSunDir.y) * (1.0 - faceOwn);',
               'float noonFlat = 0.0;'],
    rockthr: ['snowCol = mix(snowCol, snowRock, snowK * rockThrough);',
              '/*s105: rockThrough killed*/'],
    rockthr_mask: ['snowCol = mix(snowCol, snowRock, snowK * rockThrough);',
                   'gl_FragColor = vec4(vec3(snowK * rockThrough), 1.0); return;\n  col = mix(col, snowCol, snowK);'],
  }[killField];
  if (killSnow) {
    mat.fragmentShader = mat.fragmentShader.replace(killSnow[0], killSnow[1]);
  }
  // s96 midband/aerial drape isolation: the PAINTED albedo stripe families
  // (all keyed on baked vFlute/vButt, so none of them can paint the flat
  // plain — a kill matrix over them splits painted vs lit drapes).
  // ?killfield=butt|rgully|scrub|paintall
  const killPaint = {
    butt: ['alb = mix(alb, alb * vec3(1.22, 1.16, 1.08), buttK * 0.95 * azFade);',
           'alb = mix(alb, alb * vec3(1.22, 1.16, 1.08), 0.0);'],
    rgully: ['col = mix(col, col * vec3(0.58, 0.64, 0.80), rockGully * (1.0 - snowK) * mix(0.85, 0.95, giantBand));',
             'col = mix(col, col * vec3(0.58, 0.64, 0.80), 0.0);'],
    scrub: ['scrubG *= mix(0.25, 1.0, smoothstep(0.30, 0.55, segN));',
            'scrubG *= 0.0;'],
  }[killField];
  if (killPaint) {
    mat.fragmentShader = mat.fragmentShader.replace(killPaint[0], killPaint[1]);
  } else if (killField === 'paintall') {
    mat.fragmentShader = mat.fragmentShader
      .replace('alb = mix(alb, alb * vec3(1.22, 1.16, 1.08), buttK * 0.95 * azFade);',
               'alb = mix(alb, alb * vec3(1.22, 1.16, 1.08), 0.0);')
      .replace('col = mix(col, col * vec3(0.58, 0.64, 0.80), rockGully * (1.0 - snowK) * mix(0.85, 0.95, giantBand));',
               'col = mix(col, col * vec3(0.58, 0.64, 0.80), 0.0);')
      .replace('scrubG *= mix(0.25, 1.0, smoothstep(0.30, 0.55, segN));',
               'scrubG *= 0.0;')
      .replace('alb = mix(alb, vec3(0.268, 0.286, 0.208), scrubG * 0.5 * azFade);',
               'alb = mix(alb, vec3(0.268, 0.286, 0.208), 0.0);')
      .replace('alb *= 1.0 - gulK * 0.15 * azFade;', 'alb *= 1.0;');
  } else if (killField === 'paintmax') {
    // s96: kill EVERY azimuth-keyed albedo family in the alb0->alb3 window
    // (the bisect bracket that contained the drapes): scrub gate, dry grass,
    // front noon deep, cone tone picks, strata, buttress swaths, geoB bands.
    mat.fragmentShader = mat.fragmentShader
      .replace('scrubG *= mix(0.25, 1.0, smoothstep(0.30, 0.55, segN));',
               'scrubG *= 0.0;')
      .replace('alb = mix(alb, vec3(0.268, 0.286, 0.208), scrubG * 0.5 * azFade);',
               'alb = mix(alb, vec3(0.268, 0.286, 0.208), 0.0);')
      .replace('alb = mix(alb, vec3(0.412, 0.386, 0.262),\n            smoothstep(0.30, 0.55, dryN) * (1.0 - smoothstep(70.0, 160.0, y)) * 0.4);',
               '/*s96: dryN killed*/')
      .replace('alb = mix(alb, alb * vec3(0.19, 0.225, 0.20), frontBody * noonDeep);',
               'alb = mix(alb, alb * vec3(0.19, 0.225, 0.20), 0.0);')
      .replace('alb *= mix(vec3(1.0), coneTint, (1.0 - giantBand)\n           * smoothstep(10.0, 24.0, y) * (1.0 - smoothstep(140.0, 220.0, y)) * azFade);',
               '/*s96: coneTint killed*/')
      .replace('alb = mix(alb, alb * vec3(0.55, 0.60, 0.66), stratK * 0.9 * noonK);',
               'alb = mix(alb, alb * vec3(0.55, 0.60, 0.66), 0.0);')
      .replace('alb = mix(alb, alb * vec3(1.22, 1.16, 1.08), buttK * 0.95 * azFade);',
               'alb = mix(alb, alb * vec3(1.22, 1.16, 1.08), 0.0);')
      .replace('alb *= mix(vec3(1.0), vec3(geoB * 1.06, geoB, geoB * 0.90), giantBand * (1.0 - snowK * 0.75) * azFade);',
               '/*s96: geoB killed*/');
  }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.name = 'ridgeField';
  scene.add(mesh);
  return { mesh, uniforms, heightAt };
}
