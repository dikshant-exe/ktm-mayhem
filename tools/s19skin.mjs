// s19: per-car skin dump — why do white trim bands survive next to glass,
// and which mesh carries the noise-quads? Prints per-kind classification
// plus every cell's sampled colour, and per-mesh UV-bbox outliers (tris
// spanning multiple swatches = the bumper confetti).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const PORT = 4319; // fresh port — crashed runs leak their server (s15b lesson)
const server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
for (let i = 0; i < 60; i++) {
  try { const rs = await fetch('http://localhost:4319/src/assets.js'); if (rs.ok) break; } catch {}
  await new Promise(r => setTimeout(r, 1000));
}
const page_ = `<!doctype html><body><script type="module">
import { Assets } from '/src/assets.js';
import { buildCarModel } from '/src/vehicles.js';
const CAR_MODELS = ['sedan', 'sedan-sports', 'hatchback-sports', 'suv', 'suv-luxury'];
window.__go = async () => {
  await Assets.init();
  // post-sanitizer span re-scan
  const rescan = {};
  for (const [n,t] of Object.entries(Assets.cars)) {
    const sp = [];
    t.traverse((o)=>{ if(!o.isMesh||!o.geometry.attributes.uv) return; const uv=o.geometry.attributes.uv, idx=o.geometry.index;
      const tris=idx?idx.count/3:uv.count/3;
      for (let f=0;f<tris;f++){const a=idx?idx.getX(f*3):f*3,b=idx?idx.getX(f*3+1):f*3+1,c=idx?idx.getX(f*3+2):f*3+2;
        const us=[uv.getX(a),uv.getX(b),uv.getX(c)],vs=[uv.getY(a),uv.getY(b),uv.getY(c)];
        const du=Math.max(...us)-Math.min(...us),dv=Math.max(...vs)-Math.min(...vs);
        if(du>0.02&&dv>0.15||du>0.15) sp.push(du.toFixed(3)+'x'+dv.toFixed(3)); }});
    rescan[n]=sp.slice(0,10);
  }
  // driver math on real built cars
  const drv = [];
  const saved = Math.random; let i=0; const kinds=['sedan','sedan-sports','hatchback-sports','suv','suv-luxury']; Math.random=()=>kinds[i++];
  for (let k=0;k<5;k++){ const built = buildCarModel(); const g=built.group;
    const box=new (g.constructor.Box3||Object.getPrototypeOf(g).constructor.Box3)();
  }
  Math.random=saved;
  const out = {};
  const cv = Assets._carMap.canvas, px = Assets._carMap.px.data, W = cv.width, cs = W / 16;
  const col = (cx, cy) => {
    const x0 = Math.floor(cx*cs + cs*0.4), y0 = Math.floor(cy*cs + cs*0.4), sp = Math.floor(cs*0.2);
    let r=0,g=0,b=0,n=0;
    for (let y=y0;y<y0+sp;y++) for (let x=x0;x<x0+sp;x++){const i=(y*W+x)*4;r+=px[i];g+=px[i+1];b+=px[i+2];n++;}
    return [Math.round(r/n),Math.round(g/n),Math.round(b/n)];
  };
  for (const name of CAR_MODELS) {
    const hist = Assets._carCellHist(Assets.cars[name]);
    const skin = Assets.carSkins[name] || {paint:[],glass:[]};
    out[name] = { paint: skin.paint, glass: skin.glass,
      cells: Object.entries(hist).map(([k,e])=>({k,n:e.n,area:+e.area.toFixed(4),rgb:col(...k.split(',').map(Number))})) };
    // UV-span outliers per mesh
    const bad = [];
    Assets.cars[name].traverse((o) => {
      if (!o.isMesh || !o.geometry.attributes.uv) return;
      const uv = o.geometry.attributes.uv, idx = o.geometry.index;
      const tris = idx ? idx.count/3 : uv.count/3;
      const spans = [];
      for (let f=0;f<tris;f++){
        const a=idx?idx.getX(f*3):f*3, b=idx?idx.getX(f*3+1):f*3+1, c=idx?idx.getX(f*3+2):f*3+2;
        const us=[uv.getX(a),uv.getX(b),uv.getX(c)], vs=[uv.getY(a),uv.getY(b),uv.getY(c)];
        const du=Math.max(...us)-Math.min(...us), dv=Math.max(...vs)-Math.min(...vs);
        if (du>0.1||dv>0.1) spans.push(du.toFixed(2)+'x'+dv.toFixed(2));
      }
      if (spans.length) bad.push({mesh:o.name||'(unnamed)', spans:spans.slice(0,40)});
    });
    out[name].spanners = bad;
  }
  return out;
};
document.title='ready';
</script></body>`;
writeFileSync('carview_tmp.html', page_);
const browser = await chromium.launch();
const page = await browser.newPage();
page.on('pageerror', e => console.log('ERR', e.message));
await page.goto('http://localhost:4319/carview_tmp.html', { waitUntil: 'load' });
await page.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 });
const out = await page.evaluate(() => window.__go());
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill(); process.exit(0);
