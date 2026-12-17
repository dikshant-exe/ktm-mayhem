// s10 probe: identify the giant tan blob in s10_boom (guide arrow? stall
// canopy? something else). Shoot the same spot with arrow hidden/shown and
// headings rotated. NOTE: all placement values are inlined as literals —
// page.evaluate closures lose Node scope.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

async function snap(name, placeSrc, waitMs = 1800) {
  await page.goto('http://localhost:4173/?time=0.5', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(300);
  await page.evaluate(placeSrc);
  await page.waitForTimeout(waitMs);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}

const spot = (h) => `() => {
  const g = window.__game;
  g.player.placeAt({ x: -14, y: 0, z: 1.5 }, ${h});
}`;

await snap('s10pa_base', spot('Math.PI / 2'));
await snap('s10pa_noarrow', `() => {
  const g = window.__game;
  g.player.placeAt({ x: -14, y: 0, z: 1.5 }, Math.PI / 2);
  g.missions.arrow.visible = false;
}`);
await snap('s10pa_back', spot('-Math.PI / 2'));
const info = await page.evaluate(() => {
  const g = window.__game;
  const c = g.camera;
  return {
    cam: c.position.toArray().map(n => +n.toFixed(1)),
    player: g.player.pos.toArray().map(n => +n.toFixed(1)),
    arrowVisible: g.missions.arrow.visible,
    arrowScale: g.missions.arrow.scale.x,
    arrowPos: g.missions.arrow.position.toArray().map(n => +n.toFixed(1)),
  };
});
console.log(JSON.stringify(info));
console.log('done');
await browser.close(); server.kill(); process.exit(0);
