// s98: NIGHT PARADE PRESENCE (s97 carry). Force-spawn the procession on the
// central N-S road at night with power pinned ON; shoot approach + close-up +
// lead detail + dusk + loadshedding variant. Judge: is the procession legible
// after dark (marquee bulbs, cabin glow, lamps) or still three dots + a toast?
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
});

const setup = async (time) => {
  await page.evaluate(async (t) => {
    const g = window.__game;
    g.player.placeAt({ x: 5.5, y: 0, z: -20 }, 0);
    g.monsoon.state = 'dry'; g.monsoon.rain = 0;
    g.dayNight.time = t; // 0.97 night, 0.80 dusk
    g.dayNight.powerOn = true; g.dayNight.powerTimer = 9999; // pin power ON
    window.__setPaused(false);
    window.__pumpHidden(120);
    window.__setPaused(true);
    window.__pump(2);
  }, time);
};

// dir=-1: the procession travels from z=+40 TOWARD the player at z=-20.
const spawnParade = () => page.evaluate(() => {
  const g = window.__game;
  g.swarm._spawn();
  g.swarm.convoy.forEach((v, i) => v.placeOn('z', -1, 0, 40 - i * 9));
  window.__pumpHidden(30);
  // the front member is the one the swarm decorated (marquee bulbs exist on it)
  let lead = null;
  for (const v of g.swarm.convoy) {
    let hit = false;
    v.mesh.traverse(o => { if (o.isMesh && g.swarm.paradeBulbs && o.material === g.swarm.paradeBulbs) hit = true; });
    if (hit) { lead = v; break; }
  }
  lead = lead || g.swarm.convoy[0];
  const p = lead.getPos(new g.THREE.Vector3());
  return {
    n: g.swarm.convoy.length,
    front: { x: +p.x.toFixed(2), z: +p.z.toFixed(1) },
    bulbMat: !!g.swarm.paradeBulbs,
    dressMeshes: (() => { let n = 0; lead.mesh.traverse(o => { if (o.isMesh && o.material === g.swarm.paradeBulbs) n++; }); return n; })(),
  };
});

const shoot = async (name) => {
  await page.evaluate(() => { window.__setPaused(true); window.__pump(2); });
  await page.screenshot({ path: `shots/s98_${name}.png`, timeout: 45000 });
  await page.evaluate(() => window.__setPaused(false));
};

// --- NIGHT (time 0.97), power pinned ON ---
await setup(0.97);
console.log('SPAWN', JSON.stringify(await spawnParade()));

// parade approaching head-on, front tempo ~28m from player
await page.evaluate(() => window.__pumpHidden(20));
await shoot('night_approach');

// close-up: let the parade reach the player
await page.evaluate(() => window.__pumpHidden(170));
await shoot('night_closeup');

// probe the dialled materials at night
console.log('NIGHT DIAL', JSON.stringify(await page.evaluate(() => {
  const g = window.__game;
  const lead = g.swarm.convoy[0];
  if (!lead) return { gone: true };
  return {
    head: +lead.headlight.emissiveIntensity.toFixed(2),
    tail: +lead.tailMat.emissiveIntensity.toFixed(2),
    win: +lead.mesh.userData.winMat.emissiveIntensity.toFixed(2),
    bulbs: +g.swarm.paradeBulbs.emissiveIntensity.toFixed(2),
    convoyN: g.swarm.convoy.length,
  };
})));

// --- DUSK (0.80) ---
await setup(0.80);
console.log('DUSK DIAL', JSON.stringify(await page.evaluate(() => {
  const g = window.__game;
  const lead = g.swarm.convoy[0];
  if (!lead) return { gone: true };
  return { head: +lead.headlight.emissiveIntensity.toFixed(2), bulbs: +g.swarm.paradeBulbs.emissiveIntensity.toFixed(2) };
})));
// re-place for the dusk shot (convoy kept moving through the time change)
await page.evaluate(() => {
  const g = window.__game;
  g.swarm.convoy.forEach((v, i) => v.placeOn('z', 1, 0, 40 - i * 9));
  window.__pumpHidden(30);
});
await page.evaluate(() => window.__pumpHidden(60));
await shoot('dusk_approach');

// --- NOON daylight-glow check: bulbs must sit DARK at noon ---
await setup(0.5);
console.log('NOON DIAL', JSON.stringify(await page.evaluate(() => {
  const g = window.__game;
  const lead = g.swarm.convoy[0];
  if (!lead) return { gone: true };
  return { head: +lead.headlight.emissiveIntensity.toFixed(2), bulbs: +g.swarm.paradeBulbs.emissiveIntensity.toFixed(2), win: +lead.mesh.userData.winMat.emissiveIntensity.toFixed(2) };
})));
await page.evaluate(() => {
  const g = window.__game;
  g.swarm.convoy.forEach((v, i) => v.placeOn('z', 1, 0, 40 - i * 9));
  window.__pumpHidden(30);
});
await page.evaluate(() => window.__pumpHidden(40));
await shoot('noon_check');

// --- LOADSHEDDING variant at night: bulbs must KEEP burning ---
await setup(0.97);
await page.evaluate(() => {
  const g = window.__game;
  g.dayNight.powerOn = false; g.dayNight.powerTimer = 9999;
  window.__pumpHidden(30);
});
console.log('BLACKOUT DIAL', JSON.stringify(await page.evaluate(() => {
  const g = window.__game;
  const lead = g.swarm.convoy[0];
  return { bulbs: g.swarm.paradeBulbs ? +g.swarm.paradeBulbs.emissiveIntensity.toFixed(2) : null, loadshedding: g.dayNight.loadshedding };
})));
await page.evaluate(() => {
  const g = window.__game;
  g.swarm.convoy.forEach((v, i) => v.placeOn('z', 1, 0, 40 - i * 9));
  window.__pumpHidden(30);
});
await page.evaluate(() => window.__pumpHidden(60));
await shoot('blackout');

console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
server.kill();
process.exit(0);
