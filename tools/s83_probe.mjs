// s83 probe 1: what regime do the golden-hour giants actually sit in?
// (a) sample pixel stats from the fresh evidence shots (giant body vs sky
//     beside it), (b) dump the ridge uniforms live at time 0.70 vs 0.5.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { PNG } from 'pngjs';
import fs from 'node:fs';

const stats = (file, zones) => {
  const png = PNG.sync.read(fs.readFileSync(file));
  const out = {};
  for (const [name, [fx0, fx1, fy0, fy1]] of Object.entries(zones)) {
    const x0 = Math.floor(png.width * fx0), x1 = Math.floor(png.width * fx1);
    const y0 = Math.floor(png.height * fy0), y1 = Math.floor(png.height * fy1);
    let n = 0, sr = 0, sg = 0, sb = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = (y * png.width + x) * 4;
      sr += png.data[i]; sg += png.data[i + 1]; sb += png.data[i + 2]; n++;
    }
    out[name] = [Math.round(sr / n), Math.round(sg / n), Math.round(sb / n)];
  }
  return out;
};
// s83_gold_s82frame: giant at street end occupies ~x 0.42-0.60, y 0.12-0.42;
// sky beside it x 0.64-0.72, y 0.10-0.20
console.log('gold_s82frame giant :', JSON.stringify(stats('shots/s83_gold_s82frame.png', { g: [0.42, 0.60, 0.12, 0.42] })));
console.log('gold_s82frame sky   :', JSON.stringify(stats('shots/s83_gold_s82frame.png', { s: [0.64, 0.72, 0.10, 0.20] })));
console.log('gold_s82frame road  :', JSON.stringify(stats('shots/s83_gold_s82frame.png', { r: [0.30, 0.50, 0.85, 0.95] })));
// s83_gold_west: giants centre-right x 0.55-0.85 y 0.15-0.45; sky x 0.60-0.75 y 0.05-0.12
console.log('gold_west giant     :', JSON.stringify(stats('shots/s83_gold_west.png', { g: [0.55, 0.85, 0.15, 0.45] })));
console.log('gold_west sky       :', JSON.stringify(stats('shots/s83_gold_west.png', { s: [0.60, 0.75, 0.05, 0.12] })));
// s83_gold_east: giants left x 0.05-0.40 y 0.15-0.45; sky x 0.45-0.55 y 0.05-0.12
console.log('gold_east giant     :', JSON.stringify(stats('shots/s83_gold_east.png', { g: [0.05, 0.40, 0.15, 0.45] })));
console.log('gold_east sky       :', JSON.stringify(stats('shots/s83_gold_east.png', { s: [0.45, 0.55, 0.05, 0.12] })));
// noon reference body/sky
console.log('noon_street giant   :', JSON.stringify(stats('shots/s83_noon_street.png', { g: [0.16, 0.32, 0.30, 0.40] })));
console.log('noon_street sky     :', JSON.stringify(stats('shots/s83_noon_street.png', { s: [0.45, 0.60, 0.05, 0.15] })));

const PORT = 4562;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
for (const time of [0.70, 0.5]) {
  await page.goto(`http://localhost:${PORT}/?time=${time}`, { waitUntil: 'load' });
  for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    const g = window.__game;
    g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
    window.__pump(60);
  });
  const u = await page.evaluate(() => {
    const g = window.__game;
    const f = g.sky.field.uniforms;
    const v = (x) => x && x.toArray ? x.toArray().map(n => +n.toFixed(3)) : +x.value.toFixed(3);
    return {
      time: g.dayNight.time, sunDir: v(f.uSunDir.value), sunCol: v(f.uSunCol.value),
      ambCol: v(f.uAmbCol.value), haze: v(f.uHazeColor.value),
      glowK: v(f.uGlowK), dayK: v(f.uDayK), nightK: v(f.uNightK),
      hazeK: v(f.uHazeK), hazeBase: v(f.uHazeBase), hazeAnchor: v(f.uHazeAnchor),
      fogColor: v(g.scene.fog.color), fogNear: +g.scene.fog.near.toFixed(1), fogFar: +g.scene.fog.far.toFixed(1),
    };
  });
  console.log('time', time, JSON.stringify(u));
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
