// Probe 12: read pixel color at the mystery slab under different toggles.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', '--port', '5173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 3500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:5173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.click('#startBtn', { force: true, timeout: 30000 }).catch(() => {});
await page.waitForTimeout(2500);

async function readPixels(tag) {
  await page.screenshot({ path: `shots/pix_${tag}.png` });
  return page.evaluate(async () => {
    // decode our own screenshot via canvas
    return null;
  });
}

// simpler: toggle + screenshot, then read PNG in node below.
await page.evaluate(() => {
  const g = window.__game;
  g.scene.traverse((o) => { if (o.isSprite) o.visible = false; });
});
await page.waitForTimeout(300);
await page.screenshot({ path: 'shots/pix_nosprites.png' });
await page.evaluate(() => {
  const g = window.__game;
  g.scene.traverse((o) => { if (o.isSprite) o.visible = true; });
  // hide the dome (sky) — background shows through
  g.scene.traverse((o) => { if (o.geometry?.parameters?.radius === 420) o.visible = false; });
});
await page.waitForTimeout(300);
await page.screenshot({ path: 'shots/pix_nodome.png' });
await browser.close();
server.kill();
process.exit(0);
