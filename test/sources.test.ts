import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';
import { codeBlock, link, shortenChangelog } from '../src/format.ts';
import { CachedResource } from '../src/http.ts';
import { compareVersions, latestFile, parseMetadata, parseStatuses, searchMods } from '../src/sources/mods.ts';
import { parseReleases } from '../src/sources/releases.ts';

afterEach(() => mock.reset());

const resource = (maxAge: number) => new CachedResource({ url: 'https://example.com', maxAge, parse: body => body });

test('simultaneous requests are shared and the result is cached', async () => {
  const fetch = mock.method(globalThis, 'fetch', async () => new Response('value'));
  const cached = resource(60_000);

  assert.deepEqual(await Promise.all([cached.get(), cached.get()]), ['value', 'value']);
  await cached.get();
  assert.equal(fetch.mock.callCount(), 1);
});

test('an unchanged file is not downloaded again', async () => {
  const fetch = mock.method(globalThis, 'fetch', async (_url: unknown, init?: RequestInit) =>
    new Headers(init?.headers).get('If-None-Match') === '"1"'
      ? new Response(null, { status: 304 })
      : new Response('value', { headers: { etag: '"1"' } }));
  const cached = resource(0);

  await cached.get();
  assert.equal(await cached.get(), 'value');
  assert.equal(fetch.mock.callCount(), 2);
});

test('an outage serves the old value, or fails if there is none', async () => {
  let online = false;
  mock.method(globalThis, 'fetch', async () => new Response('value', { status: online ? 200 : 503 }));
  const cached = resource(0);

  await assert.rejects(cached.get(), /503/);
  online = true;
  await cached.get();
  online = false;
  assert.equal(await cached.get(), 'value');
});

test('versions are compared like CKAN does', () => {
  const ordered = ['1.0', '1.0-beta', '1.2', '1.10', '1.10.1', 'v0.1', '1-0.5', '2-0.1'];
  assert.deepEqual([...ordered].reverse().sort(compareVersions), ordered);
});

test('the newest metadata file ignores other files', () => {
  assert.equal(latestFile(['Mod-2.9.ckan', 'Mod-2.15.ckan', 'Mod-3.0.txt', 'Module-9.ckan'], 'Mod'), 'Mod-2.15.ckan');
  assert.equal(latestFile([], 'Mod'), undefined);
});

test('metadata supports both notations for authors and game versions', () => {
  const parse = (value: object) => parseMetadata(JSON.stringify({ name: 'Mod', version: '1', ...value }));
  assert.deepEqual(parse({ author: 'A', ksp_version: '1.12' }).authors, ['A']);
  assert.deepEqual(parse({ author: ['A', 'B'] }).authors, ['A', 'B']);
  assert.equal(parse({}).gameVersion, 'any');
  assert.equal(parse({ ksp_version_min: '1.8', ksp_version_max: '1.12' }).gameVersion, '1.8 to 1.12');
  assert.equal(parse({ ksp_version_min: '1.8' }).gameVersion, '1.8 or later');
});

test('statuses tolerate missing values', () => {
  const [mod] = parseStatuses('{"Mod":{"last_error":"","last_checked":null,"last_inflated":"nonsense"}}', 'ksp2');
  assert.equal(mod?.error, undefined);
  assert.equal(mod?.checkedAt, undefined);
  assert.deepEqual(mod?.resources, {});
});

test('searching ignores case and spaces, exact matches first', () => {
  const mods = parseStatuses('{"FooBarExtended":{},"MyFooBar":{},"FooBar":{}}', 'ksp');
  assert.deepEqual(searchMods(mods, 'foo bar').map(({ id }) => id), ['FooBar', 'FooBarExtended', 'MyFooBar']);
});

test('drafts are ignored and releases are sorted by date', () => {
  const release = (tag_name: string, published_at: string | null, draft = false) => ({ tag_name, published_at, draft, prerelease: false });
  const parsed = parseReleases(JSON.stringify([release('old', '2020-01-01'), release('draft', null, true), release('new', '2021-01-01')]));
  assert.deepEqual(parsed.map(({ version }) => version), ['new', 'old']);
});

test('changelogs lose images and are cut at a whole line', () => {
  assert.deepEqual(shortenChangelog('![logo](x.png)\r\n\r\n---\r\n\r\n## Changes\r\n- One', 100), { text: '## Changes\n- One', shortened: false });
  assert.deepEqual(shortenChangelog('- One\n- Two\n\n### Fixes\n\n- Three is long', 25), { text: '- One\n- Two', shortened: true });
});

test('links only accept web addresses and keep their brackets', () => {
  assert.equal(link('Site', 'javascript:alert(1)'), undefined);
  assert.equal(link('Site', 'not a url'), undefined);
  assert.equal(link('Site', 'https://example.com/a (b)'), '[Site](https://example.com/a%20%28b%29)');
});

test('code blocks never exceed the limit', () => {
  assert.equal(codeBlock('x'.repeat(2000), 1000).length, 1000);
});
