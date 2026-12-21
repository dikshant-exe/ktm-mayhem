// s37 verify: lightbar rescale + aimed moonrise + clean scooter shot
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4274;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function load(q) {
  await page.goto(`http://localhost:${PORT}/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.waitForTimeout(800);
}
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
const thaw = () => page.evaluate(() => { window.requestAnimationFrame = window.__raf; });
async function snap(name, from, to, fov = 55, moon = false) {
  await page.evaluate(([from, to, fov, moon]) => {
    const g = window.__game;
    if (moon) {
      const t = new g.THREE.Vector3(g.dayNight.sunOffset.x, g.dayNight.sunHeight * 70 + 8, 24).normalize();
      g.sky.moonDisc.position.set(...from).addScaledVector(t, -395);
    }
    const cam = new (g.camera.constructor)(fov, 16 / 9, 0.3, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to, fov, moon]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s37v_${name}.png` });
  console.log('shot', name);
}

// police with rescaled bar
await load('?time=0.5');
{
  const bar = await page.evaluate(() => {
    const g = window.__game;
    g.police.addCrime(1.4);
    for (let i = 0; i < 60; i++) window.__stepOnce(1 / 30);
    const v = g.police.cruisers[0];
    if (!v) return null;
    v.pos.set(0, 0, 20); v.mesh.position.copy(v.pos);
    v.mesh.rotation.set(0, Math.PI, 0);
    v.speed = 0; v.mode = 'parked'; v.braking = false;
    if (v.lightbar) { v.lightbar[0].material.emissiveIntensity = 1.6; v.lightbar[1].material.emissiveIntensity = 0.1; }
    const box = new window.THREE.Box3().setFromObject(v.lightbar[0]);
    const sz = box.getSize(new window.THREE.Vector3());
    return { lensW: +sz.x.toFixed(2), s: v.mesh.scale.x };
  });
  console.log('lens world width:', JSON.stringify(bar));
  await freeze();
  await snap('police_front2', [2.2, 1.6, 26.5], [0, 1.0, 20], 42);
  await snap('roof_top2', [0, 7.5, 21.8], [0, 1.4, 20], 50);
  await snap('police_night2', [2.4, 1.6, 26], [0, 1.0, 20], 45);
  await thaw();
}

// aimed moonrise
await load('?time=0.5');
{
  const info = await page.evaluate(() => {
    const g = window.__game;
    g.dayNight.time = 0.88;
    g.dayNight.loadshedding = false;
    for (let i = 0; i < 30; i++) window.__stepOnce(1 / 30);
    const t = new g.THREE.Vector3(g.dayNight.sunOffset.x, g.dayNight.sunHeight * 70 + 8, 24).normalize();
    const from = [80, 30, -150];
    // moon rides OPPOSITE the sun vector (main.js addScaledVector(_tmp, -395))
    const to = [from[0] - t.x * 200, from[1] - t.y * 200, from[2] - t.z * 200];
    return { from, to, moonWorld: [from[0] - t.x * 395, from[1] - t.y * 395, from[2] - t.z * 395].map(v => +v.toFixed(0)) };
  });
  console.log('moon aim:', JSON.stringify(info));
  await freeze();
  await snap('moonrise2', info.from, info.to, 55, true);
  await snap('moon_close', info.from, info.moonWorld, 30, true);
  await thaw();
}

// clean scooter quarter: clear traffic around the spot first
await load('?time=0.5');
{
  await page.evaluate(() => {
    const g = window.__game;
    const list = g.vehicles.vehicles;
    for (let i = list.length - 1; i >= 0; i--) {
      const v = list[i];
      if (v !== g.vehicles.playerVehicle && v !== g.police?.cruisers?.[0] && v.pos.distanceTo(new g.THREE.Vector3(4, 0, 24)) < 9) {
        g.scene.remove(v.mesh);
        list.splice(i, 1);
      }
    }
    g.player.placeAt(new g.THREE.Vector3(4, 0, 24), 2.4);
    for (let i = 0; i < 10; i++) window.__stepOnce(1 / 30);
  });
  await freeze();
  await snap('scooter_quarter2', [8.5, 1.9, 27.5], [4, 1.1, 24], 42);
  await thaw();
}

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
server.kill();
process.exit(0);
