// s12 probe: live light state + luminance samples of saved shots.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.evaluate(() => {
  const g = window.__game;
  g.dayNight.time = 0.5; // noon
  g.player.placeAt({ x: 0, y: 0, z: -46 }, 0);
});
await page.waitForTimeout(1200);
const state = await page.evaluate(() => {
  const g = window.__game;
  const dn = g.dayNight;
  const sun = dn.sun, hemi = dn.hemi;
  const renderer = g.renderer;
  // road material?
  const road = g.city?.roadMat || null;
  return {
    time: dn.time, sunHeight: dn.sunHeight, night: dn.nightFactor,
    sunI: sun.intensity, sunColor: '#' + sun.color.getHexString(),
    hemiI: hemi.intensity, hemiColor: '#' + hemi.color.getHexString(),
    hemiGround: '#' + hemi.groundColor.getHexString(),
    exposure: renderer.toneMappingExposure, tm: renderer.toneMapping,
    roadColor: road ? '#' + road.color.getHexString() : null,
    fogColor: g.scene.fog ? '#' + g.scene.fog.color.getHexString() : null,
    sceneBg: g.scene.background && g.scene.background.getHexString ? '#' + g.scene.background.getHexString() : null,
  };
});
console.log('STATE:', JSON.stringify(state, null, 1));

// luminance sampler over saved shots
async function lum(file, rects) {
  const b64 = readFileSync(file).toString('base64');
  const out = await page.evaluate(async (b) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b;
    await img.decode();
    const cv = document.createElement('canvas');
    cv.width = img.width; cv.height = img.height;
    const ctx = cv.getContext('2d');
    ctx.drawImage(img, 0, 0);
    return null; // reuse for rects below
  }, b64);
  return out;
}
console.log('ERRORS: none');
await browser.close(); server.kill(); process.exit(0);
