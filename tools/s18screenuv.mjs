// Which UV cells do the triangles VISIBLE in the windshield screen region use?
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4209', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4209/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.waitForTimeout(500);
const out = await page.evaluate(async () => {
  const A = window.__game.assets;
  await A.init();
  const built = A.cloneCar('sedan', 4.4, 0xcc4433);
  const g = built.scene;
  g.position.set(0, 0, 0);
  g.rotation.y = 0.5;
  g.updateMatrixWorld(true);
  const THREE = window.__game.THREE || (await import('/node_modules/three/build/three.module.js'));
  const cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.3, 500);
  cam.position.set(0, 1.7, 8);
  cam.lookAt(0, 1.0, 0);
  cam.updateMatrixWorld(true);
  const cells = {};
  g.traverse((o) => {
    if (!o.isMesh || (o.name && o.name.startsWith('wheel'))) return;
    const geo = o.geometry, pos = geo.attributes.position, uv = geo.attributes.uv;
    const v = new THREE.Vector3();
    for (let t = 0; t < pos.count; t += 3) {
      // triangle centroid -> world -> ndc
      let cx = 0, cy = 0, cz = 0;
      for (let k = 0; k < 3; k++) { v.fromBufferAttribute(pos, t + k).applyMatrix4(o.matrixWorld); cx += v.x; cy += v.y; cz += v.z; }
      v.set(cx / 3, cy / 3, cz / 3).project(cam);
      if (v.z > 1 || v.x < -1 || v.x > 1 || v.y < -1 || v.y > 1) continue;
      const sx = (v.x * 0.5 + 0.5) * 1280, sy = (1 - (v.y * 0.5 + 0.5)) * 720;
      // windshield screen region of the s18glass_ingame evidence shot
      if (sx > 700 && sx < 950 && sy > 230 && sy < 330) {
        const ucx = Math.min(15, Math.floor(((uv.getX(t) + uv.getX(t+1) + uv.getX(t+2)) / 3) * 16));
        const ucy = Math.min(15, Math.floor(((uv.getY(t) + uv.getY(t+1) + uv.getY(t+2)) / 3) * 16));
        const k = ucx + ',' + ucy;
        cells[k] = (cells[k] || 0) + 1;
      }
    }
  });
  return { cells, skinGlass: A.carSkins['sedan'].glass };
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
