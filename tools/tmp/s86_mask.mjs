// s86 term masks at the MID-BAND CLOSEUP camera: the texK A/B was a null —
// render the gates themselves to see what actually modulates the front
// mounds (steep / rockTexK / snowK / scrubG / rockGully / segN).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4627;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on('pageerror', e => errs.push(e.message.slice(0, 200)));
page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 400)); });
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(1000); }
await page.evaluate(() => {
  document.querySelector('#startBtn')?.click();
});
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
      for (const [from, to] of pairs) { if (!fs.includes(from)) return 'MISS ' + from.slice(0, 60); fs = fs.split(from).join(to); }
      m.fragmentShader = fs; m.needsUpdate = true;
    }
    return 'ok';
  };
  window.__snap = () => {
    const g = window.__game;
    const cam = new (window.__game.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(0, 12, -300); cam.lookAt(0, 45, -480);
    const u = g.sky.field.uniforms;
    u.uHazeAnchor.value = 0; u.uHazeBase.value = 0;
    g.scene.fog.near = 70; g.scene.fog.far = 470;
    g.renderer.render(g.scene, cam);
  };
});
const MIXLINE = 'col = mix(col, snowCol, snowK);';
const VAR = {
  m_steep: [[MIXLINE, `col = vec3(steep);`]],
  m_rocktex: [[MIXLINE, `col = vec3(rockTexK);`]],
  m_snowk: [[MIXLINE, `col = vec3(snowK);`]],
  m_scrub: [[MIXLINE, `col = vec3(scrubG);`]],
  m_gully: [[MIXLINE, `col = vec3(rockGully);`]],
  m_seg: [[MIXLINE, `col = vec3(smoothstep(0.30, 0.55, segN));`]],
};
console.log('mats:', await page.evaluate(() => window.__mats.length));
for (const [name, pairs] of Object.entries(VAR)) {
  const st = await page.evaluate((p) => window.__patch(p), pairs);
  if (st !== 'ok') { console.log(name, st); continue; }
  await page.evaluate(() => window.__snap());
  await page.screenshot({ path: `shots/s86m_${name}.png`, timeout: 45000 });
  const se = errs.filter(e => /Shader|GLSL|compil/i.test(e));
  console.log(name, 'ok', se.length ? 'SHADERERR ' + se[0].slice(0, 120) : '');
  errs.length = 0;
}
await browser.close(); server.kill(); process.exit(0);
