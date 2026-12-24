// s50 verify round 2: puddles close-up, aimed at an ACTUAL puddle mesh
// (probe scene for WeatherFX puddle meshes: plane + alphaMap material).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const PORT = 4323;
mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function load(q, start = true) {
  await page.goto(`http://localhost:${PORT}/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  if (start) {
    await page.evaluate(() => document.querySelector('#startBtn')?.click());
    await page.waitForTimeout(800);
  }
}
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });

async function snap(name, from, to, fov = 55) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    g.camera.position.set(...from);
    g.camera.lookAt(...to);
    g.camera.fov = fov;
    g.camera.updateProjectionMatrix();
    g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5);
    window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s50w_${name}.png` });
  console.log('shot', name);
}

// nearest visible puddle to a point; returns its world pos
async function nearestPuddle() {
  return page.evaluate(() => {
    const g = window.__game;
    let best = null, bd = 1e9;
    for (const c of g.scene.children) {
      if (!c.isMesh || !c.material || !c.material.alphaMap) continue;
      if (Math.abs(c.position.y - 0.03) > 0.01) continue;
      const d = (c.position.x) ** 2 + (c.position.z + 30) ** 2;
      if (d < bd) { bd = d; best = { x: c.position.x, y: c.position.z, s: c.scale.x }; }
    }
    return best;
  });
}

for (const [tag, q] of [['day', '?time=0.5&rain=1'], ['night', '?time=0.93&rain=1']]) {
  await load(q);
  await page.evaluate(() => { window.__game.player.pos.set(0, 0, -30); });
  await freeze();
  await page.evaluate(() => { for (let i = 0; i < 60; i++) window.__stepOnce(0.05); });
  const p = await nearestPuddle();
  console.log(tag, 'puddle at', JSON.stringify(p));
  if (p) {
    // low glancing camera 7m away, aimed at the puddle
    const dx = p.x, dz = p.y + 30;
    const L = Math.hypot(dx, dz) || 1;
    const cx = p.x + (dx / L) * 7, cz = p.y + 30 + (dz / L) * 7;
    await snap(`puddle_${tag}`, [cx, 2.2, cz], [p.x, 0.1, p.y], 58);
  }
  await snap(`street_${tag}`, [0, 1.7, -8], [0, 2.2, -62], 62);
}
console.log('ERRORS:', JSON.stringify(errors));
await browser.close().catch(() => {});
server.kill();
process.exit(errors.length ? 1 : 0);
