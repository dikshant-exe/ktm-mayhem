import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { readFile } from 'node:fs/promises';
globalThis.self = globalThis;
const buf = await readFile('public/assets/models/car/ambulance.glb');
const loader = new GLTFLoader();
loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '', (g) => {
  for (const nm of ['body', 'door-right']) {
    const m = g.scene.getObjectByName(nm);
    const geo = m.geometry;
    const pos = geo.attributes.position, uv = geo.attributes.uv, idx = geo.index;
    const tris = idx ? idx.count / 3 : uv.count / 3;
    const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
    let cross = 0, line = 0, both = 0, big = 0, maxSpan = 0, maxArea = 0;
    const areas = [];
    for (let f = 0; f < tris; f++) {
      const a = idx.getX(f * 3), b = idx.getX(f * 3 + 1), c = idx.getX(f * 3 + 2);
      const us = [uv.getX(a), uv.getX(b), uv.getX(c)], vs = [uv.getY(a), uv.getY(b), uv.getY(c)];
      const du = Math.max(...us) - Math.min(...us), dv = Math.max(...vs) - Math.min(...vs);
      const span = Math.max(du, dv);
      if (Math.floor(Math.min(...us) * 16) !== Math.floor(Math.max(...us) * 16)) cross++;
      if (du <= 0.02) line++;
      if (du > 0.15 && dv > 0.15) both++;
      A.set(pos.getX(a), pos.getY(a), pos.getZ(a));
      B.set(pos.getX(b), pos.getY(b), pos.getZ(b)).sub(A);
      C.set(pos.getX(c), pos.getY(c), pos.getZ(c)).sub(A);
      const area = 0.5 * B.cross(C).length();
      areas.push(area);
      maxArea = Math.max(maxArea, area);
      if (span > 0.3) { big++; maxSpan = Math.max(maxSpan, span); }
    }
    areas.sort((x, y) => y - x);
    console.log(nm, 'tris', tris, 'crossCol', cross, 'line', line, 'both', both,
      'span>0.3', big, 'maxSpan', maxSpan.toFixed(2),
      'area max', maxArea.toFixed(3), 'p90', areas[Math.floor(tris * 0.1)].toFixed(4), 'median', areas[Math.floor(tris / 2)].toFixed(4));
  }
});
