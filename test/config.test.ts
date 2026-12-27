import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadConfig } from '../src/config.ts';

const valid = { DISCORD_TOKEN: 'token', HOME_GUILD_ID: '123456789012345678' };

test('applies defaults and trims values', () => {
  assert.deepEqual(loadConfig({ ...valid, DISCORD_TOKEN: ' token ' }), {
    token: 'token',
    homeGuildId: '123456789012345678',
    releaseChannelId: undefined,
    alertChannelId: undefined,
    releaseEmoji: undefined,
    githubToken: undefined,
    databasePath: 'data/ckan-bot.db',
    logLevel: 'info'
  });
});

test('reports all problems at once', () => {
  assert.throws(() => loadConfig({ LOG_LEVEL: 'loud' }), (error: Error) =>
    ['DISCORD_TOKEN', 'HOME_GUILD_ID', 'LOG_LEVEL'].every(name => error.message.includes(name)));
});

test('rejects an invalid server ID without leaking the token', () => {
  assert.throws(() => loadConfig({ DISCORD_TOKEN: 'secret-value', HOME_GUILD_ID: 'ckan' }), (error: Error) =>
    error.message.includes('not a valid Discord server ID') && !error.message.includes('secret-value'));
});
