// s12 mountain metric: shoot the noon ring from the same fixed pose and print
// mean colour + channel stddev of the mountain band, so the contrast pass is
// measurable. Run before/after with the sky.js edit stashed.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { readFileSync, mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const out = process.argv[2] || 's12mount';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.evaluate(() => {
  const g = window.__game;
  window.__giveCar();
  const me = g.state.vehicle;
  me.pos.set(0, 0, 170); me.heading = 0; me.vel.set(0, 0, 0);
  me.mesh.position.copy(me.pos);
});
await page.keyboard.down('KeyW');
await page.waitForTimeout(4000);
await page.keyboard.up('KeyW');
await page.waitForTimeout(600);
await page.screenshot({ path: `shots/${out}.png` });

const b64 = readFileSync(`shots/${out}.png`).toString('base64');
const stats = await page.evaluate(async (b) => {
  const img = new Image();
  img.src = 'data:image/png;base64,' + b;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0);
  // mountain band: y 30..170, x 320..960 (above rooftops in this framing)
  const d = ctx.getImageData(320, 30, 640, 140).data;
  const ch = [[], [], []];
  for (let i = 0; i < d.length; i += 4) { ch[0].push(d[i]); ch[1].push(d[i+1]); ch[2].push(d[i+2]); }
  const mean = ch.map(a => a.reduce((s, v) => s + v, 0) / a.length);
  const sd = ch.map((a, k) => Math.sqrt(a.reduce((s, v) => s + (v - mean[k]) ** 2, 0) / a.length));
  return { mean: mean.map(v => +v.toFixed(1)), sd: sd.map(v => +v.toFixed(1)) };
}, b64);
console.log(out, JSON.stringify(stats));
await browser.close(); server.kill(); process.exit(0);
