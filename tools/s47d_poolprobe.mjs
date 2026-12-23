// s47d: night pool state probe — is the pool system on, and are quads placed right?
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4316;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERROR:', e.message));
console.log('server up, loading page…');
await page.goto(`http://localhost:${PORT}/?time=0.93`, { waitUntil: 'load' });
console.log('page loaded, waiting for __game…');
await page.waitForFunction(() => !!window.__game, null, { timeout: 150000 });
console.log('game ready');
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
const out = await page.evaluate(() => {
  const g = window.__game;
  const dn = g.dayNight;
  // force power on, full night glow
  dn.powerOn = true; dn.powerTimer = 999;
  dn.update(0.016);
  const city = g.city;
  const pm = city.lampPoolMat;
  // count lamp pool instances by finding the InstancedMesh with the pool material
  let poolMesh = null, lensMesh = null;
  g.scene.traverse(o => {
    if (o.isInstancedMesh && o.material === pm) poolMesh = o;
    if (o.isInstancedMesh && o.material && o.material.userData && o.material.userData.base === 0xfff2c4) lensMesh = o;
  });
  const info = m => {
    if (!m) return null;
    m.computeBoundingSphere();
    const b = m.boundingSphere;
    return { count: m.count, r: +b.radius.toFixed(1), c: [b.center.x, b.center.y, b.center.z] };
  };
  return {
    night: dn.nightFactor, powerOn: dn.powerOn,
    poolOpacity: pm && +pm.opacity.toFixed(3),
    pool: info(poolMesh), lens: info(lensMesh),
    fogFar: +g.scene.fog.far.toFixed(0),
  };
});
console.log(JSON.stringify(out));
await browser.close(); server.kill();
