// s15b evidence: ridge ring sweep — 8 headings x {noon, dawn} from above the
// rooftops, so every heading of the mountain ring can be judged in isolation.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

for (const time of ['', '?time=0.30']) {
  await page.goto(`http://localhost:4173/${time}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(600);
  await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
  await page.waitForTimeout(300);
  const tag = time ? 'dawn' : 'noon';
  for (let h = 0; h < 8; h++) {
    const az = (h / 8) * Math.PI * 2;
    await page.evaluate(([az]) => {
      const g = window.__game;
      const cam = new (g.camera.constructor)(55, 16 / 9, 0.5, 4000);
      cam.position.set(23, 9, 44);
      cam.lookAt(23 + Math.sin(az) * 300, 16, 44 + Math.cos(az) * 300);
      cam.updateMatrixWorld(true);
      g.renderer.render(g.scene, cam);
    }, [az]);
    await page.waitForTimeout(120);
    await page.screenshot({ path: `shots/s15m_${tag}_${h}.png` });
    console.log('shot', `s15m_${tag}_${h}`);
  }
}
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
