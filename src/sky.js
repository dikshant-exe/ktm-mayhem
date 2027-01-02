import * as THREE from 'three';
import { buildRidgeField } from './ridgefield.js';

// Sky dome (gradient + sun scatter + fbm cloud layer in-shader), sun disc,
// and a snow-capped Himalayan-style backdrop range ringing the valley.
// All procedural, original art.
//
// Mountain design notes (third rebuild, Dec 2026 — why it looks the way it
// does):
// - The ridges are NO LONGER triangle strips with baked vertex colours. Three
//   vertex rows meant per-column flat colour bands and a silhouette made of
//   long straight segments — from the plaza it read as pasted paper cutouts,
//   worst at dusk when everything silhouettes against a bright sky.
// - Now each ridge layer is a plain open cylinder; a fragment shader computes
//   the ridged-noise profile ANALYTICALLY per pixel (domain-warped, 5
//   octaves), carves the silhouette with an anti-aliased alpha edge, and
//   shades it per pixel: sun-flank lighting from the live sun azimuth, a
//   ragged dithered snowline, rock ribs cutting the snowfields, and aerial
//   haze that fuses into the live horizon colour.
// - Clouds moved from alpha sprites into the dome shader (fbm on a plane
//   projection) — sprite quads kept showing their bounds at dusk.

const DOME_VERT = `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const DOME_FRAG = `
uniform vec3 topColor;
uniform vec3 horizonColor;
uniform vec3 uFogColor;   // s47: scene.fog colour — painted BELOW the horizon
uniform vec3 sunDir;
uniform float sunGlow;    // 0..1, scales with sun height
uniform float nightFactor;
uniform float uTime;
uniform float uCloudAmt;
uniform float uSunsetK;   // 0..1, low-sun window from DayNight
varying vec3 vDir;

// s108 DIORAMA DOME (aerial carry): vDir is normalized per VERTEX, then
// linearly interpolated. From a high camera (520 m) the 32x16 dome's
// triangles are 10+ deg across and sit only ~700-1700 m out, so the
// interpolated direction is visibly off the sphere inside each triangle —
// every direction-keyed term (gradient pow(h,0.55), the below-horizon
// fogband, the cloud plane projection) warped per-triangle and the whole
// upper half of an aerial frame rendered as pastel faceted polygons.
// Renormalize per fragment — vertices sit exactly on the sphere, so the
// renormalized barycentric mix is the exact on-sphere direction.
vec3 dir = normalize(vDir);

float hash2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise2(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x),
             mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm2(vec2 p){
  float a = 0.5, r = 0.0;
  for (int k = 0; k < 4; k++){ r += a * vnoise2(p); p = p * 2.07 + vec2(19.7, 7.3); a *= 0.5; }
  return r;
}

void main() {
  float h = clamp(dir.y, 0.0, 1.0);
  // Zenith -> horizon; horizon carries a warm dust band (Kathmandu haze)
  vec3 c = mix(horizonColor, topColor, pow(h, 0.55));
  // s47 AERIAL BAND FIX: below the horizon the dome used to keep painting
  // the pale-blue horizon tone. The ridgefield apron ends at ~2600 m, so
  // from any high camera a sliver of below-horizon dome showed past the
  // plain — reading as a crisp circular disc edge against the hazed ground
  // (the s46 "disc edge gone" claim never survived other aim angles).
  // Real ground past the haze limit IS the fog colour, so the below-horizon
  // dome paints uFogColor (kept in sync from scene.fog by main.js).
  // s78: the old blend ended at +0.004 — the sky right at the horizon kept
  // its full saturated gradient while the plain below had already faded to
  // the fog tone. From any high camera the ridge rim sat exactly at that
  // junction: a razor-straight full-contrast step (s78_mtn_closeup, term-
  // attributed with a dome paint probe — magenta/green orientation pass).
  // Real airlight: the haze band STRADDLES the horizon — and then some.
  // s78, second attribution: the ridge heightfield is a RING whose outer
  // rim (~2600 m) still carries full-height mountains, so past the rim the
  // mesh CHOPS fogged slopes mid-face along a perfect horizontal circle —
  // from the s78 closeup camera that cut sits ~8 deg ABOVE the true horizon
  // (dome magenta/green orientation probe: dome ends exactly at the cut,
  // no green below it, and the sky pixels just above the cut kept their
  // full saturated gradient through every blend that completed near 0).
  // So the dome must be pure fog tone through the whole band the rim can
  // cut (up to ~+0.16) and only wash back to sky by ~+0.34 — the chopped
  // fogged silhouette then melts into matching haze with a soft top edge,
  // the way a real hazy valley swallows its far ranges.
  c = mix(uFogColor, c, smoothstep(0.16, 0.34, dir.y));
  // Dust band hugging the horizon, strongest just above it
  float dust = exp(-abs(dir.y - 0.02) * 26.0);
  c = mix(c, horizonColor * vec3(1.05, 1.0, 0.9), dust * (1.0 - nightFactor) * 0.4);
  // Directional sunset: a hot amber burn hugging the horizon around the
  // sun's azimuth, fading to a pale rose glow on the opposite side. The
  // old uniform SKY_SUNSET lerp painted the whole dome one flat mauve —
  // real dusk is a gradient around the horizon (s16dusk evidence).
  float sd = dot(normalize(vec3(dir.x, 0.0, dir.z)), normalize(vec3(sunDir.x, 0.0, sunDir.z)));
  float horiz = exp(-max(dir.y - 0.03, 0.0) * 6.5);
  vec3 burn = mix(vec3(0.80, 0.60, 0.66), vec3(1.0, 0.56, 0.26), 0.5 + 0.5 * sd);
  c += burn * uSunsetK * horiz * (0.18 + 0.62 * pow(max(sd, 0.0), 2.5));
  // Sun scatter: broad warm brightening + tight core near the sun
  float s = max(dot(dir, normalize(sunDir)), 0.0);
  c += vec3(1.0, 0.72, 0.42) * pow(s, 5.0) * 0.22 * sunGlow * (1.0 - nightFactor);
  c += vec3(1.0, 0.85, 0.55) * pow(s, 60.0) * 0.55 * sunGlow * (1.0 - nightFactor);
  // Slight teal lift high up so the zenith never goes dead-flat
  c = mix(c, c * vec3(0.94, 1.0, 1.08), h * 0.35);

  // Cloud layer: fbm on a plane projection of the view ray — no quads, the
  // cloud shapes live in the shader and can never show a sprite boundary.
  float cfade = smoothstep(0.015, 0.11, dir.y) * (1.0 - nightFactor) * uCloudAmt;
  if (cfade > 0.002) {
    vec2 cuv = dir.xz / (dir.y + 0.20) * 1.5 + vec2(uTime * 0.006, uTime * 0.0025);
    float n = fbm2(cuv);
    // Softly clustered coverage: clear sky gaps stay genuinely clear
    float cov = smoothstep(0.48, 0.74, n);
    // Lit tops toward the sun, gray-blue bellies away from it
    vec3 cloudCol = mix(vec3(0.80, 0.82, 0.87), vec3(1.03, 1.01, 0.98), 0.3 + 0.7 * pow(s, 3.0));
    cloudCol += vec3(1.0, 0.72, 0.42) * pow(s, 8.0) * 0.4 * sunGlow;
    // Horizon haze fusion (s24): at grazing angles the bright cloud band sits
    // exactly on the ridge silhouette and read as a SNOW MASSIF (white
    // meringue wall in day shots under monsoon coverage). Distant clouds melt
    // into the horizon tone and thin out right above the rim.
    float chz = exp(-max(dir.y - 0.02, 0.0) * 7.0);
    cloudCol = mix(cloudCol, horizonColor * 1.03 + vec3(0.02), chz * 0.88);
    cov *= 0.55 + 0.45 * smoothstep(0.02, 0.26, dir.y);
    c = mix(c, cloudCol, cov * cfade * 0.9);
  }

  // Dither kills gradient banding in the dusk sky (8-bit gradients band hard)
  c += (hash2(dir.xz * 613.7) - 0.5) * 0.012;
  gl_FragColor = vec4(c, 1.0);
}`;

const RIDGE_VERT = `
varying vec3 vPos;
void main() {
  vPos = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const RIDGE_FRAG = `
precision highp float;
uniform vec3 hazeColor;
uniform vec3 sunDir;
uniform float nightK;
uniform float uHeight;    // peak ridge height (world units)
uniform float uPeakPow;
uniform float uSnowLine;  // elevation where snow starts; >=2 disables snow
uniform float uHaze;
uniform float uSeed;
uniform vec3 uBase;
uniform vec3 uRock;
uniform float uGlowK;
varying vec3 vPos;

const float TAU = 6.28318530718;
float hash1(float n){ return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
// Periodic smooth value noise on ring azimuth t (0..1); period = integer
// octave frequency, so the ring closes seamlessly.
float ridged(float t, float freq, float seed){
  float x = t * freq;
  float i = floor(x), f = fract(x);
  float u = f * f * (3.0 - 2.0 * f);
  float a = hash1(mod(i, freq) + seed);
  float b = hash1(mod(i + 1.0, freq) + seed);
  float n = mix(a, b, u) * 2.0 - 1.0;
  return 1.0 - abs(n);
}
// TRUE 2D value noise on the ring: periodic in u (integer fu so the cylinder
// closes seamlessly), free in v (elevation). Every 1D-along-azimuth term in
// this shader paints vertical bands — the s16 "corrugated metal" pass — so
// surface texture MUST live on this.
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
// Ridged-multifractal profile: domain-warped, 5 octaves. Every layer/lattice
// offset is seeded, so the four rings never repeat each other's shapes.
float profile(float az){
  // s18: two warp octaves instead of one gentle one. The old 0.06 single
  // warp left every freq-5 fin at nearly the same width — from the city the
  // ring still read as a curtain of identical shark fins. A freq-2 warp at
  // 0.17 stretches whole half-ring arcs (fins spread into broad massifs)
  // and compresses others (spikes cluster into real-looking ranges), while
  // staying on the integer lattice so the cylinder still closes.
  float t = az / TAU + 0.13 * (ridged(az / TAU, 3.0, uSeed + 91.7) - 0.5)
                     + 0.17 * (ridged(az / TAU, 2.0, uSeed + 301.3) - 0.5);
  float acc = 0.0, amp = 0.42, freq = 5.0;
  for (int k = 0; k < 5; k++){
    float r = ridged(t, freq, uSeed + float(k) * 17.31);
    acc += amp * r * r;
    // 0.62 falloff (was 0.5): keeps the high octaves visible so crestlines
    // don't read as smooth berms — but the base amplitude is renormalised
    // (max sum ~= 1.0); the unscaled version saturated p0 > 1 across wide
    // az spans and clipped into flat-topped mesas (s14 A/B).
    amp *= 0.62; freq *= 2.0;
  }
  return acc;
}

void main() {
  float az = atan(vPos.x, vPos.z);
  float t = az / TAU;
  // Profile + smoothed slope for sun-flank lighting
  float eps = 0.0035;
  float p0 = profile(az);
  float slope = (profile(az + eps) - profile(az - eps)) / (2.0 * eps);
  float sunAz = atan(sunDir.x, sunDir.z);
  // Day contrast: under a high sun the flank shading range widens (the old
  // 0.6..1.25 range left every face within ~15% grey of its neighbour, and
  // with haze on top the noon ring read as one uniform pale sawtooth).
  float dayClear = smoothstep(0.15, 0.55, sunDir.y);
  // Fine 1D structure (gullies, strata, striation) loses to aerial haze on
  // the distant rings — keeping it at full contrast paints vertical pleats
  // (the s17 "stage curtain" verdict). 2D patches and snow stay untouched.
  float structFade = 1.0 - smoothstep(0.10, 0.45, uHaze) * 0.45;
  // s17 THE CURTAIN FIX, take two — root cause found by visualizing the face
  // term itself (tools/s17terms.mjs): the linear slope response SATURATES at
  // both clamps in wide alternating vertical bars (lit flank / shadow flank,
  // constant foot to crest). Binary bars at ridge-fold frequency = draped
  // satin. Soft-clamp the response (same 0.44..1.34 envelope range, but as a
  // gradient that only pinches at extremes) and break the deviation with 2D
  // (az, elev) noise so the lit/shadow pattern twists as it climbs.
  float elev0 = clamp(vPos.y / uHeight, 0.0, 1.4);
  // Fine 2D relief must DIE with distance — at 380m a 40m cell still fits in
  // ~25px and the range reads as woven fabric (s17 fish-scale verdict). Near
  // rings keep the grain; hazy far rings drop to broad forms only.
  float reliefFade = 1.0 - smoothstep(0.20, 0.42, uHaze) * 0.85;
  float slopeN = vnRing(t * 1.9 + elev0 * 0.8, elev0 * 2.4, 110.0, 60.0, uSeed + 91.1);
  float s = 3.2 * slope * cos(az - sunAz);
  float soft = s / (1.0 + abs(s));
  // Synthetic 2D relief lighting: the profile is 1D, so even a soft-clamped
  // face still bands vertically. Finite-difference a 2D spur/gully height
  // noise in the ELEVATION direction and shade by that gradient — relief
  // features then catch light as 2D terrain, breaking the extrusion.
  float relTu = t * 60.0 + elev0 * 0.7;
  float relTv = elev0 * 26.0;
  float dRe = (vnRing(relTu, relTv + 0.55, 60.0, 26.0, uSeed + 101.3)
             - vnRing(relTu, relTv - 0.55, 60.0, 26.0, uSeed + 101.3)) * 1.6;
  float face = 0.92 + 0.42 * soft * (0.55 + 0.9 * slopeN * reliefFade) + 0.20 * dRe * reliefFade;

  float hNorm = pow(p0, uPeakPow);
  // Massif envelope: a 3-lattice noise modulates whole SECTIONS of the ring
  // up/down. Without it every fold in the visible window came out at roughly
  // the same height and width — evenly-sized tents, drapery (s16 evidence).
  // Real ranges read as one dominant massif with lower foothill stretches.
  // s17: a second 7-lattice octave breaks the single ~120 deg swell — under
  // the 3-lattice alone, one tall profile peak centred in a swell read as a
  // giant smooth curved FIN/sail (s15m heading 2, both times).
  hNorm *= 0.62 + 0.42 * ridged(t, 3.0, uSeed + 55.1) + 0.18 * ridged(t, 7.0, uSeed + 27.9);
  // Absolute micro-jag on the silhouette, LOCALISED by a low-freq mask so
  // some crests stay smooth — a uniform sawtooth along the whole ring reads
  // as a paper zigzag cut (s14 A/B). s17: tall crests take extra jag — the
  // smooth warp bends a high peak's crest into a curved blade otherwise.
  // s62: the two dominant noon peaks fell in the SMOOTH mask zone and read as
  // clean Bézier triangles (pasted cardboard). Lower the mask threshold so
  // jag covers most crests (still localised, not the s14 uniform sawtooth)
  // and push tall-peak jag harder; a second mid-freq octave keeps the points
  // from looking like one repeating zigzag.
  hNorm += (ridged(t, 220.0, uSeed + 77.3) - 0.42) * 0.062
         * smoothstep(0.22, 0.62, ridged(t, 9.0, uSeed + 5.7))
         * (1.0 + 2.0 * smoothstep(0.42, 0.95, hNorm));
  hNorm += (ridged(t, 90.0, uSeed + 203.9) - 0.5) * 0.028
         * smoothstep(0.30, 0.62, ridged(t, 9.0, uSeed + 5.7))
         * smoothstep(0.45, 0.85, hNorm);
  float hWorld = uHeight * max(0.10, hNorm);
  // Anti-aliased silhouette: alpha falls off across ~2m at the crest line
  float a = smoothstep(hWorld + 1.0, hWorld - 1.0, vPos.y);
  if (a <= 0.004) discard;

  float elev = clamp(vPos.y / uHeight, 0.0, 1.0);

  // Ragged snowline: two high-frequency noise octaves dither the threshold
  float dn = ridged(t, 160.0, uSeed + 47.9) * 0.6 + ridged(t, 340.0, uSeed + 83.3) * 0.4;
  float line = uSnowLine + (dn - 0.5) * 0.22;
  float snowK = uSnowLine < 1.5 ? smoothstep(line, line + 0.10, elev) : 0.0;
  // Steep faces shed their green/soil and show rock (slope is low-frequency,
  // so this textures the massif without per-pixel aliasing).
  float steep = clamp(abs(slope) * 2.2, 0.0, 1.0);
  // s62: snow THINS in irregular 2D patches — steep faces and spur crests
  // shed snow and show rock. Without this the cap is one unbroken white
  // blanket with pencil-line ribs (the "paper party hat" verdict).
  float snowPatch = vnRing(t + elev * 0.5, elev * 1.4, 90.0, 50.0, uSeed + 141.7);
  snowK *= 0.42 + 0.72 * smoothstep(0.28, 0.62, snowPatch);
  snowK *= 1.0 - 0.30 * steep;
  // Foot between the old dark foot (hard tone step against the valley) and
  // the over-lightened A/B pass (which turned the rim band milky).
  vec3 foot = uRock * 0.58 + uBase * 0.18;
  vec3 mid = mix(mix(uBase, uRock, 0.45), uRock, steep * 0.55) * face;
  // Gullies: rock bands running down the face. Broken by a second noise so
  // they don't read as uniform wallpaper stripes (they used to run constant
  // from crest to foot — vertical streaks, not gullies), and they fade out
  // toward the hazy foot of the range.
  float gul = ridged(t, 90.0, uSeed + 3.3) * ridged(t, 40.0, uSeed + 61.2);
  float gulBreak = 0.55 + 0.45 * ridged(t * 4.0 + elev * 1.6, 24.0, uSeed + 13.1);
  float gulK = smoothstep(0.32, 0.7, gul) * gulBreak * (0.35 + 0.65 * elev);
  mid = mix(mid, uRock * face * 0.82, gulK * 0.5 * structFade);
  // Shadow-side snow goes blue-gray, lit snow stays bright. s17: the old
  // 0.72 shade crush (against face down to 0.44) turned an ALL-SHADED north
  // view into dark charcoal drapery with snow nowhere in evidence — real
  // snowfields keep a high ambient floor and read pale even in shade.
  vec3 cap = mix(vec3(0.957, 0.965, 0.973) * max(face, 0.62), vec3(0.66, 0.72, 0.80),
                 clamp(1.0 - face, 0.0, 1.0) * 0.45);
  // s62: snowfields carry TERRAIN shading, not a flat blanket. Big-scale 2D
  // (az, elev) light/shadow modulation — lit bowls vs shaded couloir walls —
  // plus the flank face term at stronger contrast than the old max(face,.62)
  // floor. This is what makes a snowfield read as carved terrain at distance;
  // it must NOT fade with structFade (that fade is for fine striation, and it
  // was exactly what left the far peaks as flat white).
  float snowRelief = vnRing(t + elev * 0.65, elev * 0.9, 46.0, 30.0, uSeed + 171.3);
  float snowRelief2 = vnRing(t * 1.7 + elev * 0.3, elev * 2.1, 110.0, 64.0, uSeed + 191.1);
  float snowShade = 0.80 + 0.34 * (snowRelief * 0.7 + snowRelief2 * 0.5 - 0.6) + 0.22 * (face - 0.95);
  cap *= clamp(snowShade, 0.62, 1.18);
  vec3 top = mid * (0.9 + 0.2 * elev);
  top = mix(top, cap, snowK);
  // Rock ribs + couloirs stripe the snowfields into dark gullies. s62: the
  // rib field was 1D along azimuth — its lines ran STRAIGHT down the face
  // (pencil scribbles). Warp the rib domain with elevation so the ribs
  // MEANDER, and shadow them cold-blue inside the snow instead of painting
  // bare mid rock: snow couloirs hold blue shadow, not exposed brown rock.
  float rib = ridged(t * 1.6 + elev * 0.55, 150.0, uSeed + 5.3) * ridged(t, 60.0, uSeed + 1.7);
  float couloir = smoothstep(0.35, 0.6, rib);
  vec3 capCouloir = cap * vec3(0.52, 0.58, 0.72);
  top = mix(top, capCouloir, snowK * couloir * 0.55);
  top = mix(top, mid, snowK * (0.25 + couloir * 0.3));
  top = mix(top, uRock, snowK * couloir * 0.22);
  vec3 col = mix(foot, top, smoothstep(0.02, 0.5, elev));

  // Gentle per-pixel striation so slopes never read as flat gradients
  col *= mix(1.0, 0.93 + ridged(t, 300.0, uSeed + 23.1) * 0.14, structFade);
  // Large 2D patch texture: the flank shading is 1D along the ring, which is
  // why mid-flanks read as smooth extruded walls. Domain (az, elev) patches
  // break the extrusion with irregular light/dark terrain patches; plus
  // noise-warped strata bands (terraced foothills / sedimentary rock) so the
  // mid-flank carries readable structure at edge-view distances.
  float pat = vnRing(t + elev * 0.35, elev, 44.0, 26.0, uSeed + 55.5)
            * vnRing(t - elev * 0.2, elev * 1.3, 80.0, 38.0, uSeed + 21.7);
  col *= mix(1.0, 0.82 + pat * 0.36, structFade);
  // Rock-roughness break on the smooth flank gradient: the 1D azimuth face
  // shading leaves wide satiny bands on a NEAR massif (s16 "grey felt",
  // then "corrugated metal" when patched with 1D noise). True 2D grain at
  // 240 cells around the ring, faded out on the distant (hazy) rings where
  // those cells drop under a pixel and would alias.
  float rockK = 1.0 - smoothstep(0.35, 0.75, uHaze);
  col *= mix(1.0, 0.86 + 0.28 * vnRing(t + elev * 2.2, elev, 240.0, 120.0, uSeed + 33.9), rockK);
  float strata = sin((elev * 9.0 + ridged(t, 20.0, uSeed + 8.8) * 2.2 + pat * 1.4) * 3.14159);
  col *= mix(1.0, 0.93 + strata * 0.09 * (1.0 - snowK), structFade);

  // Noon lift: the static slate albedo + flank shading (face to 0.44) +
  // gully/patch multipliers + the 55% dayClear haze thinning stacked until
  // EVERY heading of the noon ring rendered DARKER than the sky — a torn
  // charcoal cutout (s15m 8-heading sweep). Real ranges under a high sun
  // sit in bright attenuated light. The lift is gated to dayClear (dawn/
  // dusk alpenglow and night untouched) and concentrates in shaded faces,
  // so sunlit snow keeps its sparkle and the rock structure survives.
  // s17: the (1-face) concentration is 1D along azimuth — it painted pale
  // VERTICAL COLUMNS over the shaded flanks, the final "stage curtain" fold.
  // Broken up with true 2D patch noise so the lift falls in irregular
  // terrain patches, not drapery pleats.
  float lift = dayClear * (0.20 + 0.40 * (1.0 - clamp(face, 0.0, 1.0)));
  lift *= 0.72 + 0.56 * vnRing(t + elev * 0.9, elev, 60.0, 40.0, uSeed + 71.3);
  col += (vec3(1.0) - col) * lift;

  // Sun flank position (0 = anti-sun, 1 = sun side). Also drives alpenglow.
  float flank = clamp(0.5 + 0.5 * cos(az - sunAz), 0.0, 1.0);
  vec3 duskMult = mix(vec3(0.60, 0.55, 0.85), vec3(1.35, 1.00, 0.82), flank);
  col *= mix(vec3(1.0), duskMult, uGlowK * (0.55 + 0.30 * elev));

  // Aerial perspective: dust pools at the foot of each range. At high sun the
  // wash thins hard (~55%) — midday haze over every ring at full strength
  // fused all four depth layers into ONE pale wall (s12 noon evidence, s14
  // edge evidence: the outer rings washed flat to the sky tone). Distant
  // layers also take a COOL shift at noon: warm pale haze against a warm sky
  // is exactly the low-contrast pairing that makes the range read as paper.
  // Dawn/dusk haze is untouched; that thickness is the point there.
  // s32: a street-level camera sees only the BOTTOM ~5% of the NEAR ring
  // through a building gap (2m eye, 12m roofline, 290m ring) — that band is
  // the shader's darkest tone (foot = rock*0.58 + base*0.18) and had a token
  // 0.12 dust, so every street gap read as a dark slate wall. Valley haze
  // pools at the feet of real ranges: the foot melt now scales INVERSE to
  // ring haze (near rings dissolve at the base, far rings keep the s12
  // balance). Verified from above vs from street level.
  float footDust = exp(-max(vPos.y, 0.0) * 0.045)
                 * mix(0.52, 0.12, smoothstep(0.10, 0.40, uHaze));
  float hzBase = uHaze * (1.15 - 0.35 * elev);
  // s17: the noon haze cut is now DIRECTIONAL. The old uniform 55% cut kept
  // shade-side (north) headings at full-contrast charcoal against the bright
  // sky — the curtain verdict. Scattering is strongest looking away from the
  // sun: shade-side faces keep their haze and melt into the sky tone, while
  // sun-side headings stay crisp and layered (s12's fused-layers fix intact).
  // The foot melt keeps 70% of itself on the sun side — dust at the base of
  // a range is not directional the way line-of-sight scattering is.
  hzBase *= 1.0 - dayClear * 0.55 * flank;
  footDust *= 1.0 - dayClear * 0.30 * flank;
  float hz = hzBase + footDust;
  vec3 hazeTint = mix(hazeColor, vec3(0.62, 0.69, 0.78), dayClear * 0.45);
  col = mix(col, hazeTint, clamp(hz, 0.0, 1.0));
  col *= nightK;
  gl_FragColor = vec4(col, a);
}`;

export class Sky {
  constructor(scene) {
    this.domeUniforms = {
      topColor: { value: new THREE.Color(0x5b9bd0) },
      horizonColor: { value: new THREE.Color(0xd8dcc8) },
      // s47: kept in sync with scene.fog.color from main.js applyFog — the
      // below-horizon dome must equal fully-fogged ground (see DOME_FRAG).
      uFogColor: { value: new THREE.Color(0xcdd3d6) },
      sunDir: { value: new THREE.Vector3(0.4, 0.5, 0.2) },
      sunGlow: { value: 1 },
      nightFactor: { value: 0 },
      uTime: { value: 0 },
      uCloudAmt: { value: 0.9 },
      uSunsetK: { value: 0 },
    };
    const dome = new THREE.Mesh(
      // s47: radius 420 left every aerial camera ABOVE the dome — downward
      // rays missed it and flat scene.background (deep blue) painted the
      // whole below-horizon area, the other half of the aerial "disc edge".
      // 1200 encloses the max camera height (~430 m) within the 1500 far
      // plane; the apron past 1200 m it occludes is >=99% haze, i.e. the
      // same fog colour the dome now paints below the horizon.
      // s108: 32x16 -> 64x32. From a high camera the dome surface sits
      // 700-1700 m out; the renormalized direction above is exact only up to
      // linear-interpolation error, which scales with triangle solid angle —
      // near the horizon rows the 32-wide quads were still ~8 deg across.
      // One extra draw of ~4k tris with depthWrite off is noise.
      new THREE.SphereGeometry(1200, 64, 32),
      new THREE.ShaderMaterial({
        uniforms: this.domeUniforms,
        vertexShader: DOME_VERT,
        fragmentShader: DOME_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      })
    );
    this.dome = dome;
    dome.renderOrder = -10;
    scene.add(dome);

    // Starfield: points scattered on the upper hemisphere, parented to the
    // dome so they follow the camera. Fade in with nightFactor.
    // s22: radius 400 -> 1350. Transparent points draw AFTER the opaque
    // ridge field, and at 400 m they sat IN FRONT of the mountains (700+) —
    // stars speckled the dark silhouette in every dusk/night shot. At 1350
    // they sit behind the whole ridge (outer edge 1150) and the depth test
    // occludes them.
    const starCount = 520;
    const starPos = [];
    for (let i = 0; i < starCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const e = Math.asin(Math.random() * 0.92 + 0.08); // keep above horizon
      const r = 1350;
      starPos.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xdfe8ff, size: 2.2, sizeAttenuation: false,
      transparent: true, opacity: 0, depthWrite: false, fog: false,
    });
    this.stars = new THREE.Points(starGeo, starMat);
    dome.add(this.stars);

    // Moon: cratered disc opposite the sun. s33: the old 128px texture was a
    // white blob with four faint dots — under bloom it read as a styrofoam
    // ball. Now: defined limb, limb darkening, big dark maria (the real
    // moon's "seas" are what makes it read as a moon at a glance), small
    // rayed craters, and a TIGHT halo (the old 62px feather was half the
    // disc radius and bloom did the rest).
    const moonTex = (() => {
      const c = document.createElement('canvas');
      c.width = c.height = 256;
      const ctx = c.getContext('2d');
      const R = 96, CX = 128, CY = 128;
      // tight halo: feather only the outer 12% of the disc
      const g = ctx.createRadialGradient(CX, CY, R * 0.82, CX, CY, R);
      g.addColorStop(0, 'rgba(238,240,248,1)');
      g.addColorStop(0.85, 'rgba(230,233,244,1)');
      g.addColorStop(1, 'rgba(214,220,238,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(CX, CY, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.beginPath();
      ctx.arc(CX, CY, R * 0.92, 0, Math.PI * 2);
      ctx.clip();
      // limb darkening: slightly darker rim
      const limb = ctx.createRadialGradient(CX - 14, CY - 14, R * 0.3, CX, CY, R);
      limb.addColorStop(0, 'rgba(255,255,255,0)');
      limb.addColorStop(0.75, 'rgba(255,255,255,0)');
      limb.addColorStop(1, 'rgba(168,176,200,0.5)');
      ctx.fillStyle = limb;
      ctx.fillRect(0, 0, 256, 256);
      // maria — irregular dark patches. s34 crop verdict: alpha 0.32-0.42 over
      // a white base read as faint smudges — the disc still read as a white
      // plate. Real maria are DARK grey-blue against bone-white highlands and
      // dominate the upper-left face. Two passes: a soft under-glow of each
      // sea, then a darker core, so the edges stay irregular without banding.
      const mariaBlob = (mx, my, mr, k) => {
        for (const [alpha, shade] of [[0.35, 152], [0.55, 120]]) {
          ctx.fillStyle = `rgba(${shade},${shade + 8},${shade + 28},${alpha * k})`;
          for (const [ox, oy, or] of [[0, 0, 1], [0.7, 0.3, 0.62], [-0.6, 0.4, 0.56], [0.2, -0.7, 0.5], [-0.4, -0.5, 0.46], [0.55, -0.35, 0.42], [-0.25, 0.75, 0.4]]) {
            ctx.beginPath();
            ctx.arc(mx + ox * mr, my + oy * mr, or * mr, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      };
      // upper-left massif (Imbrium+Serenitatis read), centre-right sea, south basin
      mariaBlob(CX - 36, CY - 24, 30, 1.0);
      mariaBlob(CX - 8, CY - 44, 20, 0.85);
      mariaBlob(CX + 30, CY - 6, 22, 0.9);
      mariaBlob(CX - 2, CY + 28, 22, 0.8);
      mariaBlob(CX + 46, CY + 36, 12, 0.7);
      // small craters: dark floor + bright rim arc
      for (const [mx, my, mr] of [[70, 74, 7], [160, 60, 5], [188, 108, 8], [96, 150, 6], [148, 172, 7], [64, 118, 5]]) {
        ctx.fillStyle = 'rgba(158,164,188,0.4)';
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(240,242,250,0.55)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(mx, my, mr, Math.PI * 0.9, Math.PI * 1.9);
        ctx.stroke();
      }
      ctx.restore();
      // s34: without the sRGB tag the sampler treats the canvas as linear and
      // the output encode re-brightens it — the maria washed to faint smudges.
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    })();
    this.moonDisc = new THREE.Sprite(new THREE.SpriteMaterial({
      map: moonTex, transparent: true, depthWrite: false, fog: false,
    }));
    this.moonDisc.scale.setScalar(34);
    scene.add(this.moonDisc);

    // Sun disc, billboarded on the dome
    const sunTex = (() => {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
      g.addColorStop(0, 'rgba(255,244,200,1)');
      g.addColorStop(0.35, 'rgba(255,220,130,0.95)');
      g.addColorStop(1, 'rgba(255,200,80,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(c);
    })();
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({
      map: sunTex, transparent: true, depthWrite: false, fog: false,
    }));
    this.sunDisc.scale.setScalar(55);
    scene.add(this.sunDisc);

    // Mountain ring — 4 depth layers, back to front. Each is a plain open
    // cylinder; ALL shape is carved per pixel in RIDGE_FRAG (see header
    // comment). Draw order far -> near so nearer ranges composite over them.
    this.ridges = [];
    const mkRidge = ({ radius, height, color, rockColor, snow, seed, peakPow = 1.2, haze = 0.35 }) => {
      const bandH = height * 1.25 + 24;
      const geo = new THREE.CylinderGeometry(radius, radius, bandH, 160, 1, true);
      geo.translate(0, bandH / 2 - 10, 0); // foot dips below the horizon line
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          hazeColor: { value: new THREE.Color(0xd8dcc8) },
          sunDir: { value: new THREE.Vector3(0.4, 0.5, 0.2) },
          nightK: { value: 1 },
          uGlowK: { value: 0 },
          uHeight: { value: height },
          uPeakPow: { value: peakPow },
          uSnowLine: { value: snow > 0 ? snow : 2.0 },
          uHaze: { value: haze },
          uSeed: { value: seed },
          uBase: { value: new THREE.Color(color) },
          uRock: { value: new THREE.Color(rockColor) },
        },
        vertexShader: RIDGE_VERT,
        fragmentShader: RIDGE_FRAG,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        fog: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 20 + this.ridges.length; // added far -> near
      scene.add(mesh);
      this.ridges.push({ mesh, mat });
      return mesh;
    };
    // Himalayan backdrop — massive ice giants (drawn first, farthest).
    // s17: snow 0.45 left the massif bare slate — the snowK viz showed caps
    // only on the highest crests, so the "ice giant" ring rendered as a dark
    // charcoal/pleated curtain. Real giants from the valley floor are white
    // masses; the line sits LOW, rock shows at the foot and in the ribs.
    mkRidge({ radius: 406, height: 195, color: 0x8ea3b4, rockColor: 0x74889a, snow: 0.20, seed: 14.1, peakPow: 1.45, haze: 0.44 });
    // High ranges — gray-brown massifs, serious snowfields
    mkRidge({ radius: 372, height: 112, color: 0x707a82, rockColor: 0x5a6169, snow: 0.42, seed: 9.4, peakPow: 1.35, haze: 0.26 });
    // Mid ranges — slate green ridges catching the first real haze
    mkRidge({ radius: 332, height: 72, color: 0x5e6d68, rockColor: 0x4a554e, snow: 0.72, seed: 5.9, peakPow: 1.15, haze: 0.18 });
    // Valley rim hills — warm terraced green-brown foothills, close and low
    mkRidge({ radius: 290, height: 40, color: 0x747a50, rockColor: 0x5e5f3e, snow: 0, seed: 2.2, peakPow: 1.0, haze: 0.12 });
    // s19: the analytic curtains are REPLACED by a real displaced heightfield
    // (src/ridgefield.js) — CPU-baked h(az, r) with meandering crestlines and
    // real normals, aerial haze from true fragment distance. The cylinders
    // stay built (hidden) so probes can A/B old vs new.
    this.field = buildRidgeField(scene);
    this.setFieldVisible(true);
  }

  setFieldVisible(on) {
    this.field.mesh.visible = on;
    for (const r of this.ridges) r.mesh.visible = !on;
  }

  // Called after DayNight/Monsoon update. skyColor = scene.background.
  // sunDirWorld: normalized direction toward the sun (for dome scatter +
  // per-pixel ridge flank lighting).
  update(camera, skyColor, nightFactor, sunDirWorld, time = 0, sunsetK = 0, effNight = nightFactor) {
    this.domeUniforms.topColor.value.copy(skyColor);
    // Horizon: faint warm dust by day (matches daynight's fog tint so
    // fogged blocks melt into the dome haze), deep indigo at night.
    // effNight (s24) tracks the sky-brightness curve, not raw darkness —
    // a 7-deg morning sun used to leave the horizon 55% indigo under a
    // bright sky.
    const day = 1 - effNight;
    this.domeUniforms.horizonColor.value.copy(skyColor)
      .lerp(new THREE.Color(0xd6dbd6), 0.4 * day)
      .lerp(new THREE.Color(0x2a3560), effNight * 0.4)
      // s60: the low-sun horizon stayed COOL pale-grey (0xd6dbd6 lerp), so the
      // amber sunset burn had to fight through a white-grey band — dawn read
      // as a plain hazy morning while dusk only survived on its dark-massif
      // backdrop (mirrored A/B, s60c_*). Dust forward-scatters a rising or
      // setting sun: warm the horizon band through the same sunsetK window.
      // Keyed by day so it never tints the night indigo.
      .lerp(new THREE.Color(0xdcbd92), sunsetK * 0.38 * day);
    if (sunDirWorld) this.domeUniforms.sunDir.value.copy(sunDirWorld);
    this.domeUniforms.nightFactor.value = effNight;
    this.domeUniforms.uSunsetK.value = sunsetK;
    this.domeUniforms.sunGlow.value = THREE.MathUtils.clamp(this._sunGlow ?? 1, 0, 1);
    this.domeUniforms.uTime.value = time;
    this.dome.position.set(camera.position.x, 0, camera.position.z);
    // Stars fade in with night; ridges sink deep into darkness.
    // Linear nightFactor*0.9 had stars at 0.41 opacity with the sun still
    // ~10deg up (nightFactor 0.46 at time 0.72 — s16dusk evidence). Square
    // the curve so stars stay faint through late golden hour and only
    // really appear once the sky is properly dark. Keyed on effNight (s24):
    // a 7-deg morning sun had stars at 0.27 opacity in a day-blue sky.
    this.stars.material.opacity = effNight * effNight * 0.9;
    const ridgeK = 1 - effNight * 0.9;
    // Alpenglow strength: full when the sun sits near the horizon, gone when
    // it climbs. The old 1-|y|*4.5 window shut at sunHeight 0.22, so the
    // whole early-evening ring (sun 0.2-0.35 up) rendered with NO warm/violet
    // split — a uniform dark curtain (s16dusk evidence). Widen to *2.0 so
    // glow runs the whole low-sun arc, and kill it only once the sun is
    // genuinely below the rim (nightK crushes the ridge colour then anyway).
    const glowK = sunDirWorld
      ? THREE.MathUtils.clamp(1 - Math.abs(sunDirWorld.y) * 1.5, 0, 1) * (1 - effNight * 0.3)
      : 0;
    for (const r of this.ridges) {
      r.mat.uniforms.nightK.value = ridgeK;
      r.mat.uniforms.uGlowK.value = glowK;
      r.mat.uniforms.hazeColor.value.copy(this.domeUniforms.horizonColor.value);
      if (sunDirWorld) r.mat.uniforms.sunDir.value.copy(sunDirWorld);
    }

    // s19 heightfield backdrop: same nightK/glow/haze pipeline, plus real
    // sun/ambient light colours derived from sun elevation so the range
    // tracks the day cycle (amber at dawn/dusk, neutral bright at noon).
    {
      const u = this.field.uniforms;
      if (sunDirWorld) u.uSunDir.value.copy(sunDirWorld);
      u.uNightK.value = ridgeK;
      u.uGlowK.value = glowK;
      u.uDayK.value = 1 - effNight;
      // s47: uHazeColor used to copy the dome horizon tone here, but the
      // whole rest of the world (Lambert ground, city, roads) hazes with
      // scene.fog.color — warmer dust-grey than the dome. The mismatch drew
      // a crisp aerial ring where the two systems meet (s47 verdict). The
      // ridge haze colour is now driven from main.js applyFog (fog color is
      // the single source of truth); updating it from the dome here would
      // fight that copy every frame.
      // uHazeBase is driven from main.js applyFog (camera-height curve shared
      // with fog far — one source of truth).
      // uHazeBase is driven from main.js applyFog (camera-height curve shared
      // with fog far — one source of truth).
      const sy = sunDirWorld ? sunDirWorld.y : 0.5;
      const sunI = THREE.MathUtils.lerp(0.12, 1.35, THREE.MathUtils.clamp((sy + 0.05) / 0.45, 0, 1));
      // s83 GOLDEN-HOUR REGIME MATCH: the ridge kept its OWN light curves, and
      // they diverged from the city's exactly where the golden-hour read lives.
      // With the sun ~18 deg up (time 0.70, the "Golden hour" label band) the
      // ridge sun key ((sy-0.06)/0.34) sat at 76% WHITE while the city sun
      // (daynight, same sy) was 37% into amber — and the ridge ambient was
      // still 45% toward cool sky-blue while the city hemi had gone 34% into
      // amber-cream (uniform dump: uSunCol [1.26,1.09,0.94], uAmbCol
      // [0.349,0.378,0.417], fog veil [126,126,141] — vs the giants measuring
      // RGB (109,118,141), i.e. COLDER than noon's (114,139,163), tools/
      // s83_probe). The range sat dead-blue inside a gold street. Both ridge
      // curves now key on the SAME sunWarmth the city uses.
      const warmth = 1 - THREE.MathUtils.clamp(sy * 1.8, 0, 1);
      // Amber near the horizon -> near-neutral white when the sun climbs
      // (was keyed (sy-0.06)/0.34: white too early — at the golden band the
      // giants' direct key was already spent).
      const warm = new THREE.Color(1.25, 0.72, 0.42), white = new THREE.Color(1.08, 1.05, 0.97);
      u.uSunCol.value.copy(white).lerp(warm, warmth * 0.85).multiplyScalar(sunI);
      // Ambient: the horizon tone (matches the dome/fog wash) lifted toward
      // a cool sky fill, fading at night. The cool lerp now yields at low sun
      // (the city hemi's amber-cream lerp is the shade bounce the golden
      // street actually reads by) and a dust-warm lean keyed on the same band
      // takes its place — softer than the hemi endpoint, giants warm-grey
      // rather than orange.
      const ambWarm = warmth * (1 - effNight);
      const ambI = THREE.MathUtils.lerp(0.10, 0.72, THREE.MathUtils.clamp((sy + 0.08) / 0.5, 0, 1));
      // s83: the dust-warm lean (0.78,0.52,0.30 @ ambWarm*0.8) left the golden
      // band's ambient BLUE-dominant (dump [0.415,0.432,0.461]) — every backlit
      // giant face (lit by ambient alone at this hour) stayed blue-grey inside a
      // gold street. Lean instead to the city hemi's own amber-cream endpoint
      // (0xe8a268) at ambWarm*1.6, the same share the street reads by.
      u.uAmbCol.value.copy(this.domeUniforms.horizonColor.value)
        .lerp(new THREE.Color(0.72, 0.78, 0.86), 0.45 * (1 - ambWarm))
        .lerp(new THREE.Color(0.91, 0.64, 0.41), ambWarm * 1.6)
        .multiplyScalar(ambI);
    }
  }

  // Optional per-frame sun tint for clouds (warm at dawn/dusk, white at noon)
  setSunTint(tint, glow) {
    this._cloudTint = tint;
    this._sunGlow = glow;
  }
}
