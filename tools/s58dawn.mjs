// s58 dawn sweep: is there ANY golden early-morning band in this game?
// 0.26 / 0.28 / 0.30, east-heading mountain view + street, plus a dump of
// time/sunHeight/nightFactor/label per t.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4373;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));

const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
async function snap(name, from, to, fov = 58) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    g.camera.position.set(...from);
    g.camera.lookAt(...to);
    g.camera.fov = fov;
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [from, to, fov]);
  await page.screenshot({ path: `shots/s58d_${name}.png` });
}
for (const t of [0.26, 0.28, 0.30]) {
  await page.goto(`http://localhost:${PORT}/?time=${t}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.evaluate(t2 => { window.__game.dayNight.time = t2; }, t); // re-pin: load eats ~1s = 0.007
  await page.evaluate(() => { for (let i = 0; i < 12; i++) window.__stepOnce(0.05); });
  await freeze();
  const info = await page.evaluate(() => {
    const d = window.__game.dayNight;
    return { time: +d.time.toFixed(3), sun: +d.sunHeight.toFixed(3), night: +d.nightFactor.toFixed(3), label: d.label };
  });
  console.log(t, JSON.stringify(info));
  await snap(`east_${t}`, [138, 1.9, 46], [230, 30, 46], 58);
  await snap(`street_${t}`, [1.5, 1.7, 60], [0, 1.5, 0], 58);
}
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);
