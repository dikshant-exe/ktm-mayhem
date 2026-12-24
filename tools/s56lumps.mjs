// s56: identify junction lumps — inspect window.__game keys, raycast if
// possible, and take close-ups of the two black lumps near (-160,24).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4352;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
const step = (n, dt = 0.05) => page.evaluate(([n, dt]) => { for (let i = 0; i < n; i++) window.__stepOnce(dt); }, [n, dt]);
await step(8, 0.05);

const keys = await page.evaluate(() => ({ game: Object.keys(window.__game), win: Object.keys(window).filter(k => k.startsWith('__')).join(',') }));
console.log('keys:', JSON.stringify(keys));

// Move player to the junction so the g.focus() based life checks work there
await page.evaluate(() => {
  const g = window.__game;
  const f = g.focus();
  if (f && f.pos) { f.pos.x = -160; f.pos.z = 24; }
  if (g.player && g.player.pos) g.player.pos.set(-160, 0, 24);
  if (g.player && g.player.model) g.player.model.position.set(-160, 0, 24);
});
await step(4, 0.05);

async function snap(name, from, to, fov = 55) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    g.camera.position.set(...from);
    g.camera.lookAt(...to);
    g.camera.fov = fov;
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    g.renderer.render(g.scene, g.camera);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s56_${name}.png` });
  console.log('shot', name);
}

// the two lumps: sweep close-ups along the junction
await snap('lumpA', [-157, 1.4, 26], [-162, 0.9, 23], 55);
await snap('lumpB', [-157, 1.4, 21], [-163, 1.0, 24], 55);
await snap('junction_wide', [-150, 2.5, 24], [-190, 1.0, 24], 65);

// raycast centre-screen from lumpA view if a pick helper exists
const pick = await page.evaluate(() => {
  const g = window.__game;
  if (!g.raycaster && !g.pick) return 'no pick helper';
  return 'has pick';
});
console.log(pick);
await browser.close();
server.kill();
process.exit(0);
