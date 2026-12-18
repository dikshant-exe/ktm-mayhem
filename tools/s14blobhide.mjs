// s14h2: A/B the purple ellipse — same pose with macroGround hidden vs shown.
import { makeHarness } from './s14h.mjs';
const { page, done, errors } = await makeHarness();
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(400);
await page.evaluate(() => window.__game.player.placeAt({ x: 46, y: 0, z: -184 }, 0));
await page.waitForTimeout(15000);
// find the macro mesh
const found = await page.evaluate(() => {
  const g = window.__game;
  let macro = null;
  g.scene.traverse(o => {
    if (o.material && o.material.blending === 4 && o.material.transparent && o.geometry?.parameters?.width > 400) macro = o;
  });
  if (macro) macro.visible = false;
  return !!macro;
});
console.log('macro hidden:', found);
await page.screenshot({ path: 'shots/s14y_nomacro.png' });
console.log('shot s14y_nomacro');
console.log('ERRORS:', errors.length ? errors : 'none');
await done();
