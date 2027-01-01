// s98d: zoom on the TRUE marquee tempo (the member wearing paradeBulbs),
// frozen 10 m ahead of the lens, night + day, clipped + full frames.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
for (let i = 0; i < 150; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.state = 'dry'; g.monsoon.timer = 1e9; g.monsoon.rain = 0;
  window.__pumpHidden = (n) => {
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(n);
    g.renderer.render = real;
  };
});
const freezeMarquee = async (time, leadZ, playerX = 6.5, playerZ = -10) => {
  return page.evaluate(([tm, lz, px, pz]) => {
    const g = window.__game;
    g.player.placeAt({ x: px, y: 0, z: pz }, 0);
    g.dayNight.time = tm;
    window.__setPaused(false);
    window.__pumpHidden(40);
    g.player.setVisible(false);
    // clean slate: _spawn does NOT clear the convoy (update() guarantees an
    // empty convoy before spawning; direct calls must too — s98 probe bug)
    for (const v of g.swarm.convoy) g.scene.remove(v.mesh);
    g.swarm.convoy = [];
    g.swarm._spawn();
    // place ALL members marching dir=+1 with the TRUE marquee tempo in front
    const bulbMat = g.swarm.paradeBulbs;
    const isLead = (v) => {
      let hit = false;
      v.mesh.traverse((o) => { if (o.material === bulbMat) hit = true; });
      return hit;
    };
    const lead = g.swarm.convoy.find(isLead);
    const ix = g.swarm.convoy.indexOf(lead);
    // slot 0 = lead, others trail 9 m behind in convoy order
    g.swarm.convoy.forEach((v, i) => {
      const slot = i === ix ? 0 : (i < ix ? i + 1 : i);
      v.placeOn('z', 1, 0, lz - slot * 9);
    });
    for (const v of g.swarm.convoy) { v.maxSpeed = 0; v.speed = 0; v._vmax = 0; }
    // UNPAUSED pumps so the per-frame lamp dial runs on the fresh material,
    // THEN freeze (s98 probe bug: dial ran before the marquee existed)
    window.__pumpHidden(3);
    window.__setPaused(true);
    window.__pump(2);
    const p = lead.getPos(new g.THREE.Vector3());
    const box = new g.THREE.Box3().setFromObject(lead.mesh);
    const toScreen = (v3) => {
      const q = v3.clone().project(g.camera);
      return { x: Math.round((q.x * 0.5 + 0.5) * 1280), y: Math.round((-q.y * 0.5 + 0.5) * 720) };
    };
    return {
      leadIx: ix, pos: p.toArray().map(n => +n.toFixed(2)),
      boxMaxY: +box.max.y.toFixed(2),
      minS: toScreen(box.min), maxS: toScreen(box.max),
      bulbIntensity: +bulbMat.emissiveIntensity.toFixed(3),
      nightFactor: +g.dayNight.nightFactor.toFixed(3),
    };
  }, [time, leadZ, playerX, playerZ]);
};
// NIGHT frozen 10 m ahead of the camera (camera z=-11 -> tempo z≈-1)
let info = await freezeMarquee(20.5 / 24, -1, -2.6, -20);
console.log('night:', JSON.stringify(info));
let cx = (info.minS.x + info.maxS.x) / 2, cy = (info.minS.y + info.maxS.y) / 2;
let w = Math.min(520, Math.abs(info.maxS.x - info.minS.x) + 120), h = Math.min(520, Math.abs(info.maxS.y - info.minS.y) + 120);
await page.screenshot({ path: 'shots/s98d_night_zoom.png', timeout: 45000, clip: { x: Math.max(0, cx - w / 2), y: Math.max(0, cy - h / 2), width: w, height: h } });
await page.screenshot({ path: 'shots/s98d_night_state.png', timeout: 45000 });
await page.screenshot({ path: 'shots/s98d_night_full.png', timeout: 45000 });

// DAY same pose
info = await freezeMarquee(14 / 24, -1, -2.6, -20);
console.log('day:', JSON.stringify(info));
cx = (info.minS.x + info.maxS.x) / 2; cy = (info.minS.y + info.maxS.y) / 2;
w = Math.min(520, Math.abs(info.maxS.x - info.minS.x) + 120); h = Math.min(520, Math.abs(info.maxS.y - info.minS.y) + 120);
await page.screenshot({ path: 'shots/s98d_day_zoom.png', timeout: 45000, clip: { x: Math.max(0, cx - w / 2), y: Math.max(0, cy - h / 2), width: w, height: h } });
console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
await browser.close(); server.kill(); process.exit(0);
// extra: full frame at the night frozen state
