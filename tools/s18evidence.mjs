// s18 evidence batch — fresh harsh judgment over scenes never or rarely judged:
// noon ridge sweep (carried ring-0 banding + fin), city EDGE against the haze
// (never judged), chai pasal close (never re-judged since s3), rooftop clutter
// from roof height, day rain, night aerial, HUD/minimap crop, trees.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function load(url) {
  await page.goto(`http://localhost:4173/${url}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(600);
  await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
  await page.waitForTimeout(300);
}
async function frozen(name, pos, look, waitMs = 150) {
  await page.evaluate(([pos, look]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.5, 4000);
    cam.position.set(pos[0], pos[1], pos[2]);
    cam.lookAt(look[0], look[1], look[2]);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [pos, look]);
  await page.waitForTimeout(waitMs);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}

// ---- 1. Noon ridge sweep (8 headings) — carried banding/fin judgment
await load('/?time=0.5');
for (let h = 0; h < 8; h++) {
  const az = (h / 8) * Math.PI * 2;
  await frozen(`s18_noon_${h}`, [23, 9, 44],
    [23 + Math.sin(az) * 300, 16, 44 + Math.cos(az) * 300]);
}

// ---- 2. CITY EDGE: the 9x9 grid ends somewhere — how does downtown meet the
// empty valley plane? From a road centre near the north edge looking out.
await frozen('s18_edge_north', [0, 1.7, 138], [0, 2.5, 200]);
await frozen('s18_edge_diag', [46, 1.7, 138], [80, 2.5, 200]);
// 3. Outskirts transition: mid-height look at an open tree block + generic row
await frozen('s18_outskirts', [69, 10, 130], [69, 2, 90]);
// 4. Rooftop clutter at roof height (generic block ~ eastern edge)
await frozen('s18_roofs', [92, 12, 44], [130, 8, 44]);
// 5. Chai pasal close (query its real position, stand across the street)
{
  const p = await page.evaluate(() => {
    const c = window.__game.chaiStop;
    const pos = c.pos || c.position || (c.group && c.group.position);
    return pos ? { x: pos.x, z: pos.z } : null;
  });
  console.log('chai at', JSON.stringify(p));
  if (p) {
    await frozen('s18_chai_close', [p.x, 1.7, p.z - 12], [p.x, 2, p.z]);
  }
}
// 6. Day rain: street canyon under downpour
await load('/?time=0.5&rain=1');
await frozen('s18_rain_street', [0, 1.7, -20], [0, 4, -80]);
await frozen('s18_rain_open', [23, 9, 44], [23, 3, -40]);
// 7. Night aerial: lamp lattice vs dark blocks (never judged)
await load('/?time=0.93');
await frozen('s18_night_aerial', [23, 200, 23], [23, 0, 60]);
// 8. Trees close (plaza has Quaternius trees at its rim)
await load('/?time=0.5');
await frozen('s18_trees', [0, 1.7, 30], [10, 4, 38]);
// 9. HUD crop: minimap + speedo bottom-left (full frame, cropped later)
await frozen('s18_hud', [0, 1.7, -20], [0, 3, -60]);

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
