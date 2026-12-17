// s9 lamp probe: inspect plaza lamp meshes, materials, and what the
// day/night loop does to them at night.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/?time=0.97', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(1500);

const out = await page.evaluate(() => {
  const g = window.__game;
  const dn = g.dayNight;
  dn.powerOn = true; dn.powerTimer = 9999;
  // Find meshes near plaza lamp spots (23±14.8 / ±9.5 corners/mids)
  const found = [];
  const spots = [[8.2,8.2],[37.8,8.2],[8.2,37.8],[37.8,37.8],[13.5,23],[32.5,23],[23,13.5],[23,32.5]];
  g.scene?.traverse?.(o => {
    if (!o.isInstancedMesh && !o.isMesh) return;
    const p = o.position;
    for (const [sx, sz] of spots) {
      if (Math.abs(p.x - sx) < 2 && Math.abs(p.z - sz) < 2 && p.y > 2) {
        found.push({
          type: o.isInstancedMesh ? 'inst' : 'mesh',
          name: o.name || o.geometry?.type, pos: [+p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1)],
          mat: o.material?.type, color: o.material?.color?.getHexString?.(),
          neon: !!o.material?.userData?.base,
          visible: o.visible, count: o.count,
        });
        break;
      }
    }
  });
  // Also: how does main.js dial neon? snapshot one frame's worth
  return {
    found,
    night: dn.nightFactor, power: dn.powerOn, shed: dn.loadshedding,
    neonMatCount: g.scene ? undefined : undefined,
  };
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
