// Close-ups: (1) nearest cow, (2) parked footpath scooters — both flagged in
// the Dec 16 judgment pass as reading badly (melted blob / crashed lean).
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
const spots = await page.evaluate(() => {
  const g = window.__game;
  const cows = g.cows.cows.map(c => ({ x: c.pos.x, z: c.pos.z, id: c.mesh.id }));
  return cows.slice(0, 3);
});
for (let i = 0; i < spots.length; i++) {
  const s = spots[i];
  // stand 6m south of the cow, facing it (heading toward +z if cow is north)
  const pz = s.z - 6;
  const h = 1.57;
  await page.evaluate(([px, qz, ph]) => { window.__game.player.placeAt({ x: px, y: 0, z: qz }, ph); }, [s.x, pz, h]);
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `shots/cow_${i}.png` });
  console.log(`cow_${i}: cow at ${s.x.toFixed(0)},${s.z.toFixed(0)}`);
}
// scooter close-up: find parked two-wheelers
const scoots = await page.evaluate(() => {
  const g = window.__game;
  const out = [];
  for (const v of g.vehicles.vehicles) {
    if (v.kind && /scoot|moto|bike/i.test(v.kind)) out.push({ x: v.pos.x, z: v.pos.z, kind: v.kind, rot: v.heading });
  }
  return out.slice(0, 3);
});
console.log('scoots:', JSON.stringify(scoots));
for (let i = 0; i < Math.min(2, scoots.length); i++) {
  const s = scoots[i];
  await page.evaluate(([px, qz, ph]) => { window.__game.player.placeAt({ x: px, y: 0, z: qz }, ph); }, [s.x, s.z - 5, 1.57]);
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `shots/scoot_${i}.png` });
}
console.log('done');
await browser.close();
server.kill();
process.exit(0);
