import * as THREE from 'three';

// Soft round sprite for particles (plain square points look bad).
const dotTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.6)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();

// Fireworks chaos mode: launches rockets around the player that burst into
// particle explosions. Each burst scores chaos points and scares traffic/cows.

const COLORS = [0xff5252, 0xffd740, 0x69f0ae, 0x40c4ff, 0xe040fb, 0xff9e80];

class Burst {
  constructor(scene, pos, color) {
    const n = 60;
    this.pos = pos.clone();
    this.n = n;
    this.vels = [];
    const positions = new Float32Array(n * 3);
    const colors = new Float32Array(n * 3);
    const base = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      const dir = new THREE.Vector3(
        Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5
      ).normalize().multiplyScalar(4 + Math.random() * 6);
      // Round-ish shell bias
      dir.y += 2;
      this.vels.push(dir);
      positions[i * 3] = pos.x;
      positions[i * 3 + 1] = pos.y;
      positions[i * 3 + 2] = pos.z;
      const c = base.clone().offsetHSL((Math.random() - 0.5) * 0.08, 0, (Math.random() - 0.5) * 0.2);
      colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
    }
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.mat = new THREE.PointsMaterial({
      size: 1.4, vertexColors: true, transparent: true, opacity: 1,
      map: dotTex, depthWrite: false, sizeAttenuation: true,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    scene.add(this.points);
    // Streak trails: one line segment per particle, prev frame pos -> current
    // pos, additive over the night sky. Soft orbs alone read as floating
    // dots up close (s11 carry-forward); the motion streak sells "firework".
    this.prev = positions.slice();
    const segs = new Float32Array(n * 6);
    const segCols = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) {
      const c = [colors[i * 3], colors[i * 3 + 1], colors[i * 3 + 2]];
      segCols.set(c, i * 6);
      segCols.set(c, i * 6 + 3);
    }
    this.trailGeo = new THREE.BufferGeometry();
    this.trailGeo.setAttribute('position', new THREE.BufferAttribute(segs, 3));
    this.trailGeo.setAttribute('color', new THREE.BufferAttribute(segCols, 3));
    this.trailMat = new THREE.LineBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.trail = new THREE.LineSegments(this.trailGeo, this.trailMat);
    this.trail.frustumCulled = false;
    scene.add(this.trail);
    this.life = 0;
    this.maxLife = 2.1;
  }

  update(dt) {
    this.life += dt;
    const p = this.geo.attributes.position.array;
    for (let i = 0; i < this.vels.length; i++) {
      const v = this.vels[i];
      p[i * 3] += v.x * dt;
      p[i * 3 + 1] += v.y * dt;
      p[i * 3 + 2] += v.z * dt;
      v.y -= 5 * dt;            // gravity
      v.multiplyScalar(1 - 1.1 * dt); // drag
    }
    this.geo.attributes.position.needsUpdate = true;
    this.mat.opacity = Math.max(0, 1 - this.life / this.maxLife);
    // trails: seg = prev->cur, then roll prev forward
    const tp = this.trailGeo.attributes.position.array;
    for (let i = 0; i < this.n; i++) {
      tp[i * 6] = this.prev[i * 3];
      tp[i * 6 + 1] = this.prev[i * 3 + 1];
      tp[i * 6 + 2] = this.prev[i * 3 + 2];
      tp[i * 6 + 3] = p[i * 3];
      tp[i * 6 + 4] = p[i * 3 + 1];
      tp[i * 6 + 5] = p[i * 3 + 2];
      this.prev[i * 3] = p[i * 3];
      this.prev[i * 3 + 1] = p[i * 3 + 1];
      this.prev[i * 3 + 2] = p[i * 3 + 2];
    }
    this.trailGeo.attributes.position.needsUpdate = true;
    this.trailMat.opacity = 0.55 * this.mat.opacity;
    return this.life < this.maxLife;
  }

  dispose(scene) {
    scene.remove(this.points, this.trail);
    this.geo.dispose();
    this.mat.dispose();
    this.trailGeo.dispose();
    this.trailMat.dispose();
  }
}

class Rocket {
  constructor(scene, from) {
    this.vel = new THREE.Vector3((Math.random() - 0.5) * 3, 13 + Math.random() * 5, (Math.random() - 0.5) * 3);
    this.pos = from.clone();
    this.prev = from.clone();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0]), 3));
    this.geo = geo;
    this.mat = new THREE.PointsMaterial({
      color: 0xfff176, size: 1.1, transparent: true, opacity: 1,
      map: dotTex, depthWrite: false,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.position.copy(from);
    scene.add(this.points);
    // ascending spark streak (prev frame -> current)
    const segs = new Float32Array(6).fill(0);
    this.trailGeo = new THREE.BufferGeometry();
    this.trailGeo.setAttribute('position', new THREE.BufferAttribute(segs, 3));
    this.trailMat = new THREE.LineBasicMaterial({
      color: 0xfff176, transparent: true, opacity: 0.5,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.trail = new THREE.LineSegments(this.trailGeo, this.trailMat);
    this.trail.frustumCulled = false;
    scene.add(this.trail);
    this.scene = scene;
    this.life = 0;
    this.fuse = 0.75 + Math.random() * 0.4;
  }

  update(dt) {
    this.life += dt;
    this.vel.y -= 9 * dt;
    this.pos.addScaledVector(this.vel, dt);
    this.points.position.copy(this.pos);
    const tp = this.trailGeo.attributes.position.array;
    tp[0] = this.prev.x; tp[1] = this.prev.y; tp[2] = this.prev.z;
    tp[3] = this.pos.x; tp[4] = this.pos.y; tp[5] = this.pos.z;
    this.trailGeo.attributes.position.needsUpdate = true;
    this.prev.copy(this.pos);
    return this.life < this.fuse;
  }

  dispose() {
    this.scene.remove(this.points, this.trail);
    this.geo.dispose();
    this.mat.dispose();
    this.trailGeo.dispose();
    this.trailMat.dispose();
  }
}

export class Fireworks {
  constructor(scene) {
    this.scene = scene;
    this.rockets = [];
    this.bursts = [];
    this.chaosTimer = 0;   // >0 while chaos mode runs
    this.launchTimer = 0;
    this.onExplode = null; // (pos, isChaos)
    this.onChaosEnd = null;
  }

  get chaosActive() { return this.chaosTimer > 0; }

  // One celebratory burst near pos (used by missions/deliveries too)
  celebrate(pos) {
    this._launchAt(pos.clone().add(new THREE.Vector3(0, 1, 0)));
  }

  startChaos(duration = 12) {
    this.chaosTimer = Math.max(this.chaosTimer, duration);
    this.launchTimer = 0;
  }

  _launchAt(from) {
    this.rockets.push(new Rocket(this.scene, from));
  }

  update(dt, playerPos, scare = null, fwd = null) {
    // Chaos mode cadence
    if (this.chaosTimer > 0) {
      this.chaosTimer -= dt;
      this.launchTimer -= dt;
      if (this.launchTimer <= 0) {
        this.launchTimer = 0.35 + Math.random() * 0.3;
        // Launch AHEAD of travel: bursts pop at 10-13m altitude, and rockets
        // that launch at the player's feet burst OUTSIDE the chase camera's
        // frustum (score ticked, nothing visible — s11 fireworks probe).
        let off;
        if (fwd) {
          const side = (Math.random() - 0.5) * 12;
          off = new THREE.Vector3(fwd.x * 17 - fwd.z * side, 0, fwd.z * 17 + fwd.x * side);
        } else {
          off = new THREE.Vector3((Math.random() - 0.5) * 11, 0, (Math.random() - 0.5) * 11);
        }
        this._launchAt(playerPos.clone().add(off));
      }
      if (this.chaosTimer <= 0 && this.onChaosEnd) this.onChaosEnd();
    }

    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      if (!r.update(dt)) {
        const pos = r.pos.clone();
        r.dispose();
        this.rockets.splice(i, 1);
        const color = COLORS[Math.floor(Math.random() * COLORS.length)];
        this.bursts.push(new Burst(this.scene, pos, color));
        if (this.onExplode) this.onExplode(pos, this.chaosTimer > 0);
        // Scare nearby agents
        if (scare) scare(pos, 22);
      }
    }
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      if (!this.bursts[i].update(dt)) {
        this.bursts[i].dispose(this.scene);
        this.bursts.splice(i, 1);
      }
    }
  }
}
