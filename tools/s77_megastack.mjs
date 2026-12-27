// s77: mega-stack every verified kill on ONE page; then leave-one-out.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4512;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0; g.police.wanted = 0;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(60);
  g.renderer.render = real;
  let found = null;
  g.scene.traverse(o => { const m = o.material; if (m && m.isShaderMaterial && m.uniforms && m.uniforms.uRockDiff) found = m; });
  window.__m = found;
  window.__patch = (from, to) => {
    const m = window.__m;
    if (!m.__origFS) m.__origFS = m.fragmentShader;
    m.fragmentShader = m.__origFS;
    if (from) { if (!m.fragmentShader.includes(from)) return 'MISS: ' + from.slice(0, 40); m.fragmentShader = m.fragmentShader.replace(from, to); }
    m.needsUpdate = true;
    return 'ok';
  };
  window.__snap = (ex, ey, ez, tx, ty, tz, fov) => {
    const g = window.__game;
    g.camera.fov = fov; g.camera.position.set(ex, ey, ez); g.camera.lookAt(tx, ty, tz);
    g.camera.updateProjectionMatrix(); g.camera.updateMatrixWorld(true);
    window.__applyFog(0.5); window.__applyFog(0.5);
    g.renderer.render(g.scene, g.camera);
  };
});
const cam = [0, 1.7, -225, 0, 90, -800, 55];
const KILLS = [
  ['snowtex', 'float snowTexK = snowK * (1.0 - far * 0.25);', 'float snowTexK = 0.0;'],
  ['rocktex', 'float rockTexK = smoothstep(0.30, 0.55, steep)', 'float rockTexK = 0.0 * smoothstep(0.30, 0.55, steep)'],
  ['strat', 'alb = mix(alb, alb * vec3(0.55, 0.60, 0.66), stratK * 0.55);', 'alb = alb;'],
  ['pat', 'col *= mix(1.0, 0.84 + pat * 0.30, 0.5);', 'col *= 1.0;'],
  ['gul', 'alb *= 1.0 - gulK * 0.15;', 'alb *= 1.0;'],
  ['basehaze', 'hz *= 1.32 - 0.78 * clamp(y / 260.0, 0.0, 1.0);', 'hz *= 1.0;'],
  ['couloir', 'float couloir = smoothstep(0.40, 0.52, rib)', 'float couloir = 0.0 * smoothstep(0.40, 0.52, rib)'],
  ['scour', 'float scourK = smoothstep(0.55, 0.70, scour)', 'float scourK = 0.0 * smoothstep(0.55, 0.70, scour)'],
  ['patch', 'float patchK = mix(0.55, 1.0, smoothstep(0.30, 0.60, snowPatch));', 'float patchK = 1.0;'],
  ['detrelief', 'n = normalize(n - detGate * 1.15 * ((gx / em) * T + (gy / em) * vec3(0.0, 1.0, 0.0)));', 'n = n;'],
  ['snowgrain', 'n = normalize(n - snowGate * 1.25 * ((sx2 / em2) * T2 + (sy2 / em2) * vec3(0.0, 1.0, 0.0)));', 'n = n;'],
  ['shed', 'float shed = smoothstep(0.62, 0.40, steep);', 'float shed = 1.0;'],
  ['rockalb', 'alb = mix(alb, rock, smoothstep(0.30, 0.62, steep) * (1.0 - smoothstep(105.0, 145.0, y)));', 'alb = alb;'],
  ['highband', 'alb = mix(alb, high, smoothstep(105.0, 185.0, y));', 'alb = alb;'],
  ['sunrock', 'uSunCol * (0.08 + 1.50 * wrap)', 'uSunCol * 0.7'],
  ['sunssnow', 'uSunCol * (0.22 + 1.30 * wrapS)', 'uSunCol * 0.9'],
  ['nyrock', 'uAmbCol * (0.55 + 0.42 * n.y + skyLift)', 'uAmbCol * (0.55 + 0.42 * 0.8 + skyLift)'],
  ['nysnow', 'uAmbCol * (0.52 + 0.38 * n.y)', 'uAmbCol * (0.52 + 0.38 * 0.8)'],
  ['snowline', 'float line = 172.0 + (dn - 0.5) * 24.0 * (1.0 - far);', 'float line = 200.0;'],
  ['skylift', 'float skyLift = smoothstep(70.0, 210.0, y) * 0.30;', 'float skyLift = 0.0;'],
  ['mosaic', 'alb = mix(alb, mix(palb, alb, fieldMelt), fieldK', 'alb = mix(alb, alb, fieldK'],
];
const applyAll = async (except) => {
  await page.evaluate(() => window.__patch(null, null)); // reset
  for (const [name, from, to] of KILLS) {
    if (name === except) continue;
    const r = await page.evaluate((p) => window.__patch(p[0], p[1]), [from, to]);
    if (r !== 'ok') console.log('  MISS', name, r);
  }
};
await applyAll(null);
await page.evaluate((c) => window.__snap(c[0], c[1], c[2], c[3], c[4], c[5], c[6]), cam);
await page.screenshot({ path: 'shots/s77m_all.png' });
console.log('shot ALL');
for (const [name] of KILLS) {
  await applyAll(name); // all except this one -> if arcs RETURN, this term is a cause
  await page.evaluate((c) => window.__snap(c[0], c[1], c[2], c[3], c[4], c[5], c[6]), cam);
  await page.screenshot({ path: `shots/s77m_wo_${name}.png` });
  console.log('shot wo_' + name, errors[0] || ''); errors.length = 0;
}
console.log('DONE');
await browser.close(); server.kill(); process.exit(0);
