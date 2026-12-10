import * as THREE from 'three';

// City layout: square grid of roads. Roads every SPACING units, centered on 0.
export const SPACING = 46;
export const ROAD_HALF = 5;      // road width/2
export const GRID_N = 3;         // road lines from -GRID_N..GRID_N
export const WORLD_HALF = GRID_N * SPACING + 14;

export const roads = [];
for (let i = -GRID_N; i <= GRID_N; i++) roads.push(i * SPACING);

// Facade variants (all canvas-painted, original art). Windows double as the
// emissive map so DayNight can light them up at night.
function makeFacadeTexture({ wall, brick, trim }) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, 128, 128);
  if (brick) {
    // Brick pattern
    ctx.fillStyle = brick;
    const bw = 16, bh = 7;
    for (let y = 0, row = 0; y < 128; y += bh, row++) {
      for (let x = (row % 2 ? -bw / 2 : 0); x < 128; x += bw) {
        ctx.fillRect(x + 1, y + 1, bw - 2, bh - 2);
      }
    }
  } else {
    // Plaster noise
    for (let i = 0; i < 350; i++) {
      ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.05})`;
      ctx.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
    }
  }
  // Water-stain streaks from the eaves (very Kathmandu)
  for (let i = 0; i < 7; i++) {
    const x = Math.random() * 128;
    ctx.fillStyle = 'rgba(30,30,40,0.10)';
    ctx.fillRect(x, 0, 2 + Math.random() * 3, 20 + Math.random() * 40);
  }
  // Window grid (4x4); windows are drawn dark, a few warm-lit
  const wins = [];
  ctx.fillStyle = '#1e2636';
  for (let wy = 0; wy < 4; wy++) {
    for (let wx = 0; wx < 4; wx++) {
      const x = 10 + wx * 30, y = 10 + wy * 30;
      if ((wx + wy * 3) % 5 === 0) continue; // some bricked-up
      ctx.fillStyle = '#1e2636';
      ctx.fillRect(x, y, 18, 22);
      ctx.strokeStyle = trim;
      ctx.strokeRect(x + 0.5, y + 0.5, 17, 21);
      ctx.fillStyle = trim;
      ctx.fillRect(x + 8, y, 2, 22);
      wins.push([x + 9, y + 11]);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  // Emissive map: same layout, only windows bright
  const e = document.createElement('canvas');
  e.width = 128; e.height = 128;
  const ec = e.getContext('2d');
  ec.fillStyle = '#000';
  ec.fillRect(0, 0, 128, 128);
  for (const [x, y] of wins) {
    ec.fillStyle = '#ffdf8a';
    ec.fillRect(x - 9, y - 11, 18, 22);
  }
  const et = new THREE.CanvasTexture(e);
  et.wrapS = et.wrapT = THREE.RepeatWrapping;
  return { map: t, emissiveMap: et };
}

const FACADES = [
  makeFacadeTexture({ wall: '#9c5a4a', brick: '#b56a52', trim: '#d9c8b4' }),  // exposed brick
  makeFacadeTexture({ wall: '#c9b8a2', brick: null, trim: '#7a5c48' }),        // cream plaster
  makeFacadeTexture({ wall: '#6d8a96', brick: null, trim: '#d9e2e8' }),        // slate blue
  makeFacadeTexture({ wall: '#a89684', brick: '#97826b', trim: '#e8ddd0' }),   // dusty tan brick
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

// Asphalt with speckle + cracks + tar patches.
function makeAsphaltTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#43434e';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    const g = 40 + Math.random() * 45;
    ctx.fillStyle = `rgba(${g},${g},${g + 8},${0.25 + Math.random() * 0.3})`;
    ctx.fillRect(Math.random() * 128, Math.random() * 128, 1.6, 1.6);
  }
  // Cracks
  ctx.strokeStyle = 'rgba(25,25,32,0.5)';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    let x = Math.random() * 128, y = Math.random() * 128;
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (Math.random() - 0.5) * 30;
      y += (Math.random() - 0.5) * 30;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Tar patch
  ctx.fillStyle = 'rgba(30,30,38,0.4)';
  ctx.beginPath();
  ctx.ellipse(40 + Math.random() * 50, 40 + Math.random() * 50, 12 + Math.random() * 10, 8 + Math.random() * 8, Math.random() * 3, 0, Math.PI * 2);
  ctx.fill();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// Soft radial glow (used for lamp light pools + halo sprites).
export function makeGlowTexture(inner = 'rgba(255,236,190,0.9)', outer = 'rgba(255,236,190,0)') {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  g.addColorStop(0, inner);
  g.addColorStop(0.5, inner.replace(/[\d.]+\)$/, '0.28)'));
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// Pothole decal texture.
function makePotholeTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 28);
  g.addColorStop(0, 'rgba(15,15,20,0.95)');
  g.addColorStop(0.7, 'rgba(25,25,32,0.7)');
  g.addColorStop(1, 'rgba(40,40,48,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(32, 32, 30, 24, 0.5, 0, Math.PI * 2);
  ctx.fill();
  return new THREE.CanvasTexture(c);
}

// Original shop names for signboards (all fictional).
const SHOP_NAMES = [
  ['KAJU ELECTRONICS', '#e63946'],
  ['HIMAL MOMO CORNER', '#2a9d8f'],
  ['SUNIL CHAA GHAR', '#f4a261'],
  ['ANJU KIRANA PASAL', '#457b9d'],
  ['YETI TAILORS', '#b56576'],
  ['NERPA CYBER CAFE', '#588157'],
  ['SINGHA BARBERS', '#9d4edd'],
  ['LAKPA TREKKING GEAR', '#0f4c81'],
  ['RATNA KHAJA GHAR', '#e76f51'],
  ['GORKHA BATTERY', '#8338ec'],
  ['MANDALA ART & CRAFT', '#cb997e'],
  ['BHIM AUTO WORKS', '#6d597a'],
];

export function makeSignTexture(name, color) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillRect(0, 0, 256, 6);
  ctx.fillRect(0, 58, 256, 6);
  ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Fit the name
  let size = 26;
  while (ctx.measureText(name).width > 236 && size > 12) {
    size -= 2;
    ctx.font = `bold ${size}px "Trebuchet MS", sans-serif`;
  }
  ctx.fillStyle = '#fff8e7';
  ctx.fillText(name, 128, 33);
  return new THREE.CanvasTexture(c);
}

function buildingMaterial(facade) {
  return new THREE.MeshToonMaterial({
    color: 0xffffff,
    map: facade.map,
    emissive: 0xffdf8a,
    emissiveMap: facade.emissiveMap,
    emissiveIntensity: 0.0,
  });
}

// Track materials so day/night can dial window glow.
const buildingMats = [];
// Emissive neon materials — dialed up at night, dimmed by loadshedding.
const neonMats = [];

export function buildCity(scene) {
  const obstacles = []; // {x, z, hw, hz}
  const cityGroup = new THREE.Group();
  scene.add(cityGroup);
  const m4 = new THREE.Matrix4();
  // Shared lamp light-pool material (filled in by the street-lamp block below,
  // faded in/out by the main loop as night falls).
  const lampPoolMat = new THREE.MeshBasicMaterial({
    map: makeGlowTexture('rgba(255,226,170,0.85)'),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0,
  });

  // --- Roads (asphalt textured) ---
  const asphaltTex = makeAsphaltTexture();
  const roadMat = new THREE.MeshToonMaterial({ color: 0xbbbbbb, map: asphaltTex });
  const len = roads[roads.length - 1] - roads[0] + ROAD_HALF * 2;
  const roadGeoV = new THREE.PlaneGeometry(ROAD_HALF * 2, len);
  const roadGeoH = new THREE.PlaneGeometry(len, ROAD_HALF * 2);
  asphaltTex.repeat.set(1, len / 14);
  for (const r of roads) {
    const v = new THREE.Mesh(roadGeoV, roadMat);
    v.rotation.x = -Math.PI / 2;
    v.position.set(r, 0.02, 0);
    v.receiveShadow = true;
    cityGroup.add(v);
    const h = new THREE.Mesh(roadGeoH, roadMat);
    h.rotation.x = -Math.PI / 2;
    h.position.set(0, 0.02, r);
    h.receiveShadow = true;
    cityGroup.add(h);
  }

  // --- Potholes (decals) ---
  {
    const potholeTex = makePotholeTexture();
    const geo = new THREE.PlaneGeometry(2.4, 1.8);
    const mat = new THREE.MeshBasicMaterial({ map: potholeTex, transparent: true, depthWrite: false });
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

  // --- Center lane dashes (instanced) ---
  const dashGeo = new THREE.PlaneGeometry(0.35, 2.2);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xf5f5f0 });
  const perRoad = Math.ceil(len / 5) + 2;
  const dashCount = roads.length * 2 * perRoad;
  const dashes = new THREE.InstancedMesh(dashGeo, dashMat, dashCount);
  const qV = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  const qH = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, Math.PI / 2));
  let di = 0;
  for (const rx of roads) {
    for (let z = roads[0]; z <= roads[roads.length - 1]; z += 5) {
      m4.compose(new THREE.Vector3(rx, 0.05, z), qV, new THREE.Vector3(1, 1, 1));
      dashes.setMatrixAt(di++, m4);
    }
  }
  for (const rz of roads) {
    for (let x = roads[0]; x <= roads[roads.length - 1]; x += 5) {
      m4.compose(new THREE.Vector3(x, 0.05, rz), qH, new THREE.Vector3(1, 1, 1));
      dashes.setMatrixAt(di++, m4);
    }
  }
  dashes.count = di;
  cityGroup.add(dashes);

  // --- Raised footpaths with curb ---
  const sideMat = new THREE.MeshToonMaterial({ color: 0x9a9a92 });
  const curbMat = new THREE.MeshToonMaterial({ color: 0x7e7e78 });
  const inner = SPACING - ROAD_HALF * 2; // block size
  const FH = 0.22, FW = 2.4;
  const sideGeoV = new THREE.BoxGeometry(FW, FH, inner);
  const sideGeoH = new THREE.BoxGeometry(inner, FH, FW);
  const curbGeoV = new THREE.BoxGeometry(FW + 0.25, FH * 0.5, inner);
  const curbGeoH = new THREE.BoxGeometry(inner, FH * 0.5, FW + 0.25);
  for (let i = 0; i < roads.length - 1; i++) {
    for (let j = 0; j < roads.length - 1; j++) {
      const cx = (roads[i] + roads[i + 1]) / 2;
      const cz = (roads[j] + roads[j + 1]) / 2;
      const sides = [
        [cx, cz - inner / 2 + FW / 2, sideGeoV, curbGeoV],
        [cx, cz + inner / 2 - FW / 2, sideGeoV, curbGeoV],
        [cx - inner / 2 + FW / 2, cz, sideGeoH, curbGeoH],
        [cx + inner / 2 - FW / 2, cz, sideGeoH, curbGeoH],
      ];
      for (const [gx, gz, sg, cg] of sides) {
        const s = new THREE.Mesh(sg, sideMat);
        s.position.set(gx, FH / 2, gz);
        s.receiveShadow = true;
        cityGroup.add(s);
        const cb = new THREE.Mesh(cg, curbMat);
        cb.position.set(gx, FH * 0.25, gz + (sg === sideGeoV ? (gz > cz ? 0.9 : -0.9) : 0));
        cb.position.x += sg === sideGeoH ? (gx > cx ? 0.9 : -0.9) : 0;
        cb.position.z += sg === sideGeoV ? 0 : 0;
        cb.position.y = FH * 0.25;
        cityGroup.add(cb);
      }
    }
  }

  // --- Buildings ---
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const shutterMat = new THREE.MeshToonMaterial({ map: shutterTex });
  const signMats = SHOP_NAMES.map(([name, color]) => ({
    tex: makeSignTexture(name, color),
    mat: new THREE.MeshBasicMaterial({ map: null }),
  }));
  for (const s of signMats) s.mat = new THREE.MeshBasicMaterial({ map: s.tex });
  let signIdx = 0;
  const isCenter = (i) => i === Math.floor(roads.length / 2);
  // Blocks reserved for landmarks (built below, no generic houses)
  const landmarkBlocks = new Set(['1,1', '4,4']);
  for (let i = 0; i < roads.length - 1; i++) {
    for (let j = 0; j < roads.length - 1; j++) {
      const cx = (roads[i] + roads[i + 1]) / 2;
      const cz = (roads[j] + roads[j + 1]) / 2;
      // Central block: plaza with stupa (below)
      if (isCenter(i) && isCenter(j)) continue;
      // Landmark blocks: pagoda temple + eyes stupa (below)
      if (landmarkBlocks.has(`${i},${j}`)) continue;

      const n = 2 + Math.floor(Math.random() * 3);
      for (let b = 0; b < n; b++) {
        const w = 5 + Math.random() * 7;
        const d = 5 + Math.random() * 7;
        const h = 4 + Math.random() * 11;
        const x = cx + (Math.random() - 0.5) * (inner - w - 8);
        const z = cz + (Math.random() - 0.5) * (inner - d - 8);
        const facade = FACADES[Math.floor(Math.random() * FACADES.length)];
        const mat = buildingMaterial(facade);
        mat.map = facade.map.clone();
        mat.map.repeat.set(Math.max(1, Math.round(w / 4)), Math.max(1, Math.round(h / 4)));
        mat.map.needsUpdate = true;
        mat.emissiveMap = mat.map;
        // Share the emissive intensity control via a per-material emissiveMap;
        // DayNight dials buildingMats emissiveIntensity.
        buildingMats.push(mat);
        const mesh = new THREE.Mesh(boxGeo, mat);
        mesh.scale.set(w, h, d);
        mesh.position.set(x, h / 2, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        cityGroup.add(mesh);
        obstacles.push({ x, z, hw: w / 2, hz: d / 2 });

        // Ground-floor shutter band facing the nearest road
        if (h > 5) {
          const band = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 2.6, 0.15), shutterMat);
          // Face the block edge (toward the road)
          const towardX = Math.abs(x - cx) < Math.abs(z - cz);
          if (towardX) {
            band.position.set(x, 1.3, z + (z > cz ? d / 2 + 0.08 : -d / 2 - 0.08));
          } else {
            band.rotation.y = Math.PI / 2;
            band.position.set(x + (x > cx ? w / 2 + 0.08 : -w / 2 - 0.08), 1.3, z);
          }
          cityGroup.add(band);

          // Occasional shop sign above the shutters
          if (signIdx < signMats.length && Math.random() < 0.5) {
            const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), signMats[signIdx++].mat);
            if (towardX) {
              sign.position.set(x, 3.2, z + (z > cz ? d / 2 + 0.2 : -d / 2 - 0.2));
              sign.rotation.y = z > cz ? 0 : Math.PI;
            } else {
              sign.position.set(x + (x > cx ? w / 2 + 0.2 : -w / 2 - 0.2), 3.2, z);
              sign.rotation.y = x > cx ? Math.PI / 2 : -Math.PI / 2;
            }
            cityGroup.add(sign);
          }
        }
      }
    }
  }

  // --- Landmark: stupa in central plaza ---
  const plaza = roads[Math.floor(roads.length / 2)] + SPACING / 2; // between center roads
  const stupaBase = 8;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(5, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshToonMaterial({ color: 0xfaf6ee })
  );
  dome.position.set(plaza, 0.6, plaza);
  dome.castShadow = true;
  cityGroup.add(dome);
  const baseCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(stupaBase, stupaBase + 0.6, 1.2, 20),
    new THREE.MeshToonMaterial({ color: 0xf0e9da })
  );
  baseCyl.position.set(plaza, 0.6, plaza);
  baseCyl.castShadow = true;
  cityGroup.add(baseCyl);
  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(1.4, 6, 10),
    new THREE.MeshToonMaterial({ color: 0xd4a017 })
  );
  spire.position.set(plaza, 6.5, plaza);
  spire.castShadow = true;
  cityGroup.add(spire);
  // Prayer-flag ring
  const flagMat = new THREE.MeshBasicMaterial({ color: 0xd62828, side: THREE.DoubleSide });
  const flags = new THREE.Mesh(new THREE.ConeGeometry(6.5, 1.4, 16, 1, true), flagMat);
  flags.position.set(plaza, 4.6, plaza);
  cityGroup.add(flags);
  obstacles.push({ x: plaza, z: plaza, hw: stupaBase, hz: stupaBase });

  // --- Landmarks: pagoda temple (west) + eyes-stupa (east) ---
  const stoneMat = new THREE.MeshToonMaterial({ color: 0x8f8574 });
  const brickMat = new THREE.MeshToonMaterial({ color: 0x9b4a2f });
  const woodMat = new THREE.MeshToonMaterial({ color: 0x5e3a22 });
  const goldMat = new THREE.MeshToonMaterial({ color: 0xd4a017 });
  {
    const tx = (roads[1] + roads[2]) / 2;
    const tz = (roads[1] + roads[2]) / 2;
    // Stepped stone plinth (jagged mandala-style platforms)
    for (let s = 0; s < 3; s++) {
      const w = 16 - s * 3;
      const pl = new THREE.Mesh(new THREE.BoxGeometry(w, 0.55, w), stoneMat);
      pl.position.set(tx, 0.28 + s * 0.55, tz);
      pl.castShadow = true;
      pl.receiveShadow = true;
      cityGroup.add(pl);
    }
    // Shrine body
    const body = new THREE.Mesh(new THREE.BoxGeometry(6.5, 4, 6.5), brickMat);
    body.position.set(tx, 3.8, tz);
    body.castShadow = true;
    cityGroup.add(body);
    // Doorway + lintel facing the street
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.6, 0.3), woodMat);
    door.position.set(tx, 2.4, tz + 3.3);
    cityGroup.add(door);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 0.4), goldMat);
    lintel.position.set(tx, 3.9, tz + 3.35);
    cityGroup.add(lintel);
    // Three tiered roofs, shrinking, with gold ridges
    for (let r = 0; r < 3; r++) {
      const size = 8.6 - r * 2.1;
      const yTop = 5.9 + r * 2.1;
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(size, 1.5, 4),
        new THREE.MeshToonMaterial({ color: 0x4a2c1a })
      );
      roof.rotation.y = Math.PI / 4;
      roof.position.set(tx, yTop, tz);
      roof.castShadow = true;
      cityGroup.add(roof);
      const ridge = new THREE.Mesh(new THREE.TorusGeometry(size * 0.72, 0.14, 6, 4), goldMat);
      ridge.rotation.x = Math.PI / 2;
      ridge.rotation.z = Math.PI / 4;
      ridge.position.set(tx, yTop - 0.35, tz);
      cityGroup.add(ridge);
    }
    // Golden finial
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.6, 8), goldMat);
    finial.position.set(tx, 12.5, tz);
    finial.castShadow = true;
    cityGroup.add(finial);
    // Guardian lion-ish statues (abstract originals) flanking the steps
    for (const sx of [-1, 1]) {
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.2, 0.9), stoneMat);
      guard.position.set(tx + sx * 5.4, 1.9, tz + 7.2);
      guard.castShadow = true;
      cityGroup.add(guard);
    }
    obstacles.push({ x: tx, z: tz, hw: 8, hz: 8 });
  }

  // --- Landmark: whitewashed eyes-stupa with prayer wheels (east) ---
  {
    const sx = (roads[4] + roads[5]) / 2;
    const sz = (roads[4] + roads[5]) / 2;
    const whiteMat = new THREE.MeshToonMaterial({ color: 0xf7f3e8 });
    // Paved ring walkway
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(9.5, 9.5, 0.25, 24),
      new THREE.MeshToonMaterial({ color: 0xb9b0a0 })
    );
    ring.position.set(sx, 0.12, sz);
    ring.receiveShadow = true;
    cityGroup.add(ring);
    // Dome
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(6, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      whiteMat
    );
    dome.position.set(sx, 0.25, sz);
    dome.castShadow = true;
    cityGroup.add(dome);
    // Harmika cube painted with watchful eyes (canvas texture, original art)
    const eyeCanvas = document.createElement('canvas');
    eyeCanvas.width = eyeCanvas.height = 128;
    const ec = eyeCanvas.getContext('2d');
    ec.fillStyle = '#f7f3e8';
    ec.fillRect(0, 0, 128, 128);
    const drawEye = (cx2) => {
      ec.strokeStyle = '#26324a';
      ec.lineWidth = 6;
      ec.beginPath();
      ec.moveTo(cx2 - 26, 64);
      ec.quadraticCurveTo(cx2, 34, cx2 + 26, 64);
      ec.quadraticCurveTo(cx2, 88, cx2 - 26, 64);
      ec.stroke();
      ec.fillStyle = '#26324a';
      ec.beginPath();
      ec.ellipse(cx2, 62, 11, 13, 0, 0, Math.PI * 2);
      ec.fill();
      ec.fillStyle = '#f7f3e8';
      ec.beginPath();
      ec.arc(cx2 - 3, 58, 3.5, 0, Math.PI * 2);
      ec.fill();
    };
    drawEye(38);
    drawEye(90);
    // Curl nose (a spiral question-mark shape)
    ec.strokeStyle = '#c9463d';
    ec.lineWidth = 7;
    ec.beginPath();
    for (let a = 0; a < Math.PI * 3.4; a += 0.1) {
      const rr = 3 + a * 2.4;
      const px = 64 + Math.cos(a + Math.PI) * rr;
      const py = 96 + Math.sin(a + Math.PI) * rr * 0.8;
      if (a === 0) ec.moveTo(px, py);
      else ec.lineTo(px, py);
    }
    ec.stroke();
    const eyeTex = new THREE.CanvasTexture(eyeCanvas);
    const harmika = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 2.6, 3.6),
      new THREE.MeshToonMaterial({ map: eyeTex })
    );
    harmika.position.set(sx, 7.4, sz);
    harmika.castShadow = true;
    cityGroup.add(harmika);
    // Stepped golden spire
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.8, 7, 12), goldMat);
    spire.position.set(sx, 12, sz);
    spire.castShadow = true;
    cityGroup.add(spire);
    // Prayer wheels around the walkway
    const wheelMat = new THREE.MeshToonMaterial({ color: 0xc9a227 });
    for (let w = 0; w < 12; w++) {
      const a = (w / 12) * Math.PI * 2;
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.5, 10), wheelMat);
      wheel.position.set(sx + Math.cos(a) * 9, 1, sz + Math.sin(a) * 9);
      wheel.castShadow = true;
      cityGroup.add(wheel);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.8, 0.22), woodMat);
      post.position.set(sx + Math.cos(a) * 9.4, 1.1, sz + Math.sin(a) * 9.4);
      cityGroup.add(post);
    }
    obstacles.push({ x: sx, z: sz, hw: 8, hz: 8 });
  }

  // --- Neon accents on some facades (night glow) ---
  {
    const NEON = [0x40c4ff, 0xe040fb, 0xff9e80, 0x69f0ae];
    for (const mesh of cityGroup.children) {
      if (!mesh.isMesh || mesh.geometry !== boxGeo || Math.random() > 0.3) continue;
      const color = NEON[Math.floor(Math.random() * NEON.length)];
      const stripMat = new THREE.MeshBasicMaterial({ color });
      stripMat.userData.base = color;
      neonMats.push(stripMat);
      const w = mesh.scale.x, d = mesh.scale.z, h = mesh.scale.y;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 0.22, 0.1), stripMat);
      strip.position.copy(mesh.position);
      strip.position.y = h * (0.6 + Math.random() * 0.3) + 0.1;
      strip.position.z += d / 2 + 0.06;
      cityGroup.add(strip);
      const strip2 = strip.clone();
      strip2.position.z -= d + 0.12;
      cityGroup.add(strip2);
    }
  }

  // --- Street lamps at intersection corners ---
  {
    const lampPoleGeo = new THREE.CylinderGeometry(0.08, 0.11, 5.4, 6);
    const lampPoleMat = new THREE.MeshToonMaterial({ color: 0x3a4148 });
    const lampHeadGeo = new THREE.BoxGeometry(0.7, 0.2, 0.35);
    const lampPts = [];
    for (const rx of roads) {
      for (const rz of roads) {
        lampPts.push([rx + ROAD_HALF + 0.3, rz + ROAD_HALF + 0.3]);
      }
    }
    const lampPoles = new THREE.InstancedMesh(lampPoleGeo, lampPoleMat, lampPts.length);
    const lampHeadMat = new THREE.MeshBasicMaterial({ color: 0xfff2c4 });
    lampHeadMat.userData.base = 0xfff2c4;
    neonMats.push(lampHeadMat);
    const lampHeads = new THREE.InstancedMesh(lampHeadGeo, lampHeadMat, lampPts.length);
    // Warm light pool under each lamp — the thing that actually makes night
    // streets read as "lit". One shared additive material, faded in main loop.
    const poolGeo = new THREE.PlaneGeometry(15, 15);
    const lampPools = new THREE.InstancedMesh(poolGeo, lampPoolMat, lampPts.length);
    const q0 = new THREE.Quaternion();
    const qFlat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    lampPts.forEach(([lx, lz], k) => {
      m4.compose(new THREE.Vector3(lx, 2.7, lz), q0, new THREE.Vector3(1, 1, 1));
      lampPoles.setMatrixAt(k, m4);
      m4.compose(new THREE.Vector3(lx - 0.5, 5.3, lz), q0, new THREE.Vector3(1, 1, 1));
      lampHeads.setMatrixAt(k, m4);
      m4.compose(new THREE.Vector3(lx - 0.5, 0.07, lz), qFlat, new THREE.Vector3(1, 1, 1));
      lampPools.setMatrixAt(k, m4);
    });
    lampPoles.castShadow = true;
    lampPools.renderOrder = 2;
    cityGroup.add(lampPoles, lampHeads, lampPools);
  }

  // --- Small shrines scattered around the blocks ---
  {
    const shrineSpots = [
      [roads[1] + 14, roads[1] + 14],
      [roads[3] - 14, roads[2] + 14],
      [roads[2] + 14, roads[3] - 14],
    ];
    const stoneMat = new THREE.MeshToonMaterial({ color: 0xd8d2c4 });
    const goldMat = new THREE.MeshToonMaterial({ color: 0xd4a017 });
    const shrineGlow = new THREE.MeshBasicMaterial({ color: 0xffb347 });
    shrineGlow.userData.base = 0xffb347;
    neonMats.push(shrineGlow);
    for (const [sx, sz] of shrineSpots) {
      const g = new THREE.Group();
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1, 2.6), stoneMat);
      plinth.position.y = 0.5;
      plinth.castShadow = true;
      g.add(plinth);
      const miniDome = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), stoneMat);
      miniDome.position.y = 1;
      miniDome.castShadow = true;
      g.add(miniDome);
      const miniSpire = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.9, 8), goldMat);
      miniSpire.position.y = 2.2;
      g.add(miniSpire);
      // Ever-burning oil lamp
      const flame = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), shrineGlow);
      flame.position.set(1.6, 1.3, 1.6);
      g.add(flame);
      g.position.set(sx, 0, sz);
      cityGroup.add(g);
      obstacles.push({ x: sx, z: sz, hw: 1.4, hz: 1.4 });
    }
  }

  // --- Landmark: pagoda temple in one corner block ---
  const tx = roads[1] + SPACING / 2;
  const tz = roads[roads.length - 2] - SPACING / 2;
  const temple = new THREE.Group();
  temple.position.set(tx, 0, tz);
  const tiers = 3;
  const roofMat = new THREE.MeshToonMaterial({ color: 0x8b3a2f });
  const postMat = new THREE.MeshToonMaterial({ color: 0x5a3a28 });
  for (let t = 0; t < tiers; t++) {
    const s = 9 - t * 2.4;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(s, 0.7, s), roofMat);
    roof.position.y = 2 + t * 2.2;
    temple.add(roof);
    const peak = new THREE.Mesh(new THREE.ConeGeometry(s * 0.22, 1.2, 4), roofMat);
    peak.position.y = 2.8 + t * 2.2;
    temple.add(peak);
    const body = new THREE.Mesh(new THREE.BoxGeometry(s * 0.7, 1.5, s * 0.7), postMat);
    body.position.y = 1.2 + t * 2.2;
    temple.add(body);
  }
  temple.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  cityGroup.add(temple);
  obstacles.push({ x: tx, z: tz, hw: 5.5, hz: 5.5 });

  // --- Utility poles + tangled wires ---
  {
    const poleGeo = new THREE.CylinderGeometry(0.09, 0.12, 7, 6);
    const poleMat = new THREE.MeshToonMaterial({ color: 0x5a4638 });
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

  // --- Trees scattered on blocks ---
  const trunkMat = new THREE.MeshToonMaterial({ color: 0x6b4a2f });
  const leafMat = new THREE.MeshToonMaterial({ color: 0x3f9b4f });
  const treePositions = [];
  for (let i = 0; i < roads.length - 1; i++) {
    for (let j = 0; j < roads.length - 1; j++) {
      const cx = (roads[i] + roads[i + 1]) / 2;
      const cz = (roads[j] + roads[j + 1]) / 2;
      const n = 1 + Math.floor(Math.random() * 3);
      for (let t = 0; t < n; t++) {
        treePositions.push([
          cx + (Math.random() - 0.5) * (inner - 6),
          cz + (Math.random() - 0.5) * (inner - 6),
          0.8 + Math.random() * 0.5,
        ]);
      }
    }
  }
  const trunkGeo = new THREE.CylinderGeometry(0.25, 0.35, 1.6, 6);
  const leafGeo = new THREE.IcosahedronGeometry(1.4, 0);
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, treePositions.length);
  treePositions.forEach(([x, z, s], k) => {
    m4.makeScale(1, s, 1).setPosition(x, 0.8 * s, z);
    trunks.setMatrixAt(k, m4);
    m4.makeRotationY(Math.random() * 3).setPosition(x, 1.6 * s + 1.2, z);
    leaves.setMatrixAt(k, m4);
  });
  cityGroup.add(trunks, leaves);
  trunks.castShadow = leaves.castShadow = true;

  return { obstacles, buildingMats, neonMats, roadMat, lampPoolMat, plazaCenter: new THREE.Vector3(plaza, 0, plaza) };
}

// Circle vs AABB push-out. Mutates pos. Returns collision normal or null.
export function collideCircle(pos, radius, obstacles) {
  let hit = null;
  for (const o of obstacles) {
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
