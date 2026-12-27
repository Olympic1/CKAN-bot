import { CachedResource, ResourceCache, type Fetch } from '../http.ts';

export type Game = 'ksp' | 'ksp2';

export interface ModStatus {
  id: string;
  game: Game;
  /** Frozen mods stay installable, but new versions are not picked up. */
  frozen: boolean;
  failed: boolean;
  error: string | undefined;
  warnings: string | undefined;
  /** When CKAN last checked the mod for updates. */
  checkedAt: Date | undefined;
  /** When a change to the mod was last added to CKAN. */
  indexedAt: Date | undefined;
  releasedAt: Date | undefined;
  resources: Record<string, string>;
}

/** The part of a .ckan file that is shown to users. */
export interface ModMetadata {
  name: string;
  abstract: string | undefined;
  authors: string[];
  version: string;
  gameVersion: string;
  games: GameRange;
  depends: string[];
  recommends: string[];
  conflicts: string[];
}

/** The lowest and highest game version that a mod supports, or undefined for no limit. Both can be incomplete, like 1.12. */
export interface GameRange {
  min: string | undefined;
  max: string | undefined;
}

export interface SpaceDockInfo {
  downloads: number;
  followers: number;
}

export interface ModDetails {
  metadata: ModMetadata | undefined;
  downloads: number | undefined;
  spaceDock: SpaceDockInfo | undefined;
}

const MINUTE = 60_000;
const META: Record<Game, string> = { ksp: 'KSP-CKAN/CKAN-meta/master', ksp2: 'KSP-CKAN/KSP2-CKAN-meta/main' };
const STATUS_FILES: Record<Game, string> = { ksp: 'netkan.json', ksp2: 'netkan-ksp2.json' };

export class ModSource {
  readonly #githubFetch: Fetch;
  readonly #statuses: CachedResource<ModStatus[]>[];
  readonly #downloads: Record<Game, CachedResource<Record<string, number>>>;
  readonly #gameVersions: Record<Game, CachedResource<string[]>>;
  readonly #files = new ResourceCache<string[]>();
  readonly #metadata = new ResourceCache<ModMetadata>();
  readonly #spaceDock = new ResourceCache<SpaceDockInfo>();

  constructor(githubFetch: Fetch) {
    this.#githubFetch = githubFetch;

    this.#statuses = (['ksp', 'ksp2'] as const).map(game => new CachedResource({
      url: `https://status.ksp-ckan.space/status/${STATUS_FILES[game]}`,
      maxAge: 5 * MINUTE,
      parse: body => parseStatuses(body, game)
    }));

    const downloads = (game: Game) => new CachedResource({
      url: `https://raw.githubusercontent.com/${META[game]}/download_counts.json`,
      maxAge: 60 * MINUTE,
      parse: body => JSON.parse(body) as Record<string, number>
    });
    this.#downloads = { ksp: downloads('ksp'), ksp2: downloads('ksp2') };

    const gameVersions = (game: Game) => new CachedResource({
      url: `https://raw.githubusercontent.com/${META[game]}/builds.json`,
      maxAge: 24 * 60 * MINUTE,
      parse: parseGameVersions
    });
    this.#gameVersions = { ksp: gameVersions('ksp'), ksp2: gameVersions('ksp2') };
  }

  /** The status of every mod that CKAN knows. */
  async all(): Promise<ModStatus[]> {
    return (await Promise.all(this.#statuses.map(status => status.get()))).flat();
  }

  /** Download counts by identifier, from all sites together. */
  downloads(game: Game): Promise<Record<string, number>> {
    return this.#downloads[game].get();
  }

  /** Every version of the game, newest first. */
  gameVersions(game: Game): Promise<string[]> {
    return this.#gameVersions[game].get();
  }

  /**
   * Extra information. Every part is optional, so one unavailable service doesn't hide the rest.
   * The metadata is that of the newest version, unless another file is given.
   */
  async details(mod: ModStatus, file?: string): Promise<ModDetails> {
    const [metadata, downloads, spaceDock] = await Promise.allSettled([
      file ? this.#readMetadata(mod, file) : this.latest(mod),
      this.#downloads[mod.game].get(),
      this.#spaceDockInfo(mod)
    ]);

    return {
      metadata: metadata.status === 'fulfilled' ? metadata.value : undefined,
      downloads: downloads.status === 'fulfilled' ? downloads.value[mod.id] : undefined,
      spaceDock: spaceDock.status === 'fulfilled' ? spaceDock.value : undefined
    };
  }

  /** The metadata of the newest version. */
  async latest(mod: ModStatus): Promise<ModMetadata | undefined> {
    const { id, game } = mod;
    const [owner, repository, branch] = META[game].split('/');
    const folder = encodeURIComponent(id);

    const files = await this.#files.get({
      url: `https://api.github.com/repos/${owner}/${repository}/contents/${folder}?ref=${branch}`,
      maxAge: 10 * MINUTE,
      fetch: this.#githubFetch,
      parse: body => (JSON.parse(body) as { name: string }[]).map(({ name }) => name)
    });
    const latest = latestFile(files, id);
    return latest ? this.#readMetadata(mod, latest) : undefined;
  }

  #readMetadata({ id, game }: ModStatus, file: string): Promise<ModMetadata> {
    return this.#metadata.get({
      url: `https://raw.githubusercontent.com/${META[game]}/${encodeURIComponent(id)}/${encodeURIComponent(file)}`,
      maxAge: 60 * MINUTE,
      parse: parseMetadata
    });
  }

  async #spaceDockInfo({ resources }: ModStatus): Promise<SpaceDockInfo | undefined> {
    const id = /^https?:\/\/(?:www\.)?spacedock\.info\/mod\/(\d+)/i.exec(resources['spacedock'] ?? '')?.[1];
    if (!id) return undefined;

    return this.#spaceDock.get({
      url: `https://spacedock.info/api/mod/${id}`,
      maxAge: 30 * MINUTE,
      parse: body => {
        const { downloads, followers } = JSON.parse(body) as SpaceDockInfo;
        return { downloads: Number(downloads), followers: Number(followers) };
      }
    });
  }
}

export function parseStatuses(body: string, game: Game): ModStatus[] {
  const mods = JSON.parse(body) as Record<string, Record<string, unknown>>;
  const text = (value: unknown) => typeof value === 'string' && value.trim() ? value.trim() : undefined;
  const date = (value: unknown) => {
    const parsed = new Date(text(value) ?? NaN);
    return Number.isNaN(parsed.getTime()) ? undefined : parsed;
  };

  return Object.entries(mods).map(([id, mod]) => ({
    id,
    game,
    frozen: mod['frozen'] === true,
    failed: mod['failed'] === true,
    error: text(mod['last_error']),
    warnings: text(mod['last_warnings']),
    checkedAt: date(mod['last_inflated']),
    indexedAt: date(mod['last_indexed']),
    releasedAt: date(mod['release_date']),
    resources: (mod['resources'] ?? {}) as Record<string, string>
  }));
}

export function parseMetadata(body: string): ModMetadata {
  const ckan = JSON.parse(body) as Record<string, string | undefined> & { author?: string | string[] };
  const { ksp_version: exact } = ckan;
  const limit = (value: string | undefined) => value === 'any' ? undefined : value;
  const min = limit(exact ?? ckan['ksp_version_min']);
  const max = limit(exact ?? ckan['ksp_version_max']);

  return {
    name: ckan['name'] ?? ckan['identifier'] ?? 'Unknown',
    abstract: ckan['abstract'],
    authors: [ckan.author ?? []].flat(),
    version: ckan['version'] ?? 'unknown',
    gameVersion: describeRange(min, max),
    games: { min, max },
    depends: relationships(ckan['depends']),
    recommends: relationships(ckan['recommends']),
    conflicts: relationships(ckan['conflicts'])
  };
}

function describeRange(min: string | undefined, max: string | undefined): string {
  if (min && max) return min === max ? min : `${min} to ${max}`;
  return min ? `${min} or later` : max ? `up to ${max}` : 'any';
}

/** Describes the mods in a relationship, for example "B9PartSwitch 2.0 or later" or "FAR or NEAR". */
function relationships(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  return (value as Record<string, unknown>[]).flatMap(entry => {
    if (Array.isArray(entry['any_of'])) return relationships(entry['any_of']).join(' or ') || [];
    if (typeof entry['name'] !== 'string') return [];

    const text = (key: string) => typeof entry[key] === 'string' ? entry[key] : undefined;
    const version = text('version');
    const range = describeRange(version ?? text('min_version'), version ?? text('max_version'));
    return range === 'any' ? entry['name'] : `${entry['name']} ${range}`;
  });
}

/** Whether a mod is marked as compatible with a game version, by the same rules as the CKAN client. */
export function supportsGame({ min, max }: GameRange, gameVersion: string): boolean {
  // An incomplete version stands for everything that starts with it.
  const compare = (a: string, aFill: number, b: string, bFill: number) => {
    const left = a.split('.').map(Number);
    const right = b.split('.').map(Number);
    for (let i = 0; i < 4; i++) {
      const x = left[i] ?? aFill;
      const y = right[i] ?? bFill;
      if (x !== y) return x < y ? -1 : 1;
    }
    return 0;
  };

  if (min && max && compare(min, 0, max, Infinity) > 0) return false;
  return (!min || compare(min, 0, gameVersion, Infinity) <= 0) && (!max || compare(gameVersion, 0, max, Infinity) <= 0);
}

/** Leaves out the build number, as in 1.12.5.3190. */
export function parseGameVersions(body: string): string[] {
  // KSP has a version per build number, KSP 2 only a list.
  const data = JSON.parse(body) as string[] | { builds: Record<string, string> };
  const versions = (Array.isArray(data) ? data : Object.values(data.builds)).map(version => version.split('.').slice(0, 3).join('.'));
  return [...new Set(versions)].sort((a, b) => compareVersions(b, a));
}

/** Finds mods by identifier. Ignores case, spaces and punctuation, best matches first. */
export function searchMods(mods: readonly ModStatus[], query: string): ModStatus[] {
  const wanted = normalize(query);
  if (!wanted) return [];

  const rank = (id: string) => id === wanted ? 0 : id.startsWith(wanted) ? 1 : 2;
  return mods
    .map(mod => ({ mod, id: normalize(mod.id) }))
    .filter(({ id }) => id.includes(wanted))
    .sort((a, b) => rank(a.id) - rank(b.id) || a.id.length - b.id.length || a.id.localeCompare(b.id))
    .map(({ mod }) => mod);
}

export function normalize(value: string): string {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

/** Picks the newest version from file names like "MechJeb2-2.15.1.0.ckan". */
export function latestFile(files: readonly string[], id: string): string | undefined {
  const version = (file: string) => file.slice(id.length + 1, -'.ckan'.length);

  return files
    .filter(file => file.startsWith(`${id}-`) && file.endsWith('.ckan'))
    .reduce<string | undefined>((best, file) =>
      best === undefined || compareVersions(version(file), version(best)) > 0 ? file : best, undefined);
}

/** Compares versions like CKAN does: first the epoch, then alternating text and numbers. */
export function compareVersions(a: string, b: string): number {
  // The epoch separator ':' is written as '-' in file names.
  const split = (version: string) => {
    const [, epoch = '0', rest = ''] = /^(?:(\d+)[-:](?=v?\d))?(.*)$/s.exec(version) ?? [];
    return { epoch: Number(epoch), parts: rest.match(/\d+|\D+/g) ?? [] };
  };
  const left = split(a);
  const right = split(b);
  if (left.epoch !== right.epoch) return left.epoch - right.epoch;

  for (let i = 0; i < Math.max(left.parts.length, right.parts.length); i++) {
    const x = left.parts[i];
    const y = right.parts[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    if (x === y) continue;

    const xIsNumber = /^\d/.test(x);
    const yIsNumber = /^\d/.test(y);
    if (xIsNumber !== yIsNumber) return xIsNumber ? -1 : 1;
    if (!xIsNumber) return x < y ? -1 : 1;
    if (Number(x) !== Number(y)) return Number(x) - Number(y);
  }
  return 0;
}
