// Probe: hide suspect sky objects one at a time, screenshot each state.
// (dome = the r=420 sphere; clouds = its sprite children)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('./node_modules/.bin/vite', ['preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(1500);
const findDome = () => {
  let dome = null;
  window.__game.scene.traverse((o) => {
    if (o.geometry && o.geometry.parameters && o.geometry.parameters.radius === 420) dome = o;
  });
  return dome;
};
const modes = JSON.parse(process.argv[2] || '["all","noclouds"]');
for (const mode of modes) {
  await page.evaluate((m) => {
    const dome = (() => {
      let d = null;
      window.__game.scene.traverse((o) => {
        if (o.geometry && o.geometry.parameters && o.geometry.parameters.radius === 420) d = o;
      });
      return d;
    })();
    if (!dome) return;
    dome.children.forEach((c) => { if (c.isSprite) c.visible = (m === 'all'); });
  }, mode);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `shots/probe_${mode}.png` });
}
await browser.close();
server.kill();
process.exit(0);
