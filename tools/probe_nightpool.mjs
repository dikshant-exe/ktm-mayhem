// Which light paints the underfoot night pool? Toggle each candidate live.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/?time=0.97', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(300);
await page.evaluate(() => window.__game.player.placeAt({ x: 55, y: 0, z: 55 }, 0.78));
await page.waitForTimeout(2500);
const lights = await page.evaluate(() => {
  const g = window.__game;
  const out = [];
  g.scene.traverse(m => {
    if (m.isSpotLight || m.isPointLight) out.push({ type: m.type, intensity: m.intensity, distance: m.distance, parent: m.parent?.type });
  });
  return out;
});
console.log('lights:', JSON.stringify(lights));
for (const tag of ['all', 'nospot', 'nopoint', 'nolamppool', 'none']) {
  await page.evaluate((tag) => {
    const g = window.__game;
    g.scene.traverse(m => {
      if (m.isSpotLight) m.intensity = tag === 'nospot' || tag === 'none' ? 0 : m.userData.base ?? m.intensity, m.userData.base ??= undefined;
    });
    // simpler: rebuild intensities from stored base each time
  }, tag);
  await page.evaluate((tag) => {
    const g = window.__game;
    const setAll = (spot, point, pool) => {
      g.scene.traverse(m => {
        if (m.isSpotLight) m.intensity = spot;
        if (m.isPointLight) m.intensity = point;
        if (m.material?.blending === 2 && m.material?.transparent && m.material.opacity <= 0.8 && m.isInstancedMesh) m.material.opacity = pool;
      });
    };
    if (tag === 'all') setAll(2, 1, 0.45);
    if (tag === 'nospot') setAll(0, 1, 0.45);
    if (tag === 'nopoint') setAll(2, 0, 0.45);
    if (tag === 'nolamppool') setAll(2, 1, 0);
    if (tag === 'none') setAll(0, 0, 0);
  }, tag);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `shots/np_${tag}.png` });
}
console.log('done');
await browser.close(); server.kill(); process.exit(0);
