import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keywords, mostSimilar, ticketForms, ticketLink } from '../src/tickets.ts';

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
