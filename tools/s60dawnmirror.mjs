// s60 — s58 carried item: "dawn band 0.26-0.30 reads as plain muted day; the
// s16 directional burn lives at dusk; a morning mirror is a candidate."
// daynight.js is fully symmetric in |sunHeight| — so shoot MIRRORED pairs at
// equal sun elevation, sun-side + anti-sun, dawn (0.25+d) vs dusk (0.75-d),
// and judge the pairs against each other.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4401;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
await page.evaluate(() => {
  window.__raf = window.requestAnimationFrame;
  window.requestAnimationFrame = () => 0;
});
const PAIRS = [0.01, 0.03, 0.05]; // d: dawn = 0.25+d, dusk = 0.75-d
// headings: sun azimuth at ang = (t-0.25)*2pi -> cos(ang),0,sin? sunOffset = (cos*60, y, 24)
// probe the sun azimuth at each time from the game itself
for (const d of PAIRS) {
  for (const t of [0.25 + d, 0.75 - d]) {
    await page.evaluate(([t]) => {
      const g = window.__game;
      g.dayNight.time = t;
      for (let i = 0; i < 3; i++) window.__stepOnce(0.05);
    }, [t]);
    const az = await page.evaluate(() => {
      const g = window.__game;
      const o = g.dayNight.sunOffset;
      return Math.atan2(o.x, o.z); // heading that looks toward the sun's ground offset
    });
    // camera on a road corridor looking toward the sun azimuth, and opposite
    for (const [tag, h] of [['sun', az], ['anti', az + Math.PI]]) {
      const to = [Math.sin(h) * 220, 14, Math.cos(h) * 220];
      const from = [Math.sin(h) * 4, 1.7, Math.cos(h) * 4];
      await page.evaluate(([from, to]) => {
        const g = window.__game;
        g.camera.position.set(...from);
        g.camera.lookAt(...to);
        g.camera.fov = 58;
        g.camera.updateProjectionMatrix();
        g.camera.updateMatrixWorld(true);
        window.__applyFog(0.5);
        g.renderer.render(g.scene, g.camera);
      }, [from, to]);
      await page.waitForTimeout(120);
      const side = t < 0.5 ? 'dawn' : 'dusk';
      await page.screenshot({ path: `shots/s60_${side}_d${d}_${tag}.png` });
      console.log('shot', side, d, tag, 'az', az.toFixed(2));
    }
  }
}
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);
