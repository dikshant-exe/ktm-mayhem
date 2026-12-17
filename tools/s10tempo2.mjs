// s10: judge the tempo at its NATURAL parked spot — no teleport (the sim
// keeps moving teleported vehicles). Place the player behind it, camera at
// chase height, then a 3/4 walk-up.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function snap(name, url, body, waitMs = 1800) {
  await page.goto(`http://localhost:4173/${url}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(300);
  const info = await page.evaluate(`(() => {
    const g = window.__game;
    ${body}
    return 'ok';
  })()`);
  await page.waitForTimeout(waitMs);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name, info);
}

// Rear view: stand 3.2m behind the parked tempo facing its heading.
await snap('s10t_parked_rear', '?time=0.5', `
  const v = g.vehicles.vehicles.find(x => x.kind === 'tempo' && x.mode === 'parked');
  if (!v) throw new Error('no parked tempo');
  const h = v.heading;
  g.player.placeAt({ x: v.pos.x - Math.sin(h) * 3.2, y: 0, z: v.pos.z - Math.cos(h) * 3.2 }, h);
`);
// 3/4: stand to its rear-left.
await snap('s10t_parked_34', '?time=0.5', `
  const v = g.vehicles.vehicles.find(x => x.kind === 'tempo' && x.mode === 'parked');
  if (!v) throw new Error('no parked tempo');
  const h = v.heading;
  g.player.placeAt({ x: v.pos.x - Math.sin(h) * 2.6 - Math.cos(h) * 2.2, y: 0, z: v.pos.z - Math.cos(h) * 2.6 + Math.sin(h) * 2.2 }, h + 0.6);
`);

console.log('ERRORS:', errors.length ? errors : 'none');
await browser.close(); server.kill(); process.exit(0);
