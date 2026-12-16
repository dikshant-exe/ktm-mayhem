// Cow pose inspection: stop cow sim, shoot one from 8m in Idle / Eating /
// Walk, plus list available clips. The street-level cow reads as a melted
// brown blob — suspect a broken/poorly-mapped clip.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(400);
const info = await page.evaluate(() => {
  const g = window.__game;
  const c = g.cows.cows.find(c => Math.abs(c.pos.x) < 30 && Math.abs(c.pos.z) < 30) || g.cows.cows[0];
  g.cows.update = () => {};   // freeze all cows
  const clips = c.rig.clips ? Object.keys(c.rig.clips) : (c.rig.actions ? Object.keys(c.rig.actions) : 'unknown');
  window.__cowProbe = c;
  return { pos: [c.pos.x, c.pos.z], clips };
});
console.log(JSON.stringify(info));
const [cx, cz] = info.pos;
// chase cams parked on-foot teleports routinely end up inside geometry —
// jack the car instead and park it 8m south of the cow.
const jack = await page.evaluate(() => window.__giveCar());
console.log('giveCar:', jack);
await page.waitForTimeout(800);
await page.evaluate(([x, z]) => {
  const g = window.__game;
  g.state.vehicle.pos.set(x, 0, z - 8);
  g.state.vehicle.heading = Math.PI / 2; // face +z, toward the cow
  g.state.vehicle.vel.set(0, 0, 0);
  g.player.pos.set(x, 0, z - 8);
}, [cx, cz]);
await page.waitForTimeout(1200);
for (const clip of ['Idle', 'Eating', 'Walk']) {
  await page.evaluate((name) => {
    const c = window.__cowProbe;
    c.rig.play(name, { fade: 0 });
    c.rig.update(0.35);
    c.mesh.updateMatrixWorld(true);
  }, clip);
  await page.waitForTimeout(700);
  await page.screenshot({ path: `shots/cowpose_${clip}.png` });
}
console.log('done');
await browser.close();
server.kill();
process.exit(0);
