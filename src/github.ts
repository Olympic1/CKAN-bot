import type { Fetch } from './http.ts';
import type { Logger } from './logger.ts';

/** How long to go without a token after GitHub refused it. */
const PAUSE = 60 * 60_000;

/**
 * Sends requests to the GitHub API, with a token if there is one. When GitHub refuses the token, for example
 * because it has expired, the request is repeated without it: the limit is lower then, but everything keeps working.
 */
export function createGitHubFetch(token: string | undefined, logger: Pick<Logger, 'error'>): Fetch {
  let pausedUntil = 0;

  return async (url, init) => {
    const send = (authorization: Record<string, string>) => fetch(url, {
      ...init,
      headers: { ...init.headers, Accept: 'application/vnd.github+json', ...authorization }
    });
    if (!token || Date.now() < pausedUntil) return send({});

    const response = await send({ Authorization: `Bearer ${token}` });
    if (!isTokenRefused(response)) return response;

    pausedUntil = Date.now() + PAUSE;
    logger.error(`GitHub refused GITHUB_TOKEN (HTTP ${response.status}), it may have expired. Continuing without it for an hour.`);
    return send({});
  };
}

/** GitHub also answers 403 when there were too many requests, but then the token itself is fine. */
function isTokenRefused({ status, headers }: Response): boolean {
  if (status === 401) return true;
  return status === 403 && headers.get('x-ratelimit-remaining') !== '0' && !headers.has('retry-after');
}
