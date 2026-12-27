import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';
import { createGitHubFetch } from '../src/github.ts';
import { buildQuery, parseSearch } from '../src/sources/issues.ts';

afterEach(() => mock.reset());

/** Answers requests with a token using the given response, and all others with success. */
function setup(status: number, headers: Record<string, string> = {}) {
  const tokens: (string | null)[] = [];
  mock.method(globalThis, 'fetch', async (_url: unknown, init?: RequestInit) => {
    const token = new Headers(init?.headers).get('Authorization');
    tokens.push(token);
    return token ? new Response(null, { status, headers }) : new Response();
  });

  const warnings: string[] = [];
  const githubFetch = createGitHubFetch('secret', { error: message => void warnings.push(message) });
  return { tokens, warnings, request: () => githubFetch('https://example.com', { headers: {}, signal: AbortSignal.timeout(1000) }) };
}

test('a valid token is used', async () => {
  const { tokens, warnings, request } = setup(200);
  assert.equal((await request()).status, 200);
  assert.deepEqual(tokens, ['Bearer secret']);
  assert.deepEqual(warnings, []);
});

test('a refused token is left out from then on, with one warning', async () => {
  for (const status of [401, 403]) {
    const { tokens, warnings, request } = setup(status);
    assert.equal((await request()).status, 200);
    assert.equal((await request()).status, 200);
    assert.deepEqual(tokens, ['Bearer secret', null, null]);
    assert.equal(warnings.length, 1);
    assert.doesNotMatch(warnings[0] ?? '', /secret/);
    mock.reset();
  }
});

test('reaching the limit does not disable the token', async () => {
  for (const headers of [{ 'x-ratelimit-remaining': '0' }, { 'retry-after': '60' }]) {
    const { tokens, request } = setup(403, headers);
    assert.equal((await request()).status, 403);
    assert.deepEqual(tokens, ['Bearer secret']);
    mock.reset();
  }
});

test('search text can not reach other repositories', () => {
  assert.equal(
    buildQuery({ text: ' crash  repo:other/project (#12) ' }),
    'crash repo other/project 12 repo:KSP-CKAN/CKAN repo:KSP-CKAN/NetKAN'
  );
  assert.equal(buildQuery({ text: '', repository: 'NetKAN', type: 'pr', state: 'open' }), 'repo:KSP-CKAN/NetKAN is:pr is:open');
  assert.equal(buildQuery({ text: 'crash', repository: 'CKAN-bot' }), 'crash repo:Olympic1/CKAN-bot');
});

test('every state of an issue or pull request is recognised', () => {
  const states = [
    { state: 'open' },
    { state: 'open', draft: true, pull_request: { merged_at: null } },
    { state: 'closed', pull_request: { merged_at: '2026-01-01T00:00:00Z' } },
    { state: 'closed', pull_request: { merged_at: null } },
    { state: 'closed', state_reason: 'not_planned' }
  ];
  const { issues } = parseSearch(JSON.stringify({
    total_count: 5,
    items: states.map(state => ({ repository_url: 'https://api.github.com/repos/KSP-CKAN/NetKAN', updated_at: '2026-01-01', ...state }))
  }));
  assert.deepEqual(issues.map(({ state }) => state), ['open', 'draft', 'merged', 'closed', 'not planned']);
  assert.equal(issues[0]?.repository, 'NetKAN');
});
