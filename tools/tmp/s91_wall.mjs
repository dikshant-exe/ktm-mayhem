// s91: identify the pure-black near wall in the street_day_south pose.
// Boot like sweep, set the pose, then raycast from the camera through the
// left band of the frame and report hit meshes/materials/normals.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
await page.addInitScript(() => {
  let t = 0; performance.now = () => { t += 16.7; return t; };
  const cbs = [];
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__pump = (n) => { for (let i = 0; i < n; i++) { const q = cbs.splice(0); if (!q.length) break; for (const cb of q) cb(t); } };
});
await page.goto('http://localhost:4173/', { waitUntil: 'load' });
for (let i = 0; i < 150; i++) { if (await page.evaluate(() => !!window.__game).catch(() => false)) break; await page.waitForTimeout(2000); }
await page.evaluate(() => document.querySelector('#startBtn')?.click());
await page.evaluate(() => {
  const g = window.__game;
  window.__pumpHidden = (n) => {
    const real = g.renderer.render.bind(g.renderer);
    g.renderer.render = () => {};
    window.__pump(n);
    g.renderer.render = real;
  };
});
await page.evaluate(() => window.__pumpHidden(30));

// s91 repro condition: run the north pose first (like the full sweep does),
// then the south pose — this deterministically produces the black wall.
await page.evaluate(([px, pz, h, rn, tm]) => {
  const g = window.__game;
  g.player.placeAt({ x: px, y: 0, z: pz }, h);
  g.monsoon.timer = 99999; g.monsoon.rain = rn || 0;
  window.__pumpHidden(600);
  window.__setPaused(false);
  g.dayNight.time = tm / 24;
  window.__pumpHidden(8);
  window.__setPaused(true);
  window.__pump(2);
}, [44, -44, Math.PI, 0, 10.5]);

await page.evaluate(([px, pz, h, rn, tm]) => {
  const g = window.__game;
  g.player.placeAt({ x: px, y: 0, z: pz }, h);
  g.monsoon.timer = 99999; g.monsoon.rain = rn || 0;
  window.__pumpHidden(600);
  window.__setPaused(false);
  g.dayNight.time = tm / 24;
  window.__pumpHidden(8);
  window.__setPaused(true);
  window.__pump(2);
}, [-44, 46, 0, 0, 10.5]);

// A/B: normal frame, then hemi-boosted frame; save both.
for (const [tag, hemiBoost] of [['base', 1], ['hemi7', 7]]) {
  await page.evaluate((hb) => {
    const g = window.__game;
    const hemi = g.scene.children.find(o => o.isHemisphereLight);
    hemi.intensity = 3 * hb;
    window.__pump(2);
  }, hemiBoost);
  try { await page.screenshot({ path: `shots/s91_wall_${tag}.png`, timeout: 45000 }); } catch (e) { errors.push('shot ' + e.message); }
}


// s91 disc probe: dump the live asphalt color canvas + stats.
const discProbe = await page.evaluate(() => {
  const g = window.__game;
  const mat = g.city && g.city.roadMat ? g.city.roadMat : null;
  const out = { found: !!mat };
  if (mat && mat.map && mat.map.image) {
    const img = mat.map.image;
    const cv = document.createElement('canvas');
    cv.width = img.width; cv.height = img.height;
    const cc = cv.getContext('2d'); cc.drawImage(img, 0, 0);
    out.dataUrl = cv.toDataURL('image/png');
    const d = cc.getImageData(0, 0, img.width, img.height).data;
    let mx = 0, mxCt = 0, pale = 0;
    const hist = {};
    for (let i = 0; i < d.length; i += 4) {
      const l = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) | 0;
      if (l > mx) { mx = l; mxCt = 1; } else if (l === mx) mxCt++;
      if (l > 130) pale++;
    }
    out.maxLum = mx; out.paleCount = pale; out.total = d.length / 4;
  }
  return out;
});
console.log('DISCPROBE: maxLum', discProbe.maxLum, 'pale>130', discProbe.paleCount, '/', discProbe.total,
  'found', discProbe.found);

// s91 mist check: sunHeight at the pinned 10.5 + fog-bank opacities + puddle K
const mistInfo = await page.evaluate(() => {
  const g = window.__game;
  // weatherFX isn't exposed; find fog-bank sprites by their color 0xc9d6e2
  const banks = [];
  g.scene.traverse(o => {
    if (o.isSprite && o.material && o.material.color &&
        o.material.color.getHexString() === 'c9d6e2') {
      banks.push({ op: +o.material.opacity.toFixed(3), vis: o.visible,
        pos: { x: +o.position.x.toFixed(0), y: +o.position.y.toFixed(1), z: +o.position.z.toFixed(0) } });
    }
  });
  return { sunHeight: +g.dayNight.sunHeight.toFixed(3),
    nightFactor: +(g.dayNight.nightFactor || 0).toFixed(3),
    rain: g.monsoon ? +g.monsoon.rain.toFixed(3) : -1,
    bankVis: banks.filter(b => b.vis).length, bankTotal: banks.length,
    ops: banks.map(b => b.op) };
});
console.log('MIST:', JSON.stringify(mistInfo));
if (discProbe.dataUrl) {
  import('node:fs').then(fs => fs.writeFileSync('shots/s91_asphalt.png',
    Buffer.from(discProbe.dataUrl.split(',')[1], 'base64')));
}

const camState = await page.evaluate(() => {
  const g = window.__game;
  const c = g.camera.position, f = g.focus();
  return { cam: { x: +c.x.toFixed(2), y: +c.y.toFixed(2), z: +c.z.toFixed(2) },
    player: { x: +f.pos.x.toFixed(2), z: +f.pos.z.toFixed(2) },
    camDir: (() => { const d = new g.THREE.Vector3(); g.camera.getWorldDirection(d); return { x: +d.x.toFixed(2), y: +d.y.toFixed(2), z: +d.z.toFixed(2) }; })() };
});
console.log('CAMSTATE:', JSON.stringify(camState));

const hits = await page.evaluate(() => {
  const g = window.__game;
  const cam = g.camera;
  const ray = new g.THREE.Raycaster();
  ray.far = 60;
  const out = [];
  // left 20% of frame, a few rows
  for (const [nx, ny] of [[0.02, 0.5], [0.06, 0.5], [0.10, 0.5], [0.14, 0.5], [0.18, 0.5],
                          [0.06, 0.25], [0.10, 0.25], [0.06, 0.75], [0.10, 0.75], [0.03, 0.15], [0.06, 0.9]]) {
    const ndc = new g.THREE.Vector2(nx * 2 - 1, -(ny * 2 - 1));
    ray.setFromCamera(ndc, cam);
    const all = ray.intersectObjects(g.scene.children, true);
    const list = all.filter(x => x.object.isMesh);
    if (!list.length) { out.push({ nx, ny, miss: true, other: all[0] ? all[0].object.type : null }); continue; }
    const h = list[0];
    let obj = h.object;
    const chain = [];
    let o = obj;
    while (o) { chain.push(o.name || o.type + (o.userData && o.userData.cityStatic ? '*' : '')); o = o.parent; }
    const mat = obj.material;
    out.push({
      nx, ny, dist: +h.distance.toFixed(2),
      name: obj.name, chain: chain.slice(0, 3).join('<'),
      mat: mat ? (mat.type + ' col=' + (mat.color ? mat.color.getHexString() : '?') +
        ' ds=' + !!mat.side_is_double + ' side=' + mat.side) : null,
      normal: h.face ? { x: +h.face.normal.x.toFixed(2), y: +h.face.normal.y.toFixed(2), z: +h.face.normal.z.toFixed(2) } : null,
      point: { x: +h.point.x.toFixed(1), y: +h.point.y.toFixed(1), z: +h.point.z.toFixed(1) },
      cityStatic: !!(obj.userData && obj.userData.cityStatic),
    });
  }
  // augment hit info: map/emissive/uv of the black wall hits
  const g2 = window.__game;
  const ray2 = new g2.THREE.Raycaster(); ray2.far = 60;
  ray2.setFromCamera(new g2.THREE.Vector2(-0.9, 0), g2.camera);
  const mh = ray2.intersectObjects(g2.scene.children, true).filter(x => x.object.isMesh)[0];
  let matInfo = null, uvInfo = null;
  if (mh) {
    const m = mh.object.material;
    matInfo = { map: m.map ? (m.map.image ? (m.map.image.width + 'x' + m.map.image.height) : 'pending') : null,
      emissive: m.emissive ? m.emissive.getHexString() : null, emissiveIntensity: m.emissiveIntensity,
      roughness: m.roughness, metalness: m.metalness, vertexColors: !!m.vertexColors };
    if (mh.uv) uvInfo = { u: +mh.uv.x.toFixed(3), v: +mh.uv.y.toFixed(3) };
    if (m.map && m.map.image && m.map.image.width) {
      const img = m.map.image;
      const cv = document.createElement('canvas');
      cv.width = img.width; cv.height = img.height;
      const cx2 = cv.getContext('2d');
      cx2.drawImage(img, 0, 0);
      const u = mh.uv.x, v = mh.uv.y;
      const px = Math.min(img.width - 1, Math.floor(u * img.width));
      const py = Math.min(img.height - 1, Math.floor((1 - v) * img.height));
      const d = cx2.getImageData(Math.max(0, px - 2), Math.max(0, py - 2), 5, 5).data;
      let rr = 0, gg = 0, bb = 0;
      for (let i = 0; i < d.length; i += 4) { rr += d[i]; gg += d[i + 1]; bb += d[i + 2]; }
      const n = d.length / 4;
      uvInfo.texel = { px, py, rgb: [(rr / n) | 0, (gg / n) | 0, (bb / n) | 0] };
    }
  }
  return { hits: out, matInfo, uvInfo, hemi: g2.scene.children.find(o => o.isHemisphereLight)?.intensity,
    lights: g.scene.children.filter(o => o.isLight).map(l => ({
      type: l.type, intensity: +l.intensity.toFixed(3),
      pos: l.position ? { x: +l.position.x.toFixed(0), y: +l.position.y.toFixed(0), z: +l.position.z.toFixed(0) } : null,
      color: l.color ? '#' + l.color.getHexString() : null,
      castShadow: !!l.castShadow,
    })) };
});
import { writeFileSync } from 'node:fs';
writeFileSync('tools/tmp/s91_wall_out.json', JSON.stringify(hits, null, 1));
console.log('LIGHTS:', JSON.stringify(hits.lights));
console.log('MATINFO:', JSON.stringify(hits.matInfo), 'UV:', JSON.stringify(hits.uvInfo));
console.log('HITS:', JSON.stringify(hits.hits.map(h => ({ nx: h.nx, ny: h.ny, d: h.dist, chain: h.chain, mat: h.mat, n: h.normal, p: h.point }))));
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
