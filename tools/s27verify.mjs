// s27 verify: re-shoot the four failing scenes after the affordance /
// touch-cluster / dart fixes. Probes: pill text + visibility, btnEnter
// .avail class, btnDrift hidden on foot, dart world size.
import { chromium, devices } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4272', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch();
const errors = [];
let fails = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${detail || ''}`);
  if (!ok) fails++;
};
async function mkPage(opts, tag) {
  const page = await browser.newPage(opts);
  page.on('pageerror', e => errors.push(`[${tag}] ` + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(`[${tag}] ` + m.text()); });
  page.load = async (q) => {
    await page.goto(`http://localhost:4272/${q}`, { waitUntil: 'load' });
    await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  };
  page.snap = async (name, wait = 250) => {
    await page.waitForTimeout(wait);
    await page.screenshot({ timeout: 180000, path: `shots/s27v_${name}.png` });
    console.log('shot', name);
  };
  return page;
}

// ---------- DESKTOP ----------
const d = await mkPage({ viewport: { width: 1280, height: 720 } }, 'desktop');
await d.load('?time=0.5');
await d.evaluate(() => document.querySelector('#startBtn').click());
await d.waitForTimeout(1000);
{
  const spot = await d.evaluate(() => {
    const g = window.__game;
    const near = g.vehicles.nearest(g.player.pos, 60);
    const side = new g.THREE.Vector3(1, 0, 0).applyQuaternion(near.mesh.quaternion);
    g.player.pos.set(near.pos.x + side.x * 2.2, 0, near.pos.z + side.z * 2.2);
    return { kind: near.kind, label: near.spec.label };
  });
  await d.waitForTimeout(400);
  const st = await d.evaluate(() => {
    const h = document.getElementById('enterHint');
    const cs = getComputedStyle(h);
    return {
      display: cs.display, text: document.getElementById('enterHintText').textContent,
      rect: h.getBoundingClientRect(),
    };
  });
  check('desktop pill visible', st.display === 'flex', JSON.stringify(st));
  check('desktop pill names vehicle', st.text.includes('Enter') && st.text.length > 6, st.text);
  await d.snap('pill_scooter');
  // drive away from it: pill must hide
  await d.evaluate(() => { window.__game.player.pos.set(30, 0, -60); });
  await d.waitForTimeout(400);
  const st2 = await d.evaluate(() => getComputedStyle(document.getElementById('enterHint')).display);
  check('desktop pill hides when far', st2 === 'none', st2);
}

// dart slimmed? world-space probe of bounding sphere
{
  const s = await d.evaluate(() => {
    const a = window.__game.missions.arrow;
    const box = new window.__game.THREE.Box3().setFromObject(a);
    return { size: box.getSize(new window.__game.THREE.Vector3()), visible: a.visible };
  });
  console.log('dart box', JSON.stringify(s));
}

// driving: pill hidden, drift button state irrelevant on desktop
await d.evaluate(() => window.__giveCar());
await d.waitForTimeout(500);
{
  const st = await d.evaluate(() => getComputedStyle(document.getElementById('enterHint')).display);
  check('desktop pill hidden while driving', st === 'none', st);
}

// radio label (desktop keeps (R))
await d.evaluate(() => window.__setPaused(true));
const rl = await d.evaluate(() => document.getElementById('radioLine').textContent);
check('desktop radio (R)', rl.includes('(R)'), rl);
await d.close();

// ---------- MOBILE ----------
const m = await mkPage({ ...devices['iPhone 13'] }, 'mobile');
await m.load('?time=0.5');
await m.evaluate(() => document.querySelector('#startBtn').click());
await m.waitForTimeout(1500);
{
  // on foot, away from cars: btnEnter NOT avail, drift hidden
  const st = await m.evaluate(() => ({
    enterAvail: document.getElementById('btnEnter').classList.contains('avail'),
    driftDisplay: getComputedStyle(document.getElementById('btnDrift')).display,
    gasGlyph: document.getElementById('btnGas').textContent,
    brakeGlyph: document.getElementById('btnBrake').textContent,
    radio: document.getElementById('radioLine').textContent,
    pillDisplay: getComputedStyle(document.getElementById('enterHint')).display,
  }));
  check('mobile drift hidden on foot', st.driftDisplay === 'none', st.driftDisplay);
  check('mobile gas glyph ▲', st.gasGlyph === '▲', st.gasGlyph);
  check('mobile brake glyph ▼', st.brakeGlyph === '▼', st.brakeGlyph);
  check('mobile radio (tap)', st.radio.includes('(tap)'), st.radio);
  check('mobile pill never shows', st.pillDisplay === 'none', st.pillDisplay);
  // walk next to a parked scooter: btnEnter lights up
  await m.evaluate(() => {
    const g = window.__game;
    const near = g.vehicles.nearest(g.player.pos, 60);
    const side = new g.THREE.Vector3(1, 0, 0).applyQuaternion(near.mesh.quaternion);
    g.player.pos.set(near.pos.x + side.x * 2.2, 0, near.pos.z + side.z * 2.2);
  });
  await m.waitForTimeout(400);
  const av = await m.evaluate(() => document.getElementById('btnEnter').classList.contains('avail'));
  check('mobile btnEnter lights near car', av);
  await m.snap('m_near_car_avail');
  // driving: drift back, enter button loses avail
  await m.evaluate(() => window.__giveCar());
  await m.waitForTimeout(600);
  const st2 = await m.evaluate(() => ({
    driftDisplay: getComputedStyle(document.getElementById('btnDrift')).display,
    avail: document.getElementById('btnEnter').classList.contains('avail'),
  }));
  check('mobile drift shown while driving', st2.driftDisplay !== 'none', st2.driftDisplay);
  check('mobile avail cleared while driving', !st2.avail);
  await m.evaluate(() => window.__setPaused(true));
  await m.snap('m_drive_after');
}

console.log('ERRORS:', JSON.stringify(errors));
console.log(fails === 0 && errors.length === 0 ? 'ALL PASS' : `FAILURES: ${fails}`);
await browser.close(); server.kill(); process.exit(fails === 0 && errors.length === 0 ? 0 : 1);
