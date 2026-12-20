// s27 fresh-eyes batch: ONBOARDING + TOUCH layer — never harshly judged on
// its own. Title CONTROLS/SETTINGS panels (desktop AND 390px mobile), the
// enter-a-car affordance on foot (desktop + mobile), radio UI states, live
// touch-button layout while driving (gas held), busted flow's result path.
// Live page screenshots (DOM UI must be visible — no frozen custom cam).
import { chromium, devices } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4271', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const errors = [];
async function mkPage(opts, tag) {
  const page = await browser.newPage(opts);
  page.on('pageerror', e => errors.push(`[${tag}] ` + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(`[${tag}] ` + m.text()); });
  page.load = async (q) => {
    await page.goto(`http://localhost:4271/${q}`, { waitUntil: 'load' });
    await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  };
  page.snap = async (name, wait = 250) => {
    await page.waitForTimeout(wait);
    await page.screenshot({ timeout: 180000, path: `shots/s27_${name}.png` });
    console.log('shot', name);
  };
  page.key = (code) => page.evaluate((c) => {
    // real keydown/keyup so handlers that read e.code fire
    for (const type of ['keydown', 'keyup']) {
      const ev = new KeyboardEvent(type, { code: c, bubbles: true });
      if (type === 'keydown') Object.defineProperty(ev, 'repeat', { value: false });
      window.dispatchEvent(ev);
      document.dispatchEvent(ev);
    }
  }, code);
  return page;
}

// ================= DESKTOP =================
const d = await mkPage({ viewport: { width: 1280, height: 720 } }, 'desktop');

// 1. TITLE CONTROLS panel
await d.load('?time=0.5');
await d.evaluate(() => document.querySelector('#controlsBtn').click());
await d.snap('title_controls');

// 2. TITLE SETTINGS panel
await d.evaluate(() => {
  document.querySelector('#controlsPanel').style.display = 'none';
  document.querySelector('#settingsBtn').click();
});
await d.snap('title_settings');

// 3. On foot NEXT TO A PARKED CAR — what affordance tells the player "E"?
await d.evaluate(() => document.querySelector('#startBtn').click());
await d.waitForTimeout(1200);
{
  const spot = await d.evaluate(() => {
    const g = window.__game;
    // nearest enterable vehicle to the player, then park the player beside it
    const near = g.vehicles.nearest(g.player.pos, 60);
    if (!near) return null;
    const side = new g.THREE.Vector3(1, 0, 0).applyQuaternion(near.mesh.quaternion);
    g.player.pos.set(near.pos.x + side.x * 2.2, 0, near.pos.z + side.z * 2.2);
    return { x: near.pos.x, z: near.pos.z, kind: near.kind, mode: near.mode };
  });
  console.log('nearcar', JSON.stringify(spot));
  await d.waitForTimeout(400);
  await d.snap('foot_near_car');
}

// 4. Radio UI: cycle twice, read the label
await d.key('KeyR'); await d.waitForTimeout(300);
await d.key('KeyR'); await d.waitForTimeout(300);
await d.snap('radio_two');
console.log('radioLine:', await d.evaluate(() => document.getElementById('radioLine').textContent));

// 5. Busted: fine toast pinned + pause overlay behind it (restart path)
await d.evaluate(() => {
  const t = document.getElementById('toast');
  t.textContent = '🚔 BUSTED! Fine ₨412';
  t.classList.add('show');
  window.__game.police.onWantedChange(2);
});
await d.snap('busted_pin');

await d.close();

// ================= MOBILE (iPhone 13 profile) =================
const m = await mkPage({ ...devices['iPhone 13'] }, 'mobile');

await m.load('?time=0.5');
await m.snap('m_title', 800);
await m.evaluate(() => document.querySelector('#controlsBtn').click());
await m.snap('m_controls');
await m.evaluate(() => {
  document.querySelector('#controlsPanel').style.display = 'none';
  document.querySelector('#startBtn').click();
});
await m.waitForTimeout(1500);
await m.snap('m_foot');

// near a parked car on foot — is the 🚪 affordance legible in context?
{
  const spot = await m.evaluate(() => {
    const g = window.__game;
    const near = g.vehicles.nearest(g.player.pos, 60);
    if (!near) return null;
    const side = new g.THREE.Vector3(1, 0, 0).applyQuaternion(near.mesh.quaternion);
    g.player.pos.set(near.pos.x + side.x * 2.2, 0, near.pos.z + side.z * 2.2);
    return { kind: near.kind };
  });
  console.log('m nearcar', JSON.stringify(spot));
  await m.waitForTimeout(400);
  await m.snap('m_foot_near_car');
}

// driving with GAS physically held down — live touch layout under the thumb
await m.evaluate(() => window.__giveCar());
await m.waitForTimeout(700);
await m.evaluate(() => {
  const b = document.getElementById('btnGas');
  const r = b.getBoundingClientRect();
  const fire = (type) => b.dispatchEvent(new PointerEvent(type, {
    bubbles: true, pointerId: 7, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2,
  }));
  fire('pointerdown');
});
await m.waitForTimeout(1100);
await m.snap('m_drive_gas');
await m.evaluate(() => {
  const b = document.getElementById('btnGas');
  b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7 }));
});

console.log('ERRORS:', JSON.stringify(errors));
await browser.close(); server.kill(); process.exit(errors.length ? 1 : 0);
