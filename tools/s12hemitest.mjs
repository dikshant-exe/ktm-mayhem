// s12 probe 7: decisive hemi test — fresh Standard vs Lambert planes at the
// dark street, plus road material with map removed, hemi on/off toggle.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { readFileSync, mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

async function sample(name, file, u0, v0, u1, v1) {
  const b64 = readFileSync(file).toString('base64');
  return await page.evaluate(async ([b, u0, v0, u1, v1]) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b;
    await img.decode();
    const tmp = document.createElement('canvas');
    tmp.width = img.width; tmp.height = img.height;
    const ctx = tmp.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const W = img.width, H = img.height;
    const d = ctx.getImageData(0, 0, W, H).data;
    let s = 0, n = 0, rs = 0, gs = 0, bs = 0;
    for (let y = Math.floor(H * v0); y < H * v1; y += 1) for (let x = Math.floor(W * u0); x < W * u1; x += 1) {
      const i = (y * W + x) * 4;
      s += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      rs += d[i]; gs += d[i + 1]; bs += d[i + 2]; n++;
    }
    return { l: +(s / n).toFixed(1), rgb: [rs / n, gs / n, bs / n].map(v => Math.round(v)) };
  }, [b64, u0, v0, u1, v1]);
}

await page.goto('http://localhost:4173/?time=0.33', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.evaluate(() => {
  const g = window.__game;
  const T = window.THREE;
  g.dayNight.cycle = 1e9;
  g.player.placeAt({ x: 0, y: 0, z: -46 }, 0);
  // 2x2m test cards standing 1.5m up, facing up (like the road), 8m ahead
  const mk = (mat, x) => {
    const p = new T.Mesh(new T.PlaneGeometry(2, 2), mat);
    p.rotation.x = -Math.PI / 2;
    p.position.set(x, 1.2, -38);
    g.scene.add(p);
  };
  mk(new T.MeshStandardMaterial({ color: 0x808080 }), -1.5);
  mk(new T.MeshLambertMaterial({ color: 0x808080 }), 1.5);
});
await page.waitForTimeout(800);
await page.screenshot({ path: 'shots/s12x_cards.png' });
// cards are at world (±1.5,1.2,-54); project to screen to find sample rects
const rects = await page.evaluate(() => {
  const g = window.__game;
  const T = window.THREE;
  const pr = (x, y, z) => {
    const v = new T.Vector3(x, y, z).project(g.camera);
    return { u: (v.x + 1) / 2, v: (1 - v.y) / 2, z: v.z };
  };
  return {
    std: pr(-1.5, 1.2, -38), lam: pr(1.5, 1.2, -38),
  };
});
console.log('RECTS', JSON.stringify(rects));
const shot = 'shots/s12x_cards.png';
const box = (r) => [Math.max(0, r.u - 0.02), Math.max(0, r.v - 0.02), Math.min(1, r.u + 0.02), Math.min(1, r.v + 0.02)];
console.log('std card', JSON.stringify(await sample('std', shot, ...box(rects.std))));
console.log('lam card', JSON.stringify(await sample('lam', shot, ...box(rects.lam))));
await browser.close(); server.kill(); process.exit(0);
