import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';

// Post chain: MSAA render -> GTAO (desktop) -> bloom -> color grade -> output.
// OutputPass applies the renderer's ACES tone mapping + sRGB at the end, so
// everything upstream works in linear HDR — bloom thresholds are in linear
// units (1.0 = white), which is why only emissives catch it.

// Subtle split-tone grade: saturated mids, warm highlights, cool shadows,
// gentle vignette. Runs pre-tonemap in linear space, so keep the offsets tiny.
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    // s103: with the noon light stack halved the frame lost the ACES shoulder
    // that was (wrongly) doing the "look" — saturation/contrast carry it now.
    saturation: { value: 1.26 },
    warmth: { value: 1.15 },
    contrast: { value: 1.12 },
    vignette: { value: 0.38 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float saturation;
    uniform float warmth;
    uniform float contrast;
    uniform float vignette;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float g = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      c.rgb = mix(vec3(g), c.rgb, saturation);
      // Contrast S-curve around mid grey: flat light kills the read of mass,
      // this restores shadow depth without clipping the warm highs.
      c.rgb = (c.rgb - 0.18) * contrast + 0.18;
      float l = clamp(g, 0.0, 1.0);
      c.rgb += vec3(0.05, 0.014, -0.035) * l * warmth;         // warm highs
      // s95: the cool-low tint used to be full-strength at l=0, so every
      // crushed-black pixel got a pure navy ADD — the wet/dusk road sat at
      // luma≈0 over its whole area and the grade painted the street slab
      // navy-black (probes s95_passab: road (0,0,27) graded vs (17,13,7)
      // raw; GTAO innocent). The cool cast is for MILD shadow, not for
      // crushed black — taper it out below g≈0.09 so true blacks stay
      // neutral dark.
      float lowBand = (1.0 - l) * smoothstep(0.0, 0.09, g);
      c.rgb += vec3(-0.016, -0.008, 0.028) * lowBand * warmth; // cool lows
      vec2 d = vUv - 0.5;
      c.rgb *= 1.0 - vignette * dot(d, d);
      gl_FragColor = c;
    }`,
};

export function createPost(renderer, scene, camera, { coarse }) {
  const w = window.innerWidth, h = window.innerHeight;
  const rt = new THREE.WebGLRenderTarget(w, h, {
    type: THREE.HalfFloatType,
    samples: coarse ? 0 : 4, // MSAA — the composer bypasses canvas antialias
  });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));

  // Ambient occlusion grounds the wall-to-wall facades; too heavy for phones.
  let gtao = null;
  if (!coarse) {
    gtao = new GTAOPass(scene, camera, w, h);
    gtao.updateGtaoMaterial({ radius: 0.8, distanceExponent: 1.6, thickness: 1.0, scale: 1.3, samples: 16, screenSpaceRadius: false, distanceFallOff: 0.6 });
    gtao.updatePdMaterial({ radius: 6, samples: 12 });
    gtao.blendIntensity = 0.45;
    composer.addPass(gtao);
  }

  // Bloom only catches HDR >1.0: night neon, lamp heads, marker beams, the
  // sun. Lit walls / unlit paint sit at or below 1.0 and must NOT bloom.
  const bloom = new UnrealBloomPass(new THREE.Vector2(w, h), coarse ? 0.22 : 0.3, 0.35, 1.0);
  composer.addPass(bloom);

  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);
  composer.addPass(new OutputPass());
  composer.setSize(w, h);

  return {
    composer,
    bloom,
    grade,
    gtao,
    setSize(w2, h2) { composer.setSize(w2, h2); },
    setPixelRatio(p) { composer.setPixelRatio(p); },
  };
}
