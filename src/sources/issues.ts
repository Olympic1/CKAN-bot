import { ResourceCache, type Fetch } from '../http.ts';

export const REPOSITORIES = ['CKAN', 'NetKAN'] as const;
export type Repository = typeof REPOSITORIES[number] | 'CKAN-bot';

/** This bot is not part of the CKAN organisation on GitHub. */
export function fullName(repository: Repository): string {
  return `${repository === 'CKAN-bot' ? 'Olympic1' : 'KSP-CKAN'}/${repository}`;
}

export type IssueState = 'open' | 'draft' | 'closed' | 'not planned' | 'merged';

export interface Issue {
  repository: string;
  number: number;
  title: string;
  url: string;
  isPullRequest: boolean;
  state: IssueState;
  updatedAt: Date;
}

export interface IssueQuery {
  text: string;
  repository?: Repository | undefined;
  type?: 'issue' | 'pr' | undefined;
  state?: 'open' | 'closed' | undefined;
  titleOnly?: boolean;
  /** The number of results, 10 by default. */
  count?: number;
}

export interface SearchResult {
  total: number;
  issues: Issue[];
  /** The same search on the GitHub website. */
  url: string;
}

interface GitHubIssue {
  number: number;
  title: string;
  html_url: string;
  repository_url: string;
  state: string;
  state_reason?: string | null;
  draft?: boolean;
  pull_request?: { merged_at: string | null };
  updated_at: string;
}

const MINUTE = 60_000;

export class IssueSource {
  readonly #fetch: Fetch;
  readonly #searches = new ResourceCache<Omit<SearchResult, 'url'>>();

  constructor(githubFetch: Fetch) {
    this.#fetch = githubFetch;
  }

  /** Searches CKAN's issues and pull requests, best matches first. */
  async search(query: IssueQuery): Promise<SearchResult> {
    const q = buildQuery(query);
    const result = await this.#request(q, query.count ?? 10, 2 * MINUTE);
    return { ...result, url: `https://github.com/search?${new URLSearchParams({ q, type: 'issues' })}` };
  }

  /** The number of open issues or pull requests. */
  async countOpen(repository: Repository, type: 'issue' | 'pr'): Promise<number> {
    return (await this.#request(buildQuery({ text: '', repository, type, state: 'open' }), 1, 30 * MINUTE)).total;
  }

  #request(q: string, count: number, maxAge: number) {
    return this.#searches.get({
      url: `https://api.github.com/search/issues?${new URLSearchParams({ q, per_page: String(count) })}`,
      maxAge,
      fetch: this.#fetch,
      parse: parseSearch
    });
  }
}

/** Builds a query that can't look outside the given repositories, whatever the text contains. */
export function buildQuery({ text, repository, type, state, titleOnly }: IssueQuery): string {
  return [
    // Without these characters the text can't contain qualifiers such as "repo:" or groups.
    text.replace(/[:()#]/g, ' ').replace(/\s+/g, ' ').trim(),
    ...(repository ? [repository] : REPOSITORIES).map(name => `repo:${fullName(name)}`),
    type && `is:${type}`,
    state && `is:${state}`,
    titleOnly && 'in:title'
  ].filter(Boolean).join(' ');
}

export function parseSearch(body: string): Omit<SearchResult, 'url'> {
  const { total_count: total, items } = JSON.parse(body) as { total_count: number; items: GitHubIssue[] };

  return {
    total,
    issues: items.map(item => ({
      repository: item.repository_url.split('/').at(-1) ?? '',
      number: item.number,
      title: item.title,
      url: item.html_url,
      isPullRequest: item.pull_request !== undefined,
      state: issueState(item),
      updatedAt: new Date(item.updated_at)
    }))
  };
}

function issueState({ state, state_reason: reason, draft, pull_request: pull }: GitHubIssue): IssueState {
  if (state === 'open') return draft ? 'draft' : 'open';
  if (pull?.merged_at) return 'merged';
  return reason === 'not_planned' ? 'not planned' : 'closed';
}
