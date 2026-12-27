import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Database } from '../src/database.ts';
import { announceNewReleases } from '../src/release-announcer.ts';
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
      send: async message => {
        if (!state.sending) throw new Error('Missing access');
        state.sent.push(message.content?.split('\n')[0] ?? 'development build');
      }
    });
    return state.sent;
  };
  return { state, check };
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
