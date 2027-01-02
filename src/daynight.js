import * as THREE from 'three';

const SKY_DAY = new THREE.Color(0x6fb2e3);
const SKY_NIGHT = new THREE.Color(0x111a38);
const SKY_SUNSET = new THREE.Color(0xd97742);
// Haze tint: only slightly warmer than the sky. A strongly tan fog left
// distant blocks reading as dark pasted slabs against the paler sky.
const FOG_DUST = new THREE.Color(0xcdd3d6);
// s47: dusty-amber low-sun fog (see the golden-hour note in update())
const FOG_SUNSET = new THREE.Color(0xe0b184);
const FOG_NIGHT = new THREE.Color(0x131d3e);
const GROUND_NIGHT = new THREE.Color(0x3a4457);

// Cycles the world through day, dusk, night, dawn.
export class DayNight {
  constructor({ scene, sky, fog, hemi, sun, buildingMats, headlight, groundMat }) {
    this.sky = sky;
    this.fog = fog;
    this.hemi = hemi;
    this.sun = sun;
    this.buildingMats = buildingMats;
    this.headlight = headlight;
    this.groundMat = groundMat;
    this.dayGround = groundMat ? groundMat.color.clone() : new THREE.Color(0x9fb286);
    this.cycle = 150; // seconds for a full day
    // 0 = midnight, 0.5 = noon
    this.time = 0.32;
    // Loadshedding: rolling blackouts at night (very Kathmandu)
    this.powerOn = true;
    this.powerTimer = 20;
    this._c = new THREE.Color();
  }

  get loadshedding() { return !this.powerOn && this._night > 0.6; }

  // 0 = full day, 1 = full night
  get nightFactor() { return this._night; }

  get label() {
    if (this._night > 0.75) return '🌙 Night';
    if (this._night > 0.3) {
      // sunHeight > 0 covers BOTH morning and evening — the old check
      // labelled 8am "Evening" (s11 evidence). Use the day fraction.
      if (this.time < 0.5) {
        return '🌅 Dawn';
      }
      // s49: the golden-hour band (sun grazing the rim, warm fog) used to
      // read "Evening" while the world was visibly gold — the harness ?time
      // shots looked mislabelled. Sun < 0.3 up in the evening half = gold.
      return this.sunHeight < 0.3 ? '🌇 Golden hour' : '🌇 Evening';
    }
    return '☀️ Day';
  }

  update(dt) {
    this.time = (this.time + dt / this.cycle) % 1;
    // Power cuts only matter at night
    this.powerTimer -= dt;
    if (this.powerTimer <= 0) {
      this.powerOn = !this.powerOn;
      this.powerTimer = this.powerOn
        ? 18 + Math.random() * 20
        : 7 + Math.random() * 6;
    }
    const ang = (this.time - 0.25) * Math.PI * 2;
    this.sunHeight = Math.sin(ang); // -1 midnight .. 1 noon
    const daylight = THREE.MathUtils.clamp(this.sunHeight * 1.6 + 0.25, 0, 1);
    this._night = 1 - daylight;

    // Monsoon overcast: main.js feeds rain intensity in via rainDim. Cloud
    // cover kills the direct sun, flattens and cools the ambient — a noon
    // downpour used to keep full-strength sun and crisp shadows.
    const rain = THREE.MathUtils.clamp(this.rainDim || 0, 0, 1);

    // Sun light direction (offset applied from the player position by main)
    this.sunOffset = new THREE.Vector3(Math.cos(ang) * 60, Math.max(this.sunHeight, 0.05) * 70 + 8, 24);
    this.sun.position.copy(this.sunOffset);
    // s18 rebalance: shadows used to read as faint haze because hemi (3.8 at
    // midday) was 2x the sun — a shadow only darkened ~33%, then ACES
    // compressed it further. Sun gain 1.85->2.55, hemi gain 3.3->2.5: shadow
    // floors drop to ~57% of lit (was ~68%) while canyon floors stay lit by
    // hemi + the warm fill. s18lum.mjs surveys the road floor before/after.
    // s103 DAYLIGHT REBALANCE: noon total on a lit face was sun 2.7 + hemi 3.0
    // + fill 0.45 ~= 5.7x albedo — every wall rendered ACES(2.5+) ~= 0.9
    // "pastel toy" white and even the s103 deeper facade palette could not
    // survive it. Photographic noon: sun 1.32 / hemi 0.94 / fill 0.28 gives
    // lit-wall M ~ 2.2 (ACES ~0.72), shaded M ~ 1.2 (ACES ~0.5) — real
    // lit/shade contrast instead of a uniform wash. Night floor compensated
    // below (effNight adder 0.55 -> 0.73 keeps night hemi ~1.05, s71's
    // no-black-void number). Ridge field shader runs its own ~2.1 noon curve,
    // so city and mountains now agree instead of the city blowing 3x pastel.
    this.sun.intensity = (0.12 + daylight * 1.20) * (1 - rain * 0.72);
    // Low sun cuts through dust: deep amber at dawn/dusk, near-white at noon.
    // s47: the old lerp topped out at soft peach 0xffb066@57% — street shots
    // at time 0.72 had no gold in them at all. Two-stage: peach, then a
    // squared deep-amber pull that only bites near the horizon.
    // s81 GOLDEN HOUR CARRY: even the s47 curve measured peachy at the
    // label's own band (sunHeight 0.25: stage1 47%, deep stage 18%) and the
    // neutral ambient rivalled the sun, so lit faces averaged to dull brown
    // (s80_golden). The deep-amber stage now bites through the whole
    // low-sun band and the end colour is the deeper dust-forward 0xff7a30.
    const sunWarmth = 1 - THREE.MathUtils.clamp(this.sunHeight * 1.8, 0, 1);
    // s81c: warm light is photometrically dimmer (amber kills green/blue),
    // so the golden band sank below the accepted luminance even with the
    // ambient lift. The low sun BLAZES on whatever it does reach — key a
    // direct-share boost to the same band; noon (sunWarmth 0) untouched.
    // (First draft of this line sat ABOVE the sunWarmth declaration — a TDZ
    // ReferenceError every single frame, swallowed by tick's 3-shot
    // try/catch, which killed half of step() including every neon/sign dial
    // downstream. Found via the swallowed 'tick error:' console channel,
    // tools/s81_tickerr.mjs.)
    this.sun.intensity *= 1 + sunWarmth * 0.35;
    this.sun.color.setHex(0xfff1dc).lerp(new THREE.Color(0xffa055), sunWarmth * 0.85)
      .lerp(new THREE.Color(0xff7a30), sunWarmth * sunWarmth * 0.85);
    // Sky+bounce fill. The old curve (0.42 + daylight*0.95) left shadowed
    // street canyons at 15-25/255 luminance from mid-morning to mid-evening
    // (sunHeight 0.3-0.7, s12 evidence) — the sun was fully blocked by
    // facades and the ambient could not carry the street, so "Day" read as
    // night with a navy cast. Real canyon shade lives on sky + facade
    // bounce, so ambient must carry most of the daytime street.
    this.hemi.intensity = (0.32 + daylight * 0.62) * (1 - rain * 0.55) + rain * 0.7 * daylight + rain * 0.16;
    // s47 GOLDEN HOUR: with the sun low, real streets go WARM and the ambient
    // share drops — the old mix (hemi 1.87 neutral + peachy sun 1.55) averaged
    // into flat gray "overcast dim" light with zero gold in it (s47
    // golden_sunward verdict). Now: the low-sun window trims the ambient and
    // tints it dust-warm, so the sun's amber actually reads on lit faces.
    // s81b: 0.45 still left the ambient at ~48% of the direct share — lit
    // facades stayed pale. s81c: but 0.6 just DIMMED the canyon — in a
    // north-looking street the visible facades face away from the western
    // sun, so cutting ambient darkened shaded faces without warming anything
    // (s80_golden verdict: darker, not warmer). The low-sun trim stays mild;
    // the warmth must ride the ambient COLOUR (below), which is what lights
    // faces the sun never touches.
    this.hemi.intensity *= (1 - sunWarmth * 0.35) * (1 + sunWarmth * 0.35);
    // Day fill: warm dust-grey (KTM shade bounce is dust-colored, not
    // sky-blue). The old 0xc9d6de read navy-violet on shadowed asphalt.
    // Rain pushes it overcast-gray.
    // s81c GOLDEN HOUR: the warm fill was 0xd9b088 @ ~0.25 in the golden
    // band — the "warm dust-grey" measured as neutral grey, so every
    // non-sun-facing facade stayed colourless (the s81b darker-not-warm
    // verdict traced here). The shade bounce IS the golden-hour light for
    // most street faces: lean it to real amber-cream and let sunWarmth
    // reach it almost fully by the time the label fires.
    this.hemi.color.setHex(0xd3d6cb).lerp(new THREE.Color(0x3e4e82), this.effNight)
      .lerp(new THREE.Color(0x9aa7b4), rain * 0.7)
      .lerp(new THREE.Color(0xe8a268), sunWarmth * 0.8 * (1 - this.effNight));
    if (this.groundMat) this.hemi.groundColor.copy(this.groundMat.color).lerp(new THREE.Color(0x3a2f26), this.effNight * 0.6);

    // Sky: blend night -> sunset -> day.
    // The old sky used `daylight` (sunHeight*1.6+0.25) directly, so with the
    // sun still ~10deg up (time 0.72, sunHeight 0.18 -> daylight 0.55) the
    // sky was already 45% night navy with stars out — 40 minutes before
    // sunset read as full night (s16dusk evidence). Real sky holds bright
    // until the sun is nearly on the horizon, then falls through sunset.
    const skyDaylight = THREE.MathUtils.smoothstep(this.sunHeight, -0.10, 0.16);
    // s24: the s16 fix brightened the SKY at dawn/dusk but every NATURAL-light
    // consumer (hemi tint, fog night lerp, ridge nightK, stars, dome horizon)
    // still ran off _night — sun 7 deg up left the world at 55% night navy
    // UNDER a 95%-day sky ("dawn reads as night", s24 evidence). effNight
    // tracks the sky curve for those; artificial night systems (lamps, neon,
    // windows, headlights) keep _night, which keys on real darkness.
    this.effNight = 1 - skyDaylight;
    // s71 NIGHT VOID: the night hemi floor was intensity 0.5 x warmth-trim
    // 0.68 = 0.34, and the tint lerped to dark navy 0x2a3560 (lum ~0.2) —
    // effective ambient ~0.07. Thamel centre hides it behind lamps/neon/
    // shopfront glow, but any unlit stretch (measured west-road probe,
    // tools/s71nightprobe.mjs: hemi 0.34 x 2a3560) rendered as a black void
    // with floating glowing-window rectangles. Lift the floor on the sky
    // curve (effNight is 0 through dusk, so the s16 dusk verdict is
    // untouched) and lighten the night tint to moonlit-navy 0x3e4e82.
    // Pools/neon/windows stay far brighter: the moody contrast survives.
    this.hemi.intensity += this.effNight * 0.73;
    const c = this._c.copy(SKY_NIGHT).lerp(SKY_DAY, skyDaylight);
    // Warm band used to die by |sunHeight|*4, so 0.28 (sun 0.19 up) got NO
    // sunset tint — dawn read as a hazy blue day while windows glowed.
    // Widening to *2.6 still wasn't enough: the band was then multiplied by
    // `daylight`, which collapses in exactly the low-sun window it exists
    // for (max ~0.17 opacity — invisible; s16dusk evidence). Key it to the
    // sky daylight curve instead: full colour through the low-sun period,
    // fading only once the sky itself is going navy, never orange at night.
    // The uniform lerp is kept MODEST (0.3): a dome-wide flat wash read as
    // mauve plastic (s16dusk evidence). The strong directional burn lives
    // in the dome shader (uSunsetK), hugging the horizon on the sun's side.
    const sunsetAmt = THREE.MathUtils.clamp(1 - Math.abs(this.sunHeight) * 2.3, 0, 1);
    this.sunsetK = sunsetAmt;
    c.lerp(SKY_SUNSET, sunsetAmt * 0.3 * THREE.MathUtils.clamp(skyDaylight * 1.9, 0, 1));
    this.sky.copy(c);
    if (this.fog) {
      // Valley haze: a touch warmer than the sky, so rooftops melt into the
      // horizon instead of standing out as gray slabs.
      this.fog.color.copy(c).lerp(FOG_DUST, 0.45 * (1 - this.effNight)).lerp(FOG_NIGHT, this.effNight * 0.4);
      // s47 GOLDEN HOUR: dusk fog goes dusty-amber (dust forward-scatters the
      // low sun hard). Keyed to sunsetAmt AND sky daylight so it never tints
      // the night navy.
      // s81: keyed to sunsetAmt alone the tint was ~0.15 at the golden band
      // (sunsetAmt collapses as the sun rises past the rim) — the haze stayed
      // neutral grey while the light went amber. Take the stronger of the
      // two low-sun keys so the band holds dust-gold without ever ambering
      // the night navy.
      // s83: the golden band's fog was still 9% amber at time 0.70 (uniform
      // dump [115,130,156]) because sunWarmth has spent most of its range by
      // 25 deg elevation — yet that IS the game's "Golden hour" label band and
      // the ridge giants melt ~65% into exactly this tone (west2 decomposition:
      // the melt, not the body, owned the verdict). Widen the sunWarmth share
      // so the band's veil goes dust-gold; noon (sunWarmth 0) and night
      // ((1-effNight) gate) are untouched.
      const fogWarm = Math.max(sunsetAmt, sunWarmth * 1.35);
      this.fog.color.lerp(FOG_SUNSET, fogWarm * 0.42 * (1 - this.effNight));
    }

    // Windows glow at night — unless the power is out. The old linear
    // _night ramp had windows at ~half glow through late afternoon light
    // (bright-blue sky + fully lit windows read wrong in the s11 dawn shot);
    // smoothstep keeps them dark until daylight is genuinely fading.
    const glow = THREE.MathUtils.smoothstep(this._night, 0.5, 0.95) * (this.powerOn ? 1.25 : 0.05);
    // s99: peak raised 1.0 -> 1.25 — the emissive canvas now carries per-window
    // alpha variance (0.40-1.0, plus 42% dark rooms), so the MEAN dropped ~35%.
    // 1.25 restores most of the accepted lit-window punch while dark windows
    // stay dark; 1.45 was probed (s99_winprobe2) to blow near windows (4-5 m)
    // into frame-filling white slabs under bloom — far rows stayed legible.
    for (const m of this.buildingMats) m.emissiveIntensity = glow;
    // Headlights at night (spotlight, physical falloff)
    if (this.headlight) this.headlight.intensity = this._night * 60;
    if (this.groundMat) this.groundMat.color.lerpColors(GROUND_NIGHT, this.dayGround, daylight);
  }
}
