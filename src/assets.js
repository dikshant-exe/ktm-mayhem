import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';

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
  qcar: 'assets/models/qcar/',
  scooter: 'assets/models/scooter/',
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

// s61 fleet swap: "Cars" by Quaternius (CC0) — real wheel arches, tucked
// wheels, faceted paint, recessed glass. Replaces the Kenney Car Kit as the
// passenger-car fleet (Kenney's slab bodies with proud white-puck wheels
// were the surviving "box vehicle" toy-tell — s61 street shots + probes:
// Kenney wheel nodes measure 1.29m world dia on a 4.4m car; body slabs run
// to the ground with NO arch cutouts). The OBJs (Google Drive, CC0) carry
// no per-object pivots, so every wheel mesh is re-pivoted at its own hub by
// prepQCarWheels; materials are plain-colour (no atlas), which the paint/
// soot/respray pipeline handles directly. Micro fleet stays Kenney for now.
const QCAR_FILES = ['Cop', 'NormalCar1', 'NormalCar2', 'SportsCar', 'SportsCar2', 'SUV', 'Taxi', 'Ambulance'];
// Which baked material is the BODY paint per model (repaint target).
const QCAR_PAINT = {
  NormalCar1: 'Blue', NormalCar2: 'LightBlue', SportsCar: 'Orange',
  SportsCar2: 'White', SUV: 'White', Taxi: 'Yellow',
};

const ANIMAL_FILES = ['Cow', 'Dog'];

// Nature kit (Quaternius, CC0) — street trees.
const NATURE_FILES = ['CommonTree_1', 'CommonTree_2', 'CommonTree_3'];

const WHEEL_FILES = ['wheel-default', 'wheel-dark'];

// Player/AI scooter: "low poly scooter" by Thomas Saint Pierre (s1pierro),
// Google Poly archive, CC-BY 3.0 (see CREDITS.md). Static mesh — wheels are
// part of the body, so no spin animation; the rider is posed on top.
const SCOOTER_FILES = ['low-poly-scooter'];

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

// OBJ loaders bake per-object world coords into each mesh with an identity
// transform — no pivots. The Quaternius cars name their wheel objects
// ('..._FrontLeftWheel_...', '..._BackWheels_...'), so group those meshes and
// re-pivot each physical wheel at its own hub, named wheel-front-left etc.
// The vehicle system spins wheel-* nodes about rotation.x and wraps 'front'
// ones in steering pivots — none of that works without a hub-centred pivot.
function prepQCarWheels(scene) {
  scene.updateMatrixWorld(true);
  const groups = new Map();
  const box = new THREE.Box3();
  const c = new THREE.Vector3();
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const m = /^(.*Wheel(?:s)?)/i.exec(o.name);
    if (!m) return;
    const key = m[1].replace(/[^A-Za-z]/g, '');
    box.setFromObject(o);
    box.getCenter(c);
    const side = c.x < -0.02 ? 'left' : c.x > 0.02 ? 'right' : 'centre';
    const gk = key + '|' + side;
    if (!groups.has(gk)) groups.set(gk, []);
    groups.get(gk).push(o);
  });
  for (const [gk, meshes] of groups) {
    const [key, side] = gk.split('|');
    const all = new THREE.Box3();
    for (const mesh of meshes) all.union(new THREE.Box3().setFromObject(mesh));
    const hub = all.getCenter(new THREE.Vector3());
    const pivot = new THREE.Group();
    pivot.name = `wheel-${/front/i.test(key) ? 'front' : 'rear'}-${side}`;
    pivot.position.copy(hub);
    scene.add(pivot);
    for (const mesh of meshes) pivot.attach(mesh); // preserves world transform
  }
  return scene;
}

// Clone a template deep (skeleton-safe) and, optionally, remap materials so
// clones don't share wreck/paint state.
export function deepClone(template) {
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
  qcars: {},      // s61 Quaternius fleet templates (wheel pivots prepped)
  wheels: {},     // file stem -> Group (spare wheels for scooter/tempo builds)
  animals: {},    // stem -> { template, rig }
  scooter: null,  // Poly scooter template (static, normalized to 1.8m)
  scooterRest: null, // shared merged-body material (vertex-coloured)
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

    // s61 Quaternius fleet: natural scale (the pack is authored at real-world
    // metres — 3.3-4.2m long), feet on the ground, +Z forward as loaded.
    for (const [f, gltf] of await loadAll(QCAR_FILES, PATHS.qcar)) {
      // s66: the ambulance is authored bigger than the micro fleet slot it
      // fills (3.2m tall as loaded) — pull it to the composed body's 4.8m
      // footprint so collision radius, lane width and parking bays still fit.
      this.qcars[f] = f === 'Ambulance'
        ? normalize(prepQCarWheels(gltf.scene), { targetLength: 4.8 })
        : normalize(prepQCarWheels(gltf.scene), {});
    }

    for (const [f, gltf] of await loadAll(WHEEL_FILES, PATHS.car)) {
      this.wheels[f] = normalize(gltf.scene, { targetHeight: 0.62 });
    }

    for (const [f, gltf] of await loadAll(SCOOTER_FILES, PATHS.scooter)) {
      // The Poly archive orients vehicles along +X; yaw it to the game's
      // +Z forward before normalizing (normalize bakes the box AFTER, but
      // measures it on the scene as loaded — so rotate the scene itself).
      gltf.scene.rotation.y -= Math.PI / 2;
      gltf.scene.updateMatrixWorld(true);
      const t = normalize(gltf.scene, { targetLength: 1.8 });
      t.name = f;
      this.scooter = this._consolidateScooter(t);
    }

    // Street-fleet repaint prep: the Car Kit bakes every part colour into one
    // shared 512px swatch texture — the toy paint job lives in those swatches.
    // Classify each model's UV cells (body paint vs cream window band) once,
    // then paintCar() bakes per-colour repainted textures (cached) so traffic
    // wears dusty street paint instead of catalogue colours.
    await this._classifyCars();

    // s66: remap the standalone wheels' ±axle sidewall faces to a planar
    // disc map inside a reserved atlas square, so the outer face can carry a
    // painted rim design. Before this, every sidewall face sampled a single
    // atlas point (Kenney's flat-colour mapping), and cloneWheel repainted
    // all non-rubber cells to one silver — the kerbside read was a flat
    // puck ("flat black disc", carried since s61). Runs AFTER _classifyCars
    // so the hub-cell classification sees the ORIGINAL UVs.
    for (const t of Object.values(this.wheels)) this._remapWheelDiscUV(t);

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

  // s77 HAIR PALETTE: two of the six templates ship golden/blond hair
  // (Female_Dress 0.21,0.16,0.03; Male_Shirt 0.35,0.26,0.06) and daylight
  // crowds kept resolving blondes — one plaza frame caught THREE (s77_crowd
  // verdict). In Kathmandu hair is overwhelmingly jet black to dark brown.
  // The Quaternius hair is a NAMED material (Hair/HairBase/Hair2), flat
  // colour, no texture — and materials are deep-cloned per clone, so tinting
  // here is per-instance safe. Rare lighter browns survive as variance.
  tintHair(model) {
    const HAIR = [0x14100d, 0x1a1410, 0x211a13, 0x2a1f16, 0x33261b, 0x0f0d0b];
    model.traverse((o) => {
      if (!(o.isMesh || o.isSkinnedMesh)) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!/^Hair/.test(m.name || '') || !m.color) continue;
        const c = new THREE.Color(HAIR[Math.floor(Math.random() * HAIR.length)]);
        m.color.copy(c).multiplyScalar(0.85 + Math.random() * 0.3);
      }
    });
  },

  // Random rigged character, ready to animate. The hero's outfit
  // (Male_LongSleeve — the green shirt + jeans GLB) is excluded so
  // pedestrians never spawn as clones of the player (s14 evidence: two peds
  // beside the player wore the exact same outfit and read as duplicates).
  cloneChar() {
    const pool = this.chars.length > 1
      ? this.chars.filter((c) => c.template.name !== 'Male_LongSleeve')
      : this.chars;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const scene = deepClone(pick.template);
    this.tintHair(scene); // s77: before any cloth tint reads m.color
    const rig = new Rig(scene);
    rig.clips = pick.rig.clips;
    return { scene, rig };
  },

  // A specific rigged character (player uses a consistent outfit).
  cloneCharNamed(name) {
    const pick = this.chars.find((c) => c.template.name === name) || this.chars[0];
    const scene = deepClone(pick.template);
    this.tintHair(scene); // s77: story givers / constables too — same crowd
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

  // The Poly scooter GLB ships 12 primitives, each with its own material —
  // every scooter on the road cost 12 body draw calls (~150+ across a busy
  // street). All 12 are FLAT COLOURS (no textures), so: bake each colour
  // into vertex colours, merge everything into TWO meshes — the paint
  // panels (their material stays per-instance so the paint shop respray
  // keeps working) and one shared vertex-coloured body (Assets.scooterRest,
  // shared across every scooter). 12 draws -> 2 per scooter.
  _consolidateScooter(t) {
    t.updateMatrixWorld(true);
    const inv = t.matrixWorld.clone().invert();
    const paintGeos = [], restGeos = [];
    let paintMat = null;
    const doomed = [];
    t.traverse((o) => {
      if (!o.isMesh || Array.isArray(o.material) || !o.material) return;
      const isPaint = /blue/i.test(o.material.name || '') && !/hard/i.test(o.material.name || '');
      let geo = o.geometry.clone();
      geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      if (geo.index) geo = geo.toNonIndexed();
      for (const attr of Object.keys(geo.attributes)) {
        if (attr !== 'position' && attr !== 'normal' && attr !== 'uv') geo.deleteAttribute(attr);
      }
      // Bake the flat base colour into vertex colours (Color is already
      // linear-managed, same space the renderer uses for material.color).
      const n = geo.attributes.position.count;
      const col = new Float32Array(n * 3);
      const c = o.material.color || new THREE.Color(0.8, 0.8, 0.8);
      for (let i = 0; i < n; i++) {
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      // All blue-family panels form the paint bucket (respray HSLs the
      // material, so every panel recolours together).
      if (isPaint) {
        paintGeos.push(geo);
        if (!paintMat) paintMat = o.material;
      } else restGeos.push(geo);
      doomed.push(o);
    });
    if (doomed.length < 2) return t;
    const merge = (geos) => {
      try { return geos.length ? BufferGeometryUtils.mergeGeometries(geos, false) : null; }
      catch (e) { return null; }
    };
    const restGeo = merge(restGeos);
    const paintGeo = merge(paintGeos);
    if (!restGeo && !paintGeo) return t;
    for (const o of doomed) o.parent.remove(o);
    if (!this.scooterRest) {
      this.scooterRest = new THREE.MeshStandardMaterial({
        vertexColors: true, roughness: 0.62, metalness: 0.08,
      });
      this.scooterRest.name = 'scooter-rest';
    }
    if (restGeo) {
      const mesh = new THREE.Mesh(restGeo, this.scooterRest);
      mesh.name = 'scooter-rest';
      mesh.castShadow = true;
      t.add(mesh);
    }
    if (paintGeo && paintMat) {
      paintMat.name = paintMat.name || 'blue';
      const mesh = new THREE.Mesh(paintGeo, paintMat);
      mesh.name = 'scooter-paint';
      mesh.castShadow = true;
      t.add(mesh);
    }
    return t;
  },

  // Kenney car by name, returned facing +Z with feet on the ground and
  // per-instance materials. Wheels (nodes named wheel-*) get spun by the
  // vehicle physics; front wheels also steer. `paint` (0xRRGGBB) resprays
  // the baked toy colour with a dusty street paint job.
  cloneCar(name, targetLength, paint = null) {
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
    if (paint != null) this.paintCar(scene, name, paint);
    const wheels = [];
    let body = null;
    scene.traverse((o) => {
      if (o.name && o.name.startsWith('wheel-')) wheels.push(o);
      if (!body && o.isMesh) body = o;
    });
    return { scene, wheels, body };
  },

  // s61: Quaternius fleet clone. Plain-colour materials — no atlas work, the
  // paint/soot/respray pipeline drives them directly. deepClone already gave
  // every mesh its own material instance (per-car damage soot + respray).
  cloneQCar(name, paint = null) {
    const t = this.qcars[name];
    if (!t) return null;
    const scene = deepClone(t);
    let paintMat = null;
    let barRed = null, barBlue = null;
    let tailMat = null, headMat = null;
    scene.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material;
      const nm = m.name || '';
      if (/^windows/i.test(nm)) {
        // recessed glass — dark smoked finish, sootable like the Kenney glass
        m.color.setHex(0x2a3440); m.roughness = 0.18; m.metalness = 0.55;
        m.name = 'smoked-glass';
      } else if (/^headlight/i.test(nm)) {
        // s68: the baked band used to keep 0.2 amber emissive pre-dial —
        // glowing gold stickers at noon (s68_cop_nose). Dark SMOKED GLASS:
        // low roughness so the sun glints off the wrap (the glint is what
        // reads "lamp" at a glance — bezel discs bolted over the band were
        // tried and read as stuck-on pucks); the night loop owns the glow.
        m.color.setHex(0x191d20); m.emissive.setHex(0xffc94d);
        m.emissiveIntensity = 0.05; m.roughness = 0.18; m.metalness = 0.45;
        m.name = 'qhead'; headMat = m;
      } else if (/^taillight/i.test(nm)) {
        m.color.setHex(0x5a1010); m.emissive.setHex(0xff2a2a);
        m.emissiveIntensity = 0.15; m.roughness = 0.35;
        m.name = 'qtail'; tailMat = m;
      } else if (name === 'Cop' && /^bluelights/i.test(nm)) {
        m.color.setHex(0x2b5fd9); m.emissive.setHex(0x2b5fd9);
        m.emissiveIntensity = 0.3; m.name = 'qbar-blue'; barBlue = o;
      } else if (name === 'Cop' && /^whitelights/i.test(nm)) {
        // the bar's middle segment (probe-tinted: cyan|white|magenta) — run it
        // red so the strip reads blue/red and police.js can flash the pair
        m.color.setHex(0xd8262e); m.emissive.setHex(0xd8262e);
        m.emissiveIntensity = 0.3; m.name = 'qbar-red'; barRed = o;
      } else if (QCAR_PAINT[name] && nm === QCAR_PAINT[name]) {
        if (paint != null) m.color.setHex(paint);
        m.roughness = 0.42; m.metalness = 0.15; // gloss street paint
        paintMat = m;
      }
    });
    const wheels = [];
    scene.traverse((o) => {
      if (o.name && o.name.startsWith('wheel-')) wheels.push(o);
    });
    return { scene, wheels, paint: paintMat, headMat, tailMat, lightbar: barRed && barBlue ? [barRed, barBlue] : null };
  },

  // s66: the Quaternius Public Transport ambulance (CC0, FBX->GLB via
  // FBX2glTF — the Drive file quota never reset, but the beep2bleep GitHub
  // mirror carries the pack's FBX). Named nodes FrontWheels/BackWheels are
  // re-pivoted by prepQCarWheels at load; this remaps its baked material
  // names to the street-fleet look. Lights (one material for all lamps)
  // goes dark lens — head/tail lens slabs are added by the vehicle builder.
  cloneAmbulance() {
    const t = this.qcars['Ambulance'];
    if (!t) return null;
    const scene = deepClone(t);
    scene.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        const nm = m.name || '';
        if (/^material$/i.test(nm)) {
          // the wheels' raw material — FBX2glTF bakes it as unnamed grey 0.8,
          // which read as white-painted wheels; dark rubber instead
          m.color.setHex(0x2e3236); m.roughness = 0.85; m.metalness = 0.05; m.name = 'amb-tyre';
        } else if (/^white$/i.test(nm)) {
          m.color.setHex(0xeceae4); m.roughness = 0.5; m.metalness = 0.1; m.name = 'amb-paint';
        } else if (/^red$/i.test(nm)) {
          m.color.setHex(0xb3202a); m.roughness = 0.55; m.metalness = 0.1; m.name = 'amb-stripe';
        } else if (/^windows/i.test(nm)) {
          m.color.setHex(0x2a3440); m.roughness = 0.18; m.metalness = 0.55; m.name = 'smoked-glass';
        } else if (/^grey$/i.test(nm)) {
          m.color.setHex(0x4a4f55); m.roughness = 0.7; m.metalness = 0.15; m.name = 'amb-trim';
        } else if (/^lights$/i.test(nm)) {
          m.color.setHex(0x2e3236); m.roughness = 0.4; m.metalness = 0.1; m.name = 'amb-lens';
        } else if (/^bumper/i.test(nm)) {
          m.color.setHex(0x2b3035); m.roughness = 0.8; m.metalness = 0.1; m.name = 'amb-bumper';
        }
      }
    });
    const wheels = [];
    scene.traverse((o) => {
      if (o.name && o.name.startsWith('wheel-')) wheels.push(o);
    });
    return { scene, wheels };
  },

  // ---- Car colormap classification & repaint (see init) ----

  // Histogram over a template's body meshes: cell 'cx,cy' -> { n, area }
  // where n = triangle count and area = summed UV triangle area. Both are
  // needed (s18): flat GLASS PANES are mapped to degenerate UV LINES — many
  // triangles, ~zero area — so tri-count alone classifies windows as the
  // dominant "paint", and real body swatches then never get resprayed at all.
  // Cell cy = floor(v*16) = the CANVAS band from the top (glTF UVs are
  // top-left origin and the texture uploads unflipped, flipY=false).
  // skipNamedWheel excludes wheel-* meshes (car templates); the standalone
  // wheel GLBs themselves are named wheel-* too, so they pass false.
  _carCellHist(t, skipNamedWheel = true, onlyNamedWheel = false) {
    const cells = {};
    t.traverse((o) => {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.uv) return;
      const isWheel = o.name && o.name.startsWith('wheel-');
      if (onlyNamedWheel && !isWheel) return;
      if (skipNamedWheel && isWheel) return;
      const uv = o.geometry.attributes.uv;
      const idx = o.geometry.index;
      const tris = idx ? idx.count / 3 : uv.count / 3;
      for (let f = 0; f < tris; f++) {
        const a = idx ? idx.getX(f * 3) : f * 3;
        const b = idx ? idx.getX(f * 3 + 1) : f * 3 + 1;
        const c = idx ? idx.getX(f * 3 + 2) : f * 3 + 2;
        const u0 = uv.getX(a), v0 = uv.getY(a), u1 = uv.getX(b), v1 = uv.getY(b), u2 = uv.getX(c), v2 = uv.getY(c);
        const area = 0.5 * Math.abs((u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0));
        const u = (u0 + u1 + u2) / 3;
        const v = (v0 + v1 + v2) / 3;
        const key = Math.min(15, Math.max(0, Math.floor(u * 16))) + ',' +
                   Math.min(15, Math.max(0, Math.floor(v * 16)));
        const e = cells[key] || (cells[key] = { n: 0, area: 0 });
        e.n++; e.area += area;
      }
    });
    return cells;
  },

  // Pull the shared colormap into a pixel buffer and classify every model.
  async _classifyCars() {
    // find one material map among the cars to source the texture image
    let srcTex = null;
    for (const t of Object.values(this.cars)) {
      t.traverse((o) => {
        if (!srcTex && o.isMesh && o.material && o.material.map) srcTex = o.material.map;
      });
      if (srcTex) break;
    }
    if (!srcTex || !srcTex.image || !srcTex.image.width) return;
    const img = srcTex.image;
    const cv = document.createElement('canvas');
    cv.width = img.width; cv.height = img.height;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    this._carMap = { canvas: cv, ctx, px: ctx.getImageData(0, 0, cv.width, cv.height), tex: srcTex };

    // RGB -> HSL hue (0..360) and helpers
    const hueOf = (r, g, b) => {
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      if (mx === mn) return -1;
      let h;
      if (mx === r) h = ((g - b) / (mx - mn)) % 6;
      else if (mx === g) h = (b - r) / (mx - mn) + 2;
      else h = (r - g) / (mx - mn) + 4;
      return ((h * 60) + 360) % 360;
    };
    const cellColor = (cx, cy) => {
      const cs = cv.width / 16;
      // Cell cy IS the canvas band from the top: glTF UVs are top-left
      // origin and the atlas uploads unflipped (flipY=false). The old
      // (15 - cy) flip sampled the mirrored swatch — every color gate below
      // was judging the wrong pixels (s18 pane UV probe).
      const x0 = Math.floor(cx * cs + cs * 0.4), y0 = Math.floor(cy * cs + cs * 0.4);
      let r = 0, g = 0, b = 0, n = 0;
      const span = Math.floor(cs * 0.2);
      for (let y = y0; y < y0 + span; y++) {
        for (let x = x0; x < x0 + span; x++) {
          const i = (y * cv.width + x) * 4;
          r += this._carMap.px.data[i]; g += this._carMap.px.data[i + 1]; b += this._carMap.px.data[i + 2]; n++;
        }
      }
      return [r / n, g / n, b / n];
    };

    this.carSkins = {};
    for (const [name, t] of Object.entries(this.cars)) {
      const hist = this._carCellHist(t);
      const entries = Object.entries(hist);
      if (!entries.length) continue;
      // Paint = EVERY body cell, chosen by its OWN colour role (s21 probe:
      // one fixed paint produced red roofs over catalogue-green hoods — the
      // old rule painted only the dominant COLUMN hue-matched, but these
      // models split one body colour across SEVERAL columns, and pale
      // white/silver bodies fell into the glass bucket entirely). Now:
      // a cell with real UV area is glass/smoked only if pale neutral-cool,
      // stays trim if dark (tyres, grilles) or amber lamp, and otherwise
      // joins the paint — any hue, any column. A respray is a whole-car job.
      // Pale cream/hueless cells with real area are BODY (white cars exist);
      // the grid-wide glass scan below only catches degenerate-UV panes that
      // graze cells with no area of their own.
      const byArea = entries.slice().sort((a, b) => b[1].area - a[1].area);
      const maxArea = byArea[0][1].area;
      const paint = [];
      for (const [k, e] of entries) {
        if (e.area < maxArea * 0.02) continue;
        const [cx, cy] = k.split(',').map(Number);
        const [r, g, b] = cellColor(cx, cy);
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const sat = mx === 0 ? 0 : (mx - mn) / mx;
        const hue = hueOf(r, g, b);
        // dark trim: tyres, grilles, bumpers in near-black — keep
        if (lum < 0.28 && sat < 0.3) continue;
        // amber headlamp cells — keep, but ONLY when small: the van's
        // saturated yellow BODY cells share this hue band, and lamps are
        // always minor-area swatches (s21 paintprobe: a bare hue gate left
        // the whole van in catalogue yellow)
        if (sat > 0.45 && lum > 0.5 && hue > 30 && hue < 75 && e.area < maxArea * 0.15) continue;
        paint.push(k);
      }
      // Glass = PALE cells anywhere in the atlas (not just histogram cells):
      // windshield/rear-pane quads are degenerate UV LINES whose pixels graze
      // several neighbouring swatches — the s19 carview showed a white band
      // INSIDE resprayed glass where the line crossed the atlas's white
      // swatch (suv cell 1,12 rgb 249,253,255: 1 tri, so the old n>=2 gate
      // skipped exactly the cell the band lived in). Classify the whole
      // 16x16 grid by colour: pale neutral-cool = smoked glass; saturated
      // pale-cream (hue 10-60) stays trim.
      const glass = [];
      // s39: the grid-wide darkening below paints pale cells DARK in the
      // baked skin. Fine for coloured bodies, fatal for the rescue-white
      // ambulance: Kenney's row-spanning panels (its box sides cross cells
      // 12,8-12,14) then gradient across darkened glass cells AND white
      // paint cells — black shards on a white box. Every real ambulance
      // pane passes the geometry glass-tag (census: cab windows 0.056-0.175,
      // box insets 0.067-0.234, windshield 0.27+ — all >= the 0.045 floor),
      // so its glass lives entirely in the merged smoked-glass bucket and
      // the skin keeps its cells untouched.
      if (name !== 'ambulance') {
        for (let cy = 0; cy < 16; cy++) {
          for (let cx = 0; cx < 16; cx++) {
            const k = cx + ',' + cy;
            if (paint.includes(k)) continue;
            const [r, g, b] = cellColor(cx, cy);
            const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
            const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            const sat = mx === 0 ? 0 : (mx - mn) / mx;
            const hue = hueOf(r, g, b);
            if (sat <= 0.4 && lum > 0.45 && (hue === -1 || hue <= 10 || hue >= 180)) glass.push(k);
          }
        }
      }
      // s35 TWO-TONE census: area-weighted mean world Y per body cell. Paint
      // cells living in the lowest band of the body (bumpers, rockers, wheel
      // arches) respray to DARK PLASTIC in _paintedCarTex — the one-colour
      // respray turned bumper+doors+roof into one seamless moulding, the #1
      // toy tell in the s35 lineup (9/10 visible vehicles read as
      // single-colour lumps; a real car has a darker underbody).
      const cellY = {};
      let ymin = 1e9, ymax = -1e9;
      t.updateMatrixWorld(true);
      t.traverse((o) => {
        if (!o.isMesh || !o.geometry.attributes.uv || !o.geometry.attributes.position) return;
        if (o.name && o.name.startsWith('wheel-')) return;
        const uvA = o.geometry.attributes.uv, posA = o.geometry.attributes.position;
        const idx = o.geometry.index;
        const tris = idx ? idx.count / 3 : uvA.count / 3;
        for (let f = 0; f < tris; f++) {
          const a = idx ? idx.getX(f * 3) : f * 3, b = idx ? idx.getX(f * 3 + 1) : f * 3 + 1, c = idx ? idx.getX(f * 3 + 2) : f * 3 + 2;
          const u = (uvA.getX(a) + uvA.getX(b) + uvA.getX(c)) / 3;
          const v = (uvA.getY(a) + uvA.getY(b) + uvA.getY(c)) / 3;
          const key = Math.min(15, Math.max(0, Math.floor(u * 16))) + ',' + Math.min(15, Math.max(0, Math.floor(v * 16)));
          // WORLD-space area, not UV area: the degenerate-UV sanitizer below
          // (and Kenney's flat-colour mapping itself) collapses panels to
          // zero-UV-area lines/points — the s35c probe measured 704/704 sedan
          // tris at UV area 0 post-init, which left the first census empty.
          const p = [a, b, c].map(i => new THREE.Vector3().fromBufferAttribute(posA, i).applyMatrix4(o.matrixWorld));
          const area = new THREE.Vector3().subVectors(p[1], p[0]).cross(new THREE.Vector3().subVectors(p[2], p[0])).length() * 0.5;
          const ys = [p[0].y, p[1].y, p[2].y];
          const e = cellY[key] || (cellY[key] = { w: 0, y: 0 });
          e.w += area; e.y += ((ys[0] + ys[1] + ys[2]) / 3) * area;
          ymin = Math.min(ymin, ...ys); ymax = Math.max(ymax, ...ys);
        }
      });
      const trim = [];
      const span = ymax - ymin;
      // s39: the two-tone census darkens cells by AREA-WEIGHTED MEAN Y, but
      // Kenney's atlas reuses one column for many panels (the ambulance's
      // white rear doors + orange stripe bands share cells 13,5-13,11 with
      // bumper swatches) — on the rescue-white ambulance that turned its
      // stripe bands into black plastic shards. Real ambulances are one
      // white body over a red stripe; skip the two-tone for it.
      if (span > 0 && name !== 'ambulance') {
        for (const k of paint) {
          const e = cellY[k];
          if (e && e.w > 0 && e.y / e.w < ymin + span * 0.3) trim.push(k);
        }
      }
      // s67: lamp faces are found FACE-level, not cell-level — every
      // Kenney face carries ZERO UV area (maxArea is 0 for every car, so
      // any cell-area size gate is a no-op). A lamp is a face with a tiny
      // UV span, a small WORLD footprint, and an amber pinned texel; see
      // _lampCellsFor. The remap gives the face its cell square so the
      // lens art painted into the skin (_paintedCarTex) shows.
      const lampCells = this._lampCellsFor(t);
      this.carSkins[name] = { paint, glass, trim, lamps: lampCells };
      if (lampCells.length) this._remapLampUVs(t, lampCells);

      // s34 GLASS TAGGING — must run BEFORE the sanitizer pins everything.
      // Kenney's glass panes are degenerate UV LINES (du ~ 0). Geometry alone
      // can't separate them from body panels (hood/doors are ALSO row-spanning
      // gradient lines) — but the TEXTURE can: a pane line samples PALE
      // swatch texels along its fixed-u column (that is WHY the raw GLB
      // renders pale glass), while body lines run down saturated paint
      // columns. Sample the atlas along each candidate line and tag the
      // large ones whose samples are mostly pale. mergeVehicleBody splits
      // these verts into a smoked-glass bucket.
      const paleTest = (u, v) => {
        const pxData = this._carMap.px.data;
        const x = Math.min(cv.width - 1, Math.max(0, Math.floor(u * cv.width)));
        const y = Math.min(cv.height - 1, Math.max(0, Math.floor(v * cv.height)));
        const i = (y * cv.width + x) * 4;
        const r = pxData[i], g = pxData[i + 1], b = pxData[i + 2];
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const sat = mx === 0 ? 0 : (mx - mn) / mx;
        return lum > 0.55 && sat < 0.4;
      };
      t.updateMatrixWorld(true);
      // s39 overtag gates. The pale-line test assumes body lines sample
      // SATURATED paint columns — true for coloured cars, false for white
      // rescue vehicles: the ambulance's roof (2.1 m2), roof hatch, box upper
      // panels and rear-face pieces all came back du~0 pale lines and got
      // split into the dark smoked-glass bucket (s39_amb_ab black shards).
      // Every legit pane in the fleet is vertical, inset from the tail, and
      // (on tall box micros) below the cargo-box beltline — measured on the
      // ambulance + sedan tag census, so gate all three.
      // Robust vehicle height: the 98th-percentile VERTEX y, not the bbox —
      // a stray high child (beacon stem) inflates the bbox and silently
      // disables the beltline gate (s39: glass=1 survived on tris at y 2.02).
      const ys = [];
      t.traverse((o) => {
        if (!o.isMesh || !o.geometry.attributes.position) return;
        if (o.name && o.name.startsWith('wheel-')) return;
        const pa = o.geometry.attributes.position;
        for (let i = 0; i < pa.count; i++) {
          ys.push(new THREE.Vector3().fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld).y);
        }
      });
      ys.sort((a, b) => a - b);
      const topY = ys.length ? ys[Math.floor(ys.length * 0.98)] : 0;
      const tallBelt = topY > 2.1 ? topY * 0.7 : Infinity;
      const vBox = new THREE.Box3().setFromObject(t);
      const tailZ = vBox.min.z + 0.15;
      t.traverse((o) => {
        if (!o.isMesh || !o.geometry.attributes.uv || !o.geometry.attributes.position) return;
        if (o.name && o.name.startsWith('wheel-')) return;
        // door-* meshes are solid panels, never glass (s39 ambulance rear
        // doors: 12 of 16 big tris tagged)
        if (o.name && /^door/i.test(o.name)) return;
        const uvA = o.geometry.attributes.uv, posA = o.geometry.attributes.position;
        const idx = o.geometry.index;
        const tris = idx ? idx.count / 3 : uvA.count / 3;
        const tag = new Float32Array(uvA.count);
        let tagged = 0;
        for (let f = 0; f < tris; f++) {
          const a = idx ? idx.getX(f * 3) : f * 3, b = idx ? idx.getX(f * 3 + 1) : f * 3 + 1, c = idx ? idx.getX(f * 3 + 2) : f * 3 + 2;
          const us = [uvA.getX(a), uvA.getX(b), uvA.getX(c)];
          const vs = [uvA.getY(a), uvA.getY(b), uvA.getY(c)];
          const du = Math.max(...us) - Math.min(...us);
          if (du > 0.03) continue;
          // world-space area via the mesh matrix (templates are static)
          const p = [a, b, c].map(i => new THREE.Vector3().fromBufferAttribute(posA, i).applyMatrix4(o.matrixWorld));
          const e1 = new THREE.Vector3().subVectors(p[1], p[0]);
          const e2 = new THREE.Vector3().subVectors(p[2], p[0]);
          const xprod = e1.clone().cross(e2);
          const area = xprod.length() * 0.5;
          if (area < 0.045) continue;
          const nrm = xprod.normalize();
          // no horizontal pane exists — roofs, hatches and bonnet tops are
          // always body
          if (Math.abs(nrm.y) > 0.7) continue;
          const cy = (p[0].y + p[1].y + p[2].y) / 3;
          const cz = (p[0].z + p[1].z + p[2].z) / 3;
          // the tail face of a box body is all panel — the sedan's rear
          // window rides ~1 m forward of it, micro cargo pieces sit ON it
          if (nrm.z < -0.7 && cz < tailZ) continue;
          // tall box micros: glass stops at the cargo-box beltline
          if (cy > tallBelt) continue;
          // sample the atlas down the line's fixed-u column
          const uMid = us.reduce((x, y) => x + y, 0) / 3;
          const v0 = Math.min(...vs), v1 = Math.max(...vs);
          let pale = 0;
          const N = 10;
          for (let s = 0; s < N; s++) {
            if (paleTest(uMid, v0 + ((v1 - v0) * s) / (N - 1))) pale++;
          }
          if (pale >= N * 0.6) {
            for (const i of [a, b, c]) tag[i] = 1;
            tagged++;
          }
        }
        if (tagged) o.geometry.setAttribute('glass', new THREE.BufferAttribute(tag, 1));
      });

      // Degenerate-UV sanitizer. The s19 span probe showed EVERY runaway tri
      // is a u-DEGENERATE LINE (du = 0.00 — windshield panes, bumper detail
      // strips, s18's pane finding): their fixed-u column can sit on a swatch
      // COLUMN BOUNDARY, and the line then samples adjacent swatches' edge
      // pixels down its length — the sedan bumper's RGB confetti. The pixel
      // raycast measured the confetti faces at dv 0.117-0.150, so the first
      // gate (0.15) missed them; one swatch cell is 1/16 = 0.0625, and no
      // intentional line spans more than one — gate at 0.08. Snap such tris
      // to a single sample point in the tri centroid's cell (a zero-area UV
      // line can't carry a real gradient anyway).
      t.traverse((o) => {
        if (!o.isMesh || !o.geometry || !o.geometry.attributes.uv) return;
        if (o.name && o.name.startsWith('wheel-')) return;
        const uv = o.geometry.attributes.uv;
        const idx = o.geometry.index;
        const tris = idx ? idx.count / 3 : uv.count / 3;
        let fixed = 0;
        for (let f = 0; f < tris; f++) {
          const a = idx ? idx.getX(f * 3) : f * 3;
          const b = idx ? idx.getX(f * 3 + 1) : f * 3 + 1;
          const c = idx ? idx.getX(f * 3 + 2) : f * 3 + 2;
          const us = [uv.getX(a), uv.getX(b), uv.getX(c)];
          const vs = [uv.getY(a), uv.getY(b), uv.getY(c)];
          const du = Math.max(...us) - Math.min(...us);
          const dv = Math.max(...vs) - Math.min(...vs);
          // Pin any tri whose u-range CROSSES a swatch COLUMN boundary. On a
          // flat-colour atlas a panel legitimately spanning two columns is
          // impossible (it would paint a hard vertical seam), so a crossing
          // tri is always sampling two unrelated swatches — under mip
          // minification that's the headlamp RGB confetti, whose faces turned
          // out to be only ~6 texels wide (du ≈ 0.02-0.03), below every span
          // gate (s19 carE/carF). Row-crossing (v) stays legal: that's
          // Kenney's gradient-band mapping.
          const crossesCol =
            Math.floor(Math.min(...us) * 16) !== Math.floor(Math.max(...us) * 16);
          const line = du <= 0.02;
          const both = du > 0.15 && dv > 0.15;
          if (!crossesCol && !line && !both) continue;
          const cu = us.reduce((x, y) => x + y, 0) / 3;
          const cvv = vs.reduce((x, y) => x + y, 0) / 3;
          const uPin = (Math.floor(cu * 16) + 0.5) / 16; // cell interior, off boundaries
          for (const vi of [a, b, c]) uv.setXY(vi, uPin, line || both ? cvv : uv.getY(vi));
          fixed++;
        }
        if (fixed) { uv.needsUpdate = true; }
      });
    }

    // Wheels: split each wheel mesh's atlas cells into TYRE vs HUB by colour.
    // (s36 rewrite — the old pale-cell gates never fired: wheel tris carry
    // ZERO UV area under Kenney's flat-colour mapping, so the `area < 8`
    // gates discarded every cell, and hub cells aren't reliably pale anyway
    // — taxi/wheel-dark hubs sit at lum 0.41-0.53, under the 0.5 gate.)
    // Measured cells per template: one dark near-neutral column (tyre,
    // lum 0.22-0.28) + one lighter blue-grey column (hub, lum 0.41-0.97).
    // Rule: dark near-neutral = tyre, anything else the wheel samples = hub.
    const wheelCellSplit = (hist) => {
      const hub = [];
      for (const [k, e] of Object.entries(hist)) {
        if (e.n < 10) continue; // noise tri count, not a real swatch
        const [cx, cy] = k.split(',').map(Number);
        const [r, g, b] = cellColor(cx, cy);
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const sat = mx === 0 ? 0 : (mx - mn) / mx;
        if (lum < 0.32 && sat < 0.3) continue; // rubber
        hub.push(k);
      }
      return hub;
    };
    this.wheelSkins = {};
    for (const [name, t] of Object.entries(this.wheels)) {
      const hub = wheelCellSplit(this._carCellHist(t, false));
      if (hub.length) this.wheelSkins[name] = hub;
    }
    // Built-in wheel meshes (car kit GLBs carry their own wheel-* nodes):
    // classify hub cells per CAR so paintCar can swap them too.
    // s36 fix: this call used to pass skipNamedWheel=true, but the filter
    // runs BEFORE onlyNamedWheel — `skipNamedWheel && isWheel -> return`
    // dropped every wheel mesh and carWheelSkins stayed {} forever.
    this.carWheelSkins = {};
    for (const [name, t] of Object.entries(this.cars)) {
      const hub = wheelCellSplit(this._carCellHist(t, false, true));
      if (hub.length) this.carWheelSkins[name] = hub;
    }
  },

  // Build (or fetch from cache) a repainted colormap texture: paint cells
  // resprayed with `hex` (preserving the swatch's shading gradient), glass
  // cells darkened to smoked glass, everything else gently desaturated.
  // `forceGlass` cells are repainted to `hex` regardless of carSkins (used
  // for the standalone wheel-hub repaint). `hubCells` are repainted to a
  // fixed dark metal (used for cars' BUILT-IN wheel nodes, which share the
  // car atlas — hubs must go dark, not take the body paint).
  _paintedCarTex(name, hex, forceGlass = null, hubCells = null, paintCells = true) {
    const key = name + ':' + hex.toString(16) + (hubCells ? ':hubs' : '') + (paintCells ? '' : ':native');
    if (!this._skinCache) this._skinCache = new Map();
    const hit = this._skinCache.get(key);
    if (hit) return hit;
    if (this._skinCache.size > 140) this._skinCache.clear();
    const skin = this.carSkins[name] || { paint: [], glass: [] };
    const glass = forceGlass || skin.glass;
    const src = this._carMap;
    const pr = (hex >> 16) & 255, pg = (hex >> 8) & 255, pb = hex & 255;
    const glassColor = forceGlass ? [pr, pg, pb] : [0x30, 0x39, 0x45];

    // process at native 512 then downscale to a 256 texture (flat colours
    // survive the downscale; 4x less VRAM per cached combo)
    const out = document.createElement('canvas');
    out.width = src.canvas.width; out.height = src.canvas.height;
    const octx = out.getContext('2d');
    const data = new ImageData(new Uint8ClampedArray(src.px.data), src.px.width, src.px.height);
    const d = data.data;
    const W = src.px.width, cs = W / 16;
    // paintCells=false: keep the model's NATIVE swatches (stripe, banding) and
    // only apply the wheel-hub repaint — for rescue vehicles whose one-hex
    // respray erases their identity stripes (s39 ambulance).
    const paintSet = paintCells ? new Set(skin.paint) : new Set();
    const glassSet = paintCells ? new Set(glass) : new Set();
    // s35 two-tone: low-band body cells (bumpers, rockers, arches) go dark
    // plastic instead of the body colour — keeps the shading gradient + grime.
    const trimSet = new Set(skin.trim || []);
    // mean luminance of each target cell (for gradient-preserving rescale)
    const cellMeanLum = (cx, cy) => {
      const x0 = Math.floor(cx * cs), y0 = Math.floor(cy * cs);
      let s = 0, n = 0;
      for (let y = y0; y < y0 + cs; y++) for (let x = x0; x < x0 + cs; x++) {
        const i = (y * W + x) * 4;
        s += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; n++;
      }
      return s / n;
    };
    const targets = new Map(); // cell -> [r,g,b]
    for (const k of paintSet) {
      const [cx, cy] = k.split(',').map(Number);
      targets.set(k, trimSet.has(k) ? [0x2b, 0x30, 0x35] : [pr, pg, pb]);
    }
    for (const k of glassSet) targets.set(k, glassColor);
    // s36: mid-silver, not near-black — at 0x565b61 the hub sat one step off
    // the tyre's luminance and wheels read as plain black donuts up close.
    // ~0xa6adb5 keeps well below the catalogue cream that read as toy caps.
    if (hubCells) for (const k of hubCells) targets.set(k, [0xa6, 0xad, 0xb5]);
    const lumScale = new Map();
    for (const k of targets.keys()) {
      const [cx, cy] = k.split(',').map(Number);
      lumScale.set(k, cellMeanLum(cx, cy));
    }
    const inv255 = 1 / 255;
    // s22 grime mottle for painted cells: two octaves of smooth value noise
    // (dust film, rain streaks, wax patches). The respray otherwise fills
    // each panel with ONE flat colour over the atlas gradient — up close the
    // bodies read as unwrapped plastic toys (vehicle_close verdict). Amount
    // is seeded per colour so the fleet doesn't wear identically.
    const seed = (hex ^ (name.length * 131)) | 0;
    const h2 = (x, y) => {
      let n = (Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177)) | 0;
      n = Math.imul(n ^ (n >>> 13), 1274126177);
      n ^= n >>> 16;
      return (n >>> 0) / 4294967295;
    };
    const vnoise = (x, y, cell) => {
      const ix = Math.floor(x / cell), iy = Math.floor(y / cell);
      const fx = x / cell - ix, fy = y / cell - iy;
      const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
      const a = h2(ix, iy), b = h2(ix + 1, iy), c = h2(ix, iy + 1), e = h2(ix + 1, iy + 1);
      return a + (b - a) * ux + (c - a) * uy + (a - b - c + e) * ux * uy;
    };
    const grime = (x, y) => 1 - 0.13 * vnoise(x, y, 9) - 0.07 * vnoise(x, y, 33);
    for (let y = 0; y < src.px.height; y++) {
      const vy = Math.min(15, Math.floor(y / cs)); // canvas band = cell cy
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const k = Math.min(15, Math.floor(x / cs)) + ',' + vy;
        const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        let r, g, b;
        if (targets.has(k)) {
          const [tr, tg, tb] = targets.get(k);
          const f = (lum / Math.max(1, lumScale.get(k))) * grime(x, y);
          r = tr * f; g = tg * f; b = tb * f;
        } else {
          // gentle global desaturation toward luma — knocks the catalogue
          // sheen off hubcaps, lights and trim that stay original
          r = d[i] + (lum - d[i]) * 0.18;
          g = d[i + 1] + (lum - d[i + 1]) * 0.18;
          b = d[i + 2] + (lum - d[i + 2]) * 0.18;
        }
        d[i] = r; d[i + 1] = g; d[i + 2] = b;
      }
    }
    octx.putImageData(data, 0, 0);

    // s67: real lens faces in the lamp cells (the UV remap in _classifyCars
    // spreads each lamp face across its cell, so this art is what street-
    // level kerbside shots actually see — was one flat mustard texel).
    const lampCells = (paintCells ? skin.lamps : null) || [];
    for (const k of lampCells) {
      const [cx, cy] = k.split(',').map(Number);
      const x0 = cx * cs, y0 = cy * cs;
      // dark bezel margin around the lens (housing)
      octx.fillStyle = '#4a4238';
      octx.fillRect(x0, y0, cs, cs);
      const in0 = cs * 0.14;
      const lx = x0 + in0, ly = y0 + in0, lw = cs - in0 * 2;
      const r = lw * 0.28;
      // amber lens with a lit centre — roundRect + radial gradient
      octx.beginPath();
      if (octx.roundRect) octx.roundRect(lx, ly, lw, lw, r);
      else octx.rect(lx, ly, lw, lw);
      const grad = octx.createRadialGradient(lx + lw * 0.42, ly + lw * 0.38, lw * 0.08, lx + lw / 2, ly + lw / 2, lw * 0.75);
      grad.addColorStop(0, '#ffd98a');
      grad.addColorStop(0.45, '#f4b04a');
      grad.addColorStop(1, '#9a5c1c');
      octx.fillStyle = grad;
      octx.fill();
      // specular dab (glass reflection, upper-left)
      octx.beginPath();
      octx.ellipse(lx + lw * 0.32, ly + lw * 0.28, lw * 0.14, lw * 0.08, -0.5, 0, Math.PI * 2);
      octx.fillStyle = 'rgba(255,255,255,0.55)';
      octx.fill();
      // lower inner shadow (lens sits in the housing)
      octx.beginPath();
      if (octx.roundRect) octx.roundRect(lx, ly, lw, lw, r);
      else octx.rect(lx, ly, lw, lw);
      const sh = octx.createLinearGradient(0, ly + lw * 0.55, 0, ly + lw);
      sh.addColorStop(0, 'rgba(0,0,0,0)');
      sh.addColorStop(1, 'rgba(0,0,0,0.32)');
      octx.fillStyle = sh;
      octx.fill();
    }
    const small = document.createElement('canvas');
    small.width = 256; small.height = 256;
    const sctx = small.getContext('2d');
    sctx.imageSmoothingEnabled = true;
    sctx.drawImage(out, 0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(small);
    tex.colorSpace = src.tex.colorSpace;
    tex.flipY = src.tex.flipY;
    tex.wrapS = src.tex.wrapS;
    tex.wrapT = src.tex.wrapT;
    tex.anisotropy = 4;
    tex.name = 'carSkin_' + key;
    this._skinCache.set(key, tex);
    return tex;
  },

  // Respray a cloned car scene: swap body materials' colormap for the
  // repainted one. Wheels keep their original texture (tires stay rubber).
  paintCar(scene, name, hex, paintCells = true) {
    if (!this._carMap || !this.carSkins) return;
    const tex = this._paintedCarTex(name, hex, null, null, paintCells);
    // built-in wheel nodes get their own skin: pale hub cells forced to
    // dark metal, so traffic doesn't ride on catalogue rim discs
    const cream = this.carWheelSkins && this.carWheelSkins[name];
    const wheelTex = cream && cream.length ? this._paintedCarTex(name, hex, null, cream) : tex;
    scene.traverse((o) => {
      if (!o.isMesh || !o.material || !o.material.map) return;
      const isWheel = o.name && o.name.startsWith('wheel-');
      if (isWheel) {
        o.material.map = wheelTex;
        o.material.needsUpdate = true;
        return;
      }
      o.material.map = tex;
      o.material.needsUpdate = true;
    });
  },


  carNames() { return Object.keys(this.cars); },

  // Wheel clone with the pale cream hub repainted mid-silver metal (cached
  // texture per wheel file — every wheel shares it; s36 lifted 0x565b61,
  // which read as a black donut, to a visible steel rim).
  cloneWheel(name = 'wheel-default') {
    const t = this.wheels[name];
    if (!t) return null;
    const clone = deepClone(t);
    const tex = this._wheelSkin(name);
    if (tex) {
      clone.traverse((o) => {
        if (!o.isMesh || !o.material || !o.material.map) return;
        o.material.map = tex;
        o.material.needsUpdate = true;
      });
    }
    return clone;
  },

  // ---- s66 wheel disc map ----
  // Reserved atlas square for the disc map: atlas cells (cols 0-5) x
  // (rows 0-5), i.e. u,v 0..0.375. wheel-default occupies cells
  // {5,13}x{8..11}, wheel-dark {5,7}x{8..11} — nothing of either wheel
  // lands in this square.
  _wheelDiscBox: { u0: 0.1875, v0: 0.1875, half: 0.172 },

  // Planar-map every ±axle-facing sidewall triangle's UVs into the reserved
  // square, centred with radius = the face's max hub radius. Faces on both
  // ends share one map (the design is angularly symmetric, so the mirrored
  // parametrisation on the far face is invisible). Vertex sets of the
  // flat/bevel/tread groups are disjoint in the Kenney GLB (verified), but
  // the remap still skips any vertex that also belongs to a non-flat tri.
  // s67: lamp cells = the cells that small amber WORLD faces pin into.
  // A lamp face: UV span < 0.02 (Kenney pins it to a point), world area
  // < 0.06 m2 (keeps taxi/van gold BODY quads out — they pin the same
  // amber-family texels but cover decimetres), pinned texel amber-family
  // (same hue window as the old paint-exclusion gate).
  _lampCellsFor(root) {
    if (!this._carMap) return [];
    const px = this._carMap.px.data, W = this._carMap.canvas.width;
    root.updateMatrixWorld(true);
    const cells = new Set();
    const pv = new THREE.Vector3();
    root.traverse((o) => {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.uv ||
          !o.geometry.attributes.position) return;
      if (o.name && o.name.startsWith('wheel-')) return;
      const g = o.geometry;
      const pos = g.attributes.position, uv = g.attributes.uv, idx = g.index;
      const tris = idx ? idx.count / 3 : pos.count / 3;
      for (let f = 0; f < tris; f++) {
        const vi = [0, 1, 2].map((c) => (idx ? idx.getX(f * 3 + c) : f * 3 + c));
        const us = vi.map((i) => uv.getX(i)), vs = vi.map((i) => uv.getY(i));
        const du = Math.max(...us) - Math.min(...us);
        const dv = Math.max(...vs) - Math.min(...vs);
        if (du + dv > 0.02) continue;
        const P = vi.map((i) => pv.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).clone());
        const e1 = new THREE.Vector3().subVectors(P[1], P[0]);
        const e2 = new THREE.Vector3().subVectors(P[2], P[0]);
        const area = e1.cross(e2).length() * 0.5;
        if (area > 0.06 || area < 1e-6) continue;
        const cu = (us[0] + us[1] + us[2]) / 3, vv = (vs[0] + vs[1] + vs[2]) / 3;
        const x = Math.min(W - 1, Math.max(0, Math.floor(cu * W)));
        const y = Math.min(W - 1, Math.max(0, Math.floor(vv * W)));
        const i = (y * W + x) * 4;
        const r = px[i], gg = px[i + 1], b = px[i + 2];
        const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), d = mx - mn;
        const lum = (0.299 * r + 0.587 * gg + 0.114 * b) / 255;
        const sat = mx === 0 ? 0 : d / mx;
        let h; if (d === 0) h = -1; else if (mx === r) h = ((gg - b) / d) % 6; else if (mx === gg) h = (b - r) / d + 2; else h = (r - gg) / d + 4;
        const hue = ((h * 60) + 360) % 360;
        if (sat > 0.45 && lum > 0.5 && hue > 30 && hue < 75) {
          cells.add(Math.min(15, Math.max(0, Math.floor(cu * 16))) + ',' + Math.min(15, Math.max(0, Math.floor(vv * 16))));
        }
      }
    });
    return [...cells];
  },

  // s67: planar-map the lamp cube faces pinned inside `lampCells` across
  // their own cell square (same degeneracy class as the wheel sidewalls:
  // every lamp face samples one texel). Each FACE maps by its own plane —
  // wide lamp -> wide lens, because the art is drawn to fill the cell and
  // the mapping is per-axis normalised.
  _remapLampUVs(root, lampCells) {
    root.updateMatrixWorld(true);
    const cells = new Set(lampCells);
    root.traverse((o) => {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.uv ||
          !o.geometry.attributes.position) return;
      if (o.name && o.name.startsWith('wheel-')) return;
      const g = o.geometry;
      const pos = g.attributes.position, uv = g.attributes.uv, idx = g.index;
      const tris = idx ? idx.count / 3 : pos.count / 3;
      const pv = new THREE.Vector3();
      const wp = new THREE.Vector3();
      let changed = 0;
      for (let f = 0; f < tris; f++) {
        const vi = [0, 1, 2].map((c) => (idx ? idx.getX(f * 3 + c) : f * 3 + c));
        const us = vi.map((i) => uv.getX(i)), vs = vi.map((i) => uv.getY(i));
        const cu = (us[0] + us[1] + us[2]) / 3, cvv = (vs[0] + vs[1] + vs[2]) / 3;
        const key = Math.min(15, Math.max(0, Math.floor(cu * 16))) + ',' +
                    Math.min(15, Math.max(0, Math.floor(cvv * 16)));
        if (!cells.has(key)) continue;
        // only the pinned sticker faces (a real lens-mapped tri doesn't exist
        // in the raw GLB — spans here are 0..0.03)
        const du = Math.max(...us) - Math.min(...us);
        const dv = Math.max(...vs) - Math.min(...vs);
        if (du + dv > 0.08) continue;
        // face plane: dominant normal axis from world positions
        const P = vi.map((i) => wp.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).clone());
        const e1 = new THREE.Vector3().subVectors(P[1], P[0]);
        const e2 = new THREE.Vector3().subVectors(P[2], P[0]);
        const n = e1.clone().cross(e2);
        const axes = [0, 1, 2].sort((a, b) => Math.abs(n.getComponent(b)) - Math.abs(n.getComponent(a)));
        const [a1, a2] = axes.slice(1); // the two in-plane axes
        const c1 = P.map((p) => p.getComponent(a1));
        const c2 = P.map((p) => p.getComponent(a2));
        const m1 = (Math.min(...c1) + Math.max(...c1)) / 2;
        const m2 = (Math.min(...c2) + Math.max(...c2)) / 2;
        const r1 = Math.max(...c1.map((x) => Math.abs(x - m1))) || 1e-6;
        const r2 = Math.max(...c2.map((x) => Math.abs(x - m2))) || 1e-6;
        const cx = Math.floor(cu * 16) + 0.5, cy = Math.floor(cvv * 16) + 0.5;
        for (let k = 0; k < 3; k++) {
          const f1 = (P[k].getComponent(a1) - m1) / r1;
          const f2 = (P[k].getComponent(a2) - m2) / r2;
          // 0.42 margin keeps the mapping off the cell boundaries
          uv.setXY(vi[k], (cx + f1 * 0.42) / 16, (cy + f2 * 0.42) / 16);
        }
        changed++;
      }
      if (changed) uv.needsUpdate = true;
    });
  },

  _remapWheelDiscUV(root) {
    root.updateMatrixWorld(true);
    const box = this._wheelDiscBox;
    root.traverse((o) => {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.uv ||
          !o.geometry.attributes.normal) return;
      const g = o.geometry;
      const pos = g.attributes.position, nrm = g.attributes.normal, uv = g.attributes.uv;
      const idx = g.index;
      const tris = idx ? idx.count / 3 : pos.count / 3;
      const comp = (attr, vi, a) => attr.getX
        ? (a === 0 ? attr.getX(vi) : a === 1 ? attr.getY(vi) : attr.getZ(vi))
        : attr.getComponent(a);
      // axle axis = the dominant |normal| component across the mesh
      const axisSum = [0, 0, 0];
      for (let f = 0; f < tris; f++) for (let c = 0; c < 3; c++) {
        const vi = idx ? idx.getX(f * 3 + c) : f * 3 + c;
        axisSum[0] += Math.abs(comp(nrm, vi, 0));
        axisSum[1] += Math.abs(comp(nrm, vi, 1));
        axisSum[2] += Math.abs(comp(nrm, vi, 2));
      }
      const axis = axisSum.indexOf(Math.max(...axisSum));
      const perp = [0, 1, 2].filter((a) => a !== axis);
      const flatVerts = new Set(), otherVerts = new Set(), flatTris = [];
      for (let f = 0; f < tris; f++) {
        const vi = [0, 1, 2].map((c) => (idx ? idx.getX(f * 3 + c) : f * 3 + c));
        const nx = vi.reduce((s, i) => s + Math.abs(comp(nrm, i, axis)), 0) / 3;
        const set = nx > 0.92 ? flatVerts : otherVerts;
        for (const i of vi) set.add(i);
        if (nx > 0.92) flatTris.push(vi);
      }
      if (!flatTris.length) return;
      // Centre on the flat faces' own cross-section bbox — NOT the origin:
      // the Kenney wheel mesh sits ~0.35 above its root inside the template
      // (s62b), so origin-relative coords would offset and shrink the map.
      const lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
      const pv = new THREE.Vector3();
      const centres = [];
      for (const vi of flatVerts) {
        pv.fromBufferAttribute(pos, vi).applyMatrix4(o.matrixWorld);
        const r1 = comp(pv, 0, perp[0]), r2 = comp(pv, 0, perp[1]);
        centres.push(r1, r2);
        lo[0] = Math.min(lo[0], r1); hi[0] = Math.max(hi[0], r1);
        lo[1] = Math.min(lo[1], r2); hi[1] = Math.max(hi[1], r2);
      }
      const m1 = (lo[0] + hi[0]) / 2, m2 = (lo[1] + hi[1]) / 2;
      let rm = 0;
      for (let i = 0; i < centres.length; i += 2) {
        rm = Math.max(rm, Math.hypot(centres[i] - m1, centres[i + 1] - m2));
      }
      for (const vi of flatVerts) {
        if (otherVerts.has(vi)) continue; // never shared in practice
        pv.fromBufferAttribute(pos, vi).applyMatrix4(o.matrixWorld);
        const r1 = comp(pv, 0, perp[0]) - m1, r2 = comp(pv, 0, perp[1]) - m2;
        uv.setXY(vi, box.u0 + (r1 / rm) * box.half, box.v0 + (r2 / rm) * box.half);
      }
      uv.needsUpdate = true;
    });
  },

  // The wheel texture: the repainted atlas (tyre rubber + silver bevel
  // rings, as before) with the rim design overdrawn into the reserved
  // square. One cached CanvasTexture per wheel name — zero extra draw
  // calls; every clone shares it.
  _wheelSkin(name) {
    if (!this._wheelSkinCache) this._wheelSkinCache = {};
    if (this._wheelSkinCache[name]) return this._wheelSkinCache[name];
    const cream = this.wheelSkins && this.wheelSkins[name];
    const base = cream && cream.length && this._carMap
      ? this._paintedCarTex('__wheel_' + name, 0xa6adb5, cream)
      : null;
    if (!base) return null;
    const size = base.image.width;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const x = c.getContext('2d');
    x.drawImage(base.image, 0, 0, size, size);
    this._paintWheelFace(x, size);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = base.colorSpace || THREE.SRGBColorSpace;
    tex.flipY = base.flipY;
    tex.wrapS = base.wrapS; tex.wrapT = base.wrapT;
    tex.anisotropy = 8;
    tex.name = 'wheelDisc_' + name;
    this._wheelSkinCache[name] = tex;
    return tex;
  },

  // Paint the wheel cross-section into the reserved square. Radii are
  // fractions of the disc radius (which maps the GLB's rm=0.25 hub radius):
  // tyre sidewall >0.80, rim face 0.50-0.78, recessed step ring ~0.42,
  // hub cap <0.35.
  _paintWheelFace(x, size) {
    const box = this._wheelDiscBox;
    const S = box.half * 2 * size;           // square edge in px
    const px = (box.u0 - box.half) * size, py = (box.v0 - box.half) * size; // square origin
    const cx = px + S / 2, cy = py + S / 2;
    const R = S / 2 - 1;
    x.save();
    // whole square starts as tyre rubber (unsampled corners included)
    x.fillStyle = '#232527';
    x.fillRect(px, py, S, S);
    // tyre sidewall annulus with faint radial moulding streaks
    const ring = (r0, r1, fill) => {
      x.beginPath();
      x.arc(cx, cy, r1, 0, Math.PI * 2);
      x.arc(cx, cy, r0, 0, Math.PI * 2, true);
      x.fillStyle = fill; x.fill();
    };
    ring(R * 0.76, R, '#303236');
    x.strokeStyle = 'rgba(255,255,255,0.045)';
    x.lineWidth = Math.max(1, R * 0.02);
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2 + 0.13;
      x.beginPath();
      x.moveTo(cx + Math.cos(a) * R * 0.78, cy + Math.sin(a) * R * 0.78);
      x.lineTo(cx + Math.cos(a) * R * 0.99, cy + Math.sin(a) * R * 0.99);
      x.stroke();
    }
    // sidewall lettering suggestion: broken darker ring
    x.strokeStyle = 'rgba(0,0,0,0.28)';
    x.setLineDash([R * 0.16, R * 0.10]);
    x.lineWidth = Math.max(1.5, R * 0.05);
    x.beginPath(); x.arc(cx, cy, R * 0.885, 0, Math.PI * 2); x.stroke();
    x.setLineDash([]);
    // outer edge rolls into shadow (blends with the bevel's dark atlas cells)
    ring(R * 0.965, R, 'rgba(10,11,12,0.85)');
    // rim face: silver with a soft radial sheen
    const rg = x.createRadialGradient(cx, cy, R * 0.4, cx, cy, R * 0.78);
    rg.addColorStop(0, '#9fa6ae');
    rg.addColorStop(0.75, '#adb4bc');
    rg.addColorStop(1, '#98a0a8');
    ring(R * 0.44, R * 0.78, rg);
    // 6 spoke slots (stamped steel), soft-edged
    const slot = (a0) => {
      x.beginPath();
      x.arc(cx, cy, R * 0.72, a0, a0 + Math.PI / 3.1);
      x.arc(cx, cy, R * 0.53, a0 + Math.PI / 3.1, a0, true);
      x.closePath();
      x.fillStyle = '#26292d'; x.fill();
    };
    for (let i = 0; i < 6; i++) slot(i * Math.PI / 3 + 0.26);
    // spoke faces pick up a touch of light between slots
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + Math.PI / 6 + 0.26;
      x.beginPath();
      x.moveTo(cx + Math.cos(a - 0.16) * R * 0.54, cy + Math.sin(a - 0.16) * R * 0.54);
      x.lineTo(cx + Math.cos(a + 0.16) * R * 0.54, cy + Math.sin(a + 0.16) * R * 0.54);
      x.lineTo(cx + Math.cos(a + 0.11) * R * 0.70, cy + Math.sin(a + 0.11) * R * 0.70);
      x.lineTo(cx + Math.cos(a - 0.11) * R * 0.70, cy + Math.sin(a - 0.11) * R * 0.70);
      x.closePath();
      x.fillStyle = 'rgba(255,255,255,0.10)'; x.fill();
    }
    // rim outer lip (catches light) + brake-dust shadow inside it
    ring(R * 0.74, R * 0.78, '#c2c9d1');
    ring(R * 0.70, R * 0.74, 'rgba(40,44,48,0.5)');
    // recessed step ring down to the hub
    ring(R * 0.40, R * 0.50, '#767d85');
    ring(R * 0.36, R * 0.42, 'rgba(20,22,24,0.75)');
    // hub cap + bolt circle
    ring(0, R * 0.36, '#9aa1a9');
    ring(0, R * 0.13, '#6d7379');
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4;
      x.beginPath();
      x.arc(cx + Math.cos(a) * R * 0.24, cy + Math.sin(a) * R * 0.24, R * 0.055, 0, Math.PI * 2);
      x.fillStyle = '#33373b'; x.fill();
    }
    // grime: brake dust near the lip, mud flecks low
    for (let i = 0; i < 26; i++) {
      const a = (i * 2.399) % (Math.PI * 2);
      const r = R * (i % 3 === 0 ? 0.66 + (i % 5) * 0.02 : 0.30 + (i % 7) * 0.06);
      x.beginPath();
      x.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, R * 0.03, 0, Math.PI * 2);
      x.fillStyle = i % 4 === 0 ? 'rgba(52,48,44,0.25)' : 'rgba(30,32,34,0.22)';
      x.fill();
    }
    x.restore();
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
