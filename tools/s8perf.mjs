// Draw-call budget probe: total, then totals with categories toggled off.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(4000);

const measure = () => page.evaluate(() => new Promise(res => {
  const g = window.__game;
  const r = g.renderer;
  r.info.autoReset = false; r.info.reset();
  let n = 0;
  function frame() {
    if (++n === 3) { r.info.autoReset = true; return res({ calls: r.info.render.calls, tris: r.info.render.triangles }); }
    g.post.composer.render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}));

const toggle = (fn) => page.evaluate(fn);
console.log('baseline', JSON.stringify(await measure()));

const vis = await page.evaluate(() => {
  const g = window.__game;
  const groups = [];
  const record = (name, obj) => { if (obj) groups.push({ name, obj }); };
  // categorize root-level scene children by their meshes
  const tally = {};
  g.scene.traverse((o) => {
    if (!o.isMesh) return;
    let root = o;
    while (root.parent && root.parent !== g.scene) root = root.parent;
    const key = root.name || root.type || 'anon';
    tally[key] = (tally[key] || 0) + 1;
  });
  return tally;
});
console.log('mesh tally by root:', JSON.stringify(vis));
await browser.close(); server.kill(); process.exit(0);
