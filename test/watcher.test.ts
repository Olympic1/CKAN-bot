import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';
import { DiscordAPIError } from 'discord.js';
import { Database } from '../src/database.ts';
import { parseMetadata, parseStatuses } from '../src/sources/mods.ts';
import { Watcher } from '../src/watcher.ts';

afterEach(() => mock.timers.reset());

const HOUR = 60 * 60_000;

function setup() {
  mock.timers.enable({ apis: ['Date'], now: new Date('2026-01-10') });
  const database = new Database(':memory:');
  const state = {
    status: {} as Record<string, unknown>,
    version: '1.0' as string | undefined,
    sent: [] as string[],
    failure: undefined as Error | undefined,
    loads: 0,
    errors: 0
  };
  const options = {
    database,
    mods: {
      all: async () => parseStatuses(JSON.stringify({ Foo: { last_indexed: '2026-01-01T00:00:00Z', ...state.status }, Other: {} }), 'ksp'),
      latest: async () => {
        state.loads++;
        if (!state.version) throw new Error('offline');
        return parseMetadata(JSON.stringify({ name: 'Foo_mod', version: state.version }));
      }
    },
    logger: { debug() {}, info() {}, warn() {}, error: () => { state.errors++; } },
    send: async (userId: string, embed: { toJSON: () => { description?: string } }) => {
      if (state.failure) throw state.failure;
      state.sent.push(`${userId} ${embed.toJSON().description}`);
    }
  };
  const watcher = new Watcher(options);
  const add = (userId: string, version: string | undefined = '1.0') => database.addWatch({ userId, game: 'ksp', modId: 'Foo', version, broken: false });
  const pass = async (hours: number) => {
    mock.timers.tick(hours * HOUR);
    await watcher.check();
  };
  return { state, database, watcher, options, add, pass };
}

test('every watcher hears once about a new version', async () => {
  const { state, watcher, add } = setup();
  add('1');
  add('2');
  await watcher.check();
  assert.deepEqual(state.sent, []);

  state.version = '1:0.5';
  state.status = { last_indexed: '2026-01-09T23:59:00Z' };
  await watcher.check();
  await watcher.check();
  assert.deepEqual(state.sent, ['1 - 🆕 **Foo\\_mod** 0.5 is available in CKAN.', '2 - 🆕 **Foo\\_mod** 0.5 is available in CKAN.']);
});

test('a version that appears later than the status is not missed, and settled ones are not loaded again', async () => {
  const { state, add, watcher, pass } = setup();
  add('1');
  await watcher.check();
  await watcher.check();
  assert.equal(state.loads, 1);

  state.status = { last_indexed: '2026-01-10T00:00:00Z' };
  await watcher.check();
  assert.equal(state.sent.length, 0);
  state.version = '2.0';
  await pass(0.5);
  assert.equal(state.sent.length, 1);
});

test('unknown and older versions are not news', async () => {
  const { state, database, watcher, add } = setup();
  add('1', '3.0');
  database.addWatch({ userId: '2', game: 'ksp', modId: 'Foo', version: undefined, broken: false });
  await watcher.check();
  assert.deepEqual(state.sent, []);
  assert.deepEqual(database.allWatches().map(({ version }) => version), ['1.0', '1.0']);

  state.version = undefined;
  state.status = { last_indexed: '2026-01-09T00:00:00Z' };
  await watcher.check();
  assert.deepEqual(database.allWatches().map(({ version }) => version), ['1.0', '1.0']);
});

test('only lasting errors are reported, and when they are solved', async () => {
  const { state, watcher, add, pass } = setup();
  add('1');
  state.status = { failed: true, last_error: 'URL timed out' };
  await watcher.check();
  await pass(10);
  assert.deepEqual(state.sent, []);

  state.status = { failed: true, last_error: 'No files found matching find="Foo" to install!' };
  await watcher.check();
  await pass(2);
  assert.deepEqual(state.sent, []);
  await pass(1);
  await pass(1);
  assert.deepEqual(state.sent, ['1 - ❌ **Foo\\_mod** can not be updated by CKAN: Files are missing from the download.']);

  state.status = { failed: true, frozen: true };
  await pass(1);
  assert.equal(state.sent.length, 1);
  state.status = {};
  await pass(1);
  assert.equal(state.sent[1], '1 - ✅ **Foo\\_mod** can be updated by CKAN again.');
});

test('a failed message is sent later, and an unreachable user is forgotten', async () => {
  const { state, database, watcher, add } = setup();
  add('1');
  state.version = '2.0';
  state.failure = new Error('offline');
  await watcher.check();
  assert.equal(state.errors, 1);

  state.failure = undefined;
  await watcher.check();
  assert.equal(state.sent.length, 1);

  state.version = '3.0';
  state.status = { last_indexed: '2026-01-09T00:00:00Z' };
  state.failure = new DiscordAPIError({ code: 50007, message: 'Cannot send messages to this user' }, 50007, 403, 'POST', '', {});
  await watcher.check();
  assert.deepEqual(database.allWatches(), []);
  assert.equal(state.errors, 1);
});

test('updates from while the bot was offline are still reported', async () => {
  const { state, options, add, watcher } = setup();
  add('1');
  await watcher.check();
  state.version = '2.0';
  await new Watcher(options).check();
  assert.equal(state.sent.length, 1);
});
