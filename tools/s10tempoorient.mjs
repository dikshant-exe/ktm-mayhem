// s10: tempo chase view — heading 0, camera behind. Reveals whether the
// model's nose faces travel direction (+Z) and what the following player sees.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

async function snap(name, url, body, waitMs = 2000) {
  await page.goto(`http://localhost:4173/${url}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(300);
  await page.evaluate(`(() => { const g = window.__game; ${body} })()`);
  await page.waitForTimeout(waitMs);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}

await snap('s10e_tempo_chase', '?time=0.5', `
  const v = g.vehicles.vehicles.find(x => x.kind === 'tempo');
  v.mode = 'traffic';
  v.pos.set(1.5, 0, -80); v.heading = 0; v.speed = 0;
  v.mesh.position.copy(v.pos); v.mesh.rotation.y = 0;
  g.player.placeAt({ x: 1.5, y: 0, z: -88 }, 0);
`);
await snap('s10e_tempo_front', '?time=0.5', `
  const v = g.vehicles.vehicles.find(x => x.kind === 'tempo');
  v.mode = 'traffic';
  v.pos.set(1.5, 0, -80); v.heading = 0; v.speed = 0;
  v.mesh.position.copy(v.pos); v.mesh.rotation.y = 0;
  g.player.placeAt({ x: 1.5, y: 0, z: -72 }, Math.PI);
`);
console.log('done');
await browser.close(); server.kill(); process.exit(0);
