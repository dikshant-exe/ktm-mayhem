// s61: convert Quaternius Cars pack OBJ+MTL (CC0) -> GLB for the fleet.
// obj2gltf 3.x takes (objPath, options); mtllib resolves next to the obj.
import obj2gltf from 'obj2gltf';
import fs from 'node:fs';
const names = ['Cop', 'NormalCar1', 'NormalCar2', 'SportsCar', 'SportsCar2', 'SUV', 'Taxi'];
for (const n of names) {
  const glb = await obj2gltf(`/tmp/qcars_obj/${n}.obj`, { binary: true });
  const buf = Buffer.from(new Uint8Array(glb));
  fs.writeFileSync(`/tmp/qcars_glb/${n}.glb`, buf);
  console.log(n, buf.length, 'bytes');
}
