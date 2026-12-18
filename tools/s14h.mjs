// s14 harness library: teleport helper that WAITS for the chase camera to
// actually arrive (headless slow-mo camera crawls ~12m/s; naive waits leave
// it 45m behind mid-flight — the s14v_pagoda_front artifact).
// Import from a batch script; runs only when executed directly.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export async function makeHarness({ viewport = { width: 1280, height: 720 } } = {}) {
  mkdirSync('shots', { recursive: true });
  const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
  await new Promise(r => setTimeout(r, 2500));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

  // teleport + wait until the chase camera is within `near` m of the focus
  // AND, when `look` [dx,dz] is given, has converged BEHIND the player on
  // that side. Distance alone is not enough: after long teleports the cam
  // yaw is still mid-rotation (it orbits while approaching), so shots aim
  // the opposite way — the s14 outskirts / "unintuitive heading" artifact.
  async function go(place, { near = 7, maxMs = 30000, look = null } = {}) {
    await page.evaluate(place);
    const t0 = Date.now();
    while (Date.now() - t0 < maxMs) {
      const ok = await page.evaluate(({ look, near }) => {
        const g = window.__game;
        const f = g.focus ? g.focus.pos ?? g.focus : g.player.pos;
        const c = g.camera.position;
        if (c.distanceTo(f) >= near) return false;
        if (!look) return true;
        const bx = c.x - f.x, bz = c.z - f.z; // cam - player = opposite of look
        const len = Math.hypot(bx, bz) || 1;
        return (bx * look[0] + bz * look[1]) / len < -0.85; // behind
      }, { look, near });
      if (ok) break;
      await page.waitForTimeout(400);
    }
    await page.waitForTimeout(1600); // framing settle
  }

  async function snap(name, url, place, opts = {}) {
    await page.goto(`http://localhost:4173/${url}`, { waitUntil: 'load' });
    await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
    await page.evaluate(() => document.querySelector('#startBtn')?.click());
    await page.waitForTimeout(400);
    await go(place, opts);
    await page.screenshot({ path: `shots/${name}.png` });
    console.log('shot', name);
  }

  // frozen-frame aerial (rAF killed, custom camera) — chase cam can't be parked
  async function aerial(name, url, cx, cz, alt = 90, lookY = 0) {
    await page.goto(`http://localhost:4173/${url}`, { waitUntil: 'load' });
    await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
    await page.evaluate(() => document.querySelector('#startBtn')?.click());
    await page.waitForTimeout(800);
    await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
    await page.waitForTimeout(150);
    await page.evaluate(({ cx, cz, alt, lookY }) => {
      const g = window.__game;
      const cam = new (g.camera.constructor)(55, 16 / 9, 0.5, 4000);
      cam.position.set(cx, alt, cz + 0.01);
      cam.lookAt(cx, lookY, cz);
      cam.updateMatrixWorld(true);
      g.renderer.render(g.scene, cam);
    }, { cx, cz, alt, lookY });
    await page.waitForTimeout(150);
    await page.screenshot({ path: `shots/${name}.png` });
    console.log('shot', name);
    await page.evaluate(() => { window.requestAnimationFrame = window.__raf; });
  }

  const done = async () => {
    console.log('ERRORS:', errors.length ? errors : 'none');
    await browser.close(); server.kill(); process.exit(0);
  };
  return { page, snap, aerial, go, done, errors };
}

export const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
