import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createTvPoller} from '../src/lib/evento-tv-poller.ts';

test('TV agenda uma atualização a cada 15 segundos', () => {
  const calls = [];
  let callback;
  const scheduler = {
    setInterval: (fn, ms) => {
      callback = fn;
      calls.push(ms);
      return 42;
    },
    clearInterval: (id) => assert.equal(id, 42),
  };
  let refreshed = 0;
  const poller = createTvPoller({refresh: () => { refreshed += 1; }, scheduler});
  poller.start();
  poller.start();
  callback();
  assert.deepEqual(calls, [15000]);
  assert.equal(refreshed, 1);
  assert.equal(poller.isRunning(), true);
  poller.stop();
  assert.equal(poller.isRunning(), false);
  poller.stop();
});
