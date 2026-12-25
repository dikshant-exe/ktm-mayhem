import * as THREE from 'three';

// Explosion pool. Layered so it reads at EVERY age and in BOTH lighting
// regimes (s31: the old 30-sprite additive puff was a faint orange halo at
// 160ms and nothing at all after — the core died at 0.35s, the smoke was
// dark-gray-on-bright-street):
//   0.00-0.55s  OPAQUE fireball core (normal blending — additive dies at noon)
//               + additive fire fringe + fast spark streaks + shock ring
//               + ground flash light
//   0.10-1.4s   tumbling debris chunks with gravity
//   0.3-3.0s    rising smoke, warm mid-gray (visible against a noon street
//               AND against a night sky), lit tint at night handled by the
//               flash while it lives

const fireTex = (() => {
  // Irregular puff: 3 offset radial lobes so the fireball doesn't read as a
  // perfect glowing circle (the "sticker halo" tell).
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const lobe = (x, y, r, stops) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    for (const [k, col] of stops) g.addColorStop(k, col);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  };
  const body = [
    [0, 'rgba(255,255,255,1)'],
    [0.35, 'rgba(255,255,255,0.8)'],
    [1, 'rgba(255,255,255,0)'],
  ];
  lobe(64, 64, 62, body);
  lobe(46, 50, 30, body);
  lobe(82, 74, 26, body);
  lobe(60, 84, 22, body);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();

const smokeTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const puff = (x, y, r, a) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    g.addColorStop(0.6, `rgba(255,255,255,${a * 0.5})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  };
  puff(64, 64, 60, 0.9);
  puff(44, 52, 34, 0.7);
  puff(86, 76, 30, 0.6);
  return new THREE.CanvasTexture(c);
})();

const debrisGeo = new THREE.BoxGeometry(1, 1, 1);
const debrisMat = new THREE.MeshStandardMaterial({
  color: 0x1d1d20, roughness: 0.9, metalness: 0.1,
});

class Fireball {
  constructor(scene, pos, scale = 1) {
    this.scene = scene;
    this.life = 0;

    // --- core: OPAQUE fire puffs, normal blending, vertexColors ---
    // Starts near-white hot, cools to orange via the color lerp in update().
    const cn = 14;
    const cpos = new Float32Array(cn * 3);
    const ccol = new Float32Array(cn * 3);
    this.coreVel = [];
    for (let i = 0; i < cn; i++) {
      const dir = new THREE.Vector3(
        Math.random() - 0.5, Math.random() * 0.8 + 0.1, Math.random() - 0.5
      ).normalize().multiplyScalar((0.8 + Math.random() * 2.2) * scale);
      this.coreVel.push(dir);
      cpos[i * 3] = pos.x;
      cpos[i * 3 + 1] = pos.y + 0.5;
      cpos[i * 3 + 2] = pos.z;
      ccol[i * 3] = 1; ccol[i * 3 + 1] = 0.93; ccol[i * 3 + 2] = 0.72;
    }
    this.coreGeo = new THREE.BufferGeometry();
    this.coreGeo.setAttribute('position', new THREE.BufferAttribute(cpos, 3));
    this.coreGeo.setAttribute('color', new THREE.BufferAttribute(ccol, 3));
    this.coreMat = new THREE.PointsMaterial({
      size: 3.2 * scale, map: fireTex, vertexColors: true, transparent: true,
      depthWrite: false, blending: THREE.NormalBlending, opacity: 1,
    });
    this.core = new THREE.Points(this.coreGeo, this.coreMat);
    this.core.frustumCulled = false;
    scene.add(this.core);

    // --- fringe: additive fire spray around the core ---
    const fn = 24;
    const fpos = new Float32Array(fn * 3);
    this.fireVel = [];
    for (let i = 0; i < fn; i++) {
      const dir = new THREE.Vector3(
        Math.random() - 0.5, Math.random() * 1.1, Math.random() - 0.5
      ).normalize().multiplyScalar((3 + Math.random() * 6.5) * scale);
      this.fireVel.push(dir);
      fpos[i * 3] = pos.x;
      fpos[i * 3 + 1] = pos.y + 0.6;
      fpos[i * 3 + 2] = pos.z;
    }
    this.fireGeo = new THREE.BufferGeometry();
    this.fireGeo.setAttribute('position', new THREE.BufferAttribute(fpos, 3));
    this.fireMat = new THREE.PointsMaterial({
      size: 2.0 * scale, map: fireTex, color: 0xff7a1e, transparent: true,
      depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85,
    });
    this.fire = new THREE.Points(this.fireGeo, this.fireMat);
    this.fire.frustumCulled = false;
    scene.add(this.fire);

    // --- sparks: bright fast points with streak trails ---
    const sn = 26;
    const spos = new Float32Array(sn * 3);
    this.sparkVel = [];
    for (let i = 0; i < sn; i++) {
      const dir = new THREE.Vector3(
        Math.random() - 0.5, Math.random() * 1.2 - 0.1, Math.random() - 0.5
      ).normalize().multiplyScalar((7 + Math.random() * 9) * scale);
      this.sparkVel.push(dir);
      spos[i * 3] = pos.x;
      spos[i * 3 + 1] = pos.y + 0.6;
      spos[i * 3 + 2] = pos.z;
    }
    this.sparkGeo = new THREE.BufferGeometry();
    this.sparkGeo.setAttribute('position', new THREE.BufferAttribute(spos, 3));
    this.sparkMat = new THREE.PointsMaterial({
      size: 0.24, map: fireTex, color: 0xffd27a, transparent: true,
      depthWrite: false, blending: THREE.AdditiveBlending, opacity: 1,
    });
    this.sparks = new THREE.Points(this.sparkGeo, this.sparkMat);
    this.sparks.frustumCulled = false;
    scene.add(this.sparks);
    this.sparkPrev = spos.slice();
    const segs = new Float32Array(sn * 6);
    this.trailGeo = new THREE.BufferGeometry();
    this.trailGeo.setAttribute('position', new THREE.BufferAttribute(segs, 3));
    this.trailMat = new THREE.LineBasicMaterial({
      color: 0xffb050, transparent: true, opacity: 0.8,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.trail = new THREE.LineSegments(this.trailGeo, this.trailMat);
    this.trail.frustumCulled = false;
    scene.add(this.trail);

    // --- debris: tumbling dark chunks ---
    this.debris = [];
    const dn = 8;
    for (let i = 0; i < dn; i++) {
      const m = new THREE.Mesh(debrisGeo, debrisMat);
      const s = 0.09 + Math.random() * 0.14;
      m.scale.set(s * (0.6 + Math.random()), s, s * (0.6 + Math.random()));
      m.position.set(pos.x, pos.y + 0.5, pos.z);
      scene.add(m);
      this.debris.push({
        m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 9, 4 + Math.random() * 5, (Math.random() - 0.5) * 9
        ).multiplyScalar(scale),
        spin: new THREE.Vector3(Math.random() * 12 - 6, Math.random() * 12 - 6, Math.random() * 12 - 6),
        bounced: false,
      });
    }

    // --- ground flash light ---
    this.light = new THREE.PointLight(0xffa050, 0, 42, 2);
    this.light.position.set(pos.x, pos.y + 1.4, pos.z);
    this.light.intensity = 260 * Math.min(1.4, scale);
    scene.add(this.light);

    this.pos = pos.clone();
    this.scale = scale;
    // Debris needs its own lifetime: chunks should litter the street for
    // seconds after the fire dies (s31: debris vanished WITH the fireball
    // at 0.95s — clean intersections after a car bomb). The fire/spark
    // stages fade on their own curves long before this ends.
    this.maxLife = 3.2;
  }

  update(dt) {
    this.life += dt;
    const t = this.life;

    // core: slow bloom outward, color cools white->yellow->orange, fades by
    // 0.55s (the additive fringe carries the tail)
    const ck = Math.min(1, t / 0.55);
    const cp = this.coreGeo.attributes.position.array;
    const cc = this.coreGeo.attributes.color.array;
    const cool = new THREE.Color(1, 0.93, 0.72).lerp(new THREE.Color(1, 0.45, 0.12), ck);
    for (let i = 0; i < this.coreVel.length; i++) {
      cp[i * 3] += this.coreVel[i].x * dt;
      cp[i * 3 + 1] += this.coreVel[i].y * dt;
      cp[i * 3 + 2] += this.coreVel[i].z * dt;
      cc[i * 3] = cool.r; cc[i * 3 + 1] = cool.g; cc[i * 3 + 2] = cool.b;
    }
    this.coreGeo.attributes.position.needsUpdate = true;
    this.coreGeo.attributes.color.needsUpdate = true;
    const grow = 1 + ck * 0.9;
    this.core.material.size = 3.2 * this.scale * grow;
    this.coreMat.opacity = 1 - Math.pow(ck, 1.6);

    // fringe: fast expand, heavy drag
    const fp = this.fireGeo.attributes.position.array;
    const fk = Math.min(1, t / 0.95);
    for (let i = 0; i < this.fireVel.length; i++) {
      const v = this.fireVel[i];
      fp[i * 3] += v.x * dt;
      fp[i * 3 + 1] += v.y * dt;
      fp[i * 3 + 2] += v.z * dt;
      v.multiplyScalar(1 - 2.6 * dt);
      v.y += 1.5 * dt; // fire climbs
    }
    this.fireGeo.attributes.position.needsUpdate = true;
    this.fireMat.opacity = 0.85 * (1 - fk);

    // sparks: gravity, streaks
    const sp = this.sparkGeo.attributes.position.array;
    const sk = Math.min(1, t / 0.8);
    for (let i = 0; i < this.sparkVel.length; i++) {
      const v = this.sparkVel[i];
      sp[i * 3] += v.x * dt;
      sp[i * 3 + 1] += v.y * dt;
      sp[i * 3 + 2] += v.z * dt;
      v.y -= 11 * dt;
    }
    this.sparkGeo.attributes.position.needsUpdate = true;
    const tp = this.trailGeo.attributes.position.array;
    for (let i = 0; i < this.sparkVel.length; i++) {
      tp[i * 6] = this.sparkPrev[i * 3];
      tp[i * 6 + 1] = this.sparkPrev[i * 3 + 1];
      tp[i * 6 + 2] = this.sparkPrev[i * 3 + 2];
      tp[i * 6 + 3] = sp[i * 3];
      tp[i * 6 + 4] = sp[i * 3 + 1];
      tp[i * 6 + 5] = sp[i * 3 + 2];
      this.sparkPrev[i * 3] = sp[i * 3];
      this.sparkPrev[i * 3 + 1] = sp[i * 3 + 1];
      this.sparkPrev[i * 3 + 2] = sp[i * 3 + 2];
    }
    this.trailGeo.attributes.position.needsUpdate = true;
    this.sparkMat.opacity = 1 - sk;
    this.trailMat.opacity = 0.8 * (1 - sk);

    // debris: gravity, one floor bounce, then rest where it landed
    for (const d of this.debris) {
      if (d.settled) continue;
      d.vel.y -= 16 * dt;
      d.m.position.addScaledVector(d.vel, dt);
      if (d.m.position.y < 0.1 && d.vel.y < 0) {
        if (!d.bounced) {
          d.vel.y = -d.vel.y * 0.35;
          d.vel.x *= 0.6; d.vel.z *= 0.6;
          d.bounced = true;
        } else { d.settled = true; d.vel.set(0, 0, 0); d.m.position.y = 0.08; }
      }
      d.m.rotation.x += d.spin.x * dt;
      d.m.rotation.y += d.spin.y * dt;
      d.m.rotation.z += d.spin.z * dt;
    }

    // flash: hot for 0.12s, gone by 0.45s
    const lk = Math.min(1, t / 0.45);
    this.light.intensity = 260 * Math.min(1.4, this.scale) * (1 - lk) * (1 - lk);

    return t < this.maxLife;
  }

  dispose() {
    this.scene.remove(this.core, this.fire, this.sparks, this.trail, this.light);
    for (const d of this.debris) this.scene.remove(d.m);
    this.coreGeo.dispose(); this.coreMat.dispose();
    this.fireGeo.dispose(); this.fireMat.dispose();
    this.sparkGeo.dispose(); this.sparkMat.dispose();
    this.trailGeo.dispose(); this.trailMat.dispose();
  }
}

class ShockRing {
  constructor(scene, pos, night = 0) {
    // RingGeometry (flat, ground-hugging) instead of a torus: a torus has
    // visible thickness that scales into a glowing donut; a flat ring stays
    // a crisp shock wave. DoubleSide so it reads from low cameras.
    // s58: a 14%-of-radius band at additive 0.9 still read as a fat glowing
    // white donut at noon at legit viewing distances (the s13 daylight-glow
    // class — markers got the nightFactor dial, this never did). Band is now
    // 6% of radius and the opacity is day-dialled; night keeps full flash.
    this.mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.94, 1, 40),
      new THREE.MeshBasicMaterial({
        color: 0xffc070, transparent: true, opacity: 0.9,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      })
    );
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.set(pos.x, 0.45, pos.z);
    scene.add(this.mesh);
    this.life = 0;
    this.maxLife = 0.55;
    this.night = night;
    this.scene = scene;
  }

  update(dt) {
    this.life += dt;
    const k = this.life / this.maxLife;
    const r = 1.4 + k * 9;
    this.mesh.scale.set(r, r, 1);
    this.mesh.material.opacity = (0.34 + this.night * 0.56) * (1 - k);
    return this.life < this.maxLife;
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

class SmokePuff {
  constructor(scene, pos, billboard) {
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: smokeTex, transparent: true, depthWrite: false, opacity: 0.8,
        // warm mid-gray: dark smoke vanished against a noon street (s31),
        // light smoke vanished against the night sky — this reads on both.
        // DoubleSide: the billboard only tracks the camera during update —
        // a camera that swings between frames (or a verification shot from
        // a fresh vantage) sees the quad's back face, and FrontSide culls
        // the whole puff (s31: mid-blast smoke invisible for exactly this).
        side: THREE.DoubleSide,
        color: 0x7a736c,
      })
    );
    this.mesh.position.set(
      pos.x + (Math.random() - 0.5) * 1.6,
      1.2 + Math.random() * 1.2,
      pos.z + (Math.random() - 0.5) * 1.6
    );
    scene.add(this.mesh);
    this.billboard = billboard;
    this.life = 0;
    this.maxLife = 2.6 + Math.random() * 0.8;
    this.drift = new THREE.Vector3(
      (Math.random() - 0.5) * 1.0, 2.0 + Math.random() * 1.2, (Math.random() - 0.5) * 1.0
    );
    this.grow = 2.6 + Math.random() * 1.6;
    this.scene = scene;
  }

  update(dt) {
    this.life += dt;
    const k = this.life / this.maxLife;
    this.mesh.position.addScaledVector(this.drift, dt);
    this.mesh.scale.setScalar(1.6 + k * this.grow);
    // fade in fast (spawn behind the fireball), then out slowly
    this.mesh.material.opacity = 0.8 * Math.min(1, this.life / 0.25) * (1 - k);
    this.mesh.quaternion.copy(this.billboard());
    return this.life < this.maxLife;
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

let cameraQuat = null;

export class ExplosionPool {
  constructor(scene) {
    this.scene = scene;
    this.active = [];
    this.nightFactor = 0; // set from main.js — day-dials the shock ring
  }

  explode(pos, scale = 1) {
    this.active.push(new Fireball(this.scene, pos, scale));
    this.active.push(new ShockRing(this.scene, pos, this.nightFactor));
    for (let i = 0; i < 5; i++) this.active.push(new SmokePuff(this.scene, pos, () => cameraQuat));
  }

  update(dt, cameraQuaternion) {
    cameraQuat = cameraQuaternion;
    const billboard = cameraQuaternion || new THREE.Quaternion();
    for (let i = this.active.length - 1; i >= 0; i--) {
      const e = this.active[i];
      if (!e.update(dt, billboard)) {
        e.dispose();
        this.active.splice(i, 1);
      }
    }
  }
}
