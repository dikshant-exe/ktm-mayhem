// s96: bake-level band analysis for the midband drape carry.
// Sample h(az, r) across the sector the midband camera sees (az ~ pi +- 0.6,
// camera at (0,12,-300) looking at (0,45,-480)), fixed r rows in the
// foothill rim band (408-640) and giant band. Report azimuthal band
// structure: dark/light alternations a frontal view would paint.
import { heightAt, heightParts } from '../../src/ridgefield.js';

const TAU = Math.PI * 2;
const N = 720; // ~0.5 deg steps ~= 4-6 m at r 450-640
const rows = [440, 470, 500, 540, 600, 700, 850];

for (const r of rows) {
  const hs = [];
  for (let i = 0; i < N; i++) {
    const az = Math.PI - 0.7 + (1.4 * i) / N;
    hs.push(heightAt(az, r));
  }
  // demeaned profile
  const mean = hs.reduce((a, b) => a + b, 0) / N;
  const d = hs.map(h => h - mean);
  const sd = Math.sqrt(d.reduce((a, b) => a + b * b, 0) / N);
  // zero-crossing density of the demeaned profile = band frequency
  let zc = 0;
  for (let i = 1; i < N; i++) if (d[i - 1] * d[i] < 0) zc++;
  // dominant wavelength via simple autocorrelation peak (lag in samples)
  let bestLag = 0, bestC = -Infinity;
  for (let lag = 4; lag < N / 2; lag++) {
    let c = 0;
    for (let i = 0; i < N - lag; i++) c += d[i] * d[i + lag];
    c /= (N - lag);
    if (c > bestC) { bestC = c; bestLag = lag; }
  }
  const azStepDeg = (1.4 / N) * 180 / Math.PI;
  const arcM = (1.4 / N) * r;
  const wl = bestLag * arcM;
  // peak-to-trough of the demeaned profile
  const p2p = Math.max(...d) - Math.min(...d);
  // slope: does height vary smoothly (form) or in a comb?
  // count local maxima above 25% of sd
  let peaks = 0;
  for (let i = 1; i < N - 1; i++)
    if (d[i] > d[i - 1] && d[i] >= d[i + 1] && d[i] > 0.25 * sd) peaks++;
  console.log(
    `r=${r} meanH=${mean.toFixed(1)} sd=${sd.toFixed(1)} p2p=${p2p.toFixed(1)} ` +
    `zeroCross=${zc} (>25%sd peaks: ${peaks}) domWavelength=${wl.toFixed(0)}m ` +
    `(lag ${bestLag} samples, corr ${bestC.toFixed(1)})`
  );
}

// the midband camera's actual view sector: az of (0,-480) from origin = pi
// but the camera is at z=-300, so it sees az pi +- fov/2 mostly at r 180-500.
// The rim cones live at r 408-570. What fraction of the visible sector is
// covered by cone vs plain?
