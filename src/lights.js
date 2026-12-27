import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { roads } from './city.js';

// Traffic lights at every intersection. All lights share one cycle:
// NS green -> NS yellow -> EW green -> EW yellow -> repeat.
//
// Visual rebuild: the old head was a dark slab with two fat glowing spheres
// (one per axis) glued to it — at street level that read as a pole with two
// bare coloured balls. Now each intersection has a proper three-lens signal
// head per axis: dark housing, recessed lens discs, visor hoods over each
// lens. Unlit lenses sit dark in their own tint; the active lens lights.
// Everything is instanced (one draw call per part) so a full 10x10 grid of
// intersections costs ~10 draw calls total.
const CYCLE = 22;
const NS_GREEN = 8, NS_YELLOW = 2, EW_GREEN = 8, EW_YELLOW = 2;

const RED = 0xe74c3c, YELLOW = 0xf39c12, GREEN = 0x2ecc71;
const LENS_Y = [0.38, 0, -0.38]; // red, yellow, green top-to-bottom

// One signal head shell, facing +Z: housing box + three visor hoods, merged
// into a single geometry for instancing.
function headShellGeo() {
  const parts = [];
  parts.push(new THREE.BoxGeometry(0.44, 1.16, 0.26));
  for (const y of LENS_Y) {
    // half-cylinder hood over each lens, open toward the lens face
    const hood = new THREE.CylinderGeometry(0.19, 0.19, 0.15, 10, 1, true, Math.PI, Math.PI);
    hood.rotateX(Math.PI / 2);            // axis along Z
    hood.translate(0, y, 0.14);
    parts.push(hood);
    // hood top cap so it doesn't read hollow edge-on
    const cap = new THREE.PlaneGeometry(0.38, 0.15);
    cap.rotateX(-Math.PI / 2);
    cap.translate(0, y + 0.075, 0.21);
    parts.push(cap);
  }
  const g = mergeGeometries(parts, false);
  g.deleteAttribute('uv');
  return g;
}

// Lens disc sitting just inside the hood mouth.
function lensGeo() {
  const g = new THREE.CircleGeometry(0.145, 14);
  g.deleteAttribute('uv');
  return g;
}

// Per axis: three InstancedMeshes (red/yellow/green lens), one instance per
// head. The active state's material lights; the other two sit dark.
class AxisHead {
  constructor(scene, headMatrices, dimColors) {
    this.meshes = LENS_Y.map((ly, i) => {
      // s78: 0.22 of the hue still read as a LIT lens under a bright sky —
      // from oblique views the NS head (red active) and the EW head on the
      // same corner pole (green active) visually stack, and the pole read as
      // one broken signal showing red AND green (s78_golden). Real dead
      // optics go dark grey, not dim colour: desaturate hard toward black.
      const dim = new THREE.Color(dimColors[i]).multiplyScalar(0.16).lerp(new THREE.Color(0x101216), 0.72);
      const mat = new THREE.MeshStandardMaterial({
        color: dim, emissive: dim, emissiveIntensity: 0.05, roughness: 0.35,
      });
      const m = new THREE.InstancedMesh(lensGeo(), mat, headMatrices.length);
      const m4 = new THREE.Matrix4();
      headMatrices.forEach((hm, k) => {
        m4.copy(hm).multiply(new THREE.Matrix4().makeTranslation(0, ly, 0.155));
        m.setMatrixAt(k, m4);
      });
      m.instanceMatrix.needsUpdate = true;
      m.frustumCulled = false;
      scene.add(m);
      return m;
    });
    this.dim = [0, 1, 2].map((i) => new THREE.Color(dimColors[i]).multiplyScalar(0.16).lerp(new THREE.Color(0x101216), 0.72));
    this.full = [0, 1, 2].map((i) => new THREE.Color(dimColors[i]));
  }

  // active: 0 red, 1 yellow, 2 green. Lamps sit dark-ish in daylight — a
  // full 1.7 emissive lens at noon read as a glowing ball glued to the pole
  // (same class as the s7 headlamp bug). The full glow only fades in with
  // night; by day the lens still reads as the coloured light through its
  // visor, just not luminous.
  setState(active, night = 1) {
    this.meshes.forEach((m, i) => {
      const mat = m.material;
      const c = i === active ? this.full[i] : this.dim[i];
      mat.color.copy(c);
      mat.emissive.copy(c);
      mat.emissiveIntensity = i === active ? 0.22 + night * 1.48 : 0.05;
    });
  }
}

export class TrafficLights {
  constructor(scene) {
    this.t = Math.random() * CYCLE;

    const poleMat = new THREE.MeshStandardMaterial({ color: 0x3a4149, roughness: 0.7 });
    const shellMat = new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.6 });

    const poleGeo = new THREE.CylinderGeometry(0.08, 0.11, 5.0, 8);
    poleGeo.deleteAttribute('uv');
    poleGeo.translate(0, 2.5, 0);
    const shells = headShellGeo();

    const n = roads.length * roads.length;
    const poleI = new THREE.InstancedMesh(poleGeo, poleMat, n);
    const shellI = new THREE.InstancedMesh(shells, shellMat, n * 2);
    shellI.castShadow = true;
    const nsMats = [], ewMats = [];
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const one = new THREE.Vector3(1, 1, 1);
    let k = 0;
    for (const rx of roads) {
      for (const rz of roads) {
        const px = rx + 6.2, pz = rz + 6.2;
        m4.makeTranslation(px, 0, pz);
        poleI.setMatrixAt(k, m4);
        // NS head at 3.55m, front facing +Z (toward northbound drivers)
        e.set(0, 0, 0); q.setFromEuler(e);
        m4.compose(new THREE.Vector3(px, 3.55, pz), q, one);
        shellI.setMatrixAt(k * 2, m4);
        nsMats.push(m4.clone());
        // EW head at 3.35m, front facing -X (toward eastbound drivers).
        // s78: it used to sit at 2.15m directly under the NS head — from any
        // oblique view the two ACTIVE lenses stacked vertically on one pole
        // and read as a single broken signal (green above red, s78_golden).
        // Same height, offset 0.85 m along the pole: two separate signal
        // boxes, each street's driver sees their own head face-on.
        e.set(0, -Math.PI / 2, 0); q.setFromEuler(e);
        m4.compose(new THREE.Vector3(px, 3.35, pz), q, one)
          .multiply(new THREE.Matrix4().makeTranslation(0.85, 0, 0));
        shellI.setMatrixAt(k * 2 + 1, m4);
        ewMats.push(m4.clone());
        k++;
      }
    }
    poleI.instanceMatrix.needsUpdate = true;
    shellI.instanceMatrix.needsUpdate = true;
    poleI.frustumCulled = shellI.frustumCulled = false;
    scene.add(poleI, shellI);

    this.ns = new AxisHead(scene, nsMats, [RED, YELLOW, GREEN]);
    this.ew = new AxisHead(scene, ewMats, [RED, YELLOW, GREEN]);
    this._apply();
  }

  stateFor(axis) {
    return axis === 'z' ? this._ns : this._ew;
  }

  update(dt, night = 1) {
    this.t = (this.t + dt) % CYCLE;
    this._apply(night);
  }

  _apply(night = 1) {
    const t = this.t;
    let ns, ew;
    if (t < NS_GREEN) { ns = 'green'; ew = 'red'; }
    else if (t < NS_GREEN + NS_YELLOW) { ns = 'yellow'; ew = 'red'; }
    else if (t < NS_GREEN + NS_YELLOW + EW_GREEN) { ns = 'red'; ew = 'green'; }
    else { ns = 'red'; ew = 'yellow'; }
    this._ns = ns; this._ew = ew;
    this.ns.setState(ns === 'red' ? 0 : ns === 'yellow' ? 1 : 2, night);
    this.ew.setState(ew === 'red' ? 0 : ew === 'yellow' ? 1 : 2, night);
  }
}
