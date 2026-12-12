import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4206', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
await page.goto('http://localhost:4206/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(5000);
const out = await page.evaluate(() => {
  const g = window.__game;
  // for root meshes: classify by parent chain of TYPES (ctor names) up 3 levels
  const sig = (o) => {
    const parts = [];
    let p = o;
    for (let i = 0; i < 4 && p; i++) { parts.push(p.constructor.name || p.type); p = p.parent; }
    return parts.join('<') + '|' + (o.material ? (o.material.type + (o.material.map ? '+map' : '') + (o.material.transparent ? '+tr' : '')) : '?') + '|' + (o.geometry ? o.geometry.type : '?');
  };
  const groups = {};
  for (const c of g.scene.children) {
    let n = 0; const kinds = {};
    c.traverse(o => { if (o.isMesh || o.isSprite || o.isPoints || o.isLine) { n++; const s = sig(o); kinds[s] = (kinds[s] || 0) + 1; } });
    if (n) {
      const top = Object.entries(kinds).sort((a, b) => b[1] - a[1])[0];
      groups[c.uuid.slice(0, 6) + ' kids=' + c.children.length + ' n=' + n + ' ' + top[0].slice(0, 90)] = n;
    }
  }
  return Object.entries(groups).sort((a, b) => b[1] - a[1]).slice(0, 30);
});
for (const [k, n] of out) console.log(n, k);
await browser.close(); server.kill(); process.exit(0);
