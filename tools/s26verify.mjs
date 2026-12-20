// s26 verify: HUD layout fixes. Three kinds of evidence:
// 1. DOM geometry probes (overlap checks — immune to the 39s/frame render lag
//    that makes transient UI unphotographable on this runner).
// 2. Pause via a real pointerdown (btnPause listens on pointerdown, so .click()
//    in the old s26 tools silently did nothing — harness artifact, not a bug).
// 3. Screenshots of persistent UI, incl. a toast forced to stay shown (real
//    toasts expire in <=2.2s, far under the per-frame render time here).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4265', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto('http://localhost:4265/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(1200);

const rects = () => page.evaluate(() => {
  const r = {};
  for (const id of ['leftCol', 'stats', 'story', 'mission', 'weather', 'stars', 'raceLine', 'toast']) {
    const el = document.getElementById(id);
    if (!el) { r[id] = null; continue; }
    const b = el.getBoundingClientRect();
    r[id] = { x: +b.x.toFixed(0), y: +b.y.toFixed(0), w: +b.width.toFixed(0), h: +b.height.toFixed(0), shown: b.width > 0 };
  }
  return r;
});
const overlap = (a, b) => a.shown && b.shown &&
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

// ---------- scenario A: story objective + courier mission + wanted toast ----------
await page.evaluate(() => {
  const g = window.__game;
  g.missions._next();
  g.missions.timer = 22;
  g.story.onObjective("Deliver the chai to the mayor's office before it goes cold. ☕");
  g.police.onWantedChange(3);
  // pin the toast for photography (real toasts expire in 1.4s)
  const t = document.getElementById('toast');
  t.textContent = '🚨 WANTED! ★★★☆☆';
  t.classList.add('show');
});
await page.waitForTimeout(300);
let R = await rects();
let problems = [];
if (overlap(R.story, R.stats)) problems.push(`story overlaps stats`);
if (overlap(R.story, R.weather)) problems.push(`story overlaps weather`);
if (overlap(R.mission, R.stats)) problems.push(`mission overlaps stats`);
if (overlap(R.toast, R.story)) problems.push(`toast overlaps story`);
if (overlap(R.stars, R.raceLine)) problems.push(`stars overlaps raceLine`);
if (overlap(R.stars, R.weather)) problems.push('stars overlaps weather');
if (overlap(R.raceLine, R.toast)) problems.push('raceLine overlaps toast');
console.log('A rects:', JSON.stringify(R));
console.log('A problems:', problems.length ? problems.join('; ') : 'none');
await page.screenshot({ timeout: 180000, path: 'shots/s26f_stack.png' });

// ---------- scenario B: pause via real pointerdown ----------
await page.evaluate(() => {
  const t = document.getElementById('toast'); t.classList.remove('show');
  document.getElementById('btnPause').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
});
await page.waitForTimeout(300);
const pauseState = await page.evaluate(() => ({
  overlay: getComputedStyle(document.getElementById('pauseOverlay')).display,
  paused: !!window.__game.state.pausedProbe,
}));
console.log('B pauseOverlay display:', pauseState.overlay);
if (pauseState.overlay !== 'flex') problems.push('pause overlay did not show');
await page.screenshot({ timeout: 180000, path: 'shots/s26f_pause.png' });
await page.evaluate(() => {
  document.getElementById('pauseSettingsBtn').click();
});
await page.waitForTimeout(200);
await page.screenshot({ timeout: 180000, path: 'shots/s26f_pause_settings.png' });
await page.evaluate(() => document.getElementById('resumeBtn').click());
await page.waitForTimeout(200);
const after = await page.evaluate(() => getComputedStyle(document.getElementById('pauseOverlay')).display);
if (after !== 'none') problems.push('pause overlay did not hide on resume');
console.log('B resume overlay display:', after);

// ---------- scenario C: busted toast visual ----------
await page.evaluate(() => {
  const t = document.getElementById('toast');
  t.textContent = '🚔 BUSTED! Fine ₨412';
  t.classList.add('show');
});
await page.waitForTimeout(200);
await page.screenshot({ timeout: 180000, path: 'shots/s26f_busted.png' });

console.log('PROBLEMS:', problems.length ? problems.join('; ') : 'none');

// ---------- scenario D: mobile viewport (phone) ----------
const mpage = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
await mpage.goto('http://localhost:4265/?time=0.5', { waitUntil: 'load' });
await mpage.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await mpage.evaluate(() => document.querySelector('#startBtn')?.click());
await mpage.waitForTimeout(1200);
await mpage.evaluate(() => {
  const g = window.__game;
  g.missions._next();
  g.story.onObjective("Deliver the chai to the mayor's office before it goes cold. ☕");
});
await mpage.waitForTimeout(300);
const M = await mpage.evaluate(() => {
  const r = {};
  for (const id of ['leftCol', 'stats', 'story', 'mission', 'weather', 'stars', 'raceLine', 'minimapWrap', 'btnPause']) {
    const el = document.getElementById(id);
    const b = el.getBoundingClientRect();
    r[id] = { x: +b.x.toFixed(0), y: +b.y.toFixed(0), w: +b.width.toFixed(0), h: +b.height.toFixed(0), shown: b.width > 0 };
  }
  return r;
});
const ov = (a, b) => a.shown && b.shown &&
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const mproblems = [];
if (ov(M.story, M.stats)) mproblems.push('m: story overlaps stats');
if (ov(M.mission, M.story)) mproblems.push('m: mission overlaps story');
if (ov(M.leftCol, M.weather)) mproblems.push('m: leftCol overlaps weather');
if (ov(M.leftCol, M.stars)) mproblems.push('m: leftCol overlaps stars');
if (ov(M.leftCol, M.minimapWrap)) mproblems.push('m: leftCol overlaps minimap');
if (ov(M.story, M.raceLine)) mproblems.push('m: story overlaps raceLine');
if (ov(M.mission, M.raceLine)) mproblems.push('m: mission overlaps raceLine');
if (ov(M.raceLine, M.btnPause)) mproblems.push('m: raceLine overlaps pause btn');
if (ov(M.stars, M.btnPause)) mproblems.push('m: stars overlaps pause btn');
console.log('D mobile rects:', JSON.stringify(M));
console.log('D mobile problems:', mproblems.length ? mproblems.join('; ') : 'none');
await mpage.screenshot({ timeout: 240000, path: 'shots/s26f_mobile.png' });
problems.push(...mproblems);

// ---------- scenario E: pause settings visual (themed toggles) ----------
await page.evaluate(() => {
  document.getElementById('btnPause').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  document.getElementById('pauseSettingsBtn').click();
});
await page.waitForTimeout(200);
await page.screenshot({ timeout: 180000, path: 'shots/s26f_pause2.png' });

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(problems.length ? 1 : 0);
