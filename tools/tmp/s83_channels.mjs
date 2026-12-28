// patch ridge FS to display single diagnostic channels on the west view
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
const PORT = 4583;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 300)); });
const CH = {
  goldenK: [['col = mix(col, hazeTint, clamp(hz, 0.0, 1.0));', 'col = vec3(goldenK);']],
  warmLeanW: [['col = mix(col, hazeTint, clamp(hz, 0.0, 1.0));', 'col = vec3(max(lowSun, goldenK));']],
  tintAfter: [['col = mix(col, hazeTint, clamp(hz, 0.0, 1.0));', 'col = hazeTint;']],
  hazeraw: [['col = mix(col, hazeTint, clamp(hz, 0.0, 1.0));', 'col = uHazeColor;']],
  flankair: [['col = mix(col, hazeTint, clamp(hz, 0.0, 1.0));', 'col = vec3(flank * airK * uDayK);']],
};
for (const [name, pairs] of Object.entries(CH)) {
  await page.goto(`http://localhost:${PORT}/?time=0.70`, { waitUntil: 'load' });
  for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(1000); }
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    const g = window.__game;
    g.monsoon.timer = 99999; g.monsoon.rain = 0;
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    const mats = [];
    g.scene.traverse(o => { const m = o.material; if (m && m.isShaderMaterial && m.uniforms && m.uniforms.uRockDiff) mats.push(m); });
    window.__m = mats[0];
    window.__patch = (pairs) => {
      const m = window.__m;
      if (!m.__origFS) m.__origFS = m.fragmentShader;
      let fs = m.__origFS;
      for (const [from, to] of pairs) { if (!fs.includes(from)) return 'MISS ' + from.slice(0, 50); fs = fs.split(from).join(to); }
      m.fragmentShader = fs; m.needsUpdate = true; return 'ok';
    };
    window.__snap = () => {
      const g = window.__game;
      g.camera.position.set(0, 1.7, -225); g.camera.lookAt(-600, 90, -225);
      g.camera.updateMatrixWorld(true);
      window.__applyFog(0.5); window.__applyFog(0.5);
      g.renderer.render(g.scene, g.camera);
    };
  });
  const st = await page.evaluate((p) => window.__patch(p), pairs);
  if (st !== 'ok') { console.log(name, st); continue; }
  await page.evaluate(() => window.__snap());
  await page.screenshot({ path: `shots/s83ch_${name}.png` });
  console.log(name, JSON.stringify(stats(`shots/s83ch_${name}.png`)));
}
await browser.close(); server.kill(); process.exit(0);
