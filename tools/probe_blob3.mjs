// Blob v3: at the race start (0,-30) the brown blob sits ~8m ahead on the
// road. Dump every object whose world position is within 7m of (3,-21) —
// name chain + key userData — and hide-sweep the usual suspects.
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
await page.evaluate(([x, z]) => { window.__game.player.placeAt({ x, y: 0, z }, 1.57); }, [0, -30]);
await page.waitForTimeout(2200);
await page.screenshot({ path: 'shots/blob3_all.png' });
const dump = await page.evaluate(() => {
  const g = window.__game;
  const v3 = g.camera.position.constructor;
  const near = [];
  const check = (o, worldPos) => {
    if (!o.isMesh && !o.isSkinnedMesh && !o.isGroup && !o.isObject3D) return;
    if (o === g.camera) return;
    const p = o.getWorldPosition ? o.getWorldPosition(new v3()) : null;
    if (!p) return;
    const d = Math.hypot(p.x - 3, p.z + 21);
    if (d < 7 && p.y < 4) {
      near.push({
        type: o.isSkinnedMesh ? 'skinned' : o.isMesh ? 'mesh' : 'obj',
        name: o.name || '(anon)',
        parent: o.parent?.name || o.parent?.type,
        pos: [+p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1)],
        kind: o.userData?.kind || o.parent?.userData?.kind || '',
        geo: o.geometry?.type,
      });
    }
  };
  // walk roots: scene children (cows/peds add straight to scene)
  for (const root of g.scene.children) {
    // skip huge merged city groups? they'd have geos near the point too —
    // keep them, the parent name will say so
    root.traverse(check);
  }
  return near.slice(0, 60);
});
console.log(JSON.stringify(dump, null, 1));
await browser.close();
server.kill();
process.exit(0);
