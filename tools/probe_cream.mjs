// Identify the giant cream surface over the central plaza: raycast cream
// pixels from the (31,31) pose, dump full material info, then hide the mesh
// and re-render via composer to confirm it is the culprit.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:4173/?time=0.5', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(300);
await page.evaluate(() => window.__game.player.placeAt({ x: 31, y: 0, z: 31 }, 0.78));
await page.waitForTimeout(2500);
await page.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
await page.waitForTimeout(300);
const info = await page.evaluate(() => {
  const g = window.__game, cam = g.camera, q = cam.quaternion;
  const rot = (v) => {
    const tx = 2*(q.y*v[2]-q.z*v[1]), ty = 2*(q.z*v[0]-q.x*v[2]), tz = 2*(q.x*v[1]-q.y*v[0]);
    return [v[0]+q.w*tx+(q.y*tz-q.z*ty), v[1]+q.w*ty+(q.z*tx-q.x*tz), v[2]+q.w*tz+(q.x*ty-q.y*tx)];
  };
  const fovT = Math.tan(cam.fov*Math.PI/360);
  const meshes = [];
  g.scene.traverse(m => { if (m.isMesh && m.geometry?.attributes?.position) meshes.push(m); });
  for (const m of meshes) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); m.updateMatrixWorld(true); }
  const cast = (dir) => {
    const hits = [];
    const o = [cam.position.x, cam.position.y, cam.position.z];
    for (const mesh of meshes) {
      const geo = mesh.geometry, pos = geo.attributes.position, e = mesh.matrixWorld.elements;
      const idx = geo.index ? geo.index.array : null;
      const tri = idx ? idx.length/3 : pos.count/3;
      for (let t = 0; t < tri; t++) {
        let i0,i1,i2;
        if (idx) { i0=idx[t*3]; i1=idx[t*3+1]; i2=idx[t*3+2]; } else { i0=t*3; i1=t*3+1; i2=t*3+2; }
        const P=(i)=>[e[0]*pos.getX(i)+e[4]*pos.getY(i)+e[8]*pos.getZ(i)+e[12], e[1]*pos.getX(i)+e[5]*pos.getY(i)+e[9]*pos.getZ(i)+e[13], e[2]*pos.getX(i)+e[6]*pos.getY(i)+e[10]*pos.getZ(i)+e[14]];
        const a=P(i0), b=P(i1), c=P(i2);
        const e1=[b[0]-a[0],b[1]-a[1],b[2]-a[2]], e2=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
        const pv=[dir[1]*e2[2]-dir[2]*e2[1], dir[2]*e2[0]-dir[0]*e2[2], dir[0]*e2[1]-dir[1]*e2[0]];
        const det=e1[0]*pv[0]+e1[1]*pv[1]+e1[2]*pv[2];
        if (det>-1e-9 && det<1e-9) continue;
        const inv=1/det, tv=[o[0]-a[0],o[1]-a[1],o[2]-a[2]];
        const u=(tv[0]*pv[0]+tv[1]*pv[1]+tv[2]*pv[2])*inv;
        if (u<0||u>1) continue;
        const wv=[tv[1]*e1[2]-tv[2]*e1[1], tv[2]*e1[0]-tv[0]*e1[2], tv[0]*e1[1]-tv[1]*e1[0]];
        const v=(dir[0]*wv[0]+dir[1]*wv[1]+dir[2]*wv[2])*inv;
        if (v<0||u+v>1) continue;
        const d=(e2[0]*wv[0]+e2[1]*wv[1]+e2[2]*wv[2])*inv;
        if (d>1 && d<300) hits.push({d, mesh});
      }
    }
    hits.sort((x,y)=>x.d-y.d);
    return hits.slice(0,3).map(h => {
      const m = h.mesh, mat = m.material;
      const b = m.geometry.boundingBox;
      return {
        d: +h.d.toFixed(1),
        geo: m.geometry.type,
        size: [+(b.max.x-b.min.x).toFixed(1), +(b.max.y-b.min.y).toFixed(1), +(b.max.z-b.min.z).toFixed(1)],
        pos: m.position.toArray().map(v=>+v.toFixed(1)),
        col: mat.color?.getHexString(), map: !!mat.map, op: mat.opacity,
        blending: mat.blending, side: mat.side, depthTest: mat.depthTest, depthWrite: mat.depthWrite,
        renderOrder: m.renderOrder, visible: m.visible, parent: m.parent?.type, name: m.name || '?',
        ref: m,
      };
    });
  };
  const px = [[300,560],[640,500],[900,560],[640,650]];
  const res = px.map(([sx,sy]) => {
    const nx=(sx/1280)*2-1, ny=-(sy/720)*2+1;
    const dir=rot([nx*fovT*cam.aspect, ny*fovT, -1]);
    const L=Math.hypot(...dir);
    const hits = cast(dir.map(x=>x/L));
    return { px:[sx,sy], hits: hits.map(h => ({...h, ref: undefined, refUuid: h.ref?.uuid})) };
  });
  // stash the top offender mesh uuid for the hide step
  window.__cream = res[1].hits[0]?.refUuid || null;
  return res;
});
console.log(JSON.stringify(info, null, 1));
await page.evaluate(() => {
  const g = window.__game;
  const u = window.__cream;
  let n = 0;
  g.scene.traverse(m => { if (m.uuid === u) { m.visible = false; n++; } });
  window.__hiddenN = n;
  g.renderer.shadowMap.needsUpdate = true;
  g.post.composer.render();
});
await page.waitForTimeout(200);
await page.screenshot({ path: 'shots/cream_hidden.png' });
console.log('hidden:', await page.evaluate(() => window.__hiddenN));
await browser.close(); server.kill(); process.exit(0);
