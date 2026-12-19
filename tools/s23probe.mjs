// s23 probes: (a) scooter lamp/mirror materials at noon — which mesh carries
// the amber blob; (b) pickup marker visibility at noon — opacity/colour/scale
// of beam + icon from the street.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4234;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);

// (a) scooter materials — find the player's parked scooter group, list every
// mesh with emissive material state
const a = await page.evaluate(() => {
  const g = window.__game;
  const f = g.focus();
  const out = [];
  g.scene.traverse(o => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      const e = m.emissive;
      if (e && (e.r > 0.05 || e.g > 0.05 || e.b > 0.05) && m.emissiveIntensity !== 0) {
        const wp = o.getWorldPosition(new g.THREE.Vector3());
        if (wp.distanceTo(f.pos) < 8) {
          out.push({ name: o.name || '(anon)', parent: o.parent?.name || '', color: '#' + m.color.getHexString(), emissive: '#' + e.getHexString(), ei: m.emissiveIntensity, pos: wp.x.toFixed(1) + ',' + wp.z.toFixed(1) });
        }
      }
    }
  });
  return out;
});
console.log('EMISSIVE NEAR PLAYER:', JSON.stringify(a, null, 1));

// (b) marker: force it 30m down the road, then read its live render state
const b = await page.evaluate(() => {
  const g = window.__game; const f = g.focus();
  const p = g.missions.pickup;
  p.visible = true;
  p.position.set(f.pos.x + 30, 0, f.pos.z);
  const info = [];
  p.traverse(o => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) info.push({ name: o.name || '(anon)', type: m.type, opacity: m.opacity, color: m.color ? '#' + m.color.getHexString() : null, emissive: m.emissive ? '#' + m.emissive.getHexString() + '@' + m.emissiveIntensity : null, blending: m.blending, scale: o.scale.x });
  });
  return info;
});
console.log('MARKER STATE:', JSON.stringify(b, null, 1));

await browser.close(); server.kill(); process.exit(0);
