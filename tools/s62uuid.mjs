import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 4428;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`http://localhost:${PORT}/?time=0.5`, { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
const res = await page.evaluate(() => {
  const T = window.__game.THREE;
  const a = new T.MeshStandardMaterial({ color: 0x111111 });
  const b = new T.MeshStandardMaterial({ color: 0x222222 });
  const c = a.clone();
  return {
    a: a.uuid, b: b.uuid, c: c.uuid,
    diff: a.uuid !== b.uuid,
    ctorName: T.MeshStandardMaterial.constructor.name,
    protoHasGen: typeof T.Material.prototype.uuid,
  };
});
console.log(JSON.stringify(res));
await browser.close(); server.kill(); process.exit(0);
