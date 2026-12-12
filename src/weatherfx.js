import * as THREE from 'three';

// Weather polish on top of the Monsoon rain system:
//  - puddle sheen: reflective puddles that bloom on the roads when it rains
//    (phong specular catches the sun/headlights), roads darken when wet
//  - fog banks: soft drifting mist sprites hugging the ground
//  - morning mist after monsoon nights + rain splash rings on the tarmac

const PUDDLES = 64;
const FOG_BANKS = 12;
const SPLASHES = 26;

function softCircleTexture(size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.05, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.42)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

function puddleShapeTexture(seed = 1) {
  // Irregular blobby puddle silhouette, drawn to an alpha map
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  const lobes = 5 + Math.floor(seed * 3);
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const r =
      34 *
      (0.72 +
        0.28 *
          (Math.sin(a * lobes + seed * 7) * 0.5 +
            Math.sin(a * (lobes + 2) + seed * 13) * 0.3 +
            Math.sin(a * 2 + seed) * 0.2));
    const x = 64 + Math.cos(a) * r;
    const y = 64 + Math.sin(a) * r * 0.78;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  // Erode the edge a touch with clear speckles
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 90; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 26 + Math.random() * 16;
    ctx.beginPath();
    ctx.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r * 0.8, 2 + Math.random() * 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  return new THREE.CanvasTexture(c);
}

export class WeatherFX {
  constructor(scene, { roadMat, roadMats, roads, roadHalf }) {
    this.scene = scene;
    // All asphalt materials share the wet/dry tint (V + H road meshes)
    this.roadMats = roadMats || (roadMat ? [roadMat] : []);
    this.dryRoad = this.roadMats.length ? this.roadMats[0].color.clone() : null;
    this.wetRoad = new THREE.Color(0x707a86);

    // --- Puddles: scattered along roads, fade in with rain ---
    const puddleTexs = [puddleShapeTexture(1.1), puddleShapeTexture(2.4), puddleShapeTexture(3.7)];
    this.puddles = [];
    const puddleGeo = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < PUDDLES; i++) {
      const vertical = Math.random() < 0.5;
      const line = roads[Math.floor(Math.random() * roads.length)];
      const along = roads[0] + Math.random() * (roads[roads.length - 1] - roads[0]);
      const across = (Math.random() - 0.5) * (roadHalf * 1.7);
      const w = 2.2 + Math.random() * 4.5;
      const mat = new THREE.MeshPhongMaterial({
        color: 0x39485a,
        specular: 0xffffff,
        shininess: 140,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        alphaMap: puddleTexs[i % puddleTexs.length],
      });
      const m = new THREE.Mesh(puddleGeo, mat);
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = Math.random() * Math.PI * 2;
      if (vertical) {
        m.position.set(line + across, 0.03, along);
        m.scale.set(w, w * (0.7 + Math.random() * 1.6), 1);
      } else {
        m.position.set(along, 0.03, line + across);
        m.scale.set(w * (0.7 + Math.random() * 1.6), w, 1);
      }
      m.receiveShadow = false;
      m.visible = false;
      this.puddles.push({ mesh: m, phase: Math.random() * 10, baseOp: 0.55 + Math.random() * 0.3 });
      scene.add(m);
    }

    // --- Fog banks: drifting soft sprites near the ground ---
    const fogTex = softCircleTexture();
    this.banks = [];
    for (let i = 0; i < FOG_BANKS; i++) {
      const mat = new THREE.SpriteMaterial({
        map: fogTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        color: 0xc9d6e2,
      });
      const s = new THREE.Sprite(mat);
      const scale = 26 + Math.random() * 34;
      s.scale.set(scale, scale * 0.32, 1);
      s.visible = false;
      this.banks.push({
        sprite: s,
        drift: new THREE.Vector3((Math.random() - 0.5) * 1.6, 0, (Math.random() - 0.5) * 1.6),
        home: new THREE.Vector2((Math.random() - 0.5) * 70, (Math.random() - 0.5) * 70),
        y: 1 + Math.random() * 3,
        phase: Math.random() * Math.PI * 2,
      });
      scene.add(s);
    }

    // --- Splash rings on the tarmac ---
    const ringGeo = new THREE.RingGeometry(0.16, 0.24, 14);
    this.splashes = [];
    for (let i = 0; i < SPLASHES; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xdfeaf4,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const m = new THREE.Mesh(ringGeo, mat);
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      this.splashes.push({ mesh: m, t: -1, dur: 0.55 });
      scene.add(m);
    }
    this.splashCd = 0;

    this._c = new THREE.Color();
  }

  // rain: 0..1 monsoon intensity; sunHeight: -1..1 (for morning mist)
  update(dt, playerPos, rain, sunHeight) {
    // Wet-road darkening (dries out slowly after the rain stops)
    if (this.roadMats.length) {
      this._wet = THREE.MathUtils.clamp(
        (this._wet || 0) + (rain > 0.1 ? dt * 0.5 : -dt * 0.08),
        0,
        1
      );
      for (const m of this.roadMats) m.color.lerpColors(this.dryRoad, this.wetRoad, this._wet);
    }

    // Puddle opacity: needs actual rain, dries out gradually too
    const puddleK = THREE.MathUtils.clamp((this._puddle = THREE.MathUtils.clamp(
      (this._puddle || 0) + (rain > 0.25 ? dt * 0.35 : -dt * 0.05), 0, 1
    )), 0, 1);
    const showPuddles = puddleK > 0.02;
    for (const p of this.puddles) {
      p.mesh.visible = showPuddles;
      if (!showPuddles) continue;
      // Slight per-puddle shimmer so the sheen feels alive
      p.mesh.material.opacity =
        p.baseOp * puddleK * (0.82 + 0.18 * Math.sin(performance.now() * 0.0011 + p.phase));
    }

    // Fog banks: denser in rain, plus a low morning mist when the sun is fresh
    const morningMist = THREE.MathUtils.clamp(1 - Math.abs(sunHeight - 0.22) * 6, 0, 1) * 0.28;
    const mist = rain * 0.4 + morningMist;
    const showBanks = mist > 0.03;
    if (showBanks) {
      for (const b of this.banks) {
        b.phase += dt * 0.25;
        b.home.x += b.drift.x * dt;
        b.home.y += b.drift.y * dt;
        // Wrap around the player so banks are always in reach
        if (b.home.x - playerPos.x > 80) b.home.x -= 160;
        if (b.home.x - playerPos.x < -80) b.home.x += 160;
        if (b.home.y - playerPos.z > 80) b.home.y -= 160;
        if (b.home.y - playerPos.z < -80) b.home.y += 160;
        b.sprite.visible = true;
        b.sprite.position.set(
          b.home.x,
          b.y + Math.sin(b.phase) * 0.5,
          b.home.y
        );
        b.sprite.material.opacity = mist * (0.32 + 0.14 * Math.sin(b.phase * 1.7));
      }
    } else {
      for (const b of this.banks) b.sprite.visible = false;
    }

    // Splash rings popping around the player
    this.splashCd -= dt;
    if (rain > 0.3 && this.splashCd <= 0) {
      this.splashCd = 0.05 + Math.random() * 0.06;
      const s = this.splashes.find((x) => x.t < 0);
      if (s) {
        s.t = 0;
        const a = Math.random() * Math.PI * 2;
        const r = 3 + Math.random() * 14;
        s.mesh.position.set(playerPos.x + Math.cos(a) * r, 0.045, playerPos.z + Math.sin(a) * r);
        s.mesh.scale.setScalar(0.5 + Math.random() * 0.8);
        s.mesh.visible = true;
      }
    }
    for (const s of this.splashes) {
      if (s.t < 0) continue;
      s.t += dt;
      const k = s.t / s.dur;
      if (k >= 1) {
        s.t = -1;
        s.mesh.visible = false;
        continue;
      }
      s.mesh.scale.setScalar(s.mesh.scale.x + dt * 3.4);
      s.mesh.material.opacity = (1 - k) * 0.5 * rain;
    }
  }
}
