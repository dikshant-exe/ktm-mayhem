// s105: 1D height transect through the near giant — is the terracing IN the
// baked height field?
import { heightAt } from '/home/runner/work/ktm-mayhem/ktm-mayhem/src/ridgefield.js';
const az = 3.34; // radians, through the left giant's crest (x~ -150, z~ -600)
console.log('r, height, local slope (dh/dr):');
let prev = null;
for (let r = 480; r <= 900; r += 2) {
  const h = heightAt(az, r);
  const slope = prev === null ? 0 : (h - prev) / 2;
  if (r % 10 === 0 || Math.abs(slope - (prev === null ? 0 : slope)) > 3)
    console.log(r.toFixed(0), h.toFixed(1), slope.toFixed(2));
  prev = h;
}
