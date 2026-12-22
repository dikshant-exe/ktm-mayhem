// s44 expansion evidence: boot once, sweep the new 11x11 ring + old anchors.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
mkdirSync('shots', { recursive: true });

const shots = [
  // [name, x, z, heading, time] — headings in radians (0 = +Z south? matches placeAt)
  ['s44_ring_street_n', 160, 207, Math.PI, ''],        // outer ring block row, looking north
  ['s44_ring_corner', 207, 207, Math.PI * 1.25, ''],   // outermost corner block
  ['s44_midring_street', 160, 161, Math.PI * 0.75, ''],// between ring roads 138/184
  ['s44_edge_looking_out', 230, 100, Math.PI, ''],     // outermost road, facing the apron
  ['s44_temple_square', -69, -30, 0, ''],              // old anchor: temple square unchanged
  ['s44_stupa', 69, 40, 0, ''],                        // old anchor: eyes stupa unchanged
  ['s44_race_newleg', 138, -100, Math.PI, ''],         // new race leg on the ring
  ['s44_plaza', 23, 44, Math.PI, ''],                  // plaza + thamel unchanged
  ['s44_ring_night', 160, 207, Math.PI, '20:00'],      // night on the ring (windows/neon)
];

for (const [name, x, z, h, time] of shots) {
  const q = time ? `?time=${encodeURIComponent(time)}` : '';
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
  await page.goto(`http://localhost:4173/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.evaluate(() => document.querySelector('#startBtn').click());
  await page.waitForTimeout(300);
  await page.evaluate(([px, pz, hd]) => {
    window.__game.player.placeAt({ x: px, y: 0, z: pz }, hd);
  }, [x, z, h]);
  await page.waitForTimeout(2500);
  // s43 harness lesson: the live RAF loop blocks screenshot stability — freeze first
  await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
  await page.screenshot({ path: `shots/${name}.png` });
  await page.evaluate(() => { window.requestAnimationFrame = window.__raf; window.__kickLoop && window.__kickLoop(); });
  if (errors.length) console.log(name, 'ERRORS:', errors.join(' | '));
  await page.close();
  console.log('shot', name);
}
// census + merge stats from one live page
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
const stats = await page.evaluate(() => ({
  merge: window.__mergeStats,
  chunks: Object.keys(window.__game.scene.children.reduce((m, o) => (m[o.uuid] = 1, m), {})).length,
  roads: window.__game.city ? 'n/a' : 'n/a',
}));
console.log('merge stats', JSON.stringify(stats.merge));
await browser.close();
server.kill();
process.exit(0);
