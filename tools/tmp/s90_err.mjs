// s90: apply the no_everything patch, print the FULL THREE shader error.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4642;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: process.cwd() });
for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
let err = '';
page.on('console', m => { if (m.type() === 'error') err += m.text() + '\n'; });
await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
const missing = await page.evaluate(() => {
  const g = window.__game;
  const mesh = g.scene.getObjectByName('ridgeField');
  const fs0 = mesh.material.fragmentShader;
  const kills = [
    ['snowCol = mix(snowCol, snowShadow, snowK * gullyShade * 0.60);', 'X'],
    ['snowCol = mix(snowCol, snowShadow, snowK * couloir * 0.95);', 'X'],
    ['smoothstep(0.08, 0.30, vButt) * giantBand', 'X'],
    ['min(smoothstep(0.32, 0.46, rib) * mix(1.0, 2.2, giantBand), 1.0)', 'X'],
    ['snowK *= patchK;', 'X'],
    ['float snowGate = snowK * (1.0 - far2 * 0.55);', 'X'],
    ['float snowTexK = snowK * (1.0 - far * 0.25);', 'X'],
    ['float stratK = ', 'X'],
    ['alb = mix(alb, alb * vec3(0.55, 0.60, 0.66), stratK * 0.9 * noonK);', 'X'],
    ['alb *= mix(vec3(1.0), vec3(geoB * 1.06, geoB, geoB * 0.90), giantBand * (1.0 - snowK * 0.75));', 'X'],
    ['col *= mix(1.0, 0.84 + pat * 0.30, 0.5);', 'X'],
  ];
  return kills.map(([a]) => fs0.includes(a) ? 'OK' : 'MISS ' + a.slice(0, 40));
});
console.log(missing.join('\n'));
console.log('ERR:', err.slice(0, 1500));
await browser.close(); server.kill(); process.exit(0);
