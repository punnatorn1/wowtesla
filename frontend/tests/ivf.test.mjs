import test from 'node:test';
import assert from 'node:assert/strict';
import { openIvf, decodeIvf } from '../src/lib/ivf.ts';

function clip() {
  const bytes = Buffer.alloc(62);
  bytes.write('DKIF');
  bytes.writeUInt16LE(32, 6);
  bytes.write('VP80', 8);
  bytes.writeUInt16LE(640, 12);
  bytes.writeUInt16LE(360, 14);
  bytes.writeUInt32LE(30, 16);
  bytes.writeUInt32LE(1, 20);
  bytes.writeUInt32LE(3, 32);
  bytes.writeBigUInt64LE(8n, 36);
  bytes.writeUInt32LE(3, 47);
  bytes.writeBigUInt64LE(9n, 51);
  bytes[59] = 1;
  return bytes;
}

async function parse(bytes) {
  const { config, packets } = await openIvf(new Blob([bytes]));
  assert.equal(config.codedWidth, 640);
  return Array.fromAsync(packets());
}

test('reads time base, normalizes start time and recognizes keyframes', async () => {
  const frames = await parse(clip());
  assert.deepEqual(frames.map(f => [f.type, f.timestamp]), [['key', 0], ['delta', 33333]]);
});

test('rejects corrupted headers, unbounded lengths, delta starts and reversed time', async () => {
  const bytes = clip();
  for (const length of [0, 31, 32, 34, 44, 61]) await assert.rejects(parse(bytes.subarray(0, length)));
  for (const [position, value] of [[8,0], [16,0], [35,255], [44,1], [51,2]]) {
    const bad = clip();
    bad[position] = value;
    await assert.rejects(parse(bad));
  }
});

test('closes frames and decoder, including cancellation during playback', async () => {
  let closed = 0, disposed = 0;
  globalThis.VideoDecoder = class {
    static async isConfigSupported() { return { supported: true }; }
    constructor({ output }) { this.output = output; }
    configure() {}
    decode() { this.output({ close: () => closed++ }); }
    async flush() {}
    close() { disposed++; }
  };
  globalThis.EncodedVideoChunk = class {};
  const file = new Blob([clip()]);
  const controller = new AbortController();
  await decodeIvf(file, () => {}, controller.signal);
  assert.equal(closed, 2);
  await assert.rejects(decodeIvf(file, () => controller.abort(), controller.signal), { name: 'AbortError' });
  assert.equal(closed, 3);
  assert.equal(disposed, 2);
});
