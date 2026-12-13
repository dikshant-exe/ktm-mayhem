// Story campaign smoke test: walk the to-giver -> dialog -> objective cycle
// for every chapter, satisfying objectives programmatically.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4180', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
await page.goto('http://localhost:4180/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(400);
await page.evaluate(() => window.__giveCar());

// Types in story order (mirrors src/story.js STORY table)
const KINDS = ['deliver', 'jack', 'goto', 'speed', 'survive', 'race', 'wreck'];
const seen = [];
for (let step = 0; step < 150; step++) {
  const st = await page.evaluate(() => {
    const g = window.__game;
    const s = g.story;
    return { state: s.state, idx: s.idx, giver: s.markerGiver.visible ? { x: s.markerGiver.position.x, z: s.markerGiver.position.z } : null,
      goal: s.markerGoal.visible ? { x: s.markerGoal.position.x, z: s.markerGoal.position.z } : null };
  });
  if (st.state === 'done') break;
  if (step % 5 === 0) console.log(`step ${step}: idx=${st.idx} state=${st.state}`);
  // Headless slow-mo stretches the 5.5s dialog timer into ~30s wall time —
  // skip straight to the objective instead.
  if (st.state === 'dialog') {
    await page.evaluate(() => { window.__game.story._dialogTimer = 0.01; });
  }
  // Same for the survive chapter's 45s wanted-level timer.
  if (st.state === 'active' && KINDS[st.idx] === 'survive') {
    await page.evaluate(() => { window.__game.story._timer = 0.01; });
  }
  await page.evaluate((s) => {
    const g = window.__game;
    const f = g.focus();
    const KINDS = ['deliver', 'jack', 'goto', 'speed', 'survive', 'race', 'wreck'];
    if (s.state === 'to-giver' && s.giver) f.pos.set(s.giver.x, 0, s.giver.z);
    else if (s.state === 'active' && s.goal) f.pos.set(s.goal.x, 0, s.goal.z);
    else if (s.state === 'active') {
      const kind = KINDS[s.idx] || '';
      if (kind === 'speed') { const v = g.state.vehicle; if (v) v.vel.addScaledVector(v.forward, 60); }
      if (kind === 'survive') g.police.addCrime(2);
    }
  }, st);
  if (st.state === 'active') {
    const kind = KINDS[st.idx] || '';
    if (kind === 'jack') {
      // Exit first (E while driving exits), then stand next to a PARKED
      // tempo and press E again — teleporting the focus while driving moves
      // the car, not the player, and AI traffic drives off before E lands.
      if (await page.evaluate(() => window.__game.state.driving)) {
        await page.keyboard.press('KeyE');
        await page.waitForTimeout(300);
      }
      const ok = await page.evaluate(() => {
        const g = window.__game;
        const v = g.vehicles.vehicles.find(o => o.kind === 'tempo' && !o.wrecked && o.mode !== 'player');
        if (!v) return false;
        g.player.pos.set(v.pos.x + 1.0, 0, v.pos.z);
        return true;
      });
      if (ok) {
        await page.keyboard.press('KeyE');
        await page.waitForTimeout(400);
        const entered = await page.evaluate(() => window.__game.state.vehicle && window.__game.state.vehicle.kind);
        console.log('jack entered:', entered);
      }
    }
    if (kind === 'wreck') {
      await page.evaluate(() => {
        const g = window.__game;
        const v = g.vehicles.vehicles.find(o => o !== g.state.vehicle && !o.wrecked);
        if (v) v.takeDamage(999);
      });
    }
  }
  await page.waitForTimeout(1600);
  const after = await page.evaluate(() => ({ idx: window.__game.story.idx, state: window.__game.story.state }));
  if (after.idx > (seen.length ? seen[seen.length - 1].idx : -1) && after.state !== 'to-giver') {
    seen.push({ idx: after.idx, state: after.state, reward: true });
  }
}
const final = await page.evaluate(() => {
  const g = window.__game;
  return { idx: g.story.idx, state: g.story.state, done: g.story.done, cash: g.state.cash, posOk: Number.isFinite(g.focus().pos.x + g.focus().pos.z) };
});
console.log('final:', JSON.stringify(final));
console.log('ERRORS:', errors.length ? errors.join(' | ') : 'none');
await browser.close(); server.kill(); process.exit(0);
