import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4215', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage();
page.on('pageerror', e => console.log('PAGEERROR:', e.message.slice(0, 300)));
await page.goto('http://localhost:4215/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.waitForTimeout(500);
const out = await page.evaluate(() => {
  const A = window.__game.assets;
  const before = { carMap: !!A._carMap, carSkins: !!A.carSkins, n: A.carSkins ? Object.keys(A.carSkins).length : null };
  const built = A.cloneCar('sedan', 4.4, 0xcc4433);
  let mapName = null;
  built.scene.traverse((o) => { if (o.isMesh && o.material.map && !mapName && o.name !== 'body') mapName = o.material.map.name; if (o.name === 'body' && !mapName) mapName = o.material.map.name; });
  // now call paintCar AGAIN manually and re-read
  A.paintCar(built.scene, 'sedan', 0x2255aa);
  let mapName2 = null;
  built.scene.traverse((o) => { if (o.isMesh && o.material.map && o.name === 'body' && !mapName2) mapName2 = o.material.map.name; });
  return { before, mapAfterClone: mapName, mapAfterManual: mapName2 };
});
console.log(JSON.stringify(out));
await browser.close(); server.kill(); process.exit(0);
