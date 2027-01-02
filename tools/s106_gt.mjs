// s106 gt: raycast through ray pixels at the ring-aerial pose and name the
// hit objects. Ray pixels chosen from the ray fan in shots/s106d_normhoriz.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4516;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
const out = await page.evaluate(() => {
  const g = window.__game;
  const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
  cam.position.set(170, 260, 170);
  cam.updateMatrixWorld();
  cam.lookAt(200, 0, 200);
  cam.updateMatrixWorld();
  const rc = new g.THREE.Raycaster();
  rc.far = 4000;
  // pixels: bright-ray centres + between-ray gaps, spread over the fan
  const px = [[95,120],[150,90],[230,140],[320,110],[420,150],[520,120],[180,240],[300,260],[90,300],[560,260],[640,80],[700,180]];
  const hits = [];
  for (const [x, y] of px) {
    const ndc = new g.THREE.Vector2((x / 1280) * 2 - 1, -(y / 720) * 2 + 1);
    rc.setFromCamera(ndc, cam);
    const list = rc.intersectObjects(g.scene.children, true).filter(h => h.object.visible);
    const h = list[0];
    hits.push({
      px: `${x},${y}`,
      hit: h ? `${h.object.name || '<anon>'} type=${h.object.type} d=${h.distance | 0} parent=${h.object.parent?.type}` : 'NONE',
      next: list[1] ? `${list[1].object.name || '<anon>'} d=${list[1].distance | 0}` : '-',
    });
  }
  return hits;
});
console.log(out.map(h => `${h.px.padEnd(9)} ${h.hit}  | next: ${h.next}`).join('\n'));
await browser.close(); server.kill(); process.exit(0);
