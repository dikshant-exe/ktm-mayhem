// s9 scoot2: close-ups of scooters + confirm draw count per scooter body.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto('http://localhost:4173/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);

const info = await page.evaluate(() => {
  const g = window.__game;
  // park next to a parked scooter if any, else stand at a kerb row
  const sc = g.vehicles.vehicles.find(v => v.kind === 'scooter');
  const p = sc ? sc.pos : { x: 1.5, z: -46 };
  g.player.placeAt({ x: p.x, y: 0, z: p.z - 5 }, 0);
  return { scooterPos: { x: p.x, z: p.z }, mode: sc ? sc.mode : null };
});
console.log('near scooter', JSON.stringify(info));
await page.waitForTimeout(1500);
await page.screenshot({ path: 'shots/s9_scoot_close.png' });
console.log('shot s9_scoot_close');

const counts = await page.evaluate(() => {
  const g = window.__game;
  let meshN = 0, matNames = [];
  const sc = g.vehicles.vehicles.find(v => v.kind === 'scooter');
  sc.mesh.traverse(o => {
    if (o.isMesh || o.isSkinnedMesh) {
      meshN++;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) matNames.push(m.name || m.uuid.slice(0, 8) || '?');
    }
  });
  return { meshN, matNames };
});
console.log('scooter meshes', JSON.stringify(counts));
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
