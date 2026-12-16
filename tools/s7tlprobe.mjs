// Probe: dump traffic light instanced meshes from the live scene.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto('http://localhost:4173/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(1500);
const out = await page.evaluate(() => {
  const g = window.__game;
  const found = [];
  g.scene.traverse((o) => {
    if (o.isInstancedMesh && (o.count > 40)) {
      found.push(o.count + 'x' + o.geometry?.type + ' v' + o.geometry?.attributes?.position?.count + ' m0=' + Array.from(o.instanceMatrix.array.slice(12,15)).map(v=>+v.toFixed(1)).join(','));
    }
  });
  return { found };
});
console.log(JSON.stringify(out, null, 1));
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);
