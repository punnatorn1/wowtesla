import { openAsBlob } from 'node:fs';
import { openIvf } from '../src/lib/ivf.ts';

const file = await openAsBlob(process.argv[2]);
const runs = Number(process.argv[3] ?? 10);
const start = performance.now();
const cpu = process.cpuUsage();
let frames = 0;
for (let i = 0; i < runs; i++) {
  const { packets } = await openIvf(file);
  for await (const _ of packets()) frames++;
}
const elapsed = performance.now() - start;
const { user, system } = process.cpuUsage(cpu);
console.log({
  frames, elapsedMs: elapsed, cpuMs: (user + system) / 1000,
  cpuPercentOfOneCore: (user + system) / (10 * elapsed),
  peakRssMiB: process.resourceUsage().maxRSS / 1024,
  packetsPerSecond: frames * 1000 / elapsed
});
