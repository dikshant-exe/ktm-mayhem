// s68: dump the headlamp-band cluster bbox per side for every qcar GLB.
import fs from 'node:fs';

for (const f of ['Cop', 'NormalCar1', 'NormalCar2', 'SportsCar', 'SportsCar2', 'SUV', 'Taxi']) {
  const b = fs.readFileSync(`public/assets/models/qcar/${f}.glb`);
  const cl = b.readUInt32LE(12);
  const j = JSON.parse(b.slice(20, 20 + cl).toString());
  const off = 20 + cl;
  const bcl = b.readUInt32LE(off);
  const bin = new DataView(b.buffer, b.byteOffset + off + 8, bcl);
  const acc = j.accessors;
  function readArr(ai) {
    const a = acc[ai];
    const v = j.bufferViews[a.bufferView];
    const base = v.byteOffset + (a.byteOffset || 0);
    const n = { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type];
    const get = {
      5126: o => bin.getFloat32(base + o * 4, true),
      5123: o => bin.getUint16(base + o * 2, true),
      5125: o => bin.getUint32(base + o * 4, true),
      5121: o => bin.getUint8(base + o),
    }[a.componentType];
    return Array.from({ length: a.count * n }, (_, i) => get(i));
  }
  const body = j.meshes[0];
  let pi = -1;
  body.primitives.forEach((p, i) => {
    const mn = j.materials[p.material].name;
    if (/^headlight/i.test(mn)) pi = i;
  });
  if (pi < 0) { console.log(f + ': no headlight prim'); continue; }
  const g = body.primitives[pi];
  const I = readArr(g.indices), P = readArr(g.attributes.POSITION);
  const neg = [], pos = [];
  for (let t = 0; t < I.length / 3; t++) {
    const vs = [0, 1, 2].map(k => { const vi = I[t * 3 + k]; return [P[vi * 3], P[vi * 3 + 1], P[vi * 3 + 2]]; });
    const cx = (vs[0][0] + vs[1][0] + vs[2][0]) / 3;
    (cx < 0 ? neg : pos).push(vs);
  }
  const bb = (t) => {
    const m = [Infinity, Infinity, Infinity], M = [-Infinity, -Infinity, -Infinity];
    t.forEach(vs => vs.forEach(v => {
      for (let c = 0; c < 3; c++) { if (v[c] < m[c]) m[c] = v[c]; if (v[c] > M[c]) M[c] = v[c]; }
    }));
    return {
      x: m[0].toFixed(2) + '..' + M[0].toFixed(2),
      y: m[1].toFixed(2) + '..' + M[1].toFixed(2),
      z: m[2].toFixed(2) + '..' + M[2].toFixed(2),
      n: t.length,
    };
  };
  console.log(f.padEnd(11), 'L', JSON.stringify(bb(neg)), 'R', JSON.stringify(bb(pos)));
}
