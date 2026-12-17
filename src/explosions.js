import * as THREE from 'three';

// Explosion pool: fireball point bursts + expanding shockwave ring + smoke.
// Used for vehicle wrecks. Reuses a soft round sprite like fireworks.

const fireTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  // Deep-orange ramp: the old white-hot 40% core + additive over a bright
  // noon street read as pale cream puffballs (s12 evidence). Only a small
  // white seed now; the body is fire.
  g.addColorStop(0, 'rgba(255,232,180,1)');
  g.addColorStop(0.22, 'rgba(255,150,40,1)');
  g.addColorStop(0.55, 'rgba(232,80,20,0.85)');
  g.addColorStop(1, 'rgba(160,40,10,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();

const smokeTex2 = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(40,40,44,0.85)');
  g.addColorStop(1, 'rgba(40,40,44,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();

class Fireball {
  constructor(scene, pos, scale = 1) {
    // 40 sprites at 2.2m world size stacked additively SATURATED to a
    // giant pale wash that filled the frame even at a legitimate 6-10m
    // viewing distance (the player who wrecks a car always stands that
    // close). Fewer, smaller sprites + a dimmer ramp keep the fireball
    // orange instead of milk-white.
    const n = 30;
    const positions = new Float32Array(n * 3);
    const velocities = [];
    for (let i = 0; i < n; i++) {
      const dir = new THREE.Vector3(
        Math.random() - 0.5, Math.random() * 0.9, Math.random() - 0.5
      ).normalize().multiplyScalar((3 + Math.random() * 7) * scale);
      velocities.push(dir);
      positions[i * 3] = pos.x;
      positions[i * 3 + 1] = pos.y + 0.6;
      positions[i * 3 + 2] = pos.z;
    }
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.mat = new THREE.PointsMaterial({
      size: 1.6 * scale, map: fireTex, transparent: true, depthWrite: false, opacity: 0.9,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    scene.add(this.points);
    // Hot core, NORMAL blending: additive fire is invisible against the
    // bright daytime street (s12 evidence — the blast showed as a faint
    // smoke wisp at noon while the same effect reads at night). A brief
    // opaque-flame core carries the read in daylight.
    const cn = 10;
    const cpos = new Float32Array(cn * 3);
    const cvel = [];
    for (let i = 0; i < cn; i++) {
      const dir = new THREE.Vector3(
        Math.random() - 0.5, Math.random() * 0.8 + 0.15, Math.random() - 0.5
      ).normalize().multiplyScalar((1 + Math.random() * 2.5) * scale);
      cvel.push(dir);
      cpos[i * 3] = pos.x;
      cpos[i * 3 + 1] = pos.y + 0.6;
      cpos[i * 3 + 2] = pos.z;
    }
    this.coreGeo = new THREE.BufferGeometry();
    this.coreGeo.setAttribute('position', new THREE.BufferAttribute(cpos, 3));
    this.coreMat = new THREE.PointsMaterial({
      size: 3.0 * scale, map: fireTex, transparent: true, depthWrite: false,
      blending: THREE.NormalBlending, opacity: 1,
    });
    this.core = new THREE.Points(this.coreGeo, this.coreMat);
    scene.add(this.core);
    this.velocities = velocities;
    this.coreVelocities = cvel;
    this.life = 0;
    this.maxLife = 0.9;
    this.scene = scene;
  }

  update(dt, billboard) {
    this.life += dt;
    const p = this.geo.attributes.position.array;
    for (let i = 0; i < this.velocities.length; i++) {
      p[i * 3] += this.velocities[i].x * dt;
      p[i * 3 + 1] += this.velocities[i].y * dt;
      p[i * 3 + 2] += this.velocities[i].z * dt;
      this.velocities[i].multiplyScalar(1 - 2.2 * dt);
    }
    this.geo.attributes.position.needsUpdate = true;
    this.mat.opacity = Math.max(0, 0.9 * (1 - this.life / this.maxLife));
    // NO billboard copy here: particle positions are ABSOLUTE world coords
    // while the Points object sits at the origin, so rotating the object by
    // the camera quaternion flung every particle across the map (the s12
    // noon blast showed only smoke — the fire rendered 40m away in the sky).
    // Point sprites face the camera by themselves.
    // core: fast fade — visible ~0.35s, then the additive fringe takes over
    const ck = Math.min(1, this.life / 0.35);
    this.coreMat.opacity = Math.max(0, 1 - ck);
    const cp = this.coreGeo.attributes.position.array;
    for (let i = 0; i < this.coreVelocities.length; i++) {
      cp[i * 3] += this.coreVelocities[i].x * dt;
      cp[i * 3 + 1] += this.coreVelocities[i].y * dt;
      cp[i * 3 + 2] += this.coreVelocities[i].z * dt;
    }
    this.coreGeo.attributes.position.needsUpdate = true;
    return this.life < this.maxLife;
  }

  dispose() {
    this.scene.remove(this.points, this.core);
    this.geo.dispose();
    this.mat.dispose();
    this.coreGeo.dispose();
    this.coreMat.dispose();
  }
}

class ShockRing {
  constructor(scene, pos) {
    // Tube radius 0.05: the mesh scales to ~10x over its life, and a fat
    // torus scaled 10x became a 5.6m-thick glowing donut that read as a
    // giant yellow pancake hovering over the whole intersection.
    this.mesh = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.05, 6, 32),
      new THREE.MeshBasicMaterial({ color: 0xffc060, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.set(pos.x, 0.5, pos.z);
    scene.add(this.mesh);
    this.life = 0;
    this.maxLife = 0.6;
    this.scene = scene;
  }

  update(dt) {
    this.life += dt;
    const k = this.life / this.maxLife;
    this.mesh.scale.set(1 + k * 9, 1 + k * 9, 1);
    this.mesh.material.opacity = 0.75 * (1 - k);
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
      new THREE.MeshBasicMaterial({ map: smokeTex2, transparent: true, depthWrite: false, opacity: 0.8 })
    );
    this.mesh.position.set(pos.x + (Math.random() - 0.5) * 1.5, 1.5 + Math.random(), pos.z + (Math.random() - 0.5) * 1.5);
    scene.add(this.mesh);
    this.billboard = billboard;
    this.life = 0;
    this.maxLife = 1.8 + Math.random();
    this.drift = new THREE.Vector3((Math.random() - 0.5) * 0.8, 1.6 + Math.random(), (Math.random() - 0.5) * 0.8);
    this.scene = scene;
  }

  update(dt) {
    this.life += dt;
    const k = this.life / this.maxLife;
    this.mesh.position.addScaledVector(this.drift, dt);
    this.mesh.scale.setScalar(1.5 + k * 3.5);
    this.mesh.material.opacity = 0.65 * (1 - k);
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
  }

  explode(pos, scale = 1) {
    this.active.push(new Fireball(this.scene, pos, scale));
    this.active.push(new ShockRing(this.scene, pos));
    for (let i = 0; i < 4; i++) this.active.push(new SmokePuff(this.scene, pos, () => cameraQuat));
  }

  update(dt, cameraQuaternion) {
    cameraQuat = cameraQuaternion;
    for (let i = this.active.length - 1; i >= 0; i--) {
      const e = this.active[i];
      const billboard = cameraQuaternion || new THREE.Quaternion();
      if (!e.update(dt, billboard)) {
        e.dispose();
        this.active.splice(i, 1);
      }
    }
  }
}
