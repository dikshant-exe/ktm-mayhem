// s26 fresh-eyes batch: the UI LAYER — never harshly judged on its own in
// 25 sessions. Title screen, full HUD day + night, mission panel (normal +
// urgent), story dialog + objective panel, wanted stars + wanted toast,
// busted toast, speedo while driving, pause overlay, minimap close-up.
// Live page screenshots (DOM UI must be visible — no frozen custom cam).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4261', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

async function load(q) {
  await page.goto(`http://localhost:4261/${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
}
async function shot(name) {
  await page.waitForTimeout(150);
  await page.screenshot({ timeout: 180000, path: `shots/s26_${name}.png` });
  console.log('shot', name);
}

// ---------- 1. TITLE SCREEN ----------
await load('?time=0.5');
await page.waitForTimeout(1200);
await shot('title');

// ---------- 2. DAY HUD, on foot at spawn ----------
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(1500);
await shot('hud_day_foot');

// ---------- 3. SPEEDO while in a vehicle ----------
await page.evaluate(() => window.__giveCar());
await page.waitForTimeout(900);
await shot('hud_in_vehicle');

// ---------- 4. MISSION PANEL normal + urgent ----------
await page.evaluate(() => {
  const g = window.__game;
  g.missions._next();
  g.missions.timer = 22;
});
await page.waitForTimeout(400);
await shot('mission_normal');
await page.evaluate(() => { window.__game.missions.timer = 5.5; });
await page.waitForTimeout(400);
await shot('mission_urgent');

// ---------- 5. STORY dialog + objective panel ----------
await page.evaluate(() => {
  const g = window.__game;
  g.missions.state = 'idle';
  document.getElementById('mission').style.display = 'none';
  g.story.onDialog('Baa', 'Kaju, beta! Three kettle-fuls of chai, and the mayor\'s office is thirsty. Don\'t spill your own dignity this time.');
});
await page.waitForTimeout(400);
await shot('story_dialog');
await page.evaluate(() => {
  const g = window.__game;
  g.story.onDialogEnd();
  g.story.onObjective('Deliver the chai to the mayor\'s office before it goes cold. ☕');
});
await page.waitForTimeout(400);
await shot('story_panel');

// ---------- 6. WANTED stars + toast, then BUSTED toast ----------
await page.evaluate(() => window.__game.police.onWantedChange(3));
await page.waitForTimeout(300);
await shot('wanted3_toast');
await page.evaluate(() => {
  window.__game.police.onWantedChange(0);
  window.__game.police.onBusted(412);
});
await page.waitForTimeout(300);
await shot('busted_toast');

// ---------- 7. MINIMAP close-up ----------
{
  const box = await (await page.$('#minimapWrap')).boundingBox();
  await page.screenshot({ timeout: 180000, path: 'shots/s26_minimap.png', clip: box });
  console.log('shot minimap');
}

// ---------- 8. PAUSE OVERLAY + settings ----------
await page.evaluate(() => document.getElementById('btnPause').click());
await page.waitForTimeout(400);
await shot('pause');
await page.evaluate(() => document.getElementById('pauseSettingsBtn').click());
await page.waitForTimeout(300);
await shot('pause_settings');
await page.evaluate(() => window.__setPaused(false));
await page.evaluate(() => { document.getElementById('pauseOverlay').style.display = 'none'; });

// ---------- 9. NIGHT HUD ----------
await load('?time=0.97');
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(1500);
await shot('hud_night_foot');

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
