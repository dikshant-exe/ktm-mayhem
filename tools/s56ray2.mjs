// s56: describe Group#1192 subtree (the black-rendering prop).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4354;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
const step = (n, dt = 0.05) => page.evaluate(([n, dt]) => { for (let i = 0; i < n; i++) window.__stepOnce(dt); }, [n, dt]);
await step(8, 0.05);
const info = await page.evaluate(() => {
  const g = window.__game;
  const grp = g.scene.getObjectById(1192);
  if (!grp) return 'gone (ids change per boot)';
  const T = g.THREE;
  const box = new T.Box3().setFromObject(grp);
  const desc = (o, d) => {
    let s = '  '.repeat(d) + (o.name || o.type) + (o.isMesh ? ` mesh` : '') + ` pos=[${o.position.x.toFixed(1)},${o.position.y.toFixed(1)},${o.position.z.toFixed(1)}] scale=[${o.scale.x.toFixed(2)},${o.scale.y.toFixed(2)},${o.scale.z.toFixed(2)}]`;
    if (o.isMesh) {
      const m = o.material;
      s += ` mat=${m && (m.name || m.type)} col=${m && m.color ? [m.color.r, m.color.g, m.color.b].map(v => v.toFixed(2)).join(',') : '-'}`;
      if (o.geometry && o.geometry.parameters) s += ` geo=${JSON.stringify(o.geometry.parameters).slice(0, 80)}`;
    }
    return s;
  };
  const lines = [desc(grp, 0)];
  grp.traverse(o => { if (o !== grp) lines.push(desc(o, 1)); });
  return `bbox min=[${box.min.x.toFixed(1)},${box.min.y.toFixed(1)},${box.min.z.toFixed(1)}] max=[${box.max.x.toFixed(1)},${box.max.y.toFixed(1)},${box.max.z.toFixed(1)}]\n` + lines.join('\n');
});
console.log(info);
await browser.close();
server.kill();
process.exit(0);
