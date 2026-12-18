// s14c: reproduce s14v_pagoda_front, then raycast THROUGH THE LIVE CHASE
// CAMERA's frame centre + lower-left (where the white wall sits) and print
// camera pose + first hits. Decides: scene bug vs engulfed-camera artifact.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(300);
await page.evaluate(() => window.__game.player.placeAt({ x: -69, y: 0, z: -42 }, Math.PI));
await page.waitForTimeout(1800);
const res = await page.evaluate(() => {
  const g = window.__game;
  const T = g.THREE;
  const cam = g.camera;
  const out = { camPos: cam.position.toArray().map(v => +v.toFixed(2)) };
  const meshes = [];
  g.scene.traverse(o => { if (o.isMesh && o.matrixWorld && o.visible !== false && o.material) meshes.push(o); });
  const ray = new T.Raycaster();
  ray.far = 40;
  const NDC = [[0, 0], [-0.5, -0.4], [0.3, -0.5], [0, -0.6], [-0.3, 0], [0.5, 0]];
  out.hits = NDC.map(([x, y]) => {
    ray.setFromCamera({ x, y }, cam);
    const h = ray.intersectObjects(meshes, false)[0];
    if (!h) return { ndc: [x, y], hit: null };
    const m = h.object;
    return {
      ndc: [x, y], d: +h.distance.toFixed(1),
      pt: h.point.toArray().map(v => +v.toFixed(1)),
      mat: m.material?.map ? 'MAP' : (m.material?.color?.getHexString?.() || '?'),
      bbMin: m.geometry?.boundingBox?.min.toArray().map(v => +v.toFixed(1)),
      bbMax: m.geometry?.boundingBox?.max.toArray().map(v => +v.toFixed(1)),
      wpos: [ +m.matrixWorld.elements[12].toFixed(1), +m.matrixWorld.elements[13].toFixed(1), +m.matrixWorld.elements[14].toFixed(1) ],
    };
  });
  return out;
});
console.log(JSON.stringify(res, null, 1));
await browser.close(); server.kill(); process.exit(0);
