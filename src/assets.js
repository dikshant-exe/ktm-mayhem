import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

// Real CC0 assets, downloaded at build time into public/assets/models:
//  - Characters: "Animated Men / Women" by Quaternius (CC0), rigged GLBs with
//    embedded Idle/Walk/Run/Sitting clips.
//  - Vehicles: "Car Kit" by Kenney (CC0), GLBs with named wheel nodes.
//  - Cow & street dog: "Ultimate Animated Animals" by Quaternius (CC0).
//  - Background humans: "Background Posed Humans" by Quaternius (CC0),
//    static posed figures used for cheap drivers and crowd extras.
// See CREDITS.md.

const PATHS = {
  char: 'assets/models/char/',
  bg: 'assets/models/bg/',
  car: 'assets/models/car/',
  cow: 'assets/models/cow/',
  city: 'assets/models/city/',
};

const CHAR_FILES = [
  'Male_Casual', 'Male_Shirt', 'Male_LongSleeve',
  'Female_Casual', 'Female_Dress', 'Female_TankTop',
];

const BG_FILES = [
  'Male_Sitting', 'Male_Standing', 'Male_Walking', 'Male_LookingUp',
  'Female_Sitting', 'Female_Standing', 'Female_Walking', 'Female_Sitting_Cheering',
];

const CAR_FILES = [
  'sedan', 'sedan-sports', 'hatchback-sports', 'suv', 'suv-luxury',
  'taxi', 'van', 'delivery', 'truck', 'garbage-truck', 'ambulance', 'police',
];

const ANIMAL_FILES = ['Cow', 'Dog'];

// Nature kit (Quaternius, CC0) — street trees.
const NATURE_FILES = ['CommonTree_1', 'CommonTree_2', 'CommonTree_3'];

const WHEEL_FILES = ['wheel-default', 'wheel-dark'];

// Downtown City Megakit (Quaternius, CC0) — modular wall/window/roof/prop pieces.
export const CITY_FILES = [
  'Brick_Plain_1', 'Brick_Plain_3', 'Brick_Plain_4', 'Brick_Inset_Window',
  'Brick_Inset_Window_Curved', 'Brick_RedWhite_DoubleWindow', 'Brick_Window_Square_Single',
  'Brick_Window_CurvedDouble', 'Brick_TopTrim', 'Brick_BottomTrim', 'Brick_HalfTrim',
  'Brick_Ornament_Horizontal', 'Brick_CornerColumn_Bottom', 'Brick_CornerColumn_Center',
  'Brick_CornerColumn_Top', 'Brick_90Angle_L', 'Brick_90Angle_R', 'Brick_TopTrim_90Angle_L',
  'Brick_TopTrim_90Angle_R', 'Brick_InteriorWall_1', 'Metal_FirstFloor_Wall',
  'Metal_FirstFloor_Wall_1', 'Metal_FirstFloor_Window', 'Metal_FullWindow', 'Metal_Window',
  'Metal_Window_Half', 'Metal_Column_Bottom', 'Metal_Column_Center', 'Metal_Column_Top',
  'Metal_Plain_1', 'Metal_Plain_3', 'Door_1', 'Door_2', 'Door_3', 'DoorFrame_Wooden',
  'DoorFrame_Metal_Single', 'Roof_Slate_Center', 'Roof_Slate_Corner', 'Roof_SlateCornice_Center',
  'Sidewalk_Straight_3m', 'Sidewalk_Corner_Round_3m', 'Sidewalk_Planter', 'Prop_ACUnit',
  'Prop_Bollard', 'Prop_Planter_Single', 'Prop_ManholeCover', 'Prop_Drain',
  'Stairs_Entrance_Concrete', 'Entrance_Concrete_2x1', 'Street_2Lane',
  'Decal_Crosswalk', 'Trim_FirstFloor_Wall', 'Trim_FirstFloor_Window_001',
];

const loader = new GLTFLoader();

function load(url) {
  return new Promise((resolve, reject) => {
    loader.load(url, (gltf) => resolve(gltf), undefined,
      (err) => { console.warn('asset load failed:', url, err && (err.message || err)); reject(new Error('load failed: ' + url)); });
  });
}

async function loadAll(fileList, path, fail = () => null) {
  const gltfs = await Promise.all(fileList.map((f) => load(path + f + '.glb').catch(fail)));
  return fileList.map((f, i) => [f, gltfs[i]]).filter(([, g]) => g);
}

// Normalize a model to a target size and orientation.
// Returns a clone-ready template: { scene, height, radius }.
function normalize(scene, { targetHeight = null, targetLength = null, yaw = 0 } = {}) {
  const box = new THREE.Box3().setFromObject(scene);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  let scale = 1;
  if (targetHeight) scale = targetHeight / size.y;
  else if (targetLength) scale = targetLength / Math.max(size.z, 0.001);
  // Wrap in a group so the original scene transform is untouched: pivot at
  // the feet, facing +Z (the game's forward), standing on y=0.
  const g = new THREE.Group();
  scene.position.sub(center);
  scene.position.y += size.y / 2; // feet on the ground
  scene.rotation.y += yaw;
  g.add(scene);
  g.scale.setScalar(scale);
  g.updateMatrixWorld(true);
  return g;
}

// Clone a template deep (skeleton-safe) and, optionally, remap materials so
// clones don't share wreck/paint state.
function deepClone(template) {
  const clone = SkeletonUtils.clone(template);
  clone.traverse((o) => {
    if (o.isMesh || o.isSkinnedMesh) {
      if (Array.isArray(o.material)) o.material = o.material.map((m) => m.clone());
      else if (o.material) o.material = o.material.clone();
      if (o.isSkinnedMesh) o.frustumCulled = false;
    }
  });
  return clone;
}

// Plain Object3D.clone (no skeleton, shared materials — cheap for the many
// static kit modules a district needs).
function deepCloneFree(template) {
  return template.clone(true);
}

// Kit module clone at native size (materials shared — static geometry).
function kitClone(name) {
  const t = Assets.city[name];
  return t ? t.clone(true) : null;
}

class Rig {
  // Wraps an animated character: mixer + clips looked up by stem name
  // (Idle/Walk/Run/Sitting), tolerant of Man_/Female_ prefixes.
  constructor(scene) {
    this.scene = scene;
    this.mixer = new THREE.AnimationMixer(scene);
    this.clips = {};
    this.current = null;
  }
  attachClips(gltf) {
    this.mixer = new THREE.AnimationMixer(this.scene);
    for (const clip of gltf.animations) {
      const stem = clip.name.replace(/^(Man|Woman|Female|Male)_/, '');
      this.clips[stem] = clip;
    }
  }
  play(name, { fade = 0.22, speed = 1 } = {}) {
    if (this.current === name) return;
    const next = this.mixer.clipAction(this.clips[name]);
    if (!next) return;
    const prev = this.current ? this.mixer.clipAction(this.clips[this.current]) : null;
    next.reset().setEffectiveTimeScale(speed).fadeIn(fade).play();
    if (prev) prev.fadeOut(fade);
    this.current = name;
  }
  update(dt) {
    this.mixer.update(dt);
  }
}

export const Assets = {
  ready: false,
  chars: [],      // normalized templates (Group)
  bgs: {},        // pose name -> Group
  cars: {},       // file stem -> Group
  wheels: {},     // file stem -> Group (spare wheels for scooter/tempo builds)
  animals: {},    // stem -> { template, rig }
  city: {},       // Downtown City Megakit modules (native scale)
  trees: [],      // Nature kit trees, normalized to ~7m, feet at y=0

  async init() {
    if (this.ready) return;

    for (const [f, gltf] of await loadAll(CHAR_FILES, PATHS.char)) {
      const t = normalize(gltf.scene, { targetHeight: 1.72 });
      t.name = f;
      const rig = new Rig(t);
      rig.attachClips(gltf);
      this.chars.push({ template: t, rig });
    }

    for (const [f, gltf] of await loadAll(BG_FILES, PATHS.bg)) {
      // Sitting/standing poses come at native scale — normalizing a sitting
      // pose to 1.72m would stretch it. Just seat them on the ground.
      this.bgs[f] = normalize(gltf.scene, {});
    }

    for (const [f, gltf] of await loadAll(CAR_FILES, PATHS.car)) {
      this.cars[f] = normalize(gltf.scene, { targetLength: 4.2 });
    }

    for (const [f, gltf] of await loadAll(WHEEL_FILES, PATHS.car)) {
      this.wheels[f] = normalize(gltf.scene, { targetHeight: 0.62 });
    }

    for (const [f, gltf] of await loadAll(ANIMAL_FILES, PATHS.cow)) {
      const template = normalize(gltf.scene, { targetLength: f === 'Cow' ? 2.2 : 0.85 });
      const rig = new Rig(template);
      rig.attachClips(gltf);
      this.animals[f] = { template, rig };
    }

    // Downtown City Megakit modules (Quaternius, CC0) at native scale.
    for (const [f, gltf] of await loadAll(CITY_FILES, PATHS.city)) {
      this.city[f] = deepCloneFree(normalize(gltf.scene, {}));
    }

    // The Megakit colormap bakes dark maroon bricks; Thamel facades read as
    // soot under a strong sun. Re-paint the shared texture brighter once, so
    // every module (they share materials) lifts together.
    {
      const brightened = new Map();
      for (const t of Object.values(this.city)) {
        t.traverse((o) => {
          if (!o.isMesh) return;
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) {
            if (!m.map || brightened.has(m.map)) continue;
            const img = m.map.image;
            if (!img || !img.width) continue;
            const c = document.createElement('canvas');
            c.width = img.width; c.height = img.height;
            const ctx = c.getContext('2d');
            ctx.filter = 'brightness(1.5) saturate(0.92)';
            ctx.drawImage(img, 0, 0);
            const tex = new THREE.CanvasTexture(c);
            tex.colorSpace = m.map.colorSpace;
            tex.wrapS = m.map.wrapS;
            tex.wrapT = m.map.wrapT;
            tex.flipY = m.map.flipY;
            tex.name = (m.map.name || 'kit') + '_bright';
            brightened.set(m.map, tex);
          }
        });
        t.traverse((o) => {
          if (!o.isMesh) return;
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (let i = 0; i < mats.length; i++) {
            const m = mats[i];
            if (m.map && brightened.has(m.map)) {
              const repl = m.clone();
              repl.map = brightened.get(m.map);
              mats[i] = repl;
              if (Array.isArray(o.material)) o.material[i] = repl;
              else o.material = repl;
            }
          }
        });
      }
    }

    // Nature kit trees (Quaternius, CC0) — normalized to a 7m street tree.
    for (const [f, gltf] of await loadAll(NATURE_FILES, 'assets/models/nature/')) {
      this.trees.push(normalize(gltf.scene, { targetHeight: 7 }));
    }

    this.ready = this.chars.length > 0 && Object.keys(this.cars).length > 0;
    return this.ready;
  },

  // Random rigged character, ready to animate.
  cloneChar() {
    const pick = this.chars[Math.floor(Math.random() * this.chars.length)];
    const scene = deepClone(pick.template);
    const rig = new Rig(scene);
    rig.clips = pick.rig.clips;
    return { scene, rig };
  },

  // A specific rigged character (player uses a consistent outfit).
  cloneCharNamed(name) {
    const pick = this.chars.find((c) => c.template.name === name) || this.chars[0];
    const scene = deepClone(pick.template);
    const rig = new Rig(scene);
    rig.clips = pick.rig.clips;
    return { scene, rig };
  },

  cloneBg(pose) {
    const t = this.bgs[pose] || Object.values(this.bgs)[0];
    return deepClone(t);
  },

  randomBgPose() {
    const keys = Object.keys(this.bgs);
    return keys[Math.floor(Math.random() * keys.length)];
  },

  // Kenney car by name, returned facing +Z with feet on the ground and
  // per-instance materials. Wheels (nodes named wheel-*) get spun by the
  // vehicle physics; front wheels also steer.
  cloneCar(name, targetLength) {
    const t = this.cars[name];
    if (!t) return null;
    const scene = deepClone(t);
    if (targetLength) {
      const box = new THREE.Box3().setFromObject(scene);
      const size = box.getSize(new THREE.Vector3());
      scene.scale.multiplyScalar(targetLength / Math.max(size.z, 0.001));
      scene.updateMatrixWorld(true);
      // Re-seat on the ground after rescaling
      const box2 = new THREE.Box3().setFromObject(scene);
      scene.position.y -= box2.min.y;
      scene.position.x -= (box2.min.x + box2.max.x) / 2;
      scene.position.z -= (box2.min.z + box2.max.z) / 2;
    }
    const wheels = [];
    let body = null;
    scene.traverse((o) => {
      if (o.name && o.name.startsWith('wheel-')) wheels.push(o);
      if (!body && o.isMesh) body = o;
    });
    return { scene, wheels, body };
  },

  carNames() { return Object.keys(this.cars); },

  cloneWheel(name = 'wheel-default') {
    const t = this.wheels[name];
    if (!t) return null;
    return deepClone(t);
  },

  // City kit module, shared materials (static, cheap).
  kit(name) {
    return kitClone(name);
  },

  cloneAnimal(name) {
    const a = this.animals[name];
    if (!a) return null;
    const scene = deepClone(a.template);
    const rig = new Rig(scene);
    rig.clips = a.rig.clips;
    return { scene, rig };
  },
};
