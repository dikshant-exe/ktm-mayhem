// s70g: runtime bisect of the noon snow-face stripes. Probe A: replace the
// ridge fragment shader with flat-white lambert (all albedo terms dead).
// Stripes persist -> baked geometry; gone -> shader albedo term.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const PORT = 4487;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) {
  try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); }
}
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.addInitScript(() => {
  let t = 0;
  performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => {
    for (let i = 0; i < n; i++) {
      const q = cbs.splice(0);
      if (!q.length) break;
      for (const cb of q) cb(t);
    }
  };
});
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) {
  if (await page.evaluate(() => !!window.__game).catch(() => false)) break;
  await page.waitForTimeout(2000);
}
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(1000);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  g.police.wanted = 0;
  const real = g.renderer.render.bind(g.renderer);
  window.__unstub = () => { g.renderer.render = real; };
  // find the ridge ShaderMaterial by its uniforms
  let found = null;
  g.scene.traverse(o => {
    const m = o.material;
    if (m && m.isShaderMaterial && m.uniforms && m.uniforms.uHazeBase && m.uniforms.uSunDir) found = m;
  });
  window.__ridge = found;
  window.__origFrag = found ? found.fragmentShader : null;
});
console.log('ridge material found:', await page.evaluate(() => !!window.__ridge));

const freeze = async (name) => {
  await page.evaluate(() => {
    const P = window.__game.city.plazaCenter;
    const g = window.__game;
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(2.5, 1.6, P.z + 16);
    cam.lookAt(P.x + 6, 5, P.z);
    cam.updateMatrixWorld(true);
    window.__applyFog(0.5);
    window.__unstub();
    g.renderer.render(g.scene, cam);
  });
  await page.waitForTimeout(150);
  await page.screenshot({ path: `shots/${name}.png`, timeout: 120000 });
  console.log('shot', name, errors[0] || '');
};

await freeze('s70g_ridge_baseline');

await page.evaluate(() => {
  const m = window.__ridge;
  m.fragmentShader = `
precision highp float;
uniform vec3 uSunDir;
varying vec3 vNorm;
void main() {
  vec3 n = normalize(vNorm);
  float d = max(dot(n, normalize(uSunDir)), 0.0);
  gl_FragColor = vec4(vec3(0.85) * (0.45 + 0.55 * d), 1.0);
}`;
  m.needsUpdate = true;
});
await freeze('s70g_ridge_flatwhite');

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
