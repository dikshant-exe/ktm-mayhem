import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4175', '--strictPort'], { stdio: 'pipe', cwd: '/home/runner/work/ktm-mayhem/ktm-mayhem' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on('pageerror', e => errs.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0,200)); });
await page.goto('http://localhost:4175/', { waitUntil: 'load' });
await page.waitForTimeout(4000);
const dom = await page.evaluate(() => ({
  startBtn: !!document.querySelector('#startBtn'),
  startVisible: (() => { const b = document.querySelector('#startBtn'); if (!b) return false; const r = b.getBoundingClientRect(); const s = getComputedStyle(b); return r.width > 0 && s.visibility !== 'hidden' && s.display !== 'none'; })(),
  overlays: [...document.querySelectorAll('div,section,aside')].filter(e => { const s = getComputedStyle(e); return s.position === 'fixed' || s.position === 'absolute'; }).slice(0, 12).map(e => ({ id: e.id, cls: e.className && String(e.className).slice(0,40), z: getComputedStyle(e).zIndex, vis: getComputedStyle(e).visibility, disp: getComputedStyle(e).display })),
  bodyText: document.body.innerText.slice(0, 400),
}));
console.log(JSON.stringify(dom, null, 1));
console.log('ERRORS:', errs.slice(0,10));
await browser.close(); server.kill(); process.exit(0);
