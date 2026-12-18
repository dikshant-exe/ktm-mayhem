// s16: census meshes (and colored sprites) near the dome core to identify
// the red/green squares visible on the dome face at plaza distance.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('ERR', e.message));
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
await page.waitForTimeout(300);
const census = await page.evaluate(() => {
  const g = window.__game;
  const found = [];
  const V = g.scene.position.constructor; // Vector3
  const C = (g.scene.traverse, null);
  g.scene.traverse(o => {
    if (!o.isMesh && !o.isPoints && !o.isSprite) return;
    const wp = o.getWorldPosition(new V());
    const dx = wp.x - 23, dz = wp.z - 23;
    const r = Math.hypot(dx, dz);
    if (r > 27) return;
    let col = null;
    const m = o.material;
    if (m && m.color) col = '#' + m.color.getHexString();
    const label = o.name || (o.isPoints ? 'points' : o.isSprite ? 'sprite' : 'mesh') + ':' + (o.geometry && o.geometry.type);
    found.push({ label, x: +wp.x.toFixed(1), y: +wp.y.toFixed(1), z: +wp.z.toFixed(1), r: +r.toFixed(1), col, vis: o.visible });
  });
  return found.filter(f => f.y > 1.8 && f.y < 7.5 && f.r < 6.5);
});
console.log(JSON.stringify(census, null, 1));
await browser.close(); server.kill(); process.exit(0);
