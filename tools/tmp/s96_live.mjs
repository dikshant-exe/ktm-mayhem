// s96: verify killfield=all and killfield=gul replaces are LIVE in the shader.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto('http://localhost:4173/?killfield=all', { waitUntil: 'load' });
for (let i = 0; i < 150; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
const r1 = await page.evaluate(() => {
  const fs = window.__game.scene.getObjectByName('ridgeField').material.fragmentShader;
  return {
    fieldKZeroed: fs.includes('float fieldK = 0.0;'),
    fieldKOrig: fs.includes('float fieldK = max(plainK, terraceK * terraceMelt);'),
    gulLine: fs.includes('alb *= 1.0 - gulK * 0.15;'),
  };
});
console.log('killfield=all:', JSON.stringify(r1));
await page.goto('http://localhost:4173/?killfield=gul', { waitUntil: 'load' });
for (let i = 0; i < 150; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
const r2 = await page.evaluate(() => {
  const fs = window.__game.scene.getObjectByName('ridgeField').material.fragmentShader;
  return { gulKilled: fs.includes('/*s94: gul killed*/') || !fs.includes('alb *= 1.0 - gulK * 0.15;') };
});
console.log('killfield=gul:', JSON.stringify(r2));
await browser.close(); server.kill(); process.exit(0);
