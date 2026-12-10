import * as THREE from 'three';

// City layout: square grid of roads. Roads every SPACING units, centered on 0.
export const SPACING = 46;
export const ROAD_HALF = 5;      // road width/2
export const GRID_N = 3;         // road lines from -GRID_N..GRID_N
export const WORLD_HALF = GRID_N * SPACING + 14;

export const roads = [];
for (let i = -GRID_N; i <= GRID_N; i++) roads.push(i * SPACING);

const PALETTE = [0xf4a261, 0xe76f51, 0x2a9d8f, 0xe9c46a, 0x8ab17d, 0xcb997e, 0xb56576, 0x6d9dc5, 0xe0e0d0];

// Shared window texture (also used as emissive map for night glow).
const windowTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = 'rgba(40,48,70,0.9)';
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      if ((x + y * 3) % 5 === 0) continue; // some windows dark
      ctx.fillRect(6 + x * 15, 6 + y * 15, 9, 11);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
})();

function buildingMaterial(color) {
  return new THREE.MeshToonMaterial({
    color,
    map: windowTex,
    emissive: 0xffdf8a,
    emissiveMap: windowTex,
    emissiveIntensity: 0.0,
  });
}

// Track materials so day/night can dial window glow.
const buildingMats = [];

export function buildCity(scene) {
  const obstacles = []; // {x, z, hw, hz}
  const cityGroup = new THREE.Group();
  scene.add(cityGroup);

  // --- Roads (one big cross pattern) ---
  const roadMat = new THREE.MeshToonMaterial({ color: 0x4b4b57 });
  const len = roads[roads.length - 1] - roads[0] + ROAD_HALF * 2;
  const roadGeoV = new THREE.PlaneGeometry(ROAD_HALF * 2, len);
  const roadGeoH = new THREE.PlaneGeometry(len, ROAD_HALF * 2);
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

  // --- Center lane dashes (instanced) ---
  const dashGeo = new THREE.PlaneGeometry(0.35, 2.2);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xf5f5f0 });
  const perRoad = Math.ceil(len / 5) + 2;
  const dashCount = roads.length * 2 * perRoad;
  const dashes = new THREE.InstancedMesh(dashGeo, dashMat, dashCount);
  const m4 = new THREE.Matrix4();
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

  // --- Sidewalks: light border around each block ---
  const sideMat = new THREE.MeshToonMaterial({ color: 0xa8a8a0 });
  const inner = SPACING - ROAD_HALF * 2; // block size
  const sideGeoV = new THREE.PlaneGeometry(inner, 2.2);
  const sideGeoH = new THREE.PlaneGeometry(2.2, inner);
  for (let i = 0; i < roads.length - 1; i++) {
    for (let j = 0; j < roads.length - 1; j++) {
      const cx = (roads[i] + roads[i + 1]) / 2;
      const cz = (roads[j] + roads[j + 1]) / 2;
      for (const [gx, gz, g] of [
        [cx, cz - inner / 2 + 1.1, sideGeoV],
        [cx, cz + inner / 2 - 1.1, sideGeoV],
        [cx - inner / 2 + 1.1, cz, sideGeoH],
        [cx + inner / 2 - 1.1, cz, sideGeoH],
      ]) {
        const s = new THREE.Mesh(g, sideMat);
        s.rotation.x = -Math.PI / 2;
        s.position.set(gx, 0.03, gz);
        s.receiveShadow = true;
        cityGroup.add(s);
      }
    }
  }

  // --- Buildings ---
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const isCenter = (i) => i === Math.floor(roads.length / 2);
  for (let i = 0; i < roads.length - 1; i++) {
    for (let j = 0; j < roads.length - 1; j++) {
      const cx = (roads[i] + roads[i + 1]) / 2;
      const cz = (roads[j] + roads[j + 1]) / 2;
      // Central block: plaza with stupa (below)
      if (isCenter(i) && isCenter(j)) continue;

      const n = 2 + Math.floor(Math.random() * 3);
      for (let b = 0; b < n; b++) {
        const w = 5 + Math.random() * 7;
        const d = 5 + Math.random() * 7;
        const h = 4 + Math.random() * 11;
        const x = cx + (Math.random() - 0.5) * (inner - w - 8);
        const z = cz + (Math.random() - 0.5) * (inner - d - 8);
        const mat = buildingMaterial(PALETTE[Math.floor(Math.random() * PALETTE.length)]);
        mat.map = windowTex.clone();
        mat.map.repeat.set(Math.max(1, Math.round(w / 4)), Math.max(1, Math.round(h / 4)));
        mat.map.needsUpdate = true;
        mat.emissiveMap = mat.map;
        buildingMats.push(mat);
        const mesh = new THREE.Mesh(boxGeo, mat);
        mesh.scale.set(w, h, d);
        mesh.position.set(x, h / 2, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        cityGroup.add(mesh);
        obstacles.push({ x, z, hw: w / 2, hz: d / 2 });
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
  cityGroup.add(dome);
  const baseCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(stupaBase, stupaBase + 0.6, 1.2, 20),
    new THREE.MeshToonMaterial({ color: 0xf0e9da })
  );
  baseCyl.position.set(plaza, 0.6, plaza);
  cityGroup.add(baseCyl);
  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(1.4, 6, 10),
    new THREE.MeshToonMaterial({ color: 0xd4a017 })
  );
  spire.position.set(plaza, 6.5, plaza);
  cityGroup.add(spire);
  // Prayer-flag ring
  const flagMat = new THREE.MeshBasicMaterial({ color: 0xd62828, side: THREE.DoubleSide });
  const flags = new THREE.Mesh(new THREE.ConeGeometry(6.5, 1.4, 16, 1, true), flagMat);
  flags.position.set(plaza, 4.6, plaza);
  cityGroup.add(flags);
  obstacles.push({ x: plaza, z: plaza, hw: stupaBase, hz: stupaBase });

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
  cityGroup.add(temple);
  obstacles.push({ x: tx, z: tz, hw: 5.5, hz: 5.5 });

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

  return { obstacles, buildingMats, plazaCenter: new THREE.Vector3(plaza, 0, plaza) };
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
