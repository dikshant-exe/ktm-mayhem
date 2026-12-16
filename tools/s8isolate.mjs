// Isolate the night pool: kill the torch + glow lights, and teleport away,
// to see whether the white pool follows the player or is fixed scenery.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

async function load(url) {
  await page.goto(`http://localhost:4173/${url}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(300);
}
async function shot(name) {
  await page.evaluate(() => {
    const g = window.__game;
    g.player.placeAt({ x: 1.5, y: 0, z: -92 }, 0);
  });
  await page.waitForTimeout(2200);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}

await load('?time=0.97');
await shot('s8c_pool_base');
// kill the torch + glow
await page.evaluate(() => {
  const g = window.__game;
  let n = 0;
  g.scene.traverse((o) => {
    if (o.isLight && o.type !== 'DirectionalLight' && o.type !== 'HemisphereLight' && o.type !== 'AmbientLight') {
      o.userData._i = o.intensity; o.intensity = 0; n++;
    }
  });
  console.log('dimmed', n, 'lights');
});
await page.waitForTimeout(400);
await shot('s8c_pool_nolights');
console.log('ERRORS: see above');
await browser.close(); server.kill(); process.exit(0);
