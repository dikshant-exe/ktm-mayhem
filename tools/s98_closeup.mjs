// s98b: marquee close-up — is the lead tempo's festival marquee present but
// subpixel (size problem) or broken (bulbs not igniting / geometry missing)?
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
const setup = async (time, x = 6.5, z = -10) => {
  await page.evaluate(([tm, px, pz]) => {
    const g = window.__game;
    g.player.placeAt({ x: px, y: 0, z: pz }, 0);
    g.dayNight.time = tm;
    window.__setPaused(false);
    window.__pumpHidden(40);
  }, [time, x, z]);
};
const clearNear = async (r = 18) => {
  await page.evaluate((rad) => {
    const g = window.__game;
    const px = g.player.pos.x, pz = g.player.pos.z;
    const near = (o) => { const p = o.position; return p && Math.hypot(p.x - px, p.z - pz) < rad; };
    if (g.peds && g.peds.peds) for (const p of g.peds.peds) if (p.model && near(p.model)) p.model.visible = false;
    if (g.cows && g.cows.cows) for (const c of g.cows.cows) { const m = c.group || c.mesh; if (m && near(m)) m.visible = false; }
    for (const v of g.vehicles.vehicles) if (v.mode === 'parked' && near(v.mesh)) v.mesh.visible = false;
    if (g.market && g.market.groups) for (const gr of g.market.groups) if (near(gr, 1.3)) gr.visible = false;
  }, r);
};
const shoot = async (name) => {
  await clearNear();
  await page.evaluate(() => { window.__game.player.setVisible(false); window.__setPaused(true); window.__pump(2); });
  await page.screenshot({ path: `shots/s98b_${name}.png`, timeout: 45000 });
  await page.evaluate(() => { window.__game.player.setVisible(true); window.__setPaused(false); });
};
// spawn the parade and FREEZE it (zero speed) with the marquee tempo 8 m
// in front of the lens — geometry inspection, not motion
const freezeMarquee = async () => {
  await page.evaluate(() => {
    const g = window.__game;
    g.swarm._spawn();
    // dir=+1: marquee member is i=0, front-most (largest along). Player at
    // z=-10, camera ~z=-13: place the marquee tempo at z=-2 (11 m ahead of
    // the lens), followers trailing 9 m behind it, everyone frozen.
    g.swarm.convoy.forEach((v, i) => v.placeOn('z', 1, 0, -2 - i * 9));
    for (const v of g.swarm.convoy) { v.maxSpeed = 0; v.speed = 0; v._vmax = 0; }
    const lead = g.swarm.convoy[0];
    window.__leadInfo = {
      z: +lead.getPos(new (Object.getPrototypeOf(lead.mesh.position).constructor)()).z,
      kids: lead.mesh.children.length,
    };
  });
};
await setup(20.5 / 24);
await freezeMarquee();
await page.evaluate(() => window.__pumpHidden(3));
await shoot('night_marquee_11m');
// true close: marquee 2 m ahead of the camera (z=-11)
await page.evaluate(() => {
  const g = window.__game;
  g.swarm.convoy.forEach((v, i) => v.placeOn('z', 1, 0, -11 - i * 9));
});
await page.evaluate(() => window.__pumpHidden(2));
await shoot('night_marquee_2m');
// DAY same poses
await setup(14 / 24);
await freezeMarquee();
await page.evaluate(() => window.__pumpHidden(3));
await shoot('day_marquee_8m');
console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
console.log('lead:', JSON.stringify(await page.evaluate(() => window.__leadInfo)));
await browser.close(); server.kill(); process.exit(0);
