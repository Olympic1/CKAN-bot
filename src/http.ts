export type Fetch = (url: string, init: { headers: Record<string, string>; signal: AbortSignal }) => Promise<Response>;

export type ResourceOptions<T> = CommonOptions & ({
  parse: (body: string) => T;
} | {
  /** Used instead of parse for files that are not text, or too large to load at once. */
  read: (response: Response) => Promise<T>;
});

interface CommonOptions {
  url: string;
  /** How long a value is used before asking the server again, in milliseconds. */
  maxAge: number;
  /** How long the download may take, in milliseconds. */
  timeout?: number;
  /** Used instead of the normal fetch, for example to sign in. */
  fetch?: Fetch;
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
    const options = this.#options;
    const { url, maxAge, timeout = TIMEOUT, fetch: send = fetch } = options;
    const cached = this.#cached;

    try {
      const response = await send(url, {
        headers: { 'User-Agent': 'CKAN-bot', ...cached?.etag && { 'If-None-Match': cached.etag } },
        signal: AbortSignal.timeout(timeout)
      });

      if (response.status === 304 && cached) {
        cached.expires = Date.now() + maxAge;
        return cached.value;
      }
      if (!response.ok) throw new Error(`${url} responded with HTTP ${response.status}.`);

      const value = 'read' in options ? await options.read(response) : options.parse(await response.text());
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
