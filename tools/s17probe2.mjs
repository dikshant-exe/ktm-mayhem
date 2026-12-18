// s17: sunDir at noon + soft/slope/dRe term renders at heading 2
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(600);
await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
await page.waitForTimeout(300);

const sun = await page.evaluate(() => {
  const g = window.__game;
  const ridges = g.scene.children.filter(o => o.material && o.material.uniforms && o.material.uniforms.uHaze);
  const d = ridges[0].material.uniforms.sunDir.value;
  const dayK = g.dayNight ? g.dayNight.time : null;
  return { sunDir: [d.x.toFixed(3), d.y.toFixed(3), d.z.toFixed(3)], sunAz: Math.atan2(d.x, d.z).toFixed(3), time: dayK, glow: ridges[0].material.uniforms.uGlowK.value };
});
console.log(JSON.stringify(sun));

for (const term of ['soft', 'slope', 'dRe', 'dayClear', 'lift']) {
  await page.evaluate((term) => {
    const g = window.__game;
    const ridges = g.scene.children.filter(o => o.material && o.material.uniforms && o.material.uniforms.uHaze);
    const r0 = ridges[0];
    if (!window.__origFrag) window.__origFrag = r0.material.fragmentShader;
    let f = window.__origFrag;
    if (!f.includes('VISUAL')) f = f.replace('gl_FragColor = vec4(col, a);', 'VISUAL\n  gl_FragColor = vec4(col, a);');
    f = f.replace('VISUAL', term === 'dayClear'
      ? 'col = vec3(dayClear); a = 1.0;'
      : term === 'lift' ? 'col = vec3(lift * 3.0); a = 1.0;'
      : `col = vec3(clamp(${term} * ${term === 'slope' ? 0.5 : 2.0} + 0.5, 0.0, 1.0)); a = 1.0;`);
    r0.material.fragmentShader = f;
    r0.material.needsUpdate = true;
    const cam = new (g.camera.constructor)(55, 16 / 9, 0.5, 4000);
    cam.position.set(23, 9, 44);
    const az = Math.PI / 2;
    cam.lookAt(23 + Math.sin(az) * 300, 16, 44 + Math.cos(az) * 300);
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }, term);
  await page.waitForTimeout(250);
  await page.screenshot({ path: `shots/s17t2_${term}.png` });
}
await browser.close(); server.kill(); process.exit(0);
