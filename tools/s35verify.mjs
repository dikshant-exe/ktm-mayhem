// s35b: verify two-tone respray — dump trim cells per car model, re-shoot
// the vehicle lineup at the s35 vantages, plus a fresh traffic street shot.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4271;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);

const skins = await page.evaluate(() => {
  const A = window.__game.assets;
  const out = {};
  for (const [n, s] of Object.entries(A.carSkins || {})) {
    out[n] = { paint: s.paint.length, glass: s.glass.length, trim: s.trim };
  }
  return out;
});
console.log(JSON.stringify(skins, null, 1));

// lineup: find one car of each paint-family color, park on the straight road
const picks = await page.evaluate(() => {
  const g = window.__game;
  const vs = g.vehicles.vehicles.filter(v => v.kind !== 'scooter' && !v.wrecked);
  return vs.slice(0, 6).map((v, i) => {
    v.pos.set(-25 + i * 9, 0, 0);
    v.mesh.position.copy(v.pos);
    v.mesh.rotation.set(0, 0.4, 0);
    v.mode = 'parked';
    return { i, n: v.mesh.userData.carName || v.kind };
  });
});
console.log('picks', JSON.stringify(picks));
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
async function snap(name, from, to, fov = 45) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(fov, 16 / 9, 0.3, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s35b_${name}.png` });
  console.log('shot', name);
}
for (const p of picks) {
  const x = -25 + p.i * 9;
  await snap(`car_${p.n}_${p.i}`, [x + 5.5, 2.6, 7], [x, 1.0, 0], 45);
}
await page.evaluate(() => { window.requestAnimationFrame = window.__raf; });
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
server.kill();
process.exit(0);
