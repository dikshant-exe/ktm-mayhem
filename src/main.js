import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { Input } from './input.js';
import { VehicleSystem, SmokePool, Vehicle, setCameraBillboard, CAR_COLORS, SCOOTER_COLORS, TEMPO_COLORS } from './vehicles.js';
// (Vehicle re-exported for shop garage spawns)
import { Player } from './player.js';
import { buildCity, collideCircle, WORLD_HALF, roads, ROAD_HALF, SPACING, FOOTPATH_W } from './city.js';
import { Assets } from './assets.js';
import { Cows } from './cows.js';
import { Missions } from './missions.js';
import { Fireworks } from './fireworks.js';
import { DayNight } from './daynight.js';
import { Monsoon } from './monsoon.js';
import { WeatherFX } from './weatherfx.js';
import { Minimap } from './minimap.js';
import { GameAudio } from './audio.js';
import { ChaiStop } from './chai.js';
import { TempoSwarm } from './swarm.js';
import { TrafficLights } from './lights.js';
import { PoliceSystem } from './police.js';
import { Sky } from './sky.js';
import { heightAt } from './ridgefield.js';
import { Peds } from './peds.js';
import { ExplosionPool } from './explosions.js';
import { Story } from './story.js';
import { Radio } from './radio.js';
import { Shops, shopSignMats } from './shops.js';
import { Races } from './races.js';
import { Stunts } from './stunts.js';
import { StreetMarket } from './market.js';
import { Settings } from './settings.js';
import { createPost } from './post.js';

// ---------- Renderer / scene ----------
const isCoarse = matchMedia('(pointer: coarse)').matches;
const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true });
// s107 SKY FLOATERS (ring_aerial carry): the outskirt scrub ring and farm
// huts sit at r 258-423 on a terrain disc that reads as a haze-rimmed dome
// from any high camera. The FAR-SIDE props (670 m away, 21 deg down) project
// ABOVE the full-haze rim band (29+ deg down) and render as dark clods and
// red-roof quads floating in the sky (s107_aerial_specks crops); the nearest
// scrub combs the rim as a hairy fringe. No prop placement fixes this — at
// 260 m up every outskirt distance is above the rim — so the props fade out
// above 60 m render-camera height (physically right: through full haze 1-2 m
// props are sub-pixel from the air; the gameplay chase cam never exceeds
// ~10 m). Keyed on the camera ACTUALLY BEING RENDERED — the sweep tools
// render detached cameras, so a game-camera check (cullStatic) never fired
// there. Render-path wrapper, not cullStatic: EffectComposer.render reaches
// renderer.render through this same own-property, and the harness render-
// disable pattern captures/restores whatever is assigned at probe time, so
// the wrap composes with both.
let _realRender = renderer.render.bind(renderer);
renderer.render = (scene, cam) => {
  const y = cam ? cam.position.y : 0;
  if (y > 60) { for (const m of outskirtProps) m.visible = false; }
  else if (y <= 52) { for (const m of outskirtProps) m.visible = true; }
  return _realRender(scene, cam);
};
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isCoarse ? 1.5 : 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// Filmic tone mapping — without it the strong sun+hemi clip pale facades to white
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87c5eb);
// Haze: valley dust hanging over the streets, clear near, milky far
scene.fog = new THREE.Fog(0x9db8c8, 70, 470);

// s22: far 900 -> 1500 — the starfield moved to r=1350 (behind the ridge, so
// mountains occlude it; stars were speckling the silhouettes at dusk) and
// needs the headroom. 24-bit depth at these ranges has no precision issues.
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 1500);

// Post: GTAO + bloom + color grade + tonemapped output (see post.js)
const post = createPost(renderer, scene, camera, { coarse: isCoarse });
post.setPixelRatio(renderer.getPixelRatio());

const hemi = new THREE.HemisphereLight(0xbfd8ef, 0x9a8464, 1.0);
// Shadowless fill from the opposite quadrant — city canyons live on ambient.
// Warm dust tone: the old cool blue 0xcfe0f2 pushed shadowed asphalt navy.
// s91 SPEC-SHEEN FIX: at y=40 the fill's specular painted a pale organic
// blob on the asphalt at street views (the "road stain" that kept appearing
// near the player: lightpool A/B tools/tmp/s91_lightpool.mjs — kill-fill
// drops the blob delta ~+40 to -2, texel there is plain road). The fill
// exists for DIFFUSE only; from high up its reflection vector points over
// street-level cameras and the sheen dies. Same quadrant/tone.
const fill = new THREE.DirectionalLight(0xe8dccb, 0.28);
fill.position.set(-50, 85, -30);
scene.add(fill);
scene.add(hemi);
// Warm dust-tinted sun (Kathmandu sits in a hazy bowl); daynight tunes hue
const sun = new THREE.DirectionalLight(0xffe3bb, 1.4);
sun.position.set(40, 60, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(isCoarse ? 1024 : 2048, isCoarse ? 1024 : 2048);
// Shadow frustum: the old ±62 box put a hard straight brightness edge
// across open block corners — ground outside the frustum gets no shadow
// evaluation and pops to raw sun brightness (fb10d A/B: enlarge to ±90 and
// the mustard rectangle vanishes). ±90 keeps texels ~9cm at 2048.
sun.shadow.camera.left = -90;
sun.shadow.camera.right = 90;
sun.shadow.camera.top = 90;
sun.shadow.camera.bottom = -90;
sun.shadow.camera.near = 10;
sun.shadow.camera.far = 220;
sun.shadow.bias = -0.0006;
// 0.6 pushed the shadow sample 60cm off surfaces — shadows detached and
// blurred into haze (s18 A/B: max region diff 0.18 vs 22 for sun intensity).
// 0.2 keeps walls acne-free (bias -0.0006) and contacts tight.
sun.shadow.normalBias = 0.2;
scene.add(sun);
scene.add(sun.target);
const sky = new Sky(scene);

// ---------- Ground + city ----------
// Real character/vehicle models load before anything that spawns them.
{
  const btn = document.getElementById('startBtn');
  const original = btn ? btn.textContent : 'Start';
  if (btn) btn.textContent = 'Loading city…';
  await Assets.init();
  if (btn) btn.textContent = original;
}
const WORLD = { half: WORLD_HALF };
// s74 AERIAL POLKA ROOT CAUSE: every plain texture is ONE tile repeated
// (groundTex 14x14, outerTex 3x3). Random stamps give each tile a random
// MEAN colour, and trilinear mip cross-fade between neighbours turns that
// per-tile DC error into soft polka circles at the tile period — 37.7 m on
// groundTex, 333 m on outerTex: exactly the blob sizes in the s74 aerial
// probes. balanceTileMean() pulls the tile's average back to a fixed target
// (a uniform half-alpha overlay toward C = 2*target - mean hits the target
// exactly), so every mip level averages to the same tone and the cross-fade
// is invisible. High-frequency detail survives; blob contrast halves, which
// the far field wants anyway.
function balanceTileMean(ctx, w, h, target) {
  const d = ctx.getImageData(0, 0, w, h).data;
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 16) { // every 4th px is plenty
    r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
  }
  r /= n; g /= n; b /= n;
  const cr = Math.max(0, Math.min(255, 2 * target[0] - r));
  const cg = Math.max(0, Math.min(255, 2 * target[1] - g));
  const cb = Math.max(0, Math.min(255, 2 * target[2] - b));
  ctx.fillStyle = `rgb(${cr | 0},${cg | 0},${cb | 0})`;
  ctx.globalAlpha = 0.5;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 1;
}
// Kathmandu valley floor: dusty tan dirt, patchy dry grass, scattered grit.
// One tiled detail texture + one huge soft blotch overlay to kill the tiling.
function makeGroundDetailTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#967f5f';
  ctx.fillRect(0, 0, 512, 512);
  // Dry-grass patches (dusty olive, ragged edges via many small stamps).
  // Kept desaturated — greener stamps tiled into lawn-green patches between
  // downtown buildings, reading as park grass in a wall-to-wall district.
  for (let i = 0; i < 220; i++) {
    const x = Math.random() * 512, y = Math.random() * 512;
    const r = 6 + Math.random() * 26;
    const g = 108 + Math.random() * 30;
    ctx.fillStyle = `rgba(${g + 26},${g + 10},${g - 28},${0.08 + Math.random() * 0.12})`;
    for (let s = 0; s < 14; s++) {
      ctx.beginPath();
      ctx.ellipse(x + (Math.random() - 0.5) * r * 2, y + (Math.random() - 0.5) * r * 2, r * (0.3 + Math.random() * 0.5), r * (0.2 + Math.random() * 0.4), Math.random() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Bare dirt sweeps. Drawn at all 9 wrapped offsets: clipped ellipses
  // tiled into giant straight-edged flat mustard rectangles (the fb9
  // bottom-left patch — same bug class as the macro overlay).
  for (let i = 0; i < 120; i++) {
    const x = Math.random() * 512, y = Math.random() * 512;
    ctx.fillStyle = `rgba(${168 + Math.random() * 24},${148 + Math.random() * 18},${112 + Math.random() * 16},${0.08 + Math.random() * 0.14})`;
    for (let ox = -512; ox <= 512; ox += 512) {
      for (let oy = -512; oy <= 512; oy += 512) {
        ctx.beginPath();
        ctx.ellipse(x + ox, y + oy, 10 + Math.random() * 34, 6 + Math.random() * 22, Math.random() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Grit + small stones
  for (let i = 0; i < 2400; i++) {
    const v = 90 + Math.random() * 90;
    ctx.fillStyle = `rgba(${v},${v - 8},${v - 26},${0.12 + Math.random() * 0.2})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 1.6, 1.6);
  }
  for (let i = 0; i < 240; i++) {
    const v = 120 + Math.random() * 60;
    ctx.fillStyle = `rgba(${v},${v - 10},${v - 30},${0.3 + Math.random() * 0.3})`;
    const x = Math.random() * 512, y = Math.random() * 512;
    ctx.beginPath();
    ctx.ellipse(x, y, 1 + Math.random() * 2.2, 1 + Math.random() * 1.8, Math.random() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // s74: zero-mean fine grain — bright/dark speck pairs keep the tile's DC
  // stable so mips average to a flat tone (kills the tile-period polka) while
  // the near field keeps visible grit.
  for (let i = 0; i < 3600; i++) {
    const x = Math.random() * 512, y = Math.random() * 512;
    const dk = Math.random() < 0.5;
    const v = dk ? 60 + Math.random() * 30 : 190 + Math.random() * 40;
    ctx.fillStyle = `rgba(${v},${v - 8},${dk ? v - 26 : v - 20},0.5)`;
    ctx.fillRect(x, y, 1.2, 1.2);
  }
  balanceTileMean(ctx, 512, 512, [150, 127, 95]); // #967f5f base mean
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function makeGroundMacroTexture() {
  // RGBA overlay, NORMAL blending (fb9 evidence: multiply blending couldn't
  // fade out at the per-block piece boundaries — a dark blob cut by the
  // edge stamped a giant straight-sided mustard rectangle that repeated
  // world-wide). Blobs now carry their own low alpha, drawn dark for dust
  // and pale for dustings, and every blob is drawn at all 9 wrapped offsets
  // so the tile is seamless under RepeatWrapping.
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  const blob = (x, y, rx, ry, rot, r, g, b, a) => {
    for (let ox = -256; ox <= 256; ox += 256) {
      for (let oy = -256; oy <= 256; oy += 256) {
        const gr = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, Math.max(rx, ry));
        gr.addColorStop(0, `rgba(${r},${g},${b},${a})`);
        gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
        ctx.fillStyle = gr;
        ctx.save();
        ctx.translate(x + ox, y + oy);
        ctx.rotate(rot);
        ctx.scale(1, ry / Math.max(rx, ry));
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(rx, ry), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  };
  for (let i = 0; i < 34; i++) {
    // dark dust patches
    blob(Math.random() * 256, Math.random() * 256,
      20 + Math.random() * 60, 16 + Math.random() * 50, Math.random() * 3,
      92, 78, 58, 0.08 + Math.random() * 0.12);
  }
  for (let i = 0; i < 22; i++) {
    // pale dustings / dry-grass drifts
    blob(Math.random() * 256, Math.random() * 256,
      18 + Math.random() * 46, 14 + Math.random() * 40, Math.random() * 3,
      214, 202, 172, 0.06 + Math.random() * 0.09);
  }
  // s74: NOT tile-mean-balanced — the same texture covers every city block
  // interior, so a mean-fixing veil would tint the whole district. Its ring
  // piece is a mild polka contributor; accept unless the post-fix aerial
  // still shows ring-period circles.
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const groundTex = makeGroundDetailTexture();
groundTex.repeat.set(14, 14);
const groundMat = new THREE.MeshStandardMaterial({ color: 0xdacfc0, map: groundTex, roughness: 1 });
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(WORLD.half * 2 + 40, WORLD.half * 2 + 40),
  groundMat
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
ground.userData.probe = 'groundtex'; // s74: evidence rigs toggle plain layers
scene.add(ground);
// Macro blotch overlay (slightly above, multiply blend, no tiling read).
// s14 BUG: as one whole-world plane it multiplied OVER the dark asphalt too —
// its gray-blue blobs read as purple ellipses stamped on roads (depth can't
// separate a 12mm-under transparent quad from the road at distance). Fix:
// geometry now covers only BLOCK INTERIORS + the outer ring, so the macro
// physically never spans a road or a paved square.
const macroTex = makeGroundMacroTexture();
macroTex.repeat.set(2, 2);
{
  const macroMat = new THREE.MeshBasicMaterial({ map: macroTex, transparent: true, depthWrite: false });
  const worldW = WORLD.half * 2 + 40; // macro ground extent (matches old plane)
  const inner = SPACING - ROAD_HALF * 2; // 36m block
  const band = inner - 2 * FOOTPATH_W; // skip footpath + road strips
  const pieces = [];
  for (let i = 0; i < roads.length - 1; i++) {
    for (let j = 0; j < roads.length - 1; j++) {
      const cx = (roads[i] + roads[i + 1]) / 2;
      const cz = (roads[j] + roads[j + 1]) / 2;
      const g = new THREE.PlaneGeometry(band, band);
      // keep the world-mapped UVs continuous with the old single plane:
      // u = (x + worldW/2)/worldW * repeat
      const uv = g.attributes.uv;
      for (let k = 0; k < uv.count; k++) {
        const lx = (uv.getX(k) - 0.5) * band + cx;
        const lz = (uv.getY(k) - 0.5) * band + cz;
        uv.setXY(k, (lx + worldW / 2) / worldW * 2, (lz + worldW / 2) / worldW * 2);
      }
      g.translate(cx, cz, 0);
      pieces.push(g);
    }
  }
  // Outer ring beyond the city: keeps the valley-floor variation that the
  // old full-world plane provided out to the mountains. Starts past the
  // muted-annulus fade zone so dark macro blobs don't stamp a band there.
  // (s44: inner edge rides WORLD.half so grid growth keeps the apron outside
  // the city instead of stamped under the new outer blocks.)
  const ring = new THREE.RingGeometry(WORLD.half + 28, worldW * 0.72, 48, 1);
  {
    const uv = ring.attributes.uv;
    const pos = ring.attributes.position;
    for (let k = 0; k < uv.count; k++) {
      uv.setXY(k, (pos.getX(k) + worldW / 2) / worldW * 2, (pos.getY(k) + worldW / 2) / worldW * 2);
    }
  }
  pieces.push(ring);
  const macroGeo = BufferGeometryUtils.mergeGeometries(pieces);
  macroGeo.rotateX(-Math.PI / 2);
  const macroGround = new THREE.Mesh(macroGeo, macroMat);
  macroGround.userData.probe = 'macro'; // s74
  macroGround.position.y = 0.008;
  macroGround.renderOrder = 1;
  scene.add(macroGround);
}
const m4 = new THREE.Matrix4();

// Out-of-town valley floor: a muted annulus + instanced dry scrub beyond the
// city edge. The s14 edge shots showed the bare detail-textured ground
// reading as one saturated orange plain against the mountains; the annulus
// (same detail texture, gray-green valley tone, sits 1cm above the base
// ground so it wins only out here) mutes it without touching in-city dirt.
// Never reached by gameplay (bounds clamp at WORLD.half — 244 since s44).
// s107: 1-2 m outskirt props (scrub ring + farm huts) fade out from high
// cameras — see the renderer.render wrap near the top.
const outskirtProps = [];
{
  // Dedicated outer-valley texture: muted tan-olive base with BIG soft
  // blotches (the macro-overlay character that used to mute the plain — the
  // macro ring piece had to move outward to kill the band it stamped, so the
  // blotches are baked here instead), plus sparse grit. ~300m tiles.
  // s101: base + sweeps shifted from tan-olive (#6e6c56) toward the ridge
  // plain's sage family — from the air the 264-336 annulus band used to read
  // as a warm "beach" between the city and the (now relief-lit) sage fields;
  // greener here makes the city edge sit directly in the field belt.
  const oc = document.createElement('canvas');
  oc.width = oc.height = 1024;
  const octx = oc.getContext('2d');
  octx.fillStyle = '#71755c';
  octx.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 190; i++) {
    // strong contrast: fog washes the plain hard past ~70m, so baked
    // variation must be punchy to survive (flat cream sheet read, s14 A/B).
    // s46: the big 60-180px ellipses at alpha 0.3-0.5 resolved as giant
    // smooth pancake blobs (fresh-eyes aerial + south-band verdict) —
    // smaller, fainter, and more numerous for texture without the blobs.
    // s74: alpha 0.15-0.28 still polka'd at the 333 m tile period from the
    // 430 m game camera (s74_no_outer_macro: the ellipses ARE the polka).
    // Smaller + fainter again, and the tile gets mean-balanced below so the
    // trilinear cross-fade has no DC error to circle.
    const v = 84 + Math.random() * 70;
    octx.fillStyle = `rgba(${v},${v - 2},${v - 26},${0.10 + Math.random() * 0.09})`;
    octx.beginPath();
    octx.ellipse(Math.random() * 1024, Math.random() * 1024, 14 + Math.random() * 46, 10 + Math.random() * 34, Math.random() * 3, 0, Math.PI * 2);
    octx.fill();
  }
  for (let i = 0; i < 130; i++) {
    // dry-grass olive sweeps
    const g = 78 + Math.random() * 36;
    octx.fillStyle = `rgba(${g + 20},${g + 8},${g - 26},${0.10 + Math.random() * 0.09})`;
    octx.beginPath();
    octx.ellipse(Math.random() * 1024, Math.random() * 1024, 12 + Math.random() * 40, 8 + Math.random() * 28, Math.random() * 3, 0, Math.PI * 2);
    octx.fill();
  }
  for (let i = 0; i < 3000; i++) {
    const v = 90 + Math.random() * 90;
    octx.fillStyle = `rgba(${v},${v - 8},${v - 26},${0.1 + Math.random() * 0.18})`;
    octx.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 2);
  }
  // s74: zero-mean fine grain + tile-mean balance (see balanceTileMean) —
  // the outer annulus owns the far plain's identity, so its per-tile DC
  // error was the loudest polka of all.
  for (let i = 0; i < 5200; i++) {
    const dk = Math.random() < 0.5;
    const v = dk ? 66 + Math.random() * 30 : 178 + Math.random() * 42;
    octx.fillStyle = `rgba(${v},${v - 6},${dk ? v - 30 : v - 22},0.45)`;
    octx.fillRect(Math.random() * 1024, Math.random() * 1024, 1.6, 1.6);
  }
  // s102: the annulus rendered khaki (182,181,147) through the aerial fog
  // stack — the pale "margin band" ringing the city — so the tile mean
  // steps down ~0.78x; the sage hue family is kept.
  balanceTileMean(octx, 1024, 1024, [88, 91, 72]); // sage, aerial-calibrated (s102)
  const outerTex = new THREE.CanvasTexture(oc);
  outerTex.wrapS = outerTex.wrapT = THREE.RepeatWrapping;
  outerTex.colorSpace = THREE.SRGBColorSpace;
  outerTex.anisotropy = 4;
  outerTex.repeat.set(5, 5); // s74: was 3 — smaller tile shrinks any residual tile-period read
  // Soft inner edge: the annulus tone boundary used to cut across the view
  // from the city-edge roads as a hard brown band (s14 A/B). Ramp alpha in
  // over its first ~38m via a radial alphaMap on the planar ring UVs.
  // (s44: anchored to WORLD.half — the fixed 186 start would sit under the
  // 11x11 city's new outer blocks.)
  const fade = document.createElement('canvas');
  fade.width = fade.height = 256;
  {
    const fx = fade.getContext('2d');
    const g = fx.createRadialGradient(128, 128, 0, 128, 128, 128);
    const r0 = WORLD.half - 12, r1 = r0 + 38; // RingGeometry planar UVs: uv dist = r/1000
    g.addColorStop(r0 / 500, 'rgba(0,0,0,1)');   // transparent (black alpha)
    g.addColorStop(r1 / 500, 'rgba(255,255,255,1)'); // opaque
    // s101 FRINGE FIX: the annulus used to run opaque to its r=500 edge, but
    // the ridge plain (R0=336) rises through y=0.01 within its first ~10 rows
    // — the two surfaces were sub-metre apart over a 160 m annulus band and
    // z-fought into the hairy fringe ringing every aerial pancake (owned by
    // the hide A/B: hiding either layer removed the fuzz). The annulus now
    // fades out just past the plain's inner edge: opaque THROUGH r=336 (an
    // earlier fade left a 318-336 dome-coloured gap ring — the base ground
    // square ends at 264/373 before the plain begins), gone by 346 where the
    // plain is ~0.8 m above it and wins the depth test outright.
    g.addColorStop(336 / 500, 'rgba(255,255,255,1)');
    g.addColorStop(346 / 500, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,1)');
    fx.fillStyle = g;
    fx.fillRect(0, 0, 256, 256);
  }
  const fadeTex = new THREE.CanvasTexture(fade);
  // s89 post-mortem (the s89mask red-gate frame + s89id hide-probe): the pale
  // noon plain the mountain cams measure is the ridgefield's PADDY MOSAIC
  // repainting albedo AFTER the s88 frontBody cut — NOT this ring. Darkening
  // here only blackened the visible r 264-500 arc (0x9a937e -> 74, 0x4a463a
  // -> 73 vs 148 at 0xffffff): every cut collapses to near-black through the
  // ACES curve at aerial range, while 148 sits right beside the now-darkened
  // mosaic plain (157). Color stays 0xffffff.
  const outer = new THREE.Mesh(
    new THREE.RingGeometry(WORLD.half - 12, 500, 64, 1),
    new THREE.MeshLambertMaterial({ color: 0xffffff, map: outerTex, alphaMap: fadeTex, transparent: true, depthWrite: false })
  );
  outer.userData.probe = 'outer'; // s74
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = 0.01;
  outer.receiveShadow = false;
  scene.add(outer);

  const N = 520;
  // s46: the icosahedron read as faceted toy gems at range (fresh-eyes
  // verdict). A low-seg sphere, non-indexed so computeVertexNormals gives
  // per-face normals: a lumpy FACETED dome that reads as a foliage clump.
  // s46b: vertex-radius jitter keyed on direction hash — from range the
  // clean sphere profile still read as dark pancakes; a ragged clump
  // profile breaks the crisp silhouette.
  const scrubGeo = new THREE.SphereGeometry(1, 7, 5).toNonIndexed();
  {
    const sp = scrubGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const x = sp.getX(i), yy = sp.getY(i), zz = sp.getZ(i);
      const key = Math.round((x + 2) * 13.7) * 31 + Math.round((yy + 2) * 13.7) * 17 + Math.round((zz + 2) * 13.7);
      const j = 0.72 + 0.5 * ((Math.imul(key, 2654435761) >>> 24) / 255);
      sp.setXYZ(i, x * j, yy * j * (0.6 + 0.25 * ((key % 7) / 7)), zz * j);
    }
    // s79 FLOAT FIX: the per-vertex jitter moved each clump's lowest vertex
    // anywhere in -0.43..-1.04, but every placement sunk the instance by one
    // FIXED fraction of its scale — clumps whose jitter left a shallow
    // bottom hung a visible ~0.3-0.5 m above the ground (caught at the
    // golden-hour city edge). Normalise the geometry: translateY so the
    // bbox floor sits at exactly -0.5; every placement can then sink by the
    // same known amount and touch the ground regardless of its jitter.
    let minY = Infinity;
    for (let i = 0; i < sp.count; i++) minY = Math.min(minY, sp.getY(i));
    const lift = -0.5 - minY;
    for (let i = 0; i < sp.count; i++) sp.setY(i, sp.getY(i) + lift);
    scrubGeo.computeVertexNormals();
  }
  const scrub = new THREE.InstancedMesh(scrubGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), N);
  outskirtProps.push(scrub);
  const TAU = Math.PI * 2;
  // s47b: the s46 dark-olive set resolved as BLACK crumpled-paper chips
  // scattered over the tan plain (west eye: a near-black lump on the road
  // shoulder). Bushes on dusty ground catch dust too — lighter olive-tan
  // tones, a size cap (the 2.3-scale clumps were 4 m boulders), sunk
  // deeper so no bush floats, and CLUSTERED placement: uniform scattering
  // read as confetti; real scrub grows in thickets along field edges.
  const tones = [0x5d6348, 0x66684a, 0x6d6b4e, 0x595846, 0x64624a, 0x52563c];
  const c = new THREE.Color();
  const CLUMP = 92;
  const clumpR = [], clumpA = [];
  for (let i = 0; i < CLUMP; i++) {
    clumpR.push(WORLD.half + 6 + Math.pow(Math.random(), 0.6) * 190);
    clumpA.push(Math.random() * TAU);
  }
  for (let k = 0; k < N; k++) {
    const ci = k % CLUMP;
    // s79: clamp inward jitter — clumps could reach WORLD.half-5 and land on
    // city streets (a bush hovering over the ring road read as a floating rock).
    const r = Math.max(WORLD.half + 4, clumpR[ci] + (Math.random() - 0.5) * 22);
    const a = clumpA[ci] + (Math.random() - 0.5) * 0.12;
    const s = 0.55 + Math.random() * 1.0;
    // s44: bushes sit ON the paddy plain past the city corner, not under it
    // (terrain rises ~1.1m there — the old flat y buried the outer half).
    // s79 AZIMUTH FIX: this loop places at (cos a, sin a) but sampled
    // heightAt(a) — the ridgefield's az convention is (sin, cos), so past
    // r=336 (where the paddy roll lives) every clump read the ground of the
    // MIRRORED azimuth and could float/bury by the roll's full ±3.5 m.
    // Sample the az the POSITION actually corresponds to.
    // s79 FLOAT FIX: sink by half the squashed height (geometry floor now
    // normalised to -0.5) minus a 4% tuck so ground roll can't part them.
    const sy = s * (0.4 + Math.random() * 0.5);
    const by = heightAt(Math.PI / 2 - a, r) + sy * 0.5 - 0.04 * s;
    m4.compose(
      new THREE.Vector3(Math.cos(a) * r, by, Math.sin(a) * r),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.random() * TAU, 0)),
      new THREE.Vector3(s, sy, s)
    );
    scrub.setMatrixAt(k, m4);
    c.setHex(tones[Math.floor(Math.random() * tones.length)]);
    c.offsetHSL(0, -0.05, (Math.random() - 0.5) * 0.05);
    scrub.setColorAt(k, c);
  }
  scrub.receiveShadow = false;
  // s44: without instance-aware bounds the scrub mesh frustum-culled against
  // the base geometry's ~1m sphere at the origin — looking outward from the
  // city edge put the origin behind the camera and deleted every bush. Bake
  // the real instance bounds once.
  scrub.computeBoundingSphere();
  scene.add(scrub);

  // s47 OUTSKIRT FARMS: the plain between the city edge and the rim was bare
  // scrub-and-nothing from the new edge streets (s47 edge_north_out) and one
  // empty tan disc from the air (s45 carried). Real valley outskirts are
  // scattered farmsteads — hut clusters with tin roofs. Two InstancedMesh
  // (walls vertex-tinted, tin pyramid roofs), clustered, sitting on the
  // paddy terrain via heightAt. Gameplay never reaches r > 244 — this is
  // backdrop only, no obstacles.
  {
    const HF = 15;                       // farmstead clusters
    const TAU2 = Math.PI * 2;
    const wallTones = [0xd8d2c4, 0xc9b89a, 0x9a7a62, 0xb0a89a, 0xcfc4a8, 0xbfae8e];
    const roofTones = [0x8a5a44, 0x994c3a, 0x6a7480, 0x8d959b, 0x6a7a5a, 0x74584a];
    const spots = [];
    for (let i = 0; i < HF; i++) {
      const a = (i / HF) * TAU2 + (Math.random() - 0.5) * 0.28;
      const r = WORLD.half + 14 + Math.random() * 165;   // 258..423
      spots.push({ x: Math.sin(a) * r, z: Math.cos(a) * r, a, r });
    }
    const huts = [];
    for (const s of spots) {
      const n = 1 + Math.floor(Math.random() * 3);
      for (let k = 0; k < n; k++) {
        huts.push({
          x: s.x + (Math.random() - 0.5) * 26,
          z: s.z + (Math.random() - 0.5) * 26,
          ry: Math.random() * TAU2,
          w: 3.2 + Math.random() * 2.6,
          d: 3.0 + Math.random() * 2.2,
          h: 2.3 + Math.random() * 1.0,
        });
      }
    }
    const wallGeo = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
    const walls = new THREE.InstancedMesh(wallGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), huts.length);
    const roofGeo = new THREE.ConeGeometry(0.78, 1, 4, 1).toNonIndexed();
    const roofs = new THREE.InstancedMesh(roofGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), huts.length);
    const wc = new THREE.Color(), rc = new THREE.Color();
    const q = new THREE.Quaternion(), eu = new THREE.Euler(), v3 = new THREE.Vector3(), sc = new THREE.Vector3();
    huts.forEach((h, k) => {
      // s101 FLOAT FIX: a centre-only heightAt sample sits the box on one
      // point of an analytic field whose carved apron gullies the baked mesh
      // lowpasses — huts on gully lips hung up to the gully's full depth
      // above the visible ground (s101t_140 top-left). Sit on the LOWEST of
      // the four floor corners + a 0.25 m tuck: worst case sinks a corner
      // slightly, never floats one.
      const ew = h.w / 2, ed = h.d / 2;
      let y = Infinity;
      for (const [ox, oz] of [[-ew, -ed], [ew, -ed], [-ew, ed], [ew, ed], [0, 0]]) {
        const px = h.x + ox * Math.cos(h.ry) - oz * Math.sin(h.ry);
        const pz = h.z + ox * Math.sin(h.ry) + oz * Math.cos(h.ry);
        y = Math.min(y, heightAt(Math.atan2(px, pz), Math.hypot(px, pz)));
      }
      y -= 0.25;
      q.setFromEuler(eu.set(0, h.ry, 0));
      v3.set(h.x, y + h.h / 2, h.z);
      sc.set(h.w, h.h, h.d);
      m4.compose(v3, q, sc);
      walls.setMatrixAt(k, m4);
      wc.setHex(wallTones[Math.floor(Math.random() * wallTones.length)]);
      wc.offsetHSL(0, 0, (Math.random() - 0.5) * 0.06);
      walls.setColorAt(k, wc);
      // roof: rotated 45 deg in yaw so the square cone's edges align to walls
      const rh = 1.1 + Math.random() * 0.8;
      q.setFromEuler(eu.set(0, h.ry + Math.PI / 4, 0));
      v3.set(h.x, y + h.h + rh / 2, h.z);
      sc.set(h.w * 1.25, rh, h.d * 1.25);
      m4.compose(v3, q, sc);
      roofs.setMatrixAt(k, m4);
      rc.setHex(roofTones[Math.floor(Math.random() * roofTones.length)]);
      rc.offsetHSL(0, 0, (Math.random() - 0.5) * 0.07);
      roofs.setColorAt(k, rc);
    });
    walls.receiveShadow = false; walls.castShadow = false;
    roofs.receiveShadow = false; roofs.castShadow = false;
    walls.computeBoundingSphere(); roofs.computeBoundingSphere();
    scene.add(walls); scene.add(roofs);
    outskirtProps.push(walls, roofs); // s107 high-cam fade (see cullStatic)
    // a few scrub clumps right around each farmstead (dooryard bushes)
    // s79 FLOAT FIX: same normalised-floor sink as the main scatter, and
    // inward jitter clamped past the city corner (bushes used to reach
    // WORLD.half-6 and hover over edge-street ground).
    for (let i = 0; i < HF * 5; i++) {
      const s = spots[i % HF];
      const a2 = Math.random() * TAU2, r2 = 4 + Math.random() * 16;
      let bx = s.x + Math.sin(a2) * r2, bz = s.z + Math.cos(a2) * r2;
      const br = Math.hypot(bx, bz);
      if (br < WORLD.half + 4) { bx *= (WORLD.half + 4) / br; bz *= (WORLD.half + 4) / br; }
      const by = heightAt(Math.atan2(bx, bz), Math.hypot(bx, bz));
      const ss = 0.8 + Math.random() * 1.3;
      const ssy = ss * (0.4 + Math.random() * 0.5);
      m4.compose(
        new THREE.Vector3(bx, by + ssy * 0.5 - 0.04 * ss, bz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.random() * TAU2, 0)),
        new THREE.Vector3(ss, ssy, ss)
      );
      scrub.setMatrixAt(N - 1 - i, m4);
    }
    scrub.instanceMatrix.needsUpdate = true;
  }
}
const city = buildCity(scene);
const trafficLights = new TrafficLights(scene);
const smoke = new SmokePool(scene);
// Stunts first: ramp footprints feed the vehicle system (parked slots skip
// the swing band, lane traffic swings toward the kerb around them, police
// cruisers deflect). The player is never blocked by them — the climb
// physics owns the deck.
const stunts = new Stunts(scene);
// Phones: less traffic to simulate + draw. s44: the phone screen + fog rarely
// frame the new outer ring, so coarse counts stay at the 9x9 tuning — only
// desktop pays for the density the bigger grid needs.
const vehicles = new VehicleSystem(scene, { count: isCoarse ? 18 : 38, parked: isCoarse ? 20 : 44, lights: trafficLights, smoke, ramps: stunts.obstacles });
const explosions = new ExplosionPool(scene);
const cows = new Cows(scene, city.obstacles, isCoarse ? 8 : 16);
const peds = new Peds(scene, city.obstacles, isCoarse ? 50 : 420, isCoarse ? 8 : 16);
const races = new Races(scene, vehicles, city.obstacles);

stunts.onStunt = (airTime, dist, score) => {
  addScore(score);
  addCash(Math.round(score / 3));
  toast(`🛫 AIR TIME ${airTime.toFixed(1)}s — +${score}`, 1400);
  audio.chaosSting();
};
races.onFinish = (won, position, time) => {
  if (won) {
    addCash(500);
    addScore(400);
    toast(`🥇 WON THE RACE! +₨500 (${time.toFixed(1)}s)`, 2600);
    audio.deliverFanfare();
    fireworks.celebrate(focus().pos);
  } else {
    toast(`🏁 Finished ${position}${position === 2 ? 'nd' : 'rd'} — ${time.toFixed(1)}s. Rematch?`, 2200);
    audio.bell();
  }
};
const elRace = document.getElementById('raceLine');

// ---------- Destruction ----------
let boomCd = 0;
// Wreck smolder: a fresh wreck keeps leaking dark puffs for ~18s (s31: the
// street went surgically clean 2s after a blast — only scattered debris
// told the story). Uses the skid-smoke pool with long-lived dark puffs.
const smolders = [];
vehicles.onDestroy = (v) => {
  story.notify('wreck', v.kind);
  explosions.explode(v.pos, v.kind === 'micro' ? 1.4 : 1);
  audio.explosion(focus().pos.distanceTo(v.pos));
  shake = Math.max(shake, 0.6);
  peds.scare(v.pos, 22);
  smolders.push({ pos: v.pos.clone(), t: 18, cd: 0 });
  for (const c of cows.cows) if (c.pos.distanceTo(v.pos) < 18) c.startle();
  // Splash damage: chain reactions!
  for (const o of vehicles.vehicles) {
    if (o !== v && !o.wrecked && o.pos.distanceTo(v.pos) < 8) o.takeDamage(50);
  }
  if (state.vehicle === v) return; // forced exit handled by onForcedExit
  if (v.kind === 'police') {
    police.addCrime(2);
    addScore(150);
    toast('🚓 Cruiser down! +150');
  } else {
    police.addCrime(1);
    addScore(60);
    toast('💥 Wrecked! +60');
  }
};

// ---------- Player (Kaju) + his scooter ----------
// Spawn on the street by the temple square, inside the dense district —
// the first frame should sell Thamel, not an empty dirt lot on the ring road.
// Facing north: across the street is the plaza, the stupa and the mountains.
const playerStart = new THREE.Vector3(23, 0, 44.5);
const startScooter = new Vehicle('scooter', 'parked');
startScooter.parkAt(new THREE.Vector3(25.6, 0, 44.5), Math.PI);
scene.add(startScooter.mesh);
vehicles.vehicles.push(startScooter);

const player = new Player(scene, playerStart);
player.placeAt(playerStart, Math.PI);

// ---------- Game state ----------
const state = { cash: 0, score: 0, started: false, driving: false, vehicle: null };
const el = {
  score: document.getElementById('score'),
  cash: document.getElementById('cash'),
  speedNum: document.getElementById('speedNum'),
  speedo: document.getElementById('speedo'),
  // hidden until the player enters a vehicle (was visible at 0 km/h on foot)

  toast: document.getElementById('toast'),
  vehicleName: document.getElementById('vehicleName'),
};
el.speedo.style.display = 'none';

// s27: the core verb (get in a vehicle) had NO in-world affordance — E was
// only named on the title CONTROLS panel. Now: desktop gets a bottom-centre
// pill naming the vehicle beside you; touch lights up the 🚪 button instead
// (a pill at the bottom is under the thumb cluster there).
const elEnterHint = document.getElementById('enterHint');
const elEnterHintText = document.getElementById('enterHintText');
const elBtnEnter = document.getElementById('btnEnter');
const elTouch = document.getElementById('touch');
let lastEnterLabel = null;
const elDialog = document.getElementById('dialog');
function updateEnterHint(near) {
  // the story dialog bar owns the same bottom-centre strip — never stack
  const dialogUp = elDialog.style.display === 'block';
  const label = near && !dialogUp ? near.spec.label : null;
  if (label === lastEnterLabel) return;
  lastEnterLabel = label;
  if (IS_TOUCH) {
    elEnterHint.style.display = 'none';
    elBtnEnter.classList.toggle('avail', !!near);
  } else {
    elEnterHint.style.display = label ? 'flex' : 'none';
    if (label) elEnterHintText.textContent = `Enter ${label}`;
  }
}
let toastTimer = null;
function toast(msg, ms = 1200) {
  el.toast.textContent = msg;
  el.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('show'), ms);
}
function addScore(n) {
  state.score += n;
  el.score.textContent = String(Math.round(state.score));
}
function addCash(n) {
  state.cash = Math.max(0, state.cash + n);
  el.cash.textContent = String(state.cash);
}

// The "focus" is what the camera, missions, collisions track:
// the player on foot, or the vehicle they're driving.
function focus() { return state.driving ? state.vehicle : player; }

// ---------- Enter / exit vehicles ----------
// Real headlight: a forward spotlight cone that paints the road at night,
// plus a soft point glow for close-range bounce.
// s69: physical light units (r155+) made the 60cd beam ~2 lux at 12m —
// invisible — while the 5cd/2m headGlow halo dominated, so driving at night
// read as the car standing in its own pool of light with no beam ahead.
// Beam up to 260cd/1.1 decay so the 8-14m road pool actually paints; trim
// the halo so it reads as bounce, not a spotlight under the vehicle.
const headlightLight = new THREE.SpotLight(0xffe9a8, 0, 42, 0.5, 0.35, 1.1);
headlightLight.position.set(0, 1.3, 1.2);
headlightLight.target.position.set(0, 0, 12);
headlightLight.castShadow = false;
scene.add(headlightLight, headlightLight.target);
const headGlow = new THREE.PointLight(0xffe9a8, 0, 10, 1.6);
headGlow.position.set(0, 1.1, 1.6);
scene.add(headGlow);

function enterVehicle(v) {
  v.mode = 'player';
  state.driving = true;
  state.vehicle = v;
  player.setVisible(false);
  story.notify('jack', v.kind);
  // Stealing a patrol vehicle is its own crime (wrecking one is +2, s70):
  // first jack of each cruiser raises 2 stars and the chase starts at once.
  if (v.kind === 'police' && !v._jacked) {
    v._jacked = true;
    police.addCrime(2);
    addScore(120);
    toast('🚓 Grand theft: POLICE! +120');
  }
  v.onDriftScore = (dt) => {
    const pts = 60 * dt * (1 + Math.min(driftChain, 5) * 0.25);
    driftPending += pts;
    addScore(pts);
  };
  v.onCrash = (strength) => {
    shake = Math.max(shake, 0.3 + strength * 0.9);
    addScore(-Math.round(20 + strength * 80));
    toast('💥 Ouch!');
    audio.crash();
  };
  v.mesh.add(headlightLight, headlightLight.target, headGlow);
  // Restore full vehicle beam (on-foot mode runs a dim phone torch instead)
  headlightLight.distance = 42;
  headlightLight.angle = 0.5;
  headlightLight.penumbra = 0.35;
  el.vehicleName.textContent = v.spec.label;
  el.speedo.style.display = 'block';
  v.onForcedExit = () => {
    exitVehicle();
    player.applyImpact(new THREE.Vector3((Math.random() - 0.5) * 4, 0, (Math.random() - 0.5) * 4));
    shake = Math.max(shake, 0.8);
    toast('💥 BAIL OUT!');
  };
  toast(`${emojiFor(v.kind)} ${v.spec.label}`);
}

function exitVehicle() {
  const v = state.vehicle;
  v.mode = 'parked';
  v.onDriftScore = null;
  v.onCrash = null;
  v.onForcedExit = null;
  // Hop out on the left side (right-hand drive country!)
  const right = new THREE.Vector3(Math.cos(v.heading), 0, -Math.sin(v.heading));
  player.placeAt(v.pos.clone().addScaledVector(right, -(v.mesh.userData.radius + 1.2)), v.heading);
  player.setVisible(true);
  scene.add(headlightLight, headlightLight.target, headGlow);
  headlightLight.position.set(0, 1.3, 1.2);
  headlightLight.target.position.set(0, 0, 12);
  headGlow.position.set(0, 1.1, 1.6);
  state.driving = false;
  state.vehicle = null;
  el.speedo.style.display = 'none';
  el.vehicleName.textContent = 'On foot';
}

function emojiFor(kind) {
  return { scooter: '🛵', car: '🚗', micro: '🚐', tempo: '🛺', police: '🚓' }[kind] || '🚗';
}
// Respray palette = the fleet palette. Scooters roll scooter paints, tempos
// tempo paints, everything else CAR_COLORS (all exported from vehicles.js).
function vehicleResprayColors() {
  const v = state.vehicle;
  if (v.kind === 'scooter') return SCOOTER_COLORS;
  if (v.kind === 'tempo') return TEMPO_COLORS;
  return CAR_COLORS;
}

// ---------- Street markets ----------
const market = new StreetMarket(scene, city.obstacles);

// ---------- Baa's chai stop ----------
const chaiStop = new ChaiStop(scene, city.obstacles, city.plazaCenter.clone().add(new THREE.Vector3(-14, 0, 14)));
const shops = new Shops(scene, city.obstacles);
shops.onAction = (def, vehicle, ctx) => {
  if (def.kind === 'paint') {
    if (state.cash < def.price) { toast('💸 Need ₨120 for paint!'); return; }
    addCash(-def.price);
    // s40: the respray used to roll a raw setHSL(hue, 0.75, 0.55) — a random
    // SATURATED toy colour off-palette with the s35 dusty fleet. Roll the
    // game's own palette instead (black lifted per the s38 note).
    const palette = vehicleResprayColors();
    vehicle.mesh.userData.paint.color.setHex(palette[Math.floor(Math.random() * palette.length)]);
    // keep the damage-soot base honest: the paint material's original IS the new colour
    if (vehicle._sootCache) {
      const e = vehicle._sootCache.find(([m]) => m === vehicle.mesh.userData.paint);
      if (e) e[1].copy(vehicle.mesh.userData.paint.color);
      vehicle.applyDamageLook();
    }
    police.wanted = 0;
    police.onWantedChange(0);
    toast(`🎨 Resprayed! The police lost you.`, 1600);
    audio.pickupDing();
  } else if (def.kind === 'repair') {
    const missing = 100 - vehicle.health;
    const cost = Math.max(60, Math.round(missing * 3));
    if (state.cash < cost) { toast(`💸 Repair costs ₨${cost}!`); return; }
    addCash(-cost);
    vehicle.health = 100;
    vehicle.puncture = 0;
    vehicle.applyDamageLook();
    toast(`🔧 Repaired! -₨${cost}`, 1500);
    audio.pickupDing();
  } else if (def.kind === 'garage') {
    if (state.cash < def.price) { toast('💸 A new ride costs ₨900!'); return; }
    addCash(-def.price);
    const kind = ['car', 'micro', 'tempo'][Math.floor(Math.random() * 3)];
    const v = new Vehicle(kind, 'parked');
    v.parkAt(shops.shops[2].world.clone().add(new THREE.Vector3(2.5, 0, 2)), Math.PI / 2);
    vehicles.add(v);
    toast(`🚗 Your ${v.spec.label} is ready!`, 1800);
    audio.deliverFanfare();
  }
};
chaiStop.onChai = () => {
  addCash(60);
  addScore(80);
  driftChain = 0;
  driftPending = 0;
  toast('☕ Chai break! +₨60');
  audio.pickupDing();
};

// ---------- Tempo parades ----------
const swarm = new TempoSwarm(scene);
swarm.onSwarm = (count) => {
  toast('🛺 TEMPO PARADE!', 1500);
  audio.chaosSting();
};

// ---------- Missions ----------
const missions = new Missions(scene);
missions.camera = camera; // for arrow proximity scaling
const elMission = {
  panel: document.getElementById('mission'),
  text: document.getElementById('missionText'),
  timer: document.getElementById('missionTimer'),
};
missions.onPickup = () => {
  addScore(50);
  toast('📦 Parcel picked up!');
  audio.pickupDing();
};
missions.onDeliver = (reward) => {
  addCash(reward);
  addScore(200);
  toast(`✅ Delivered! +₨${reward}`);
  fireworks.celebrate(focus().pos);
  audio.deliverFanfare();
};
missions.onExpire = () => {
  toast('⏰ Too late! New job incoming…');
  audio.bell();
};

// ---------- Drift combo banking ----------
let driftChain = 0;
let driftPending = 0;
setInterval(() => {
  const v = state.vehicle;
  if (driftPending > 8 && v && !v.drifting && !v.spinTimer) {
    driftChain += 1;
    toast(`🏎️ Drift +${Math.round(driftPending)}${driftChain > 1 ? ` (x${driftChain})` : ''}`, 900);
    driftPending = 0;
  } else if (v && !v.drifting) {
    driftPending = Math.max(0, driftPending - 1);
    if (driftPending <= 0) driftChain = 0;
  }
}, 250);

// ---------- Fireworks ----------
const fireworks = new Fireworks(scene);
let chaosCooldown = 0;
fireworks.onExplode = (pos, isChaos) => {
  shake = Math.max(shake, 0.25);
  audio.explosion(focus().pos.distanceTo(pos));
  if (isChaos) {
    addScore(30);
    if (Math.random() < 0.3) toast('🎆 CHAOS! +30', 700);
  }
};

// ---------- Day/night ----------
const dayNight = new DayNight({
  scene, sky: scene.background, fog: scene.fog, hemi, sun,
  buildingMats: city.buildingMats, headlight: headlightLight, groundMat: ground.material,
});
const urlTime = new URLSearchParams(location.search).get('time');
if (urlTime) dayNight.time = parseFloat(urlTime) || 0;

// ---------- Monsoon + weather polish ----------
const monsoon = new Monsoon(scene);
const weatherFX = new WeatherFX(scene, { roads, roadHalf: ROAD_HALF });
const urlRain = new URLSearchParams(location.search).get('rain');
if (urlRain === '1') { monsoon.state = 'rain'; monsoon.timer = 9999; monsoon.rain = 0.9; }

// ---------- Camera follow ----------
const camPos = new THREE.Vector3(0, 6, -10);
const camTarget = new THREE.Vector3(0, 1.2, 0);
let shake = 0;

// Pull the camera boom in when a building blocks the line of sight.
// Obstacles are AABBs ({x, z, hw, hz}); sampling the boom is plenty cheap
// and avoids a raycaster against the whole city.
function clipBoom(from, to) {
  const steps = 12;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const x = from.x + (to.x - from.x) * t;
    const z = from.z + (to.z - from.z) * t;
    for (const o of city.obstacles) {
      if (Math.abs(x - o.x) < o.hw + 0.5 && Math.abs(z - o.z) < o.hz + 0.5) {
        return _boomTmp.lerpVectors(from, to, Math.max((i - 1) / steps, 0.15));
      }
    }
  }
  return to;
}
const _boomTmp = new THREE.Vector3();

function updateCamera(dt) {
  const f = focus();
  let up = 3.4, back = 6;
  let speed01 = 0;
  if (state.driving) {
    const v = state.vehicle;
    speed01 = Math.min(1, v.speed / v.spec.maxSpeed);
    // Boom stretches and drops as you speed up — reads as velocity
    up = v.spec.camUp + speed01 * 0.5;
    back = v.spec.camBack + speed01 * 3.2;
  }
  // FOV kick with speed
  const targetFov = 62 + (state.driving ? speed01 * 11 : 0);
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 1 - Math.pow(0.08, dt));
    camera.updateProjectionMatrix();
  }
  const offset = new THREE.Vector3(0, up, -back).applyQuaternion(f.model.quaternion).add(f.pos);
  camPos.lerp(clipBoom(f.pos, offset), 1 - Math.pow(0.0008, dt));
  // Look further ahead the faster you go
  const ahead = state.driving ? 3 + speed01 * 6 : 3;
  const look = new THREE.Vector3(0, 1.4, ahead).applyQuaternion(f.model.quaternion).add(f.pos);
  camTarget.lerp(look, 1 - Math.pow(0.0001, dt));
  camera.position.copy(camPos);
  if (shake > 0) {
    shake = Math.max(0, shake - dt * 2.2);
    camera.position.x += (Math.random() - 0.5) * shake * shakeMult;
    camera.position.y += (Math.random() - 0.5) * shake * 0.6 * shakeMult;
    camera.position.z += (Math.random() - 0.5) * shake * shakeMult;
  }
  camera.lookAt(camTarget);
  setCameraBillboard(camera.quaternion);
}

// ---------- Input ----------
const input = new Input();
const IS_TOUCH = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
if (IS_TOUCH) {
  input.bindTouchButtons();
}

// ---------- Minimap / audio ----------
const minimap = new Minimap(document.getElementById('minimap'));
const audio = new GameAudio();
const radio = new Radio();
const settings = new Settings();
let shakeMult = settings.get('shake') ? 1 : 0;

function applySettings() {
  sun.castShadow = !!settings.get('shadows');
  if (audio.master) audio.master.gain.value = settings.get('volume') * 0.5;
  shakeMult = settings.get('shake') ? 1 : 0;
  for (const id of ['setShadows', 'setShadows2']) {
    const b = document.getElementById(id);
    if (b) b.textContent = settings.get('shadows') ? 'HIGH' : 'OFF';
  }
  for (const id of ['setShake', 'setShake2']) {
    const b = document.getElementById(id);
    if (b) b.textContent = settings.get('shake') ? 'ON' : 'OFF';
  }
  for (const id of ['setVolume', 'setVolume2']) {
    const s = document.getElementById(id);
    if (s) s.value = Math.round(settings.get('volume') * 100);
  }
}
const elRadio = document.getElementById('radioLine');
function flipRadio() {
  const idx = radio.cycle();
  elRadio.textContent = idx === 0
    ? (IS_TOUCH ? '📻 Radio off (tap)' : '📻 Radio off (R)')
    : radio.name;
  toast(elRadio.textContent, 1000);
}
elRadio.addEventListener('pointerdown', (e) => { e.preventDefault(); flipRadio(); });
if (IS_TOUCH) elRadio.textContent = '📻 Radio off (tap)';

// ---------- Story campaign ----------
const story = new Story(scene, city.obstacles);
const elStory = {
  panel: document.getElementById('story'),
  text: document.getElementById('storyText'),
  dialog: document.getElementById('dialog'),
  dialogName: document.getElementById('dialogName'),
  dialogLine: document.getElementById('dialogLine'),
};
story.onDialog = (giver, line) => {
  elStory.dialog.style.display = 'block';
  elStory.dialogName.textContent = giver;
  elStory.dialogLine.textContent = line;
  audio.pickupDing();
};
story.onDialogEnd = () => {
  elStory.dialog.style.display = 'none';
};
story.onObjective = (text) => {
  elStory.panel.style.display = text ? 'block' : 'none';
  elStory.text.textContent = text;
};
story.onReward = (amount, id) => {
  if (id === 'ALL-DONE') {
    toast('👑 KAJU: KATHMANDU KING! Campaign complete!', 3500);
    audio.deliverFanfare();
    fireworks.celebrate(focus().pos);
    return;
  }
  addCash(amount);
  addScore(300);
  toast(`✅ Job done! +₨${amount}`, 1600);
  fireworks.celebrate(focus().pos);
  audio.deliverFanfare();
};
story.onEvent = (type, info) => {
  if (type === 'fail') toast(`😬 ${info} is not impressed. Try again!`, 1800);
};

// ---------- Police / wanted ----------
const police = new PoliceSystem(scene, vehicles, city.obstacles, audio, city.plazaCenter);
// Ramp footprints deflect cruisers too (they charge direct inside 25m — a
// ramp mid-street would otherwise be driven straight through).
police.obstacles.push(...stunts.obstacles);
const elStars = document.getElementById('stars');
function starsLabel(n) { return '★'.repeat(n) + '☆'.repeat(5 - n); }
police.onWantedChange = (n) => {
  elStars.textContent = starsLabel(n);
  elStars.classList.toggle('hot', n > 0);
  if (n > 0) toast(`🚨 WANTED! ${starsLabel(n)}`, 1400);
};
police.onBusted = (fine) => {
  addCash(-fine);
  // s40: the arrest gets a real moment — full-width band + the held cruiser
  // tableau (police.js) — instead of a 2.2s chai-break toast while every
  // cruiser popped out of existence.
  const elBusted = document.getElementById('busted');
  document.getElementById('bustedFine').textContent = `FINE ₨${fine}`;
  // s43: the band was NEVER visible — index.html's inline style="display:none"
  // beat the CSS flex display, so `.show` raised the opacity of a hidden div.
  elBusted.style.display = 'flex';
  elBusted.classList.add('show');
  setTimeout(() => { elBusted.classList.remove('show'); elBusted.style.display = 'none'; }, 2800);
  audio.crash();
  audio.setSiren(false);
};
police.getCash = () => state.cash;
police.onRoadblockHit = () => {
  toast('🌵 SPIKES! Nakabandi got your tyres!', 1800);
  audio.crash();
  shake = Math.max(shake, 0.5);
  addScore(-40);
};

// ---------- Main loop ----------
const clock = new THREE.Clock();
const _tmp = new THREE.Vector3();
const _tmpColor = new THREE.Color();
const _rainSky = new THREE.Color(0x5d6e80);
// s47b: high-camera valley haze — pale warm dust (see applyFog OCEAN FIX).
const _fogDustHigh = new THREE.Color(0xded8c8);
// s96: the whole road ALBEDO SCALE sat 2-3x below real asphalt, and the
// s95 probes only half-saw it. Micro material matrix (tools/tmp/s96_micromat:
// Lambert white / colored / x-map against the same hemi — every value lands
// on the linear-math prediction, so the pipeline is honest) + an in-scene
// white reference quad (227 at road level while the road rendered 0-2):
// the asphalt canvas contributes a linear factor of only ~0.078, so dry
// albedo was 0.70x0.078 = 0.031 and the s95 wet target took it to 0.017 —
// 4-6x darker than real worn asphalt (0.06-0.12). Under rain's dimmed sun +
// street shadow + ACES the pixels crush to 0-2 while the zebra paint
// (albedo 0.69, 35x brighter) stays lit — the "black slab street". No wet
// target can fix that while wet <= dry, so the DRY scale itself rises to
// albedo ~0.05 and wet keeps a physical ~0.72 ratio (wet asphalt keeps
// 60-80% diffuse; the wet READ comes from roughness, not 4x darkening).
const _roadDryColor = new THREE.Color(0xdcd4c2);
// s50: weatherfx used to re-lerp this same material color toward its own
// 0x707a86 after this block every frame — two owners, tug-of-war tone; the
// old 0x575349 target also read as a textureless BLACK slab in the s50
// evidence (aggregate gone). Wet asphalt keeps ~half its albedo and its
// surface pattern, so the target lifts and the lerp eases.
// s63: retargeted after the dry albedo dropped to 0xb3aa99 (same ~0.53 ratio).
// s95: lifted to ~0.63 — the s50 ratio plus the grade's navy-black floor made
// every shadowed wet street read as a black slab (s95_passab evidence; grade
// floor fixed separately in post.js, this keeps the shadowed wet road from
// sitting AT the crush point).
// s96: re-targeted onto the raised dry scale (see _roadDryColor) — the blend
// (k*0.66 toward this) now lands at ~0.72 of dry albedo, real wet-asphalt
// diffuse, instead of ~0.55 of an already-too-dark dry.
const _roadWetColor = new THREE.Color(0xaea89a);

// s46: fog targets extracted so the screenshot harness can step fog against
// an arbitrary camera placement (window.__applyFog) without a live tick.
function applyFog(dt) {
  if (monsoon.rain > 0.02) {
    scene.background.lerp(_rainSky, monsoon.rain * 0.75);
    scene.fog.color.lerp(_rainSky, monsoon.rain * 0.75);
    scene.fog.near = THREE.MathUtils.lerp(scene.fog.near, 18, monsoon.rain * 0.9);
    scene.fog.far = THREE.MathUtils.lerp(scene.fog.far, 110, monsoon.rain * 0.9);
  } else {
    // s46: fog far scales with CAMERA HEIGHT. The fixed 470 far fogged
    // the whole city into one flat blue disc from any high view (the
    // s46 aerial_high verdict) while street level was tuned correctly.
    // Street cam ~2 m keeps 70/470; a 400 m camera gets 70/900 so the
    // district reads as a lit model under haze instead of soup.
    const farT = THREE.MathUtils.smoothstep(camera.position.y, 30, 300);
    scene.fog.near = THREE.MathUtils.lerp(scene.fog.near, 70, 1 - Math.pow(0.3, dt));
    // s48: 430 farT capped fog far at 900 — from a 430 m aerial the giants
    // (dist ~1200+) sat at 100% fog and the range was INVISIBLE (s48 aerial
    // verdict: city floating on a tan void). 470+1200*farT keeps the range
    // faintly readable from the air; the 2600 m apron still converges
    // (dist ~3000 -> fogF 1.75), so the disc-edge fix holds.
    scene.fog.far = THREE.MathUtils.lerp(scene.fog.far, 470 + 1200 * farT, 1 - Math.pow(0.3, dt));
    // s47b OCEAN FIX: the aerial ring fix synced the haze COLORS, but noon
    // fog is still sky-blue — so the fully-hazed ring beyond r~500 converged
    // to saturated BLUE while everything inside stayed dusty tan, and the
    // aerial read as a tan island in a blue sea (s47b aerial_high). From a
    // high camera the whole valley floor sits under one pale dust veil
    // (real valley haze is dust, not sky), so the fog colour goes dusty
    // with the same height curve that stretches fog far. Street cams are
    // untouched (farT = 0 down here).
    scene.fog.color.lerp(_fogDustHigh, farT * 0.82 * (1 - Math.pow(0.3, dt)));
    // The ridgefield's haze anchor tracks the same curve — one source of
    // truth so high cameras see the plain converge on full haze.
    // s48 DARK-WALL FIX: the -235 anchor subtracted the city's radius from
    // every fragment distance, so a camera AT the city edge (a real gameplay
    // pose — WORLD.half is 244) got dist~0 to the mountain front: zero haze,
    // zero contrast compression, one dark crisp slate wall (s48 east_eye).
    // The anchor now also shrinks as the camera moves outward, while
    // uHazeBase itself keeps gating the fog-parity/tint terms (hbK).
    if (sky && sky.field) {
      const camR = Math.hypot(camera.position.x, camera.position.z);
      const edgeK = THREE.MathUtils.smoothstep(camR, 100, 225);
      const anchor = 235 * (1 - farT) * (1 - edgeK);
      sky.field.uniforms.uHazeBase.value = 235 * (1 - farT);
      sky.field.uniforms.uHazeAnchor.value = anchor;
    }
  }
  // s47 AERIAL RING FIX: the ridgefield hazed toward the DOME horizon tone
  // while the base ground plane inside its inner edge hazed with scene.fog
  // (daynight lerps it 45% toward warm FOG_DUST) — two different haze
  // colours meeting at r~336-500 drew a crisp circular ring in every aerial
  // (s47 rim verdicts; the "disc edge" was this seam, not the mesh edge).
  // The ridge now hazes toward the SAME colour as everything else, and
  // applyFog is the one place the harness also steps.
  if (sky && sky.field) {
    sky.field.uniforms.uHazeColor.value.copy(scene.fog.color);
    // s47b FOG PARITY: the ridge plain melts with the scene fog's own
    // near/far from high cameras (see FIELD_FRAG) — keep them in lockstep.
    sky.field.uniforms.uFogNear.value = scene.fog.near;
    sky.field.uniforms.uFogFar.value = scene.fog.far;
  }
  // s47: the dome's below-horizon band paints the fog colour too (see
  // DOME_FRAG) so the sliver past the ridge apron never reads as an edge.
  if (sky && sky.domeUniforms) sky.domeUniforms.uFogColor.value.copy(scene.fog.color);
}
window.__applyFog = applyFog;

let minimapTick = 0;
let loopErrLogged = 0;
let smokeCd = 0;
let aiSmokeCd = 0;
// Adaptive resolution: ease pixel ratio down when frames run long (weak phones),
// back up when there's headroom.
let frameAvg = 16;
let dprScale = 1;
let bootGrace = 3; // seconds before auto-quality is allowed to kick in

function adaptPerf(frameMs, dt) {
  frameAvg = frameAvg * 0.95 + frameMs * 0.05;
  // Startup churn (asset warm-up, shader compile) shouldn't downgrade quality;
  // it also caused stale-frame artifacts in early screenshots.
  if (bootGrace > 0) {
    bootGrace -= dt;
    frameAvg = 16;
    return;
  }
  const cap = Math.min(window.devicePixelRatio, isCoarse ? 1.5 : 2);
  if (frameAvg > 24 && dprScale > 0.7) {
    dprScale = Math.max(0.7, dprScale - 0.1);
    renderer.setPixelRatio(cap * dprScale);
    post.setPixelRatio(cap * dprScale);
    frameAvg = 16;
  } else if (frameAvg < 13 && dprScale < 1) {
    dprScale = Math.min(1, dprScale + 0.05);
    renderer.setPixelRatio(cap * dprScale);
    post.setPixelRatio(cap * dprScale);
    frameAvg = 16;
  }
}
// s44: distance-cull the static chunk meshes. Frustum culling alone stopped
// paying once the city grew past the fog band (the old 9x9 fit corner-to-
// corner inside fog far 470 — the 11x11 diagonal is 650m, so a street view
// kept half the city in frustum behind the haze). Chunks hide beyond
// STATIC_FAR (fog factor ~0.7 there — the pop reads as haze shimmer) with a
// 25m hysteresis band so pacing traffic can't flicker a chunk on/off.
const STATIC_FAR = isCoarse ? 330 : 390;
const STATIC_HYST = 25;
const _csC = new THREE.Vector3();
function cullStatic(camPos) {
  const meshes = city.staticMeshes;
  for (let i = 0; i < meshes.length; i++) {
    const m = meshes[i];
    const bs = m.geometry.boundingSphere;
    if (!bs) { m.visible = true; continue; }
    _csC.copy(bs.center).sub(camPos);
    const d = _csC.length() - bs.radius;
    if (m.visible) m.visible = d < STATIC_FAR;
    else m.visible = d < STATIC_FAR - STATIC_HYST;
  }
}

let shaderCheckLeft = 600;             // ~10s of frames: lazy programs all compiled by then
const shaderFailLogged = new Set();

function tick() {
  const t0 = performance.now();
  let dt = 0;
  try {
    dt = Math.min(clock.getDelta(), 0.05);
    if (!paused) step(dt);
  } catch (err) {
    if (loopErrLogged < 3) { console.error('tick error:', err); loopErrLogged++; }
  }
  cullStatic(focus().pos);
  adaptPerf(performance.now() - t0, dt);
  post.composer.render();
  // s79 SHADER SELF-CHECK: a failed GLSL compile makes three.js drop the
  // draw SILENTLY (one console.error at first use) — the s79 ridge regression
  // erased every mountain for a whole session behind exactly that. After the
  // first real frame, demand that every program compiled; a failure is
  // surfaced every frame until fixed so no gate or sweep can miss it.
  if (shaderCheckLeft > 0) {
    shaderCheckLeft--;
    for (const p of renderer.info.programs || []) {
      if (p.diagnostics && !shaderFailLogged.has(p.id)) {
        shaderFailLogged.add(p.id);
        console.error('SHADER COMPILE FAILED:', p.name || p.id,
          (p.diagnostics.fragmentShader?.log || p.diagnostics.vertexShader?.log || '').slice(0, 400));
      }
    }
  }
  window.__frameN = (window.__frameN || 0) + 1; // probe hook: harness waits on real rendered frames
  requestAnimationFrame(tick);
}

function step(dt) {
  {
    const actions = input.update();
    // Enter / exit vehicles
    if (actions.enter) {
      if (state.driving) exitVehicle();
      else {
        const near = vehicles.nearest(player.pos, 3.2);
        if (near) enterVehicle(near);
        else toast('🚶 No vehicle nearby');
      }
    }
    // s27 affordance: name the vehicle you're standing beside (see
    // updateEnterHint) + drop driving-only buttons while on foot
    elTouch.classList.toggle('onFoot', !state.driving);
    updateEnterHint(state.driving ? null : vehicles.nearest(player.pos, 3.2));

    const f = focus();
    if (state.driving) {
      const v = state.vehicle;
      v.updatePlayer(dt, input, smoke);
      const hit = collideCircle(v.pos, v.mesh.userData.radius * 0.75, city.obstacles);
      if (hit) {
        const vn = v.vel.dot(hit);
        if (vn < 0) v.vel.addScaledVector(hit, -vn);
        if (v.crashCd <= 0) {
          v.applyImpact(hit.clone().multiplyScalar(2.5), 0.4);
          if (v.speed > 10) v.takeDamage(v.speed * 0.5);
        }
      }
      v.pos.x = THREE.MathUtils.clamp(v.pos.x, -WORLD.half, WORLD.half);
      v.pos.z = THREE.MathUtils.clamp(v.pos.z, -WORLD.half, WORLD.half);
    } else {
      player.update(dt, input, { x: WORLD.half, z: WORLD.half });
      collideCircle(player.pos, 0.5, city.obstacles);
      // On-foot headlight follows the player (a light parked at the origin
      // blasted random facade pieces with a 60-intensity beam at night)
      headlightLight.position.set(player.pos.x, 1.3, player.pos.z);
      headlightLight.target.position.set(
        player.pos.x + Math.sin(player.heading ?? 0) * 10,
        0,
        player.pos.z + Math.cos(player.heading ?? 0) * 10
      );
      headGlow.position.set(player.pos.x, 1.1, player.pos.z);
    }

    trafficLights.update(dt, dayNight.nightFactor);
    vehicles.update(dt, f.pos, swarm.convoy);
    swarm.update(dt, f.pos, vehicles.vehicles);
    cows.update(dt, clock.elapsedTime, dayNight.nightFactor);

    // Vehicle collisions with the focus. s72: an AI vehicle ramming a
    // STANDING on-foot player charged the player -30 + wanted (repro'd 1 in
    // 5 fresh loads at spawn) — the "watch it" penalty is for walking into
    // traffic, not for being hit while still. Still on foot = shoved, not
    // fined. (0.8 m/s ~ idle threshold; a walking player is ~2+ m/s.)
    const onFootStill = !state.driving && player.vel.lengthSq() < 0.64;
    const tv = vehicles.collidePlayer(f.pos, state.driving ? state.vehicle.mesh.userData.radius * 0.75 : 0.5, state.vehicle);
    if (tv && f.crashCd <= 0) {
      const isCop = tv.vehicle.kind === 'police';
      if (state.driving) {
        state.vehicle.applyImpact(tv.normal.clone().multiplyScalar(6), 0.5);
        addScore(-120);
        toast(isCop ? '🚓 Rammed the police!' : '🚗 Crash! -120');
        police.addCrime(isCop ? 1.2 : 0.6);
        // Both sides take damage from the impact
        const mySpeed = state.vehicle.speed;
        tv.vehicle.takeDamage(8 + mySpeed * 0.8);
        state.vehicle.takeDamage(mySpeed * 0.5);
      } else {
        player.applyImpact(tv.normal.clone().multiplyScalar(3));
        if (!onFootStill) {
          addScore(-30);
          toast(isCop ? '🚓 Out of my way!' : '🚗 Hey! Watch it! -30');
          police.addCrime(isCop ? 0.8 : 0.3);
        } else {
          toast(isCop ? '🚓 Out of my way!' : '🚗 Hey! Watch it!');
        }
      }
    }
    const cow = cows.collidePlayer(f.pos, state.driving ? state.vehicle.mesh.userData.radius * 0.75 : 0.5);
    if (cow && f.crashCd <= 0) {
      if (state.driving) {
        state.vehicle.applyImpact(new THREE.Vector3(state.vehicle.vel.x, 0, state.vehicle.vel.z).multiplyScalar(-0.8), 0.9);
        addScore(-150);
        toast('🐄 MOOO! The police DID notice!');
        audio.moo();
        audio.bell();
        police.addCrime(0.5);
      } else {
        player.applyImpact(new THREE.Vector3(player.vel.x, 0, player.vel.z).multiplyScalar(-0.8));
        if (!onFootStill) { addScore(-50); police.addCrime(0.5); toast('🐄 MOOO! The police DID notice!'); }
      }
    }
    const sv = swarm.collidePlayer(f.pos, state.driving ? state.vehicle.mesh.userData.radius * 0.75 : 0.5);
    if (sv && f.crashCd <= 0) {
      if (state.driving) {
        state.vehicle.applyImpact(sv.normal.clone().multiplyScalar(7), 0.6);
        addScore(-150);
        toast('🛺 Tempo hit! -150');
        police.addCrime(0.4);
      } else {
        player.applyImpact(sv.normal.clone().multiplyScalar(3));
        if (!onFootStill) {
          addScore(-30);
          toast('🛺 Tempo hit! -30');
          police.addCrime(0.3);
        } else {
          toast('🛺 Tempo hit!');
        }
      }
    }

    const pd = police.update(dt, f.pos, state.driving ? state.vehicle : null);
    story.update(dt, f.pos, {
      driving: state.driving,
      vehicleKmh: state.driving ? state.vehicle.speed * 3.6 : 0,
      stars: police.stars,
    });
    peds.update(dt, clock.elapsedTime, f.pos, state.driving ? state.vehicle.speed : 0, dayNight.nightFactor);
    const bumped = peds.collidePlayer(f.pos, state.driving ? state.vehicle.mesh.userData.radius * 0.75 : 0.5);
    if (bumped && bumped.hitCd === 1.2) {
      if (state.driving) {
        addScore(-40);
        police.addCrime(0.2);
        toast('🙅 Aiyo! Watch where you drive! -40');
        audio.bell();
      } else {
        toast('🙏 Sorry, dai!');
      }
    }

    chaiStop.update(dt, f.pos, f, clock.elapsedTime);
    market.update(dt, f.pos, dayNight.nightFactor);
    shops.update(dt, f.pos, { driving: state.driving, vehicle: state.vehicle, night: dayNight.nightFactor });
    races.update(dt, f.pos, state.driving);
    // Gameplay markers dim their glow in daylight (s13: additive marker
    // pillars read as glowing slabs at noon — same class as the s12 fixes)
    races.nightFactor = dayNight.nightFactor;
    story.nightFactor = dayNight.nightFactor;
    missions.nightFactor = dayNight.nightFactor;
    // s65: markers dim under rain gloom too (the wet road is dark; full-noon
    // rings read as luminous props against it)
    races.rainFactor = monsoon.rain;
    story.rainFactor = monsoon.rain;
    missions.rainFactor = monsoon.rain;
    if (state.driving) stunts.update(dt, state.vehicle);
    missions.update(dt, f.pos, clock.elapsedTime);

    monsoon.update(dt, f.pos, dayNight.nightFactor);
    if (state.driving) state.vehicle.grip = monsoon.gripFactor;
    dayNight.rainDim = monsoon.rain;
    // s58: the ridgefield runs fog:false with its own clear-day exp haze
    // (uHazeK 1/560), so a downpour compressed the city fog to far=110 while
    // the mountains stayed bright and crisp behind the gloom. Thicken the
    // ridge haze with the same rain so the range sinks into the rain sky.
    if (sky && sky.field) sky.field.uniforms.uHazeK.value = (1 / 560) + monsoon.rain * (1 / 110);
    // Wet asphalt: rain darkens the surface and drops roughness so the
    // wheel-track lanes (already the smoothest cells in the roughness map)
    // catch specular from headlights and lamps — the #1 "wet street" read.
    // s31 evidence: the monsoon previously left the road matte-dry.
    {
      const k = monsoon.rain;
      const dry = _roadDryColor, wet = _roadWetColor;
      for (const m of city.roadMats) {
        m.color.copy(dry).lerp(wet, k * 0.66);
        m.roughness = 1.0 - k * 0.62;
      }
    }
    dayNight.update(dt);
    weatherFX.nightFactor = dayNight.nightFactor;
    weatherFX.update(dt, f.pos, monsoon.rain, dayNight.sunHeight);
    {
      const wEl = document.getElementById('weather');
      const mLabel = monsoon.label;
      // Raining at noon under a ☀️ Day icon read as a UI bug — dull the sun
      // glyph whenever the monsoon label is up.
      const base = mLabel
        ? `${mLabel} · ${dayNight.label.replace('☀️', '🌥️')}`
        : dayNight.label;
      wEl.textContent = dayNight.loadshedding ? `🕯️ Loadshedding · ${base}` : base;
      if (monsoon.rain > 0.02) {
        scene.background.lerp(_rainSky, monsoon.rain * 0.75);
        scene.fog.color.lerp(_rainSky, monsoon.rain * 0.75);
      }
      applyFog(dt);
    }
    if (state.driving) {
      headlightLight.intensity = dayNight.nightFactor * 260;
      headGlow.intensity = dayNight.nightFactor * 2.2;
    } else {
      // On foot: a phone torch, not headlights — the full 60-intensity beam
      // flooded half the street white around the player at night. Keep the
      // center under ~1.0 too: 8 at 1.5m decayed past white and re-created
      // the flood pool directly underfoot.
      // Dial the torch way down: at 1.8 int / 15m the beam stamped a ~6m
      // milky-white disc on the road (worse than no light at all). This is a
      // phone torch, not a floodlight — a soft pool just ahead of the feet.
      headlightLight.intensity = dayNight.nightFactor * 0.5;
      headlightLight.distance = 9;
      headlightLight.angle = 0.52;
      headlightLight.penumbra = 1.0;
      headlightLight.target.position.set(
        player.pos.x + Math.sin(player.heading ?? 0) * 6,
        0,
        player.pos.z + Math.cos(player.heading ?? 0) * 6
      );
      headGlow.intensity = dayNight.nightFactor * 0.22;
    }
    // Vehicle lights: running tails/headlamp glow at night, brake flare, dead
    // when the vehicle is a wreck.
    {
      const night = dayNight.nightFactor;
      for (const v of vehicles.vehicles) {
        // Parked vehicles sit dark — a kerb row of running lamps read as
        // glowing toys at night (s38). Lamps light up on entry (mode change).
        const parked = v.mode === 'parked';
        if (v.tailMat) v.tailMat.emissiveIntensity = v.wrecked ? 0 : (v.braking ? 2.4 : (parked ? 0.05 : 0.2 + night * 1.3));
        // Lamps sit dark in daylight — glowing yellow cubes at noon read toy
        if (v.headlight) v.headlight.emissiveIntensity = v.wrecked ? 0 : (parked ? 0.04 : 0.04 + night * 2.1);
        // s39 taxi roof sign: dim cream board in daylight, lit taxi sign at
        // night (real Kathmandu taxis run them all night). s42: PARKED taxis
        // kept a black-slab topper at night — the sign box is a light box,
        // it keeps a faint glow while parked (near-zero in daylight).
        if (v.signMat) for (const sm of v.signMat) sm.emissiveIntensity = v.wrecked ? 0 : (parked ? 0.03 + night * 0.55 : 0.05 + night * 2.2);
        // s70 lightbar dial (parked cruisers baked a constant 0.3 — the
        // daylight-glow class again). Parked: dim, night-lifted. Player-
        // driven: flash like a responding patrol (chase cruisers are
        // flashed by police.js). Wrecked bars go dark.
        if (v.lightbar && !v.wrecked) {
          if (v.mode === 'player') {
            const on = Math.floor(clock.elapsedTime * 5) % 2 === 0;
            v.lightbar[0].material.emissiveIntensity = on ? 1.6 : 0.1;
            v.lightbar[1].material.emissiveIntensity = on ? 0.1 : 1.6;
          } else if (parked) {
            v.lightbar[0].material.emissiveIntensity = 0.06 + night * 0.4;
            v.lightbar[1].material.emissiveIntensity = 0.06 + night * 0.4;
          }
        }
      }
      // s98: the tempo PARADE's lights were never dialed — convoy members
      // aren't in vehicles.vehicles, so their lamps sat at the material's
      // static base (0.2/0.15) all night: the procession was illegible after
      // dark. Members run BRIGHTER than traffic (a procession advertises
      // itself), with a warm cabin glow through the glass band; the lead's
      // marquee bulbs ignite (they run off the tempo's battery — they keep
      // burning through loadshedding, like the butter lamps).
      for (const v of swarm.convoy) {
        if (v.wrecked) continue;
        if (v.tailMat) v.tailMat.emissiveIntensity = v.braking ? 2.4 : 0.35 + night * 1.9;
        if (v.headlight) v.headlight.emissiveIntensity = 0.08 + night * 3.3;
        const wm = v.mesh && v.mesh.userData.winMat;
        if (wm) wm.emissiveIntensity = 0.1 + night * 1.15;
      }
      const pb = swarm.paradeBulbs;
      // s98 second judge: 3.1 still died at 40 m (bloom never engaged — the
      // plaza bulb cluster glows at the same range because ITS emissives go
      // HDR). 5.0 puts the garland where the bloom pass picks it up.
      if (pb) pb.emissiveIntensity = 0.25 + night * 5.0;
      // s98 judged: the bulb GARLAND read as a dot silhouette at 19 m —
      // sub-pixel spheres under the bloom threshold. The additive halo
      // sprite over the marquee carries the luminous read at distance
      // (street-lamp pool pattern). Tempo-battery powered like the bulbs:
      // survives loadshedding, so no glow-floor term here.
      const ph = swarm.paradeHalo;
      if (ph) ph.opacity = night * 0.85;
    }
    // Neon fades in at night; loadshedding browns it out. Past 1.0 the color
    // enters HDR range and the bloom pass makes signs/lamps glow.
    {
      const glow = dayNight.nightFactor * (dayNight.loadshedding ? 0.15 : 1);
      for (const m of city.neonMats) {
        m.color.setHex(m.userData.base).multiplyScalar(0.35 + glow * 1.35);
      }
      // Neon TRIM strips: dark glass in daylight (0.10 linear reads as a
      // muted colour stripe, not a glowing tube), full neon at night. Same
      // night ceiling as neonMats (0.35+1.35) so the dusk look is unchanged.
      // s81: trims rode the same `glow` as signs, so at golden hour
      // (nightFactor ~0.35) a rooftop strip rendered at 66% neon brightness
      // against a still-bright sky — sliced by a nearer roofline it read as
      // a floating glitch bar (s80_golden carry). A tube lights up when it
      // is DARK, later than painted boards: own smoothstep on real darkness.
      const trimGlow = THREE.MathUtils.smoothstep(dayNight.nightFactor, 0.55, 0.95)
        * (dayNight.loadshedding ? 0.15 : 1);
      for (const m of city.neonTrimMats) {
        m.color.setHex(m.userData.base).multiplyScalar(0.10 + trimGlow * 1.6);
      }
      // Painted signboards: near-full colour in daylight (a painted board is
      // NOT a neon tube — the neon floor rendered them as black voids with
      // the text crushed into it), lamp-lift at night.
      for (const m of city.signMatsList) {
        m.color.setHex(m.userData.base).multiplyScalar(0.85 + glow * 0.55);
      }
      // Workshop fascia signs (shops.js) — same painted-board dial
      for (const m of shopSignMats) {
        m.color.setHex(m.userData.base).multiplyScalar(0.85 + glow * 0.55);
      }
      // Prayer-flag cloth: the s35 night pass found banners glowing at full
      // brightness in pitch dark — luminous post-its on invisible wires.
      // Cloth is dark cloth at night: keep only ~12% of the day lift.
      for (const m of city.flagMats) {
        m.emissiveIntensity = 0.4 * (1 - dayNight.nightFactor * 0.88);
      }
      // Street-lamp light pools glow with the night, die in power cuts
      // (0.34: at 0.45 the additive quad + bloom blew to a white flood.
      // s47: mid-block pools at 0.34 were invisible over the old corner-only
      // spacing — 0.40 keeps the flood margin while the pool actually reads)
      if (city.lampPoolMat) city.lampPoolMat.opacity = glow * 0.40;
      // Stupa butter-lamp glow: warm pool of real light on the temple square.
      // Flames keep burning through loadshedding (half brightness), like a
      // real shrine that doesn't run off the grid.
      if (city.plazaLight) city.plazaLight.intensity =
        dayNight.nightFactor * (dayNight.loadshedding ? 4 : 9);
      // s42: the west pagoda + east stupa squares sat pitch black at night —
      // a shrine square is never unlit. Same dial as the hero plaza.
      for (const l of city.landmarkLights) {
        l.intensity = dayNight.nightFactor * (dayNight.loadshedding ? 3 : 7);
      }
      // Temple lattice windows: oil-lamp glow inside after dark.
      for (const m of city.templeGlowMats) {
        m.emissiveIntensity = 0.12 + dayNight.nightFactor * (dayNight.loadshedding ? 0.35 : 0.85);
      }
    }

    // Damaged vehicle smoke trail
    boomCd = Math.max(0, boomCd - dt);
    if (state.driving && state.vehicle.health < 55 && !state.vehicle.wrecked) {
      smokeCd -= dt;
      if (smokeCd <= 0) {
        smokeCd = state.vehicle.health < 25 ? 0.06 : 0.18;
        smoke.emit(_tmp.set(state.vehicle.pos.x, state.vehicle.pos.y + 0.8, state.vehicle.pos.z), null);
      }
    }
    // s33: rammed TRAFFIC smoked nothing (the emitter above only watched the
    // player's vehicle) — a beaten sedan sat factory-pristine and bone-dry.
    // Heavily damaged AI vehicles within 140m now leak smoke too.
    aiSmokeCd -= dt;
    if (aiSmokeCd <= 0) {
      aiSmokeCd = 0.15;
      for (const v of vehicles.vehicles) {
        if (v.wrecked || v.health >= 45 || v === state.vehicle) continue;
        if (v.pos.distanceTo(f.pos) > 140) continue;
        smoke.emit(_tmp.set(v.pos.x, v.pos.y + 0.8, v.pos.z), null);
        break; // one puff per tick
      }
    }
    explosions.nightFactor = dayNight.nightFactor;
    explosions.update(dt, camera.quaternion);

    // Wreck smolder
    for (let i = smolders.length - 1; i >= 0; i--) {
      const s = smolders[i];
      s.t -= dt;
      s.cd -= dt;
      if (s.cd <= 0) {
        s.cd = s.t > 6 ? 0.3 : 0.6;
        _tmp.set(s.pos.x + (Math.random() - 0.5) * 1.2, 1.0, s.pos.z + (Math.random() - 0.5) * 1.2);
        smoke.emit(_tmp, null, { color: 0x7a736c, scale: 0.7, life: 1.6 + Math.random(), rise: 1.4 });
      }
      if (s.t <= 0) smolders.splice(i, 1);
    }

    // Shadow camera + sky follow the focus
    sun.position.set(f.pos.x + dayNight.sunOffset.x, dayNight.sunOffset.y, f.pos.z + dayNight.sunOffset.z);
    sun.target.position.set(f.pos.x, 0, f.pos.z);
    const sunDirN = dayNight.sunOffset.clone().normalize();
    sky.update(camera, scene.background, dayNight.nightFactor, sunDirN, clock.elapsedTime, dayNight.sunsetK || 0, dayNight.effNight ?? dayNight.nightFactor);
    // s58: stars have no weather sense — a heavy downpour still showed a
    // starfield. Rain kills the faintest stars first.
    if (monsoon.rain > 0.02) sky.stars.material.opacity *= 1 - monsoon.rain * 0.95;
    sky.domeUniforms.uCloudAmt.value = Math.min(1.5, 0.9 + monsoon.rain * 0.8);
    // Clouds warm up as the sun drops; dome scatter tracks the same glow
    const sunWarm = 1 - THREE.MathUtils.clamp(dayNight.sunHeight * 1.8, 0, 1);
    sky.setSunTint(_tmpColor.setRGB(1, 1 - sunWarm * 0.25, 1 - sunWarm * 0.45), dayNight.sunHeight > 0 ? 1 : 0);
    sky.sunDisc.position.copy(camera.position).addScaledVector(sunDirN, 395);
    sky.sunDisc.material.opacity = THREE.MathUtils.clamp(dayNight.sunHeight * 4 + 0.15, 0, 1) * (1 - monsoon.rain * 0.9);
    // Moon rides opposite the sun, fading in as night falls. s33: the old
    // code mirrored the CLAMPED sunOffset — daynight clamps sunHeight to
    // 0.05 for the light rig, so the "sun" never sank and the moon NEVER
    // rose (it sat ~70deg below the horizon, invisible since creation).
    // Mirror the TRUE solar elevation instead: at midnight sunHeight=-0.98
    // puts the moon high overhead; at sunset it sits on the horizon.
    _tmp.set(dayNight.sunOffset.x, dayNight.sunHeight * 70 + 8, 24).normalize();
    sky.moonDisc.position.copy(camera.position).addScaledVector(_tmp, -395);
    sky.moonDisc.material.opacity = dayNight.nightFactor * (1 - monsoon.rain * 0.9);

    chaosCooldown = Math.max(0, chaosCooldown - dt);
    if (actions.firework && !fireworks.chaosActive && chaosCooldown <= 0) {
      fireworks.startChaos(12);
      chaosCooldown = 16;
      toast('🎆 FIREWORKS CHAOS!');
      audio.chaosSting();
      police.addCrime(1.2);
    }
    const _fwFwd = f.heading !== undefined
      ? { x: Math.sin(f.heading), z: Math.cos(f.heading) }
      : null;
    fireworks.update(dt, f.pos, (pos, radius) => {
      for (const v of vehicles.vehicles) {
        if (v !== state.vehicle && v.getPos(_tmp).distanceTo(pos) < radius) v.stopTimer = Math.max(v.stopTimer, 1.5);
      }
      for (const c of cows.cows) {
        if (c.pos.distanceTo(pos) < radius * 0.6) c.startle();
      }
      peds.scare(pos, radius);
    }, _fwFwd);
    elMission.panel.style.display = missions.state === 'idle' ? 'none' : 'block';
    if (missions.state !== 'idle') {
      elMission.text.textContent = missions.label;
      elMission.timer.textContent = missions.timer.toFixed(1);
      elMission.panel.classList.toggle('urgent', missions.timer < 8);
    }
    updateCamera(dt);

    if (state.driving) el.speedNum.textContent = String(Math.round(state.vehicle.speed * 3.6));
    elRace.textContent = races.hud;
    elRace.style.display = races.inviteVisible ? 'block' : 'none';
    if (actions.horn) {
      toast('📢 BEEEP!');
      audio.horn();
      peds.scare(f.pos, 14);
      for (const c of cows.cows) if (c.pos.distanceTo(f.pos) < 14) c.startle();
    }
    if (actions.radio) flipRadio();
    audio.setEngine(
      state.driving ? Math.min(1, state.vehicle.speed / state.vehicle.spec.maxSpeed) : 0,
      state.driving,
      state.driving && input.throttle > 0
    );
    audio.setRain(monsoon.rain);

    minimapTick = (minimapTick + 1) % 3;
    if (minimapTick === 0) minimap.draw(f, vehicles, cows, missions, police, story, city);
  }
}
// First frame starts after the whole module (menus, settings) is wired up.
requestAnimationFrame(() => tick());

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  post.setSize(window.innerWidth, window.innerHeight);
});

// ---------- Menus / pause ----------
const centerEl = document.getElementById('center');
const pauseEl = document.getElementById('pauseOverlay');
let paused = false;

function showPanel(which) {
  document.getElementById('controlsPanel').style.display = which === 'controls' ? 'block' : 'none';
  document.getElementById('settingsPanel').style.display = which === 'settings' ? 'block' : 'none';
  for (const b of document.querySelectorAll('.menuBtns')) {
    b.style.display = which ? 'none' : 'flex';
  }
  document.getElementById('titleKeys') && (document.getElementById('titleKeys').style.display = which ? 'none' : 'block');
}
document.getElementById('controlsBtn').addEventListener('click', () => showPanel('controls'));
document.getElementById('settingsBtn').addEventListener('click', () => showPanel('settings'));
for (const b of document.querySelectorAll('.backBtn')) {
  b.addEventListener('click', () => showPanel(null));
}

function bindSetting(id, fn) {
  document.getElementById(id).addEventListener('click', () => { fn(); applySettings(); });
}
bindSetting('setShadows', () => settings.set('shadows', !settings.get('shadows')));
bindSetting('setShadows2', () => settings.set('shadows', !settings.get('shadows')));
bindSetting('setShake', () => settings.set('shake', !settings.get('shake')));
bindSetting('setShake2', () => settings.set('shake', !settings.get('shake')));
for (const id of ['setVolume', 'setVolume2']) {
  document.getElementById(id).addEventListener('input', (e) => {
    settings.set('volume', e.target.value / 100);
    applySettings();
  });
}
applySettings();

function pauseGame() {
  if (!state.started || paused) return;
  paused = true;
  pauseEl.style.display = 'flex';
  document.getElementById('pauseSettings').style.display = 'none';
  audio.setEngine(0, false);
  audio.pause();
}
function resumeGame() {
  paused = false;
  pauseEl.style.display = 'none';
  audio.resume();
}
document.getElementById('pauseSettingsBtn').addEventListener('click', () => {
  const p = document.getElementById('pauseSettings');
  p.style.display = p.style.display === 'none' ? 'block' : 'none';
});
document.getElementById('resumeBtn').addEventListener('click', resumeGame);
document.getElementById('restartBtn').addEventListener('click', () => location.reload());
const pauseBtn = document.getElementById('btnPause');
if (pauseBtn) pauseBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); paused ? resumeGame() : pauseGame(); });
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') paused ? resumeGame() : pauseGame();
});

const startBtn = document.getElementById('startBtn');
startBtn.addEventListener('click', () => {
  centerEl.classList.add('hidden');
  document.getElementById('hud').classList.remove('prestart');
  state.started = true;
  audio.start();
  applySettings();
  radio.connect(audio.ctx, audio.master);
  radio.start();
});

// Debug/test hook
window.__game = { player, state, vehicles, missions, cows, city, chaiStop, swarm, focus, police, input, peds, story, shops, radio, races, stunts, explosions, fireworks, market, smoke, scene, camera, renderer, dayNight, post, assets: Assets, audio, THREE, sky, trafficLights, monsoon, heightAt };
window.THREE = THREE; // probe hook for tools/*.mjs raycasts
window.__setPaused = (v) => { paused = v; }; // probe hook: freeze the world
// probe hook: harness freeze() swaps requestAnimationFrame for a no-op, which
// strands the tick loop (the last tick scheduled through the no-op). After
// thawing, kick the loop so live frames resume without a page reload.
window.__kickLoop = () => requestAnimationFrame(tick);
// Probe hook: run one sim step deterministically (headless rAF fires at
// ~0.3fps or not at all — s31/s32 lesson; lighting changes need real steps)
window.__stepOnce = (dt = 1 / 30) => { try { step(dt); } catch (e) { console.error(e); } };

// Cheat: spawn a rideable vehicle for tests
window.__giveCar = () => {
  const v = vehicles.nearest(player.pos, 99999);
  if (v && !state.driving) enterVehicle(v);
  return state.vehicle ? state.vehicle.kind : null;
};

// Probe hook: spawn one parked vehicle of a kind (s62 fleet evidence tools —
// the fleet picks its model randomly, so tools force kinds from outside).
window.__spawnKind = (kind) => vehicles.add(new Vehicle(kind, 'parked'));

// Debug: how far each driver's head pokes above its vehicle body (world Y).
// Positive = head in the air above the roofline.
window.__driverProbe = () => {
  const out = [];
  for (const v of vehicles.vehicles) {
    if (!v.driver || !v.driver.parent) continue;
    v.mesh.updateMatrixWorld(true);
    const vb = new THREE.Box3().setFromObject(v.mesh);
    const db = new THREE.Box3().setFromObject(v.driver);
    out.push({ kind: v.kind, above: +(db.max.y - vb.max.y).toFixed(3) });
  }
  return out;
};
