import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { Assets } from './assets.js';

// City layout: square grid of roads. Roads every SPACING units, centered on 0.
export const SPACING = 46;
export const ROAD_HALF = 5;      // road width/2
export const GRID_N = 5;         // road lines from -GRID_N..GRID_N (s44: 9x9 -> 11x11)
export const WORLD_HALF = GRID_N * SPACING + 14;
// Index of the centre road line (= value 0) inside `roads`. s44 rule: any
// formula that used GRID_N as a roads[] INDEX was already world-stable
// (roads[GRID_N + k] === k * SPACING for any N) — CI exists for the handful
// of places that need the centre index directly.
export const CI = GRID_N;        // roads.length is always odd, so CI = GRID_N

export const roads = [];
// Blocks holding the west pagoda temple + east eyes stupa (s43: exported so
// the minimap can mark them instead of rendering a featureless dot field).
// Centre-relative so future grid growth keeps both at the same world spot.
export const LANDMARK_BLOCKS = [`${CI - 2},${CI - 2}`, `${CI + 1},${CI + 1}`];
for (let i = -GRID_N; i <= GRID_N; i++) roads.push(i * SPACING);

// Facade variants (all canvas-painted, original art). One tile = 2 stories
// x 4 window bays (~8m x 7m of wall) so window rows line up with real
// storeys and read cleanly at distance. Windows double as the emissive map
// so DayNight can light them up at night.
function makeFacadeTexture({ wall, brick, trim, frame = null }) {
  const W = 256, H = 256;
  const STORY = 128;         // px per storey (3.5m)
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const shade = (hex, k) => {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.min(255, Math.round(((n >> 16) & 255) * k));
    const g = Math.min(255, Math.round(((n >> 8) & 255) * k));
    const b = Math.min(255, Math.round((n & 255) * k));
    return `rgb(${r},${g},${b})`;
  };
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, H);
  if (brick) {
    ctx.fillStyle = brick;
    const bw = 14, bh = 6;
    for (let y = 0, row = 0; y < H; y += bh, row++) {
      for (let x = (row % 2 ? -bw / 2 : 0); x < W; x += bw) {
        ctx.fillRect(x + 1, y + 1, bw - 2, bh - 2);
      }
    }
  } else {
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.05})`;
      ctx.fillRect(Math.random() * W, Math.random() * H, 2, 2);
    }
  }
  // s55 weathering: clean pastel plaster read as painted plastic at noon —
  // every wall gets patchy repaint/soot tone, a rising-damp base band and
  // uneven rain runoff. Soft radial-gradient patches (canvas blur is not
  // tileable across the seam); patch rects stay off the tile edges.
  const patch = (cx, cy, rx, ry, dark) => {
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, Math.max(rx, ry));
    g.addColorStop(0, dark ? 'rgba(28,26,30,0.20)' : 'rgba(255,248,232,0.14)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry));
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(rx, ry), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  for (let i = 0; i < 9; i++) {
    patch(
      10 + Math.random() * (W - 20),
      10 + Math.random() * (H - 20),
      18 + Math.random() * 34, 14 + Math.random() * 26,
      Math.random() < 0.62
    );
  }
  // Rising damp + street splash along the bottom of the tile
  {
    const g = ctx.createLinearGradient(0, H - 34, 0, H);
    g.addColorStop(0, 'rgba(30,28,32,0)');
    g.addColorStop(1, 'rgba(30,28,32,0.24)');
    ctx.fillStyle = g;
    ctx.fillRect(0, H - 34, W, 34);
  }
  // Concrete frame: grey pilasters on the tile edges + slab bands between
  // storeys (unfinished-rebar Kathmandu apartment look)
  if (frame) {
    ctx.fillStyle = frame;
    ctx.fillRect(0, 0, 14, H);
    ctx.fillRect(W - 14, 0, 14, H);
  }
  const wins = [];
  for (let s = 0; s < 2; s++) {
    const y0 = s * STORY;
    // Slab band caps every storey (or concrete beam in frame mode)
    ctx.fillStyle = frame || shade(wall, 0.82);
    ctx.fillRect(0, y0, W, 9);
    ctx.fillStyle = frame ? shade(frame, 1.15) : shade(wall, 1.06);
    ctx.fillRect(0, y0 + 9, W, 2);
    for (let b = 0; b < 4; b++) {
      const x = 34 + b * 56;
      const y = y0 + 30;
      const roll = Math.random();
      if (roll < 0.12) continue; // bricked-up opening
      const ww = 34, wh = 72;
      // Sill + drip stain under every opening
      ctx.fillStyle = shade(wall, 0.62);
      ctx.fillRect(x - 3, y + wh, ww + 6, 5);
      ctx.fillStyle = 'rgba(40,40,50,0.13)';
      ctx.fillRect(x + 2, y + wh + 5, 4, 10 + Math.random() * 26);
      // Opening: dark glass, trim frame, occasional arch top
      const arched = roll > 0.82;
      ctx.fillStyle = '#0e1218';
      if (arched) {
        ctx.beginPath();
        ctx.moveTo(x, y + wh);
        ctx.lineTo(x, y + ww / 2);
        ctx.arc(x + ww / 2, y + ww / 2, ww / 2, Math.PI, 0);
        ctx.lineTo(x + ww, y + wh);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillRect(x, y, ww, wh);
      }
      // s103 GLASS DEPTH: flat #202834 glass rendered as mid-grey paste under
      // the noon light stack (albedo 0.08 x sun+hemi ~2.9 -> ACES mid). Baked
      // reflection keeps glass DARK and glassy: a bright sky wedge in the top
      // corner, a faint band, a warm room hint low on some panes, curtains on
      // others — so the pane reads as a surface, not a painted rectangle.
      ctx.save();
      ctx.beginPath();
      if (arched) {
        ctx.moveTo(x, y + wh);
        ctx.lineTo(x, y + ww / 2);
        ctx.arc(x + ww / 2, y + ww / 2, ww / 2, Math.PI, 0);
        ctx.lineTo(x + ww, y + wh);
        ctx.closePath();
      } else {
        ctx.rect(x, y, ww, wh);
      }
      ctx.clip();
      // Sky wedge — brightest at the top corner, dying by mid-pane
      const gw = ctx.createLinearGradient(x, y, x + ww * 0.7, y + wh * 0.55);
      gw.addColorStop(0, 'rgba(168,196,214,0.34)');
      gw.addColorStop(0.45, 'rgba(130,160,180,0.12)');
      gw.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gw;
      ctx.fillRect(x, y, ww, wh);
      // Horizontal mullion-reflection band
      ctx.fillStyle = 'rgba(200,214,222,0.14)';
      ctx.fillRect(x, y + 8, ww, 5);
      // Warm interior hint low on some panes (the room, not the sky)
      if (Math.random() < 0.3) {
        ctx.fillStyle = 'rgba(96,74,52,0.30)';
        ctx.fillRect(x + 2, y + wh * 0.62, ww - 4, wh * 0.34);
      }
      // Curtain pulled to one side on ~35% of panes
      if (Math.random() < 0.35) {
        const left = Math.random() < 0.5;
        ctx.fillStyle = 'rgba(206,196,178,0.42)';
        ctx.fillRect(left ? x : x + ww - ww * 0.34, y, ww * 0.34, wh);
        ctx.fillStyle = 'rgba(160,150,134,0.25)';
        for (let f = 1; f < 4; f++) ctx.fillRect(left ? x + f * 4 : x + ww - ww * 0.34 + f * 4, y, 1.5, wh);
      }
      ctx.restore();
      // Wooden shutters on some windows
      if (roll > 0.45 && roll < 0.62) {
        ctx.fillStyle = shade(trim, 0.85);
        ctx.fillRect(x - 5, y, 6, wh);
        ctx.fillRect(x + ww - 1, y, 6, wh);
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        for (let l = y + 6; l < y + wh; l += 9) {
          ctx.fillRect(x - 5, l, 6, 1.5);
          ctx.fillRect(x + ww - 1, l, 6, 1.5);
        }
      }
      ctx.strokeStyle = trim;
      ctx.lineWidth = 3;
      if (arched) {
        ctx.beginPath();
        ctx.moveTo(x, y + wh);
        ctx.lineTo(x, y + ww / 2);
        ctx.arc(x + ww / 2, y + ww / 2, ww / 2, Math.PI, 0);
        ctx.lineTo(x + ww, y + wh);
        ctx.closePath();
        ctx.stroke();
      } else {
        ctx.strokeRect(x, y, ww, wh);
      }
      ctx.fillStyle = trim;
      ctx.fillRect(x + ww / 2 - 1, y, 3, wh); // mullion
      // Painted railing balcony on some first-storey windows
      if (s === 0 && roll > 0.7) {
        ctx.fillStyle = shade(trim, 0.9);
        ctx.fillRect(x - 4, y + wh - 34, ww + 8, 4);
        for (let p = x - 4; p <= x + ww + 4; p += 8) ctx.fillRect(p, y + wh - 30, 2, 26);
      }
      // s99: wins carry the storey index — the emissive pass groups by
      // floor so whole floors can go dark (rooms, not confetti).
      wins.push([x + ww / 2, y + wh / 2, ww, wh, s]);
    }
  }
  // Water-stain streaks from the slab edges + under window sills (very
  // Kathmandu). Uneven layered runs: a faint wide halo with a darker core
  // tail — the single flat 2px line read as a scratch, not a stain.
  for (let i = 0; i < 14; i++) {
    const x = 6 + Math.random() * (W - 12);
    const y0 = Math.floor(Math.random() * 2) * STORY + 10;
    const len = 30 + Math.random() * 70;
    const w = 3 + Math.random() * 5;
    ctx.fillStyle = 'rgba(30,30,40,0.13)';
    ctx.fillRect(x - w / 2, y0, w, len);
    ctx.fillStyle = 'rgba(28,28,36,0.17)';
    ctx.fillRect(x - 1.5, y0, 2 + Math.random() * 2, len * (0.5 + Math.random() * 0.5));
    // drip blob where the run ends
    ctx.fillStyle = 'rgba(26,26,34,0.10)';
    ctx.beginPath();
    ctx.ellipse(x, y0 + len, 2.5, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const [sx, sy] of wins) {
    if (Math.random() < 0.55) continue;
    const len = 10 + Math.random() * 26;
    ctx.fillStyle = 'rgba(30,30,40,0.10)';
    // wins carry the window CENTRE; the sill sits ~wh/2+2 below it
    ctx.fillRect(sx - 2 + (Math.random() - 0.5) * 10, sy + 35, 2.5, len);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  // Emissive map: same layout, only window glass bright.
  // s99 VARIETY (the uniform-grid verdict, s99_night / s99_thamel_shopnight):
  // every window previously burned the same #ffdf8a at full strength, so
  // whole buildings read as one lit office slab. Real night streets: some
  // rooms dark, some warm bulbs, some cool fluorescent (shops/clinics keep
  // late hours), some dim. Dark rolls group by STOREY first (a whole floor
  // out or one lit stairwell strip), then per-window — rooms, not confetti.
  const e = document.createElement('canvas');
  e.width = W; e.height = H;
  const ec = e.getContext('2d');
  ec.fillStyle = '#000';
  ec.fillRect(0, 0, W, H);
  const floorLit = {};
  for (const [x, y, ww, wh, s] of wins) {
    if (floorLit[s] === undefined) floorLit[s] = Math.random() > 0.18;
    if (!floorLit[s]) continue;
    if (Math.random() < 0.42) continue; // this room is dark
    const kind = Math.random();
    const col = kind < 0.60 ? '255,223,138' : kind < 0.85 ? '210,226,255' : '255,186,105';
    ec.fillStyle = `rgba(${col},${0.40 + Math.random() * 0.60})`;
    ec.fillRect(x - ww / 2, y - wh / 2, ww, wh);
  }
  const et = new THREE.CanvasTexture(e);
  et.wrapS = et.wrapT = THREE.RepeatWrapping;
  return { map: t, emissiveMap: et };
}

const FACADES = [
  // s103 PALETTE REBAKE: the old pastel walls (cream/pale pink/pale blue,
  // albedo 0.6-0.75) blew out to near-white under the noon light stack and
  // the whole city read as painted toys. Rebuilt dusty + saturated (albedo
  // 0.35-0.55) so they LAND at mid luminance with real hue; trim frames are
  // wood-tone, not near-white (white frames washed to white stickers).
  makeFacadeTexture({ wall: '#7a453b', brick: '#8a5046', trim: '#b8a888' }),      // exposed brick
  makeFacadeTexture({ wall: '#a8905e', trim: '#5a4636' }),                        // mustard plaster
  makeFacadeTexture({ wall: '#54707a', trim: '#9fb0ac' }),                        // teal wash
  makeFacadeTexture({ wall: '#8a7860', brick: '#7c6a52', trim: '#c4b494' }),      // tan brick
  makeFacadeTexture({ wall: '#a5654e', trim: '#c8a880' }),                        // terracotta wash
  makeFacadeTexture({ wall: '#b08a44', trim: '#6a4a2e' }),                        // ochre plaster
  makeFacadeTexture({ wall: '#7d8a5e', trim: '#b0a888' }),                        // olive wash
  makeFacadeTexture({ wall: '#8f8574', brick: '#837866', trim: '#c0b8a8', frame: '#8a8a84' }), // concrete frame
];

// Ground-floor shutter strip (shops, garages) — separate low band mesh.
function makeShutterTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 32;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5f6b73';
  ctx.fillRect(0, 0, 128, 32);
  for (const x of [2, 34, 66, 98]) {
    ctx.fillStyle = Math.random() < 0.4 ? '#8a8f96' : '#6e7880';
    ctx.fillRect(x, 3, 26, 26);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let y = 5; y < 29; y += 4) ctx.fillRect(x + 1, y, 24, 1.5);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const shutterTex = makeShutterTexture();

// Painted rolling shutters — Thamel shops close with them, so the palette is
// muted teals/rusts/mustards under dust. The texture multiplies in, so the
// paints are pre-brightened to land at ~0.3-0.45 final luminance.
const SHUTTER_PAINTS = [0x7fb3aa, 0xb06a55, 0xc7a45c, 0x7ba06a, 0x7a92b5, 0x8f8578];
const shutterPaintCache = new Map();
function shutterMatFor(hex) {
  if (!shutterPaintCache.has(hex)) {
    const m = new THREE.MeshStandardMaterial({ map: shutterTex, color: hex, roughness: 0.85 });
    shutterPaintCache.set(hex, m);
  }
  return shutterPaintCache.get(hex);
}

// Open-shopfront interiors: painted shelf scenes on the recessed back wall.
// Kept on a constant warm emissive (not the night-dialled buildingMats) —
// KTM shops light themselves on inverter batteries through loadshedding,
// so they glow softly at night and read lit-but-shaded by day.
function makeShopInteriorTexture(kind) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2b241e';
  ctx.fillRect(0, 0, 256, 256);
  // Warm pool from the shop's tube light
  const g = ctx.createRadialGradient(128, 84, 24, 128, 110, 200);
  g.addColorStop(0, 'rgba(255,196,120,0.30)');
  g.addColorStop(1, 'rgba(255,196,120,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];
  if (kind === 0) {
    // Kirana general store: three shelf rows of jars, boxes, sacks
    const GOODS = ['#c94f3a', '#d9a441', '#4f8a5a', '#3f6fa8', '#b56a9a', '#d8d2c4', '#8a5a3a'];
    for (let row = 0; row < 3; row++) {
      const y = 52 + row * 66;
      ctx.fillStyle = '#463627';
      ctx.fillRect(6, y + 42, 244, 8);
      let x = 14;
      while (x < 232) {
        const w = 10 + Math.random() * 18, h = 22 + Math.random() * 16;
        ctx.fillStyle = pick(GOODS);
        ctx.fillRect(x, y + 42 - h, w, h);
        ctx.fillStyle = 'rgba(255,236,200,0.28)';
        ctx.fillRect(x, y + 42 - h, w, 3);
        x += w + 4 + Math.random() * 8;
      }
    }
    ctx.fillStyle = '#4a3a2c';
    ctx.fillRect(0, 226, 256, 30);
  } else if (kind === 1) {
    // Textile shop: hanging bolts of cloth
    const CLOTH = ['#b93a3a', '#3f6fa8', '#4f8a5a', '#d9a441', '#e8e2d4', '#7a4a8a', '#c96a3a'];
    for (let x = 6; x < 246;) {
      const w = 18 + Math.random() * 12, top = 18 + Math.random() * 26, h = 140 + Math.random() * 62;
      ctx.fillStyle = pick(CLOTH);
      ctx.fillRect(x, top, w, h);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(x + w - 4, top, 4, h);
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(x + 2, top, 3, h);
      x += w + 3;
    }
    ctx.fillStyle = '#4a3a2c';
    ctx.fillRect(0, 214, 256, 42);
  } else {
    // Bhandar/hardware: stacked steel, brass and painted pots on two shelves.
    // Kept high-contrast — a low-contrast interior reads as a blank wall
    // from across the street (the whole point of an open shopfront dies).
    const METAL = ['#c9cdd2', '#d9b06a', '#aab3bb', '#e0c88a', '#b56a4a', '#8ea8c0'];
    for (let row = 0; row < 2; row++) {
      const y = 96 + row * 92;
      ctx.fillStyle = '#463627';
      ctx.fillRect(6, y + 52, 244, 8);
      let x = 16;
      while (x < 228) {
        const r = 12 + Math.random() * 14;
        ctx.fillStyle = pick(METAL);
        ctx.beginPath();
        ctx.ellipse(x + r, y + 52 - r * 0.8, r, r * 0.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.beginPath();
        ctx.ellipse(x + r, y + 52 - r * 0.8, r * 0.55, r * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath();
        ctx.ellipse(x + r - r * 0.3, y + 52 - r * 1.05, r * 0.3, r * 0.18, -0.5, 0, Math.PI * 2);
        ctx.fill();
        x += r * 2 + 4;
      }
    }
    ctx.fillStyle = '#4a3a2c';
    ctx.fillRect(0, 226, 256, 30);
  }
  // Grime
  for (let i = 0; i < 22; i++) {
    ctx.fillStyle = `rgba(20,15,10,${0.05 + Math.random() * 0.10})`;
    ctx.beginPath();
    ctx.ellipse(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 12, 3 + Math.random() * 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const shopInteriorMatCache = new Map();
function shopInteriorMatFor(kind) {
  if (!shopInteriorMatCache.has(kind)) {
    const tex = makeShopInteriorTexture(kind);
    shopInteriorMatCache.set(kind, new THREE.MeshStandardMaterial({
      map: tex, emissive: 0xffc27a, emissiveMap: tex, emissiveIntensity: 0.8, roughness: 1,
    }));
  }
  return shopInteriorMatCache.get(kind);
}

// Sagging cloth awnings over open shopfronts (striped canvas, dusty)
const AWNING_COLORS = [
  ['#cfc6b4', '#3e6f6a'], // cream / teal
  ['#c9bfa8', '#9a4238'], // sand / rust red
  ['#d8d0bc', '#a87f3a'], // bone / mustard
  ['#b5ada0', '#4a6a4f'], // gray / green
  ['#d8d0bc', '#546a8a'], // bone / faded blue
];
function makeAwningTexture(base, stripe) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = stripe;
  for (let x = 0; x < 128; x += 32) ctx.fillRect(x, 0, 16, 64);
  for (let x = 0; x < 128; x += 3) {
    ctx.fillStyle = 'rgba(0,0,0,0.07)';
    ctx.fillRect(x, 0, 1, 64);
  }
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = `rgba(70,60,45,${0.08 + Math.random() * 0.14})`;
    ctx.beginPath();
    ctx.ellipse(Math.random() * 128, Math.random() * 64, 4 + Math.random() * 10, 2 + Math.random() * 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const awningMatCache = new Map();
function awningMatFor(base, stripe) {
  const key = base + '_' + stripe;
  if (!awningMatCache.has(key)) {
    awningMatCache.set(key, new THREE.MeshLambertMaterial({
      map: makeAwningTexture(base, stripe), side: THREE.DoubleSide,
    }));
  }
  return awningMatCache.get(key);
}
// Awning geometry: hinge edge at z=0 (local), cloth extends +Z outward and
// droops — accelerating catenary sag plus scallops that grow toward the
// front edge. Caller rotates it toward the street and lifts it to the hinge.
function makeAwningGeo(w, out) {
  const geo = new THREE.PlaneGeometry(w, out, Math.max(4, Math.round(w / 1.1)), 4);
  // Tile the stripes: the canvas holds 4 stripe pairs per repeat, so each
  // pair lands at ~40cm — real awning scale (an un-tiled 128px canvas on a
  // 4m bay reads as giant candy stripes).
  const uv = geo.attributes.uv;
  const reps = Math.max(1, Math.round(w / 1.6));
  for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) * reps);
  const pos = geo.attributes.position;
  for (let k = 0; k < pos.count; k++) {
    const x = pos.getX(k), y = pos.getY(k);
    const t = (y + out / 2) / out; // 0 hinge -> 1 front edge
    const z = t * out;
    let yy = -t * t * out * 0.36;
    yy -= Math.abs(Math.sin(x * Math.PI * 1.5)) * t * 0.13;
    pos.setXYZ(k, x, yy, z);
  }
  geo.computeVertexNormals();
  return geo;
}

// Asphalt: fine aggregate, wheel-track polishing (the two lanes shine while
// the centre weathers grey), cracks, tar patches and dusty edges. The V axis
// of the texture runs along travel direction; callers repeat it per road.
function makeAsphaltTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  // s63 REBUILD — the s62 fresh-eyes battery killed the old tone: on screen
  // the carriageway sampled (142,126,98) vs sidewalk (149,133,104) — same
  // VALUE, so no frame read as "street between footpaths", and macro
  // variation was ±6 RGB (smooth cardboard). Kathmandu tarmac is DARK
  // grey-brown; the dust lives at the kerbs, not across the whole lane.
  ctx.fillStyle = '#57514a';
  ctx.fillRect(0, 0, 512, 512);
  // Age patches: REAL macro contrast now — overlapping soft blobs in two
  // families. Oxidised grey (old surface gone chalky) and fresh dark tar
  // (repairs). Irregular edges from 2-3 overlapping discs per patch, so no
  // ellipse silhouette repeats every 12m. s23's "milky blotch" lesson kept:
  // the LIGHT family is dusty grey, not white, and tops out at alpha 0.20.
  for (let i = 0; i < 7; i++) {
    const cx = Math.random() * 512, cy = Math.random() * 512;
    for (let b = 0; b < 3; b++) {
      const x = cx + (Math.random() - 0.5) * 90, y = cy + (Math.random() - 0.5) * 90;
      const r = 40 + Math.random() * 80;
      const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, 'rgba(112,105,94,0.20)');
      grad.addColorStop(1, 'rgba(112,105,94,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  for (let i = 0; i < 6; i++) {
    const cx = Math.random() * 512, cy = Math.random() * 512;
    for (let b = 0; b < 3; b++) {
      const x = cx + (Math.random() - 0.5) * 80, y = cy + (Math.random() - 0.5) * 80;
      const r = 35 + Math.random() * 70;
      const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, 'rgba(30,27,24,0.26)');
      grad.addColorStop(1, 'rgba(30,27,24,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  // Aggregate speckle — two passes, fine and coarse, tones relative to the
  // darker base. Still quiet in alpha (the s23 salt-blotch lesson stands);
  // relief lives in the bump/roughness map.
  // s76: aggregate + patch alphas up ~1.6x — at mip + ACES the old quiet
  // values compressed to one flat value and the near road read as poured
  // clay (s76_fresheyes verdict; ani A/B 1/4/8/16 proved filtering was NOT
  // the cause). Still under the s23 salt-blotch ceiling.
  for (let i = 0; i < 9000; i++) {
    const g = 76 + Math.random() * 34;
    ctx.fillStyle = `rgba(${g},${g - 2},${g - 9},${0.10 + Math.random() * 0.14})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 1.5, 1.5);
  }
  for (let i = 0; i < 1600; i++) {
    const g = 58 + Math.random() * 30;
    ctx.fillStyle = `rgba(${g},${g - 2},${g - 8},${0.11 + Math.random() * 0.12})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2.6, 2.6);
  }
  // Wheel tracks: polished (darker + slightly oily) CONTINUOUS bands where
  // tyres run — the old radial blobs faded in and out every tile, so the
  // lanes pulsed. Vertical soft-edged stripes ride the full tile height;
  // road half is 5m mapped across the texture width, lanes at ±2.2m.
  const laneCenter = (u) => 256 + u * 220;
  for (const u of [-0.44, 0.44]) {
    const x = laneCenter(u);
    const band = ctx.createLinearGradient(x - 30, 0, x + 30, 0);
    band.addColorStop(0, 'rgba(32,29,26,0)');
    band.addColorStop(0.28, 'rgba(32,29,26,0.14)');
    band.addColorStop(0.5, 'rgba(32,29,26,0.34)');
    band.addColorStop(0.72, 'rgba(32,29,26,0.14)');
    band.addColorStop(1, 'rgba(32,29,26,0)');
    ctx.fillStyle = band;
    ctx.fillRect(x - 30, 0, 60, 512);
  }
  // Kerb dust: Kathmandu roads keep a light swept-dust fringe where tarmac
  // meets footpath (everything the street doesn't sweep away). Warm tan,
  // fading inward over ~40px (≈0.8m).
  const edge = ctx.createLinearGradient(0, 0, 512, 0);
  edge.addColorStop(0, 'rgba(148,136,112,0.40)');
  edge.addColorStop(0.09, 'rgba(148,136,112,0.14)');
  edge.addColorStop(0.2, 'rgba(148,136,112,0)');
  edge.addColorStop(0.8, 'rgba(148,136,112,0)');
  edge.addColorStop(0.91, 'rgba(148,136,112,0.14)');
  edge.addColorStop(1, 'rgba(148,136,112,0.40)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, 512, 512);
  // Cracks: hairline, faint — heavy black scribbles tile every 12m and read
  // as scrawls across the whole street.
  ctx.strokeStyle = 'rgba(38,34,30,0.10)';
  for (let i = 0; i < 8; i++) {
    ctx.lineWidth = 0.7 + Math.random() * 0.9;
    ctx.beginPath();
    let x = Math.random() * 512, y = Math.random() * 512;
    ctx.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += (Math.random() - 0.5) * 110;
      y += (Math.random() - 0.5) * 110;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Tar patch + repair seam: subdued so the tile stays quiet (s63: fresh tar
  // is DARKER than oxidised tarmac, not slightly-darker-than-tan)
  ctx.fillStyle = 'rgba(22,20,17,0.28)';
  ctx.beginPath();
  ctx.ellipse(80 + Math.random() * 340, 80 + Math.random() * 340, 18 + Math.random() * 16, 12 + Math.random() * 10, Math.random() * 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(108,100,88,0.30)';
  ctx.fillRect(0, 240 + Math.random() * 120, 512, 9);
  // Utility cuts (s18): KTM streets are lattice-work of dug-up-and-refilled
  // trenches — a slightly fresher tar rectangle with a seal bead, running
  // along the road. One per tile, off-centre (the first draw sat dead on the
  // centre dash and read as a rail trench every 12m).
  {
    const w = 26 + Math.random() * 30;             // ~0.5-1.1m wide
    const h = 100 + Math.random() * 160;           // 2-5m long
    const x = (Math.random() < 0.5 ? 60 : 290) + Math.random() * 130;
    const y = Math.random() * (512 - h);
    ctx.fillStyle = `rgba(26,23,20,${0.22 + Math.random() * 0.10})`;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(16,14,12,0.30)';       // tar seal bead
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    // patch interior is fresher aggregate: lighter crumbly speckle
    for (let s = 0; s < w * h / 44; s++) {
      const g = 88 + Math.random() * 60;
      ctx.fillStyle = `rgba(${g},${g - 2},${g - 8},0.3)`;
      ctx.fillRect(x + 3 + Math.random() * (w - 6), y + 3 + Math.random() * (h - 6), 1.6, 1.6);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// s18: bump + roughness companion for the asphalt. Bright = rough aggregate
// standing proud (shades under the sun, raises roughness); the wheel tracks
// are polished smooth and slightly recessed (dark = lower roughness, so the
// two tyre lanes catch a specular streak — the #1 real-asphalt tell). One
// canvas serves as both bumpMap and roughnessMap; polarities agree.
function makeAsphaltSurfaceMap() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b8b8b8';
  ctx.fillRect(0, 0, 256, 256);
  // aggregate: dense fine speckle, bright stones over mid base. s23: the
  // whole map rides ~0.25 brighter — roughnessMap multiplies the material's
  // roughness 1.0, and the old 0.60 base let the noon sun paint milky
  // specular blotches across every sunlit street.
  for (let i = 0; i < 3600; i++) {
    const g = 130 + Math.random() * 90;
    ctx.fillStyle = `rgba(${g},${g},${g},${0.3 + Math.random() * 0.4})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 1.2, 1.2);
  }
  for (let i = 0; i < 500; i++) {
    const g = 95 + Math.random() * 70;
    ctx.fillStyle = `rgba(${g},${g},${g},${0.35 + Math.random() * 0.35})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2.2, 2.2);
  }
  // polished wheel tracks: darker (smooth + slightly recessed). Same lane
  // geometry as the color map: lanes at ±2.2m of a 10m road => ±0.44 U.
  // s23: floored at ~0.42 roughness — the old 0.20-0.27 polish read as a
  // wet mirror streak down the lane under the sun.
  // s47: floored again at ~0.59 — at LOW sun (time 0.72 golden shots) the
  // 0.42-0.5 cells went Fresnel-glancing and every polished patch turned
  // into a foil-confetti glint across the whole road (s47 golden_market /
  // golden_east_west). 0.59 keeps the track contrast readable at noon
  // (0.59 vs 0.72 base) while the sunset sparkle dies.
  for (const u of [-0.44, 0.44]) {
    const x = 128 + u * 110;
    const g = ctx.createRadialGradient(x, 128, 4, x, 128, 44);
    g.addColorStop(0, 'rgba(150,150,150,0.5)');
    g.addColorStop(0.7, 'rgba(165,165,165,0.28)');
    g.addColorStop(1, 'rgba(165,165,165,0)');
    ctx.fillStyle = g;
    ctx.save();
    ctx.translate(x, 128);
    ctx.scale(1, 256 / 88);
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// Zebra-bar wear: paint body intact in the middle, tyres scrub BOTH ends of
// every bar (wheels roll across the bar ends entering/leaving the crossing),
// edge nibbles break the crisp rectangle. s23: zebras reused the dash
// texture, whose mid-bar scuff clusters read as grime dots on paper cards.
function makeZebraTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 64, 256);
  // s32: pure white at 0.76 instance tone blew past the bloom threshold at
  // noon — the crossings read as glowing planks (4 shots in the s32 batch).
  // Aged Kathmandu crossing paint is dusty gray-white; base fill dropped to
  // warm bone and wear covers the WHOLE bar, not just the ends.
  ctx.fillStyle = 'rgb(228,224,213)';
  const pad = 6;
  ctx.fillRect(pad, 4, 64 - pad * 2, 248);
  const hole = (x, y, r, a) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${a})`);
    g.addColorStop(0.7, `rgba(0,0,0,${a * 0.5})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.globalCompositeOperation = 'source-over';
  };
  // End scrub bands — wide shallow bites where tyres cross
  for (const y0 of [8, 236]) {
    for (let i = 0; i < 9; i++) {
      hole(6 + Math.random() * 52, y0 + (Math.random() - 0.5) * 26, 4 + Math.random() * 8, 0.45 + Math.random() * 0.35);
    }
  }
  // All-over wear: the old 6 sparse holes left a 2m pristine white slab —
  // the toy tell at street level. Tyre polish runs the bar's full length.
  // s89 POLKA FIX: 16 holes at r 3-6 resolved as a polka-dot pattern on every
  // crossing at street distance (s88 morning crop — the paint read as holey
  // paper cards, the exact s23 verdict). 9 shallower chips of varied size.
  for (let i = 0; i < 9; i++) hole(8 + Math.random() * 48, 12 + Math.random() * 232, 2.5 + Math.random() * 5, 0.3 + Math.random() * 0.25);
  for (let i = 0; i < 5; i++) {
    const y = Math.random() * 256;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(6 + Math.random() * 24, y, 12 + Math.random() * 30, 1.2 + Math.random() * 1.6);
    ctx.globalCompositeOperation = 'source-over';
  }
  // Ragged edge nibbles
  for (let i = 0; i < 22; i++) {
    const side = Math.random() < 0.5 ? pad : 64 - pad;
    hole(side, Math.random() * 256, 2 + Math.random() * 4, 0.5 + Math.random() * 0.4);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// One worn centre-line dash: broken paint with scuffed holes where tyres
// chewed it, ragged edges, dust baked into the chalk. Alpha erosion is what
// stops a dash reading as crisp masking tape on the asphalt.
function makeDashTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 256;
  const ctx = c.getContext('2d');
  // Paint body (white drawn by instance color; this is just alpha coverage)
  ctx.clearRect(0, 0, 64, 256);
  ctx.fillStyle = 'rgba(255,255,255,1)';
  const pad = 7;
  ctx.fillRect(pad, 6, 64 - pad * 2, 244);
  // Scuffed holes — clusters near the ends where wheels scrub the paint
  const hole = (x, y, r, a) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${a})`);
    g.addColorStop(0.7, `rgba(0,0,0,${a * 0.5})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.globalCompositeOperation = 'source-over';
  };
  for (let i = 0; i < 26; i++) {
    const nearEnd = Math.random() < 0.55;
    const y = nearEnd ? (Math.random() < 0.5 ? Math.random() * 60 : 196 + Math.random() * 60) : 20 + Math.random() * 216;
    hole(6 + Math.random() * 52, y, 3 + Math.random() * 7, 0.5 + Math.random() * 0.5);
  }
  // Thin horizontal scratch-outs (tyre drags across the line)
  for (let i = 0; i < 7; i++) {
    const y = Math.random() * 256;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(4 + Math.random() * 20, y, 10 + Math.random() * 40, 1.5 + Math.random() * 2);
    ctx.globalCompositeOperation = 'source-over';
  }
  // Ragged edge nibbles
  for (let i = 0; i < 30; i++) {
    const side = Math.random() < 0.5 ? pad : 64 - pad;
    hole(side, Math.random() * 256, 2 + Math.random() * 5, 0.6 + Math.random() * 0.4);
  }
  // Dust wash — faint grime baked into the remaining paint (keeps alpha, dims)
  ctx.fillStyle = 'rgba(70,64,55,0.28)';
  ctx.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = `rgba(70,64,55,${0.08 + Math.random() * 0.1})`;
    ctx.fillRect(Math.random() * 64, Math.random() * 256, 10 + Math.random() * 18, 10 + Math.random() * 18);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Rough paving slabs for footpaths (2.4m wide strips).
function makePavingTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#9a9587';
  ctx.fillRect(0, 0, 256, 256);
  const N = 8;                     // 8x8 slabs per tile
  const S = 256 / N;
  // Per-slab tone: worn grey-beige concrete with warm variance.
  // s102: the footpath family rendered ~(190,163,145) through the aerial
  // fog stack and painted the pale lattice ("white blocks" carry) — real
  // worn paving is a step darker; street level gets a moodier, more
  // believable kerb strip.
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const v = 128 + Math.random() * 26;
      ctx.fillStyle = `rgb(${v},${v - 5},${v - 18})`;
      ctx.fillRect(x * S + 1.2, y * S + 1.2, S - 2.4, S - 2.4);
    }
  }
  // Speckle + worn edges
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = `rgba(58,54,48,${Math.random() * 0.13})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 1.4, 1.4);
  }
  // Dust drifting across the joints (very soft, low alpha — blobby stains
  // used to tile visibly across the plaza)
  for (let i = 0; i < 14; i++) {
    const x = Math.random() * 256, y = Math.random() * 256, r = 18 + Math.random() * 36;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(118,104,82,0.08)');
    g.addColorStop(1, 'rgba(118,104,82,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Grime in the joints (soft sand-filled joints — hard black grout read
  // as printed bathroom tile at street distance)
  ctx.strokeStyle = 'rgba(76,70,60,0.22)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i <= N; i++) {
    ctx.beginPath(); ctx.moveTo(i * S, 0); ctx.lineTo(i * S, 256); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * S); ctx.lineTo(256, i * S); ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Generic side-wall texture for the flat body masses behind the facade
// modules. Drawn near-white so the per-lot BODY_COLORS tint multiplies
// through: faint shuttered window insets on dusty stucco. Corner lots show
// these flanks to two streets — flat single-tone slabs there read as raw
// toy mass (s21 tan-pixel tally: 415 samples of bare #a88d6f in one frame).
function makeSideWallTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#d9d2c4';
  ctx.fillRect(0, 0, 256, 256);
  // stucco mottling
  for (let i = 0; i < 16; i++) {
    const x = Math.random() * 256, y = Math.random() * 256, r = 20 + Math.random() * 60;
    const g = 195 + Math.random() * 30;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(${g},${g - 8},${g - 22},0.14)`);
    grad.addColorStop(1, `rgba(${g},${g - 8},${g - 22},0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // faint speckle
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = `rgba(120,110,96,${Math.random() * 0.10})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 1.3, 1.3);
  }
  // window insets: 5 storeys x 7 bays, FAINT (the first pass drew 4x3 at
  // 0.42 alpha — one tile spans a whole wall face, so each "window" read
  // as a 3m black hole; real shutters are subtle from a distance)
  const cols = 7, rows = 5;
  const cw = 256 / cols, rh = 256 / rows;
  for (let r0 = 0; r0 < rows; r0++) {
    for (let b = 0; b < cols; b++) {
      const x = b * cw + cw * 0.32, y = r0 * rh + rh * 0.28;
      const w = cw * 0.36, h = rh * 0.44;
      ctx.fillStyle = 'rgba(96,88,78,0.20)';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(60,54,48,0.13)';
      ctx.fillRect(x + 1, y + 1, w - 2, h * 0.5);
      // faint sill
      ctx.fillStyle = 'rgba(240,234,222,0.35)';
      ctx.fillRect(x - 1, y + h, w + 2, 2);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Block-yard slab: dusty compacted concrete with faint LARGE paver joints
// (one 512 tile spans the whole ~36m slab), soft mottling, hairline cracks,
// dirt drifts and the odd oil stain. The old flat single-tone slab read as
// a raw toy slab under direct sun (s21 tan-pixel tally: 664 samples of
// bare #776f61 in one street frame).
function makeBlockSlabTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8f887b';
  ctx.fillRect(0, 0, 512, 512);
  // big soft tone patches — poured bays that weathered differently
  for (let i = 0; i < 22; i++) {
    const x = Math.random() * 512, y = Math.random() * 512, r = 60 + Math.random() * 130;
    const g = 118 + Math.random() * 38;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(${g},${g - 5},${g - 16},${0.10 + Math.random() * 0.14})`);
    grad.addColorStop(1, `rgba(${g},${g - 5},${g - 16},0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // faint 4.5m paver joints (36m / 8) — soft, sand-filled, never crisp
  ctx.strokeStyle = 'rgba(70,64,54,0.17)';
  ctx.lineWidth = 2;
  const S = 512 / 8;
  for (let i = 0; i <= 8; i++) {
    ctx.beginPath(); ctx.moveTo(i * S + (Math.random() - 0.5) * 3, 0); ctx.lineTo(i * S + (Math.random() - 0.5) * 3, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * S + (Math.random() - 0.5) * 3); ctx.lineTo(512, i * S + (Math.random() - 0.5) * 3); ctx.stroke();
  }
  // aggregate speckle
  for (let i = 0; i < 5200; i++) {
    const g = 100 + Math.random() * 60;
    ctx.fillStyle = `rgba(${g},${g - 4},${g - 14},${0.10 + Math.random() * 0.16})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 1.5, 1.5);
  }
  // hairline cracks — sparse, faint
  ctx.strokeStyle = 'rgba(56,50,42,0.13)';
  for (let i = 0; i < 7; i++) {
    ctx.lineWidth = 0.8 + Math.random();
    ctx.beginPath();
    let x = Math.random() * 512, y = Math.random() * 512;
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (Math.random() - 0.5) * 130;
      y += (Math.random() - 0.5) * 130;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // dirt drifts + one oil stain
  for (let i = 0; i < 10; i++) {
    const x = Math.random() * 512, y = Math.random() * 512, r = 30 + Math.random() * 70;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(112,98,76,0.10)');
    grad.addColorStop(1, 'rgba(112,98,76,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  {
    const x = Math.random() * 512, y = Math.random() * 512, r = 12 + Math.random() * 18;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(48,44,40,0.20)');
    grad.addColorStop(1, 'rgba(48,44,40,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Corrugated tin roof sheeting: sinusoidal ridge shading (the sheet's ribs
// run along V), fixing-bolt rust streaks, faded paint patches, eave grime.
// Drawn mid-grey-neutral so the per-roof material colour tints multiply —
// one texture serves rust-red, oxide-red, blue-grey, green and zinc roofs.
function makeTinRoofTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b9b6b0';
  ctx.fillRect(0, 0, 512, 512);
  // corrugation: vertical light/dark bands, ~16 ribs per sheet (a 4-8m roof
  // lands ribs at 25-50cm — right for metre-ish sheet widths)
  for (let x = 0; x < 512; x++) {
    const rib = Math.sin((x / 512) * Math.PI * 2 * 16);
    const v = 178 + rib * 26;
    ctx.fillStyle = `rgb(${v | 0},${(v - 3) | 0},${(v - 8) | 0})`;
    ctx.fillRect(x, 0, 1, 512);
  }
  // subtle across-rib shading (each crest catches a highlight)
  for (let i = 0; i < 16; i++) {
    const x = (i / 16) * 512;
    const grad = ctx.createLinearGradient(x - 6, 0, x + 6, 0);
    grad.addColorStop(0, 'rgba(60,58,54,0.10)');
    grad.addColorStop(0.5, 'rgba(255,253,248,0.13)');
    grad.addColorStop(1, 'rgba(60,58,54,0.10)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - 8, 0, 16, 512);
  }
  // fixing bolts down the ribs with rust halos
  for (let i = 0; i < 40; i++) {
    const x = ((i % 8) + 0.5) * 64 + (Math.random() - 0.5) * 6;
    const y = Math.floor(i / 8) * 96 + 30 + Math.random() * 40;
    ctx.fillStyle = 'rgba(52,38,30,0.55)';
    ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill();
    const grad = ctx.createRadialGradient(x, y, 1, x, y, 14 + Math.random() * 16);
    grad.addColorStop(0, 'rgba(122,64,38,0.34)');
    grad.addColorStop(1, 'rgba(122,64,38,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - 32, y - 32, 64, 64);
  }
  // long rust runs under a few bolts + sheet-lap seams
  ctx.strokeStyle = 'rgba(110,58,32,0.22)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 300;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (Math.random() - 0.5) * 10, y + 90 + Math.random() * 140); ctx.stroke();
  }
  // sheet-lap horizontal seams every ~1/3
  ctx.strokeStyle = 'rgba(58,54,50,0.28)';
  ctx.lineWidth = 4;
  for (const y of [170, 341]) {
    ctx.beginPath(); ctx.moveTo(0, y + (Math.random() - 0.5) * 6); ctx.lineTo(512, y + (Math.random() - 0.5) * 6); ctx.stroke();
  }
  // faded/patchy paint blotches (sun-bleached sheets replaced piecemeal)
  for (let i = 0; i < 14; i++) {
    const x = Math.random() * 512, y = Math.random() * 512, r = 30 + Math.random() * 90;
    const light = Math.random() < 0.5;
    const g = light ? 205 : 118;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(${g},${g - 6},${g - 14},${0.13 + Math.random() * 0.15})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // grime at the tile edges (eaves darken)
  for (const [y0, y1] of [[0, 26], [486, 512]]) {
    const grad = ctx.createLinearGradient(0, y0, 0, y1);
    grad.addColorStop(0, 'rgba(46,42,38,0.20)');
    grad.addColorStop(1, 'rgba(46,42,38,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, Math.min(y0, y1), 512, 26);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Worn concrete/plaster roof slab: mottled grey weathering, hairline
// contraction joints, stain blooms — the taller replacements' tops.
function makeConcreteRoofTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#aaa7a0';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 16; i++) {
    const x = Math.random() * 256, y = Math.random() * 256, r = 26 + Math.random() * 70;
    const g = 128 + Math.random() * 46;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(${g},${g - 4},${g - 12},${0.12 + Math.random() * 0.15})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // rain-stain streaks from parapets
  ctx.strokeStyle = 'rgba(84,80,72,0.16)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 8; i++) {
    const x = Math.random() * 256;
    ctx.beginPath(); ctx.moveTo(x, Math.random() * 40); ctx.lineTo(x + (Math.random() - 0.5) * 14, 90 + Math.random() * 150); ctx.stroke();
  }
  // hairline contraction joints
  ctx.strokeStyle = 'rgba(66,62,56,0.20)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    let x = Math.random() * 256, y = Math.random() * 256;
    ctx.moveTo(x, y);
    for (let s = 0; s < 4; s++) { x += (Math.random() - 0.5) * 90; y += (Math.random() - 0.5) * 90; ctx.lineTo(x, y); }
    ctx.stroke();
  }
  // aggregate speckle
  for (let i = 0; i < 2600; i++) {
    const g = 110 + Math.random() * 60;
    ctx.fillStyle = `rgba(${g},${g - 4},${g - 12},${0.10 + Math.random() * 0.15})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 1.2, 1.2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Roof material caches — one material per (scope, kind, colour) so the
// merged buckets stay tiny. SCOPE MATTERS: Thamel geometries go through
// normalizeGeo (they carry a vertex-color attribute) while the generic
// blocks push raw boxes (no color attribute) — sharing a material between
// the two builders would mix attribute conventions in one merge bucket and
// mergeGeometries would drop the whole bucket (s25: the mud roofs vanished).
// Tin reads matte (rusted sheets); concrete rougher. s102: roughness 0.82 +
// metalness 0.12 let the whole sheet mirror-glint WHITE under an overhead
// sun seen straight down (the aerial "white blocks" carry) — rusted/painted
// corrugated sheet is diffuse; full-matte reads right from every angle.
const _roofMats = new Map();
// Rooftop sheeting palette (s25 roofscape): rust, oxide red, blue-grey,
// faded green, dull zinc — the real KTM tin sea. Concrete slabs for the
// taller replacements. Module level: both the Thamel and generic builders.
// s102: KTM's aerial roofscape is terracotta-dominant, so rust/oxide entries
// are weighted 5/8; zinc/blue/green stay as accents. Concrete warmed off
// pure-grey (read as white blocks under haze at distance).
const TIN_ROOF_COLORS = [0x9c5a40, 0xa85148, 0x96543e, 0xb0573f, 0x944a38, 0x8fa1ad, 0x7d9080, 0xa9a49b];
const CONC_ROOF_COLORS = [0x8f8a80, 0x978f83, 0x857f74];
let _tinTex = null, _concTex = null;
export function roofMatFor(scope, kind, color) {
  const key = scope + kind + color.toString(16);
  let m = _roofMats.get(key);
  if (!m) {
    if (kind === 'tin') {
      if (!_tinTex) _tinTex = makeTinRoofTexture();
      m = new THREE.MeshStandardMaterial({ color, map: _tinTex, roughness: 0.96, metalness: 0 });
    } else {
      if (!_concTex) _concTex = makeConcreteRoofTexture();
      m = new THREE.MeshStandardMaterial({ color, map: _concTex, roughness: 0.98 });
    }
    _roofMats.set(key, m);
  }
  return m;
}

// Worn fired-brick paving for the temple square: staggered courses of
// hand-fired bricks (kiln-scattered tones, some overburnt dark, some dusty
// ochre), sandy joints, dust drifting between courses, pale polished arcs
// where feet have worn the bricks smooth. The old 8x8 slab checkerboard
// read as bathroom tile; brick courses read as a Kathmandu durbar square.
// One canvas tile = 3.6m, bricks 0.45 x 0.22m.
function makeBrickPavingTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  // Sandy joint base — s22 (4th push): the noon light sums to ~5x on
  // up-facing surfaces (sun 2.55 + hemi 2.5 + exposure), so every albedo
  // converges to cream and only VALUE GAPS survive. Mortar pale sand, brick
  // near-black red — the gap the mips + tonemap can't erase.
  ctx.fillStyle = '#c2b294';
  ctx.fillRect(0, 0, 512, 512);
  const BW = 64, BH = 32, J = 3; // 64px = 0.45m
  for (let row = -1; row < 17; row++) {
    const off = (row % 2) * BW / 2;
    for (let x = -BW; x < 512 + BW; x += BW) {
      // Muted dusty terracotta, TIGHT variance — the first pass scattered
      // red/ochre/maroon per brick and read as candy confetti. Kiln
      // variation is a few shades around one hue; dust does the rest.
      // s22 (2nd push): the eye-height grazing view still read as one
      // featureless cream rink — base 132->118, variance 26->44, joints
      // 133->110. The mips now carry real value structure.
      const jit = (Math.random() - 0.5) * 40;
      const cr = 88 + jit, cg = 50 + jit * 0.6, cb = 34 + jit * 0.45;
      ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      ctx.fillRect(x + off + J, row * BH + J, BW - J * 2, BH - J * 2);
      // worn top face: fainter, warmer sheen on some bricks
      if (Math.random() < 0.3) {
        ctx.fillStyle = `rgba(196,180,150,${0.08 + Math.random() * 0.1})`;
        ctx.fillRect(x + off + J + 3, row * BH + J + 3, BW - J * 2 - 6, BH * 0.45);
      }
    }
  }
  // s22: COARSE per-tile value blotches — brick-scale variance averages away
  // in the mips; these survive so the grazing-angle floor keeps large-scale
  // structure. Centres kept r-safe from the edges: an unwrapped gradient
  // stamps a rectangular SEAM on every tile boundary (crop-proven).
  for (let i = 0; i < 14; i++) {
    const r = 60 + Math.random() * 110;
    const x = r + Math.random() * (512 - r * 2), y = r + Math.random() * (512 - r * 2);
    const dark = Math.random() < 0.5;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, dark ? 'rgba(70,52,36,0.16)' : 'rgba(214,196,166,0.13)');
    g.addColorStop(1, dark ? 'rgba(70,52,36,0)' : 'rgba(214,196,166,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Dust drifting across the joints (soft tan blobs, wrap-safe margins) —
  // heavy: dust is what merges individual bricks into a worn floor
  for (let i = 0; i < 22; i++) {
    const r = 24 + Math.random() * 56;
    const x = r + Math.random() * (512 - r * 2), y = r + Math.random() * (512 - r * 2);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(172,158,126,0.18)');
    g.addColorStop(1, 'rgba(172,158,126,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Dark stains (oil, spit, monsoon puddle marks)
  for (let i = 0; i < 9; i++) {
    const r = 10 + Math.random() * 26;
    const x = r + Math.random() * (512 - r * 2), y = r + Math.random() * (512 - r * 2);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(58,46,34,0.15)');
    g.addColorStop(1, 'rgba(58,46,34,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Speckle + joint grime
  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = `rgba(52,44,36,${Math.random() * 0.12})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 1.5, 1.5);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8; // grazing-angle floor: 4 still washed to cream at eye height
  return t;
}

// Worn pilgrim-path inlay for the temple square: pale polished stone slabs
// in a ring where the kora circuit runs. Feet polish the path pale while
// the brick apron stays red — the ring is what makes the plaza read as a
// lived-in sanctuary instead of a tiled sports floor. Canvas is mapped 1:1
// onto a RingGeometry (UVs span the ring's square bounds), so concentric
// canvas circles land concentric on the ground.
function makeKoraRingTexture(innerR, outerR) {
  const SZ = 512, CX = SZ / 2;
  const px = (r) => ((r - innerR) / (outerR - innerR)) * (SZ / 2);
  const c = document.createElement('canvas');
  c.width = c.height = SZ;
  const ctx = c.getContext('2d');
  // Rough-to-smooth stone: dusty grey-cream base — noticeably darker and
  // warmer than the plinth terraces, so the path doesn't merge with the
  // stupa base into one pale apron (fb1 verdict: the first pass read as a
  // giant white pool deck).
  ctx.fillStyle = '#a89a7e';
  ctx.fillRect(0, 0, SZ, SZ);
  // Brick edging courses at both rims (the path is framed, not pasted)
  for (const [r0, r1] of [[innerR, innerR + 0.28], [outerR - 0.28, outerR]]) {
    const steps = 90;
    for (let k = 0; k < steps; k++) {
      const a0 = (k / steps) * Math.PI * 2, a1 = ((k + 0.82) / steps) * Math.PI * 2;
      const v = 120 + Math.random() * 45;
      ctx.fillStyle = `rgb(${v + 26},${v - 8},${v - 30})`;
      ctx.beginPath();
      ctx.arc(CX, CX, px(r1), a0, a1);
      ctx.arc(CX, CX, px(r0), a1, a0, true);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Slab courses: concentric joints every ~0.55m plus radial joints every
  // ~12°, offset per course (real kora paving is fan-set)
  const courses = Math.max(3, Math.round((outerR - innerR) / 0.55));
  for (let k = 0; k <= courses; k++) {
    const rpx = (k / courses) * (SZ / 2);
    ctx.strokeStyle = 'rgba(80,68,50,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(CX, CX, rpx, 0, Math.PI * 2);
    ctx.stroke();
  }
  const radialJoints = 30;
  for (let k = 0; k < radialJoints; k++) {
    const a = (k / radialJoints) * Math.PI * 2 + Math.sin(k * 13.7) * 0.06;
    ctx.strokeStyle = 'rgba(80,68,50,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(CX + Math.cos(a) * px(innerR), CX + Math.sin(a) * px(innerR));
    ctx.lineTo(CX + Math.cos(a) * (SZ / 2), CX + Math.sin(a) * (SZ / 2));
    ctx.stroke();
  }
  // Per-slab tint scatter: warm grey fan sectors over the base
  for (let k = 0; k < radialJoints; k++) {
    const a0 = (k / radialJoints) * Math.PI * 2;
    for (let j = 0; j < courses; j++) {
      if (Math.random() < 0.4) continue;
      const v = 148 + Math.random() * 42;
      ctx.fillStyle = `rgba(${v},${v - 12},${v - 34},${0.12 + Math.random() * 0.18})`;
      ctx.beginPath();
      ctx.arc(CX, CX, ((j + 1) / courses) * (SZ / 2) - 1, a0 + 0.02, a0 + Math.PI * 2 / radialJoints - 0.02);
      ctx.arc(CX, CX, (j / courses) * (SZ / 2) + 1, a0 + Math.PI * 2 / radialJoints - 0.02, a0 + 0.02, true);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Butter-lamp soot + foot polish: dark smudges near the inner edge,
  // pale sheen mid-ring
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * Math.PI * 2;
    const rr = px(innerR) + Math.random() * 22;
    const x = CX + Math.cos(a) * rr, y = CX + Math.sin(a) * rr;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 9 + Math.random() * 12);
    g.addColorStop(0, `rgba(70,58,44,${0.1 + Math.random() * 0.14})`);
    g.addColorStop(1, 'rgba(70,58,44,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 24, y - 24, 48, 48);
  }
  for (let i = 0; i < 700; i++) {
    const a = Math.random() * Math.PI * 2;
    const rr = px(innerR + 0.3) + Math.random() * ((outerR - innerR - 0.6) / (outerR - innerR)) * (SZ / 2);
    const v = 210 + Math.random() * 30;
    ctx.fillStyle = `rgba(${v},${v - 8},${v - 26},${Math.random() * 0.1})`;
    ctx.fillRect(CX + Math.cos(a) * rr, CX + Math.sin(a) * rr, 1.5, 1.5);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Soft wear-mottling overlay for the plaza: mostly-transparent large blotches
// (pale worn patches, dark corner grime) that sit ON TOP of the tiled brick
// slab. The slab's 3.6m brick repeat reads as wallpaper across 42m of open
// square; these low-frequency stains give every metre a different value
// without any per-quadrant texture seams.
function makePlazaWearTexture() {
  const SZ = 512;
  const c = document.createElement('canvas');
  c.width = c.height = SZ;
  const ctx = c.getContext('2d');
  const blotch = (x, y, r, rgb, a) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${a})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  // Pale polished zones (feet) — stronger toward the centre where the stupa
  // is. s22: alphas halved and tone warmed — the old values painted a pale
  // cream halo around the centre that read as the whole floor at eye height.
  for (let i = 0; i < 30; i++) {
    const a = Math.random() * Math.PI * 2;
    const rr = Math.random() * SZ * 0.32;
    blotch(SZ / 2 + Math.cos(a) * rr, SZ / 2 + Math.sin(a) * rr,
      30 + Math.random() * 60, '196,172,132', 0.05 + Math.random() * 0.08);
  }
  // Dark grime in the corners and mid-apron stains
  for (const [fx, fy] of [[0.12, 0.12], [0.88, 0.12], [0.12, 0.88], [0.88, 0.88]]) {
    for (let i = 0; i < 5; i++) {
      blotch(fx * SZ + (Math.random() - 0.5) * 60, fy * SZ + (Math.random() - 0.5) * 60,
        40 + Math.random() * 60, '58,48,38', 0.1 + Math.random() * 0.12);
    }
  }
  for (let i = 0; i < 14; i++) {
    blotch(Math.random() * SZ, Math.random() * SZ, 14 + Math.random() * 30,
      '62,50,38', 0.06 + Math.random() * 0.1);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Whitewashed plaster for the stupa dome. s16 verdict: the old 512px texture
// tiled at ~54px/m with weathering alphas of 0.04-0.16 — from 7m away the
// dome read as one smooth cream gradient, a plastic pool toy. This pass:
// 1024px (dome circumference ~28m, repeat 3 -> ~110px/m), V-repeat 1 so the
// directional weathering never tiles mid-dome, and the strongest real-world
// cue — plaster worn through to the brick beneath (every old Kathmandu
// stupa shows it), plus hairline cracks and proper streak contrast.
// Returns { map, rough, bump }; rough/bump share one grayscale detail canvas.
function makeDomeMaps() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 1024;
  const ctx = c.getContext('2d');
  // Base sits well below white so the dome keeps colour under a strong sun —
  // whitewash weathers to cream/ochre with soot streaks, not pure white.
  ctx.fillStyle = '#d9cdb4';
  ctx.fillRect(0, 0, 1024, 1024);
  // Large soft mottling: older washes discolour to ochre/grey patches
  for (let i = 0; i < 95; i++) {
    const v = 150 + Math.random() * 70;
    const x = Math.random() * 1024, y = Math.random() * 1024, r = 45 + Math.random() * 160;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${v},${v - 10},${v - 30},${0.10 + Math.random() * 0.22})`);
    g.addColorStop(1, `rgba(${v},${v - 10},${v - 30},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // BRICK SHOW-THROUGH: irregular ragged patches where the plaster has
  // crumbled off. Clustered low (splash zone kicks plaster off) with a few
  // stray ones higher. s16 A/B: soft radial-gradient edges read as AIRBRUSHED
  // BROWN BLOTS — real worn-through plaster has a HARD ragged edge, a thin
  // dark crevice where the render thickness catches light, and a few plaster
  // chips still clinging inside the patch.
  // s57 verdict: at plaza distance (25-40m) the patch interiors mip to flat
  // mid-brown and the round outlines read as COW SPOTS on the dome. Patches
  // are now smaller, LOW-clustered, vertically elongated with drip tails
  // below (so the mip average still reads as runoff, not spots), and the
  // brick tone is lifted toward ochre so the far-field contrast against the
  // whitewash drops.
  const brickPatch = (x, y, r) => {
    // irregular outline: radius modulated by layered noise, squashed
    // horizontally and stretched vertically (plaster peels in vertical
    // tears, never round rosettes)
    const edge = [];
    const n1 = Math.random() * 10, n2 = Math.random() * 10;
    for (let a = 0; a < 24; a++) {
      const t = (a / 24) * Math.PI * 2;
      const wob = 0.72
        + 0.22 * Math.sin(t * 3 + n1) + 0.10 * Math.sin(t * 5 + n2)
        + 0.12 * (Math.random() - 0.5);
      edge.push([x + Math.cos(t) * r * wob * 0.62, y + Math.sin(t) * r * wob * 1.15]);
    }
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(edge[0][0], edge[0][1]);
      for (let i = 1; i < edge.length; i++) ctx.lineTo(edge[i][0], edge[i][1]);
      ctx.closePath();
    };
    // crevice shadow just outside the patch edge first (plaster thickness)
    path();
    ctx.strokeStyle = 'rgba(88,74,56,0.45)';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    // drip tails BEFORE the fill: wet mortar washes out below the tear and
    // stains the plaster underneath — vertical, uneven, fading
    for (let k = 0; k < 5; k++) {
      const tx = x + (Math.random() - 0.5) * r * 1.1;
      const tw = 3 + Math.random() * 7;
      const tl = 40 + Math.random() * 130;
      const g = ctx.createLinearGradient(0, y, 0, y + tl);
      g.addColorStop(0, 'rgba(140,96,72,0.28)');
      g.addColorStop(1, 'rgba(140,96,72,0)');
      ctx.fillStyle = g;
      ctx.fillRect(tx, y - 6, tw, tl);
    }
    // hard brick fill — muted toward ochre so the mip average at plaza
    // distance reads as discolouration, not a stamped brown spot
    path();
    ctx.fillStyle = '#9a6850';
    ctx.fill();
    // brick tone variation + mortar courses, clipped to the outline.
    // s17 carried-forward fix: the old pass drew 5 broad tone washes over the
    // fill, so patch interiors read as one flat brown. Real exposed brickwork
    // varies BRICK BY BRICK (firing, weathering) — fill each cell with its
    // own tone from one hue family, then draw the mortar courses over it.
    ctx.save();
    path(); ctx.clip();
    const courseH = 8 + Math.random() * 4;
    const brickW = courseH * 2.2;
    for (let yy = y - r, row = 0; yy < y + r; yy += courseH, row++) {
      const off = row % 2 ? brickW : 0;
      for (let xx = x - r * 1.5 + off; xx < x + r * 1.5; xx += brickW) {
        const t = Math.random();
        ctx.fillStyle = `rgba(${(146 + t * 44) | 0},${(96 + t * 26) | 0},${(70 + t * 20) | 0},${0.5 + Math.random() * 0.45})`;
        ctx.fillRect(xx + 1, yy + 1, brickW - 2, courseH - 2);
      }
    }
    ctx.strokeStyle = 'rgba(92,56,42,0.55)';
    ctx.lineWidth = 2;
    for (let yy = y - r; yy < y + r; yy += courseH) {
      ctx.beginPath(); ctx.moveTo(x - r * 1.5, yy); ctx.lineTo(x + r * 1.5, yy); ctx.stroke();
      ctx.strokeStyle = 'rgba(92,56,42,0.35)';
      const off = ((yy / courseH) | 0) % 2 ? courseH : 0;
      for (let xx = x - r * 1.5 + off; xx < x + r * 1.5; xx += courseH * 2.2) {
        ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx, yy + courseH); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(92,56,42,0.55)';
    }
    ctx.restore();
    // plaster chips still clinging inside the patch
    for (let k = 0; k < 7; k++) {
      const e = edge[(Math.random() * edge.length) | 0];
      const cw = 3 + Math.random() * 9;
      ctx.fillStyle = `rgba(214,204,180,${0.75 + Math.random() * 0.2})`;
      ctx.beginPath();
      ctx.ellipse(e[0] + (Math.random() - 0.5) * 6, e[1] + (Math.random() - 0.5) * 6, cw, cw * (0.4 + Math.random() * 0.5), Math.random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  // s57: small tears in the splash zone, a couple of strays higher. Old
  // sizes (r 34-94) mip-averaged into ~2m cow spots at plaza distance.
  for (let i = 0; i < 9; i++) brickPatch(Math.random() * 1024, 760 + Math.random() * 240, 16 + Math.random() * 20);
  for (let i = 0; i < 2; i++) brickPatch(Math.random() * 1024, 340 + Math.random() * 260, 10 + Math.random() * 10);
  // Rain streaks: dark soot washes running down from the cornice (canvas
  // top = dome top). Runoff CONCENTRATES: a dozen stream centres, streaks
  // hugging them, most short — the previous even scatter of full-height
  // streaks read as pleated fabric / parachute seams at close range.
  const streams = Array.from({ length: 12 }, () => Math.random() * 1024);
  for (let i = 0; i < 78; i++) {
    const cx = streams[(Math.random() * streams.length) | 0] + (Math.random() - 0.5) * 34;
    const w = 1.5 + Math.random() * Math.random() * 20;
    const long = Math.random() < 0.22;
    ctx.fillStyle = `rgba(112,100,80,${0.05 + Math.random() * 0.13})`;
    const sy = Math.random() * 280;
    ctx.fillRect(cx, sy, w, long ? 320 + Math.random() * 320 : 70 + Math.random() * 220);
  }
  // Hairline cracks: thin dark polylines meandering down the render
  ctx.strokeStyle = 'rgba(90,80,64,0.4)';
  for (let i = 0; i < 9; i++) {
    let x = Math.random() * 1024, y = 60 + Math.random() * 200;
    ctx.lineWidth = 0.8 + Math.random();
    ctx.beginPath(); ctx.moveTo(x, y);
    const segs = 6 + (Math.random() * 8 | 0);
    for (let k = 0; k < segs; k++) { x += (Math.random() - 0.5) * 26; y += 30 + Math.random() * 60; ctx.lineTo(x, y); }
    ctx.stroke();
  }
  // Bottom grime: the splash zone above the plinth collects dust and moss
  // (canvas bottom = dome base)
  {
    const g = ctx.createLinearGradient(0, 760, 0, 1024);
    g.addColorStop(0, 'rgba(104,94,72,0)');
    g.addColorStop(1, 'rgba(80,72,54,0.42)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 760, 1024, 264);
  }
  // Patchy repaint: brighter freshly-whitewashed blotches over older grime
  for (let i = 0; i < 34; i++) {
    const x = Math.random() * 1024, y = Math.random() * 1024, r = 50 + Math.random() * 130;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(228,220,198,${0.14 + Math.random() * 0.18})`);
    g.addColorStop(1, 'rgba(228,220,198,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 5200; i++) {
    ctx.fillStyle = `rgba(110,100,82,${Math.random() * 0.16})`;
    ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 1.8, 1.8);
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  // Grayscale detail canvas for roughness + bump: weathered zones rough and
  // bumpy, repaints smooth. Roughness inverts it (bright = rough).
  const d = document.createElement('canvas');
  d.width = 512; d.height = 512;
  const dctx = d.getContext('2d');
  dctx.fillStyle = '#8a8a8a';
  dctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 160; i++) {
    const v = 90 + Math.random() * 120;
    const x = Math.random() * 512, y = Math.random() * 512, r = 12 + Math.random() * 60;
    const g = dctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${v},${v},${v},${0.2 + Math.random() * 0.35})`);
    g.addColorStop(1, `rgba(${v},${v},${v},0)`);
    dctx.fillStyle = g;
    dctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // gritty speckle relief
  for (let i = 0; i < 4200; i++) {
    const v = Math.random() < 0.5 ? 60 : 210;
    dctx.fillStyle = `rgba(${v},${v},${v},${Math.random() * 0.4})`;
    dctx.fillRect(Math.random() * 512, Math.random() * 512, 1.4, 1.4);
  }
  const rough = new THREE.CanvasTexture(d);
  rough.wrapS = rough.wrapT = THREE.RepeatWrapping;
  const bump = new THREE.CanvasTexture(d);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  return { map, rough, bump };
}

// Dressed stone courses for the stupa plinth (6x6 blocks per face).
function makeStoneTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8d8676';
  ctx.fillRect(0, 0, 256, 256);
  const N = 6, S = 256 / N;
  for (let y = 0; y < N; y++) {
    const off = (y % 2) * S * 0.5;
    for (let i = -1; i < N + 1; i++) {
      const v = 158 + Math.random() * 30;
      ctx.fillStyle = `rgb(${v},${v - 10},${v - 28})`;
      ctx.fillRect(i * S + off + 1.5, y * S + 1.5, S - 3, S - 3);
    }
  }
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = `rgba(70,64,54,${Math.random() * 0.14})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 1.4, 1.4);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Dark fired-brick courses for the pagoda temple walls: one tight hue family
// (the plaza-paving lesson — per-brick hue scatter read as candy confetti),
// staggered courses, lime-mortar haze in the joints, dust washes + soot near
// the eaves line.
function makeTempleBrickTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#7e4636';
  ctx.fillRect(0, 0, 256, 256);
  // s42: 8 courses over a 6.4m wall rendered as ~34cm square tiles — up close
  // the cella read as red bathroom tile. 14 tight courses at repeat (1.8,2.9)
  // puts bricks at a realistic ~26x11cm.
  const N = 14, S = 256 / N;
  for (let y = 0; y < N; y++) {
    const off = (y % 2) * S * 0.5;
    for (let i = -1; i < N + 1; i++) {
      const v = Math.random();
      const r = 118 + v * 22, g = 62 + v * 12, b = 48 + v * 10;
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(i * S + off + 1.2, y * S + 1.2, S - 2.4, S - 2.4);
    }
  }
  // grey mortar haze over the joints (thin lines — wide pale grout read as tile)
  for (let y = 0; y <= N; y++) ctx.fillStyle = 'rgba(140,130,112,0.5)', ctx.fillRect(0, y * S - 0.7, 256, 1.4);
  for (let i = 0; i <= N; i++) ctx.fillStyle = 'rgba(140,130,112,0.4)', ctx.fillRect(i * S - 0.7, 0, 1.4, 256);
  // dust washes
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * 256, y = Math.random() * 256, r = 20 + Math.random() * 60;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(196,178,148,${0.05 + Math.random() * 0.1})`);
    g.addColorStop(1, 'rgba(196,178,148,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = `rgba(58,38,30,${Math.random() * 0.15})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 1.4, 1.4);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// s43: gilded torana (tympanum) over the pagoda door. The old one was TWO
// bare gold boxes — a flat saturated T that stayed dead-flat at night beside
// glowing lattice windows. A real Newar torana is a repoussé gilt board:
// wide wings drooping past the door frame, a central peak, a sunk niche with
// a chaitya motif, flanking naga scrolls, makara heads at the wing tips.
// Geometry = extruded silhouette; carving lives in the canvas texture; a
// faint emissive lets the gilt catch lamplight after dark (templeGlowMats).
function makeToranaTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 384;
  const ctx = c.getContext('2d');
  // base gilt: hot gold centre, oxidized toward the rim
  const g = ctx.createRadialGradient(256, 180, 30, 256, 200, 320);
  g.addColorStop(0, '#f2d476');
  g.addColorStop(0.55, '#d3a136');
  g.addColorStop(1, '#8a661c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 384);
  const DARK = '#6b4c12', LITE = 'rgba(255,232,150,0.75)';
  // bead border chasing the rim (stamped dots)
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 34) {
    const r = 168 + Math.sin(a * 3) * 6;
    const x = 256 + Math.cos(a) * r * 1.42, y = 190 + Math.sin(a) * r * 0.92;
    ctx.fillStyle = DARK;
    ctx.beginPath(); ctx.arc(x, y, 4.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = LITE;
    ctx.beginPath(); ctx.arc(x - 1.3, y - 1.3, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  // s48c BELL FIX: the giant round sunk niche made the board read as a brass
  // bell with a medallion. A real torana is organised around KIRTIMUKHA —
  // the grimacing glory-face at top centre — over a pointed-arch niche
  // holding the chaitya. Layout: face ~y118, niche arch apex ~y150, chaitya
  // base ~y300, makara wings at the bottom corners (kept below).
  const emboss = (draw) => { // raised-element pass: dark under, shape, light over
    ctx.save(); ctx.translate(1.8, 2.6); ctx.fillStyle = 'rgba(64,44,10,0.7)'; draw(); ctx.restore();
    ctx.fillStyle = '#c99b3a'; draw();
    ctx.save(); ctx.translate(-1.4, -2.0); ctx.fillStyle = 'rgba(255,238,170,0.8)'; draw(); ctx.restore();
  };
  // sunk pointed-arch niche: fill + bottom shadow pool + rim
  ctx.fillStyle = 'rgba(112,76,16,0.62)';
  ctx.beginPath();
  ctx.moveTo(168, 306);
  ctx.quadraticCurveTo(172, 208, 256, 158);
  ctx.quadraticCurveTo(340, 208, 344, 306);
  ctx.closePath();
  ctx.fill();
  const ns = ctx.createLinearGradient(0, 158, 0, 306);
  ns.addColorStop(0, 'rgba(255,232,150,0.20)');
  ns.addColorStop(0.55, 'rgba(0,0,0,0)');
  ns.addColorStop(1, 'rgba(50,34,8,0.42)');
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(168, 306);
  ctx.quadraticCurveTo(172, 208, 256, 158);
  ctx.quadraticCurveTo(340, 208, 344, 306);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = ns;
  ctx.fillRect(160, 150, 200, 160);
  ctx.restore();
  ctx.strokeStyle = DARK; ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(168, 306);
  ctx.quadraticCurveTo(172, 208, 256, 158);
  ctx.quadraticCurveTo(340, 208, 344, 306);
  ctx.stroke();
  ctx.strokeStyle = LITE; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(165, 306);
  ctx.quadraticCurveTo(169, 205, 256, 154);
  ctx.quadraticCurveTo(343, 205, 347, 306);
  ctx.stroke();
  // KIRTIMUKHA — the glory face under the peak. The motif is dominated by a
  // WIDE GRIMACING MOUTH (it is the mouth of glory, devouring itself); eyes
  // sit small and fierce above heavy brows, cheeks flare into scroll horns.
  // s48c v2: the first pass read as a friendly puppy — the mouth must DOMINATE.
  emboss(() => { ctx.beginPath(); ctx.ellipse(256, 118, 52, 40, 0, 0, Math.PI * 2); ctx.fill(); }); // face
  // mouth: huge dark grin band across the lower face, top + bottom fangs
  ctx.fillStyle = 'rgba(52,34,8,0.92)';
  ctx.beginPath(); ctx.ellipse(256, 132, 42, 17, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8c66a';
  for (const tx of [-30, -16, -2, 12, 26]) {                       // upper teeth
    ctx.beginPath(); ctx.moveTo(256 + tx, 118); ctx.lineTo(256 + tx + 9, 118); ctx.lineTo(256 + tx + 4.5, 130); ctx.closePath(); ctx.fill();
  }
  for (const tx of [-24, -8, 8, 24]) {                             // lower teeth
    ctx.beginPath(); ctx.moveTo(256 + tx, 147); ctx.lineTo(256 + tx + 8, 147); ctx.lineTo(256 + tx + 4, 136); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#e8c66a';                                       // corner fangs
  for (const dir of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(256 + dir * 38, 120);
    ctx.quadraticCurveTo(256 + dir * 46, 136, 256 + dir * 34, 146);
    ctx.quadraticCurveTo(256 + dir * 34, 132, 256 + dir * 30, 122);
    ctx.closePath(); ctx.fill();
  }
  // eyes: small, fierce, under heavy angled brows
  emboss(() => { ctx.beginPath(); ctx.arc(234, 96, 8.5, 0, Math.PI * 2); ctx.fill(); });
  emboss(() => { ctx.beginPath(); ctx.arc(278, 96, 8.5, 0, Math.PI * 2); ctx.fill(); });
  ctx.fillStyle = DARK;
  ctx.beginPath(); ctx.arc(234, 97, 4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(278, 97, 4, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 7;
  for (const dir of [-1, 1]) {                                     // heavy angled brows
    ctx.strokeStyle = 'rgba(64,44,10,0.9)';
    ctx.beginPath();
    ctx.moveTo(256 + dir * 20, 82);
    ctx.lineTo(256 + dir * 46, 90);
    ctx.stroke();
  }
  // nose: small ridged bar between the eyes
  emboss(() => ctx.fillRect(251, 100, 10, 9));
  // brow / flame curls flanking the face
  ctx.strokeStyle = DARK; ctx.lineWidth = 6;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(256 + dir * 56, 92);
    ctx.quadraticCurveTo(256 + dir * 82, 80, 256 + dir * 78, 116);
    ctx.stroke();
    ctx.strokeStyle = LITE; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(256 + dir * 54, 90);
    ctx.quadraticCurveTo(256 + dir * 78, 80, 256 + dir * 74, 112);
    ctx.stroke();
    ctx.strokeStyle = DARK; ctx.lineWidth = 6;
  }
  // chaitya in the niche: dome, harmika, 13-step spire, crescent + sun
  emboss(() => { ctx.beginPath(); ctx.arc(256, 288, 44, Math.PI, 0); ctx.fill(); });      // dome
  emboss(() => ctx.fillRect(248, 232, 16, 11));                                           // harmika
  for (let i = 0; i < 13; i++) {                                                          // spire steps
    const w = 14 - i * 0.85;
    emboss(() => ctx.fillRect(256 - w / 2, 228 - i * 5.2, w, 4.2));
  }
  ctx.strokeStyle = LITE; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(256, 288, 42, Math.PI, 0); ctx.stroke();    // dome rim light
  // crescent moon + sun disc above the spire
  ctx.strokeStyle = LITE; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(256, 162, 10, Math.PI * 0.25, Math.PI * 1.75); ctx.stroke();
  // flanking naga scrolls: coiled spirals descending from the niche
  const scroll = (sx, dir) => {
    ctx.strokeStyle = DARK; ctx.lineWidth = 7;
    ctx.beginPath();
    for (let t = 0; t <= 1; t += 0.02) {
      const ang = dir * t * 3.4;
      const rad = 44 * (1 - t * 0.72);
      const x = sx + dir * Math.sin(ang) * rad;
      const y = 210 + t * 118 - Math.cos(ang) * rad * 0.28;
      t === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.strokeStyle = LITE; ctx.lineWidth = 2.4;
    ctx.stroke();
  };
  scroll(150, 1);
  scroll(362, -1);
  // makara (sea-monster) heads at the wing tips — curled snout + eye
  const makara = (mx, my, dir) => {
    ctx.strokeStyle = DARK; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(mx, my, 22, dir > 0 ? -0.6 : Math.PI - 0.6, dir > 0 ? 1.5 : Math.PI + 1.5, dir < 0);
    ctx.stroke();
    ctx.fillStyle = DARK;
    ctx.beginPath(); ctx.arc(mx + dir * 8, my - 7, 4.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = LITE;
    ctx.beginPath(); ctx.arc(mx + dir * 7, my - 8, 1.6, 0, Math.PI * 2); ctx.fill();
  };
  makara(66, 300, 1);
  makara(446, 300, -1);
  // wear: dark repoussé grime + a few pale polish patches
  // s48: hammered-gilt base — pairs of pale/dark dimples scattered across the
  // board (repoussé sheets are hammered, not rolled). Under the wear washes
  // so it reads as texture, not noise.
  for (let i = 0; i < 260; i++) {
    const x = 30 + Math.random() * 452, y = 30 + Math.random() * 324;
    if (Math.hypot(x - 256, (y - 205) / 0.92) < 88) continue; // keep the niche clean
    const r = 2.2 + Math.random() * 3.4;
    ctx.fillStyle = `rgba(255,238,170,${0.10 + Math.random() * 0.14})`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(74,52,14,${0.14 + Math.random() * 0.16})`;
    ctx.beginPath(); ctx.arc(x + 1.6, y + 1.8, r * 0.8, 0, Math.PI * 2); ctx.fill();
  }
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * 512, y = Math.random() * 384, r = 14 + Math.random() * 52;
    const gg = ctx.createRadialGradient(x, y, 0, x, y, r);
    gg.addColorStop(0, `rgba(60,42,10,${0.06 + Math.random() * 0.1})`);
    gg.addColorStop(1, 'rgba(60,42,10,0)');
    ctx.fillStyle = gg;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 5; i++) {
    const x = 60 + Math.random() * 390, y = Math.random() * 384, r = 10 + Math.random() * 26;
    const gg = ctx.createRadialGradient(x, y, 0, x, y, r);
    gg.addColorStop(0, 'rgba(255,238,170,0.14)');
    gg.addColorStop(1, 'rgba(255,238,170,0)');
    ctx.fillStyle = gg;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// s43: dressed double-leaf door for the pagoda cella. The old door was a
// featureless dark-brown slab. Newar shrine doors are dark timber leaves
// with iron strap hinges, rows of bronze studs, and ring handles.
function makeTempleDoorTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 384;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#241a11';
  ctx.fillRect(0, 0, 256, 384);
  // vertical planks per leaf (centre seam at 128)
  for (let x = 0; x < 256; x += 18) {
    const v = Math.random();
    ctx.fillStyle = `rgb(${44 + v * 14},${32 + v * 10},${20 + v * 7})`;
    ctx.fillRect(x + 1.4, 0, 16.6, 384);
    ctx.fillStyle = 'rgba(10,7,4,0.55)';
    ctx.fillRect(x, 0, 1.6, 384);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = `rgba(${Math.random() < 0.5 ? '16,11,7' : '78,58,36'},${0.1 + Math.random() * 0.12})`;
      ctx.fillRect(x + 2 + Math.random() * 12, Math.random() * 384, 1.4, 26 + Math.random() * 80);
    }
  }
  // centre seam shadow
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(126, 0, 4, 384);
  // iron strap hinges: two per leaf, wavy ends
  for (const y of [92, 268]) {
    for (const x0 of [10, 138]) {
      ctx.fillStyle = '#191a1e';
      ctx.fillRect(x0, y, 108, 15);
      ctx.fillStyle = 'rgba(90,96,110,0.35)';
      ctx.fillRect(x0, y, 108, 3);
      for (let b = 0; b < 4; b++) {
        ctx.fillStyle = '#0c0d10';
        ctx.beginPath(); ctx.arc(x0 + 12 + b * 28, y + 7.5, 3.4, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  // bronze stud rows chasing both leaves + frame shadow at edges
  ctx.fillStyle = '#8a6a2c';
  for (let y = 26; y < 380; y += 34) {
    for (const x of [16, 46, 210, 240]) {
      ctx.beginPath(); ctx.arc(x, y, 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,222,140,0.5)';
      ctx.beginPath(); ctx.arc(x - 1.2, y - 1.2, 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8a6a2c';
    }
  }
  // ring handles on the centre seam
  ctx.strokeStyle = '#a2813a'; ctx.lineWidth = 5;
  for (const y of [190, 226]) {
    ctx.beginPath(); ctx.arc(128, y, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,226,150,0.5)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(128, y, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#a2813a'; ctx.lineWidth = 5;
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// s42: carved timber lattice window (ainak jhya) for the pagoda cella. The
// old windows were flat gold rectangles glued to the brick — at 3m they read
// as yellow stickers. Newar temple windows are dark bronze lattice in a
// timber frame; at night an oil lamp inside makes the lattice glow warm.
function makeTempleWindowTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  // near-black interior with a faint warm sheen (lamp light on the glass)
  ctx.fillStyle = '#17100a';
  ctx.fillRect(0, 0, 128, 128);
  const sheen = ctx.createRadialGradient(64, 78, 6, 64, 78, 70);
  sheen.addColorStop(0, 'rgba(255,170,80,0.28)');
  sheen.addColorStop(1, 'rgba(255,170,80,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 128, 128);
  // diagonal lattice both ways — the classic ainak jhya diamond grid
  ctx.strokeStyle = '#5a4026';
  ctx.lineWidth = 4;
  for (let k = -128; k <= 256; k += 16) {
    ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k + 128, 128); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(k + 128, 0); ctx.lineTo(k, 128); ctx.stroke();
  }
  // bar highlights (carved timber catches light on one edge)
  ctx.strokeStyle = 'rgba(190,150,95,0.5)';
  ctx.lineWidth = 1.4;
  for (let k = -128; k <= 256; k += 16) {
    ctx.beginPath(); ctx.moveTo(k + 1.6, 0); ctx.lineTo(k + 129.6, 128); ctx.stroke();
  }
  // solid timber frame all round
  ctx.strokeStyle = '#3a2918';
  ctx.lineWidth = 14;
  ctx.strokeRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(140,104,60,0.7)';
  ctx.lineWidth = 2;
  ctx.strokeRect(9, 9, 110, 110);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Timber shingle roof for the pagoda tiers: planks running DOWN the slope
// (canvas x = around, y = up the slope), warm dark brown with silvered
// weathering, shadow lines at each plank joint, lichen flecks near the eave.
function makePagodaRoofTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#4a3524';
  ctx.fillRect(0, 0, 256, 256);
  const PW = 26;
  for (let x = 0; x < 256; x += PW) {
    const v = Math.random();
    ctx.fillStyle = `rgb(${58 + v * 26},${42 + v * 18},${28 + v * 12})`;
    ctx.fillRect(x + 1, 0, PW - 2, 256);
    // plank joint shadow
    ctx.fillStyle = 'rgba(20,14,9,0.6)';
    ctx.fillRect(x, 0, 2, 256);
    // grain streaks
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = `rgba(${Math.random() < 0.5 ? '30,22,14' : '96,76,54'},${0.08 + Math.random() * 0.1})`;
      ctx.fillRect(x + 3 + Math.random() * (PW - 6), Math.random() * 256, 1.6, 30 + Math.random() * 90);
    }
  }
  // course lines across the slope
  for (let y = 0; y < 256; y += 34) {
    ctx.fillStyle = 'rgba(22,16,10,0.4)';
    ctx.fillRect(0, y, 256, 2);
  }
  // silvered weathering + lichen near edges
  for (let i = 0; i < 20; i++) {
    const x = Math.random() * 256, y = Math.random() * 256, r = 12 + Math.random() * 40;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(148,142,128,${0.05 + Math.random() * 0.09})`);
    g.addColorStop(1, 'rgba(148,142,128,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(20,14,9,${Math.random() * 0.16})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 1.5);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Soft radial glow (used for lamp light pools + halo sprites).
export function makeGlowTexture(inner = 'rgba(255,236,190,0.55)', outer = 'rgba(255,236,190,0)') {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  g.addColorStop(0, inner);
  // Hot core dies quickly, long dim tail: a real lamp pool is a bright hotspot
  // right under the head with fast falloff — the old even gradient put a
  // uniform milky disc half a road wide under every lamp.
  g.addColorStop(0.16, inner);
  g.addColorStop(0.42, inner.replace(/[\d.]+\)$/, '0.14)'));
  // Die out well inside the quad — additive planes whose gradient touches the
  // rim show their square boundary as a hard straight edge at night.
  g.addColorStop(0.74, inner.replace(/[\d.]+\)$/, '0)'));
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// s100 NIGHT STREET VERDICT: the shared hot-core glow profile (bright core
// dies by 16% radius, tail at alpha 0.14 by 42%) left ~90% of each 10.5 m
// pool quad invisible at eye level — the pixel census (tools/s100_poolpix)
// measured the pool string decaying 173 -> 46 -> 28 -> 21 luminance at
// 23/51/68/97 m, and the frames read as a black road between 1-2 m blobs.
// A real sodium lamp spills a WIDE visible wash across the asphalt: own
// texture with a hotspot over a genuine wash, still zero at the rim (the
// additive square-edge rule from makeGlowTexture holds here too).
export function makePoolTexture(inner = 'rgba(255,208,148,0.8)') {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  const a = (m) => inner.replace(/[\d.]+\)$/, `${(parseFloat(inner.match(/([\d.]+)\)$/)[1]) * m).toFixed(3)})`);
  g.addColorStop(0, a(1));
  g.addColorStop(0.14, a(0.9));
  g.addColorStop(0.34, a(0.45));
  g.addColorStop(0.58, a(0.18));
  g.addColorStop(0.85, a(0));
  g.addColorStop(1, inner.replace(/[\d.]+\)$/, '0)'));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// Pothole decal texture. s14: the old blue-gray radial gradient read as a
// soft PURPLE shadow-blob on the warm asphalt. Real potholes: neutral dark
// gray-brown, irregular rim, torn edge, aggregate speckle.
function makePotholeTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 28);
  g.addColorStop(0, 'rgba(38,34,30,0.92)');
  g.addColorStop(0.65, 'rgba(52,47,42,0.62)');
  g.addColorStop(0.88, 'rgba(70,64,56,0.25)');
  g.addColorStop(1, 'rgba(76,70,60,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  // irregular rim: radius wobbles per segment (torn asphalt edge)
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const wob = 1 + Math.sin(a * 3 + 1.7) * 0.12 + Math.sin(a * 7 + 0.4) * 0.07;
    const rx = 30 * wob, ry = 24 * wob;
    const x = 32 + Math.cos(a) * rx, y = 32 + Math.sin(a) * ry;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.fill();
  // aggregate speckle in the bowl
  for (let i = 0; i < 40; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.random() * 20;
    const v = 60 + Math.random() * 40;
    ctx.fillStyle = `rgba(${v},${v - 5},${v - 10},${0.25 + Math.random() * 0.3})`;
    ctx.fillRect(32 + Math.cos(a) * r, 32 + Math.sin(a) * r * 0.8, 1.6, 1.6);
  }
  return new THREE.CanvasTexture(c);
}

// Original shop names for signboards (all fictional). 36 names: the s40
// verdict found "KAJU ELECTRONICS" three times around ONE junction — a
// 12-pool reshuffled per block-side repeats every ~3 sides.
const SHOP_NAMES = [
  ['KAJU ELECTRONICS', '#e63946'],
  ['HIMAL MOMO CORNER', '#2a9d8f'],
  ['SUNIL CHAA GHAR', '#f4a261'],
  ['ANJU KIRANA PASAL', '#457b9d'],
  ['YETI TAILORS', '#b56576'],
  ['NERPA CYBER CAFE', '#588157'],
  ['SINGHA BARBERS', '#8d55b0'],
  ['LAKPA TREKKING GEAR', '#0f4c81'],
  ['RATNA KHAJA GHAR', '#e76f51'],
  ['GORKHA BATTERY', '#77528f'],
  ['MANDALA ART & CRAFT', '#cb997e'],
  ['BHIM AUTO WORKS', '#6d597a'],
  ['EVEREST PHARMACY', '#1d7a8c'],
  ['RED PANDA CAFE', '#b0413e'],
  ['KARMA BOOKS & STATIONERY', '#3e5f8a'],
  ['SITA COSMETICS', '#c26a8d'],
  ['GANESH FRUIT PASAL', '#d98e32'],
  ['NAMASTE INTERNET', '#4f7d4f'],
  ['BUDDHA CYCLE WORKS', '#5a6e9e'],
  ['KAMALA SARI HOUSE', '#a0437e'],
  ['SHERPA OUTDOOR DEPOT', '#7a4f35'],
  ['JANAKI JEWELLERS', '#b8860b'],
  ['TARA CURIO SHOP', '#6b7d3c'],
  ['HIMALI COFFEE HOUSE', '#8a5a44'],
  ['PATUKA HARDWARE', '#4a6670'],
  ['BLUE BIRD GUEST HOUSE', '#3c6e9f'],
  ['CHITWAN MEDICALS', '#2e8b57'],
  ['LANGTANG TREK & TOURS', '#946b9e'],
  ['MACHHAPUCHHRE PHOTO', '#556b2f'],
  ['SABHA STATIONERY', '#8f4d4d'],
  ['PILGRIM GUEST HOUSE', '#7d6a9e'],
  ['RHODODENDRON BOOKS', '#a0522d'],
  ['DEULA FURNITURE', '#6e8b3d'],
  ['MEENA BOUTIQUE', '#c98bb7'],
  ['THAMEL CHA PASAL', '#996515'],
  ['SANJEEVANI GROCERY', '#4d8f8b'],
];

export function makeSignTexture(name, color) {
  // 512px: 256 was unreadable past ~25m — street-level names were mush.
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillRect(0, 0, 512, 12);
  ctx.fillRect(0, 116, 512, 12);
  ctx.font = 'bold 52px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Fit the name
  let size = 52;
  while (ctx.measureText(name).width > 472 && size > 24) {
    size -= 4;
    ctx.font = `bold ${size}px "Trebuchet MS", sans-serif`;
  }
  ctx.fillStyle = '#fff8e7';
  // s17: a dark outline around the letters doubles the distance at which the
  // name survives minification — mip averaging keeps edge contrast instead
  // of blending white glyphs into the board colour (flat-slab verdict).
  ctx.strokeStyle = 'rgba(30,26,22,0.85)';
  ctx.lineWidth = 5;
  ctx.strokeText(name, 256, 66);
  ctx.fillText(name, 256, 66);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function buildingMaterial(facade) {
  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: facade.map,
    // s99: emissive now WHITE — the tint variety (bulb/fluorescent/dim amber)
    // lives in the emissive canvas per window; a warm multiplier over it
    // pushed every window back toward one tone.
    emissive: 0xffffff,
    emissiveMap: facade.emissiveMap,
    emissiveIntensity: 0.0,
  });
}

// Shared facade-material cache across ALL generic blocks, keyed by facade
// variant + quantised texture repeat (one tile ≈ 8m wide, 7m = 2 storeys).
// Keeps texture clones and draw-call material switches low city-wide.
const facadeMatCache = new Map();
function facadeMatFor(fi, w, h) {
  const rx = Math.max(1, Math.min(3, Math.round(w / 8)));
  const ry = Math.max(1, Math.min(2, Math.round(h / 7)));
  const key = `${fi}_${rx}_${ry}`;
  if (!facadeMatCache.has(key)) {
    const facade = FACADES[fi];
    const mat = buildingMaterial(facade);
    mat.map = facade.map.clone();
    mat.map.repeat.set(rx, ry);
    mat.map.needsUpdate = true;
    // s99 ALIGNMENT FIX: the emissiveMap was shared at repeat (1,1) while the
    // map tiled rx x ry — at multi-tile faces the glow slabs landed OFF the
    // drawn windows (the "big blank glowing slabs" in every night shot).
    // Clone with the SAME repeat so each drawn window carries its own glow.
    mat.emissiveMap = facade.emissiveMap.clone();
    mat.emissiveMap.repeat.set(rx, ry);
    mat.emissiveMap.needsUpdate = true;
    buildingMats.push(mat);
    facadeMatCache.set(key, mat);
  }
  return facadeMatCache.get(key);
}
const clutterMatCache = new Map();
function clutterMatFor(hex) {
  if (!clutterMatCache.has(hex)) {
    const mat = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.95 });
    clutterMatCache.set(hex, mat);
  }
  return clutterMatCache.get(hex);
}

// Track materials so day/night can dial window glow.
const buildingMats = [];
// Emissive neon materials — dialed up at night, dimmed by loadshedding.
const neonMats = [];
// Painted shop signboards — own day/night dial (see the s22 note below);
// they must NOT ride the neon day floor that dims boards to near-black.
const signMatsList = [];
// Pure-colour neon TRIM strips (no map) — these read as glowing neon tubes
// even at the old 0.35x day floor, because MeshBasic 0.35 linear renders as
// ~63% display brightness: saturated magenta/cyan bars over sunlit plaster.
// Dialled far harder at day (main.js) — a real neon tube in daylight is dark
// glass, not a coloured stripe.
const neonTrimMats = [];

// ---------- City-wide static geometry merger ----------
// Every static builder (generic blocks, Thamel blocks, footpaths, signs,
// flags, landmarks) drops its baked geometry into one of these buckets,
// keyed by material. buildCity merges each bucket once at the end, so the
// whole static city draws in a few dozen calls instead of ~2000.
const staticBuckets = new Map(); // mat.uuid -> { geos: [], mat }
// Materials whose merged geometry must NOT cast shadows (flat sign/flag
// quads — depth-rendering hundreds of paper-thin boards is pure waste).
const noShadowMats = new Set();
// Shared Thamel kit materials, one per bucket key across the whole district.
const thamelMatCache = new Map();
// Shopfront signboards share one material per (name,color) city-wide.
const signMatCache = new Map();
// Night-glow neon strips share one material per color city-wide.
const neonMatCache = new Map();
// Prayer-flag cloth: one Lambert material per color, shared by the stupa
// garlands and the street-span banners; all flag quads merge per color.
// A grayscale weave/wear map multiplies the color — flat untextured quads
// read as pasted confetti.
// s32: pure-saturated bunting read as flat plastic chips on the wires in
// every street shot — Kathmandu bunting is sun- and dust-faded cloth.
const GARLAND_FLAG_COLORS = [0x4a6a8f, 0xd5d0c4, 0xa85650, 0x557a58, 0xbfa050];
let flagClothTex = null;
function getFlagClothTex() {
  if (flagClothTex) return flagClothTex;
  const c = document.createElement('canvas');
  c.width = 64; c.height = 48;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 64, 48);
  // Vertical weave stripes
  for (let x = 0; x < 64; x += 3) {
    ctx.fillStyle = 'rgba(0,0,0,0.10)';
    ctx.fillRect(x, 0, 1, 48);
  }
  // Horizontal wind-bleach streaks
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.12 + Math.random() * 0.15})`;
    ctx.fillRect(0, Math.random() * 48, 64, 1.5 + Math.random() * 2.5);
  }
  // Dirt mottling
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = `rgba(60,50,40,${0.06 + Math.random() * 0.12})`;
    const x = Math.random() * 64, y = Math.random() * 48;
    ctx.beginPath();
    ctx.ellipse(x, y, 2 + Math.random() * 5, 1.5 + Math.random() * 3, Math.random() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Darker mounting seam at top, frayed fade at the bottom hem
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(0, 0, 64, 3);
  const hem = ctx.createLinearGradient(0, 38, 0, 48);
  hem.addColorStop(0, 'rgba(0,0,0,0)');
  hem.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = hem;
  ctx.fillRect(0, 38, 64, 10);
  flagClothTex = new THREE.CanvasTexture(c);
  flagClothTex.colorSpace = THREE.SRGBColorSpace;
  return flagClothTex;
}
const flagMats = []; // dimmed with the night by main.js (cloth is dark cloth)
function flagMatFor(color) {
  let m = neonMatCache.get('flag' + color);
  if (!m) {
    // s22: emissive 0.22 -> 0.4 — a string seen end-on backlit to one pale
    // tan plank (the plaza glance verdict); the lift keeps each flag's hue
    // readable on the shade side.
    m = new THREE.MeshLambertMaterial({ color, map: getFlagClothTex(), side: THREE.DoubleSide, emissive: color, emissiveMap: getFlagClothTex(), emissiveIntensity: 0.4 });
    neonMatCache.set('flag' + color, m);
    noShadowMats.add(m);
    flagMats.push(m);
  }
  return m;
}
// Decorative catenary lines (wires, garlands) collect segment pairs here and
// buildCity adds ONE LineSegments for all of them.
const cityLineSegs = [];
function pushLineSegs(pts) {
  for (let i = 0; i < pts.length - 1; i++) {
    cityLineSegs.push(pts[i].x, pts[i].y, pts[i].z, pts[i + 1].x, pts[i + 1].y, pts[i + 1].z);
  }
}
// s44 city expansion (9x9 -> 11x11): the old single merged mesh per material
// could never be frustum-culled, so per-frame tris scaled linearly with city
// area and the phone census would have grown ~50% with the new ring. Buckets
// are now keyed per material PER CHUNK (a 2x2-block quadrant); each merged
// chunk mesh gets its own bounds and Three frustum-culls the half of the city
// behind the camera. Draw calls rise modestly (a few hundred small chunks vs
// a few dozen city-wide meshes) — measured net win in the s44 perf census.
const CHUNK = SPACING * 2;
function chunkKey(x, z) {
  const cx = Math.floor((x + WORLD_HALF) / CHUNK);
  const cz = Math.floor((z + WORLD_HALF) / CHUNK);
  return cx + ',' + cz;
}
function staticBucket(mat, x = 0, z = 0) {
  const key = mat.uuid + '|' + chunkKey(x, z);
  let b = staticBuckets.get(key);
  if (!b) {
    b = { geos: [], mat, castShadow: !noShadowMats.has(mat) };
    staticBuckets.set(key, b);
  }
  return b;
}
// Bake a primitive at a world transform straight into a bucket.
function staticAdd(mat, geo, px, py, pz, ry = 0, rz = 0) {
  if (rz) geo.rotateZ(rz);
  if (ry) geo.rotateY(ry);
  geo.translate(px, py, pz);
  staticBucket(mat, px, pz).geos.push(geo);
}

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- Thamel district: dense wall-to-wall shop lots ----------
// Built from the Downtown City Megakit modules (2m wide, 3m story height).
// Each block is a solid ring of lots: metal shopfront ground floor, brick
// stories with window modules, trim band on top, water tanks + AC units on
// the roof. Facades sit flush against the footpath so streets read narrow.
// All module geometry of a block is merged into a handful of buckets
// (one textured + a few flat-colored) — a few draw calls per block.

const KIT_STORY = 3;      // module story height
const KIT_W = 2;          // module width
const LOT_DEPTH = 8;      // building depth behind the facade line
export const FOOTPATH_W = 2.4;   // matches the footpath strip in buildCity
const FACE_INSET = FOOTPATH_W + 0.1; // facade line inset from the block edge

// One ground-floor + N stories for a lot of `mods` modules wide.
// Returns { parts: [{name, x, y, color?}], height, bay? } — x measured along
// the row. Ground floors mix OPEN SHOPFRONT BAYS (recessed, awninged, lit
// interior), painted rolling shutters, kit metal walls, windows and doors.
function planLot(mods, stories, rng) {
  const parts = [];
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  // Open shopfront bay: a contiguous centre run of 1-2 modules
  let bay = null;
  if (mods >= 3 && rng() < 0.62) {
    const bw = 1 + (rng() < 0.55 ? 1 : 0);
    const start = Math.min(mods - bw, Math.max(0, Math.floor(mods / 2) - (bw - 1)));
    bay = {
      start, mods: bw,
      kind: Math.floor(rng() * 3),
      awning: rng() < 0.85,
      awn: Math.floor(rng() * AWNING_COLORS.length),
    };
  }
  for (let m = 0; m < mods; m++) {
    const x = m * KIT_W + KIT_W / 2;
    if (bay && m >= bay.start && m < bay.start + bay.mods) continue; // open bay
    if (!bay && m === Math.floor(mods / 2) && rng() < 0.6) {
      parts.push({ name: pick(['Door_1', 'Door_2', 'Door_3']), x, y: 0 });
    } else if (rng() < 0.5) {
      if (rng() < 0.6) {
        parts.push({ name: 'Shutter', x, y: 0, color: Math.floor(rng() * SHUTTER_PAINTS.length) });
      } else {
        parts.push({ name: pick(['Metal_FirstFloor_Wall', 'Metal_FirstFloor_Wall_1', 'Trim_FirstFloor_Wall']), x, y: 0 });
      }
    } else {
      parts.push({ name: pick(['Metal_FirstFloor_Window', 'Metal_FullWindow', 'Metal_Window_Half', 'Trim_FirstFloor_Window_001']), x, y: 0 });
    }
  }
  // Upper stories: brick with windows. Module verdicts from the isolation
  // lineup (tools/fb3c_each.mjs, shots/fb3c_*): Brick_Window_CurvedDouble
  // (dark arched grid) and Brick_RedWhite_DoubleWindow (tall slate panes)
  // read as charred voids at street distance — 40% of the old window mix,
  // which is why whole blocks looked burnt. The light modules (Inset_Window,
  // Square_Single, Inset_Window_Curved) read as real windows; keep one dark
  // double as an occasional accent only.
  const BRICKS = ['Brick_Plain_3', 'Brick_Plain_4', 'Metal_Plain_3'];
  const pickWindow = (rng) => {
    const r = rng();
    if (r < 0.30) return 'Brick_Window_Square_Single';
    if (r < 0.55) return 'Brick_Inset_Window';
    if (r < 0.78) return 'Brick_Inset_Window_Curved';
    if (r < 0.90) return 'Brick_RedWhite_DoubleWindow';
    return 'Brick_Window_CurvedDouble';
  };
  for (let s = 1; s < stories; s++) {
    const top = s === stories - 1; // top story is the decorated cornice band
    for (let m = 0; m < mods; m++) {
      const x = m * KIT_W + KIT_W / 2;
      const y = s * KIT_STORY;
      if (top) { parts.push({ name: 'Brick_TopTrim', x, y }); continue; }
      const name = rng() < 0.55 ? pickWindow(rng) : pick(BRICKS);
      // 4m-wide modules need an even slot
      if (name.startsWith('Brick_Inset') || name.startsWith('Brick_RedWhite') || name.startsWith('Brick_Window_Curved')) {
        if (m + 1 >= mods || (m % 2 === 1)) parts.push({ name: 'Brick_Plain_3', x, y });
        else { parts.push({ name, x: x + KIT_W / 2, y }); m++; continue; }
      }
      parts.push({ name, x, y });
    }
  }
  return { parts, height: stories * KIT_STORY, bay };
}

// Facade paint tints. s103: the old whitewash/cream/pale-blue family
// multiplied the pale kit colormap into the same washed pastel that made
// the whole city read as toys. Thamel washes are dusty and saturated —
// ochre, terracotta, teal, sand — and the per-lot roll now sits at/just
// below 1.0 instead of brightening 1.1-1.45.
const LOT_TINTS = [0xf2e9d8, 0xd8b98a, 0xcf9e86, 0x9fb9be, 0xcbbd96];

export function buildThamelBlock(cityGroup, obstacles, buildingMats, cx, cz, inner, rng, neonMats = []) {
  const half = inner / 2;
  const face = half - FACE_INSET;         // facade line distance from center
  const rowLen = face * 2;                // usable frontage between corners
  const count = Math.round(rowLen / KIT_W);
  const spacing = rowLen / count;         // modules squeezed ~3% to fit exactly

  // --- Geometry buckets: everything lands in the city-wide static merger ---
  // (one material per key, shared by all Thamel blocks, merged once at the
  // end of buildCity — a few draw calls for the whole district's kit work).
  const ensureBucket = (key, makeMat) => {
    let mat = thamelMatCache.get(key);
    if (!mat) {
      mat = makeMat();
      thamelMatCache.set(key, mat);
      buildingMats.push(mat);
    }
    return staticBucket(mat, cx, cz);
  };
  const texBucket = ensureBucket('tex', () => {
    // All kit modules share one 256x256 colormap — steal it from any of them
    let map = null;
    for (const t of Object.values(Assets.city)) {
      t.traverse((o) => {
        if (!map && o.isMesh) {
          const m = Array.isArray(o.material) ? o.material : [o.material];
          map = m.find((mm) => mm && mm.map)?.map || null;
        }
      });
      if (map) break;
    }
    return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, map });
  });
  const bodyBucket = (color) => ensureBucket('body' + color.toString(16), () => {
    if (!buildCity._sideTex) buildCity._sideTex = makeSideWallTexture();
    return new THREE.MeshStandardMaterial({ color, roughness: 0.95, map: buildCity._sideTex });
  });
  const BODY_COLORS = [0x9c6b4f, 0xa88d6f, 0x8f7a5e, 0x7d6650, 0xb09a7e];
  // Flat-colored kit pieces carry their tint in vertex colors, so every
  // untextured module shares ONE white vertex-color material city-wide.
  const bucketKeyForMat = (m) => m.map ? 'tex' : 'flat';

  // Normalize a baked geometry: world-space, non-indexed, uniform attributes.
  // tint (if given) is multiplied into vertex colors so whole lots can be
  // "painted" while sharing one textured material. desat collapses vertex
  // colors to luminance — untextured kit pieces (window glass, inserts) carry
  // saturated tints that blow out to neon squares under direct sun.
  const normalizeGeo = (geoIn, matrix, tint = null, desat = false) => {
    let geo = geoIn.clone().applyMatrix4(matrix);
    if (geo.index) geo = geo.toNonIndexed();
    for (const attr of Object.keys(geo.attributes)) {
      if (attr !== 'position' && attr !== 'normal' && attr !== 'uv' && attr !== 'color') geo.deleteAttribute(attr);
    }
    const col = geo.attributes.color;
    if (col && col.itemSize === 4) {
      const rgb = new Float32Array(col.count * 3);
      for (let k = 0; k < col.count; k++) {
        rgb[k * 3] = col.getX(k); rgb[k * 3 + 1] = col.getY(k); rgb[k * 3 + 2] = col.getZ(k);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    }
    if (!geo.attributes.color) {
      const white = new Float32Array(geo.attributes.position.count * 3).fill(1);
      geo.setAttribute('color', new THREE.BufferAttribute(white, 3));
    }
    if (tint || desat) {
      const c = geo.attributes.color;
      for (let k = 0; k < c.count; k++) {
        let r = c.getX(k), g = c.getY(k), b = c.getZ(k);
        if (desat) {
          const l = Math.min(0.85, 0.3 * r + 0.59 * g + 0.11 * b);
          r = g = b = l;
        }
        if (tint) {
          r *= tint.r; g *= tint.g; b *= tint.b;
        }
        c.setXYZ(k, r, g, b);
      }
    }
    geo.morphAttributes = {};
    geo.clearGroups();
    return geo;
  };

  // Kit module: walk its meshes, split multi-material groups, bucket by material.
  const addModule = (name, pos, rotY, tint = null) => {
    const t = Assets.kit(name);
    if (!t) {
      if (typeof window !== 'undefined') {
        window.__kitMiss = window.__kitMiss || {};
        window.__kitMiss[name] = (window.__kitMiss[name] || 0) + 1;
      }
      return;
    }
    t.updateMatrixWorld(true);
    const placement = new THREE.Matrix4().compose(
      pos, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, 0)), new THREE.Vector3(1, 1, 1));
    t.traverse((o) => {
      if (!o.isMesh) return;
      // module-internal node transform, then the row placement
      const m = new THREE.Matrix4().multiplyMatrices(placement, o.matrixWorld);
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const geo = o.geometry;
      if (geo.groups && geo.groups.length) {
        // One normalized slice per material group. toNonIndexed() emits
        // vertices in index order, so a group's [start, start+count) maps
        // 1:1 onto non-indexed vertex positions whether it was indexed or not.
        const srcNonIdx = geo.index ? geo.toNonIndexed() : geo;
        for (const g of geo.groups) {
          const mat = mats[Math.min(g.materialIndex, mats.length - 1)];
          const s = normalizeGeo(sliceRange(srcNonIdx, g.start, g.count), m, tint, true);
          ensureBucket(bucketKeyForMat(mat), () => mat.map
            ? texBucket.mat
            : new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.95 }))
            .geos.push(s);
        }
      } else {
        const key = bucketKeyForMat(mats[0]);
        ensureBucket(key, () => mats[0].map
          ? texBucket.mat
          : new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.95 }))
          .geos.push(normalizeGeo(geo, m, tint, true));
      }
    });
  };

  // Slice a non-indexed geometry's vertex range [start, start+count).
  function sliceRange(srcNonIdx, start, count) {
    const v0 = start;
    const v1 = start + count;
    const out = new THREE.BufferGeometry();
    for (const attr of Object.keys(srcNonIdx.attributes)) {
      const src = srcNonIdx.attributes[attr];
      const n = v1 - v0;
      const arr = new src.array.constructor(n * src.itemSize);
      for (let v = 0; v < n; v++) {
        for (let c = 0; c < src.itemSize; c++) arr[v * src.itemSize + c] = src.array[(v0 + v) * src.itemSize + c];
      }
      out.setAttribute(attr, new THREE.BufferAttribute(arr, src.itemSize));
    }
    return out;
  }

  // Manual primitive (boxes, tanks): straight into a named bucket.
  const addPrim = (geo, bkt, px, py, pz, ry = 0) => {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(px, py, pz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)),
      new THREE.Vector3(1, 1, 1));
    bkt.geos.push(normalizeGeo(geo, m));
  };

  // --- Four street-facing rows of wall-to-wall lots, flush behind the footpath ---
  // Each side: rot turns the module's +Z front to the street; lat is the signed
  // facade-line offset from the block center along the street normal.
  const sides = [
    { rot: Math.PI, ax: 'x', latSign: -1, }, // south row, faces -Z
    { rot: 0, ax: 'x', latSign: 1 },         // north row, faces +Z
    { rot: -Math.PI / 2, ax: 'z', latSign: -1 }, // west row, faces -X
    { rot: Math.PI / 2, ax: 'z', latSign: 1 },   // east row, faces +X
  ];
  // Shop names come out of ONE shuffled bag for the whole block (s40: a
  // per-side bag let the same board appear on all four sides of one
  // junction). The pool is rotated by a hash of the block centre first, so
  // neighbouring blocks don't lead with the same handful of names either.
  const bagRot = ((Math.round(cx) * 73856093) ^ (Math.round(cz) * 19349663)) >>> 0;
  const blockPool = SHOP_NAMES.slice(bagRot % SHOP_NAMES.length)
    .concat(SHOP_NAMES.slice(0, bagRot % SHOP_NAMES.length));
  let signBag = [];
  const nextSign = () => {
    if (!signBag.length) {
      signBag = blockPool.map((n) => n);
      for (let k = signBag.length - 1; k > 0; k--) {
        const j = Math.floor(rng() * (k + 1));
        [signBag[k], signBag[j]] = [signBag[j], signBag[k]];
      }
    }
    return signBag.pop();
  };
  for (const side of sides) {
    let i = 0;
    while (i < count) {
      let mods = 3 + Math.floor(rng() * 3); // 6-12m lot
      if (count - i < 5) mods = count - i;  // absorb the tail into the last lot
      if (mods < 2) break;
      const stories = 2 + Math.floor(rng() * 4); // 6-15m tall
      // Painted plaster tints — Thamel facades are rarely bare
      const tint = new THREE.Color(LOT_TINTS[Math.floor(rng() * LOT_TINTS.length)])
        .multiplyScalar(0.85 + rng() * 0.35);
      const { parts, height, bay } = planLot(mods, stories, rng);
      const wPos = (mIdx) => {
        const a = -face + (mIdx + 0.5) * spacing;
        return side.ax === 'x'
          ? { x: cx + a, z: cz + side.latSign * face }
          : { x: cx + side.latSign * face, z: cz + a };
      };
      for (const part of parts) {
        const p = wPos(i + Math.floor(part.x / KIT_W));
        if (part.name === 'Shutter') {
          // Painted rolling shutter: thin box hugging the facade line
          const hex = SHUTTER_PAINTS[part.color];
          const bkt = ensureBucket('shut' + hex.toString(16), () =>
            new THREE.MeshStandardMaterial({ map: shutterTex, color: hex, roughness: 0.85 }));
          const sw = spacing * 0.9;
          const lat = side.latSign * (face - 0.05);
          addPrim(side.ax === 'x' ? new THREE.BoxGeometry(sw, 2.6, 0.14) : new THREE.BoxGeometry(0.14, 2.6, sw),
            bkt, side.ax === 'x' ? p.x : cx + lat, 1.32, side.ax === 'x' ? cz + lat : p.z);
          continue;
        }
        // Ground-floor shop windows: their kit glass is near-white and the
        // desat pass keeps it at full luminance — under sun it blows out to
        // paper-white slabs. Push the whole module down to closed-glass dark.
        const glassy = part.y === 0 && /Window|FullWindow/i.test(part.name);
        const modTint = glassy ? tint.clone().multiplyScalar(0.42).lerp(new THREE.Color(0x1a2a33), 0.35) : tint;
        addModule(part.name, new THREE.Vector3(p.x, part.y, p.z), side.rot, modTint);
      }
      // Open shopfront bay: recessed into the lot, painted interior scene,
      // dark shell, goods props, sagging awning over the footpath.
      if (bay) {
        const RECESS = 1.8;
        const bayW = bay.mods * spacing;
        const bA0 = -face + (i + bay.start) * spacing;
        const aBay = bA0 + bayW / 2;
        const wo = (a, l) => side.ax === 'x' ? [cx + a, cz + l] : [cx + l, cz + a];
        const flatRot = side.ax === 'x'
          ? (side.latSign > 0 ? 0 : Math.PI)
          : (side.latSign > 0 ? Math.PI / 2 : -Math.PI / 2);
        const darkBkt = ensureBucket('baydark', () =>
          new THREE.MeshStandardMaterial({ color: 0x241f19, roughness: 1 }));
        // Interior back wall (the lit shelf scene)
        {
          const [wx, wz] = wo(aBay, side.latSign * (face - RECESS + 0.02));
          staticAdd(shopInteriorMatFor(bay.kind), new THREE.PlaneGeometry(bayW - 0.25, 2.55), wx, 1.32, wz, flatRot);
        }
        // Dark shell: side jambs, back slab (blocks the shifted body), soffit
        {
          const [sx1, sz1] = wo(bA0 + 0.08, side.latSign * (face - RECESS / 2));
          const [sx2, sz2] = wo(bA0 + bayW - 0.08, side.latSign * (face - RECESS / 2));
          const jamb = side.ax === 'x'
            ? new THREE.BoxGeometry(0.16, 2.9, RECESS)
            : new THREE.BoxGeometry(RECESS, 2.9, 0.16);
          addPrim(jamb, darkBkt, sx1, 1.45, sz1);
          const jamb2 = side.ax === 'x'
            ? new THREE.BoxGeometry(0.16, 2.9, RECESS)
            : new THREE.BoxGeometry(RECESS, 2.9, 0.16);
          addPrim(jamb2, darkBkt, sx2, 1.45, sz2);
          const [bx, bz] = wo(aBay, side.latSign * (face - RECESS - 0.15));
          addPrim(side.ax === 'x'
            ? new THREE.BoxGeometry(bayW, 2.9, 0.3)
            : new THREE.BoxGeometry(0.3, 2.9, bayW), darkBkt, bx, 1.45, bz);
          const [ox, oz] = wo(aBay, side.latSign * (face - RECESS / 2));
          addPrim(side.ax === 'x'
            ? new THREE.BoxGeometry(bayW, 0.3, RECESS)
            : new THREE.BoxGeometry(RECESS, 0.3, bayW), darkBkt, ox, 2.8, oz);
        }
        // Goods: counter + crates + sacks (what a Thamel pasal actually holds)
        {
          const woodHex = 0x6e5238, crateHex = 0x8a6a42, sackHex = 0xb09a6a;
          const counterBkt = ensureBucket('goods' + woodHex.toString(16), () =>
            new THREE.MeshStandardMaterial({ color: woodHex, roughness: 0.95 }));
          const crateBkt = ensureBucket('goods' + crateHex.toString(16), () =>
            new THREE.MeshStandardMaterial({ color: crateHex, roughness: 0.95 }));
          const sackBkt = ensureBucket('goods' + sackHex.toString(16), () =>
            new THREE.MeshStandardMaterial({ color: sackHex, roughness: 1 }));
          const [kx, kz] = wo(aBay + (rng() - 0.5) * bayW * 0.4, side.latSign * (face - RECESS + 0.5));
          addPrim(side.ax === 'x'
            ? new THREE.BoxGeometry(bayW * 0.45, 0.85, 0.5)
            : new THREE.BoxGeometry(0.5, 0.85, bayW * 0.45), counterBkt, kx, 0.55, kz);
          for (let cr = 0; cr < 2; cr++) {
            const [cx2, cz2] = wo(bA0 + (0.35 + rng() * (bayW - 0.7)), side.latSign * (face - 0.6 - rng() * (RECESS - 1.0)));
            addPrim(new THREE.BoxGeometry(0.42, 0.34, 0.42), cr % 2 ? sackBkt : crateBkt, cx2, 0.29, cz2);
          }
        }
        if (bay.awning) {
          const [base, stripe] = AWNING_COLORS[bay.awn];
          const [wx, wz] = wo(aBay, side.latSign * face);
          staticAdd(awningMatFor(base, stripe), makeAwningGeo(bayW + 0.4, 1.0), wx, 2.5, wz, flatRot);
        }
      }
      // Solid body behind the facade so the lot has real mass and a roof
      const w = mods * spacing;
      const aMid = -face + (i + mods / 2) * spacing;
      // Shopfront signboards: flat board above the shop + occasional
      // perpendicular hanging sign (the classic Thamel look). Materials are
      // cached per (name,color) and geometry baked into the static merger —
      // ~370 boards used to be 370 draw calls; now they share ~SHOP_NAMES.
      if (rng() < 0.7) {
        const [name, color] = nextSign();
        const sKey = name + '|' + color;
        let sMat = signMatCache.get(sKey);
        if (!sMat) {
          sMat = new THREE.MeshBasicMaterial({ map: makeSignTexture(name, color) });
          // s22: painted signboards are NOT neon — the 0.35 day floor dimmed
          // the whole board to a near-black void (the LAKPA crop verdict).
          // Own dial: ~full colour at day, boosted when the lamps come on.
          sMat.userData.base = new THREE.Color(color).getHex();
          signMatsList.push(sMat);
          signMatCache.set(sKey, sMat);
          noShadowMats.add(sMat);
        }
        const out = side.latSign * 0.1;
        const flatRot = side.ax === 'x' ? (side.latSign > 0 ? 0 : Math.PI) : (side.latSign > 0 ? Math.PI / 2 : -Math.PI / 2);
        staticAdd(sMat, new THREE.PlaneGeometry(w * 0.85, 0.9),
          side.ax === 'x' ? cx + aMid : cx + side.latSign * face + out,
          2.75,
          side.ax === 'x' ? cz + side.latSign * face + out : cz + aMid,
          flatRot);
        if (rng() < 0.45) {
          const along = aMid + (rng() - 0.5) * w * 0.7;
          const hangRot = side.ax === 'x' ? Math.PI / 2 : 0;
          staticAdd(sMat, new THREE.PlaneGeometry(0.7, 1.5),
            side.ax === 'x' ? cx + along : cx + side.latSign * (face + 0.45),
            2.6,
            side.ax === 'x' ? cz + side.latSign * (face + 0.45) : cz + along,
            hangRot, (rng() - 0.5) * 0.08);
        }
      }
      const depth = LOT_DEPTH - 0.5;
      const bkt = bodyBucket(BODY_COLORS[Math.floor(rng() * BODY_COLORS.length)]);
      // Open-bay lots push the body back so the recess is real; a header
      // wall above the bay opening keeps the facade line solid.
      const bayShift = bay ? 1.8 : 0;
      const bodyLat = side.latSign * (face - bayShift - depth / 2 - 0.5);
      addPrim(side.ax === 'x'
        ? new THREE.BoxGeometry(w, height, depth)
        : new THREE.BoxGeometry(depth, height, w),
        bkt,
        side.ax === 'x' ? cx + aMid : cx + bodyLat,
        height / 2,
        side.ax === 'x' ? cz + bodyLat : cz + aMid);
      // ROOFSCAPE (s25): the flat painted body top made every roof in the
      // city read pale cream from the air and from the hillsides. Real KTM
      // low-rise is a sea of corrugated tin (rust/oxide-red/blue-grey/green
      // /zinc), with grey concrete slabs on the taller replacements and a
      // few mud-terrace tans. Slab overhangs the body slightly, like real
      // sheeting pinned past the wall line.
      {
        const rRoll = rng();
        const rKind = rRoll < 0.58 ? 'tin' : rRoll < 0.88 ? 'conc' : 'mud';
        const rColor = rKind === 'tin'
          ? TIN_ROOF_COLORS[Math.floor(rng() * TIN_ROOF_COLORS.length)]
          : rKind === 'conc' ? CONC_ROOF_COLORS[Math.floor(rng() * CONC_ROOF_COLORS.length)]
            : 0x9d8f78;
        const roofBkt = ensureBucket('roof' + rKind + rColor.toString(16), () => roofMatFor('thamel', rKind === 'tin' ? 'tin' : 'conc', rColor));
        addPrim(side.ax === 'x'
          ? new THREE.BoxGeometry(w + 0.3, 0.16, depth + 0.3)
          : new THREE.BoxGeometry(depth + 0.3, 0.16, w + 0.3),
          roofBkt,
          side.ax === 'x' ? cx + aMid : cx + bodyLat,
          height + 0.08,
          side.ax === 'x' ? cz + bodyLat : cz + aMid);
      }
      if (bay) {
        const bayW = bay.mods * spacing;
        const aBay = -face + (i + bay.start) * spacing + bayW / 2;
        const hdrLat = side.latSign * (face - 0.25);
        addPrim(side.ax === 'x'
          ? new THREE.BoxGeometry(bayW, height - 2.95, 0.5)
          : new THREE.BoxGeometry(0.5, height - 2.95, bayW),
          bkt,
          side.ax === 'x' ? cx + aBay : cx + hdrLat,
          (2.95 + height) / 2,
          side.ax === 'x' ? cz + hdrLat : cz + aBay);
      }
      // Roof clutter: black water tank + AC units (very Kathmandu)
      if (rng() < 0.65) {
        addPrim(new THREE.CylinderGeometry(0.55, 0.55, 0.95, 10), bkt,
          side.ax === 'x' ? cx + aMid + (rng() - 0.5) * w * 0.6 : cx + side.latSign * (face - 2 - rng() * 3),
          height + 0.45,
          side.ax === 'x' ? cz + side.latSign * (face - 2 - rng() * 3) : cz + aMid + (rng() - 0.5) * w * 0.6);
      }
      for (let m = 0; m < mods; m++) {
        if (rng() < 0.22) {
          const p = wPos(i + m);
          addModule('Prop_ACUnit', new THREE.Vector3(
            side.ax === 'x' ? p.x + (rng() - 0.5) * spacing : cx + side.latSign * (face - 1.5 - rng() * 2.5),
            height + 0.26, // sits ON the roof slab (slab top = height + 0.16)
            side.ax === 'x' ? cz + side.latSign * (face - 1.5 - rng() * 2.5) : p.z + (rng() - 0.5) * spacing
          ), rng() * Math.PI);
        }
      }
      // Facade AABBs: solids on the facade line, but open-bay lots let you
      // walk INTO the shopfront — the bay's own AABB sits at the back wall.
      {
        const lotA0 = -face + i * spacing;
        const pushObs = (a0, a1, lat, halfLat) => {
          const am = (a0 + a1) / 2;
          obstacles.push(side.ax === 'x'
            ? { x: cx + am, z: cz + lat, hw: (a1 - a0) / 2, hz: halfLat }
            : { x: cx + lat, z: cz + am, hw: halfLat, hz: (a1 - a0) / 2 });
        };
        if (bay) {
          const RECESS = 1.8;
          const bA0 = -face + (i + bay.start) * spacing;
          const bA1 = bA0 + bay.mods * spacing;
          if (bA0 - lotA0 > 0.3) pushObs(lotA0, bA0, side.latSign * face, 0.9);
          if (lotA0 + w - bA1 > 0.3) pushObs(bA1, lotA0 + w, side.latSign * face, 0.9);
          pushObs(bA0, bA1, side.latSign * (face - RECESS + 0.45), 0.45);
        } else {
          pushObs(lotA0, lotA0 + w, side.latSign * face, 0.9);
        }
      }
      i += mods;
    }
  }

  // Paved slab under the whole block — no grass peeking through gaps.
  // Textured dusty yard concrete (flat single-tone read as a raw tan slab
  // under sun, s21); three tint buckets break the uniform block field.
  const slabIdx = Math.abs(Math.round(cx / SPACING) * 7 + Math.round(cz / SPACING) * 13) % 3;
  const slabTints = [0x9a9184, 0x8e8578, 0xa29a8b];
  const slabBucket = ensureBucket('slab' + slabIdx, () => {
    if (!buildCity._slabTex) buildCity._slabTex = makeBlockSlabTexture();
    return new THREE.MeshStandardMaterial({ color: slabTints[slabIdx], map: buildCity._slabTex, roughness: 1 });
  });
  addPrim(new THREE.BoxGeometry(inner, 0.12, inner), slabBucket, cx, 0.0, cz);

  // Interior core: a plain tall box so you can't see over/through the block.
  const coreW = face * 2 - (LOT_DEPTH + 0.4) * 2;
  const coreBucket = ensureBucket('core', () =>
    new THREE.MeshStandardMaterial({ color: 0x5a4f42, roughness: 1 }));
  addPrim(new THREE.BoxGeometry(coreW, 8.5, coreW), coreBucket, cx, 4.25, cz);
  obstacles.push({ x: cx, z: cz, hw: coreW / 2, hz: coreW / 2 });
}

export function buildCity(scene) {
  const obstacles = []; // {x, z, hw, hz}
  const cityGroup = new THREE.Group();
  scene.add(cityGroup);
  const m4 = new THREE.Matrix4();
  staticBuckets.clear();
  // Shared lamp light-pool material (filled in by the street-lamp block below,
  // faded in/out by the main loop as night falls).
  // s100: makePoolTexture (wide sodium wash, not the hot-core profile) and
  // colour 1.5x — at opacity 0.40 the pool core now adds ~0.48 linear
  // (~165/255 over the black night road) and the wash tail ~0.1-0.2, so the
  // street between lamps reads as lit asphalt instead of a black hole.
  const lampPoolMat = new THREE.MeshBasicMaterial({
    map: makePoolTexture('rgba(255,208,148,0.8)'),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0,
  });
  lampPoolMat.color.setHex(0xffffff).multiplyScalar(1.5);
  // s92: near-field wash fix — a pool quad under a lamp just off-frame right
  // read as a floating pale smudge over the foreground at dusk/night
  // (s92head dusk+night bottom-right corner; s92_probe rays hit the pool
  // InstancedMesh at 5.9-11.1 m). At grazing angles the gradient tail covers
  // the near ground uniformly with no pole/head in frame to anchor it, so it
  // reads as a smudge, not a pool. Fade pools out below ~9 m in-shader.
  // s100 round 2: the 5-9 softening FAILED its graze regression (j_graze_night
  // — a 6-10 m pool blanketed the foreground zebra crossing as a flat cream
  // sheet; exactly the s92 class). 9-13 stays; street-view pools sit past
  // 13 m (nearest judged pool vertices were at 9.75 m) so they don't need it.
  lampPoolMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vPoolDist;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n  vPoolDist = length(mvPosition.xyz);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vPoolDist;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.a *= smoothstep(9.0, 13.0, vPoolDist);');
  };

  // --- Roads (asphalt textured) ---
  // One texture per direction: the repeat rides the geometry's length axis,
  // so V roads tile along Z and H roads along X (a shared texture left the
  // horizontal roads stretched into flat gray).
  const asphaltTex = makeAsphaltTexture();
  const asphaltTexH = asphaltTex.clone();
  asphaltTexH.needsUpdate = true;
  // bump+roughness share one canvas; the H copy needs the same UV rotation
  // as its color map so tracks stay aligned with the lanes.
  const roadSurface = makeAsphaltSurfaceMap();
  const roadSurfaceH = roadSurface.clone();
  roadSurfaceH.needsUpdate = true;
  const len = roads[roads.length - 1] - roads[0] + ROAD_HALF * 2;
  const roadGeoV = new THREE.PlaneGeometry(ROAD_HALF * 2, len);
  const roadGeoH = new THREE.PlaneGeometry(len, ROAD_HALF * 2);
  asphaltTex.repeat.set(1, len / 12);
  asphaltTexH.repeat.set(1, len / 12);
  roadSurface.repeat.set(1, len / 12);
  roadSurfaceH.repeat.set(1, len / 12);
  // The H geometry's long axis is X, i.e. the U coordinate — rotate the UVs.
  asphaltTexH.rotation = Math.PI / 2;
  asphaltTexH.center.set(0.5, 0.5);
  roadSurfaceH.rotation = Math.PI / 2;
  roadSurfaceH.center.set(0.5, 0.5);
  // s63: carriageway albedo dropped a full step so the street separates from
  // the footpath/slab family (they sampled the SAME on-screen value before).
  // Wet-lerp constants in main.js ride on this hex — keep them in sync.
  // s89 NOON CONFETTI FIX: bumpScale 0.045 turned every 5 cm aggregate stone
  // in the surface map into a sun-catching microfacet — daylight street frames
  // wore a scatter of pale glints across tarmac AND zebra paint (s88 morning
  // crop). 0.022 keeps the lane-track relief, kills the sparkle.
  const roadMat = new THREE.MeshStandardMaterial({ color: 0xb3aa99, map: asphaltTex, roughnessMap: roadSurface, bumpMap: roadSurface, bumpScale: 0.022, roughness: 1.0, metalness: 0 });
  const roadMatH = new THREE.MeshStandardMaterial({ color: 0xb3aa99, map: asphaltTexH, roughnessMap: roadSurfaceH, bumpMap: roadSurfaceH, bumpScale: 0.022, roughness: 1.0, metalness: 0 });
  // All V roads merge into one mesh, all H roads into another (2 draws).
  // H planes sit 4mm above V: the two layers overlap across every
  // intersection square, and identical heights z-fight there — faint
  // polygon outlines swimming on the asphalt (fb1_facade evidence).
  const roadVGeos = [], roadHGeos = [];
  for (const r of roads) {
    roadVGeos.push(roadGeoV.clone().rotateX(-Math.PI / 2).translate(r, 0.02, 0));
    roadHGeos.push(roadGeoH.clone().rotateX(-Math.PI / 2).translate(0, 0.024, r));
  }
  const roadV = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(roadVGeos), roadMat);
  const roadH = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(roadHGeos), roadMatH);
  roadV.receiveShadow = true;
  roadH.receiveShadow = true;
  cityGroup.add(roadV, roadH);

  // --- Potholes (decals) ---
  {
    const potholeTex = makePotholeTexture();
    const geo = new THREE.PlaneGeometry(2.4, 1.8);
    const mat = new THREE.MeshLambertMaterial({ map: potholeTex, transparent: true, depthWrite: false });
    const count = 60;
    const holes = new THREE.InstancedMesh(geo, mat, count);
    for (let i = 0; i < count; i++) {
      const vertical = Math.random() < 0.5;
      const line = roads[Math.floor(Math.random() * roads.length)];
      const along = roads[0] + Math.random() * (roads[roads.length - 1] - roads[0]);
      const lat = (Math.random() - 0.5) * (ROAD_HALF * 2 - 2);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, vertical ? 0 : Math.PI / 2));
      m4.compose(
        new THREE.Vector3(vertical ? line + lat : along, 0.045, vertical ? along : line + lat),
        q,
        new THREE.Vector3(1, 1, 1).multiplyScalar(0.7 + Math.random() * 0.9)
      );
      holes.setMatrixAt(i, m4);
    }
    cityGroup.add(holes);
  }

  // --- Manhole covers (instanced decals, s76) ---
  // The near-field carriageway had literally nothing on it for 10 m at a
  // stretch — flat clay read. Iron covers in the wheel tracks are the
  // constant of every KTM street (and they double as a scale cue).
  function makeManholeTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);
    const R = 52;
    ctx.save();
    ctx.translate(64, 64);
    // iron body
    ctx.fillStyle = 'rgba(46,42,38,1)';
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
    // raised rim: lighter ring + bolt studs
    ctx.strokeStyle = 'rgba(88,80,70,0.9)';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, R - 4, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(104,94,80,0.9)';
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      ctx.beginPath(); ctx.arc(Math.cos(a) * (R - 10), Math.sin(a) * (R - 10), 2.4, 0, Math.PI * 2); ctx.fill();
    }
    // inner pattern: concentric worn arcs + two sweep slots
    ctx.strokeStyle = 'rgba(30,27,24,0.7)';
    for (const rr of [10, 18, 26, 34]) { ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, rr, 0, Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = 'rgba(24,22,19,0.8)';
    ctx.fillRect(-16, -3, 12, 6); ctx.fillRect(6, -3, 12, 6);
    // rust + dust weathering
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * Math.PI * 2, rr = Math.random() * (R - 6);
      ctx.fillStyle = `rgba(${110 + Math.random() * 40},${60 + Math.random() * 30},30,${0.10 + Math.random() * 0.15})`;
      ctx.beginPath(); ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, 2 + Math.random() * 5, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2, rr = Math.random() * R;
      ctx.fillStyle = `rgba(150,138,116,${0.08 + Math.random() * 0.12})`;
      ctx.beginPath(); ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, 2 + Math.random() * 6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  {
    const mhTex = makeManholeTexture();
    const geo = new THREE.PlaneGeometry(1.05, 1.05);
    const mat = new THREE.MeshLambertMaterial({ map: mhTex, transparent: true, depthWrite: false });
    const count = 130;
    const mhs = new THREE.InstancedMesh(geo, mat, count);
    const qMH = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    const inCross = (a) => roads.some((r) => Math.abs(a - r) < ROAD_HALF + 2.2);
    for (let i = 0; i < count; i++) {
      const vertical = Math.random() < 0.5;
      const line = roads[Math.floor(Math.random() * roads.length)];
      const along = roads[0] + Math.random() * (roads[roads.length - 1] - roads[0]);
      // sit in a wheel track (lanes ±2.2m) with jitter, dodge intersections
      const track = (Math.random() < 0.5 ? -1 : 1) * (2.2 + (Math.random() - 0.5) * 0.7);
      if (inCross(along)) { m4.compose(new THREE.Vector3(-999, 0, -999), qMH, new THREE.Vector3(0.001, 0.001, 0.001)); mhs.setMatrixAt(i, m4); continue; }
      m4.compose(
        new THREE.Vector3(vertical ? line + track : along, 0.036, vertical ? along : line + track),
        qMH,
        new THREE.Vector3(0.9 + Math.random() * 0.25, 0.9 + Math.random() * 0.25, 1));
      mhs.setMatrixAt(i, m4);
    }
    mhs.receiveShadow = true;
    cityGroup.add(mhs);
  }

  // --- Oil stains (instanced decals, s76) ---
  // Dark umber drip blooms where tempos queue and park — the other constant
  // the bare carriageway lacked. Irregular overlapping ellipses, quiet alpha.
  function makeStainTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);
    for (let i = 0; i < 7; i++) {
      const x = 64 + (Math.random() - 0.5) * 44, y = 64 + (Math.random() - 0.5) * 44;
      const r = 10 + Math.random() * 26;
      const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, 'rgba(34,26,20,0.30)');
      grad.addColorStop(0.6, 'rgba(34,26,20,0.18)');
      grad.addColorStop(1, 'rgba(34,26,20,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // fresh dark drips at the core
    for (let i = 0; i < 4; i++) {
      const x = 64 + (Math.random() - 0.5) * 26, y = 64 + (Math.random() - 0.5) * 26;
      ctx.fillStyle = 'rgba(22,17,13,0.35)';
      ctx.beginPath(); ctx.arc(x, y, 3 + Math.random() * 7, 0, Math.PI * 2); ctx.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  {
    const stTex = makeStainTexture();
    const geo = new THREE.PlaneGeometry(2.6, 1.9);
    const mat = new THREE.MeshLambertMaterial({ map: stTex, transparent: true, depthWrite: false });
    const count = 110;
    const sts = new THREE.InstancedMesh(geo, mat, count);
    const qST = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    const qSH = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, Math.PI / 2));
    for (let i = 0; i < count; i++) {
      const vertical = Math.random() < 0.5;
      const line = roads[Math.floor(Math.random() * roads.length)];
      const along = roads[0] + Math.random() * (roads[roads.length - 1] - roads[0]);
      const q = vertical ? qST : qSH;
      m4.compose(
        new THREE.Vector3(vertical ? line + (Math.random() - 0.5) * 7 : along, 0.034, vertical ? along : line + (Math.random() - 0.5) * 7),
        q,
        new THREE.Vector3(0.7 + Math.random() * 0.8, 0.7 + Math.random() * 0.8, 1).multiplyScalar(1));
      sts.setMatrixAt(i, m4);
    }
    sts.receiveShadow = true;
    cityGroup.add(sts);
  }

  // --- Center lane dashes (instanced) ---
  // Lambert, not Basic: unlit chalk stayed full-bright inside shadowed
  // streets and read as giant white paint smears on the dark asphalt.
  // Worn-paint texture + per-dash tone/scale jitter: crisp identical
  // rectangles read as masking tape lying on the road.
  const dashTex = makeDashTexture();
  const dashGeo = new THREE.PlaneGeometry(0.28, 2.0);
  const dashMat = new THREE.MeshLambertMaterial({ map: dashTex, transparent: true, depthWrite: false, color: 0xffffff });
  const perRoad = Math.ceil(len / 5) + 2;
  const dashCount = roads.length * 2 * perRoad;
  const dashes = new THREE.InstancedMesh(dashGeo, dashMat, dashCount);
  const qV = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  const qH = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, Math.PI / 2));
  const dashColor = new THREE.Color();
  let di = 0;
  // Centerlines BREAK at intersections — the old runs painted a V dash and
  // an H dash on top of each other inside every crossing square, which read
  // as randomly rotated markings scattered across the junction
  // (fb1_facade evidence).
  const inCrossing = (a) => roads.some((r) => Math.abs(a - r) < ROAD_HALF + 2.2);
  for (const rx of roads) {
    for (let z = roads[0]; z <= roads[roads.length - 1]; z += 5) {
      if (inCrossing(z)) continue;
      const s = 0.85 + Math.random() * 0.3;
      m4.compose(new THREE.Vector3(rx, 0.04, z), qV, new THREE.Vector3(0.8 + Math.random() * 0.3, s, 1));
      dashes.setMatrixAt(di, m4);
      // Per-dash paint tone: fresh cream through sun-bleached grey
      const wear = Math.random();
      dashColor.setRGB(0.80 - wear * 0.14, 0.78 - wear * 0.15, 0.70 - wear * 0.15);
      dashes.setColorAt(di, dashColor);
      di++;
    }
  }
  for (const rz of roads) {
    for (let x = roads[0]; x <= roads[roads.length - 1]; x += 5) {
      if (inCrossing(x)) continue;
      const s = 0.85 + Math.random() * 0.3;
      m4.compose(new THREE.Vector3(x, 0.04, rz), qH, new THREE.Vector3(0.8 + Math.random() * 0.3, s, 1));
      dashes.setMatrixAt(di, m4);
      const wear = Math.random();
      dashColor.setRGB(0.80 - wear * 0.14, 0.78 - wear * 0.15, 0.70 - wear * 0.15);
      dashes.setColorAt(di, dashColor);
      di++;
    }
  }
  dashes.count = di;
  dashes.receiveShadow = true;
  cityGroup.add(dashes);

  // --- Zebra crossings (instanced) ---
  // Junction mouths used to be bare asphalt aprons — the single biggest
  // "empty wide road" tell in the s21 sweep. Worn white bars on every
  // approach of every intersection, same chalk family as the dashes.
  {
    const zTex = makeZebraTexture();
    const zGeo = new THREE.PlaneGeometry(0.55, 2.6);
    const zMat = new THREE.MeshLambertMaterial({ map: zTex, transparent: true, depthWrite: false });
    const stripesPer = 11;
    const zebras = new THREE.InstancedMesh(zGeo, zMat, roads.length * roads.length * 4 * stripesPer);
    const qZV = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)); // bars long in Z
    const qZH = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, Math.PI / 2)); // bars long in X
    const zColor = new THREE.Color();
    const mouth = ROAD_HALF + 2.2;   // bar-row offset from the intersection centre
    const span = stripesPer * 0.6;   // bars across a ~6.6m mouth
    let zi = 0;
    for (const rx of roads) {
      for (const rz of roads) {
        for (const s of [-1, 1]) {
          // V-road approaches: bars elongated along Z, marched across X
          for (let b = 0; b < stripesPer; b++) {
            const x = rx - span / 2 + 0.3 + b * 0.6;
            const z = rz + s * mouth;
            const sc = 0.9 + Math.random() * 0.25;
            m4.compose(new THREE.Vector3(x, 0.034, z), qZV, new THREE.Vector3(sc, sc, 1));
            zebras.setMatrixAt(zi, m4);
            const wear = Math.random();
            // s32: 0.76 tone + noon sun crossed the bloom threshold — glowing
            // planks. Dusty worn paint sits at 0.60 with deeper wear range.
            zColor.setRGB(0.62 - wear * 0.14, 0.60 - wear * 0.14, 0.53 - wear * 0.13);
            zebras.setColorAt(zi, zColor);
            zi++;
          }
          // H-road approaches: bars elongated along X, marched across Z
          for (let b = 0; b < stripesPer; b++) {
            const x = rx + s * mouth;
            const z = rz - span / 2 + 0.3 + b * 0.6;
            const sc = 0.9 + Math.random() * 0.25;
            m4.compose(new THREE.Vector3(x, 0.034, z), qZH, new THREE.Vector3(sc, sc, 1));
            zebras.setMatrixAt(zi, m4);
            const wear = Math.random();
            // s32: 0.76 tone + noon sun crossed the bloom threshold — glowing
            // planks. Dusty worn paint sits at 0.60 with deeper wear range.
            zColor.setRGB(0.62 - wear * 0.14, 0.60 - wear * 0.14, 0.53 - wear * 0.13);
            zebras.setColorAt(zi, zColor);
            zi++;
          }
        }
      }
    }
    zebras.count = zi;
    zebras.receiveShadow = true;
    cityGroup.add(zebras);
  }

  // --- Raised footpaths with curb ---
  const inner = SPACING - ROAD_HALF * 2; // block size
  const pavingTex = makePavingTexture();
  pavingTex.repeat.set(0.5, inner / 5.6);
  const pavingTexH = pavingTex.clone();
  pavingTexH.needsUpdate = true;
  pavingTexH.rotation = Math.PI / 2;
  pavingTexH.center.set(0.5, 0.5);
  const sideMat = new THREE.MeshStandardMaterial({ color: 0xbdb9ac, map: pavingTex, roughness: 0.96 });
  const sideMatH = new THREE.MeshStandardMaterial({ color: 0xbdb9ac, map: pavingTexH, roughness: 0.96 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x8a887f, roughness: 0.9 });
  const FH = 0.22, FW = FOOTPATH_W;
  const sideGeoV = new THREE.BoxGeometry(FW, FH, inner);
  const sideGeoH = new THREE.BoxGeometry(inner, FH, FW);
  const curbGeoV = new THREE.BoxGeometry(FW + 0.25, FH * 0.5, inner);
  const curbGeoH = new THREE.BoxGeometry(inner, FH * 0.5, FW + 0.25);
  {
    // 8x8 blocks x 4 sides used to be 512 footpath+curb meshes; all curbs
    // merge into one mesh, footpaths into two (one per orientation).
    const sideVGeos = [], sideHGeos = [], curbGeos = [];
    for (let i = 0; i < roads.length - 1; i++) {
      for (let j = 0; j < roads.length - 1; j++) {
        const cx = (roads[i] + roads[i + 1]) / 2;
        const cz = (roads[j] + roads[j + 1]) / 2;
        const sides = [
          [cx, cz - inner / 2 + FW / 2, sideGeoV, curbGeoV, 0, -0.9],
          [cx, cz + inner / 2 - FW / 2, sideGeoV, curbGeoV, 0, 0.9],
          [cx - inner / 2 + FW / 2, cz, sideGeoH, curbGeoH, -0.9, 0],
          [cx + inner / 2 - FW / 2, cz, sideGeoH, curbGeoH, 0.9, 0],
        ];
        for (const [gx, gz, sg, cg, cbx, cbz] of sides) {
          const s = sg.clone().translate(gx, FH / 2, gz);
          (sg === sideGeoV ? sideVGeos : sideHGeos).push(s);
          curbGeos.push(cg.clone().translate(gx + cbx, FH * 0.25, gz + cbz));
        }
      }
    }
    const sideV = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(sideVGeos), sideMat);
    const sideH = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(sideHGeos), sideMatH);
    const curbs = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(curbGeos), curbMat);
    sideV.receiveShadow = true;
    sideH.receiveShadow = true;
    curbs.receiveShadow = true;
    cityGroup.add(sideV, sideH, curbs);
  }

  // --- Buildings ---
  const shutterMat = new THREE.MeshStandardMaterial({ map: shutterTex, roughness: 0.85 });
  const signMats = SHOP_NAMES.map(([name, color]) => ({
    tex: makeSignTexture(name, color),
    mat: new THREE.MeshBasicMaterial({ map: null }),
  }));
  for (const s of signMats) {
    s.mat = new THREE.MeshBasicMaterial({ map: s.tex });
    noShadowMats.add(s.mat);
  }
  let signIdx = 0;
  const isCenter = (i) => i === Math.floor(roads.length / 2);
  // Blocks reserved for landmarks (built below, no generic houses)
  const landmarkBlocks = new Set(LANDMARK_BLOCKS);
  // The four blocks around the central plaza are the dense Thamel district
  // (centre-relative block keys — s44 remap keeps their world positions)
  const thamelBlocks = new Set([
    `${CI - 1},${CI}`, `${CI},${CI - 1}`, `${CI + 1},${CI}`, `${CI},${CI + 1}`,
  ]);
  // Yard slabs for the GENERIC blocks: they had none — every ordinary block
  // sat on the bare ground plane, reading as flat tan dirt fields around the
  // house rows (s21 down-ray: no slab hit anywhere in a generic block; the
  // paved slab existed only in Thamel). Three tinted textured variants.
  const slabYardTex = makeBlockSlabTexture();
  const slabMats = [0x9a9184, 0x8e8578, 0xa29a8b].map(c =>
    new THREE.MeshStandardMaterial({ color: c, map: slabYardTex, roughness: 1 }));
  for (let i = 0; i < roads.length - 1; i++) {
    for (let j = 0; j < roads.length - 1; j++) {
      const cx = (roads[i] + roads[i + 1]) / 2;
      const cz = (roads[j] + roads[j + 1]) / 2;
      // Central block: plaza with stupa (below)
      if (isCenter(i) && isCenter(j)) continue;
      // Landmark blocks: pagoda temple + eyes stupa (below)
      if (landmarkBlocks.has(`${i},${j}`)) continue;

      // Thamel-style dense blocks hug the central plaza
      if (thamelBlocks.has(`${i},${j}`)) {
        buildThamelBlock(cityGroup, obstacles, buildingMats, cx, cz, inner, mulberry32(i * 31 + j * 17 + 7), neonMats);
        continue;
      }
      // Generic blocks: rows of adjoining houses around the perimeter (with
      // the odd gap as a driveway/courtyard), not scattered toy boxes.
      // All static geometry merges into a few buckets per block — the
      // skyline gets per-block character (low rows / mid mix / tall slabs)
      // and Kathmandu rooftop clutter: water tanks, rooftop sheds with
      // parapets, rebar stubs on unfinished tops, TV antennas.
      {
        const rng = mulberry32(i * 57 + j * 23 + 3);
        const inset = FOOTPATH_W + 0.4;
        const face = inner / 2 - inset;
        // Skyline character for the whole block
        const roll = rng();
        const [hLo, hHi] = roll < 0.35 ? [3.2, 6.2] : roll < 0.75 ? [4.2, 8.4] : [6.4, 12];
        // Geometry goes straight into the city-wide static merger — the
        // ~74 generic blocks used to merge per block (~1000 meshes).
        const NEON = [0x40c4ff, 0xe040fb, 0xff9e80, 0x69f0ae];
        const addBox = (mat, x, y, z, w, h, d, ry = 0) => {
          const geo = new THREE.BoxGeometry(w, h, d);
          if (ry) geo.rotateY(ry);
          geo.translate(x, y, z);
          staticBucket(mat, x, z).geos.push(geo);
        };
        const addCyl = (mat, x, y, z, r, h, seg = 10) => {
          const geo = new THREE.CylinderGeometry(r, r, h, seg);
          geo.translate(x, y, z);
          staticBucket(mat, x, z).geos.push(geo);
        };
        // yard slab first (see note above) — houses and courtyards sit on it
        addBox(slabMats[(i * 7 + j * 13) % 3], cx, 0.06, cz, inner, 0.12, inner);
        const house = (x, z, w, d, h, towardX, towardSign, plain = false) => {
          const fi = Math.floor(rng() * FACADES.length);
          addBox(facadeMatFor(fi, w, h), x, h / 2, z, w, h, d);
          obstacles.push({ x, z, hw: w / 2, hz: d / 2 });
          const clutterBkt = () => clutterMatFor(0x6b6560);
          // Setback top storey on taller houses (classic KTM step)
          if (h > 7 && rng() < 0.45) {
            const sw = w - 1.6, sd = d - 1.6, sh = 2.9;
            addBox(facadeMatFor(fi, sw, sh), x, h + sh / 2, z, sw, sh, sd);
            h += sh;
          }
          // ROOFSCAPE (s25): same tin/concrete/mud roof slabs as Thamel —
          // the outskirt blocks' bare texture tops read pale cream from the
          // air. Slab spans the whole house; setback tops keep their own.
          {
            const rRoll = rng();
            const rKind = rRoll < 0.58 ? 'tin' : rRoll < 0.88 ? 'conc' : 'mud';
            const rColor = rKind === 'tin'
              ? TIN_ROOF_COLORS[Math.floor(rng() * TIN_ROOF_COLORS.length)]
              : rKind === 'conc' ? CONC_ROOF_COLORS[Math.floor(rng() * CONC_ROOF_COLORS.length)]
                : 0x9d8f78;
            addBox(roofMatFor('generic', rKind === 'tin' ? 'tin' : 'conc', rColor), x, h + 0.08, z, w + 0.3, 0.16, d + 0.3);
          }
          // Parapet ring on flat roofs
          if (!plain && h > 4 && rng() < 0.6) {
            const t = 0.14, ph = 0.55;
            addBox(clutterBkt(), x, h + ph / 2, z - d / 2 + t / 2, w, ph, t);
            addBox(clutterBkt(), x, h + ph / 2, z + d / 2 - t / 2, w, ph, t);
            addBox(clutterBkt(), x - w / 2 + t / 2, h + ph / 2, z, t, ph, d - t * 2);
            addBox(clutterBkt(), x + w / 2 - t / 2, h + ph / 2, z, t, ph, d - t * 2);
          }
          // Rooftop shed room (dark box with a lighter door face)
          if (!plain && h > 4.5 && rng() < 0.5) {
            const shedMat = clutterMatFor(0x8d867e);
            const sw = 1.8 + rng(), sd = 1.6 + rng() * 0.6;
            const sx = x + (rng() - 0.5) * (w - sw - 0.6);
            const sz = z + (rng() - 0.5) * (d - sd - 0.6);
            addBox(shedMat, sx, h + 1.05, sz, sw, 2.1, sd);
          }
          // Black water tanks (very Kathmandu) — one or two
          const tanks = !plain && h > 5 ? (rng() < 0.3 ? 2 : rng() < 0.75 ? 1 : 0) : 0;
          for (let tk = 0; tk < tanks; tk++) {
            addCyl(clutterMatFor(0x1f2226),
              x + (rng() - 0.5) * w * 0.6, h + 0.45, z + (rng() - 0.5) * d * 0.6, 0.5, 0.9);
          }
          // Rebar stubs on unfinished tops
          if (!plain && h > 5.5 && rng() < 0.3) {
            const rustMat = clutterMatFor(0x6e4a3a);
            const n = 3 + Math.floor(rng() * 4);
            const bx = x + (rng() - 0.5) * w * 0.5;
            const bz = z + (rng() - 0.5) * d * 0.5;
            for (let r = 0; r < n; r++) {
              addCyl(rustMat, bx + (rng() - 0.5) * 1.4, h + 0.35, bz + (rng() - 0.5) * 1.4, 0.03, 0.7, 4);
            }
          }
          // TV antenna
          if (!plain && h > 4 && rng() < 0.35) {
            const darkMat = clutterMatFor(0x2a2d31);
            const ax = x + (rng() - 0.5) * w * 0.5;
            const az = z + (rng() - 0.5) * d * 0.5;
            addCyl(darkMat, ax, h + 0.9, az, 0.035, 1.8, 4);
            addCyl(darkMat, ax, h + 1.5, az, 0.35, 0.03, 4);
          }
          // Neon trim strips on some taller houses (night glow)
          if (!plain && h > 6 && rng() < 0.28) {
            const color = NEON[Math.floor(rng() * NEON.length)];
            if (!neonMatCache.has(color)) {
              const nm = new THREE.MeshBasicMaterial({ color });
              nm.userData.base = color;
              neonTrimMats.push(nm); // NOT in neonMats — trims die at daylight
              neonMatCache.set(color, nm);
            }
            const nm = neonMatCache.get(color);
            // s84: mid-facade random-height bars read as floating stripes
            // sliced by nothing (s83 carry, re-shown in s84_gold_north).
            // Snap to architectural lines: just under the roof/parapet edge
            // (roofline accent) or the shopfront header above the shutter
            // band (band top ~2.6, signs at 3.1). Edge-to-edge width so the
            // ends terminate AT the facade corners, never mid-air.
            const ny = rng() < 0.55 ? h - 0.28 : 2.85;
            addBox(nm, x, ny, z + d / 2 + 0.06, w - 0.15, 0.18, 0.1);
            addBox(nm, x, ny, z - d / 2 - 0.06, w - 0.15, 0.18, 0.1);
          }
          // s43: tall plain facades read as flat cardboard walls (east
          // transition street, carried since s41). Projecting balconies + AC
          // boxes break the plane on houses tall enough for a blank mid-band.
          if (!plain && h > 8.5 && rng() < 0.75) {
            const slabMat = clutterMatFor(0x9d968a);
            const railMat = clutterMatFor(0x56514b);
            const acMat = clutterMatFor(0x7c7f83);
            const s = towardSign ? 1 : -1;
            const nB = 1 + (rng() < 0.5 ? 1 : 0);
            for (let b = 0; b < nB; b++) {
              const by = 3.4 + b * 2.8 + rng() * 0.6;
              if (by > h - 1.6) break;
              const bw = Math.min(w * 0.55, 3.2);
              const bo = (rng() - 0.5) * (w - bw - 0.4); // along-facade offset
              if (towardX) {
                const fz = z + s * (d / 2 + 0.38);
                addBox(slabMat, x + bo, by, fz, bw, 0.14, 0.85);
                addBox(railMat, x + bo, by + 0.42, fz + s * 0.3, bw, 0.06, 0.05);
                addBox(railMat, x + bo - bw / 2, by + 0.3, fz + s * 0.3, 0.05, 0.75, 0.05);
                addBox(railMat, x + bo + bw / 2, by + 0.3, fz + s * 0.3, 0.05, 0.75, 0.05);
                if (rng() < 0.5) addBox(acMat, x + bo + bw * 0.75, by - 1.1, z + s * (d / 2 + 0.16), 0.5, 0.6, 0.26);
              } else {
                const fx = x + s * (w / 2 + 0.38);
                addBox(slabMat, fx, by, z + bo, 0.85, 0.14, bw);
                addBox(railMat, fx + s * 0.3, by + 0.42, z + bo, 0.05, 0.06, bw);
                addBox(railMat, fx + s * 0.3, by + 0.3, z + bo - bw / 2, 0.05, 0.75, 0.05);
                addBox(railMat, fx + s * 0.3, by + 0.3, z + bo + bw / 2, 0.05, 0.75, 0.05);
                if (rng() < 0.5) addBox(acMat, x + s * (w / 2 + 0.16), by - 1.1, z + bo + bw * 0.75, 0.26, 0.6, 0.5);
              }
            }
          }
          // Ground-floor shutter band + occasional sign facing the street.
          // (was: offset took the along-row length instead of the depth, so
          // wide houses launched their shutters up to 4.5m off the facade —
          // free-standing louver walls down the middle of the footpath.)
          if (h > 5) {
            // Painted-shutter variety: half stay weathered metal, half take a
            // dusty paint job (was one gray texture for every ground floor).
            const shutMat = rng() < 0.5
              ? shutterMat
              : shutterMatFor(SHUTTER_PAINTS[Math.floor(rng() * SHUTTER_PAINTS.length)]);
            addBox(shutMat, towardX ? x : x + (towardSign ? 1 : -1) * (w / 2 + 0.08), 1.3,
              towardX ? z + (towardSign ? 1 : -1) * (d / 2 + 0.08) : z,
              towardX ? w * 0.9 : 0.15, 2.6, towardX ? 0.15 : d * 0.9);
            if (!plain && rng() < 0.5) {
              const sMat = signMats[(i * 7 + j * 5 + Math.floor(rng() * SHOP_NAMES.length)) % signMats.length].mat;
              const out = (towardSign ? 1 : -1) * (towardX ? d / 2 + 0.2 : w / 2 + 0.2);
              if (towardX) {
                staticAdd(sMat, new THREE.PlaneGeometry(3.4, 0.85), x, 3.1, z + out, towardSign ? 0 : Math.PI);
              } else {
                staticAdd(sMat, new THREE.PlaneGeometry(3.4, 0.85), x + out, 3.1, z, towardSign ? Math.PI / 2 : -Math.PI / 2);
              }
            }
          }
          // Gable-end dressing: rows used to end in blank plaster walls that
          // stared back from every cross street. A small dark window + pale
          // sill and a drainpipe running to the roof break the planes up.
          // (Merged into the static buckets, so the dressing is free.)
          if (!plain && h > 3.5) {
            // s56: the pane read as a floating black hole from cross streets
            // (#262b33 on cream walls, no frame to explain it). Lighter glass
            // + a pale lintel and jamb pair make it read as a framed window.
            const glassMat = clutterMatFor(0x3a4046);
            const trimMat = clutterMatFor(0x9d968a);
            const pipeMat = clutterMatFor(0x3b3e42);
            const endSgn = rng() < 0.5 ? 1 : -1;
            if (towardX) {
              const ex = x + endSgn * (w / 2 + 0.01);
              if (h > 4.5 && rng() < 0.7) {
                const wy = 2.6 + rng() * (h - 4.2);
                addBox(glassMat, ex, wy, z, 0.08, 1.15, 0.95);
                addBox(trimMat, ex, wy - 0.65, z, 0.1, 0.1, 1.15);
                addBox(trimMat, ex, wy + 0.65, z, 0.1, 0.12, 1.15);
                addBox(trimMat, ex, wy, z + 0.52, 0.1, 1.42, 0.1);
                addBox(trimMat, ex, wy, z - 0.52, 0.1, 1.42, 0.1);
              }
              if (rng() < 0.55) {
                const pz = z + (rng() < 0.5 ? 1 : -1) * (d / 2 - 0.16);
                addCyl(pipeMat, ex + endSgn * 0.04, h / 2, pz, 0.05, h, 5);
              }
            } else {
              const ez = z + endSgn * (d / 2 + 0.01);
              if (h > 4.5 && rng() < 0.7) {
                const wy = 2.6 + rng() * (h - 4.2);
                addBox(glassMat, x, wy, ez, 0.95, 1.15, 0.08);
                addBox(trimMat, x, wy - 0.65, ez, 1.15, 0.1, 0.1);
                addBox(trimMat, x, wy + 0.65, ez, 1.15, 0.12, 0.1);
                addBox(trimMat, x + 0.52, wy, ez, 0.1, 1.42, 0.1);
                addBox(trimMat, x - 0.52, wy, ez, 0.1, 1.42, 0.1);
              }
              if (rng() < 0.55) {
                const px = x + (rng() < 0.5 ? 1 : -1) * (w / 2 - 0.16);
                addCyl(pipeMat, px, h / 2, ez + endSgn * 0.04, 0.05, h, 5);
              }
            }
          }
        };
        // Perimeter rows: along the two X edges and two Z edges of the block
        const edges = [
          { ax: 'x', lat: cz - face, towardSign: false },   // south row faces -Z
          { ax: 'x', lat: cz + face, towardSign: true },    // north row faces +Z
          { ax: 'z', lat: cx - face, towardSign: false },   // west row faces -X
          { ax: 'z', lat: cx + face, towardSign: true },    // east row faces +X
        ];
        for (const edge of edges) {
          let a = -face + 1;
          while (a < face - 2) {
            let w = 4.5 + rng() * 4.5;
            if (a + w > face - 1) w = face - 1 - a;
            if (w < 3) break;
            if (rng() < 0.14) { a += w + 2; continue; } // driveway gap
            const d = 5.5 + rng() * 2.5;
            const h = hLo + rng() * (hHi - hLo);
            const mid = a + w / 2;
            // Front sits ON the facade line (the face edge was the house
            // CENTRE before — deep houses bulged up to 1.2m past the block
            // edge into the footpath and road, and kerbside parked cars
            // clipped their corners).
            const inward = edge.lat === cz - face || edge.lat === cx - face ? 1 : -1;
            const latC = edge.lat + inward * (d / 2);
            if (edge.ax === 'x') house(cx + mid, latC, w, d, h, true, edge.towardSign);
            else house(latC, cz + mid, d, w, h, false, edge.towardSign);
            a += w;
          }
        }
        // Inboard row backing onto the perimeter houses: Kathmandu blocks are
        // a solid mass of buildings, not a fence around bare dirt — through
        // driveway gaps the old empty interiors read as unfinished lots.
        // Skips roof clutter/neon/signs (rarely visible from the street).
        for (const edge of edges) {
          const inward = edge.ax === 'x' ? Math.sign(cz - edge.lat) : Math.sign(cx - edge.lat);
          let a = -face + 2.5;
          while (a < face - 3) {
            let w = 3.6 + rng() * 3.6;
            if (a + w > face - 2.5) w = face - 2.5 - a;
            if (w < 2.6) break;
            if (rng() < 0.16) { a += w + 1.6; continue; }
            const d2 = 4.4 + rng() * 1.8;
            // Tuck the front just past the deepest possible outer-row back
            // (outer depth up to 8, centred on the face line) with a small
            // courtyard gap; slight jitter so backs don't plane-align.
            const lat = edge.lat + inward * (3.9 + rng() * 0.9 + d2 / 2);
            const h = 3 + rng() * (hHi - hLo) * 0.7;
            const mid = a + w / 2;
            if (edge.ax === 'x') house(cx + mid, lat, w, d2, h, true, edge.towardSign, true);
            else house(lat, cz + mid, d2, w, h, false, edge.towardSign, true);
            a += w;
          }
        }
        // Courtyard building in the middle sometimes
        const courtyardHouse = rng() < 0.5
          ? { x: cx + (rng() - 0.5) * 8, z: cz + (rng() - 0.5) * 8, hw: 3 + rng() * 2.2, hz: 3 + rng() * 2.2 }
          : null;
        if (courtyardHouse) {
          house(courtyardHouse.x, courtyardHouse.z, courtyardHouse.hw * 2, courtyardHouse.hz * 2, 3.2 + rng() * 4, true, true);
        }
        // Courtyard scatter: the mid-block yards read as unfinished lots when
        // bare (s14j). Brick stacks, tin-sheet piles, water tanks and wood
        // stored between the inboard rows and the courtyard house.
        {
          const nScatter = 3 + Math.floor(rng() * 5);
          for (let s = 0; s < nScatter; s++) {
            // reject positions that fall inside the courtyard house
            let px, pz, tries = 0;
            do {
              px = cx + (rng() - 0.5) * (inner - 14);
              pz = cz + (rng() - 0.5) * (inner - 14);
            } while (courtyardHouse &&
              Math.abs(px - courtyardHouse.x) < courtyardHouse.hw + 1.5 &&
              Math.abs(pz - courtyardHouse.z) < courtyardHouse.hz + 1.5 &&
              ++tries < 8);
            const roll = rng();
            if (roll < 0.4) {
              // brick stack: 2-4 courses of dark fired brick
              const n = 2 + Math.floor(rng() * 3);
              for (let k = 0; k < n; k++) {
                const w2 = 1.6 - k * 0.15, d2 = 1.1 - k * 0.1;
                addBox(clutterMatFor(0x84452f), px, 0.18 + k * 0.34, pz, w2, 0.32, d2, rng() * 0.5);
              }
            } else if (roll < 0.7) {
              // tin-sheet / lumber pile, low and lean
              addBox(clutterMatFor(0x7d8288), px, 0.09, pz, 1.8, 0.18, 1.1, rng() * 1.2);
              if (rng() < 0.6) addBox(clutterMatFor(0x6e5a3e), px + 0.5, 0.32, pz - 0.3, 1.2, 0.16, 0.9, rng() * 1.2);
            } else {
              // black Sintex tank (courtyards hold them off the roofline)
              addCyl(clutterMatFor(0x23262b), px, 0.55, pz, 0.62, 1.1, 10);
            }
          }
        }
      }
    }
  }

  // --- Eyes stupas (original art): one builder used twice — the central
  // plaza stupa at 1.0x and the east landmark stupa at 1.3x. The east one
  // used to be a plain untextured marshmallow with loose gold bollards;
  // a landmark needs the same material craft as the hero square.
  const plaza = roads[Math.floor(roads.length / 2)] + SPACING / 2; // between center roads
  const stupaBase = 7;
  const stoneTex = makeStoneTexture();
  const stone = new THREE.MeshStandardMaterial({ color: 0xffffff, map: stoneTex, roughness: 0.95 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd4a017, roughness: 0.35, metalness: 0.6 });
  const bronze = new THREE.MeshStandardMaterial({ color: 0x8a6d34, roughness: 0.5, metalness: 0.5 });
  const wheelCap = new THREE.MeshStandardMaterial({ color: 0xc99a2e, roughness: 0.45, metalness: 0.5 });
  const sillWood = new THREE.MeshStandardMaterial({ color: 0x4e3018, roughness: 0.9 });
  // Harmika face: gold frame, two ALMOND wisdom eyes with joined brows over
  // a red curling nose (the Nepali '1'). The first pass drew round black
  // ellipses with white catchlights — from across the square it read as a
  // cartoon panda, not the eyes of a stupa.
  const eyeCanvas = document.createElement('canvas');
  eyeCanvas.width = 256; eyeCanvas.height = 256;
  {
    const ec = eyeCanvas.getContext('2d');
    ec.fillStyle = '#f6ecd4';
    ec.fillRect(0, 0, 256, 256);
    ec.strokeStyle = '#c99a2e';
    ec.lineWidth = 18;
    ec.strokeRect(9, 9, 238, 238);
    // Brows: one continuous gold arc over both eyes
    ec.strokeStyle = '#b3862a';
    ec.lineWidth = 14;
    ec.lineCap = 'round';
    ec.beginPath();
    ec.moveTo(44, 74);
    ec.quadraticCurveTo(82, 46, 122, 62);
    ec.quadraticCurveTo(128, 64, 134, 62);
    ec.quadraticCurveTo(174, 46, 212, 74);
    ec.stroke();
    // Eyes: almond lids, iris touching the upper lid, painted lids thick
    for (const ex of [82, 174]) {
      ec.strokeStyle = '#1d1d24';
      ec.lineWidth = 10;
      ec.beginPath();
      ec.moveTo(ex - 38, 96);
      ec.quadraticCurveTo(ex, 68, ex + 38, 96);   // upper lid
      ec.quadraticCurveTo(ex, 116, ex - 38, 96);  // lower lid
      ec.stroke();
      ec.fillStyle = '#1d1d24';
      ec.beginPath();
      ec.ellipse(ex, 88, 20, 16, 0, 0, Math.PI * 2);
      ec.fill();
      // gold iris ring inside the pupil (reads at distance, kills the panda)
      ec.strokeStyle = '#c99a2e';
      ec.lineWidth = 5;
      ec.beginPath();
      ec.ellipse(ex, 88, 14, 11, 0, 0, Math.PI * 2);
      ec.stroke();
    }
    // Nose: the red curling Nepali numeral one, big and centered
    ec.strokeStyle = '#b33a2e';
    ec.lineWidth = 18;
    ec.lineCap = 'round';
    ec.beginPath();
    ec.moveTo(148, 128);
    ec.quadraticCurveTo(96, 140, 100, 186);
    ec.quadraticCurveTo(108, 216, 134, 206);
    ec.stroke();
    ec.lineCap = 'butt';
  }
  const eyeTex = new THREE.CanvasTexture(eyeCanvas);
  eyeTex.colorSpace = THREE.SRGBColorSpace;
  const harmikaSide = new THREE.MeshStandardMaterial({ map: eyeTex, roughness: 0.8 });
  const harmikaCap = new THREE.MeshStandardMaterial({ color: 0xc99a2e, roughness: 0.55, metalness: 0.3 });
  const gGeo = new THREE.PlaneGeometry(0.55, 0.42);

  const buildEyesStupa = (cx, cz, S) => {
    const domeMaps = makeDomeMaps();
    // V-repeat stays 1: the weathering is directional (streaks fall from the
    // cornice, grime pools at the base) and must not tile mid-dome. U-repeat
    // 3 covers the ~28m belly circumference at ~110px/m.
    domeMaps.map.repeat.set(3 * S, S);
    domeMaps.rough.repeat.set(3 * S, S);
    domeMaps.bump.repeat.set(3 * S, S);
    const whitewash = new THREE.MeshStandardMaterial({
      color: 0xe8e2d2, map: domeMaps.map,
      roughnessMap: domeMaps.rough, roughness: 1.0,
      bumpMap: domeMaps.bump, bumpScale: 0.55,
    });
    // Stepped mandala plinths: two square terraces + a rounded lotus ring
    for (let s = 0; s < 2; s++) {
      const w = (15 - s * 3.2) * S;
      staticAdd(stone, new THREE.BoxGeometry(w, 0.65 * S, w), cx, (0.33 + s * 0.65) * S, cz);
    }
    staticAdd(stone, new THREE.CylinderGeometry(5.2 * S, 5.6 * S, 0.5 * S, 24), cx, 1.72 * S, cz);
    // Prayer-wheel wall: bronze drums with gold caps ringing the terrace
    // edge. The drums sit IN a continuous stone sill wall with a wooden
    // coping rail — free-standing drums on little plinths read as scattered
    // pill bottles from across the square.
    const WR = 6.9 * S, terraceTop = 0.655 * S;
    const nW = 28;
    for (let i = 0; i < nW; i++) {
      const a = (i / nW) * Math.PI * 2;
      const wx = cx + Math.cos(a) * WR, wz = cz + Math.sin(a) * WR;
      staticAdd(bronze, new THREE.CylinderGeometry(0.26 * S, 0.26 * S, 0.78 * S, 12), wx, terraceTop + 0.39 * S, wz);
      staticAdd(wheelCap, new THREE.CylinderGeometry(0.09 * S, 0.09 * S, 0.14 * S, 8), wx, terraceTop + 0.85 * S, wz);
    }
    // Sill wall: tangent stone blocks with slight overlap, no gaps
    const nSill = 44;
    const segW = (Math.PI * 2 * WR) / nSill + 0.12;
    for (let i = 0; i < nSill; i++) {
      const a = ((i + 0.5) / nSill) * Math.PI * 2;
      const wx = cx + Math.cos(a) * WR, wz = cz + Math.sin(a) * WR;
      staticAdd(stone, new THREE.BoxGeometry(segW, 0.52 * S, 0.55 * S), wx, terraceTop + 0.26 * S, wz, a + Math.PI / 2);
    }
    // Wooden coping rail on posts, flush with the cap tops
    const rail = new THREE.TorusGeometry(WR, 0.055 * S, 6, 44);
    rail.rotateX(Math.PI / 2);
    rail.translate(cx, terraceTop + 0.92 * S, cz);
    staticBucket(sillWood, cx, cz).geos.push(rail);
    for (let i = 0; i < nW; i++) {
      const a = ((i + 0.5) / nW) * Math.PI * 2;
      const px = cx + Math.cos(a) * WR, pz = cz + Math.sin(a) * WR;
      staticAdd(sillWood, new THREE.BoxGeometry(0.1 * S, 0.55 * S, 0.1 * S), px, terraceTop + 0.58 * S, pz);
    }
    // Whitewashed dome — s15 verdict: the old perfect hemisphere read as a
    // smooth igloo/mushroom from plaza distance. Real stupa domes are SQUAT
    // (wider than their dome height) with a flared lotus base and a shoulder
    // that leans in under the cornice. Lathe profile, base -> top:
    const domePts = [];
    // Lotus-base flare: kicks out proud of the dome belly, then tucks back in
    domePts.push(new THREE.Vector2(4.28 * S, 1.90 * S));
    domePts.push(new THREE.Vector2(4.60 * S, 1.96 * S));
    domePts.push(new THREE.Vector2(4.66 * S, 2.14 * S));
    domePts.push(new THREE.Vector2(4.48 * S, 2.30 * S));
    // Dome belly: fuller than a hemisphere (cos^0.8 stays bulbous low), then
    // an ogee taper into the shoulder. Ends at the cornice underside (y 5.95,
    // r 2.42) so the stone cornice above caps it flush.
    const N_DOME_STEPS = 16;
    for (let i = 0; i <= N_DOME_STEPS; i++) {
      const t = i / N_DOME_STEPS;
      const ang = t * Math.PI / 2;
      domePts.push(new THREE.Vector2(
        (2.42 + 2.0 * Math.pow(Math.cos(ang), 0.8)) * S,
        (2.30 + 3.65 * Math.sin(ang)) * S
      ));
    }
    // Shoulder: slight inward lean to meet the cornice
    domePts.push(new THREE.Vector2(2.34 * S, 6.10 * S));
    staticAdd(whitewash, new THREE.LatheGeometry(domePts, 44), cx, 0, cz);
    // Mid-dome string course: a stone molding ring that breaks the smooth
    // silhouette halfway up — the single strongest anti-egg cue at distance.
    // Radius tracks the belly surface at y≈4.1 so it sits just proud.
    const scGeo = new THREE.TorusGeometry(4.24 * S, 0.09 * S, 6, 40);
    scGeo.rotateX(Math.PI / 2);
    staticAdd(stone, scGeo, cx, 4.1 * S, cz);
    // Stone cornice where dome meets the harmika
    staticAdd(stone, new THREE.CylinderGeometry(2.35 * S, 2.7 * S, 0.3 * S, 20), cx, 6.1 * S, cz);
    // Harmika: the gold cube with the painted eyes on each side face —
    // top and bottom caps plain gold so the cube reads as painted wood.
    const harmika = new THREE.Mesh(
      new THREE.BoxGeometry(2.5 * S, 1.8 * S, 2.5 * S),
      [harmikaSide, harmikaSide, harmikaCap, harmikaCap, harmikaSide, harmikaSide]
    );
    harmika.position.set(cx, 6.6 * S, cz);
    harmika.castShadow = true;
    cityGroup.add(harmika);
    // Golden spire: 13 tapering steps (the stages to enlightenment). Narrow
    // discs stacked with the next step's wider base visible between them —
    // one merged cone read as a party hat; separated rings read as a spire.
    const spireTop = 12.4 * S;
    staticAdd(gold, new THREE.CylinderGeometry(1.5 * S, 1.7 * S, 0.22 * S, 20), cx, 7.5 * S, cz); // umbrella ring
    for (let s = 0; s < 13; s++) {
      const t = s / 12;
      const r = S * (1.02 * (1 - t) + 0.16);
      staticAdd(gold, new THREE.ConeGeometry(r, 0.3 * S, 14), cx, (7.72 + s * 0.34 + 0.15) * S, cz);
    }
    staticAdd(gold, new THREE.ConeGeometry(0.34 * S, 0.9 * S, 10), cx, spireTop + 0.62 * S, cz);
    // Sla: crescent cradle under the finial
    staticAdd(gold, new THREE.TorusGeometry(0.3 * S, 0.05 * S, 8, 18, Math.PI), cx, spireTop + 0.28 * S, cz);
    // Prayer-flag garlands from the finial out to the plinth corners
    // (flags + lines merge into the shared flag/line draws built below)
    const top = new THREE.Vector3(cx, spireTop + 0.85 * S, cz);
    for (let corner = 0; corner < 4; corner++) {
      const a = Math.PI / 4 + corner * Math.PI / 2;
      const bot = new THREE.Vector3(cx + Math.cos(a) * 7.6 * S, 1.4 * S, cz + Math.sin(a) * 7.6 * S);
      const pts = [];
      const n = 9;
      for (let s = 0; s <= n; s++) {
        const t = s / n;
        pts.push(new THREE.Vector3(
          top.x + (bot.x - top.x) * t,
          top.y + (bot.y - top.y) * t - 0.9 * S * Math.sin(Math.PI * t),
          top.z + (bot.z - top.z) * t
        ));
      }
      pushLineSegs(pts);
      // Flags only on the outer half of the garland — near the spire they
      // overlap into a glitchy blue cluster on the gold steps.
      for (let f = 0; f < 4; f++) {
        const t = 0.42 + (f / 4) * 0.55;
        const p = pts[Math.round(t * n)];
        staticAdd(flagMatFor(GARLAND_FLAG_COLORS[(corner * 2 + f) % GARLAND_FLAG_COLORS.length]),
          gGeo.clone(), p.x, p.y - 0.23 * S, p.z, Math.atan2(bot.x - top.x, bot.z - top.z));
      }
    }
    obstacles.push({ x: cx, z: cz, hw: stupaBase * S, hz: stupaBase * S });
  };

  buildEyesStupa(plaza, plaza, 1);


  // Paved temple-square slab under the whole plaza block (no grass lawn).
  // Worn brick courses — the 8x8 slab checkerboard read as bathroom tile.
  {
    const plazaTex = makeBrickPavingTexture();
    plazaTex.repeat.set(inner / 3.6, inner / 3.6);
    plazaTex.rotation = 0.09;
    plazaTex.center.set(0.5, 0.5);
    const plazaPave = new THREE.Mesh(
      new THREE.BoxGeometry(inner, 0.1, inner),
      new THREE.MeshStandardMaterial({ color: 0xffffff, map: plazaTex, roughness: 1 })
    );
    plazaPave.position.set(plaza, 0.02, plaza);
    plazaPave.receiveShadow = true;
    cityGroup.add(plazaPave);

    // Worn kora path: grey-cream polished-stone ring where the pilgrim
    // circuit runs (10.4..13.4m — same band the kora peds hold in peds.js).
    // Narrow enough that the red brick apron keeps the square's character.
    const K_IN = 10.4, K_OUT = 13.4;
    const ringGeo = new THREE.RingGeometry(K_IN, K_OUT, 72, 2);
    // RingGeometry UVs span the square [0,1]^2 — concentric canvas rings
    // land concentric on the ground with no further mapping work.
    const ringTex = makeKoraRingTexture(K_IN, K_OUT);
    const koraRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshStandardMaterial({ color: 0xffffff, map: ringTex, roughness: 0.9 })
    );
    koraRing.rotation.x = -Math.PI / 2;
    koraRing.position.set(plaza, 0.076, plaza); // just above the slab top (0.07)
    koraRing.receiveShadow = true;
    cityGroup.add(koraRing);

    // Low-frequency wear mottling over the whole square — kills the brick
    // wallpaper read across the 42m apron (see makePlazaWearTexture).
    const wearTex = makePlazaWearTexture();
    const wear = new THREE.Mesh(
      new THREE.PlaneGeometry(inner, inner),
      new THREE.MeshStandardMaterial({
        map: wearTex, transparent: true, roughness: 1,
        depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
      })
    );
    wear.rotation.x = -Math.PI / 2;
    wear.position.set(plaza, 0.078, plaza);
    wear.receiveShadow = true;
    cityGroup.add(wear);
  }

  // --- Plaza lamps: the temple square had no lights at night (street lamps
  // only sit at road corners, and this block is interior) — the district's
  // centerpiece went pitch-dark after dusk. Four posts at the square's
  // corners, sharing the street-lamp night systems (neon glow + pool quads).
  // The corner pools alone still left the whole middle of the square black
  // (a 10.5m pool reaches only ~5m from its post) — four mid-edge posts
  // close the ring so the square reads lamp-lit, not void.
  {
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.11, 5.4, 6);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x3a4148 });
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfff2c4 });
    headMat.userData.base = 0xfff2c4;
    neonMats.push(headMat);
    const off = inner / 2 - 3.2;
    const mid = inner / 2 - 8.5;
    const spots = [
      [plaza - off, plaza - off], [plaza + off, plaza - off],
      [plaza - off, plaza + off], [plaza + off, plaza + off],
      [plaza - mid, plaza], [plaza + mid, plaza],
      [plaza, plaza - mid], [plaza, plaza + mid],
    ];
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, spots.length);
    const heads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.7, 0.2, 0.35), headMat, spots.length);
    const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(10.5, 10.5), lampPoolMat, spots.length);
    const qFlat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    spots.forEach(([lx, lz], k) => {
      m4.compose(new THREE.Vector3(lx, 2.7, lz), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
      poles.setMatrixAt(k, m4);
      m4.compose(new THREE.Vector3(lx - 0.5, 5.3, lz), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
      heads.setMatrixAt(k, m4);
      m4.compose(new THREE.Vector3(lx - 0.5, 0.07, lz), qFlat, new THREE.Vector3(1, 1, 1));
      pools.setMatrixAt(k, m4);
    });
    poles.castShadow = true;
    pools.renderOrder = 2;
    cityGroup.add(poles, heads, pools);
  }

  // --- Butter-lamp ring + stupa glow: even with lamp posts ringing the
  // square, the middle stayed a murky void — fake pools only cover spots,
  // and nothing lit the stupa itself. Temple squares carry their own light:
  // a ring of butter lamps at the plinth base (emissive, dials with the
  // neon system so they survive loadshedding like real flames) and one
  // warm point light that lifts the dome and nearby paving out of the dark.
  let plazaLight = null;
  {
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xffa54d });
    flameMat.userData.base = 0xffa54d;
    neonMats.push(flameMat);
    const flameGeo = new THREE.ConeGeometry(0.055, 0.16, 6);
    const flames = new THREE.InstancedMesh(flameGeo, flameMat, 16);
    const cupMat = new THREE.MeshStandardMaterial({ color: 0x7a6a4d, roughness: 0.9 });
    const cupGeo = new THREE.CylinderGeometry(0.09, 0.13, 0.14, 8);
    const cups = new THREE.InstancedMesh(cupGeo, cupMat, 16);
    const q0 = new THREE.Quaternion();
    const BR = 8.15; // just off the lowest terrace edge (7.5 half-width)
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const bx = plaza + Math.cos(a) * BR, bz = plaza + Math.sin(a) * BR;
      m4.compose(new THREE.Vector3(bx, 0.82, bz), q0, new THREE.Vector3(1, 1, 1));
      flames.setMatrixAt(i, m4);
      m4.compose(new THREE.Vector3(bx, 0.72, bz), q0, new THREE.Vector3(1, 1, 1));
      cups.setMatrixAt(i, m4);
    }
    cityGroup.add(cups, flames);
    plazaLight = new THREE.PointLight(0xffbf80, 0, 34, 2);
    plazaLight.position.set(plaza, 5.2, plaza + BR); // just off the dome, south side
    cityGroup.add(plazaLight);
  }

  // --- Prayer-flag banners strung across the Thamel streets ---
  {
    // Weathered cloth tones, lit by scene lights (unlit flags read as pasted
    // confetti in daylight and glow like beacons at night) with a faint
    // self-glow so they still read after dark. All quads merge per color
    // into the shared flag buckets; lines join the single city LineSegments.
    const flagMats = GARLAND_FLAG_COLORS.map((c) => flagMatFor(c));
    const flagGeo = new THREE.PlaneGeometry(0.5, 0.38);
    const spans = [];
    // Cross a street: 15m string from facade line to facade line (7.5m each
    // side of the road centerline), sagging, flags hanging.
    const acrossX = (roadX, z) => spans.push([roadX - 7.5, z, roadX + 7.5, z]);
    const acrossZ = (roadZ, x) => spans.push([x, roadZ - 7.5, x, roadZ + 7.5]);
    for (const z of [-32, -16, 14, 30, 60, 76]) acrossX(0, z);
    for (const x of [-32, -16, 14, 30, 60, 76]) acrossZ(0, x);
    for (const z of [18, 34, 58, 74]) acrossX(46, z);
    for (const x of [18, 34, 58, 74]) acrossZ(46, x);
    for (const z of [18, 34]) acrossX(-46, z);
    for (const x of [18, 34]) acrossZ(-46, x);
    for (const z of [18, 34]) acrossX(92, z);
    for (const x of [18, 34]) acrossZ(92, x);
    for (const [x0, z0, x1, z1] of spans) {
      const pts = [];
      const n = 12;
      const sag = 0.9 + Math.random() * 0.5;
      for (let s = 0; s <= n; s++) {
        const t = s / n;
        const y = 5.4 - sag * Math.sin(Math.PI * t);
        pts.push(new THREE.Vector3(x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t));
      }
      pushLineSegs(pts);
      // s22: 7 -> 10 flags, random drop + tilt per flag — a string seen
      // end-on read as one straight tan plank; the jitter breaks the band
      // into a sagging garland silhouette.
      for (let f = 0; f < 10; f++) {
        const t = (f + 0.5) / 10;
        const p = pts[Math.round(t * n)];
        staticAdd(flagMats[(f + Math.floor(Math.random() * 2)) % flagMats.length], flagGeo.clone(),
          p.x, p.y - 0.21 - Math.random() * 0.16, p.z,
          (Math.abs(x1 - x0) > Math.abs(z1 - z0) ? 0 : Math.PI / 2) + (Math.random() - 0.5) * 0.3);
      }
    }
  }

  // --- Landmarks: pagoda temple (west) + eyes-stupa (east) ---
  // s42: lattice-window emissive dialled at night (see makeTempleWindowTexture)
  const templeGlowMats = [];
  // warm shrine lights over the landmark squares, dialled with plazaLight
  const landmarkLights = [];
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x8f8574 });
  const brickMat = new THREE.MeshStandardMaterial({ color: 0x9b4a2f });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5e3a22 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a017 });
  {
    const tx = (roads[GRID_N - 2] + roads[GRID_N - 1]) / 2;
    const tz = (roads[GRID_N - 2] + roads[GRID_N - 1]) / 2;
    // Newar tiered pagoda (Maju-Dega class). The old build was 3 flat black
    // planks + a gold cone — the single worst toy tell left in the city.
    // Massing: stepped brick plinth with projecting moldings + corner steps,
    // brick cella with timber door + torana, TWO real hip roofs (sloped
    // frustums with overhang, exposed strut ends under the eave), a brick
    // attic between tiers, and a gilded gajur finial.
    const brickTex = makeTempleBrickTexture();
    brickTex.repeat.set(1.8, 2.9);
    const templeBrickMat = new THREE.MeshStandardMaterial({ color: 0xa8563e, map: brickTex, roughness: 0.92 });
    const roofTex = makePagodaRoofTexture();
    roofTex.repeat.set(3, 1.4);
    const roofMat = new THREE.MeshStandardMaterial({ map: roofTex, color: 0xb08a6a, roughness: 0.62, metalness: 0.05 });
    const timberMat = new THREE.MeshStandardMaterial({ color: 0x45301e, roughness: 0.8 });
    const strutMat = new THREE.MeshStandardMaterial({ color: 0x4f3a26, roughness: 0.85 });
    // --- plinth: two brick terraces, each crowned by a projecting stone
    // molding course (the shadow line that makes stepped plinths read) ---
    const plinthW = [16.4, 12.6];
    let plinthTop = 0;
    for (let s = 0; s < 2; s++) {
      const w = plinthW[s];
      staticAdd(templeBrickMat, new THREE.BoxGeometry(w, 0.72, w), tx, plinthTop + 0.36, tz);
      staticAdd(stoneMat, new THREE.BoxGeometry(w + 0.55, 0.22, w + 0.55), tx, plinthTop + 0.74, tz);
      plinthTop += 0.95;
    }
    // Corner steps up the south face: six stone treads rising from the
    // square (ground = plinthTop - 1.9) to the terrace top
    {
      const ground = plinthTop - 1.9;
      for (let k = 0; k < 6; k++) {
        const sw = 2.7 - k * 0.12;
        staticAdd(stoneMat, new THREE.BoxGeometry(sw, 0.24, 1.0),
          tx, ground + 0.16 + k * 0.317, tz + 9.2 - k * 0.22);
      }
    }
    // --- cella: brick shrine room ---
    const cellaH = 4.4;
    staticAdd(templeBrickMat, new THREE.BoxGeometry(6.4, cellaH, 6.4), tx, plinthTop + cellaH / 2, tz);
    // plinth course at the cella base + cornice band at its head
    staticAdd(stoneMat, new THREE.BoxGeometry(6.9, 0.3, 6.9), tx, plinthTop + 0.15, tz);
    staticAdd(timberMat, new THREE.BoxGeometry(7.1, 0.34, 7.1), tx, plinthTop + cellaH - 0.06, tz);
    // Timber door frame + gilded torana on the south face
    staticAdd(timberMat, new THREE.BoxGeometry(2.0, 3.0, 0.24), tx, plinthTop + 1.5, tz + 3.28);
    staticAdd(new THREE.MeshStandardMaterial({ color: 0x2a1c12, roughness: 0.85 }), new THREE.BoxGeometry(1.5, 2.5, 0.1), tx, plinthTop + 1.25, tz + 3.34);
    // s43: the torana was two bare gold boxes — a flat saturated T at every
    // distance, and a dead dark slab at night beside the glowing windows.
    // Now: an extruded tympanum silhouette with a repoussé gilt canvas
    // (chaitya niche, naga scrolls, makara wings), faint night emissive.
    {
      const toranaTex = makeToranaTexture();
      // map the shape's raw-XY UVs onto the canvas
      toranaTex.repeat.set(1 / 2.76, 1 / 1.5);
      toranaTex.offset.set(0.5, 0.19);
      const toranaMat = new THREE.MeshStandardMaterial({
        map: toranaTex, roughness: 0.5, metalness: 0.2,
        emissive: 0xffb35c, emissiveMap: toranaTex, emissiveIntensity: 0.12,
      });
      templeGlowMats.push(toranaMat);
      // s48c: the apex met in a smooth dome — the silhouette read as a brass
      // bell. Real torana tops rise to a distinct POINT (the finial sits on
      // it), so the last curves now meet at a cusp.
      const sh = new THREE.Shape();
      sh.moveTo(-1.32, -0.02);
      sh.quadraticCurveTo(-0.92, -0.3, -0.55, -0.2);
      sh.quadraticCurveTo(0, -0.1, 0.55, -0.2);
      sh.quadraticCurveTo(0.92, -0.3, 1.32, -0.02);
      sh.quadraticCurveTo(1.38, 0.42, 0.78, 0.74);
      sh.quadraticCurveTo(0.3, 1.0, 0, 1.24);
      sh.quadraticCurveTo(-0.3, 1.0, -0.78, 0.74);
      sh.quadraticCurveTo(-1.38, 0.42, -1.32, -0.02);
      const toranaGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 });
      staticAdd(toranaMat, toranaGeo, tx, plinthTop + 3.0, tz + 3.35);
      // gilded kalasha finial on the peak + sun disc
      staticAdd(goldMat, new THREE.ConeGeometry(0.09, 0.26, 8), tx, plinthTop + 4.28, tz + 3.38);
      staticAdd(goldMat, new THREE.SphereGeometry(0.075, 10, 8), tx, plinthTop + 4.44, tz + 3.38);
      // dressed double-leaf door in the frame (was a bare dark slab)
      const doorTex = makeTempleDoorTexture();
      const doorMat = new THREE.MeshStandardMaterial({ map: doorTex, roughness: 0.78, metalness: 0.12 });
      // proud of the timber frame face (tz+3.40), leaving a carved border
      staticAdd(doorMat, new THREE.PlaneGeometry(1.72, 2.72), tx, plinthTop + 1.24, tz + 3.415);
    }
    // Lattice windows flanking the door on the south + one per other face.
    // s42: the insets were flat gold rectangles — sticker windows. Now a
    // carved timber frame (geometry) around an ainak-jhya lattice panel
    // (texture) whose emissive glows warm at night, dialled in main.js.
    const windowTex = makeTempleWindowTexture();
    const templeWindowMat = new THREE.MeshStandardMaterial({
      map: windowTex, roughness: 0.75, metalness: 0.1,
      emissive: 0xffa050, emissiveMap: windowTex, emissiveIntensity: 0.12,
    });
    templeGlowMats.push(templeWindowMat);
    for (const [wx, wz, ry] of [[-2.1, 3.3, 0], [2.1, 3.3, 0], [3.3, -1.6, Math.PI / 2], [-3.3, -1.6, Math.PI / 2], [3.3, 1.6, Math.PI / 2], [-3.3, 1.6, Math.PI / 2]]) {
      const g = new THREE.BoxGeometry(0.9, 1.1, 0.12);
      if (ry) g.rotateY(ry);
      g.translate(tx + wx, plinthTop + 2.7, tz + wz);
      staticBucket(timberMat, tx, tz).geos.push(g);
      const g2 = new THREE.BoxGeometry(0.68, 0.88, 0.07);
      if (ry) g2.rotateY(ry);
      g2.translate(tx + wx, plinthTop + 2.7, tz + wz + (wz > 2.5 ? 0.065 : wz < -2.5 ? -0.065 : 0));
      staticBucket(templeWindowMat, tx, tz).geos.push(g2);
    }
    // --- tiered roofs: sloped square frustums (real pitch + overhang) ---
    // s42 strut rebuild: the old struts were VERTICAL posts standing on the
    // roof edge — from any distance the roofline read as a carnival picket
    // fence. Real Newar struts (tunala) are diagonal braces under the eave
    // overhang: they spring from the wall high up and drop outward-down to
    // carry the eave edge. Dark carved timber, closely spaced.
    const tier = (y0, hwLo, hwHi, h, wallR) => {
      const geo = new THREE.CylinderGeometry(hwHi * 1.4142, hwLo * 1.4142, h, 4, 1);
      geo.rotateY(Math.PI / 4);
      geo.translate(tx, y0 + h / 2, tz);
      staticBucket(roofMat, tx, tz).geos.push(geo);
      // eave fascia ring: thin dark band hugging the roof edge
      const nF = 4;
      for (let f = 0; f < nF; f++) {
        const g = new THREE.BoxGeometry(hwLo * 2 + 0.3, 0.28, 0.3);
        g.rotateY((f % 2) * Math.PI / 2);
        g.translate(tx, y0 + 0.06, tz);
        staticBucket(timberMat, tx, tz).geos.push(g);
      }
      // diagonal strut band under each eave — a RADIAL FAN, the way real
      // tunala are built. v1 ran each brace in a constant-depth plane; near
      // the corners the sloped frustum face recedes inward and the braces
      // punched through the roof tiles. Radial braces (eave point -> wall,
      // each in its own vertical plane through the axis) stay under the
      // hipped skirt at every angle, because the corner direction is where
      // the roof surface reaches farthest out.
      const rEave = hwLo - 0.02, rWall = Math.min(wallR, hwLo - 0.9);
      const yTop = y0 + h * (hwLo - rWall) / (hwLo - hwHi) - 0.12; // under the roof slope at the wall
      const yBot = y0 - 0.16;                                       // just under the eave edge
      const nS = 12;
      const _dir = new THREE.Vector3(), _x = new THREE.Vector3(1, 0, 0);
      for (let f = 0; f < 4; f++) {
        for (let i = 0; i < nS; i++) {
          const t = (i + 0.5) / nS - 0.5;
          // eave mount point on this face's edge line
          const ex = f < 2 ? t * hwLo * 2 : (f === 2 ? rEave : -rEave);
          const ez = f < 2 ? (f === 0 ? rEave : -rEave) : t * hwLo * 2;
          // wall mount at the same max-norm radius along the same ray
          const s = rWall / Math.max(Math.abs(ex), Math.abs(ez));
          const wx = ex * s, wz = ez * s;
          const len = Math.hypot(wx - ex, yTop - yBot, wz - ez);
          _dir.set(wx - ex, yTop - yBot, wz - ez).normalize();
          const g = new THREE.BoxGeometry(len, 0.13, 0.17);
          g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(_x, _dir));
          g.translate(tx + (ex + wx) / 2, (yTop + yBot) / 2, tz + (ez + wz) / 2);
          staticBucket(strutMat, tx, tz).geos.push(g);
        }
      }
    };
    // roof 1 sits on the cella cornice
    tier(plinthTop + cellaH + 0.12, 5.6, 2.5, 1.7, 3.45);
    // brick attic storey between the tiers, with its own cornice
    const atticY = plinthTop + cellaH + 1.7;
    staticAdd(templeBrickMat, new THREE.BoxGeometry(4.4, 2.0, 4.4), tx, atticY + 1.0, tz);
    staticAdd(timberMat, new THREE.BoxGeometry(4.9, 0.3, 4.9), tx, atticY + 1.92, tz);
    // attic shutter slits
    for (const sx of [-0.85, 0.85]) {
      staticAdd(timberMat, new THREE.BoxGeometry(0.7, 0.8, 0.14), tx + sx, atticY + 1.05, tz + 2.24);
      staticAdd(timberMat, new THREE.BoxGeometry(0.7, 0.8, 0.14), tx + sx, atticY + 1.05, tz - 2.24);
      staticAdd(timberMat, new THREE.BoxGeometry(0.14, 0.8, 0.7), tx + 2.24, atticY + 1.05, tz + sx);
      staticAdd(timberMat, new THREE.BoxGeometry(0.14, 0.8, 0.7), tx - 2.24, atticY + 1.05, tz + sx);
    }
    // roof 2 on the attic
    tier(atticY + 2.1, 3.7, 1.6, 1.35, 2.35);
    // --- gajur: gilded bell finial ---
    const gajurY = atticY + 3.45;
    staticAdd(goldMat, new THREE.CylinderGeometry(0.85, 1.05, 0.28, 14), tx, gajurY, tz);
    staticAdd(goldMat, new THREE.SphereGeometry(0.72, 14, 10), tx, gajurY + 0.42, tz);
    staticAdd(goldMat, new THREE.CylinderGeometry(0.1, 0.3, 0.5, 10), tx, gajurY + 1.1, tz);
    staticAdd(goldMat, new THREE.ConeGeometry(0.09, 0.55, 8), tx, gajurY + 1.55, tz);
    // --- guardian statues flanking the steps: pedestal, seated form with
    // tapered torso and head (still abstract, but sculpted, not a cube).
    // They stand ON THE SQUARE (ground y=0), outside the plinth footprint. ---
    for (const sx of [-1, 1]) {
      const gx = tx + sx * 2.2, gz = tz + 9.6;
      staticAdd(stoneMat, new THREE.BoxGeometry(1.1, 0.5, 1.1), gx, 0.25, gz);
      const torso = new THREE.CylinderGeometry(0.34, 0.5, 0.85, 5);
      torso.translate(gx, 0.92, gz);
      staticBucket(stoneMat, gx, gz).geos.push(torso);
      staticAdd(stoneMat, new THREE.SphereGeometry(0.26, 8, 7), gx, 1.45, gz);
      staticAdd(stoneMat, new THREE.BoxGeometry(0.3, 0.16, 0.2), gx, 1.38, gz + 0.2);
    }
    obstacles.push({ x: tx, z: tz, hw: 8.6, hz: 8.6 });
    // --- the square itself: a bronze bell on a timber frame (west side),
    // two carved stone shrines (north corners) so the temple square isn't
    // one monument alone on a brick lot ---
    const bx = tx - 9.5, bz = tz + 5.5;
    staticAdd(timberMat, new THREE.BoxGeometry(0.22, 2.4, 0.22), bx - 0.8, 1.2, bz);
    staticAdd(timberMat, new THREE.BoxGeometry(0.22, 2.4, 0.22), bx + 0.8, 1.2, bz);
    staticAdd(timberMat, new THREE.BoxGeometry(2.1, 0.2, 0.3), bx, 2.42, bz);
    staticAdd(timberMat, new THREE.BoxGeometry(1.9, 0.16, 0.9), bx, 2.2, bz);
    const bell = new THREE.CylinderGeometry(0.34, 0.55, 0.66, 12);
    staticAdd(goldMat, bell, bx, 1.62, bz);
    staticAdd(goldMat, new THREE.SphereGeometry(0.16, 8, 6), bx, 1.98, bz);
    for (const [sx, sz] of [[-9.5, -9.5], [9.5, -9.5]]) {
      const sxp = tx + sx, szp = tz + sz;
      staticAdd(stoneMat, new THREE.BoxGeometry(1.7, 0.5, 1.7), sxp, 0.25, szp);
      staticAdd(templeBrickMat, new THREE.BoxGeometry(1.2, 1.5, 1.2), sxp, 1.25, szp);
      staticAdd(stoneMat, new THREE.BoxGeometry(1.5, 0.24, 1.5), sxp, 2.1, szp);
      staticAdd(new THREE.MeshStandardMaterial({ color: 0x1d1512, roughness: 0.9 }), new THREE.BoxGeometry(0.55, 0.85, 0.12), sxp, 1.2, szp + 0.61);
    }
    // --- s42: the square after dark was a black silhouette against lit
    // buildings. A shrine square at night is NEVER unlit: warm spill light
    // over the steps + a row of butter lamps along the plinth edge (the
    // central plaza stupa has had both since s8; this landmark never did).
    const templeLight = new THREE.PointLight(0xffbf80, 0, 32, 2);
    templeLight.position.set(tx, 4.6, tz + 9);
    cityGroup.add(templeLight);
    landmarkLights.push(templeLight);
    const lampFlame = new THREE.MeshBasicMaterial({ color: 0xffb347 });
    lampFlame.userData.base = 0xffb347;
    neonMats.push(lampFlame);
    const cupM = new THREE.MeshStandardMaterial({ color: 0x7a6a4d, roughness: 0.9 });
    for (let i = 0; i < 7; i++) {
      const lx = tx - 3.0 + i * 1.0, lz = tz + 11.2;
      staticAdd(cupM, new THREE.CylinderGeometry(0.07, 0.11, 0.12, 8), lx, 0.1, lz);
      staticAdd(lampFlame, new THREE.SphereGeometry(0.075, 8, 6), lx, 0.21, lz);
    }
  }

  // --- Landmark: whitewashed eyes-stupa with prayer wheels (east).
  // Same builder as the central plaza stupa, scaled up 1.3x. The old one
  // was a plain untextured hemisphere with loose gold bollards.
  buildEyesStupa((roads[GRID_N + 1] + roads[GRID_N + 2]) / 2,
                 (roads[GRID_N + 1] + roads[GRID_N + 2]) / 2, 1.3);
  // s42: the east square sat black at night too — same warm shrine light
  {
    const ex = (roads[GRID_N + 1] + roads[GRID_N + 2]) / 2;
    const eastLight = new THREE.PointLight(0xffbf80, 0, 34, 2);
    eastLight.position.set(ex, 5.4, ex + 10);
    cityGroup.add(eastLight);
    landmarkLights.push(eastLight);
  }

  // Both landmark blocks get the same worn-brick square as the hero plaza.
  // They used to sit on bare dirt, and the macro ground overlay multiplied
  // big soft patches of that dirt down to near-black — from street level the
  // east stupa square read as a giant black diamond punched in the ground.
  const eastLX = (roads[GRID_N + 1] + roads[GRID_N + 2]) / 2;
  const westLX = (roads[GRID_N - 2] + roads[GRID_N - 1]) / 2;
  for (const [bx, bz] of [[eastLX, eastLX], [westLX, westLX]]) {
    const lmTex = makeBrickPavingTexture();
    lmTex.repeat.set(inner / 3.6, inner / 3.6);
    lmTex.rotation = 0.09;
    lmTex.center.set(0.5, 0.5);
    const lmPave = new THREE.Mesh(
      new THREE.BoxGeometry(inner, 0.1, inner),
      new THREE.MeshStandardMaterial({ color: 0xffffff, map: lmTex, roughness: 1 })
    );
    lmPave.position.set(bx, 0.02, bz);
    lmPave.receiveShadow = true;
    cityGroup.add(lmPave);
  }


  // --- Neon accents (night glow) are baked into the generic-block buckets
  // during house creation below; Thamel blocks add their own signs. ---

  // --- Street lamps at intersection corners ---
  // s30 rebuild: the head was a bare glowing cube floating beside a naked
  // pole (no arm, no shade — a lamp-shaped balloon up close). Now a dark
  // steel arm sweeps off the pole top to a tin shade with a warm glowing
  // lens slab under it. Still instanced: pole+arm / shade / lens / pool.
  {
    const pole = new THREE.CylinderGeometry(0.08, 0.11, 5.4, 6);
    pole.translate(0, 2.7, 0);
    const arm = new THREE.CylinderGeometry(0.045, 0.055, 0.85, 6);
    arm.rotateZ(Math.PI / 2);          // axis along X
    arm.translate(-0.42, 5.3, 0);      // pole top -> out over the road
    const lampPoleGeo = BufferGeometryUtils.mergeGeometries([pole, arm], false);
    lampPoleGeo.deleteAttribute('uv');
    const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x3a4148, roughness: 0.6 });
    // tin shade: shallow tapered pyramid (4-sided cylinder reads as sheet metal)
    const shade = new THREE.CylinderGeometry(0.13, 0.28, 0.14, 4);
    shade.rotateY(Math.PI / 4);
    shade.translate(-0.5, 5.2, 0);
    const cap = new THREE.BoxGeometry(0.56, 0.03, 0.56);
    cap.translate(-0.5, 5.265, 0);
    const shadeGeo = BufferGeometryUtils.mergeGeometries([shade, cap], false);
    shadeGeo.deleteAttribute('uv');
    const shadeMat = new THREE.MeshStandardMaterial({ color: 0x2e343a, roughness: 0.55 });
    const lampPts = [];
    for (const rx of roads) {
      for (const rz of roads) {
        // corners: arm points -x as built (verified in night shots)
        lampPts.push([rx + ROAD_HALF + 0.3, rz + ROAD_HALF + 0.3, 0]);
      }
    }
    // s47 MID-BLOCK LAMPS: lamps existed ONLY at intersection corners, so
    // every mid-block stretch (36 m of road) was a pitch-black void between
    // pools at night (s47 street_night verdict — the road read as a hole in
    // the world). One pole per segment midpoint, alternating kerb sides so
    // the pattern zig-zags like a real street. Same instanced pole/shade/
    // lens/pool set — a few hundred more instances, zero extra draw calls.
    // ry rotates the whole fixture so the arm/shade/pool point INTO the road
    // (a west-kerb lamp with its arm aimed off-road would read as a mistake).
    const A = ROAD_HALF + 0.3;
    let lampSide = 1;
    for (let ri = 0; ri < roads.length; ri++) {
      for (let gi = 0; gi < roads.length - 1; gi++) {
        const mid = (roads[gi] + roads[gi + 1]) / 2;
        lampSide = -lampSide;
        // north-south road segment (constant rx): arm aims across the road
        lampPts.push([roads[ri] + lampSide * A, mid, lampSide > 0 ? 0 : Math.PI]);
        lampSide = -lampSide;
        // east-west road segment (constant rz): arm aims across the road
        lampPts.push([mid, roads[ri] + lampSide * A, lampSide > 0 ? -Math.PI / 2 : Math.PI / 2]);
      }
    }
    const lampPoles = new THREE.InstancedMesh(lampPoleGeo, lampPoleMat, lampPts.length);
    const lampShades = new THREE.InstancedMesh(shadeGeo, shadeMat, lampPts.length);
    // glowing lens slab under the shade (all-round emissive so it reads from
    // the side too — a downward-only plane vanishes at eye level)
    const lampLensGeo = new THREE.BoxGeometry(0.34, 0.045, 0.34);
    const lampHeadMat = new THREE.MeshBasicMaterial({ color: 0xfff2c4 });
    lampHeadMat.userData.base = 0xfff2c4;
    neonMats.push(lampHeadMat);
    const lampLenses = new THREE.InstancedMesh(lampLensGeo, lampHeadMat, lampPts.length);
    // Warm light pool under each lamp — the thing that actually makes night
    // streets read as "lit". One shared additive material, faded in main loop.
    // s100: 10.5 -> 12.5 — pool centres sit 23 m apart (mid-block + corners);
    // a 10.5 m quad left ~12 m of dead asphalt between pools even with a
    // visible core. 12.5 m plus the wider wash closes most of the gap.
    const poolGeo = new THREE.PlaneGeometry(12.5, 12.5);
    const lampPools = new THREE.InstancedMesh(poolGeo, lampPoolMat, lampPts.length);
    const q0 = new THREE.Quaternion();
    const qFlat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    const qLamp = new THREE.Quaternion();
    const eLamp = new THREE.Euler();
    lampPts.forEach(([lx, lz, ry], k) => {
      eLamp.set(0, ry, 0);
      qLamp.setFromEuler(eLamp);
      m4.compose(new THREE.Vector3(lx, 0, lz), qLamp, new THREE.Vector3(1, 1, 1));
      lampPoles.setMatrixAt(k, m4);
      m4.compose(new THREE.Vector3(lx, 0, lz), qLamp, new THREE.Vector3(1, 1, 1));
      lampShades.setMatrixAt(k, m4);
      // arm tip: local (-0.5, 0) rotated by ry -> (-0.5*cos ry, 0.5*sin ry)
      m4.compose(new THREE.Vector3(lx - 0.5 * Math.cos(ry), 5.12, lz + 0.5 * Math.sin(ry)), qLamp, new THREE.Vector3(1, 1, 1));
      lampLenses.setMatrixAt(k, m4);
      // s47: the pool is centred 2.5 m INTO the road along the arm direction
      // (a kerb-centred 10.5 m quad only ever covered the pavement half of
      // the asphalt — verified in the s47e close shot: crisp pool on the
      // footpath, road still black next to it).
      m4.compose(new THREE.Vector3(lx - 2.5 * Math.cos(ry), 0.07, lz + 2.5 * Math.sin(ry)), qFlat, new THREE.Vector3(1, 1, 1));
      lampPools.setMatrixAt(k, m4);
    });
    lampPoles.castShadow = true;
    lampPools.renderOrder = 2;
    cityGroup.add(lampPoles, lampShades, lampLenses, lampPools);
  }

  // --- Small shrines scattered around the blocks ---
  {
    const shrineSpots = [
      [roads[GRID_N - 2] + 14, roads[GRID_N - 2] + 14],
      [roads[GRID_N] - 14, roads[GRID_N - 1] + 14],
      [roads[GRID_N - 1] + 14, roads[GRID_N] - 14],
      [roads[GRID_N + 1] + 14, roads[GRID_N + 1] - 14],
      [roads[GRID_N + 2] - 14, roads[GRID_N + 1] + 14],
    ];
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd8d2c4 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a017 });
    const shrineGlow = new THREE.MeshBasicMaterial({ color: 0xffb347 });
    shrineGlow.userData.base = 0xffb347;
    neonMats.push(shrineGlow);
    for (const [sx, sz] of shrineSpots) {
      staticAdd(stoneMat, new THREE.BoxGeometry(2.6, 1, 2.6), sx, 0.5, sz);
      staticAdd(stoneMat, new THREE.SphereGeometry(1.1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), sx, 1, sz);
      staticAdd(goldMat, new THREE.ConeGeometry(0.25, 0.9, 8), sx, 2.2, sz);
      // Ever-burning oil lamp
      staticAdd(shrineGlow, new THREE.SphereGeometry(0.14, 8, 6), sx + 1.6, 1.3, sz + 1.6);
      obstacles.push({ x: sx, z: sz, hw: 1.4, hz: 1.4 });
    }
  }

  // (The old corner "pagoda" — 3 stacked slabs + cones jammed into a generic
  // block's courtyard at (-69,69), houses crowding its walls — is gone. The
  // west temple square carries the pagoda; that courtyard is generic again.)

  // --- Utility poles + tangled wires ---
  {
    const poleGeo = new THREE.CylinderGeometry(0.09, 0.12, 7, 6);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x5a4638 });
    const armGeo = new THREE.BoxGeometry(1.6, 0.08, 0.08);
    const polePts = [];
    for (const rx of roads) {
      for (let j = 0; j < roads.length - 1; j++) {
        polePts.push([rx + ROAD_HALF + 0.5, roads[j] + SPACING / 2]);
      }
    }
    for (const rz of roads) {
      for (let i2 = 0; i2 < roads.length - 1; i2++) {
        polePts.push([roads[i2] + SPACING / 2, rz + ROAD_HALF + 0.5]);
      }
    }
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, polePts.length);
    const arms = new THREE.InstancedMesh(armGeo, poleMat, polePts.length);
    const qArmV = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0));
    const q0 = new THREE.Quaternion();
    polePts.forEach(([px, pz], k) => {
      m4.compose(new THREE.Vector3(px, 3.5, pz), q0, new THREE.Vector3(1, 1, 1));
      poles.setMatrixAt(k, m4);
      const isV = roads.some(r => Math.abs(px - r - ROAD_HALF - 0.5) < 0.01);
      m4.compose(new THREE.Vector3(px, 6.2, pz), isV ? qArmV : q0, new THREE.Vector3(1, 1, 1));
      arms.setMatrixAt(k, m4);
    });
    poles.castShadow = true;
    cityGroup.add(poles, arms);

    // Sagging wires between consecutive poles (3 per span, some extra tangles)
    const wirePts = [];
    const sag = (a, b, drop, out) => {
      const n = 8;
      for (let s = 0; s < n; s++) {
        const t0 = s / n, t1 = (s + 1) / n;
        const p0 = new THREE.Vector3(
          a[0] + (b[0] - a[0]) * t0,
          6.1 - drop * Math.sin(Math.PI * t0) * (1 + Math.random() * 0.4),
          a[1] + (b[1] - a[1]) * t0
        );
        const p1 = new THREE.Vector3(
          a[0] + (b[0] - a[0]) * t1,
          6.1 - drop * Math.sin(Math.PI * t1) * (1 + Math.random() * 0.4),
          a[1] + (b[1] - a[1]) * t1
        );
        out.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
      }
    };
    for (const rx of roads) {
      for (let j = 0; j < roads.length - 2; j++) {
        const a = [rx + ROAD_HALF + 0.5, roads[j] + SPACING / 2];
        const b = [rx + ROAD_HALF + 0.5, roads[j + 1] + SPACING / 2];
        for (const drop of [0.5, 0.9, 1.4]) sag(a, b, drop, wirePts);
      }
    }
    for (const rz of roads) {
      for (let i2 = 0; i2 < roads.length - 2; i2++) {
        const a = [roads[i2] + SPACING / 2, rz + ROAD_HALF + 0.5];
        const b = [roads[i2 + 1] + SPACING / 2, rz + ROAD_HALF + 0.5];
        for (const drop of [0.5, 0.9, 1.4]) sag(a, b, drop, wirePts);
      }
    }
    const wireGeo = new THREE.BufferGeometry();
    wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wirePts, 3));
    const wires = new THREE.LineSegments(
      wireGeo,
      new THREE.LineBasicMaterial({ color: 0x22242c, transparent: true, opacity: 0.75 })
    );
    cityGroup.add(wires);
  }

  // --- Real trees (Quaternius Nature kit) on the open blocks ---
  // Instanced per (geometry, material) so ~80 trees cost a handful of draws.
  // s47 BUG FIX: this block shadowed isCenter/landmarkBlocks/thamelBlocks
  // with STALE 9x9-era hardcoded keys ('2,2'/'5,5' landmarks, '3,4'...
  // thamel) that the s44 11x11 remap did not touch — trees were skipped on
  // two generic blocks, planted INSIDE the real Thamel buildings (buried),
  // and scattered across the two temple landmark squares (the giant tree
  // growing through the west pagoda courtyard in s47 evidence). Now uses
  // the CI-relative sets computed at the top of buildCity.
  {
    const placements = [];
    for (let i = 0; i < roads.length - 1; i++) {
      for (let j = 0; j < roads.length - 1; j++) {
        // Blocks full of buildings or landmarks get no trees
        if (thamelBlocks.has(`${i},${j}`) || landmarkBlocks.has(`${i},${j}`)) continue;
        if (isCenter(i) && isCenter(j)) continue;
        const bx = (roads[i] + roads[i + 1]) / 2;
        const bz = (roads[j] + roads[j + 1]) / 2;
        const n = 2 + Math.floor(Math.random() * 2);
        for (let t = 0; t < n; t++) {
          placements.push([
            bx + (Math.random() - 0.5) * (inner - 8),
            bz + (Math.random() - 0.5) * (inner - 8),
            0.7 + Math.random() * 0.6,
            Math.random() * Math.PI * 2,
            Math.floor(Math.random() * Assets.trees.length),
          ]);
        }
      }
    }
    // Bucket placements by (variant mesh, material)
    const parts = []; // { variantIdx, geometry, material }
    for (let vi = 0; vi < Assets.trees.length; vi++) {
      Assets.trees[vi].traverse((o) => {
        if (!o.isMesh) return;
        parts.push({ variantIdx: vi, geometry: o.geometry, material: o.material });
      });
    }
    const slots = parts.map(() => []);
    placements.forEach((p, k) => {
      for (let pi = 0; pi < parts.length; pi++) {
        if (parts[pi].variantIdx === p[4]) slots[pi].push(k);
      }
    });
    const q = new THREE.Quaternion();
    const eu = new THREE.Euler();
    for (let pi = 0; pi < parts.length; pi++) {
      const list = slots[pi];
      if (!list.length) continue;
      const part = parts[pi];
      const inst = new THREE.InstancedMesh(part.geometry, part.material, list.length);
      list.forEach((k, row) => {
        const [x, z, s, ry] = placements[k];
        q.setFromEuler(eu.set(0, ry, 0));
        m4.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(s, s, s));
        inst.setMatrixAt(row, m4);
      });
      inst.castShadow = true;
      inst.receiveShadow = true;
      cityGroup.add(inst);
    }
  }

  // --- City-wide static merge: per material, per chunk for the big ones ---
  // Every block / landmark / sign / flag baked geometry above into
  // staticBuckets (keyed mat|chunk since s44). s44 HYBRID: chunk keys on
  // EVERY material multiplied out to ~2000 meshes (57 mats x 36 chunks) and
  // the phone census more than doubled — draw calls triple-counted across
  // main+shadow passes. Now only materials carrying big geometry split per
  // chunk (they win frustum-culling back); rare materials re-join into one
  // whole-city mesh each.
  const matGeoTotal = new Map(); // mat.uuid -> total geo count city-wide
  for (const [, b] of staticBuckets) {
    matGeoTotal.set(b.mat.uuid, (matGeoTotal.get(b.mat.uuid) || 0) + b.geos.length);
  }
  const SPLIT_MIN_GEOS = 150;
  const smallBuckets = new Map(); // mat.uuid -> combined bucket for rare mats
  const staticMeshes = []; // per-chunk / per-mat meshes — distance-culled by main.js
  let mergeOk = 0, mergeFail = 0;
  for (const [, b] of staticBuckets) {
    if (!b.geos.length) continue;
    if ((matGeoTotal.get(b.mat.uuid) || 0) < SPLIT_MIN_GEOS) {
      let sb = smallBuckets.get(b.mat.uuid);
      if (!sb) { sb = { geos: [], mat: b.mat, castShadow: b.castShadow }; smallBuckets.set(b.mat.uuid, sb); }
      sb.geos.push(...b.geos);
      continue;
    }
    let mergedGeo = null;
    try {
      mergedGeo = BufferGeometryUtils.mergeGeometries(
        b.geos.map((g) => (g.index ? g.toNonIndexed() : g)), false);
    } catch (err) {
      if (typeof window !== 'undefined') window.__mergeErr = String(err.message).slice(0, 200);
    }
    if (!mergedGeo) { mergeFail++; continue; }
    mergeOk++;
    const mesh = new THREE.Mesh(mergedGeo, b.mat);
    mesh.castShadow = b.castShadow;
    mesh.receiveShadow = true;
    mesh.userData.cityStatic = true;
    staticMeshes.push(mesh);
    cityGroup.add(mesh);
  }
  for (const [, b] of smallBuckets) {
    if (!b.geos.length) continue;
    let mergedGeo = null;
    try {
      mergedGeo = BufferGeometryUtils.mergeGeometries(
        b.geos.map((g) => (g.index ? g.toNonIndexed() : g)), false);
    } catch (err) {
      if (typeof window !== 'undefined') window.__mergeErr = String(err.message).slice(0, 200);
    }
    if (!mergedGeo) { mergeFail++; continue; }
    mergeOk++;
    const mesh = new THREE.Mesh(mergedGeo, b.mat);
    mesh.castShadow = b.castShadow;
    mesh.receiveShadow = true;
    mesh.userData.cityStatic = true;
    staticMeshes.push(mesh);
    cityGroup.add(mesh);
  }
  // All decorative catenary lines (flag spans, garlands) as one draw.
  if (cityLineSegs.length) {
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(cityLineSegs, 3));
    cityGroup.add(new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: 0x2a2a30 })));
  }
  if (typeof window !== 'undefined') {
    window.__mergeStats = { ok: mergeOk, fail: mergeFail, smallMats: smallBuckets.size, misses: window.__kitMiss || {} };
  }

  buildObstacleGrid(obstacles);
  return { obstacles, buildingMats, neonMats, neonTrimMats, signMatsList, flagMats, roadMat, roadMats: [roadMat, roadMatH], lampPoolMat, plazaCenter: new THREE.Vector3(plaza, 0, plaza), plazaLight, landmarkLights, templeGlowMats, staticMeshes };
}

// --- Obstacle spatial hash ---
// Collision started as a linear scan over every facade AABB; with packed
// block interiors the array passes ~5k entries and every entity was walking
// all of them each frame. One uniform grid built once after city gen.
let obsGrid = null;
const OBS_CELL = 12;
function buildObstacleGrid(obstacles) {
  const map = new Map();
  for (const o of obstacles) {
    const x0 = Math.floor((o.x - o.hw) / OBS_CELL), x1 = Math.floor((o.x + o.hw) / OBS_CELL);
    const z0 = Math.floor((o.z - o.hz) / OBS_CELL), z1 = Math.floor((o.z + o.hz) / OBS_CELL);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const k = cx * 1000 + cz;
        let list = map.get(k);
        if (!list) { list = []; map.set(k, list); }
        list.push(o);
      }
    }
  }
  obsGrid = map;
}

// Circle vs AABB push-out. Mutates pos. Returns collision normal or null.
export function collideCircle(pos, radius, obstacles) {
  let hit = null;
  let list = obstacles;
  if (obsGrid) {
    list = [];
    const x0 = Math.floor((pos.x - radius) / OBS_CELL), x1 = Math.floor((pos.x + radius) / OBS_CELL);
    const z0 = Math.floor((pos.z - radius) / OBS_CELL), z1 = Math.floor((pos.z + radius) / OBS_CELL);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const cell = obsGrid.get(cx * 1000 + cz);
        if (cell) list.push(...cell);
      }
    }
  }
  for (const o of list) {
    const dx = pos.x - o.x;
    const dz = pos.z - o.z;
    const px = Math.abs(dx) - (o.hw + radius);
    const pz = Math.abs(dz) - (o.hz + radius);
    if (px < 0 && pz < 0) {
      // Push out along the shallowest axis
      if (px > pz) {
        pos.x = o.x + Math.sign(dx || 1) * (o.hw + radius);
        hit = new THREE.Vector3(Math.sign(dx || 1), 0, 0);
      } else {
        pos.z = o.z + Math.sign(dz || 1) * (o.hz + radius);
        hit = new THREE.Vector3(0, 0, Math.sign(dz || 1));
      }
    }
  }
  return hit;
}
