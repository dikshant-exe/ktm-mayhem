import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForTimeout(1500);
await page.click('#startBtn');
await page.waitForTimeout(300);
await page.evaluate(() => { window.__game.player.placeAt({ x: 2, y: 0, z: 2 }, 1.6); });
await page.waitForTimeout(900);
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
await page.evaluate(() => { document.getElementById('pauseOverlay').style.display = 'none'; });
const FLAGC = new Set(['3b6ea5', 'f2f2f2', 'd64545', '4a9b5e', 'e8b23a']);
const setVisible = (pred, vis) => {
  const counts = { flags: 0, signs: 0 };
  window.__game.scene.traverse(o => {
    if (!o.isMesh || o.geometry.type !== 'PlaneGeometry') return;
    const isFlag = o.material.color && FLAGC.has(o.material.color.getHexString()) && !o.material.map;
    const isSign = o.material.isMeshBasicMaterial && o.material.map;
    if (isFlag) { o.visible = vis === 'flags' ? true : !pred.includes('flags'); counts.flags++; }
    else if (isSign) { o.visible = vis === 'signs' ? true : !pred.includes('signs'); counts.signs++; }
  });
  return counts;
};
const variants = [[], ['flags'], ['signs'], ['flags', 'signs']];
for (const v of variants) {
  await page.evaluate(([hide]) => {
    const FLAGC = new Set(['3b6ea5', 'f2f2f2', 'd64545', '4a9b5e', 'e8b23a']);
    window.__game.scene.traverse(o => {
      if (!o.isMesh || o.geometry.type !== 'PlaneGeometry') return;
      const isFlag = o.material.color && FLAGC.has(o.material.color.getHexString()) && !o.material.map;
      const isSign = o.material.isMeshBasicMaterial && o.material.map;
      if (isFlag || isSign) o.visible = !hide.includes(isFlag ? 'flags' : 'signs');
    });
  }, [v]);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `shots/ab2_${v.length ? v.join('_') : 'none'}.png` });
}
console.log('done');
await browser.close(); server.kill(); process.exit(0);
