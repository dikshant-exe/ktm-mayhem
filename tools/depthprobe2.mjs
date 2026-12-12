import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4199', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
await page.goto('http://localhost:4199/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(5000);
const out = await page.evaluate(() => {
  const g = window.__game;
  return g.scene.children.map(c => {
    let n = 0, tris = 0;
    c.traverse(o => { if (o.isMesh) { n++; const idx = o.geometry.index; tris += (idx ? idx.count : o.geometry.attributes.position.count) / 3; } });
    return { type: c.type, name: c.name || '-', kids: c.children.length, meshes: n, tris: Math.round(tris), ctor: c.constructor.name };
  }).filter(x => x.meshes > 0).sort((a, b) => b.meshes - a.meshes);
});
for (const r of out) console.log(JSON.stringify(r));
await browser.close(); server.kill(); process.exit(0);
