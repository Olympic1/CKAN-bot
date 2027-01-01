import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DiscordAPIError, MessageFlags, type AttachmentBuilder, type EmbedBuilder, type Interaction, type ModalBuilder } from 'discord.js';
import type { Command, Context } from '../src/commands/command.ts';
import { commands } from '../src/commands/index.ts';
import { watch as watchCommand } from '../src/commands/watch.ts';
import { loadConfig } from '../src/config.ts';
import { Database } from '../src/database.ts';
import { planDeployment } from '../src/deployment.ts';
import { faqTopics } from '../src/faq.ts';
import { handleInteraction } from '../src/interactions.ts';
import type { CatalogMod } from '../src/sources/catalog.ts';
import { parseSearch, type IssueQuery } from '../src/sources/issues.ts';
import { parseMetadata, parseStatuses, type ModMetadata, type ModStatus } from '../src/sources/mods.ts';
import { parseDevelopmentBuild, parseReleases } from '../src/sources/releases.ts';

const HOME = '123456789012345678';
const TEST_SERVER = '234567890123456789';
const SUPPORT = '345678901234567890';
const OTHER = '876543210987654321';

const mods = parseStatuses(JSON.stringify({
  MechJeb2: { failed: false, release_date: '2026-01-02T00:00:00Z', resources: { repository: 'https://github.com/MuMech/MechJeb2' } },
  Old: { failed: true, frozen: true, last_error: 'Old problem', release_date: '2020-01-01T00:00:00Z' },
  Future: { failed: false, release_date: '2999-01-01T00:00:00Z' },
  NearFutureSolar: { failed: true, release_date: '2026-01-03T00:00:00Z', last_error: 'Broken ``` zip' },
  'NearFutureSolar-Core': { failed: false, last_warnings: 'Careful' }
}), 'ksp');
const catalog: CatalogMod[] = [
  {
    id: 'MechJeb2', game: 'ksp', name: 'MechJeb 2', authors: ['Sarbian', 'r4m0n'],
    versions: [
      { version: '2.15', file: 'MechJeb2-2.15.ckan', games: { min: '1.8', max: '1.12' } },
      { version: '2.9', file: 'MechJeb2-2.9.ckan', games: { min: '1.4', max: '1.7.3' } }
    ]
  },
  { id: 'Small', game: 'ksp', name: 'Small', authors: ['sarbian'], versions: [] },
  { id: 'Big', game: 'ksp', name: 'Big_', authors: ['Sarbian Two', 'R4m0n!'], versions: [] }
];
const published = (tag: string, prerelease: boolean, date: string) => ({
  tag_name: tag, name: tag, body: 'Changes', html_url: `https://example.com/${tag}`, prerelease, draft: false, published_at: date
});
const releases = parseReleases(JSON.stringify([
  published('v1.2.0-PRE1', true, '2026-03-01T00:00:00Z'),
  published('v1.0.0', false, '2026-02-01T00:00:00Z')
]));
const found = {
  url: 'https://github.com/search',
  ...parseSearch(JSON.stringify({ total_count: 12, items: [{
    number: 5, title: '[Bug] It `crashes`', html_url: 'https://github.com/KSP-CKAN/CKAN/pull/5', state: 'closed',
    repository_url: 'https://api.github.com/repos/KSP-CKAN/CKAN', updated_at: '2026-01-01T00:00:00Z', pull_request: { merged_at: '2026-01-01T00:00:00Z' }
  }] }))
};
const development = parseDevelopmentBuild('{"version":"v1.3.0.1","changelog":"New"}');

function fakeCommand(name: string, scope: Command['scope'], execute: Command['execute'] = async () => {}): Command {
  return { data: { name, description: `Does ${name}.` }, scope, execute };
}

/** Runs a command against a minimal fake of a Discord interaction. */
async function run(commandName: string, available: readonly Command[], options: { guildId?: string; replyFails?: boolean; value?: string; values?: Record<string, string>; typing?: boolean; form?: Record<string, string>; button?: boolean; message?: { content: string; url: string; attachments: { name: string }[] }; selected?: string; mentioned?: string; tooFast?: boolean; catalogFails?: boolean; metadata?: ModMetadata; focused?: string; allMods?: ModStatus[]; subcommand?: string; admin?: boolean; userSend?: () => Promise<void>; database?: Database } = {}) {
  const sent: { method: string; payload: unknown }[] = [];
  const errors: string[] = [];
  const searched: IssueQuery[] = [];
  const files: (string | undefined)[] = [];

  const record = (method: string) => async (payload: unknown) => {
    if (options.replyFails) throw new Error('Unknown interaction');
    sent.push({ method, payload });
    interaction.replied = true;
    return { resource: { message: { createdTimestamp: 1_050 } } };
  };
  const interaction = {
    commandName,
    customId: commandName,
    fields: { getTextInputValue: (id: string) => options.form?.[id] ?? '', getStringSelectValues: () => [options.selected] },
    targetMessage: options.message,
    applicationId: '567890123456789012',
    user: { id: '678901234567890123', displayName: 'Jeb_', send: options.userSend ?? record('dm') },
    guild: { channels: { cache: new Map([[SUPPORT, {}]]) } },
    channel: { isSendable: () => true, send: record('send') },
    appPermissions: { has: () => true },
    memberPermissions: { has: () => options.admin ?? false },
    isMessageContextMenuCommand: () => options.message !== undefined,
    isCommand: () => !options.form && !options.button,
    isButton: () => options.button ?? false,
    isModalSubmit: () => options.form !== undefined,
    showModal: record('showModal'),
    guildId: options.guildId ?? HOME,
    createdTimestamp: 1_000,
    client: { ws: { ping: -1 } },
    replied: false,
    deferred: false,
    options: { getSubcommand: () => options.subcommand, getString: (name: string) => options.values ? options.values[name] ?? null : options.value ?? null, getUser: () => options.mentioned ? { id: options.mentioned } : null, getFocused: (full?: boolean) => full ? { name: options.focused ?? 'name', value: options.value ?? '' } : options.value ?? '' },
    isAutocomplete: () => options.typing ?? false,
    isChatInputCommand: () => !options.typing && !options.message && !options.form && !options.button,
    deferReply: async () => { interaction.deferred = true; },
    respond: record('respond'),
    reply: record('reply'),
    editReply: record('editReply'),
    followUp: record('followUp')
  };

  const database = options.database ?? new Database(':memory:');
  const context: Context = {
    config: loadConfig({ DISCORD_TOKEN: 'token', HOME_GUILD_ID: `${HOME},${TEST_SERVER}`, SUPPORT_CHANNEL_ID: `456789012345678901,${SUPPORT}` }),
    database,
    logger: { debug() {}, info() {}, warn() {}, error: message => void errors.push(message) },
    commands: available,
    limiter: { allow: () => !options.tooFast },
    catalog: { all: async () => { if (options.catalogFails) throw new Error('offline'); return catalog; } },
    mods: { all: async () => options.allMods ?? mods, latest: async ({ id }) => {
      if (options.catalogFails) throw new Error('offline');
      return parseMetadata(JSON.stringify({ name: `${id} name`, version: '1:2.0', author: ['Jeb', 'Bill', 'Bob'] }));
    }, details: async (_mod, file) => { files.push(file); return { metadata: options.metadata, downloads: undefined, spaceDock: undefined }; }, gameVersions: async game => game === 'ksp' ? ['1.12.5', '1.12.4', '1.8.1'] : ['0.2.2'], downloads: async () => ({ Small: 5, Big: 1000 }) },
    issues: {
      search: async query => { searched.push(query); return found; },
      countOpen: async repository => { if (repository === 'NetKAN') throw new Error('offline'); return 7; }
    },
    releases: { published: async () => releases, development: async () => development }
  };
  await handleInteraction(interaction as unknown as Interaction, context);
  if (!options.database) database.close();

  return { sent, errors, searched, files, text: JSON.stringify(sent) };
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

test('/release shows the latest stable release by default', async () => {
  const { text } = await run('release', commands);
  assert.match(text, /Release v1\.0\.0/);
  assert.doesNotMatch(text, /PRE1/);
});

test('/release accepts a version without v, and the development build', async () => {
  assert.match((await run('release', commands, { value: '1.2.0-pre1' })).text, /Prerelease/);
  assert.match((await run('release', commands, { value: 'development' })).text, /v1\.3\.0\.1/);
  assert.match((await run('release', commands, { value: '9.9' })).text, /could not find/);
});

test('/mod shows a mod picked from the list', async () => {
  const { sent, text } = await run('mod', commands, { values: { name: 'ksp:MechJeb2' } });
  assert.equal(sent[0]?.method, 'editReply');
  assert.match(text, /Working\./);
  assert.match(text, /github\.com\/MuMech/);
});

test('/mod shows errors without letting them break the layout', async () => {
  const { text } = await run('mod', commands, { values: { name: 'near future solar' } });
  assert.match(text, /Failed/);
  assert.match(text, /Broken ''' zip/);
});

test('/mod suggests names when several mods match', async () => {
  assert.match((await run('mod', commands, { values: { name: 'near future' } })).text, /Several mods match.*NearFutureSolar-Core/);
});

test('/mod explains when nothing was found', async () => {
  assert.match((await run('mod', commands, { values: { name: 'zzz' } })).text, /could not find that mod/);
  assert.match((await run('mod', commands, { values: { name: '???' } })).text, /could not find that mod/);
});

test('suggestions are sent while typing, and failures stay silent', async () => {
  const { sent } = await run('mod', commands, { value: 'near fut', typing: true });
  assert.deepEqual(sent, [{ method: 'respond', payload: [
    { name: 'NearFutureSolar', value: 'ksp:NearFutureSolar' },
    { name: 'NearFutureSolar-Core', value: 'ksp:NearFutureSolar-Core' }
  ] }]);
  assert.deepEqual((await run('mod', commands, { value: 'near', typing: true, replyFails: true })).errors, []);
});

test('/search passes the filters on and shows the results', async () => {
  const { searched, sent } = await run('search', commands, { values: { text: 'crash', type: 'pr', state: 'closed' } });
  assert.deepEqual(searched, [{ text: 'crash', repository: undefined, type: 'pr', state: 'closed' }]);

  const [embed] = (sent[0]?.payload as { embeds: EmbedBuilder[] }).embeds;
  assert.match(embed?.data.description ?? '', /🟣 \[\\\[Bug\\\] It \\`crashes\\`\]\(https.*\nCKAN #5 - merged pull request/);
  assert.match(embed?.data.footer?.text ?? '', /1 of 12/);
});

test('/stats still works when one service is down', async () => {
  const { text } = await run('stats', commands);
  assert.match(text, /v1\.0\.0/);
  assert.match(text, /1\. Big - \*\*1,000\*\*/);
  assert.match(text, /\*\*7\*\* open issues/);
  assert.match(text, /NetKAN on GitHub","value":"Not available right now/);
});

test('server-only commands work on every home server', async () => {
  let runs = 0;
  const secret = fakeCommand('secret', 'home', async () => { runs++; });
  for (const guildId of [HOME, TEST_SERVER, OTHER]) await run('secret', [secret], { guildId });
  assert.equal(runs, 2);

  assert.match((await run('help', [...commands, secret], { guildId: TEST_SERVER })).text, /secret/);
  assert.doesNotMatch((await run('help', [...commands, secret], { guildId: OTHER })).text, /secret/);
});

test('/ticket opens a valid form for every type', async () => {
  for (const type of ['bug', 'mod', 'feature', 'request', 'botbug', 'botfeature']) {
    const { sent } = await run('ticket', commands, { value: type });
    assert.equal(sent[0]?.method, 'showModal');
    // Validates the limits of Discord.
    assert.equal((sent[0]?.payload as ModalBuilder).toJSON().custom_id, `ticket:${type}`);
  }
});

test('a completed ticket gives a link to GitHub and similar issues', async () => {
  const { sent, searched } = await run('ticket:bug', commands, { form: { title: 'CKAN crashes with a bug', 'what-happened': 'It closed' } });
  assert.deepEqual(searched, [{ text: 'crashes OR bug', type: 'issue', titleOnly: true, count: 100, repository: undefined }]);

  const { embeds: [embed], files } = sent[0]?.payload as { embeds: EmbedBuilder[]; files: unknown[] };
  const url = new URL(embed?.toJSON().url ?? '');
  assert.equal(url.pathname, '/KSP-CKAN/CKAN/issues/new');
  assert.equal(url.searchParams.get('title'), '[Bug]: CKAN crashes with a bug');
  assert.equal(url.searchParams.get('what-happened'), 'It closed');
  assert.match(JSON.stringify(embed), /CKAN #5/);
  assert.deepEqual(files, []);
});

test('requesting a mod that CKAN already has is pointed out', async () => {
  assert.match((await run('ticket:request', commands, { form: { 'mod-name': 'Mech Jeb 2' } })).text, /in CKAN already.*MechJeb2/);
  assert.doesNotMatch((await run('ticket:request', commands, { form: { 'mod-name': 'New Mod' } })).text, /in CKAN already/);
});

test('long answers are attached in full', async () => {
  const { sent } = await run('ticket:bug', commands, { form: { title: 'Long', 'what-happened': 'é'.repeat(2000) } });
  const { embeds, files } = sent[0]?.payload as { embeds: EmbedBuilder[]; files: AttachmentBuilder[] };
  embeds[0]?.toJSON();
  assert.match(String(files[0]?.attachment), /é{2000}/);
});

test('forms are also limited to the home servers', async () => {
  const { text } = await run('ticket:bug', commands, { guildId: OTHER, form: { title: 'Test' } });
  assert.match(text, /only available on the CKAN server/);
});

test('/welcome button posts a button, and clicking it shows the text privately', async () => {
  const { sent } = await run('welcome', commands, { subcommand: 'button' });
  assert.equal(sent[0]?.method, 'send');
  const customId = /"custom_id":"([^"]+)"/.exec(JSON.stringify(sent[0]?.payload))?.[1] ?? '';

  const clicked = await run(customId, commands, { button: true });
  assert.equal(clicked.sent[0]?.method, 'reply');
  const { content, flags } = clicked.sent[0]?.payload as { content: string; flags: number };
  assert.equal(flags, MessageFlags.Ephemeral);
  assert.ok(content.includes('Discord, Jeb\\_!'));
  assert.ok(content.includes(`<#${SUPPORT}>`));
});

test('/welcome preview sends a direct message, or explains why that failed', async () => {
  const { sent } = await run('welcome', commands, { subcommand: 'preview' });
  assert.deepEqual(sent.map(({ method }) => method), ['dm', 'editReply']);

  const closed = await run('welcome', commands, {
    subcommand: 'preview',
    userSend: async () => { throw new DiscordAPIError({ code: 50007, message: 'Cannot send messages to this user' }, 50007, 403, 'POST', '', {}); }
  });
  assert.match(closed.text, /Allow direct messages/);
  assert.deepEqual(closed.errors, []);
});

test('/help only lists management commands for people who can use them', async () => {
  assert.doesNotMatch((await run('help', commands)).text, /\/welcome/);
  assert.match((await run('help', commands, { admin: true })).text, /\/welcome/);
});

test('tickets about the bot only look at its own repository', async () => {
  const { searched, text } = await run('ticket:botbug', commands, { form: { title: 'Wrong version shown', 'what-happened': 'Old' } });
  assert.equal(searched[0]?.repository, 'CKAN-bot');
  assert.match(text, /github\.com\/Olympic1\/CKAN-bot\/issues\/new/);
});

test('/invite only asks for the commands, not for access to the server', async () => {
  const { sent } = await run('invite', commands, { guildId: OTHER });
  const { searchParams } = new URL((sent[0]?.payload as { embeds: EmbedBuilder[] }).embeds[0]?.toJSON().url ?? '');
  assert.deepEqual(Object.fromEntries(searchParams), { client_id: '567890123456789012', scope: 'applications.commands' });
});

test('someone who goes too fast has to wait, but never loses a completed form', async () => {
  const { sent, text } = await run('stats', commands, { tooFast: true });
  assert.equal(sent.length, 1);
  assert.match(text, /too fast/);
  assert.match((await run('ticket:bug', commands, { tooFast: true, form: { title: 'Test' } })).text, /open your ticket/);
});

test('/faq answers every topic, and only mentions the chosen user', async () => {
  for (const topic of Object.keys(faqTopics)) {
    const { sent, errors } = await run('faq', commands, { values: { topic } });
    assert.deepEqual(errors, []);
    const payload = sent[0]?.payload as { embeds: EmbedBuilder[]; content?: string };
    // Validates the limits of Discord.
    assert.ok(payload.embeds[0]?.toJSON().description);
    assert.equal(payload.content, undefined);
  }

  const { sent } = await run('faq', commands, { values: { topic: 'log' }, mentioned: OTHER });
  const { content, allowedMentions } = sent[0]?.payload as { content: string; allowedMentions: unknown };
  assert.equal(content, `<@${OTHER}>`);
  assert.deepEqual(allowedMentions, { users: [OTHER] });
});

test('a message can be turned into a ticket', async () => {
  const message = { content: 'It crashes', url: 'https://discord.com/channels/1/2/3', attachments: [{ name: 'log.txt' }] };
  const opened = await run('Create ticket', commands, { message });
  assert.equal(opened.sent[0]?.method, 'showModal');
  const modal = (opened.sent[0]?.payload as ModalBuilder).toJSON();
  assert.match(JSON.stringify(modal), /It crashes.*log\.txt.*channels\/1\/2\/3/);

  for (const [selected, path, field] of [['bug', '/KSP-CKAN/CKAN/', 'what-happened'], ['mod', '/KSP-CKAN/NetKAN/', 'what-happened'], ['feature', '/KSP-CKAN/CKAN/', 'suggestion']] as const) {
    const { sent } = await run(modal.custom_id, commands, { selected, form: { title: 'Crash', text: 'It crashes' } });
    const embed = (sent[0]?.payload as { embeds: EmbedBuilder[] }).embeds[0]?.toJSON();
    const url = new URL(embed?.url ?? '');
    assert.equal(url.pathname, `${path}issues/new`);
    assert.equal(url.searchParams.get(field), 'It crashes');
    assert.match(embed?.description ?? '', /other fields/);
  }

  const bot = await run(modal.custom_id, commands, { selected: 'botbug', form: { title: 'Crash', text: 'It crashes' } });
  assert.match(bot.text, /CKAN-bot\/issues\/new/);
  assert.match((await run('Create ticket', commands, { message, guildId: OTHER })).text, /only available on the CKAN server/);
});

test('/help explains where to find the ticket command for messages', async () => {
  const { text } = await run('help', commands);
  assert.match(text, /Right-click a message/);
  assert.doesNotMatch(text, /\*\*\/Create ticket/);
});

const description = (sent: { payload: unknown }[]) => (sent[0]?.payload as { embeds: EmbedBuilder[] }).embeds[0]?.toJSON().description ?? '';

test('/updates lists the newest releases first, also without metadata', async () => {
  const text = description((await run('updates', commands)).sent);
  assert.match(text, /\*\*NearFutureSolar name\*\* by Jeb and 2 more - <t:\d+:R> ❌ not available in CKAN yet\n- \*\*MechJeb2 name\*\* 2\.0 by Jeb and 2 more - <t:\d+:R>\n.*Old/);
  assert.doesNotMatch(text, /Future\*\*/);

  assert.match(description((await run('updates', commands, { catalogFails: true })).sent), /\*\*MechJeb2\*\* - <t:/);
});

test('/broken explains current errors, but not those of frozen mods', async () => {
  const { sent, text } = await run('broken', commands);
  assert.match(text, /can not update: 1/);
  assert.match(description(sent), /NearFutureSolar.*Broken ''' zip/);
  assert.doesNotMatch(text, /Old problem/);

  assert.match((await run('broken', commands, { allMods: mods.filter(({ failed }) => !failed) })).text, /No broken mods/);
});

test('/author shows the mods of one author, most downloaded first', async () => {
  const exact = description((await run('author', commands, { value: 'SARBIAN' })).sent);
  assert.match(exact, /\*\*2\*\* mods.*\*\*5\*\* downloads/);
  assert.match(exact, /Small.*5 downloads\n- \*\*MechJeb 2\*\* 2\.15/);

  assert.match((await run('author', commands, { value: 'Sarbian' })).text, /Similar names: Sarbian Two/);
  assert.match((await run('author', commands, { value: 'sarb' })).text, /Did you mean \*\*Sarbian\*\*, \*\*Sarbian Two\*\*/);
  assert.match(description((await run('author', commands, { value: 'r4m0n' })).sent), /Big\\_.*1,000 downloads/);
  assert.match((await run('author', commands, { value: '?!' })).text, /could not find an author/);

  const { sent } = await run('author', commands, { typing: true, value: 'r4' });
  assert.deepEqual(sent[0]?.payload, [{ name: 'r4m0n (2 mods)', value: 'r4m0n' }]);
});

test('/mod finds the newest version for a game version', async () => {
  const search = (ksp: string, name = 'MechJeb2') => run('mod', commands, { values: { name, ksp } });

  const newest = await search('1.12.5');
  assert.deepEqual(newest.files, ['MechJeb2-2.15.ckan']);
  assert.match(newest.text, /Version 2\.15 is marked as compatible with KSP 1\.12\.5\.\*\*/);

  const older = await search('v1.7');
  assert.deepEqual(older.files, ['MechJeb2-2.9.ckan']);
  assert.match(older.text, /Version 2\.9 is .*The latest version, 2\.15, is not/);
  assert.doesNotMatch(older.text, /"Released"/);

  const none = await search('1.3.1');
  assert.deepEqual(none.files, [undefined]);
  assert.match(none.text, /No version is marked as compatible with KSP 1\.3\.1/);

  assert.match((await search('newest')).text, /not a valid game version/);
});

test('/mod shows what a mod needs, without cutting names', async () => {
  const metadata = parseMetadata(JSON.stringify({
    name: 'Mod', version: '1',
    depends: [{ name: 'ModuleManager' }, { any_of: [{ name: 'FAR', min_version: '1.0' }, { name: 'NEAR' }] }],
    conflicts: Array.from({ length: 100 }, (_, index) => ({ name: `Conflicting${index}` }))
  }));
  const { sent } = await run('mod', commands, { values: { name: 'MechJeb2' }, metadata });
  const fields = (sent[0]?.payload as { embeds: EmbedBuilder[] }).embeds[0]?.toJSON().fields ?? [];
  const field = (name: string) => fields.find(other => other.name === name)?.value;
  assert.equal(field('Needs'), 'ModuleManager, FAR 1.0 or later or NEAR');
  assert.equal(field('Recommends'), undefined);
  assert.match(field('Conflicts with') ?? '', /^Conflicting0, .*Conflicting\d+ and \d+ more$/);
});

test('/mod suggests versions of the right game', async () => {
  const suggest = async (value: string, name: string) =>
    ((await run('mod', commands, { typing: true, focused: 'ksp', value, values: { name } })).sent[0]?.payload as { value: string }[]).map(choice => choice.value);
  assert.deepEqual(await suggest('1.12', 'ksp:MechJeb2'), ['1.12.5', '1.12.4']);
  assert.deepEqual(await suggest('', 'ksp2:Mod'), ['0.2.2']);
});

test('/author marks mods with problems, also those that do not fit in the list', async () => {
  const statuses = parseStatuses(JSON.stringify({ MechJeb2: { failed: true }, Small: { failed: true, frozen: true } }), 'ksp');
  const text = description((await run('author', commands, { value: 'Sarbian', allMods: statuses })).sent);
  assert.match(text, /\*\*Small\*\* 🧊/);
  assert.match(text, /\*\*MechJeb 2\*\* ❌ 2\.15/);
  assert.match(text, /❌ CKAN can not update: MechJeb 2\. .*\n🧊 .*: 1 mod\./);

  assert.doesNotMatch(description((await run('author', commands, { value: 'Sarbian' })).sent), /❌|🧊/);
});

test('/watch adds, lists and removes mods', async () => {
  const database = new Database(':memory:');
  const watch = (subcommand: string, value?: string, more: object = {}) => run('watch', [watchCommand], { subcommand, database, ...value !== undefined && { value }, ...more });
  const user = '678901234567890123';

  const { sent, text } = await watch('add', 'ksp:MechJeb2');
  assert.deepEqual(sent.map(({ method }) => method), ['dm', 'editReply']);
  assert.match(text, /You now watch \*\*MechJeb2\*\*/);
  assert.deepEqual(database.watches(user), [{ userId: user, game: 'ksp', modId: 'MechJeb2', version: '1:2.0', broken: false }]);

  assert.match((await watch('add', 'mechjeb2')).text, /already watch/);
  const second = await watch('add', 'NearFutureSolar', { catalogFails: true });
  assert.deepEqual(second.sent.map(({ method }) => method), ['editReply']);
  assert.match(second.text, /can not update it right now/);
  assert.match((await watch('add', 'zzz')).text, /could not find/);
  assert.match((await watch('list')).text, /2 of at most 25.*MechJeb2.*NearFutureSolar/);
  assert.deepEqual((await watch('remove', 'near', { typing: true })).sent[0]?.payload, [{ name: 'NearFutureSolar', value: 'ksp:NearFutureSolar' }]);

  assert.match((await watch('remove', 'mechjeb2')).text, /no longer watch \*\*MechJeb2/);
  assert.match((await watch('remove', 'MechJeb2')).text, /don't watch that mod/);
  await watch('clear');
  assert.deepEqual(database.allWatches(), []);

  for (let i = 0; i < 25; i++) database.addWatch({ userId: user, game: 'ksp', modId: `Mod${i}`, version: undefined, broken: false });
  assert.match((await watch('add', 'MechJeb2')).text, /at most 25/);
  database.close();
});

test('/watch stores nothing if the user can not be reached, or on other servers', async () => {
  const database = new Database(':memory:');
  const refused = new DiscordAPIError({ code: 50007, message: 'Cannot send messages to this user' }, 50007, 403, 'POST', '', {});
  const { text } = await run('watch', [watchCommand], { subcommand: 'add', value: 'MechJeb2', database, userSend: async () => { throw refused; } });
  assert.match(text, /could not send you a direct message/);

  assert.match((await run('watch', [watchCommand], { subcommand: 'add', value: 'MechJeb2', database, guildId: OTHER })).text, /only available on the CKAN server/);
  assert.deepEqual(database.allWatches(), []);
  database.close();
});
