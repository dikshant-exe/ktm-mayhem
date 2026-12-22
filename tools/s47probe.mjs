// s47: probe the two suspected regressions from the evidence batch.
// (a) race invite toast visible far from the gate
// (b) utility pole on the road centreline
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4318;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

await page.goto(`http://localhost:${PORT}/?time=0.27`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);

const info = await page.evaluate(() => {
  const g = window.__game;
  const out = {};
  // (a) race invite
  const el = document.querySelector('#raceLine');
  out.raceLine = el ? { display: getComputedStyle(el).display, text: el.textContent } : 'missing';
  out.playerPos = { x: g.player.pos.x.toFixed(1), z: g.player.pos.z.toFixed(1) };
  out.raceGate = g.races && g.races.gate ? { x: g.races.gate.position.x.toFixed(1), z: g.races.gate.position.z.toFixed(1) } : (g.races && g.races.start ? JSON.stringify(g.races.start) : 'unknown');
  out.raceKeys = g.races ? Object.keys(g.races) : [];
  // (b) poles near the road centre at x=0
  const poles = [];
  g.scene.traverse(o => {
    if (o.userData && o.userData.kind === 'pole') poles.push([o.position.x, o.position.z]);
  });
  out.poleCount = poles.length;
  out.polesNearCentre = poles.filter(p => Math.abs(p[0]) < 8 || Math.abs(p[1]) < 8);
  return out;
});
console.log(JSON.stringify(info, null, 1));
console.log('ERRORS:', JSON.stringify(errors));
await browser.close();
server.kill();
