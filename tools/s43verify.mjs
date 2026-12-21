// s43 verify: torana rebuild, dressed door, busted band, phone dialog lift,
// minimap legibility, gable balconies, pause overlays (pointerdown this time).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4312;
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
async function snap(name, from, to, fov = 55) {
  await page.evaluate(([from, to, fov]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(fov, 16 / 9, 0.3, 4000);
    cam.position.set(...from);
    cam.lookAt(...to);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [from, to, fov]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/s43v_${name}.png` });
  console.log('shot', name);
}
async function uiShot(name) {
  await page.waitForTimeout(250);
  await page.screenshot({ path: `shots/s43v_${name}.png` });
  console.log('shot', name);
}

// A. torana + door
const TX = -69, TZ = -69;
await load('?time=0.5');
{
  await freeze();
  await snap('torana_macro', [TX, 4.4, TZ + 7.6], [TX, 5.0, TZ + 3.3], 42);
  await snap('torana_door_macro', [TX + 1.2, 2.6, TZ + 6.4], [TX, 3.4, TZ + 3.3], 48);
  await snap('pagoda_front', [TX, 2.0, TZ + 17], [TX, 4.5, TZ], 60);
  await snap('pagoda_34', [TX + 17, 6.5, TZ + 24], [TX, 6, TZ], 55);
  await thaw();
}
await load('?time=0.93');
{
  await freeze();
  await snap('torana_night', [TX + 1.5, 4.6, TZ + 7.0], [TX, 5.0, TZ + 3.3], 44);
  await snap('pagoda_night', [TX + 17, 6.5, TZ + 24], [TX, 6, TZ], 55);
  await thaw();
}

// B. busted band — must now actually display
await load('?time=0.5');
await page.evaluate(() => { const g = window.__game; g.police.onBusted(1500); });
await uiShot('busted_band');

// C. pause overlays via pointerdown (btnPause listens on pointerdown)
await page.evaluate(() => {
  const b = document.getElementById('btnPause');
  b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
});
await uiShot('pause');
await page.evaluate(() => document.getElementById('pauseSettingsBtn')?.click());
await uiShot('pause_settings');

// D. minimap crop
await page.evaluate(() => { window.__setPaused(false); document.getElementById('pauseOverlay').style.display = 'none'; });
await page.waitForTimeout(400);
await page.screenshot({ path: 'shots/s43v_minimap.png', clip: { x: 1280 - 160, y: 0, width: 160, height: 170 } });
console.log('shot minimap');

// E. east gable with balconies
await load('?time=0.5');
{
  await freeze();
  await snap('east_gable_b', [62, 3.0, 14], [92, 6, 2], 60);
  await snap('east_gable_c', [58, 7.0, 10], [92, 5, 0], 55);
  await thaw();
}

// F. phone dialog position
const mpage = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const merrors = [];
mpage.on('pageerror', e => merrors.push(e.message));
mpage.on('console', m => { if (m.type() === 'error') merrors.push(m.text()); });
await mpage.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await mpage.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await mpage.evaluate(() => document.querySelector('#startBtn')?.click());
await mpage.waitForTimeout(900);
await mpage.evaluate(() => {
  const g = window.__game;
  g.story.onDialog('KAJU', 'Oii, chai jane bela bhayo! Siddle down New Road.');
  g.police.stars = 2; g.police.onWantedChange(2);
});
await mpage.waitForTimeout(300);
await mpage.screenshot({ path: 'shots/s43v_phone_full.png' });
console.log('shot phone_full');

console.log('ERRORS:', errors.join('\n') || 'none');
console.log('PHONE ERRORS:', merrors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);
