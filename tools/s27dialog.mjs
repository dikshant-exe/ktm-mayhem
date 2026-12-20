// pill vs story dialog: standing beside a car with the dialog up must hide
// the pill; closing the dialog must bring it back.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4277', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto('http://localhost:4277/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  const near = g.vehicles.nearest(g.player.pos, 60);
  const side = new g.THREE.Vector3(1, 0, 0).applyQuaternion(near.mesh.quaternion);
  g.player.pos.set(near.pos.x + side.x * 2.2, 0, near.pos.z + side.z * 2.2);
});
await page.waitForTimeout(400);
const before = await page.evaluate(() => getComputedStyle(document.getElementById('enterHint')).display);
await page.evaluate(() => {
  const g = window.__game;
  g.story.onDialog('Baa', 'Beta, the scooter is RIGHT there. Take it.');
});
await page.waitForTimeout(2500);
const during = await page.evaluate(() => {
  const dbg = { dialogStyle: document.getElementById('dialog').style.display,
    dialogComputed: getComputedStyle(document.getElementById('dialog')).display,
    hintStyle: document.getElementById('enterHint').style.display };
  const pillRect = document.getElementById('enterHint').getBoundingClientRect();
  const dRect = document.getElementById('dialog').getBoundingClientRect();
  const overlap = !(pillRect.right < dRect.left || dRect.right < pillRect.left ||
    pillRect.bottom < dRect.top || dRect.bottom < pillRect.top);
  return { pill: getComputedStyle(document.getElementById('enterHint')).display, overlap, dbg };
});
await page.evaluate(() => window.__game.story.onDialogEnd());
await page.waitForTimeout(2500);
const after = await page.evaluate(() => getComputedStyle(document.getElementById('enterHint')).display);
let fails = 0;
for (const [n, ok, d] of [['pill shown before dialog', before === 'flex', before],
  ['pill hidden during dialog', during.pill === 'none' && !during.overlap, JSON.stringify(during)],
  ['pill restored after dialog', after === 'flex', after]]) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${n} ${d}`);
  if (!ok) fails++;
}
console.log('ERRORS:', JSON.stringify(errors));
await browser.close(); server.kill(); process.exit(fails || errors.length ? 1 : 0);
