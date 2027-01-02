// s107: curtain-band ownership census at the street mountain pose.
// The s104_mtn verdict: broad soft VERTICAL light/dark curtains run the full
// height of the foothill band (and appear to continue onto the near apron).
// Kill one candidate term per arm, paint the suspect fields as masks, and
// measure per-column luminance contrast (curtain metric) in the foothill rect.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { execSync } from 'node:child_process';
import { PNG } from 'pngjs';
import fs from 'node:fs';
const PORT = 4519;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on('pageerror', e => errs.push(e.message.slice(0, 300)));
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
  window.__setPaused(true);
  g.renderer.render = real;
  const field = g.sky.field.mesh.material;
  window.__mat = field;
  window.__patch = (pairs) => {
    const m = window.__mat;
    if (!m.__origFS) m.__origFS = m.fragmentShader;
    let fs = m.__origFS;
    for (const [from, to] of pairs) { if (!fs.includes(from)) return 'MISS ' + JSON.stringify(from.slice(0, 70)); fs = fs.split(from).join(to); }
    m.fragmentShader = fs; m.needsUpdate = true;
    return 'ok';
  };
  window.__unpatch = () => {
    const m = window.__mat;
    if (m.__origFS) { m.fragmentShader = m.__origFS; m.needsUpdate = true; }
  };
  window.__snap = () => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
    cam.position.set(0, 1.7, -238);
    cam.lookAt(0, 90, -800);
    const u = g.sky.field.uniforms;
    u.uHazeAnchor.value = 235; u.uHazeBase.value = 235;
    g.scene.fog.near = 70; g.scene.fog.far = 470;
    g.renderer.render(g.scene, cam);
  };
});
console.log('mat found:', await page.evaluate(() => !!window.__mat));

// foothill-band rect (from the s107 crop measurements on s104_mtn.png)
const RECT = { x: 380, y: 250, w: 700, h: 210 };
const curtainMetric = (file) => {
  const png = PNG.sync.read(fs.readFileSync(file));
  const { width, height, data } = png;
  const colMeans = [];
  for (let x = RECT.x; x < RECT.x + RECT.w; x++) {
    let s = 0;
    for (let y = RECT.y; y < RECT.y + RECT.h; y++) {
      const i = (y * width + x) * 4;
      s += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    }
    colMeans.push(s / RECT.h);
  }
  // high-pass: subtract a 41-px box smooth, report stdev of the residual
  const n = colMeans.length, half = 20;
  const smooth = colMeans.map((_, i) => {
    let s = 0, c = 0;
    for (let j = Math.max(0, i - half); j <= Math.min(n - 1, i + half); j++) { s += colMeans[j]; c++; }
    return s / c;
  });
  const res = colMeans.map((v, i) => v - smooth[i]);
  const mean = res.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(res.reduce((a, b) => a + (b - mean) * (b - mean), 0) / n);
  return sd.toFixed(2);
};

const ARMS = {
  base: null,
  // flatten the sun/wrap lighting (keeps albedo + haze): curtains that
  // survive are painted in ALBEDO; curtains that die are lit normals.
  sun0: [[
    'uSunCol * (0.08 + 1.50 * wrap + 0.30 * noonFlat)',
    'uSunCol * 0.60',
  ]],
  pat0: [[
    'col *= mix(1.0, 0.84 + pat * 0.30, 0.5 * azFade * mix(1.0, 0.35, 1.0 - hbK));',
    'col *= 1.0;',
  ]],
  rockrib0: [[
    'col = mix(col, col * vec3(0.50, 0.57, 0.78), rockRib * mix(0.50, 0.95, giantBand) * azFade);',
    'col = mix(col, col, 0.0);',
  ]],
  rockgully0: [[
    'col = mix(col, col * vec3(0.58, 0.64, 0.80), rockGully * (1.0 - snowK) * mix(0.85, 0.95, giantBand));',
    'col = mix(col, col, 0.0);',
  ]],
  det0: [[
    'n = normalize(n - detGate * 1.15 * ((gx / em) * T + (gy / em) * vec3(0.0, 1.0, 0.0)));',
    'n = normalize(n);',
  ]],
  rocktex0: [[
    'n = normalize(n + rockTexK * 0.5 * (rn.x * Tg + rn.y * vec3(0.0, 1.0, 0.0)));',
    'n = normalize(n);',
  ]],
  butt0: [[
    'alb = mix(alb, alb * vec3(1.22, 1.16, 1.08), buttK * 0.95 * azFade);',
    'alb = mix(alb, alb * vec3(1.22, 1.16, 1.08), 0.0);',
  ]],
  // MASKS: paint the fields (post-knee, pre-haze is hard to reach; the knee
  // squashes 0-1 fine for a grayscale read)
  m_pat: [[
    'col = col * (1.0 + 0.45 * col) / (1.0 + col);',
    'col = vec3(pat * 4.0);\n  col = col * (1.0 + 0.45 * col) / (1.0 + col);',
  ]],
  m_vflute: [[
    'col = col * (1.0 + 0.45 * col) / (1.0 + col);',
    'col = vec3(vFlute * 4.0);\n  col = col * (1.0 + 0.45 * col) / (1.0 + col);',
  ]],
  m_faceown: [[
    'col = col * (1.0 + 0.45 * col) / (1.0 + col);',
    'col = vec3(vFace * 1.6);\n  col = col * (1.0 + 0.45 * col) / (1.0 + col);',
  ]],
  m_azmute_norm: null, // via URL below, not patch
};

const results = [];
for (const [arm, pairs] of Object.entries(ARMS)) {
  if (arm === 'm_azmute_norm') continue;
  const st = pairs === null ? 'ok' : await page.evaluate((p) => window.__patch(p), pairs);
  if (st !== 'ok') { console.log(arm, st); continue; }
  await page.evaluate(() => window.__snap());
  const file = `shots/s107_${arm}.png`;
  await page.screenshot({ path: file });
  const metric = curtainMetric(file);
  console.log(arm, 'metric', metric, errs[0] || '');
  results.push([arm, metric]);
  errs.length = 0;
  await page.evaluate(() => window.__unpatch());
}
// macronorm arm via reload
await page.goto(`http://localhost:${PORT}/?time=0.5&macronorm=0`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(1000); }
await page.evaluate(() => { document.querySelector('#startBtn')?.click(); });
await page.waitForTimeout(800);
await page.evaluate(() => {
  const g = window.__game;
  g.monsoon.timer = 99999; g.monsoon.rain = 0;
  const real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  window.__pump(30);
  window.__setPaused(true);
  g.renderer.render = real;
  const cam = new (g.camera.constructor)(55, 16 / 9, 0.05, 4000);
  cam.position.set(0, 1.7, -238);
  cam.lookAt(0, 90, -800);
  const u = g.sky.field.uniforms;
  u.uHazeAnchor.value = 235; u.uHazeBase.value = 235;
  g.scene.fog.near = 70; g.scene.fog.far = 470;
  g.renderer.render(g.scene, cam);
});
{
  const file = 'shots/s107_macronorm0.png';
  await page.screenshot({ path: file });
  console.log('macronorm0 metric', curtainMetric(file));
}
fs.writeFileSync('shots/s107_metrics.txt', results.map(r => r.join(' ')).join('\n') + '\n');
console.log('DONE');
await browser.close(); server.kill();
process.exit(0);
