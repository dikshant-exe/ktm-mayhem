import * as THREE from 'three';

// Cartoon scooter + rider. Returns group with named parts for animation.
export function buildScooter() {
  const group = new THREE.Group();

  const paint = new THREE.MeshToonMaterial({ color: 0xff6b35 });
  const dark = new THREE.MeshToonMaterial({ color: 0x2a2a35 });
  const chrome = new THREE.MeshToonMaterial({ color: 0xcfd6e0 });
  const skin = new THREE.MeshToonMaterial({ color: 0xd99a6c });
  const shirt = new THREE.MeshToonMaterial({ color: 0x4dabf7 });
  const seatMat = new THREE.MeshToonMaterial({ color: 0x3a2a20 });

  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    group.add(m);
    return m;
  };

  // Body / floorboard
  add(new THREE.BoxGeometry(0.5, 0.35, 1.5), paint, 0, 0.55, 0);
  add(new THREE.BoxGeometry(0.55, 0.25, 0.7), paint, 0, 0.78, 0.55); // front leg shield
  // Rear cowl
  add(new THREE.BoxGeometry(0.55, 0.4, 0.6), paint, 0, 0.85, -0.45);
  // Seat
  add(new THREE.BoxGeometry(0.5, 0.14, 0.85), seatMat, 0, 1.08, -0.35);
  // Delivery box on back
  const box = add(new THREE.BoxGeometry(0.7, 0.6, 0.6), new THREE.MeshToonMaterial({ color: 0xffd94d }), 0, 1.35, -0.55);
  add(new THREE.BoxGeometry(0.72, 0.12, 0.62), dark, 0, 1.62, -0.55); // lid

  // Headlight
  const headlight = add(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshToonMaterial({ color: 0xfff3b0, emissive: 0xffc94d, emissiveIntensity: 0.4 }), 0, 0.95, 0.98);
  headlight.scale.set(1, 1, 0.5);

  // Handlebar steering column
  const steerCol = new THREE.Group();
  steerCol.position.set(0, 0.9, 0.6);
  group.add(steerCol);
  const colMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 8), chrome);
  colMesh.rotation.x = 0.5;
  steerCol.add(colMesh);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.07, 0.07), dark);
  bar.position.y = 0.28;
  steerCol.add(bar);
  for (const sx of [-0.42, 0.42]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 8), seatMat);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(sx, 0.28, 0);
    steerCol.add(grip);
  }

  // Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.16, 14);
  const wheelFront = new THREE.Group();
  wheelFront.position.set(0, 0.32, 0.85);
  const wf = new THREE.Mesh(wheelGeo, dark);
  wf.rotation.z = Math.PI / 2;
  wheelFront.add(wf);
  const hubF = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.18, 10), chrome);
  hubF.rotation.z = Math.PI / 2;
  wheelFront.add(hubF);
  group.add(wheelFront);

  const wheelRear = new THREE.Group();
  wheelRear.position.set(0, 0.32, -0.75);
  const wr = new THREE.Mesh(wheelGeo, dark);
  wr.rotation.z = Math.PI / 2;
  wheelRear.add(wr);
  const hubR = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.18, 10), chrome);
  hubR.rotation.z = Math.PI / 2;
  wheelRear.add(hubR);
  group.add(wheelRear);

  // Rider (simple cartoon)
  const rider = new THREE.Group();
  rider.position.set(0, 1.05, -0.3);
  group.add(rider);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.4, 4, 8), shirt);
  torso.position.y = 0.42;
  torso.rotation.x = 0.25;
  rider.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), skin);
  head.position.set(0, 0.95, 0.06);
  rider.add(head);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), new THREE.MeshToonMaterial({ color: 0xe63946 }));
  helmet.position.set(0, 0.98, 0.06);
  rider.add(helmet);
  for (const sx of [-0.24, 0.24]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.4, 4, 6), shirt);
    arm.position.set(sx, 0.55, 0.42);
    arm.rotation.x = 1.0;
    rider.add(arm);
  }
  for (const sx of [-0.18, 0.18]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.35, 4, 6), dark);
    leg.position.set(sx, 0.18, 0.1);
    leg.rotation.x = -0.9;
    rider.add(leg);
  }

  return { group, wheelFront, wheelRear, steerCol, headlight, deliveryBox: box };
}
