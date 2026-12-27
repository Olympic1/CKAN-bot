import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DiscordAPIError, type GuildMember } from 'discord.js';
import { loadConfig } from '../src/config.ts';
import { Welcomer, welcomeText } from '../src/welcome.ts';

const HOME = '123456789012345678';

function setup() {
  const sent: string[] = [];
  const errors: string[] = [];
  const welcomer = new Welcomer({
    config: loadConfig({ DISCORD_TOKEN: 'token', HOME_GUILD_ID: HOME }),
    logger: { debug() {}, info() {}, warn() {}, error: message => void errors.push(message) },
    interval: 0
  });
  const member = (name: string, options: { pending?: boolean; bot?: boolean; guildId?: string; error?: Error } = {}) => ({
    displayName: name,
    pending: options.pending ?? false,
    user: { bot: options.bot ?? false },
    guild: { id: options.guildId ?? HOME, channels: { cache: new Map() } },
    send: async () => {
      if (options.error) throw options.error;
      sent.push(name);
    }
  }) as unknown as GuildMember;
  return { sent, errors, welcomer, member };
}

test('people are welcomed, but not bots or members of other servers', async () => {
  const { sent, welcomer, member } = setup();
  welcomer.joined(member('Jeb'));
  welcomer.joined(member('Robot', { bot: true }));
  welcomer.joined(member('Stranger', { guildId: '876543210987654321' }));
  await welcomer.flush();
  assert.deepEqual(sent, ['Jeb']);
});

test('members who must accept the rules are welcomed once, after doing so', async () => {
  const { sent, welcomer, member } = setup();
  const pending = member('Val', { pending: true });
  const accepted = member('Val');
  welcomer.joined(pending);
  await welcomer.flush();
  assert.deepEqual(sent, []);

  welcomer.updated(pending, accepted);
  welcomer.updated(accepted, accepted);
  await welcomer.flush();
  assert.deepEqual(sent, ['Val']);
});

test('closed direct messages are normal, other failures are reported, and the next member is still welcomed', async () => {
  const { sent, errors, welcomer, member } = setup();
  welcomer.joined(member('Closed', { error: new DiscordAPIError({ code: 50007, message: '' }, 50007, 403, 'POST', '', {}) }));
  assert.deepEqual(errors, []);
  welcomer.joined(member('Broken', { error: new Error('offline') }));
  welcomer.joined(member('Bob'));
  await welcomer.flush();
  assert.deepEqual(errors, ['Could not send a welcome message.']);
  assert.deepEqual(sent, ['Bob']);
});

test('a raid does not make the bot message everyone', async () => {
  const { sent, errors, welcomer, member } = setup();
  for (let i = 0; i < 40; i++) welcomer.joined(member(`Raider ${i}`));
  await welcomer.flush();
  assert.equal(sent.length, 30);
  assert.equal(errors.length, 10);
});

test('nothing is sent anymore while shutting down', async () => {
  const { sent, welcomer, member } = setup();
  welcomer.joined(member('Late'));
  welcomer.stop();
  await welcomer.flush();
  assert.deepEqual(sent, []);
});

test('the text fits in one message and works without a support channel', () => {
  const text = welcomeText('x'.repeat(32), undefined);
  assert.ok(text.length < 2000);
  assert.match(text, /Ask on the server\./);
});
