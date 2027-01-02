// s105: snow-path part masks — raw snow threshold, shed, patchK, snowK,
// snowCol alone, rockThrough.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4518;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(1000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(30);
  g.dayNight.time = 0.5;
  window.__pump(8);
  window.__setPaused(true);
  g.renderer.render = real;
  window.__mats = [];
  g.scene.traverse(o => { const m = o.material; if (m && m.isShaderMaterial && m.uniforms && m.uniforms.uRockDiff) window.__mats.push(m); });
  window.__patch = (pairs) => {
    for (const m of window.__mats) {
      if (!m.__origFS) m.__origFS = m.fragmentShader;
      let fs = m.__origFS;
      for (const [from, to] of pairs) { if (!fs.includes(from)) return 'MISS ' + from.slice(0, 50); fs = fs.split(from).join(to); }
      m.fragmentShader = fs; m.needsUpdate = true;
    }
    return 'ok';
  };
  window.__snap = () => {
    const cam = new (window.__game.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(0, 1.7, -238);
    cam.lookAt(0, 90, -800);
    const u = window.__game.sky.field.uniforms;
    u.uHazeAnchor.value = 235; u.uHazeBase.value = 235;
    window.__game.scene.fog.near = 70; window.__game.scene.fog.far = 470;
    window.__game.renderer.render(window.__game.scene, cam);
  };
});
const ANCHOR = 'vec3 col = alb * (uAmbCol * (0.55 + 0.42 * n.y + skyLift)';
const VAR = {
  p_thresh: [[ANCHOR, `gl_FragColor = vec4(vec3(smoothstep(line, line + snowBand, y)), 1.0); return;\n` + ANCHOR]],
  p_snowk: [[ANCHOR, `gl_FragColor = vec4(vec3(snowK), 1.0); return;\n` + ANCHOR]],
  p_snowcol: [[ANCHOR, `vec3 _sc = cap * (uAmbCol * (0.52 + 0.38 * n.y) + uSunCol * snowHead * (0.15 + 1.45 * clamp((dot(n, uSunDir) + 0.10) / 1.10, 0.0, 1.0)));
              gl_FragColor = vec4(_sc, 1.0); return;\n` + ANCHOR]],
};
console.log('mats:', await page.evaluate(() => window.__mats.length));
for (const [name, pairs] of Object.entries(VAR)) {
  const st = await page.evaluate((p) => window.__patch(p), pairs);
  if (st !== 'ok') { console.log(name, st); continue; }
  await page.evaluate(() => window.__snap());
  await page.screenshot({ path: `shots/s105p_${name}.png` });
  console.log(name, 'ok');
}
await browser.close(); server.kill();
process.exit(0);
