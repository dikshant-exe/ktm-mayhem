// Tally scene meshes by heuristic buckets to find draw-call hogs.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4182', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
await page.goto('http://localhost:4182/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(5000);
const out = await page.evaluate(() => {
  const g = window.__game;
  const buckets = {};
  const add = (k, n = 1) => buckets[k] = (buckets[k] || 0) + n;
  g.scene.traverse((o) => {
    if (!o.isMesh && !o.isPoints && !o.isSprite && !o.isLine) return;
    let k = 'other';
    const n = o.name || o.type;
    const p = o.parent ? (o.parent.name || o.parent.type) : '';
    if (o.isPoints) k = 'points';
    else if (o.isSprite) k = 'sprites';
    else if (o.isSkinnedMesh) k = 'skinned';
    else if (n.includes('flag') || p.includes('flag')) k = 'flags';
    else if (n.includes('sign') || p.includes('sign') || (o.material && o.material.isMeshBasicMaterial && o.material.map && (o.material.map.image && o.material.map.image.width === 256 && o.material.map.image.height === 64))) k = 'signs';
    else if (o.geometry && o.geometry.type === 'PlaneGeometry') k = 'planes';
    else if (o.geometry && (o.geometry.attributes.position.count <= 60) && o.geometry.type === 'BufferGeometry') k = 'small-merged';
    else if (o.geometry && o.geometry.type === 'BoxGeometry') k = 'boxes';
    else if (o.geometry && o.geometry.type === 'CylinderGeometry') k = 'cylinders';
    else add('mesh-other', 1);
    add(k);
  });
  // top-level children of scene with mesh counts
  const groups = {};
  for (const c of g.scene.children) {
    let n = 0;
    c.traverse((o) => { if (o.isMesh || o.isPoints || o.isSprite) n++; });
    if (n) groups[(c.name || c.type || 'anon') + '#' + (c.type === 'Group' ? '' : '')] = n;
  }
  return { buckets, groups };
});
console.log('buckets:', JSON.stringify(out.buckets));
console.log('groups:', JSON.stringify(out.groups, null, 0));
await browser.close(); server.kill(); process.exit(0);
