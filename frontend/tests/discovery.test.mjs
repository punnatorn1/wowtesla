import { test } from 'node:test';
import assert from 'node:assert/strict';
import { discoveryUrl, getResults, lastPage } from '../src/lib/search.ts';
import { mountPlayer } from '../src/lib/player.ts';

test('encode pagination, reuse last result on back, surface errors', async (t) => {
  const url = discoveryUrl(' sky & sea ', 'a+/=');
  assert.equal(url, '/?q=sky+%26+sea&page=a%2B%2F%3D');
  const signal = new AbortController().signal;
  const fetch = t.mock.method(globalThis, 'fetch', async path => {
    assert.equal(path, '/api/search?q=sky+%26+sea&page=a%2B%2F%3D');
    return Response.json({ items: [], previous: 'first', next: null });
  });
  const result = await getResults(url, signal);
  assert.equal(result.previous, 'first');
  assert.equal(await getResults(url, signal), result);
  assert.equal(fetch.mock.callCount(), 1);
  fetch.mock.mockImplementation(async () => Response.json({ detail: 'Quota' }, { status: 503 }));
  await assert.rejects(getResults(url, signal, true), /Quota/);
  assert.equal(lastPage().url, url);
});

test('an aborted request cannot replace the cached results', async t => {
  const controller = new AbortController();
  const before = lastPage();
  t.mock.method(globalThis, 'fetch', async () => {
    controller.abort();
    return Response.json({ items: [] });
  });
  await assert.rejects(getResults('/?q=abort', controller.signal), { name: 'AbortError' });
  assert.equal(lastPage(), before);
});

test('official player setup, error and teardown including early navigation', async () => {
  let options, created = 0, destroyed = 0;
  globalThis.location = { origin: 'https://example.org' };
  globalThis.window = { setTimeout };
  globalThis.document = {
    createElement: () => ({}),
    head: { append(script) { assert.equal(script.src, 'https://www.youtube.com/iframe_api'); } }
  };
  let status;
  const mount = () => mountPlayer({ replaceChildren() {} }, 'aB3456789_-', value => status = value);
  mount()();
  const close = mount();
  window.YT = { Player: class {
    constructor(_, config) { created++; options = config; }
    destroy() { destroyed++; }
  }};
  window.onYouTubeIframeAPIReady();
  await Promise.resolve();
  assert.equal(created, 1);
  assert.equal(options.videoId, 'aB3456789_-');
  assert.equal(options.playerVars.autoplay, 0);
  assert.equal(options.playerVars.origin, location.origin);
  options.events.onError();
  assert.match(status, /unavailable/);
  close();
  assert.equal(destroyed, 1);
});
