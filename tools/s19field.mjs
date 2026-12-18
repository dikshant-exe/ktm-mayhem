// s19: heightfield backdrop A/B + 8-heading sweep.
// Usage: node tools/s19field.mjs ab   -> old analytic vs new field, 3 headings, day
//        node tools/s19field.mjs sweep -> new field, 8 headings x day/dusk
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
mkdirSync('shots', { recursive: true });
const mode = process.argv[2] || 'sweep';
const PORT = 4199;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));

async function snap(name, heading, time, field) {
  await page.goto(`http://localhost:${PORT}/?time=${time}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn')?.click());
  await page.evaluate(([fieldOn, heading]) => {
    const g = window.__game;
    g.sky.setFieldVisible(!!fieldOn);
    window.__giveCar();
    const me = g.state.vehicle;
    me.pos.set(0, 0, 150); me.vel.set(0, 0, 0);
    me.heading = heading;
    me.mesh.position.copy(me.pos);
    me.mesh.rotation.y = heading;
  }, [field, heading]);
  await page.waitForTimeout(2600); // camera boom lerp settles
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}

const HEADS = [
  [0, 'north'], [Math.PI / 4, 'ne'], [Math.PI / 2, 'east'], [3 * Math.PI / 4, 'se'],
  [Math.PI, 'south'], [-3 * Math.PI / 4, 'sw'], [-Math.PI / 2, 'west'], [-Math.PI / 4, 'nw'],
];
if (mode === 'ab') {
  for (const [h, tag] of [HEADS[0], HEADS[2], HEADS[6]]) {
    await snap(`s19ab_old_${tag}`, h, 0.32, false);
    await snap(`s19ab_new_${tag}`, h, 0.32, true);
  }
} else {
  for (const [h, tag] of HEADS) {
    await snap(`s19f_day_${tag}`, h, 0.32, true);
    await snap(`s19f_dusk_${tag}`, h, 0.72, true);
  }
}
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
