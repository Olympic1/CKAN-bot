import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { Database } from '../src/database.ts';

test('returns undefined for unknown state and overwrites existing state', () => {
  const database = new Database(':memory:');
  assert.equal(database.getState('release'), undefined);

  database.setState('release', 'v1');
  database.setState('release', 'v2');
  assert.equal(database.getState('release'), 'v2');
  database.close();
});

test('keeps state after reopening, in a folder that did not exist yet', () => {
  const directory = mkdtempSync(join(tmpdir(), 'ckan-bot-'));
  try {
    const path = join(directory, 'nested', 'test.db');
    const first = new Database(path);
    first.setState('release', 'v1');
    first.close();

    const second = new Database(path);
    assert.equal(second.getState('release'), 'v1');
    second.close();
  } finally {
    rmSync(directory, { recursive: true });
  }
});
