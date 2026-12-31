// s97 shots: clean parade frames — no lamp pole in the sightline, weather
// pinned dry (the state machine drifted to monsoon mid-run last time).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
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
  window.__pumpHidden = (n) => {
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(n);
    g.renderer.render = real;
  };
  // pin weather dry forever (timer huge, state dry)
  g.monsoon.state = 'dry'; g.monsoon.timer = 1e9; g.monsoon.rain = 0;
});
const setup = async (time, x = 4, z = -14) => {
  await page.evaluate(([tm, px, pz]) => {
    const g = window.__game;
    // clear the camera radius (s51 lesson: random stalls/peds/vehicles engulf
    // fixed poses — market groups, peds and parked vehicles all reroll per boot)
    const near = (o, r = 9) => {
      const p = o.position;
      return p && Math.hypot(p.x - px, p.z - pz) < r;
    };
    if (g.market && g.market.groups) {
      for (const gr of g.market.groups) if (near(gr, 12)) { g.market.scene?.remove?.(gr) ?? g.scene.remove(gr); gr.visible = false; }
    }
    if (g.peds && g.peds.peds) {
      for (const p of g.peds.peds) if (p.model && near(p.model, 15)) p.model.visible = false;
    }
    if (g.cows && g.cows.cows) {
      for (const c of g.cows.cows) { const m = c.group || c.mesh; if (m && near(m, 12)) m.visible = false; }
    }
    for (const v of g.vehicles.vehicles) {
      if (v.mode === 'parked' && near(v.mesh, 14)) v.mesh.visible = false;
    }
    g.player.placeAt({ x: px, y: 0, z: pz }, 0); // east kerb, clear sightline north
    g.dayNight.time = tm;
    window.__setPaused(false);
    window.__pumpHidden(90);
  }, [time, x, z]);
};
const spawnParade = async (leaderAlong) => {
  await page.evaluate((la) => {
    const g = window.__game;
    g.swarm._spawn();
    g.swarm.convoy.forEach((v, i) => v.placeOn('z', -1, 0, la - i * 9));
  }, leaderAlong);
};
const shoot = async (name) => {
  await page.evaluate(() => { window.__setPaused(true); window.__pump(2); });
  await page.screenshot({ path: `shots/s97c_${name}.png`, timeout: 45000 });
  await page.evaluate(() => window.__setPaused(false));
};

// DAY: whole line 40-85m out, oncoming
await setup(14 / 24);
await spawnParade(50);
await page.evaluate(() => window.__pumpHidden(30));
await shoot('day_line');

// DAY: leader passing the camera (line spanning 0..45m)
await spawnParade(35);
await page.evaluate(() => window.__pumpHidden(60));
await shoot('day_pass');

// NIGHT: lamps + headlights, player OFF the corridor (s97c night fail: the
// parade shoved the on-road player into a ped and the camera clipped inside)
await setup(20.5 / 24, 6.5, -10);
await spawnParade(55);
await page.evaluate(() => window.__pumpHidden(30));
await shoot('night_line');

await spawnParade(40);
await page.evaluate(() => window.__pumpHidden(45));
await shoot('night_pass');

console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
await browser.close(); server.kill(); process.exit(0);
