// s14 hide-test: pose at the pagoda road view, freeze the frame loop, then
// hide each top-level scene child in turn and render — the shot that loses
// the white louvered wall identifies its group.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(400);
await page.evaluate(() => window.__game.player.placeAt({ x: -69, y: 0, z: -42 }, Math.PI));
await page.waitForTimeout(1600);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
await page.waitForTimeout(200);

const kids = await page.evaluate(() => {
  const g = window.__game;
  return g.scene.children.map((o, i) => ({ i, name: o.name || o.type, kids: o.children?.length ?? 0 }));
});
console.log(JSON.stringify(kids));
for (const { i, name } of kids) {
  await page.evaluate(({ i }) => {
    const g = window.__game;
    const o = g.scene.children[i];
    o.visible = false;
    const cam = g.camera;
    cam.position.set(-69, 2.4, -40);
    cam.lookAt(-69, 2.2, -69);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
    o.visible = true;
  }, { i, name });
  await page.waitForTimeout(80);
  await page.screenshot({ path: `shots/s14h_${i}_${name.replace(/[^a-z0-9]/gi, '')}.png` });
}
console.log('done');
await browser.close(); server.kill(); process.exit(0);
