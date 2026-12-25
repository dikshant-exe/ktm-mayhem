// A/B the day rain-streak tone against the s63 dark wet asphalt.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4433;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.state = 'rain'; g.monsoon.timer = 99999;
  g.player.pos.set(0, 0, -8); if (g.player.vel) g.player.vel.set(0, 0, 0);
});
await page.waitForTimeout(6000);
const tones = ['0x51616e', '0x76889c', '0x8fa2b5'];
for (const tone of tones) {
  await page.evaluate((t) => {
    const g = window.__game;
    g.monsoon.rain = 0.9;
    g.monsoon.mat.color.set(Number(t));
    g.monsoon.mat.opacity = 0.5;
    g.camera.position.set(0, 1.7, -2);
    g.camera.lookAt(0, 2.2, -70);
    g.camera.fov = 62;
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    g.renderer.render(g.scene, g.camera);
  }, tone);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s64_streak_${tone}.png` });
  console.log('shot', tone);
}
await browser.close(); server.kill(); process.exit(0);
