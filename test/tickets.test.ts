import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keywords, messageToAnswer, mostSimilar, ticketForms, ticketLink } from '../src/tickets.ts';

test('answers end up in the right form', () => {
  const { url, shortened } = ticketLink(ticketForms.request, { 'mod-name': 'A & B', 'mod-license': 'MIT' });
  const { pathname, searchParams } = new URL(url);
  assert.equal(shortened, false);
  assert.equal(pathname, '/KSP-CKAN/NetKAN/issues/new');
  assert.deepEqual(Object.fromEntries(searchParams), {
    template: 'mod_request.yml', title: '[Mod]: A & B', 'mod-name': 'A & B', 'mod-license': 'MIT'
  });
});

test('links stay short enough, also with characters that take more space', () => {
  for (const character of ['x', 'é', '🚀', '\n']) {
    const { url, shortened } = ticketLink(ticketForms.bug, {
      title: character.repeat(50), 'what-happened': character.repeat(2000), reproduction: character.repeat(2000), 'ckan-version': 'v1.36.4'
    });
    assert.ok(url.length <= 2048);
    assert.equal(shortened, true);
    assert.equal(new URL(url).searchParams.get('ckan-version'), 'v1.36.4');
    assert.doesNotMatch(new URL(url).searchParams.get('what-happened') ?? '', /\uFFFD/);
  }
});

test('similar issues are found with the meaningful words only', () => {
  assert.deepEqual(keywords('CKAN crashes when I sort the mod list'), ['crashes', 'sort', 'list']);
  assert.equal(keywords('one two three four five six seven eight').length, 6);
  assert.deepEqual(keywords('?!'), []);
});

test('only issues that share enough words are similar, best first', () => {
  const issues = ['Sort by name', 'Crash while sorting', 'Crash after sorting the list', 'Crash'].map(title => ({ title }));
  const titles = (words: string[]) => mostSimilar(issues, words).map(({ title }) => title);
  assert.deepEqual(titles(['crashes', 'sorting', 'list']), ['Crash after sorting the list', 'Crash while sorting']);
  assert.deepEqual(titles(['name']), ['Sort by name']);
  assert.deepEqual(titles(['dark', 'theme']), []);
});

test('without a form on GitHub, the answers become the text of the issue', () => {
  const { pathname, searchParams } = new URL(ticketLink(ticketForms.botbug, { title: 'Broken', 'what-happened': 'Nothing\nat all' }).url);
  assert.equal(pathname, '/Olympic1/CKAN-bot/issues/new');
  assert.deepEqual(Object.fromEntries(searchParams), { title: '[Bug]: Broken', body: '### What happened?\n\nNothing\nat all' });

  const long = ticketLink(ticketForms.botfeature, { title: 'Long', suggestion: 'é'.repeat(2000), problem: 'x'.repeat(2000) });
  assert.ok(long.shortened && long.url.length <= 2048);
});

test('a message is made suitable for GitHub', () => {
  const url = 'https://discord.com/channels/1/2/3';
  assert.equal(
    messageToAnswer({ content: '<@123> and @Jeb see <#5>, ask <@&6> <:ckan:78> me@example.com', url, files: ['a.png', 'b.log'] }, 4000),
    `(someone) and @\u200BJeb see (a channel), ask (a role) :ckan: me@example.com\n\nAttachments to add: a.png, b.log\nFrom Discord: ${url}`
  );
  assert.equal(messageToAnswer({ content: '', url, files: [] }, 4000), `From Discord: ${url}`);

  const long = messageToAnswer({ content: 'x'.repeat(4000), url, files: Array<string>(10).fill('y'.repeat(200)) }, 4000);
  assert.ok(long.length <= 4000 && long.endsWith(url));
});
