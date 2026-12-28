// dump raw term values on the west giant: goldenK, flank*airK, uHazeColor,
// warmLean weight, by patching the shader to output single channels.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { PNG } from 'pngjs';
import fs from 'node:fs';
const stats = (file) => {
  const png = PNG.sync.read(fs.readFileSync(file));
  let n=0, sr=0, sg=0, sb=0;
  for (let y=Math.floor(png.height*0.15); y<png.height*0.45; y++) for (let x=Math.floor(png.width*0.55); x<png.width*0.85; x++) {
    const i=(y*png.width+x)*4; sr+=png.data[i]; sg+=png.data[i+1]; sb+=png.data[i+2]; n++;
  }
  return [Math.round(sr/n), Math.round(sg/n), Math.round(sb/n)];
};
const PORT = 4581;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 200)); });
const CH = {
  goldenK: [['float goldenK', 'float goldenK___']], // sentinel: won't patch, we just read uniforms below
};
await page.goto(`http://localhost:${PORT}/?time=0.70`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(1000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  g.renderer.render = real;
  window.__snap = () => {
    const g = window.__game;
    g.camera.position.set(0, 1.7, -225); g.camera.lookAt(-600, 90, -225);
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5); window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  };
});
// read uniforms + evaluate the goldenK/flank math CPU-side
const d = await page.evaluate(() => {
  const g = window.__game, u = g.sky.field.uniforms;
  const s = u.uSunDir.value;
  const ss = t => { t = Math.min(Math.max(t, 0), 1); return t * t * (3 - 2 * t); };
  const goldenK = ss((0.60 - s.y) / 0.35);
  const lowSun = ss((0.45 - s.y) / 0.37);
  const dayClear = ss((s.y - 0.15) / 0.40);
  const camPos = { x: 0, z: -225 };
  const dist = Math.hypot(-700 - camPos.x, 150 - camPos.z) - u.uHazeAnchor.value;
  const hbK = Math.min(u.uHazeBase.value / 235, 1);
  const far2dummy = 0;
  const az = Math.atan2(-700, -225), sunAz = Math.atan2(s.x, s.z);
  const flank = Math.min(Math.max(0.5 + 0.5 * Math.cos(az - sunAz), 0), 1);
  const airK = Math.max(dayClear, lowSun);
  return { sy: s.y, goldenK, lowSun, dayClear, flank, airK, hbK, dist: Math.round(dist),
    uHazeBase: u.uHazeBase.value, uHazeAnchor: u.uHazeAnchor.value,
    haze: [ Math.round(u.uHazeColor.value.r * 255), Math.round(u.uHazeColor.value.g * 255), Math.round(u.uHazeColor.value.b * 255) ] };
});
console.log(JSON.stringify(d));
await browser.close(); server.kill(); process.exit(0);
