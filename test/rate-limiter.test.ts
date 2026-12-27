import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';
import { RateLimiter } from '../src/rate-limiter.ts';

afterEach(() => mock.timers.reset());

test('every key has its own limit, which recovers over time', () => {
  mock.timers.enable({ apis: ['Date'] });
  const limiter = new RateLimiter(2, 1000);
  assert.deepEqual(['a', 'a', 'a', 'b'].map(key => limiter.allow(key)), [true, true, false, true]);

  mock.timers.tick(999);
  assert.equal(limiter.allow('a'), false);
  mock.timers.tick(1);
  assert.equal(limiter.allow('a'), true);
});
