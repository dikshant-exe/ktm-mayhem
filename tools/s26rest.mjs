// s26 follow-up: remaining UI shots (minimap, pause, night) + identify the
// tall dark pillar at plaza centre (raycast through its pixels) + close look
// at the mission pickup disc.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4263', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto('http://localhost:4263/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game);
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(1500);

// ---------- pillar raycast: what is the dark slab in front of the stupa? ----------
{
  const g = await page.evaluate(() => {
    // raycast from the live camera through several pixels of the pillar
    const G = window.__game;
    const pick = (nx, ny) => {
      const ray = new G.THREE.Raycaster();
      ray.setFromCamera({ x: nx, y: ny }, G.camera);
      const hits = ray.intersectObjects(G.scene.children, true);
      return hits.slice(0, 2).map(h => ({
        d: h.distance.toFixed(1),
        name: h.object.name || '(noname)',
        parent: h.object.parent && (h.object.parent.name || h.object.parent.type),
        y: h.point.y.toFixed(1),
      }));
    };
    return { px: [-0.06, 0, 0.06].map(nx => pick(nx, 0.25)) };
  });
  console.log('pillar rays:', JSON.stringify(g, null, 1));
}

// ---------- mission pickup disc close-up ----------
{
  const mk = await page.evaluate(() => {
    const g = window.__game;
    g.missions._next();
    return { p: g.missions.pickupPos.toArray() };
  });
  await page.waitForTimeout(600);
  await page.screenshot({ timeout: 180000, path: 'shots/s26_disc_context.png' });
  const pv = await page.evaluate(() => {
    const G = window.__game;
    const f = G.focus();
    return { f: [f.pos.x, f.pos.y, f.pos.z], cam: G.camera.position.toArray() };
  });
  console.log('pickup', JSON.stringify(mk), 'focus', JSON.stringify(pv));
}
await page.waitForTimeout(200);
await page.screenshot({ timeout: 180000, path: 'shots/s26_hud2_day.png' });

// ---------- minimap close ----------
{
  const box = await (await page.$('#minimapWrap')).boundingBox();
  await page.screenshot({ timeout: 180000, path: 'shots/s26_minimap.png', clip: box });
}
// ---------- pause + settings ----------
await page.evaluate(() => document.getElementById('btnPause').click());
await page.waitForTimeout(400);
await page.screenshot({ timeout: 180000, path: 'shots/s26_pause.png' });
await page.evaluate(() => document.getElementById('pauseSettingsBtn').click());
await page.waitForTimeout(300);
await page.screenshot({ timeout: 180000, path: 'shots/s26_pause_settings.png' });
await page.evaluate(() => { document.getElementById('resumeBtn').click(); });

// ---------- night HUD ----------
await page.goto('http://localhost:4263/?time=0.97', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game);
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(1500);
await page.screenshot({ timeout: 180000, path: 'shots/s26_hud_night.png' });

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
