import * as THREE from 'three';

// Sky dome (gradient shader), sun disc, and a snow-capped Himalayan-style
// backdrop range ringing the valley. All procedural, original art.

const DOME_VERT = `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const DOME_FRAG = `
uniform vec3 topColor;
uniform vec3 horizonColor;
varying vec3 vDir;
void main() {
  float h = clamp(vDir.y, 0.0, 1.0);
  vec3 c = mix(horizonColor, topColor, pow(h, 0.62));
  gl_FragColor = vec4(c, 1.0);
}`;

export class Sky {
  constructor(scene) {
    // Dome
    this.domeUniforms = {
      topColor: { value: new THREE.Color(0x87c5eb) },
      horizonColor: { value: new THREE.Color(0xcfe8f5) },
    };
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(420, 24, 12),
      new THREE.ShaderMaterial({
        uniforms: this.domeUniforms,
        vertexShader: DOME_VERT,
        fragmentShader: DOME_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      })
    );
    this.dome = dome;
    scene.add(dome);

    // Starfield: points scattered on the upper hemisphere, parented to the
    // dome so they follow the camera. Fade in with nightFactor.
    const starCount = 520;
    const starPos = [];
    for (let i = 0; i < starCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const e = Math.asin(Math.random() * 0.92 + 0.08); // keep above horizon
      const r = 400;
      starPos.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xdfe8ff, size: 2.2, sizeAttenuation: false,
      transparent: true, opacity: 0, depthWrite: false, fog: false,
    });
    this.stars = new THREE.Points(starGeo, starMat);
    dome.add(this.stars);

    // Moon: soft cratered disc opposite the sun
    const moonTex = (() => {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
      g.addColorStop(0, 'rgba(240,240,255,1)');
      g.addColorStop(0.7, 'rgba(220,225,245,0.95)');
      g.addColorStop(1, 'rgba(200,210,240,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = 'rgba(150,160,190,0.5)';
      for (const [mx, my, mr] of [[48, 50, 9], [76, 66, 7], [62, 86, 6], [84, 42, 5]]) {
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fill();
      }
      return new THREE.CanvasTexture(c);
    })();
    this.moonDisc = new THREE.Sprite(new THREE.SpriteMaterial({
      map: moonTex, transparent: true, depthWrite: false, fog: false,
    }));
    this.moonDisc.scale.setScalar(34);
    scene.add(this.moonDisc);

    // Sun disc, billboarded on the dome
    const sunTex = (() => {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
      g.addColorStop(0, 'rgba(255,244,200,1)');
      g.addColorStop(0.35, 'rgba(255,220,130,0.95)');
      g.addColorStop(1, 'rgba(255,200,80,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(c);
    })();
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({
      map: sunTex, transparent: true, depthWrite: false, fog: false,
    }));
    this.sunDisc.scale.setScalar(55);
    scene.add(this.sunDisc);

    // Mountain ring: two layers of jagged ridges with snow caps
    this.ridges = [];
    const mkRidge = (radius, height, color, snow, seed) => {
      const segs = 64;
      const pos = [];
      const cols = [];
      const snowCols = [];
      const base = new THREE.Color(color);
      const cap = new THREE.Color(snow);
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const jag = (Math.sin(i * 1.7 + seed) * 0.5 + Math.sin(i * 4.3 + seed * 2) * 0.3 + Math.sin(i * 9.1 + seed * 3) * 0.2);
        const h = height * (0.55 + 0.45 * Math.abs(jag));
        pos.push(Math.cos(a) * radius, 0, Math.sin(a) * radius);
        pos.push(Math.cos(a) * radius * 0.995, h, Math.sin(a) * radius * 0.995);
        const c = base.clone().offsetHSL(0, 0, (jag * 0.03));
        cols.push(c.r, c.g, c.b, c.r, c.g, c.b);
        const sc = cap.clone().offsetHSL(0, 0, jag * 0.02);
        snowCols.push(c.r, c.g, c.b, sc.r, sc.g, sc.b);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      // Manual per-vertex colors + snow line above 65% height
      const mixed = [];
      for (let i = 0; i < pos.length / 3; i++) {
        const y = pos[i * 3 + 1];
        const k = Math.min(1, Math.max(0, (y / height - 0.62) * 2.6));
        const cr = cols[i * 3] * (1 - k) + snowCols[i * 3] * k;
        const cg = cols[i * 3 + 1] * (1 - k) + snowCols[i * 3 + 1] * k;
        const cb = cols[i * 3 + 2] * (1 - k) + snowCols[i * 3 + 2] * k;
        mixed.push(cr, cg, cb);
      }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(mixed, 3));
      const idx = [];
      for (let i = 0; i < segs; i++) {
        const a = i * 2, b = i * 2 + 1, c2 = i * 2 + 2, d = i * 2 + 3;
        idx.push(a, b, c2, b, d, c2);
      }
      geo.setIndex(idx);
      const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.y = -2;
      scene.add(mesh);
      this.ridges.push({ mesh, base });
      return mesh;
    };
    mkRidge(360, 60, 0x5a6b8c, 0xf2f5ff, 1.3);
    mkRidge(390, 88, 0x475a7d, 0xeef2fc, 4.7);
    mkRidge(415, 120, 0x39496b, 0xffffff, 8.1);
  }

  // Called after DayNight/Monsoon update. skyColor = scene.background.
  update(camera, skyColor, nightFactor) {
    this.domeUniforms.topColor.value.copy(skyColor);
    // Horizon warmer & paler; sunset warmth comes through daynight's tint
    this.domeUniforms.horizonColor.value.copy(skyColor).lerp(new THREE.Color(0xffe6c4), 0.35 * (1 - nightFactor)).lerp(new THREE.Color(0x2a3560), nightFactor * 0.4);
    this.dome.position.set(camera.position.x, 0, camera.position.z);
    // Stars fade in with night; ridges sink deep into darkness
    this.stars.material.opacity = nightFactor * 0.9;
    const ridgeK = 1 - nightFactor * 0.92;
    for (const r of this.ridges) r.mesh.material.color.setScalar(ridgeK);
  }
}
