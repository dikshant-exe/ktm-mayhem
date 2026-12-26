import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';

// Baa's chai stall: stop next to it for a moment to take a chai break.
// Refreshes your drift combo and pays a small bonus.
// An open-front street tea stall — corrugated tin roof on wooden posts,
// plank back and sides, counter with a glass pastry case, kettle on a
// gas stove, shelves of jars, a bench of tumblers, red LPG cylinder,
// hand-painted signboard and a string of bulbs. All original procedural
// geometry, merged into a few draw calls.

function makePlankTexture(base, gap) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) {
    // plank shading + grain
    ctx.fillStyle = `rgba(0,0,0,${0.10 + Math.random() * 0.12})`;
    ctx.fillRect(0, y + 13, 128, 3);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`;
      ctx.fillRect(Math.random() * 128, y + 2 + Math.random() * 10, 20 + Math.random() * 40, 1.5);
    }
  }
  const t = new THREE.CanvasTexture(c);
  // s71: without an explicit colorSpace the canvas is sampled as LINEAR
  // data, so the #7a5230 brown albedo rendered ~2.6x too bright — the pasal
  // read as bleached cream plywood from the square (s70g carry).
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  void gap;
  return t;
}

function makeTinTexture(base) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 128, 128);
  // corrugation: soft ridge highlight + hard shadow valley per rib
  for (let x = 0; x < 128; x += 16) {
    const g = ctx.createLinearGradient(x, 0, x + 16, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.05)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.16)');
    g.addColorStop(0.62, 'rgba(0,0,0,0.3)');
    g.addColorStop(1, 'rgba(0,0,0,0.08)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 16, 128);
  }
  // rust streaks + grime so the sheet doesn't read galvanised-new
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = `rgba(140,80,40,${0.12 + Math.random() * 0.2})`;
    ctx.fillRect(Math.random() * 128, Math.random() * 100, 2 + Math.random() * 4, 10 + Math.random() * 26);
  }
  for (let i = 0; i < 500; i++) {
    ctx.fillStyle = `rgba(60,58,52,${Math.random() * 0.14})`;
    ctx.fillRect(Math.random() * 128, Math.random() * 128, 1.4, 1.4);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 1.5);
  return t;
}

function makeSignTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#14532b';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#f4c430';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 56);
  ctx.fillStyle = '#fff7e0';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText("BAA'S CHIYA PASAL", 128, 30);
  ctx.font = 'bold 16px sans-serif';
  ctx.fillStyle = '#f4c430';
  ctx.fillText('MILK TEA · KHAAJA · PUFF', 128, 52);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export class ChaiStop {
  constructor(scene, obstacles, pos) {
    this.pos = pos.clone();
    this.dwell = 0;
    this.cooldown = 0;
    this.onChai = null; // () => void

    const g = new THREE.Group();
    g.position.copy(pos);
    // Open front (+Z local) faces the plaza centre to the south-east
    g.rotation.y = 3 * Math.PI / 4;

    // ---- shared materials ----
    const woodMat = new THREE.MeshStandardMaterial({ map: makePlankTexture('#7a5230'), roughness: 0.9 });
    const wood2Mat = new THREE.MeshStandardMaterial({ map: makePlankTexture('#96683c'), roughness: 0.9 });
    // Low metalness: 0.35 under ACES + bloom blew the roof out to a blank
    // white slab in full sun (s14n) — corrugated tin is dull, painted-over
    // metal here, not galvanised mirror.
    const tinMat = new THREE.MeshStandardMaterial({ map: makeTinTexture('#6d7278'), roughness: 0.78, metalness: 0.1 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x3a3f45, roughness: 0.8 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xc9ced4, roughness: 0.35, metalness: 0.7 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0xa8ccd4, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.3 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xc23b22, roughness: 0.7 });

    // ---- merged static geometry per material ----
    const parts = new Map(); // mat -> geometries
    const add = (mat, geo, x, y, z, ry = 0, rx = 0) => {
      geo.rotateX(rx);
      geo.rotateY(ry);
      geo.translate(x, y, z);
      if (!parts.has(mat)) parts.set(mat, []);
      parts.get(mat).push(geo.toNonIndexed());
    };

    // Posts: two tall front, two shorter back
    const W = 3.6, D = 2.4, POST = 0.12;
    for (const [px, pz, ph] of [[-W / 2 + 0.1, D / 2 - 0.1, 2.5], [W / 2 - 0.1, D / 2 - 0.1, 2.5], [-W / 2 + 0.1, -D / 2 + 0.1, 2.3], [W / 2 - 0.1, -D / 2 + 0.1, 2.3]]) {
      add(woodMat, new THREE.BoxGeometry(POST, ph, POST), px, ph / 2, pz);
    }
    // Corrugated tin roof, sloping down toward the street
    add(tinMat, new THREE.BoxGeometry(W + 0.5, 0.06, D + 0.7), 0, 2.62, 0, 0, -0.16);
    // Back wall planks + one side wall
    add(woodMat, new THREE.BoxGeometry(W, 2.1, 0.08), 0, 1.05, -D / 2 + 0.02);
    add(woodMat, new THREE.BoxGeometry(0.08, 2.1, D), -W / 2 + 0.02, 1.05, 0);
    // s24: from the temple square the pasal presented TWO blank pale plank
    // slabs (back + blind side) — a giant unbroken crate dominating the
    // story-giver view. Real shack backs are patched, holed and cluttered.
    const weatherMat = new THREE.MeshStandardMaterial({ map: makePlankTexture('#55402a'), roughness: 0.95 });
    // Exterior faces: back slab spans z -1.22..-1.14 (EXTERIOR = -1.22), the
    // single side slab spans x -1.82..-1.74 (EXTERIOR = -1.82). The +X side
    // is OPEN (bench side) — it gets a roll-up canvas half-wall below.
    // First dressing pass landed on the interior faces (buried / floating).
    const BKF = -D / 2 - 0.03;   // back exterior face - 3cm proud
    const SXF = -W / 2 - 0.03;   // -X exterior face - 3cm proud
    // Back door: pale jamb/header FRAME around a recessed dark leaf. The old
    // solid frame box sat proud of the leaf and occluded it completely —
    // the "door" rendered as one blank pale plank rectangle (s71).
    {
      const jx = 0.95, fw = 0.86, fh = 1.72, jw = 0.08, jd = 0.06;
      const fz = BKF - jd / 2; // frame front 3cm proud of the wall, like before
      // two jambs + header leave a 0.70 x 1.58 opening
      add(wood2Mat, new THREE.BoxGeometry(jw, fh, jd), jx - fw / 2 + jw / 2, fh / 2, fz);
      add(wood2Mat, new THREE.BoxGeometry(jw, fh, jd), jx + fw / 2 - jw / 2, fh / 2, fz);
      add(wood2Mat, new THREE.BoxGeometry(fw - 2 * jw, fh - 1.58, jd), jx, 1.58 + (fh - 1.58) / 2, fz);
      // dark leaf recessed 4cm behind the frame front, just proud of the wall
      add(darkMat, new THREE.BoxGeometry(0.72, 1.6, 0.04), jx, 0.8, BKF + 0.02);
      // steel handle bar + pale lintel above the opening
      add(steelMat, new THREE.CylinderGeometry(0.018, 0.018, 0.28, 6), jx + 0.24, 1.02, BKF - 0.02, 0, Math.PI / 2);
      add(wood2Mat, new THREE.BoxGeometry(0.8, 0.07, 0.05), jx, 1.62, BKF - 0.015);
    }
    // Small back window (dark glass, pale lintel + sill)
    add(wood2Mat, new THREE.BoxGeometry(0.78, 0.06, 0.03), -0.85, 1.62, BKF);
    add(wood2Mat, new THREE.BoxGeometry(0.78, 0.06, 0.03), -0.85, 1.05, BKF);
    add(darkMat, new THREE.BoxGeometry(0.7, 0.5, 0.03), -0.85, 1.33, BKF + 0.005);
    // Repairs: mismatched darker plank patches — back exterior, back interior
    // (seen through the open front), -X side exterior
    add(weatherMat, new THREE.BoxGeometry(0.62, 0.5, 0.025), -1.35, 0.62, BKF + 0.01);
    add(weatherMat, new THREE.BoxGeometry(0.5, 0.85, 0.025), 1.9, 1.15, BKF + 0.01);
    add(weatherMat, new THREE.BoxGeometry(0.55, 0.72, 0.025), -0.4, 1.35, -D / 2 + 0.09);
    add(weatherMat, new THREE.BoxGeometry(0.55, 1.1, 0.025), SXF, 0.72, 0.55, Math.PI / 2);
    add(weatherMat, new THREE.BoxGeometry(0.5, 0.62, 0.025), SXF, 1.5, -0.5, Math.PI / 2);
    // Vent hole: dark circle punched high on the side wall (smoke escape)
    add(darkMat, new THREE.CylinderGeometry(0.11, 0.11, 0.07, 10), SXF, 1.85, 0.2, Math.PI / 2, Math.PI / 2);
    // +X OPEN side: rolled-up canvas half-wall (roll-down tarpaulin, half
    // lowered) — closes the "open box" read from the square, carries the mural
    add(darkMat, new THREE.BoxGeometry(0.04, 1.05, D - 0.3), W / 2 - 0.12, 0.52, 0.1);
    add(weatherMat, new THREE.CylinderGeometry(0.09, 0.09, D - 0.35, 8), W / 2 - 0.12, 1.12, 0.1, 0, Math.PI / 2);
    // Clutter against the back: gas-crate stack + a sack
    add(wood2Mat, new THREE.BoxGeometry(0.55, 0.4, 0.45), -1.55, 0.2, -D / 2 - 0.28);
    add(wood2Mat, new THREE.BoxGeometry(0.5, 0.35, 0.4), -1.53, 0.57, -D / 2 - 0.26);
    add(redMat, new THREE.CylinderGeometry(0.16, 0.16, 0.55, 10), 1.62, 0.28, -D / 2 - 0.22);
    // Rust blotches over the tin (breaks the even corrugation field)
    add(weatherMat, new THREE.BoxGeometry(0.9, 0.02, 0.5), -1.1, 2.66, -0.2, 0, -0.16);
    add(weatherMat, new THREE.BoxGeometry(0.7, 0.02, 0.55), 0.9, 2.64, 0.35, 0, -0.16);
    // Counter across the front: plank face + worktop
    add(wood2Mat, new THREE.BoxGeometry(W, 0.95, 0.6), 0, 0.48, D / 2 - 0.35);
    add(steelMat, new THREE.BoxGeometry(W + 0.1, 0.05, 0.7), 0, 0.98, D / 2 - 0.35);
    // Back shelf with a rail of glasses
    add(wood2Mat, new THREE.BoxGeometry(W - 0.4, 0.05, 0.35), 0, 1.5, -D / 2 + 0.3);
    add(wood2Mat, new THREE.BoxGeometry(W - 0.4, 0.05, 0.35), 0, 1.95, -D / 2 + 0.3);
    for (let i = 0; i < 5; i++) {
      add(glassMat, new THREE.CylinderGeometry(0.055, 0.045, 0.16, 8), -1.2 + i * 0.6, 2.06, -D / 2 + 0.3);
      add(glassMat, new THREE.CylinderGeometry(0.07, 0.06, 0.2, 8), -1.0 + i * 0.5, 1.6, -D / 2 + 0.3);
    }
    // Glass pastry case on the counter (biscuits + raski inside).
    // s72: the old one-box build had the glass AND the biscuits fully
    // embedded inside the solid steel box (same centre) — head-on it read
    // as a blank grey slab (s72_case_close). Now: steel tray + back + lid
    // around a glass display volume the biscuits actually sit inside.
    add(steelMat, new THREE.BoxGeometry(1.14, 0.08, 0.54), 1.0, 1.04, D / 2 - 0.35);
    add(steelMat, new THREE.BoxGeometry(1.14, 0.44, 0.05), 1.0, 1.30, D / 2 - 0.57);
    add(steelMat, new THREE.BoxGeometry(1.14, 0.06, 0.54), 1.0, 1.55, D / 2 - 0.35);
    add(glassMat, new THREE.BoxGeometry(1.06, 0.42, 0.44), 1.0, 1.31, D / 2 - 0.35);
    for (let i = 0; i < 4; i++) {
      add(new THREE.MeshStandardMaterial({ color: 0xd9a05b, roughness: 0.8 }),
        new THREE.BoxGeometry(0.16, 0.1, 0.16), 0.6 + i * 0.22, 1.13, D / 2 - 0.29);
      add(new THREE.MeshStandardMaterial({ color: 0x8c5a33, roughness: 0.85 }),
        new THREE.BoxGeometry(0.16, 0.1, 0.16), 0.7 + i * 0.22, 1.24, D / 2 - 0.39);
    }
    // Gas stove box + kettle + handle + big spoons
    add(darkMat, new THREE.BoxGeometry(0.7, 0.18, 0.5), -0.9, 1.09, D / 2 - 0.35);
    const kettle = new THREE.Group();
    const kettleBody = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), steelMat);
    kettleBody.scale.set(1, 0.8, 1);
    kettleBody.castShadow = true;
    kettle.add(kettleBody);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.3, 8), steelMat);
    spout.position.set(0.22, 0.12, 0);
    spout.rotation.z = -0.9;
    kettle.add(spout);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 6, 12, Math.PI), darkMat);
    handle.position.set(-0.18, 0.1, 0);
    handle.rotation.z = Math.PI / 2;
    kettle.add(handle);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.05, 10), steelMat);
    lid.position.y = 0.19;
    kettle.add(lid);
    kettle.position.set(-0.9, 1.32, D / 2 - 0.35);
    g.add(kettle);
    // Red LPG cylinder at the side
    add(redMat, new THREE.CylinderGeometry(0.18, 0.18, 0.6, 12), W / 2 - 0.35, 0.32, -D / 2 + 0.4);
    add(redMat, new THREE.CylinderGeometry(0.05, 0.05, 0.12, 8), W / 2 - 0.35, 0.68, -D / 2 + 0.4);
    // Bench along the other side with tumblers
    add(woodMat, new THREE.BoxGeometry(0.5, 0.1, 1.6), -W / 2 + 0.4, 0.42, 0.2);
    for (const [bx, bz] of [[-W / 2 + 0.4, -0.4], [-W / 2 + 0.4, 0.2], [-W / 2 + 0.4, 0.8]]) {
      add(woodMat, new THREE.BoxGeometry(0.44, 0.36, 0.08), bx, 0.18, bz);
    }
    for (let i = 0; i < 3; i++) {
      add(glassMat, new THREE.CylinderGeometry(0.05, 0.04, 0.14, 8), -W / 2 + 0.4 + (i - 1) * 0.12, 0.55, 0.2 + (i - 1) * 0.35);
    }
    // Crate of empty glasses under the counter
    add(wood2Mat, new THREE.BoxGeometry(0.6, 0.35, 0.45), 0.4, 0.2, D / 2 - 0.9);

    // Signboard above the front roof line (faces the street, local +Z)
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.7), new THREE.MeshBasicMaterial({ map: makeSignTexture() }));
    sign.position.set(0, 2.95, D / 2 + 0.3);
    g.add(sign);
    // s24: faded painted mural ad on the blind side wall — the second big
    // blank slab seen from the square. Sun-bleached paint on planks.
    {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 128;
      const x = c.getContext('2d');
      x.fillStyle = 'rgba(214, 202, 178, 1)'; // whitewash ground
      x.fillRect(0, 0, 256, 128);
      x.globalAlpha = 0.55;
      x.fillStyle = '#a3372c';
      x.font = 'bold 34px sans-serif';
      x.textAlign = 'center';
      x.fillText('GHAR GHAR', 128, 58);
      x.font = 'bold 24px sans-serif';
      x.fillStyle = '#2f5d3a';
      x.fillText('MASALA ACHAR', 128, 92);
      x.globalAlpha = 0.3;
      for (let i = 0; i < 60; i++) { // plank grime through the paint
        x.fillStyle = Math.random() > 0.5 ? '#241c12' : '#6b5a3e';
        x.fillRect(Math.random() * 256, Math.random() * 128, 2 + Math.random() * 5, 1.5);
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      const ad = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.7),
        new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, transparent: true, opacity: 0.9 }));
      // Painted on the +X roll-up canvas half-wall (faces the street SW)
      ad.rotation.y = Math.PI / 2;
      ad.position.set(W / 2 - 0.095, 0.52, 0.1);
      g.add(ad);
    }
    const signBack = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.7, 0.08), woodMat);
    signBack.position.set(0, 2.95, D / 2 + 0.22);
    g.add(signBack);
    // s71: from the square you see the board's BACK — a blank pale slab on
    // posts. Cross-battens make it read as built boardwork, not plywood.
    {
      const batGeos = [];
      for (const [bx, by] of [[-1.05, 0.22], [1.05, 0.22], [0, -0.22]]) {
        batGeos.push(new THREE.BoxGeometry(0.16, 0.7, 0.03).translate(bx, by, -0.055));
        if (by > 0) batGeos.push(new THREE.BoxGeometry(2.6, 0.14, 0.03).translate(0, by - 0.28, -0.055));
      }
      const battens = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(batGeos), weatherMat);
      signBack.add(battens);
    }

    // String of bulbs under the front roof edge (merged into one mesh)
    this.bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd68c });
    this.bulbMat.userData.base = 0xffd68c;
    {
      const bulbGeos = [];
      for (let b = 0; b < 6; b++) {
        bulbGeos.push(new THREE.SphereGeometry(0.045, 6, 5).translate(
          -W / 2 + 0.3 + b * ((W - 0.6) / 5), 2.42, D / 2 + 0.22));
      }
      g.add(new THREE.Mesh(BufferGeometryUtils.mergeGeometries(bulbGeos), this.bulbMat));
    }

    // Steam puffs above the kettle spout
    this.steam = [];
    for (let i = 0; i < 3; i++) {
      const p = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 6, 5),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false })
      );
      g.add(p);
      this.steam.push(p);
    }

    // Merge all static parts into one mesh per material
    for (const [mat, geos] of parts) {
      const mesh = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(geos), mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);
    }

    this.group = g;
    scene.add(g);
    // Group-local kettle spout position for the steam puffs (puffs are
    // children of the group, so they must stay in local space)
    this.kettleLocal = new THREE.Vector3(-0.72, 1.45, D / 2 - 0.35);
    obstacles.push({ x: pos.x, z: pos.z, hw: 2.1, hz: 1.6 });
    this.sign = sign;
  }

  update(dt, playerPos, scooter, time) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    // Steam animation from the kettle spout
    const kp = this.kettleLocal;
    this.steam.forEach((p, i) => {
      const k = (time * 0.5 + i / 3) % 1;
      p.position.set(kp.x + 0.18 + Math.sin(time * 2 + i) * 0.05, kp.y + 0.1 + k * 1.1, kp.z);
      p.material.opacity = 0.45 * (1 - k);
      p.scale.setScalar(0.7 + k * 1.6);
    });
    // (Bulb material is unlit — reads as glowing in shade and after dark.)

    const near = Math.hypot(playerPos.x - this.pos.x, playerPos.z - this.pos.z) < 7;
    if (near && scooter.speed < 0.8 && this.cooldown <= 0) {
      this.dwell += dt;
      if (this.dwell >= 1.5) {
        this.dwell = 0;
        this.cooldown = 25;
        if (this.onChai) this.onChai();
      }
    } else {
      this.dwell = Math.max(0, this.dwell - dt);
    }
  }
}
