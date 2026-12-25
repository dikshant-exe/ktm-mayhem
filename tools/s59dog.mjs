// s59 dog retry — freeze FIRST, then read the dog pos, then aim (the last two
// attempts read pos from a live loop and the dog galloped off before the snap).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4394;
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
await page.waitForTimeout(600);
await page.evaluate(() => {
  window.__raf = window.requestAnimationFrame;
  window.requestAnimationFrame = () => 0;
});
const dog = await page.evaluate(() => {
  const dogs = (window.__game.peds && window.__game.peds.dogs) || [];
  const onRoad = k => Math.abs(k / 46 - Math.round(k / 46)) < 0.06;
  for (const d of dogs) {
    if (d && d.pos && (onRoad(d.pos.x) || onRoad(d.pos.z))) return { x: +d.pos.x.toFixed(2), z: +d.pos.z.toFixed(2), h: d.heading };
  }
  return null;
});
console.log('dog', JSON.stringify(dog));
if (dog) {
  const onX = Math.abs(dog.x / 46 - Math.round(dog.x / 46)) < 0.06;
  const from = onX ? [dog.x, 1.1, dog.z + 3.4] : [dog.x + 3.4, 1.1, dog.z];
  await page.evaluate(([from, to]) => {
    const g = window.__game;
    g.camera.position.set(...from);
    g.camera.lookAt(...to);
    g.camera.fov = 44;
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [from, [dog.x, 0.5, dog.z]]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: 'shots/s59v_dog_retry.png' });
  console.log('shot dog_retry');
}
console.log('ERRORS:', errors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);
