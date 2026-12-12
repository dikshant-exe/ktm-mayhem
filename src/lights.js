import * as THREE from 'three';
import { roads } from './city.js';

// Traffic lights at every intersection. All lights share one cycle:
// NS green -> NS yellow -> EW green -> EW yellow -> repeat.
const CYCLE = 22;
const NS_GREEN = 8, NS_YELLOW = 2, EW_GREEN = 8, EW_YELLOW = 2;

export class TrafficLights {
  constructor(scene) {
    this.t = Math.random() * CYCLE;

    const poleMat = new THREE.MeshStandardMaterial({ color: 0x333a45 });
    this.nsMat = new THREE.MeshStandardMaterial({ color: 0x2ecc71, emissive: 0x2ecc71, emissiveIntensity: 0.9 });
    this.ewMat = new THREE.MeshStandardMaterial({ color: 0xe74c3c, emissive: 0xe74c3c, emissiveIntensity: 0.9 });

    const poleGeo = new THREE.CylinderGeometry(0.09, 0.12, 3.2, 6);
    const lampGeo = new THREE.SphereGeometry(0.26, 10, 8);
    // Signal-head housing behind both lenses (visible day & night)
    const boxMat = new THREE.MeshStandardMaterial({ color: 0x1f242b });
    const boxGeo = new THREE.BoxGeometry(0.55, 1.7, 0.3);
    for (const rx of roads) {
      for (const rz of roads) {
        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.position.set(rx + 6.2, 1.6, rz + 6.2);
        scene.add(pole);
        const head = new THREE.Mesh(boxGeo, boxMat);
        head.position.set(rx + 6.2, 2.95, rz + 6.2);
        scene.add(head);
        const nsLamp = new THREE.Mesh(lampGeo, this.nsMat);
        nsLamp.position.set(rx + 6.2, 3.3, rz + 6.2);
        scene.add(nsLamp);
        const ewLamp = new THREE.Mesh(lampGeo, this.ewMat);
        ewLamp.position.set(rx + 6.2, 2.6, rz + 6.2);
        scene.add(ewLamp);
      }
    }
    this._apply();
  }

  stateFor(axis) {
    return axis === 'z' ? this._ns : this._ew;
  }

  update(dt) {
    this.t = (this.t + dt) % CYCLE;
    this._apply();
  }

  _apply() {
    const t = this.t;
    if (t < NS_GREEN) { this._ns = 'green'; this._ew = 'red'; }
    else if (t < NS_GREEN + NS_YELLOW) { this._ns = 'yellow'; this._ew = 'red'; }
    else if (t < NS_GREEN + NS_YELLOW + EW_GREEN) { this._ns = 'red'; this._ew = 'green'; }
    else { this._ns = 'red'; this._ew = 'yellow'; }

    this.nsMat.color.setHex(this._ns === 'green' ? 0x2ecc71 : this._ns === 'yellow' ? 0xf39c12 : 0xe74c3c);
    this.nsMat.emissive.setHex(this.nsMat.color.getHex());
    this.ewMat.color.setHex(this._ew === 'green' ? 0x2ecc71 : this._ew === 'yellow' ? 0xf39c12 : 0xe74c3c);
    this.ewMat.emissive.setHex(this.ewMat.color.getHex());
  }
}
