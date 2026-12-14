import * as THREE from 'three';

// Sky dome (gradient + sun-scatter shader), sun disc, and a snow-capped
// Himalayan-style backdrop range ringing the valley. All procedural,
// original art.
//
// Mountain design notes (why it looks the way it does):
// - Each ridge is a strip with THREE vertex rows (base / mid / peak), so the
//   lit-to-shade falloff has room to land instead of a 2-stop gradient that
//   reads as pastel cardboard.
// - Slope shading is smoothed across neighbouring columns (facet stripes on
//   the old ridges screamed "low-poly cutout").
// - Every ridge blends toward a live hazeColor uniform = the current horizon
//   colour, so ranges fuse into the sky instead of ghosting against it.
// - Snow is broken by rock ribs (azimuthal dither + a second noise cut), the
//   old uniform white caps read as icing.

const DOME_VERT = `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const DOME_FRAG = `
uniform vec3 topColor;
uniform vec3 horizonColor;
uniform vec3 sunDir;
uniform float sunGlow;    // 0..1, scales with sun height
uniform float nightFactor;
varying vec3 vDir;
void main() {
  float h = clamp(vDir.y, 0.0, 1.0);
  // Zenith -> horizon; horizon carries a warm dust band (Kathmandu haze)
  vec3 c = mix(horizonColor, topColor, pow(h, 0.55));
  // Dust band hugging the horizon, strongest just above it
  float dust = exp(-abs(vDir.y - 0.02) * 26.0);
  c = mix(c, horizonColor * vec3(1.05, 1.0, 0.9), dust * (1.0 - nightFactor) * 0.4);
  // Sun scatter: broad warm brightening + tight core near the sun
  float s = max(dot(normalize(vDir), normalize(sunDir)), 0.0);
  c += vec3(1.0, 0.72, 0.42) * pow(s, 5.0) * 0.22 * sunGlow * (1.0 - nightFactor);
  c += vec3(1.0, 0.85, 0.55) * pow(s, 60.0) * 0.55 * sunGlow * (1.0 - nightFactor);
  // Slight teal lift high up so the zenith never goes dead-flat
  c = mix(c, c * vec3(0.94, 1.0, 1.08), h * 0.35);
  gl_FragColor = vec4(c, 1.0);
}`;

const RIDGE_VERT = `
attribute vec3 color;
attribute float haze;
varying vec3 vColor;
varying float vHaze;
void main() {
  vColor = color;
  vHaze = haze;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const RIDGE_FRAG = `
uniform vec3 hazeColor;
uniform float nightK;
varying vec3 vColor;
varying float vHaze;
void main() {
  // Fuse into the sky: haze pulls every ridge toward the live horizon colour
  vec3 c = mix(vColor, hazeColor, vHaze);
  c *= nightK;
  gl_FragColor = vec4(c, 1.0);
}`;

export class Sky {
  constructor(scene) {
    this.domeUniforms = {
      topColor: { value: new THREE.Color(0x5b9bd0) },
      horizonColor: { value: new THREE.Color(0xd8dcc8) },
      sunDir: { value: new THREE.Vector3(0.4, 0.5, 0.2) },
      sunGlow: { value: 1 },
      nightFactor: { value: 0 },
    };
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(420, 32, 16),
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

    // Cumulus billboards: one lumpy cluster per sprite — distinct lobes, a
    // flat sunlit top, gray-blue belly, and a hard-ish base shadow. Full-quad
    // soft blobs read as pasted rectangles at sprite scale.
    const cloudTex = (() => {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 128;
      const ctx = c.getContext('2d');
      const puff = (x, y, r, topLit = 1) => {
        const g = ctx.createRadialGradient(x, y - r * 0.35 * topLit, r * 0.1, x, y, r);
        g.addColorStop(0, 'rgba(255,255,255,0.95)');
        g.addColorStop(0.4, 'rgba(250,252,255,0.6)');
        g.addColorStop(0.75, 'rgba(206,218,236,0.28)');
        g.addColorStop(1, 'rgba(198,212,232,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      };
      // Cluster: big center lobe, offset shoulders, small breakaway —
      // leaving genuine empty canvas so the quad bounds never show.
      puff(128, 84, 44);
      puff(86, 92, 30, 0.7);
      puff(170, 90, 32, 0.8);
      puff(58, 100, 18, 0.5);
      puff(206, 100, 16, 0.5);
      puff(108, 64, 24);
      puff(146, 62, 20);
      // Belly shadow along the flat base
      const belly = ctx.createLinearGradient(0, 96, 0, 118);
      belly.addColorStop(0, 'rgba(120,138,166,0)');
      belly.addColorStop(1, 'rgba(120,138,166,0)');
      ctx.fillStyle = 'rgba(146,162,188,0.30)';
      ctx.beginPath();
      ctx.ellipse(128, 106, 92, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      // Soft edge fade (a safety margin, the cluster stays well inside)
      const m = ctx.getImageData(0, 0, 256, 128);
      const d = m.data;
      for (let y = 0; y < 128; y++) {
        for (let x = 0; x < 256; x++) {
          const fx = Math.min(1, Math.min(x, 255 - x) / 26);
          const fy = Math.min(1, Math.min(y, 127 - y) / 14);
          d[(y * 256 + x) * 4 + 3] *= fx * fy;
        }
      }
      ctx.putImageData(m, 0, 0);
      return new THREE.CanvasTexture(c);
    })();
    this.clouds = [];
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.SpriteMaterial({
        map: cloudTex, transparent: true, opacity: 0.5 + Math.random() * 0.25,
        depthWrite: false, fog: false,
      });
      const s = new THREE.Sprite(mat);
      const a = Math.random() * Math.PI * 2;
      const elev = 0.18 + Math.random() * 0.24;
      const r = 330 + Math.random() * 60;
      s.position.set(Math.cos(a) * Math.cos(elev) * r, Math.sin(elev) * r, Math.sin(a) * Math.cos(elev) * r);
      const cw = 60 + Math.random() * 60;
      s.scale.set(cw, cw * 0.5, 1);
      s.userData.baseOpacity = mat.opacity;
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

    // Mountain ring — 4 depth layers, back to front. haze is the per-ridge
    // aerial-perspective strength baked into each vertex row (stronger at the
    // base where the valley dust sits, lighter at the peaks).
    this.ridges = [];
    const mkRidge = ({ radius, height, color, rockColor, snow, seed, segs = 240, peakPow = 1.2, snowSharp = 0.15, haze = 0.35, ridgeHaze = null, octaves = null }) => {
      // Ridge profile: |sin| octaves give massifs + craggy detail; the ring
      // closes seamlessly because every octave has an integer frequency.
      // Far ranges take extra high-frequency weight — at that distance the
      // mid octaves blur together and the silhouette goes blobby.
      const OCT = octaves || [[2, 0.46], [5, 0.24], [11, 0.15], [23, 0.09], [47, 0.05], [89, 0.026]];
      const ridgeLine = (a) => {
        let n = 0;
        for (let k = 0; k < OCT.length; k++) {
          n += OCT[k][1] * Math.abs(Math.sin(OCT[k][0] * a + seed * (2.7 + k * 2.4)));
        }
        return Math.pow(n, peakPow);
      };
      // Smoothed slope vs the sun azimuth: light one flank, shade the other,
      // without per-column facet stripes.
      const sunAz = seed * 0.7 + 1.2;
      const slopeAt = (a) => (ridgeLine(a + 0.012) - ridgeLine(a - 0.012)) / 0.024;
      const base = new THREE.Color(color);
      const rock = new THREE.Color(rockColor);
      const cap = new THREE.Color(0xf4f6f8);
      const rows = 3; // base / mid / peak rows per column
      const pos = [], cols = [], hazeArr = [], idx = [];
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const hn = ridgeLine(a);
        const slope = slopeAt(a);
        // +slope toward sun = lit flank; smooth sign so bands stay soft
        const faceLight = 0.92 + 2.6 * Math.cos(a - sunAz) * slope;
        const lit = THREE.MathUtils.clamp(faceLight, 0.6, 1.22);
        const h = Math.max(height * 0.12, height * hn);
        const rJit = radius * (0.996 + 0.004 * Math.sin(a * 89 + seed));
        // Vertical colour stops: dark dusted foot, mid rock, lit top
        const foot = rock.clone().multiplyScalar(0.5);
        const mid = base.clone().lerp(rock, 0.45).multiplyScalar(lit);
        // High-frequency dither breaks the snowline into ragged patches
        const dither = 0.5 * Math.abs(Math.sin(a * 31 + seed)) + 0.3 * Math.abs(Math.sin(a * 71 + seed * 3.1));
        const line = snow > 0 ? snow + dither * 0.14 : 2;
        const snowK = snow > 0 ? THREE.MathUtils.smoothstep(hn, line, line + snowSharp) : 0;
        // Shadow-side snow goes blue-gray, lit snow stays bright — a uniform
        // white cap reads as icing
        const capHere = cap.clone().multiplyScalar(lit).lerp(new THREE.Color(0x9fb2c4), THREE.MathUtils.clamp(1 - lit, 0, 1) * 0.55);
        const top = base.clone().offsetHSL(0, -0.02, (hn - 0.5) * 0.05).multiplyScalar(lit).lerp(capHere, snowK);
        // Rock ribs + couloirs stripe the snowfields: two azimuthal noises,
        // sharpened so ribs read as dark gullies in the white
        const rib = Math.abs(Math.sin(a * 149 + seed * 5.3)) * Math.abs(Math.sin(a * 53 + seed * 1.7));
        const couloir = THREE.MathUtils.smoothstep(rib, 0.25, 0.55);
        if (snow > 0) {
          top.lerp(mid, snowK * (0.3 + couloir * 0.5));
          top.lerp(rock, snowK * couloir * 0.45);
        }
        pos.push(Math.cos(a) * radius, -6, Math.sin(a) * radius);
        pos.push(Math.cos(a) * rJit, h * 0.55, Math.sin(a) * rJit);
        pos.push(Math.cos(a) * rJit, h, Math.sin(a) * rJit);
        // Aerial perspective: dust pools at the base of each range
        const hz = ridgeHaze ?? haze;
        hazeArr.push(hz * 1.15, hz, hz * 0.8);
        cols.push(foot.r, foot.g, foot.b, mid.r, mid.g, mid.b, top.r, top.g, top.b);
      }
      for (let i = 0; i < segs; i++) {
        const r0 = i * 3;
        for (let row = 0; row < rows - 1; row++) {
          const a = r0 + row, b = a + 1, c2 = r0 + 3 + row, d = c2 + 1;
          idx.push(a, b, c2, b, d, c2);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      geo.setAttribute('haze', new THREE.Float32BufferAttribute(hazeArr, 1));
      geo.setIndex(idx);
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          hazeColor: { value: new THREE.Color(0xd8dcc8) },
          nightK: { value: 1 },
        },
        vertexShader: RIDGE_VERT,
        fragmentShader: RIDGE_FRAG,
        side: THREE.DoubleSide,
        fog: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      scene.add(mesh);
      this.ridges.push({ mesh, mat });
      return mesh;
    };
    // Valley rim hills — warm terraced green-brown foothills, close and low
    mkRidge({ radius: 290, height: 36, color: 0x6b7a4e, rockColor: 0x57603e, snow: 0, seed: 2.2, haze: 0.28, peakPow: 1.05 });
    // Mid ranges — slate green ridges catching the first real haze
    mkRidge({ radius: 332, height: 66, color: 0x5e6d68, rockColor: 0x4a554e, snow: 0.88, seed: 5.9, snowSharp: 0.2, haze: 0.36, peakPow: 1.3 });
    // High ranges — gray-brown massifs, serious snowfields
    mkRidge({ radius: 372, height: 112, color: 0x707a82, rockColor: 0x5a6169, snow: 0.7, seed: 9.4, peakPow: 1.7, snowSharp: 0.16, haze: 0.42 });
    // Himalayan backdrop — massive ice giants, strongly hazed into the sky
    mkRidge({ radius: 406, height: 195, color: 0x8ea3b4, rockColor: 0x74889a, snow: 0.55, seed: 14.1, segs: 300, peakPow: 2.1, snowSharp: 0.13, haze: 0.5,
      octaves: [[2, 0.42], [5, 0.22], [11, 0.15], [23, 0.11], [47, 0.08], [89, 0.055]] });
  }

  // Called after DayNight/Monsoon update. skyColor = scene.background.
  // sunDirWorld: normalized direction toward the sun (for dome scatter).
  update(camera, skyColor, nightFactor, sunDirWorld) {
    this.domeUniforms.topColor.value.copy(skyColor);
    // Horizon: faint warm dust by day (matches daynight's fog tint so
    // fogged blocks melt into the dome haze), deep indigo at night
    const day = 1 - nightFactor;
    this.domeUniforms.horizonColor.value.copy(skyColor)
      .lerp(new THREE.Color(0xd6dbd6), 0.4 * day)
      .lerp(new THREE.Color(0x2a3560), nightFactor * 0.4);
    if (sunDirWorld) this.domeUniforms.sunDir.value.copy(sunDirWorld);
    this.domeUniforms.nightFactor.value = nightFactor;
    this.domeUniforms.sunGlow.value = THREE.MathUtils.clamp(this._sunGlow ?? 1, 0, 1);
    this.dome.position.set(camera.position.x, 0, camera.position.z);
    // Stars fade in with night; ridges sink deep into darkness; clouds dim
    this.stars.material.opacity = nightFactor * 0.9;
    const ridgeK = 1 - nightFactor * 0.9;
    for (const r of this.ridges) {
      r.mat.uniforms.nightK.value = ridgeK;
      r.mat.uniforms.hazeColor.value.copy(this.domeUniforms.horizonColor.value);
    }
    for (const c of this.clouds) {
      // Clouds die back hard at night — bright gray smudges over a dark sky
      c.material.color.setScalar(0.12 + day * 0.8);
      c.material.opacity = c.userData.baseOpacity * (0.45 + day * 0.55);
      // Cloud bellies go warm at low sun — set externally via setSunTint
      if (this._cloudTint) c.material.color.multiply(this._cloudTint);
    }
  }

  // Optional per-frame sun tint for clouds (warm at dawn/dusk, white at noon)
  setSunTint(tint, glow) {
    this._cloudTint = tint;
    this._sunGlow = glow;
  }
}
