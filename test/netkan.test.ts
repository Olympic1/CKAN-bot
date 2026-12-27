import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';
import { joinParts, NetkanDigest } from '../src/netkan-digest.ts';
import { netkanEmbeds, parseNetkanMessage } from '../src/netkan-messages.ts';
import type { ModStatus } from '../src/sources/mods.ts';

afterEach(() => mock.timers.reset());

test('an error is explained, with the useful part of the text', () => {
  const [notice, ...rest] = parseNetkanMessage('New inflation error for Foo: Bad metadata detected for module Foo v1: No files found matching find="Foo" to install!');
  assert.equal(rest.length, 0);
  assert.equal(notice?.level, 'error');
  assert.equal(notice?.mod, 'Foo');
  assert.equal(notice?.title, 'Files are missing from the download');
  assert.equal(notice?.detail, 'find="Foo"');
});

test('every line of a warning is a separate problem, without the code block', () => {
  const notices = parseNetkanMessage('```New inflation warnings for Foo: Repo is archived, consider freezing\nSomething new```');
  assert.deepEqual(notices.map(({ level, title, detail }) => [level, title, detail]), [
    ['warning', 'Repository is archived', ''],
    ['warning', 'Other warnings', 'Something new']
  ]);
});

test('temporary failures are recognised before other causes', () => {
  const title = (text: string) => parseNetkanMessage(`New inflation error for Foo: ${text}`)[0]?.title;
  assert.equal(title('Error fetching remote version file x: The remote server returned an error: (503) .'), 'Website could not be reached');
  assert.equal(title('The remote server returned an error: (404) Not Found.'), 'Page or file not found');
});

test('stack traces are left out', () => {
  const [mod] = parseNetkanMessage('```New inflation error for Foo: Broken\n   at CKAN.Net.Download()\n--- End of trace ---```');
  assert.equal(mod?.detail, 'Broken');
  const [bot] = parseNetkanMessage('```Uncaught exception:\nTraceback (most recent call last):\n  File "x.py"\nValueError: bad```');
  assert.equal(bot?.mod, undefined);
  assert.equal(bot?.detail, 'Uncaught exception: ValueError: bad');
});

test('SpaceDock events list every mod, and download statistics are ignored', () => {
  assert.deepEqual(parseNetkanMessage('A SpaceDock mod has been deleted, affected netkans: Foo, Bar').map(({ mod }) => mod), ['Foo', 'Bar']);
  assert.equal(parseNetkanMessage('A SpaceDock mod has been unlocked again, affected netkans: Foo')[0]?.level, 'info');
  assert.deepEqual(parseNetkanMessage('```Top 5 downloads for ksp all-time:\nFoo```'), []);
  assert.deepEqual(parseNetkanMessage(''), []);
});

test('the same problems are grouped, errors first, with links for known mods', () => {
  const notices = ['warnings for A: Repo is archived', 'error for B: Odd', 'warnings for C_1: Repo is archived', 'warnings for A: Repo is archived']
    .flatMap(text => parseNetkanMessage(`New inflation ${text}`));
  const [embed, ...rest] = netkanEmbeds(notices, new Map([['A', 'ksp'], ['B', 'ksp2']]), 'https://example.com');
  const { title, description = '' } = embed!.toJSON();
  assert.equal(rest.length, 0);
  assert.equal(title, 'NetKAN: 1 with errors, 2 with warnings');
  assert.ok(description.indexOf('Other errors') < description.indexOf('Repository is archived'));
  assert.equal(description.match(/Repository is archived/g)?.length, 1);
  assert.equal(description.match(/\[A\]\(https:\/\/github.com\/KSP-CKAN\/NetKAN\/blob\/master\/NetKAN\/A.netkan\)/g)?.length, 1);
  assert.match(description, /KSP2-NetKAN/);
  assert.match(description, /- C\\_1/);
});

test('large summaries are divided over valid messages', () => {
  const notices = Array.from({ length: 200 }, (_, i) => parseNetkanMessage(`New inflation ${i % 2 ? 'error' : 'warnings'} for Mod${i}: ${'(404) '.repeat(i % 3)}${'x'.repeat(500)}`)).flat();
  const embeds = netkanEmbeds(notices, new Map(notices.map(({ mod }) => [mod!, 'ksp'])), undefined);
  for (const embed of embeds) assert.ok((embed.toJSON().description?.length ?? 0) <= 4000);
  assert.match(JSON.stringify(embeds), /and \d+ more/);
});

test('long texts that were cut into pieces are joined', () => {
  const full = `\`\`\`New inflation warnings for Foo: ${'x'.repeat(1962)}`;
  const start = `${full.slice(0, 1997)}\`\`\``;
  assert.deepEqual(joinParts([start, '```rest```', 'New inflation error for Bar: y']), [`${start.slice(0, -3)}rest\`\`\``, 'New inflation error for Bar: y']);
  assert.equal(joinParts([start, 'New inflation error for Bar: y']).length, 2);
});

function setup(options: { lastSentAt?: number } = {}) {
  mock.timers.enable({ apis: ['Date', 'setTimeout'] });
  const state = { sent: 0, saved: [] as string[], errors: 0, online: true };
  const digest = new NetkanDigest({
    interval: 6 * 60 * 60_000,
    ...options,
    mods: { all: async () => [] as ModStatus[] },
    logger: { debug() {}, info() {}, warn() {}, error: () => { state.errors++; } },
    send: async () => {
      if (!state.online) throw new Error('offline');
      state.sent++;
    },
    save: id => void state.saved.push(id)
  });
  const add = (id: number) => digest.add({ id: String(id), content: `New inflation error for Mod${id}: x`, url: 'https://example.com' });
  const pass = async (minutes: number) => {
    mock.timers.tick(minutes * 60_000);
    await new Promise(resolve => setImmediate(resolve));
  };
  return { state, digest, add, pass };
}

test('messages are summarized together once it is quiet', async () => {
  const { state, add, pass } = setup();
  add(100);
  await pass(1);
  add(99);
  await pass(1);
  assert.equal(state.sent, 0);
  await pass(1);
  assert.equal(state.sent, 1);
  assert.deepEqual(state.saved, ['100']);
});

test('a constant stream of messages does not postpone the summary forever', async () => {
  const { state, add, pass } = setup();
  for (let i = 1; i <= 16; i++) {
    add(i);
    await pass(1);
  }
  assert.equal(state.sent, 1);
});

test('a failed summary is kept and sent later', async () => {
  const { state, add, pass } = setup();
  state.online = false;
  add(1);
  await pass(2);
  assert.equal(state.errors, 1);
  assert.deepEqual(state.saved, []);

  state.online = true;
  await pass(5);
  assert.equal(state.sent, 1);
  assert.deepEqual(state.saved, ['1']);
});

test('nothing is sent after stopping', async () => {
  const { state, digest, add, pass } = setup();
  add(1);
  digest.stop();
  add(2);
  await pass(20);
  assert.equal(state.sent, 0);
  assert.deepEqual(state.saved, []);
});

test('there are hours between two summaries', async () => {
  const { state, add, pass } = setup();
  add(1);
  await pass(2);
  assert.equal(state.sent, 1);

  for (let i = 2; i <= 19; i++) {
    await pass(20);
    if (i < 19) add(i);
  }
  assert.equal(state.sent, 2);
  assert.deepEqual(state.saved, ['1', '18']);
});

test('a restart does not cause an extra summary', async () => {
  mock.timers.enable({ apis: ['Date', 'setTimeout'] });
  const lastSentAt = Date.now() - 5 * 60 * 60_000;
  mock.timers.reset();
  const { state, add, pass } = setup({ lastSentAt });
  add(1);
  await pass(59);
  assert.equal(state.sent, 0);
  await pass(1);
  assert.equal(state.sent, 1);
});

test('repeated messages are counted, and a busy NetKAN bot is not an error', () => {
  const notices = [
    'Run skipped for ksp: cpu credit 197 below target 200', 'Run skipped for ksp: cpu credit 190 below target 200',
    'Run skipped for ksp: 470 messages in queue exceeds 20', 'New inflation error for Foo: Something', 'New inflation error for Foo: Something'
  ].flatMap(parseNetkanMessage);
  const { title, description = '' } = netkanEmbeds(notices, new Map(), undefined)[0]!.toJSON();
  assert.equal(title, 'NetKAN: 1 with errors');
  assert.match(description, /Foo: `Something` \(2 times\)[^]*too busy[^]*`ksp: cpu credit too low` \(2 times\)\n- `ksp: too many messages in queue`$/);
});
