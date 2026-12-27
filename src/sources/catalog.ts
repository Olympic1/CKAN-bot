import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream } from 'node:stream/web';
import { createGunzip } from 'node:zlib';
import { CachedResource } from '../http.ts';
import { readTar } from '../tar.ts';
import { compareVersions, normalize, parseMetadata, type Game, type GameRange } from './mods.ts';

export interface CatalogVersion {
  version: string;
  /** Name of the .ckan file. */
  file: string;
  games: GameRange;
}

/** A mod from the list that the CKAN client uses. */
export interface CatalogMod {
  id: string;
  game: Game;
  name: string;
  authors: string[];
  /** Newest first. */
  versions: CatalogVersion[];
}

export interface Author {
  name: string;
  mods: CatalogMod[];
}

const HOUR = 60 * 60_000;
const ARCHIVES: Record<Game, string> = {
  ksp: 'https://github.com/KSP-CKAN/CKAN-meta/archive/master.tar.gz',
  ksp2: 'https://github.com/KSP-CKAN/KSP2-CKAN-meta/archive/main.tar.gz'
};

/** Every mod in CKAN with its name, authors and versions. The list is a large download, so it is refreshed a few times a day at most. */
export class CatalogSource {
  readonly #catalogs = (['ksp', 'ksp2'] as const).map(game => new CachedResource({
    url: ARCHIVES[game],
    maxAge: 6 * HOUR,
    timeout: 60_000,
    read: response => readCatalog(response, game)
  }));

  async all(): Promise<CatalogMod[]> {
    return (await Promise.all(this.#catalogs.map(catalog => catalog.get()))).flat();
  }
}

export async function readCatalog({ body }: Response, game: Game): Promise<CatalogMod[]> {
  if (!body) throw new Error('The list of mods is empty.');

  const mods = new Map<string, CatalogMod>();
  // Handles an error in any of the steps, such as a download that breaks off.
  await pipeline(Readable.fromWeb(body as ReadableStream), createGunzip(), async (unpacked: AsyncIterable<Uint8Array>) => {
    for await (const { path, content } of readTar(unpacked)) {
      // Archive, mod and file name, for example CKAN-meta-master/MechJeb2/MechJeb2-2.15.1.0.ckan
      const [, id, file] = path.split('/');
      if (!id || !file?.endsWith('.ckan')) continue;

      let metadata;
      try {
        metadata = parseMetadata(content.toString('utf8'));
      } catch {
        // One broken file must not hide all other mods.
        continue;
      }
      const { name, authors, version, games } = metadata;
      const known = mods.get(id);
      const versions = known?.versions ?? [];
      const isNewest = versions.every(other => compareVersions(version, other.version) > 0);
      versions.push({ version, file, games });
      // Names and authors can change, so those of the newest version count.
      if (isNewest) mods.set(id, { id, game, name, authors, versions });
    }
  });

  for (const { versions } of mods.values()) versions.sort((a, b) => compareVersions(b.version, a.version));
  return [...mods.values()];
}

/** Groups mods by author. The same author can be written with other capitals or punctuation. */
export function groupByAuthor(mods: readonly CatalogMod[]): Author[] {
  const authors = new Map<string, Author>();
  for (const mod of mods) {
    for (const key of new Set(mod.authors.map(authorKey))) {
      const name = mod.authors.find(author => authorKey(author) === key) ?? key;
      const author = authors.get(key);
      if (author) author.mods.push(mod);
      else authors.set(key, { name, mods: [mod] });
    }
  }
  return [...authors.values()];
}

/** Finds authors by name: exact matches first, then those with the most mods. */
export function searchAuthors(authors: readonly Author[], query: string): Author[] {
  const wanted = authorKey(query);
  if (!wanted) return [];

  const rank = (key: string) => key === wanted ? 0 : key.startsWith(wanted) ? 1 : 2;
  return authors
    .map(author => ({ author, key: authorKey(author.name) }))
    .filter(({ key }) => key.includes(wanted))
    .sort((a, b) => rank(a.key) - rank(b.key) || b.author.mods.length - a.author.mods.length || a.key.localeCompare(b.key))
    .map(({ author }) => author);
}

export function authorKey(name: string): string {
  return normalize(name) || name.trim().toLowerCase();
}
