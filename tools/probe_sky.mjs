// Probe: identify the white sheet covering the day plaza — toggle sky meshes
// one at a time (ShaderMaterials with uHeight = ridge rings, dome = sphere)
// and screenshot each state, plus dump pixel reads at screen center-bottom.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(4000);

const list = await page.evaluate(() => {
  const g = window.__game;
  const out = [];
  g.scene.traverse((o) => {
    const m = o.material;
    if (m && m.uniforms && m.uniforms.uHeight !== undefined) out.push({ kind: 'ridge', h: m.uniforms.uHeight.value, r: o.geometry.parameters?.radiusTop, vis: o.visible, ro: o.renderOrder });
    else if (m && m.uniforms && m.uniforms.uCloudAmt !== undefined) out.push({ kind: 'dome', vis: o.visible });
  });
  return out;
});
console.log('sky meshes:', JSON.stringify(list, null, 1));

await page.screenshot({ path: 'shots/sheet_all.png' });

// Hide each ridge in turn
for (let i = 0; i < list.filter((l) => l.kind === 'ridge').length; i++) {
  await page.evaluate((idx) => {
    const g = window.__game;
    let n = 0;
    g.scene.traverse((o) => {
      if (o.material?.uniforms?.uHeight !== undefined) {
        o.visible = n !== idx;
        n++;
      }
    });
  }, i);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `shots/sheet_noridge${i}.png` });
}

// and with ridges visible but dome hidden
await page.evaluate(() => {
  const g = window.__game;
  g.scene.traverse((o) => {
    if (o.material?.uniforms?.uHeight !== undefined) o.visible = true;
    if (o.material?.uniforms?.uCloudAmt !== undefined) o.visible = false;
  });
});
await page.waitForTimeout(300);
await page.screenshot({ path: 'shots/sheet_nodome.png' });
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
server.kill();
process.exit(0);
