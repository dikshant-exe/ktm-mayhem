// Session 28: first live probe of the WebAudio graph (Phase 4 "sound" was
// marked done in the log but never verified). Checks: ctx running, engine
// response to speed, ON-FOOT engine state, siren behaviour, explosion/crash
// node creation, radio. Uses --autoplay-policy so headless can resume ctx.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4288', '--strictPort'], { stdio: 'pipe' });
await new Promise(r => setTimeout(r, 2500));
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message.slice(0, 200)));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)); });
await page.goto('http://localhost:4288/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(() => document.querySelector('#startBtn').click());
await page.waitForTimeout(1200);

const probe = (label) => async (body) => {
  const out = await page.evaluate(body);
  console.log(label, JSON.stringify(out));
  return out;
};

// 1. Context + master
await probe('ctx')(() => {
  const a = window.__game.audio;
  return { hasCtx: !!a.ctx, state: a.ctx && a.ctx.state, master: a.master && a.master.gain.value, enabled: a.enabled };
});

// 2. Engine ON FOOT (player standing, no vehicle): what is the engine osc doing?
await page.waitForTimeout(600);
const onFoot = await probe('engine-onfoot')(() => {
  const a = window.__game.audio;
  return {
    oscFreq: a.engineOsc && +a.engineOsc.frequency.value.toFixed(1),
    gain: a.engineGain && +a.engineGain.gain.value.toFixed(3),
    driving: window.__game.state.driving,
  };
});

// 3. Engine while driving + throttle
await page.evaluate(() => { window.__giveCar(); });
await page.keyboard.down('KeyW');
await page.waitForTimeout(2500);
const driving = await probe('engine-driving')(() => {
  const a = window.__game.audio;
  const g = window.__game;
  return {
    oscFreq: a.engineOsc && +a.engineOsc.frequency.value.toFixed(1),
    gain: a.engineGain && +a.engineGain.gain.value.toFixed(3),
    kmh: g.state.driving ? +(g.state.vehicle.speed * 3.6).toFixed(1) : 0,
  };
});
await page.keyboard.up('KeyW');

// 4. Siren: raise wanted, wait, inspect siren node + gain; also measure gain
//    while the closest cruiser is far vs near (distance attenuation).
await page.evaluate(() => { window.__game.police.addCrime(2); });
await page.waitForTimeout(4000);
const siren1 = await probe('siren-raised')(() => {
  const a = window.__game.audio;
  const g = window.__game;
  return {
    wanted: g.police.stars,
    sirenOn: a._sirenOn || false,
    hasOsc: !!a.sirenOsc,
    gain: a.sirenGain ? +a.sirenGain.gain.value.toFixed(3) : null,
    freq: a.sirenOsc ? +a.sirenOsc.frequency.value.toFixed(0) : null,
    closestCruiser: (() => { let m = Infinity; for (const c of g.police.cruisers) m = Math.min(m, c.pos.distanceTo(g.focus().pos)); return +m.toFixed(0); })(),
  };
});

// 5. Explosion + crash nodes (no-throw, real graph nodes)
const boom = await probe('boom')(() => {
  const a = window.__game.audio;
  const before = window.__game.renderer.info.render.calls; // unrelated; just touch page
  a.explosion(0);
  a.crash();
  return { ok: true };
});

// 6. Radio state
await probe('radio')(() => {
  const r = window.__game.radio;
  return { on: r.on, station: r.stationIdx, hasBus: !!r.bus, label: r.label ? r.label() : null };
});

// 7. Rain gain under monsoon
await probe('rain')(() => {
  const g = window.__game, a = g.audio;
  const r01 = g.monsoon && g.monsoon.rain !== undefined ? +g.monsoon.rain.toFixed(2) : 'n/a';
  return { rain01: r01, rainGain: a.rainGain ? +a.rainGain.gain.value.toFixed(3) : null };
});

// sanity screenshot (software GL render still healthy after audio probes)
await page.screenshot({ path: 'shots/s28_sanity.png' });
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close(); server.kill(); process.exit(0);
