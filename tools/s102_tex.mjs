// s102m: measure road/side/ground texture canvas means + material colors.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4546;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message.slice(0, 120)));
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(500);
const out = await page.evaluate(() => {
  const meanOf = (tex) => {
    if (!tex || !tex.image || !tex.image.getContext) return null;
    const ctx = tex.image.getContext('2d');
    if (!ctx) return null;
    const d = ctx.getImageData(0, 0, tex.image.width, tex.image.height).data;
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 64) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
    return [r / n | 0, g / n | 0, b / n | 0];
  };
  const rows = [];
  window.__game.scene.traverse((o) => {
    if (!o.isMesh || !o.material || !o.material.color) return;
    const h = o.material.color.getHexString();
    if (!['dcd4c2', 'd8d4c8', 'dacfc0', 'ffffff'].includes(h)) return;
    if (o.userData.cityStatic) return; // buildings only, skip
    const m = o.material;
    rows.push({
      hex: h,
      parent: o.parent?.type,
      probe: o.userData.probe || '',
      y: o.position.y,
      texMean: meanOf(m.map),
      colorHex: h,
      opacity: m.opacity,
      repeat: m.map ? [m.map.repeat.x, m.map.repeat.y] : null,
    });
  });
  return rows.slice(0, 20);
});
console.log(JSON.stringify(out, null, 0).replace(/\},\{/g, '},\n{'));
await browser.close(); server.kill(); process.exit(0);
