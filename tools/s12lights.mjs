// s12 probe 3: enumerate every light in the scene at noon on a shadowed street.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.evaluate(() => {
  const g = window.__game;
  g.dayNight.time = 0.5;
  g.player.placeAt({ x: 0, y: 0, z: -46 }, 0);
});
await page.waitForTimeout(1500);
const lights = await page.evaluate(() => {
  const out = [];
  window.__game.scene.traverse(o => {
    if (o.isLight) out.push({
      type: o.type, name: o.name, intensity: +o.intensity.toFixed(2),
      visible: o.visible,
      color: '#' + o.color.getHexString(),
      ground: o.groundColor ? '#' + o.groundColor.getHexString() : undefined,
      pos: { x: +o.position.x.toFixed(0), y: +o.position.y.toFixed(0), z: +o.position.z.toFixed(0) },
      parent: o.parent ? (o.parent.type + (o.parent.name ? ':' + o.parent.name : '')) : 'ROOT',
      castShadow: o.castShadow || undefined,
      angle: o.angle, distance: o.distance,
    });
  });
  return out;
});
console.log(JSON.stringify(lights, null, 1));
await browser.close(); server.kill(); process.exit(0);
