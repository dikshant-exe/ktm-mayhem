import { PNG } from 'pngjs';
import fs from 'node:fs';
const [,, inp, outp, k] = process.argv;
const png = PNG.sync.read(fs.readFileSync(inp));
const K = +k;
for (let i = 0; i < png.data.length; i++) png.data[i] = Math.min(255, png.data[i] * K);
fs.writeFileSync(outp, PNG.sync.write(png));
console.log('wrote', outp);
