import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Interaction } from 'discord.js';
import type { Command, Context } from '../src/commands/command.ts';
import { commands } from '../src/commands/index.ts';
import { loadConfig } from '../src/config.ts';
import { Database } from '../src/database.ts';
import { planDeployment } from '../src/deployment.ts';
import { handleInteraction } from '../src/interactions.ts';

const HOME = '123456789012345678';
const OTHER = '876543210987654321';

function fakeCommand(name: string, scope: Command['scope'], execute: Command['execute'] = async () => {}): Command {
  return { data: { name, description: `Does ${name}.` }, scope, execute };
}

/** Runs a command against a minimal fake of a Discord interaction. */
async function run(commandName: string, available: readonly Command[], options: { guildId?: string; replyFails?: boolean } = {}) {
  const sent: { method: string; payload: unknown }[] = [];
  const errors: string[] = [];

  const record = (method: string) => async (payload: unknown) => {
    if (options.replyFails) throw new Error('Unknown interaction');
    sent.push({ method, payload });
    interaction.replied = true;
    return { resource: { message: { createdTimestamp: 1_050 } } };
  };
  const interaction = {
    commandName,
    guildId: options.guildId ?? HOME,
    createdTimestamp: 1_000,
    client: { ws: { ping: -1 } },
    replied: false,
    deferred: false,
    isChatInputCommand: () => true,
    reply: record('reply'),
    editReply: record('editReply'),
    followUp: record('followUp')
  };

  const database = new Database(':memory:');
  const context: Context = {
    config: loadConfig({ DISCORD_TOKEN: 'token', HOME_GUILD_ID: HOME }),
    database,
    logger: { debug() {}, info() {}, warn() {}, error: message => void errors.push(message) },
    commands: available
  };
  await handleInteraction(interaction as unknown as Interaction, context);
  database.close();

  return { sent, errors, text: JSON.stringify(sent) };
}

test('command names are unique', () => {
  const names = commands.map(({ data }) => data.name);
  assert.equal(new Set(names).size, names.length);
});

test('/ping reports the latency', async () => {
  const { sent } = await run('ping', commands);
  assert.deepEqual(sent.at(-1), { method: 'editReply', payload: 'Pong! Response: 50 ms, gateway: not measured yet.' });
});

test('/help hides home commands on other servers', async () => {
  const available = [...commands, fakeCommand('secret', 'home')];
  assert.match((await run('help', available)).text, /\/secret/);

  const elsewhere = await run('help', available, { guildId: OTHER });
  assert.match(elsewhere.text, /\/ping/);
  assert.doesNotMatch(elsewhere.text, /\/secret/);
});

test('home commands do not run on other servers', async () => {
  let ran = false;
  const secret = fakeCommand('secret', 'home', async () => { ran = true; });

  const { text } = await run('secret', [secret], { guildId: OTHER });
  assert.equal(ran, false);
  assert.match(text, /only available on the CKAN server/);
});

test('unknown commands get an answer', async () => {
  assert.match((await run('gone', commands)).text, /no longer exists/);
});

test('a failing command is logged and reported without details', async () => {
  const broken = fakeCommand('broken', 'everywhere', async () => { throw new Error('internal detail'); });

  const { sent, errors, text } = await run('broken', [broken]);
  assert.equal(sent[0]?.method, 'reply');
  assert.equal(errors.length, 1);
  assert.doesNotMatch(text, /internal detail/);
});

test('a command failing after its reply uses a follow-up', async () => {
  const broken = fakeCommand('broken', 'everywhere', async interaction => {
    await interaction.reply('Working...');
    throw new Error('late failure');
  });
  assert.deepEqual((await run('broken', [broken])).sent.map(({ method }) => method), ['reply', 'followUp']);
});

test('a failing error reply does not throw', async () => {
  const broken = fakeCommand('broken', 'everywhere', async () => { throw new Error('failure'); });
  assert.equal((await run('broken', [broken], { replyFails: true })).errors.length, 2);
});

test('deployment keeps everything on the home server until published', () => {
  const available = [fakeCommand('public', 'everywhere'), fakeCommand('secret', 'home')];
  const names = (data: Command['data'][] | undefined) => data?.map(({ name }) => name);

  const local = planDeployment(available, false);
  assert.equal(local.global, undefined);
  assert.deepEqual(names(local.home), ['public', 'secret']);

  const published = planDeployment(available, true);
  assert.deepEqual(names(published.global), ['public']);
  assert.deepEqual(names(published.home), ['secret']);
});
