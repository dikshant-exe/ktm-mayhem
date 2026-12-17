// s12 probe 2: exhaustive census — (1) every ring-like mesh radius>3 anywhere,
// (2) red-dominant opaque meshes floating above road height near the jack street,
// (3) reproduce the s12h pose from a road centre.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('PAGEERR', e.message.slice(0, 200)));

await page.goto('http://localhost:4173/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);

const census = await page.evaluate(() => {
  const out = { rings: [], reds: [] };
  window.__game.scene.traverse(o => {
    if (!o.isMesh) return;
    const g = o.geometry;
    if (!g || !g.boundingSphere) g.computeBoundingSphere();
    const p = o.getWorldPosition(o.position.clone ? o.position.clone() : o.position);
    const bs = g.boundingSphere;
    const maxScale = Math.max(o.scale.x, o.scale.y, o.scale.z);
    const r = bs.radius * maxScale;

    // rings/toruses big enough to be the fat pancake
    const t = g.type;
    if ((t === 'TorusGeometry' || t === 'RingGeometry') && r > 3) {
      const m = o.material;
      out.rings.push({ t, r: +r.toFixed(1), worldY: +p.y.toFixed(2),
        at: [+p.x.toFixed(0), +p.z.toFixed(0)],
        color: '#' + (m.color ? m.color.getHexString() : '?'),
        opacity: m.opacity, additive: m.blending === 2, vis: o.visible,
        parent: o.parent && o.parent.type });
    }

    // red-dominant, mostly opaque, floating above 2.5m, big
    const m = o.material;
    if (m && m.color) {
      const c = m.color;
      if (c.r > 0.55 && c.g < 0.4 && c.b < 0.4 && (!m.transparent || m.opacity > 0.8) && r > 1.2 && p.y > 2.5 && o.visible) {
        out.reds.push({ t, r: +r.toFixed(1), worldY: +p.y.toFixed(2),
          at: [+p.x.toFixed(0), +p.z.toFixed(0)],
          emissive: m.emissive ? m.emissive.getHexString() : null,
          map: !!m.map, side: m.side, parent: o.parent && o.parent.name || (o.parent && o.parent.type) });
      }
    }
  });
  return out;
});
console.log('BIG RINGS:', JSON.stringify(census.rings, null, 1));
console.log('RED FLOATERS:', JSON.stringify(census.reds, null, 1));

// race start pos + pickup marker pos for reference
const refs = await page.evaluate(() => {
  const g = window.__game;
  return {
    racesStart: g.races.ring ? [g.races.ring.position.x, g.races.ring.position.z] : null,
    pickup: g.missions && g.missions.pickup ? [g.missions.pickup.position.x, g.missions.pickup.position.z, g.missions.pickup.visible] : null,
    cpRadius: g.races.cpMarker ? g.races.cpMarker.children[0].geometry.parameters.radius : null,
  };
});
console.log('REFS:', JSON.stringify(refs));

await browser.close(); server.kill(); process.exit(0);
