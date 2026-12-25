import * as THREE from 'three';

// Monsoon: rain bursts that darken the sky, thicken fog, and make roads
// slippery (grip loss). Rain follows the player.

const AREA = 44;   // width/depth of rain volume around player
const TOP = 26;    // rain spawns this high
const DROPS = 1050; // s64: 650 read as a light drizzle at full intensity —
                    // one LineSegments draw either way, so density is free.
const DROP_LEN = 1.4;  // streak length in metres
const SLANT = 0.22;    // wind slant: x offset per full drop length

export class Monsoon {
  constructor(scene) {
    this.rain = 0;           // 0..1 intensity
    this.state = 'dry';
    this.timer = 20 + Math.random() * 25;

    // Line-segment streaks, slanted with the wind
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(DROPS * 6); // 2 points per drop
    for (let i = 0; i < DROPS; i++) {
      const x = (Math.random() - 0.5) * AREA;
      const y = Math.random() * TOP;
      const z = (Math.random() - 0.5) * AREA;
      pos[i * 6] = x; pos[i * 6 + 1] = y; pos[i * 6 + 2] = z;
      pos[i * 6 + 3] = x + SLANT; pos[i * 6 + 4] = y - DROP_LEN; pos[i * 6 + 5] = z;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.mat = new THREE.LineBasicMaterial({
      color: 0x51616e, transparent: true, opacity: 0, depthWrite: false,
    });
    this.lines = new THREE.LineSegments(geo, this.mat);
    this.lines.frustumCulled = false;
    scene.add(this.lines);
    this.geo = geo;
    this.scene = scene;
  }

  get gripFactor() { return 1 - this.rain * 0.42; }

  get label() {
    if (this.rain > 0.6) return '🌧️ Monsoon!';
    if (this.rain > 0.15) return '🌦️ Drizzle';
    return null; // caller falls back to day/night label
  }

  update(dt, playerPos, nightFactor = 0) {
    this.timer -= dt;
    if (this.timer <= 0) {
      if (this.state === 'dry') {
        this.state = 'rain';
        this.timer = 14 + Math.random() * 16;
      } else {
        this.state = 'dry';
        this.timer = 22 + Math.random() * 30;
      }
    }
    const target = this.state === 'rain' ? 0.85 + Math.random() * 0.15 : 0;
    this.rain = THREE.MathUtils.lerp(this.rain, target, 1 - Math.pow(0.4, dt));

    // Animate drops falling, wrapped in a box around the player
    const p = this.geo.attributes.position.array;
    const fall = 34 * dt;
    for (let i = 0; i < DROPS; i++) {
      const o = i * 6;
      p[o + 1] -= fall;
      p[o + 4] -= fall;
      if (p[o + 1] < 0) {
        const x = (Math.random() - 0.5) * AREA;
        const z = (Math.random() - 0.5) * AREA;
        const y = TOP + Math.random() * 6;
        p[o] = x; p[o + 1] = y; p[o + 2] = z;
        p[o + 3] = x + SLANT; p[o + 4] = y - DROP_LEN; p[o + 5] = z;
      }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.lines.position.set(playerPos.x, 0, playerPos.z);

    // Streak tint follows the light. s64: the day tone ran DARK slate
    // (0x51616e) — right against the old light-tan road, but s63 darkened
    // the asphalt and the streaks became invisible exactly where rain
    // should read (A/B tools/s64_streak.mjs: silver-blue reads on the dark
    // road while staying subtle against pale walls, the way camera rain
    // shows against dark backgrounds). Night keeps the pale additive glow.
    const dayCol = new THREE.Color(0x8fa2b5);
    const nightCol = new THREE.Color(0x9fb6cf);
    this.mat.color.copy(dayCol).lerp(nightCol, nightFactor);
    this.mat.opacity = this.rain * THREE.MathUtils.lerp(0.5, 0.6, nightFactor);
    const wantBlend = nightFactor > 0.5
      ? THREE.AdditiveBlending : THREE.NormalBlending;
    if (this.mat.blending !== wantBlend) {
      this.mat.blending = wantBlend;
      this.mat.needsUpdate = true;
    }
    this.lines.visible = this.rain > 0.02;
  }
}
