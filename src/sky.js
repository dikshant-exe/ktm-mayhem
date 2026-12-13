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

    // Cumulus puffs: soft radial-blob sprites riding the dome. Flattened and
    // layered so they read as cloud banks, not billboards.
    const cloudTex = (() => {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 128;
      const ctx = c.getContext('2d');
      // Overlapping soft blobs with long falloffs; the base sits on a wide
      // low-alpha floor so the puff has no readable outline.
      for (const [x, y, r] of [[70, 82, 44], [120, 70, 52], [178, 80, 44], [96, 88, 40], [150, 86, 42]]) {
        const g = ctx.createRadialGradient(x, y, 2, x, y, r);
        g.addColorStop(0, 'rgba(255,255,255,0.32)');
        g.addColorStop(0.45, 'rgba(250,251,255,0.16)');
        g.addColorStop(1, 'rgba(250,251,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 256, 128);
      }
      return new THREE.CanvasTexture(c);
    })();
    this.clouds = [];
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.SpriteMaterial({
        map: cloudTex, transparent: true, opacity: 0.55 + Math.random() * 0.25,
        depthWrite: false, fog: false,
      });
      const s = new THREE.Sprite(mat);
      const a = Math.random() * Math.PI * 2;
      const elev = 0.3 + Math.random() * 0.3;
      const r = 330 + Math.random() * 60;
      s.position.set(Math.cos(a) * Math.cos(elev) * r, Math.sin(elev) * r, Math.sin(a) * Math.cos(elev) * r);
      s.scale.set(70 + Math.random() * 60, 26 + Math.random() * 18, 1);
      dome.add(s);
      this.clouds.push(s);
    }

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

    // Mountain ring: layered ridgelines with atmospheric perspective.
    // Kathmandu reads as: warm green-brown valley-rim hills up close, then
    // hazy blue mid ranges, then BOLD ice-white Himalayan giants on the far
    // ring (Langtang silhouette). Ridge profiles are sums of |sin| octaves
    // with integer frequencies so the ring closes seamlessly.
    this.ridges = [];
    const mkRidge = ({ radius, height, color, haze, hazeColor, snow, seed, segs = 220, peakPow = 1.15, octaves = null, snowSharp = 0.14 }) => {
      const pos = [];
      const cols = [];
      const base = new THREE.Color(color);
      const hz = new THREE.Color(hazeColor);
      const cap = new THREE.Color(0xeef2f6).lerp(hz, haze * 0.3);
      // Ridged profile in [0,1]: low octaves give the massifs, high octaves
      // the craggy detail. |sin| kinks at zero-crossings — that's the ridge.
      const OCT = octaves || [[2, 0.44], [5, 0.26], [11, 0.16], [23, 0.09], [47, 0.05], [89, 0.028]];
      const ridgeLine = (a) => {
        let n = 0;
        for (let k = 0; k < OCT.length; k++) {
          n += OCT[k][1] * Math.abs(Math.sin(OCT[k][0] * a + seed * (2.7 + k * 2.4)));
        }
        return Math.pow(n, peakPow); // >1 isolates tall peaks, deepens valleys
      };
      // Sun azimuth for face shading: mountains light up on one flank and
      // fall into shadow on the other — the cue that sells mass.
      const sunAz = seed * 0.7;
      let prevH = null;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const hn = ridgeLine(a);
        // slope sign vs the sun: rising toward it = lit, falling = shade
        const slope = prevH === null ? 0 : hn - prevH;
        prevH = hn;
        const faceLight = 0.66 + 0.45 * Math.cos(a - sunAz) * slope * 26;
        const lit = THREE.MathUtils.clamp(faceLight, 0.62, 1.18);
        const h = Math.max(height * 0.10, height * hn);
        const r = radius * (0.996 + 0.004 * Math.sin(a * 89 + seed));
        pos.push(Math.cos(a) * radius, -6, Math.sin(a) * radius);
        pos.push(Math.cos(a) * r, h, Math.sin(a) * r);
        // Rock blended toward haze; tops sit in the dust, bases stay dark
        const cRock = base.clone().offsetHSL(0, 0, (hn - 0.5) * 0.06).multiplyScalar(lit);
        const cBase = cRock.clone().lerp(hz, Math.min(1, haze * 0.75));
        const cTop = cRock.clone().lerp(hz, haze * 0.8);
        // Snow: only on true peaks, broken up by an azimuthal dither
        const dither = 0.5 * Math.abs(Math.sin(a * 31 + seed)) + 0.3 * Math.abs(Math.sin(a * 71 + seed * 3.1));
        const line = snow + dither * 0.14;
        const snowK = snow > 0
          ? THREE.MathUtils.smoothstep(hn, line, line + snowSharp)
          : 0;
        const cSnowTop = cTop.clone().lerp(cap, snowK);
        cols.push(cBase.r, cBase.g, cBase.b, cSnowTop.r, cSnowTop.g, cSnowTop.b);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      const idx = [];
      for (let i = 0; i < segs; i++) {
        const a = i * 2, b = i * 2 + 1, c2 = i * 2 + 2, d = i * 2 + 3;
        idx.push(a, b, c2, b, d, c2);
      }
      geo.setIndex(idx);
      const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, mat);
      scene.add(mesh);
      this.ridges.push({ mesh, base });
      return mesh;
    };
    // Valley rim hills — warm green-brown terraced foothills, close
    mkRidge({ radius: 295, height: 34, color: 0x5c6b46, haze: 0.16, hazeColor: 0xccc6b0, snow: 0, seed: 2.2 });
    // Mid ranges — dusty blue-green, first haze fade
    mkRidge({ radius: 335, height: 64, color: 0x4d5f66, haze: 0.22, hazeColor: 0xc2c3b4, snow: 0.9, seed: 5.9, snowSharp: 0.2 });
    // High ranges — bold gray massifs with snowfields on the high peaks
    mkRidge({ radius: 372, height: 110, color: 0x596373, haze: 0.3, hazeColor: 0xc4ccd2, snow: 0.74, seed: 9.4, peakPow: 1.7, snowSharp: 0.16,
      octaves: [[2, 0.50], [5, 0.24], [11, 0.14], [23, 0.08], [47, 0.04], [89, 0.022]] });
    // Himalayan backdrop — massive snow giants, pale ice-blue with distance
    mkRidge({ radius: 406, height: 190, color: 0x7488a4, haze: 0.32, hazeColor: 0xccd5db, snow: 0.6, seed: 14.1, segs: 300, peakPow: 2.1, snowSharp: 0.13,
      octaves: [[2, 0.56], [5, 0.22], [11, 0.12], [23, 0.06], [47, 0.04], [89, 0.02]] });
  }

  // Called after DayNight/Monsoon update. skyColor = scene.background.
  update(camera, skyColor, nightFactor) {
    this.domeUniforms.topColor.value.copy(skyColor);
    // Horizon warmer & paler; sunset warmth comes through daynight's tint
    this.domeUniforms.horizonColor.value.copy(skyColor).lerp(new THREE.Color(0xffe6c4), 0.35 * (1 - nightFactor)).lerp(new THREE.Color(0x2a3560), nightFactor * 0.4);
    this.dome.position.set(camera.position.x, 0, camera.position.z);
    // Stars fade in with night; ridges sink deep into darkness; clouds dim
    this.stars.material.opacity = nightFactor * 0.9;
    const ridgeK = 1 - nightFactor * 0.92;
    for (const r of this.ridges) r.mesh.material.color.setScalar(ridgeK);
    for (const c of this.clouds) {
      c.material.color.setScalar(0.35 + (1 - nightFactor) * 0.65);
    }
  }
}
