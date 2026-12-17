// s10 probe 2 (fixed): string bodies must be IIFEs — page.evaluate treats a
// plain "() => {...}" string as an expression and never calls it (the first
// version of this probe silently shot the default spawn 4 times).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

async function snap(name, body, waitMs = 1800) {
  await page.goto('http://localhost:4173/?time=0.5', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(300);
  const marker = await page.evaluate(`(() => {
    const g = window.__game;
    const m = g.missions.pickup.position;
    g.player.placeAt({ x: m.x + 2.5, y: 0, z: m.z }, Math.PI / 2);
    ${body}
    return [m.x.toFixed(1), m.z.toFixed(1)];
  })()`);
  await page.waitForTimeout(waitMs);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name, marker);
}

await snap('s10pb_full', '');
await snap('s10pb_nobeam', `g.missions.pickup.userData.beam.visible = false;`);
await snap('s10pb_noicon', `g.missions.pickup.userData.icon.material.emissiveIntensity = 0;`);
await snap('s10pb_neither', `
  g.missions.pickup.userData.beam.visible = false;
  g.missions.pickup.userData.icon.material.emissiveIntensity = 0;`);
console.log('done');
await browser.close(); server.kill(); process.exit(0);
