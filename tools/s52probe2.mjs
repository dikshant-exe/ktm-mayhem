// s52 probe 2: (a) is the parcel box actually in the pickup group and
// where does it land in world space? (b) what white square sits in the
// night sky at the baa_night vantage — cloud cards not dimmed at night?
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4323;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);

const parcel = await page.evaluate(() => {
  const m = window.__game.missions;
  const kids = m.pickup.children.map(c => ({
    type: c.type, geo: c.geometry?.type, pos: c.position.toArray(),
    visible: c.visible, world: c.getWorldPosition(new window.__game.THREE.Vector3()).toArray(),
    mat: Array.isArray(c.material) ? 'multi' : (c.material?.map ? 'textured' : c.material?.color?.getHexString()),
  }));
  return { pickupPos: m.pickup.position.toArray(), kids };
});
console.log('PARCEL', JSON.stringify(parcel, null, 1));

// night: cloud cards near the baa_night sky direction
await page.goto(`http://localhost:${PORT}/?time=0.93`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
const clouds = await page.evaluate(() => {
  const g = window.__game;
  const sky = g.sky;
  const out = [];
  sky.scene?.traverse?.(() => {});
  // clouds live somewhere under sky — find meshes with 'cloud' in name or
  // big white cards high up
  const cam = g.camera;
  cam.position.set(8, 2, 46);
  cam.lookAt(8, 1.3, 26);
  cam.fov = 55; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  const found = [];
  g.scene.traverse((o) => {
    if (!o.isMesh && !o.isSprite) return;
    const p = o.getWorldPosition(new window.__game.THREE.Vector3());
    if (p.y < 120) return; // sky objects only
    const mat = Array.isArray(o.material) ? o.material[0] : o.material;
    const col = mat?.color ? mat.color.getHexString() : (o.isSprite ? mat?.map ? 'tex' : '?' : '?');
    found.push({ type: o.type, name: o.name || '(none)', p: [p.x | 0, p.y | 0, p.z | 0], mat: col,
      opacity: mat?.opacity, fog: mat?.fog, size: o.geometry ? [(o.geometry.boundingBox?.max.x ?? 0) - (o.geometry.boundingBox?.min.x ?? 0)] : null });
  });
  return found.slice(0, 40);
});
console.log('SKY OBJECTS', JSON.stringify(clouds, null, 1));
await browser.close(); server.kill(); process.exit(0);
