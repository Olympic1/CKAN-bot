export interface ResourceOptions<T> {
  url: string;
  /** How long a value is used before asking the server again, in milliseconds. */
  maxAge: number;
  parse: (body: string) => T;
  headers?: Record<string, string>;
}

const TIMEOUT = 20_000;
/** After a failed refresh the old value is used for this long before trying again. */
const RETRY_AFTER = 60_000;

/** A remote file that is kept in memory, refreshed on demand and served stale while the server is down. */
export class CachedResource<T> {
  readonly #options: ResourceOptions<T>;
  #cached: { value: T; etag: string | null; expires: number } | undefined;
  #pending: Promise<T> | undefined;

  constructor(options: ResourceOptions<T>) {
    this.#options = options;
  }

  async get(): Promise<T> {
    if (this.#cached && Date.now() < this.#cached.expires) return this.#cached.value;

    // Simultaneous callers share one request.
    this.#pending ??= this.#refresh().finally(() => { this.#pending = undefined; });
    return this.#pending;
  }

  async #refresh(): Promise<T> {
    const { url, maxAge, parse, headers } = this.#options;
    const cached = this.#cached;

    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': 'CKAN-bot', ...headers, ...cached?.etag && { 'If-None-Match': cached.etag } },
        signal: AbortSignal.timeout(TIMEOUT)
      });

      if (response.status === 304 && cached) {
        cached.expires = Date.now() + maxAge;
        return cached.value;
      }
      if (!response.ok) throw new Error(`${url} responded with HTTP ${response.status}.`);

      const value = parse(await response.text());
      this.#cached = { value, etag: response.headers.get('etag'), expires: Date.now() + maxAge };
      return value;
    } catch (error) {
      if (!cached) throw error;
      cached.expires = Date.now() + RETRY_AFTER;
      return cached.value;
    }
  }
}

/** Keeps the most recently created resources, so looking up many different mods can't fill the memory. */
export class ResourceCache<T> {
  readonly #limit: number;
  readonly #resources = new Map<string, CachedResource<T>>();

  constructor(limit = 100) {
    this.#limit = limit;
  }

  get(options: ResourceOptions<T>): Promise<T> {
    let resource = this.#resources.get(options.url);

    if (!resource) {
      resource = new CachedResource(options);
      this.#resources.set(options.url, resource);

      const oldest = this.#resources.keys().next().value;
      if (this.#resources.size > this.#limit && oldest !== undefined) this.#resources.delete(oldest);
    }
    return resource.get();
  }
}

export function githubHeaders(token: string | undefined): Record<string, string> {
  return { Accept: 'application/vnd.github+json', ...token && { Authorization: `Bearer ${token}` } };
}
