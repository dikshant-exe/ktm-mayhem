// s20: police cruiser verify — lightbar rebuild + livery, day/night.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4349;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function snap(name, from, to) {
  await page.evaluate(([from, to]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 6000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}

async function goto(q = '') {
  await page.goto(`http://localhost:${PORT}/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(700);
  await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
  await page.waitForTimeout(300);
}

// spawn a cruiser near the player, freeze, then frame it from Box3
await goto();
const cop = await page.evaluate(() => {
  const g = window.__game;
  const v = g.police._spawnCruiser(new THREE.Vector3(23, 0, 44.5));
  if (!v) return null;
  const box = new g.THREE.Box3().setFromObject(v.mesh);
  const c = box.getCenter(new g.THREE.Vector3());
  const sz = box.getSize(new g.THREE.Vector3());
  return { x: c.x, y: c.y, z: c.z, h: v.heading, r: sz.length(), hw: sz.x / 2 };
});
if (!cop) { console.log('NO CRUISER'); process.exit(1); }
const fwd = [Math.sin(cop.h), 0, Math.cos(cop.h)];
const d = Math.max(5.5, cop.r * 1.35);
await snap('s20c_34', [cop.x + fwd[0] * d * 0.8 + 2.4, cop.y + 2.0, cop.z + fwd[2] * d * 0.8 + 2.4], [cop.x, cop.y + 0.4, cop.z]);
await snap('s20c_side', [cop.x + fwd[2] * -d, cop.y + 1.6, cop.z + fwd[0] * d], [cop.x, cop.y + 0.3, cop.z]);
await snap('s20c_bar', [cop.x + fwd[0] * 1.6 + 1.2, cop.y + 1.7, cop.z + fwd[2] * 1.6 + 1.2], [cop.x, cop.y + 1.05, cop.z]);
// pursuit flash state (emissive 1.6 on red)
await page.evaluate(() => {
  const g = window.__game;
  const v = g.police.cruisers[0];
  if (v && v.lightbar) { v.lightbar[0].material.emissiveIntensity = 1.6; v.lightbar[1].material.emissiveIntensity = 0.1; }
});
await snap('s20c_flash', [cop.x + fwd[0] * 1.6 + 1.2, cop.y + 1.7, cop.z + fwd[2] * 1.6 + 1.2], [cop.x, cop.y + 1.05, cop.z]);

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
