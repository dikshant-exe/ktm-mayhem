import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForTimeout(1500);
await page.click('#startBtn');
await page.waitForTimeout(300);
await page.evaluate(() => { window.__game.player.placeAt({ x: 2, y: 0, z: 2 }, 1.6); });
await page.waitForTimeout(900);
const shots = [['none', () => {}], ['flags', () => {
  // banner flags: small basic-material planes with flag palette colors
  const FLAGC = new Set(['3b6ea5', 'f2f2f2', 'd64545', '4a9b5e', 'e8b23a']);
  let n = 0;
  window.__game.scene.traverse(o => {
    if (o.isMesh && o.geometry.type === 'PlaneGeometry' && o.material.color && FLAGC.has(o.material.color.getHexString()) && !o.material.map) { o.visible = false; n++; }
  });
  console.log('flags hidden', n);
}], ['signs', () => {
  let n = 0;
  window.__game.scene.traverse(o => {
    if (o.isMesh && o.geometry.type === 'PlaneGeometry' && o.material.isMeshBasicMaterial && o.material.map) { o.visible = false; n++; }
  });
  console.log('signs hidden', n);
}]];
for (const [name, fn] of shots) {
  await page.evaluate(fn);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `shots/ab_${name}.png` });
}
await browser.close(); server.kill(); process.exit(0);
