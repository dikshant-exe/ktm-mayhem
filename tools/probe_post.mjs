// Bisect the black diamond: same settled view rendered via the composer with
// each post pass toggled off in turn. If GTAO off kills the diamond, it's AO.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(300);
await page.evaluate(() => window.__game.player.placeAt({ x: 55, y: 0, z: 55 }, 0.78));
await page.waitForTimeout(2500);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
await page.waitForTimeout(300);

for (const tag of ['all', 'nogtao', 'nobloom']) {
  await page.evaluate((tag) => {
    const g = window.__game;
    if (g.post.gtao) g.post.gtao.enabled = tag !== 'nogtao' && tag !== 'all' ? true : tag !== 'nogtao';
    if (g.post.bloom) g.post.bloom.enabled = tag !== 'nobloom';
  }, tag);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `shots/post_${tag}.png` });
}
// also raw render without any post
await page.evaluate(() => {
  const g = window.__game;
  if (g.post.gtao) g.post.gtao.enabled = true;
  if (g.post.bloom) g.post.bloom.enabled = true;
  g.renderer.render(g.scene, g.camera);
});
await page.waitForTimeout(150);
await page.screenshot({ path: 'shots/post_raw.png' });
console.log('done');
await browser.close(); server.kill(); process.exit(0);
