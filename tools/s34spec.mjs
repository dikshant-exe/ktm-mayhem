import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4265;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const picks = await page.evaluate(() => {
  const g = window.__game;
  const wantNames = ['van', 'police', 'taxi', 'truck', 'ambulance'];
  const out = [];
  for (const n of wantNames) {
    const v = g.vehicles.vehicles.find(v => (v.mesh.userData.carName === n) && !out.includes(v) && !v.wrecked);
    if (v) out.push(v);
  }
  return out.map((v, i) => {
    v.pos.set(-15 + i * 8, 0, 0);
    v.mesh.position.copy(v.pos);
    v.mesh.rotation.set(0, 0.5, 0);
    v.mode = 'parked';
    return { i, n: v.mesh.userData.carName };
  });
});
console.log(JSON.stringify(picks));
for (const p of picks) {
  await page.evaluate(([from, to]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(42, 16 / 9, 0.3, 4000);
    cam.position.set(...from); cam.lookAt(...to); cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [[picks[p.i] ? -15 + p.i * 8 + 6 : 0, 2.4, 7], [-15 + p.i * 8, 1.0, 0]]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s34_spec_${p.n}.png` });
}
console.log('done');
await browser.close(); server.kill(); process.exit(0);
