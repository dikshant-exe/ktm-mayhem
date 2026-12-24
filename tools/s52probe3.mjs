// s52 probe 3: bisect the night-sky white square. Hide sky suspects one by
// one, re-render the baa_night vantage, and see when it vanishes.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4324;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
await page.goto(`http://localhost:${PORT}/?time=0.93`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });

async function shot(name) {
  await page.evaluate(() => {
    const g = window.__game;
    g.camera.position.set(8, 2, 46);
    g.camera.lookAt(8, 1.3, 26);
    g.camera.fov = 55; g.camera.updateProjectionMatrix(); g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5); window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  });
  await page.waitForTimeout(100);
  await page.screenshot({ path: `shots/s52p_${name}.png` });
  console.log('shot', name);
}
await shot('base');
// hide HUD to rule out DOM
await page.evaluate(() => {
  document.getElementById('hud')?.style.setProperty('display', 'none');
  document.querySelectorAll('#hud, #topHud, #minimapWrap, #pauseBtn').forEach(e => (e.style.display = 'none'));
});
await shot('nohud');
// hide suspects
const steps = [
  ['g.sky.moonDisc.visible=false', s => { s('sky.moonDisc.visible=false'); }],
];
const hides = [
  ['moon', 'g.sky.moonDisc.visible = false'],
  ['sun', 'g.sky.sunDisc.visible = false'],
  ['ridges', 'g.sky.ridges.forEach(r => r.mesh.visible = false)'],
  ['dome', 'g.sky.dome ? g.sky.dome.visible = false : g.scene.traverse(o => { if (o.geometry && o.geometry.type === "CylinderGeometry" && o.material.isShaderMaterial) o.visible = false })'],
];
for (const [name, code] of hides) {
  await page.evaluate(`(() => { const g = window.__game; ${code} })()`);
  await shot(`hide_${name}`);
  // restore (visible=false -> true; dome branch hides meshes, restore all)
  await page.evaluate(`(() => { const g = window.__game; ${code.replace(/\.visible = false/g, '.visible = true').replace(/if \(o\.geometry/, 'if (false && o.geometry')} })()`);
}
console.log('done');
await browser.close(); server.kill(); process.exit(0);
