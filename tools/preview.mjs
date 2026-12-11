// Model preview: vite dev server + /loadcheck.html, screenshot the line-up.
// Usage: node tools/preview.mjs [outPrefix] [--render 0|1]
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const prefix = process.argv[2] || 'preview';
const render = process.argv.includes('--render') ? process.argv[process.argv.indexOf('--render') + 1] : '1';
const models = process.argv.includes('--models') ? process.argv[process.argv.indexOf('--models') + 1] : '1';
const single = process.argv.includes('--single') ? process.argv[process.argv.indexOf('--single') + 1] : null;
const cam = process.argv.includes('--cam') ? process.argv[process.argv.indexOf('--cam') + 1] : null;
const height = single ? 360 : 480;
const server = spawn('./node_modules/.bin/vite', ['--port', '5199', '--strictPort'], { stdio: 'pipe' });
await new Promise((res) => setTimeout(res, 3000));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: height } });
page.on('crash', () => console.log('[PAGE CRASHED]'));
page.on('pageerror', (e) => console.log('[pageerror]', e.message, (e.stack || '').split('\n')[1] || ''));
page.on('console', (m) => console.log('[console:' + m.type() + ']', m.text().slice(0, 200)));
page.on('requestfailed', (r) => console.log('[reqfail]', r.url().slice(-70), r.failure() && r.failure().errorText));
await page.goto(`http://localhost:5199/loadcheck.html?render=${render}&models=${models}${single ? '&single=' + single : ''}${cam ? '&cam=' + cam : ''}`, { waitUntil: 'load' });
console.log('URL:', page.url());
let ready = false;
try {
  for (let i = 0; i < 90; i++) {
    try { if (await page.evaluate(() => window.__ready === true)) { ready = true; break; } } catch {}
    const prog = await page.evaluate(() => window.__assetProg ? (window.__assetProg.started.length + ' started, ' + window.__assetProg.done.length + ' done') : 'none').catch(() => 'gone');
    console.log('poll', i, prog);
    await new Promise(r => setTimeout(r, 500));
  }
  ready = true;
} catch { console.log('TIMEOUT waiting for ready'); }
if (ready) {
  const dbg = await page.evaluate(() => ({ s: window.__mergeStats, e: window.__mergeErr, info: window.__info, models: window.__models }));
console.log(JSON.stringify(dbg));
  if (render === '1') {
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `shots/${prefix}.png` });
  }
}
await browser.close();
server.kill();
process.exit(0);
