// s43 fresh-eyes sweep.
//   A. WEST PAGODA TORANA (s42 carry-forward: "still a flat gold T") — macro
//      + front, day + night. Confirmed in city.js: the torana is literally
//      TWO gold boxes (2.5x0.42 bar + 0.42x0.42 stub) over the door.
//   B. EAST TRANSITION GABLE (s41/s42 mild carry) — from-street re-shots.
//   C. THE UI LAYER, never judged as itself (s23/s26/s27 patched it but no
//      session ever photographed it as UI design):
//      title screen, HUD idle, HUD with story panel + dialog + 3 stars +
//      toast, busted band, pause box, pause settings, minimap crop, and a
//      full phone-layout pass (390x844 touch) incl. the touch button cluster.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4311;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function load(q, start = true) {
  await page.goto(`http://localhost:${PORT}/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  if (start) {
    await page.evaluate(() => document.querySelector('#startBtn')?.click());
    await page.waitForTimeout(800);
  }
}
const freeze = () => page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
// thaw must also RE-KICK the tick loop — the frozen last tick scheduled
// through the no-op, so restoring rAF alone leaves the game loop dead
const thaw = () => page.evaluate(() => { window.requestAnimationFrame = window.__raf; window.__kickLoop && window.__kickLoop(); });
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
  await page.screenshot({ path: `shots/s43_${name}.png` });
  console.log('shot', name);
}
// DOM-UI shot: freeze RAF first — the live loop keeps headless-shell from
// ever reaching screenshot stability (30s timeout on chromium-headless 159)
async function uiShot(name) {
  await freeze();
  await page.screenshot({ path: `shots/s43_${name}.png` });
  await thaw();
  console.log('shot', name);
}

// ---------- A. west pagoda torana ----------
const TX = -69, TZ = -69; // landmark block '2,2'
await load('?time=0.5');
{
  await freeze();
  // door face is at tz+3.34, torana bar at plinthTop(1.9)+3.12..3.55 -> y ~5.0-5.5
  await snap('torana_macro', [TX, 4.4, TZ + 7.6], [TX, 5.0, TZ + 3.3], 42);
  await snap('torana_door_macro', [TX + 1.2, 2.6, TZ + 6.4], [TX, 3.4, TZ + 3.3], 48);
  await snap('pagoda_front', [TX, 2.0, TZ + 17], [TX, 4.5, TZ], 60);
  await thaw();
}
await load('?time=0.93');
{
  await freeze();
  await snap('torana_night', [TX + 1.5, 4.6, TZ + 7.0], [TX, 5.0, TZ + 3.3], 44);
  await thaw();
}

// ---------- B. east transition gable ----------
await load('?time=0.5');
{
  await freeze();
  await snap('east_gable_a', [50, 5.0, 6], [92, 4, 3], 55);
  await snap('east_gable_b', [62, 3.0, 14], [92, 6, 2], 60);
  await thaw();
}

// ---------- C. UI sweep (desktop) ----------
await load('?time=0.5', false);
await uiShot('c_title'); // HUD hidden behind the menu (s23); judge the menu itself

await load('?time=0.5');
await uiShot('c_hud_idle');

// full HUD: story objective + giver dialog + 3 stars + toast (onWantedChange toasts)
await page.evaluate(() => {
  const g = window.__game;
  g.story.onObjective('Deliver the chai to NAXAL BHANDAR before it goes cold');
  g.story.onDialog('KAJU', 'Oii, chai jane bela bhayo! Siddle down New Road — police haru chha aaja.');
  g.police.stars = 3;
  g.police.onWantedChange(3);
});
await uiShot('c_hud_full');

// busted band
await page.evaluate(() => {
  const g = window.__game;
  g.police.stars = 0; g.police.onWantedChange(0);
  g.police.onBusted(1500);
});
await uiShot('c_busted');

// pause box + pause settings
await page.evaluate(() => document.getElementById('btnPause').click());
await uiShot('c_pause');
await page.evaluate(() => document.getElementById('pauseSettingsBtn')?.click());
await uiShot('c_pause_settings');
await page.evaluate(() => { document.getElementById('resumeBtn')?.click(); });

// minimap crop (element screenshots hang on font loading here — clip instead;
// minimapWrap sits top-right at 10px inset, 128px canvas + 6px pad)
await freeze();
await page.screenshot({ path: 'shots/s43_c_minimap.png', clip: { x: 1280 - 160, y: 0, width: 160, height: 170 } });
await thaw();
console.log('shot c_minimap');

// speedo in-vehicle + enter hint
await page.evaluate(() => { window.__giveCar(); });
await page.waitForTimeout(600);
await uiShot('c_in_vehicle');

// ---------- C2. phone layout (390x844, touch) ----------
const mpage = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const merrors = [];
mpage.on('pageerror', e => merrors.push(e.message));
mpage.on('console', m => { if (m.type() === 'error') merrors.push(m.text()); });
await mpage.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await mpage.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await mpage.evaluate(() => document.querySelector('#startBtn')?.click());
await mpage.waitForTimeout(900);
await mpage.screenshot({ path: 'shots/s43_c_phone_idle.png' });
console.log('shot c_phone_idle');
await mpage.evaluate(() => {
  const g = window.__game;
  g.story.onObjective('Deliver the chai to NAXAL BHANDAR before it goes cold');
  g.story.onDialog('KAJU', 'Oii, chai jane bela bhayo! Siddle down New Road.');
  g.police.stars = 2; g.police.onWantedChange(2);
});
await mpage.waitForTimeout(300);
await mpage.screenshot({ path: 'shots/s43_c_phone_full.png' });
console.log('shot c_phone_full');

console.log('ERRORS:', errors.join('\n') || 'none');
console.log('PHONE ERRORS:', merrors.join('\n') || 'none');
await browser.close(); server.kill(); process.exit(0);
