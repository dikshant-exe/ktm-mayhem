// s52 probe: where is the chai stall, what obstacles cover (8,26), and is
// Baa visible from the road-on-axis camera?
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4322;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);

const out = await page.evaluate(() => {
  const g = window.__game;
  const chai = g.chaiStop;
  // chai stall root position
  const root = chai.group ? chai.group.position.toArray() : (chai.mesh ? chai.mesh.position.toArray() : null);
  // obstacles within 30m of (8,26)
  const near = (g.city.obstacles || []).filter(o => Math.hypot(o.x - 8, o.z - 26) < 30)
    .map(o => ({ x: o.x, z: o.z, hw: o.hw, hz: o.hz }));
  const s = g.story;
  return { chaiPos: root, chaiKeys: Object.keys(chai), nearObst: near,
    marker: s.markerGiver.position.toArray(), giver: s._giverModel ? s._giverModel.position.toArray() : null,
    plaza: g.city.plazaCenter.toArray ? g.city.plazaCenter.toArray() : g.city.plazaCenter };
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
