import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Database } from '../src/database.ts';
import { announceNewReleases, prepareProgress } from '../src/release-announcer.ts';
import { releaseMessage } from '../src/release-message.ts';
import type { Release } from '../src/sources/releases.ts';

const release = (version: string, day: number, kind: Release['kind'] = 'stable'): Release =>
  ({ kind, version, name: undefined, changelog: '', url: 'https://example.com', publishedAt: new Date(Date.UTC(2026, 0, day)), downloads: 0 });
const build = (version: string): Release => ({ ...release(version, 1, 'development'), publishedAt: undefined });

function setup() {
  const state = {
    published: [release('v1', 1)],
    development: build('dev1'),
    sent: [] as string[],
    errors: 0,
    sending: true,
    channels: ['main'],
    broken: '',
    githubOnline: true
  };
  const database = new Database(':memory:');
  const check = async () => {
    state.sent = [];
    await announceNewReleases({
      database,
      logger: { debug() {}, info() {}, warn() {}, error: () => { state.errors++; } },
      releases: {
        published: async () => {
          if (!state.githubOnline) throw new Error('offline');
          return state.published;
        },
        development: async () => state.development
      },
      emoji: undefined,
      channels: state.channels.map(id => ({
        id,
        label: `#${id}`,
        send: async message => {
          if (!state.sending || state.broken === id) throw new Error('Missing access');
          state.sent.push(`${id === 'main' ? '' : `${id}: `}${message.content?.split('\n')[0] ?? 'development build'}`);
        }
      }))
    });
    return state.sent;
  };
  return { state, check, database };
}

test('the first check announces nothing', async () => {
  const { check } = setup();
  assert.deepEqual(await check(), []);
  assert.deepEqual(await check(), []);
});

test('new versions of every kind are announced once, oldest first', async () => {
  const { state, check } = setup();
  await check();

  state.published = [release('v3', 3), release('v2-PRE', 2, 'prerelease'), release('v1', 1)];
  state.development = build('dev2');
  assert.deepEqual(await check(), ['**Prerelease v2-PRE**', '**Release v3**', 'development build']);
  assert.deepEqual(await check(), []);
});

test('a failed message is retried', async () => {
  const { state, check } = setup();
  await check();

  state.published = [release('v2', 2), release('v1', 1)];
  state.sending = false;
  await check();
  assert.equal(state.errors, 1);

  state.sending = true;
  assert.deepEqual(await check(), ['**Release v2**']);
});

test('development builds are still announced while GitHub is down', async () => {
  const { state, check } = setup();
  await check();

  state.githubOnline = false;
  state.development = build('dev2');
  assert.deepEqual(await check(), ['development build']);
});

test('a release links to GitHub, with an optional emoji', () => {
  const emoji = '<:ckan:123456789012345678>';
  assert.deepEqual(releaseMessage(release('v1', 1), emoji), {
    content: `${emoji} **Release v1**\n\nSee changelog here:\n\nhttps://example.com`
  });
});

test('every channel has its own progress', async () => {
  const { state, check } = setup();
  state.channels = ['main', 'test'];
  await check();

  state.published = [release('v2', 2), release('v1', 1)];
  state.broken = 'main';
  assert.deepEqual(await check(), ['test: **Release v2**']);
  assert.equal(state.errors, 1);

  state.broken = '';
  assert.deepEqual(await check(), ['**Release v2**']);

  // A new channel does not receive what was announced before.
  state.channels.push('new');
  assert.deepEqual(await check(), []);
});

test('progress of the previous version is kept, and that of removed channels is not', async () => {
  const { state, check, database } = setup();
  database.setState('announced:release-date', '2026-01-01T00:00:00.000Z');
  database.setState('announced:development-version', 'dev1');
  prepareProgress(database, ['main']);

  state.published = [release('v2', 2), release('v1', 1)];
  assert.deepEqual(await check(), ['**Release v2**']);

  prepareProgress(database, ['test']);
  assert.deepEqual(database.stateKeys('announced:'), []);
});
