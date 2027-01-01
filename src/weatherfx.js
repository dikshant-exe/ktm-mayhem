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
  g.addColorStop(0.5, 'rgba(255,255,255,0.4)');
  // s100: the old tail held 0.42 alpha out to the 55% stop, so a bank whose
  // disk crossed the frame read as a hard-edged translucent SHEET with a
  // straight visible terminator (seeded-boot A/B s100_mistab: 623k px own
  // the veil; j_dusk_street "mystery rectangles"). Die the tail earlier and
  // lower so the rim melts: the disk boundary never shows, the mid-distance
  // bank still reads (s50 lesson: mist must be a presence).
  g.addColorStop(0.78, 'rgba(255,255,255,0.1)');
  g.addColorStop(0.95, 'rgba(255,255,255,0)');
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
  // Erode the edge a touch with clear speckles (s50: keep them IN the rim
  // band — holes deeper than r 30 punched donut islands mid-blob that read
  // as a grey sticker with a bite taken out at night)
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 70; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 31 + Math.random() * 10;
    ctx.beginPath();
    ctx.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r * 0.8, 1.5 + Math.random() * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  return new THREE.CanvasTexture(c);
}

export class WeatherFX {
  constructor(scene, { roadMat, roadMats, roads, roadHalf }) {
    this.scene = scene;
    // s50: road wet/dry tint + roughness are owned by main.js's monsoon
    // block (the s31 dusty 0x575349 lerp). This class used to lerp the SAME
    // materials toward its own bluish 0x707a86 AFTER that block every frame,
    // so two systems fought over one color and the s31 tone never survived.
    // Puddle drying keeps its own accumulator below.
    this.roadMats = [];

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
      // s50: puddles used to be 0x39485a — DARKER than the wet asphalt they
      // sit on, so every puddle read as an invisible dark sticker (evidence
      // s50_rain_*). Real puddles are sky mirrors: by day they read LIGHTER
      // than the road (hazy sky reflection); at night a faint cool glow
      // stands in for the lit-haze/window reflection a wet street gives.
      // Phong specular stays for headlight/lamp streaks while driving.
      const mat = new THREE.MeshPhongMaterial({
        color: 0x97a2ab,
        emissive: 0x000000,
        specular: 0xfff6e0,
        shininess: 170,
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
      // s100: 0.32 ratio put bank TOPS at 8-19 m — at 18-40 m that blankets a
      // whole 3-4 storey facade, and layered banks wore as one flat gray
      // windshield veil (s100_seed_2 vs seed_3). Ground mist is SHORT: cap
      // tops around 5-8 m so roofs and upper windows stay crisp above it.
      s.scale.set(scale, scale * 0.2, 1);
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
    // s95: the s50 visibility overcorrection (0xdfeaf4 MeshBasicMaterial at
    // 0.62 opacity) turned each ring into an unlit chalk hoop drawn on the
    // road — frozen frames showed them as painted white circles (the same
    // MeshBasicMaterial-glow class as the s93 lane-dash smear). Rain rings
    // are water catching sky light: Lambert-lit pale grey, thinner band,
    // ~half the peak opacity.
    const ringGeo = new THREE.RingGeometry(0.14, 0.2, 14);
    this.splashes = [];
    for (let i = 0; i < SPLASHES; i++) {
      const mat = new THREE.MeshLambertMaterial({
        color: 0x9aa4ac,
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
    this._dayC = new THREE.Color();
    this._nightC = new THREE.Color();
    this._dayE = new THREE.Color();
    this._nightE = new THREE.Color();
  }

  // rain: 0..1 monsoon intensity; sunHeight: -1..1 (for morning mist)
  update(dt, playerPos, rain, sunHeight) {
    // s50: road tint/roughness live in main.js only (see constructor note).

    // Puddle opacity: needs actual rain, dries out gradually too
    const puddleK = THREE.MathUtils.clamp((this._puddle = THREE.MathUtils.clamp(
      (this._puddle || 0) + (rain > 0.25 ? dt * 0.35 : -dt * 0.05), 0, 1
    )), 0, 1);
    const showPuddles = puddleK > 0.02;
    const nightK = this.nightFactor || 0;
    // s50: by day a puddle is a SKY mirror — pale grey-blue, lighter than the
    // road. At night that same albedo lit by the hemi floor read as a PALE
    // GREY STICKER (evidence s50v_rain_night_puddle) — real night puddles go
    // dark and glow only toward light sources. Lerp albedo down + a faint
    // cool emissive standing in for the lit-haze reflection.
    if (showPuddles) {
      this._dayC.setHex(0x97a2ab);
      this._nightC.setHex(0x39424e);
      this._dayE.setHex(0x000000);
      this._nightE.setHex(0x161d29);
    }
    for (const p of this.puddles) {
      p.mesh.visible = showPuddles;
      if (!showPuddles) continue;
      p.mesh.material.color.lerpColors(this._dayC, this._nightC, nightK);
      p.mesh.material.emissive.lerpColors(this._dayE, this._nightE, nightK);
      // Slight per-puddle shimmer so the sheen feels alive; by day the mirror
      // sits a touch below full strength, at night it holds up (dark road).
      p.mesh.material.opacity = Math.min(
        1,
        p.baseOp * puddleK * (0.86 + 0.14 * Math.sin(performance.now() * 0.0011 + p.phase)) *
          (1 - nightK * 0.25)
      );
    }

    // Fog banks: denser in rain, plus a low morning mist when the sun is fresh.
    // s50: the old 0.28 budget gave 0.02-0.05 bank opacity — morning mist was
    // INVISIBLE in every shot (evidence s50_mist_morning). Real valley mist
    // after a monsoon night is a presence, not a whisper.
    const morningMist = THREE.MathUtils.clamp(1 - Math.abs(sunHeight - 0.22) * 4.5, 0, 1) * 0.62;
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
        // s100: a bank right on top of the camera is a screen-wide flat veil
        // with no depth cue — worse, its 26-60 m disk edge crosses the frame
        // as a straight translucent line (the j_dusk_street "mystery
        // rectangles", owned by seeded A/B s100_mistab). Real mist you stand
        // IN stops being a picture: fade each bank out under ~18 m so it
        // only ever reads as ground mist at a DISTANCE. Mid-distance banks
        // keep the s50 strength budget.
        const bankDist = Math.hypot(b.home.x - playerPos.x, b.home.y - playerPos.z);
        const nearFade = THREE.MathUtils.smoothstep(bankDist, 7, 18);
        b.sprite.material.opacity = Math.min(0.5, mist * (0.4 + 0.16 * Math.sin(b.phase * 1.7))) * nearFade;
      }
    } else {
      for (const b of this.banks) b.sprite.visible = false;
    }

    // Splash rings popping around the player (s50: the old 0.5-scale / 0.45
    // opacity ring was sub-pixel at gameplay distance — never once visible
    // in the evidence batch; 26 rings over a 34m band diluted further)
    this.splashCd -= dt;
    if (rain > 0.3 && this.splashCd <= 0) {
      this.splashCd = 0.04 + Math.random() * 0.05;
      const s = this.splashes.find((x) => x.t < 0);
      if (s) {
        s.t = 0;
        const a = Math.random() * Math.PI * 2;
        const r = 2 + Math.random() * 10;
        s.mesh.position.set(playerPos.x + Math.cos(a) * r, 0.045, playerPos.z + Math.sin(a) * r);
        s.mesh.scale.setScalar(0.8 + Math.random() * 1.0);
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
      s.mesh.material.opacity = (1 - k) * (1 - k) * 0.34 * rain;
    }
  }
}
