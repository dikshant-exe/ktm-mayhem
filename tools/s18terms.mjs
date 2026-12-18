// s18 term isolation: which term paints the horizontal FOIL slats on the NEAR
// ring (heading 0, noon). Renders candidate terms as grayscale.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto('http://localhost:4173/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
await page.waitForTimeout(300);

// terms: expression source -> optional prelude replacements
const GRAIN = `float grainV = mix(1.0, 0.86 + 0.28 * vnRing(t + elev * 2.2, elev, 240.0, 120.0, uSeed + 33.9), rockK); col *= grainV;`;
const terms = {
  face: null,
  dRe: null,
  strata: null,
  pat: null,
  grainV: GRAIN,
  lift: null,
  gulK: null,
};
for (const [term, prelude] of Object.entries(terms)) {
  await page.evaluate(([term, prelude]) => {
    const g = window.__game;
    const ridges = g.scene.children.filter(o => o.material && o.material.uniforms && o.material.uniforms.uHaze);
    for (const r of ridges) { // ALL rings — the foil showed on the near ring
      if (!window.__origFrag) window.__origFrag = r.material.fragmentShader;
      let f = window.__origFrag;
      if (!f.includes('VISUAL')) f = f.replace('gl_FragColor = vec4(col, a);', 'VISUAL\n  gl_FragColor = vec4(col, a);');
      if (prelude) f = f.replace('col *= mix(1.0, 0.86 + 0.28 * vnRing(t + elev * 2.2, elev, 240.0, 120.0, uSeed + 33.9), rockK);', prelude);
      f = f.replace('VISUAL', term === 'hz' ? 'col = vec3(clamp(hz, 0.0, 1.0));' : `col = vec3(clamp(${term}, 0.0, 1.0)); a = 1.0;`);
      r.material.fragmentShader = f;
      r.material.needsUpdate = true;
    }
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.5, 4000);
    cam.position.set(23, 9, 44);
    const az = 0;
    cam.lookAt(23 + Math.sin(az) * 300, 16, 44 + Math.cos(az) * 300);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, [term, prelude]);
  await page.waitForTimeout(250);
  await page.screenshot({ path: `shots/s18term_${term}.png` });
  console.log('shot', term);
}
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
