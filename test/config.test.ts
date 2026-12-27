import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadConfig } from '../src/config.ts';

const valid = { DISCORD_TOKEN: 'token', HOME_GUILD_ID: '123456789012345678' };

test('applies defaults and trims values', () => {
  assert.deepEqual(loadConfig({ ...valid, DISCORD_TOKEN: ' token ' }), {
    token: 'token',
    homeGuildIds: ['123456789012345678'],
    releaseChannelIds: [],
    alertChannelIds: [],
    supportChannelIds: [],
    netkanChannelId: undefined,
    netkanSummaryChannelId: undefined,
    netkanSummaryHours: 6,
    welcomeEnabled: false,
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

test('accepts several home servers, but only if all are valid', () => {
  const load = (ids: string) => loadConfig({ ...valid, HOME_GUILD_ID: ids });
  assert.deepEqual(load('123456789012345678, 876543210987654321,123456789012345678,').homeGuildIds, ['123456789012345678', '876543210987654321']);
  assert.throws(() => load('123456789012345678,ckan'), /not a valid Discord server ID/);
  assert.throws(() => load(' , '), /HOME_GUILD_ID is missing/);
});

test('the welcome message is only enabled on purpose', () => {
  assert.equal(loadConfig({ ...valid, WELCOME_ENABLED: 'True' }).welcomeEnabled, true);
  assert.throws(() => loadConfig({ ...valid, WELCOME_ENABLED: 'yes' }), /must be true or false/);
});

test('the time between summaries is a reasonable number of hours', () => {
  assert.equal(loadConfig({ ...valid, NETKAN_SUMMARY_HOURS: '12' }).netkanSummaryHours, 12);
  for (const value of ['-1', '1.5', '200', 'six']) assert.throws(() => loadConfig({ ...valid, NETKAN_SUMMARY_HOURS: value }), /NETKAN_SUMMARY_HOURS/);
});

test('the channels for NetKAN messages belong together', () => {
  assert.throws(() => loadConfig({ ...valid, NETKAN_CHANNEL_ID: '123456789012345678' }), /must be set together/);
});

test('releases, errors and support can each have several channels', () => {
  for (const [name, key] of [['RELEASE_CHANNEL_ID', 'releaseChannelIds'], ['ALERT_CHANNEL_ID', 'alertChannelIds'], ['SUPPORT_CHANNEL_ID', 'supportChannelIds']] as const) {
    assert.deepEqual(loadConfig({ ...valid, [name]: '123456789012345678, 876543210987654321' })[key], ['123456789012345678', '876543210987654321']);
    assert.throws(() => loadConfig({ ...valid, [name]: '123456789012345678,general' }), new RegExp(`${name} is not a valid`));
  }
});
