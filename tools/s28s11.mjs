import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4299', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
page.on('pageerror', e => console.log('pageerror:', e.message.slice(0, 300)));
await page.goto('http://localhost:4299/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(600);
console.log('panner', await page.evaluate(() => {
  const a = window.__game.audio, ctx = a.ctx;
  const out = { hasStereoPanner: !!ctx.createStereoPanner };
  const an = ctx.createAnalyser(); an.fftSize = 512;
  const buf = new Float32Array(512);
  const rms = () => { an.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v; return +Math.sqrt(s / buf.length).toFixed(5); };
  // plain osc -> gain -> master
  const o1 = ctx.createOscillator(); const g1 = ctx.createGain(); g1.gain.value = 0.2;
  o1.connect(g1).connect(an); o1.start();
  out.plain = rms();
  // same but through a StereoPanner
  const an2 = ctx.createAnalyser(); an2.fftSize = 512;
  const o2 = ctx.createOscillator(); const g2 = ctx.createGain(); g2.gain.value = 0.2;
  const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  if (pan) { o2.connect(g2).connect(pan).connect(an2); out.throughPannerSetup = 'ok'; }
  else { o2.connect(g2).connect(an2); out.throughPannerSetup = 'no panner'; }
  o2.start();
  out.throughPanner = rms();
  out.panValue = pan ? pan.pan.value : null;
  return out;
}));
await browser.close(); server.kill(); process.exit(0);
