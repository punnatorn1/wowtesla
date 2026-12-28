import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startLab } from '../src/lib/lab.ts';

test('media clock, gain, Canvas and native playback resource cleanup', async t => {
  let frame, paused = 0, closed = 0, draws = 0;
  const video = {
    currentTime: 1, videoWidth: 640, videoHeight: 360,
    requestVideoFrameCallback(callback) { frame = callback; return 1; },
    cancelVideoFrameCallback() {}, play() {}, pause() { paused++; },
    removeAttribute() {}, load() {}
  };
  const gain = {
    gain: { value: 0, setTargetAtTime(value) { this.value = value; } },
    context: { currentTime: 0 }, connect() {}
  };
  globalThis.document = { createElement: () => video };
  globalThis.AudioContext = class {
    createGain() { return gain; }
    createMediaElementSource() { return { connect: () => gain }; }
    resume() {}
    async close() { closed++; }
  };
  const revoke = t.mock.method(URL, 'revokeObjectURL');
  const canvas = { getContext: () => ({ drawImage() { draws++; } }) };
  let metrics;
  const done = Promise.withResolvers();
  const session = startLab(new File([], 'clip.webm'), canvas, 0.5, m => metrics = m, done.resolve);
  assert.equal(gain.gain.value, 0.5);
  session.setVolume(0.2);
  assert.equal(gain.gain.value, 0.2);
  frame(0, { mediaTime: 1.025 });
  assert.equal(metrics.size, '640 × 360');
  assert.equal(Math.round(metrics.offset), 25);
  assert.equal(draws, 1);
  video.onended();
  assert.equal(await done.promise, undefined);
  const other = startLab(new File([], 'clip.mp4'), canvas, 0.1, () => {}, () => assert.fail('stale completion'));
  other.stop();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(closed, 2);
  assert.equal(paused, 2);
  assert.equal(revoke.mock.callCount(), 2);
});

test('a canvas error ends playback and releases Web Audio', async () => {
  let frame, closed = false;
  const video = {
    requestVideoFrameCallback(callback) { frame = callback; return 1; },
    cancelVideoFrameCallback() {}, play() {}, pause() {}, removeAttribute() {}, load() {}
  };
  globalThis.document = { createElement: () => video };
  globalThis.AudioContext = class {
    createGain() { return { gain: {}, connect() {} }; }
    createMediaElementSource() { return { connect: node => node }; }
    resume() {}
    async close() { closed = true; }
  };
  const done = Promise.withResolvers();
  startLab(new File([], 'clip.webm'), { getContext: () => null }, 0.5, () => {}, done.resolve);
  frame(0, { mediaTime: 0 });
  assert.match(await done.promise, /Canvas/);
  assert.equal(closed, true);
});
