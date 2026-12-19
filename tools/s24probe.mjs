// s24 probes: what IS the giant box at the giver spot (8,26), and what are the
// white "meringue" pixels above the ridge? Raycast in the SAME frozen pose as the shot.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4222', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

await page.goto('http://localhost:4222/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });

function describe(h) {
  return {
    geom: h.object.geometry?.type,
    name: h.object.name || h.object.parent?.name || null,
    mapped: h.object.material?.map ? (h.object.material.map.image?.width + 'x' + h.object.material.map.image?.height) : null,
    hex: h.object.material?.color ? '#' + h.object.material.color.getHexString() : null,
    emissive: h.object.material?.emissive ? '#' + h.object.material.emissive.getHexString() : null,
    opacity: h.object.material?.opacity,
    dist: +h.distance.toFixed(1),
    point: h.point.toArray().map(v => +v.toFixed(1)),
    type: h.object.type, ptype: h.object.parent?.type,
  };
}

async function probePose(camPos, camTarget, pixels, label) {
  const out = await page.evaluate(([camPos, camTarget, pixels]) => {
    const g = window.__game;
    const cam = new (g.camera.constructor)(62, 16 / 9, 0.3, 4000);
    cam.position.set(...camPos); cam.lookAt(...camTarget); cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
    const ray = new g.THREE.Raycaster();
    const res = [];
    for (const [px, py] of pixels) {
      const ndc = new g.THREE.Vector2((px / 1280) * 2 - 1, -(py / 720) * 2 + 1);
      ray.setFromCamera(ndc, cam);
      const hits = ray.intersectObjects(g.scene.children, true);
      res.push({ px, py, hits: hits.slice(0, 3).map(h => ({
        name: h.object.name || null,
        geom: h.object.geometry?.type,
        hex: h.object.material?.color ? '#' + h.object.material.color.getHexString() : null,
        mapped: h.object.material?.map ? h.object.material.map.image?.width + 'x' + h.object.material.map.image?.height : null,
        dist: +h.distance.toFixed(1),
        point: h.point.toArray().map(v => +v.toFixed(1)),
      })) });
    }
    return res;
  }, [camPos, camTarget, pixels]);
  console.log(label, JSON.stringify(out, null, 1));
}

// 1) giver_close pose: from spot+(7,1.7,9) -> spot (8,26). The box fills x 450-780, y 330-540.
await probePose([15, 1.7, 35], [8, 1.4, 26], [[600, 430], [500, 380], [700, 500], [600, 250]], 'BOX');

// 2) wreck_after meringue: cam at wreck+(8,2.2,8). We don't know wreck pos on this run;
//    use the giver_close pose mountains instead — white billows top-centre.
await probePose([15, 1.7, 35], [8, 1.4, 26], [[640, 130], [500, 150], [300, 140], [900, 160]], 'MERINGUE');

// 3) what objects sit near the giver spot (names within 6m)?
const near = await page.evaluate(() => {
  const g = window.__game;
  const found = [];
  g.scene.traverse(o => {
    if (!o.visible) return;
    const wp = new g.THREE.Vector3();
    o.getWorldPosition(wp);
    const d = Math.hypot(wp.x - 8, wp.z - 26);
    if (d < 6 && (o.type === 'Mesh' || o.type === 'Group')) {
      found.push({ name: o.name || o.parent?.name || null, type: o.type, d: +d.toFixed(1), y: +wp.y.toFixed(1) });
    }
  });
  return found.slice(0, 40);
});
console.log('NEAR_SPOT', JSON.stringify(near, null, 1));

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
