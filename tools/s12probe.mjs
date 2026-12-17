// s12 probe: identify (1) the fat gold ring that persists around a wreck,
// (2) the floating red slab on the jack street, (3) neon strip material
// daylight state, (4) parked scooter lean, (5) wreck husk charring.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message.slice(0, 200)));

await page.goto('http://localhost:4173/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(500);

// ---- 1. explosion ring census ----
await page.evaluate(() => {
  const g = window.__game;
  window.__giveCar();
  const me = g.state.vehicle;
  me.pos.set(0, 0, -60); me.heading = 0;
  g.explosions.explode({ x: 0, y: 0, z: -48 }, 1);
});
await page.waitForTimeout(300); // shock ring still alive (0.6s life)
const ringCensus = await page.evaluate(() => {
  const g = window.__game;
  const out = [];
  g.scene.traverse(o => {
    if (!o.isMesh) return;
    const t = o.geometry && o.geometry.type;
    if (t !== 'TorusGeometry' && t !== 'RingGeometry') return;
    const p = o.getWorldPosition ? o.getWorldPosition(new (o.position.constructor)(0, 0, 0)) : o.position;
    const d = Math.hypot(p.x - 0, p.z - -48);
    if (d > 30) return;
    const m = o.material;
    out.push({
      type: t, at: [+p.x.toFixed(1), +p.z.toFixed(1)],
      scale: o.scale.x.toFixed(2),
      tube: o.geometry.parameters ? o.geometry.parameters.tube ?? o.geometry.parameters.innerRadius : null,
      radius: o.geometry.parameters ? (o.geometry.parameters.radius ?? o.geometry.parameters.innerRadius) : null,
      color: '#' + (m.color ? m.color.getHexString() : '?'),
      opacity: m.opacity, blending: m.blending, lit: !!m.lights ? 'lit' : 'basic',
      visible: o.visible,
    });
  });
  return out;
});
console.log('RING CENSUS near blast:', JSON.stringify(ringCensus, null, 1));
await page.waitForTimeout(2500); // shock ring long dead, wreck burning

// ---- 2. persistent ring at 2.8s ----
const ringCensus2 = await page.evaluate(() => {
  const g = window.__game;
  const out = [];
  g.scene.traverse(o => {
    if (!o.isMesh) return;
    const t = o.geometry && o.geometry.type;
    if (t !== 'TorusGeometry' && t !== 'RingGeometry') return;
    const p = o.getWorldPosition(o.position);
    const d = Math.hypot(p.x - 0, p.z - -48);
    if (d > 30) return;
    const m = o.material;
    out.push({ type: t, at: [+p.x.toFixed(1), +p.z.toFixed(1)], scale: o.scale.x.toFixed(2),
      tube: o.geometry.parameters ? o.geometry.parameters.tube ?? o.geometry.parameters.innerRadius : null,
      radius: o.geometry.parameters ? (o.geometry.parameters.radius ?? o.geometry.parameters.innerRadius) : null,
      color: '#' + (m.color ? m.color.getHexString() : '?'), opacity: m.opacity, visible: o.visible });
  });
  return out;
});
console.log('RING CENSUS t+2.8s:', JSON.stringify(ringCensus2, null, 1));

// husk check on all wrecked vehicles
const huskCheck = await page.evaluate(() => {
  const g = window.__game;
  return g.vehicles.vehicles.filter(v => v.wrecked).map(v => {
    const mats = new Set();
    let n = 0, dark = 0;
    v.mesh.traverse(o => { if (o.isMesh) { n++; mats.add(o.material.uuid);
      if (o.material.color && o.material.color.getHex() < 0x303040) dark++; } });
    return { pos: [v.pos.x.toFixed(1), v.pos.z.toFixed(1)], meshes: n, uniqueMats: mats.size, darkMats: dark };
  });
});
console.log('WRECKED:', JSON.stringify(huskCheck));

// ---- 3. parked scooter lean ----
const lean = await page.evaluate(() => {
  const g = window.__game;
  return g.vehicles.vehicles.filter(v => v.kind === 'scooter' && v.mode === 'parked').slice(0, 8)
    .map(v => ({ rot: [v.mesh.rotation.x.toFixed(2), v.mesh.rotation.y.toFixed(2), v.mesh.rotation.z.toFixed(2)],
      pos: [v.pos.x.toFixed(1), v.pos.z.toFixed(1)] }));
});
console.log('PARKED SCOOTERS:', JSON.stringify(lean));

await browser.close(); server.kill(); process.exit(0);
