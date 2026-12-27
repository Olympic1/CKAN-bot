import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { lockInstance } from '../src/instance-lock.ts';

test('a second copy can only start after the first has stopped', () => {
  const folder = mkdtempSync(join(tmpdir(), 'ckan-bot-'));
  try {
    const path = join(folder, 'data', 'bot.db');
    const unlock = lockInstance(path);
    assert.throws(() => lockInstance(path, 0), /already running/);

    unlock();
    lockInstance(path)();
  } finally {
    rmSync(folder, { recursive: true });
  }
});
