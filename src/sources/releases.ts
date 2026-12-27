import { CachedResource, type Fetch } from '../http.ts';

export interface Release {
  kind: 'stable' | 'prerelease' | 'development';
  version: string;
  /** Codename such as "Quasar", if the release has one. */
  name: string | undefined;
  changelog: string;
  url: string;
  /** Unknown for development builds. */
  publishedAt: Date | undefined;
  /** Total for all files. Always 0 for development builds, as CKAN does not count those. */
  downloads: number;
}

interface GitHubRelease {
  tag_name: string;
  name: string | null;
  body: string | null;
  html_url: string;
  prerelease: boolean;
  draft: boolean;
  published_at: string | null;
  assets?: { download_count: number }[];
}

const MINUTE = 60_000;
const DEVELOPMENT_BUILDS = 'https://ksp-ckan.s3-us-west-2.amazonaws.com';

export class ReleaseSource {
  readonly #published: CachedResource<Release[]>;
  readonly #development: CachedResource<Release>;

  constructor(githubFetch: Fetch) {
    this.#published = new CachedResource({
      url: 'https://api.github.com/repos/KSP-CKAN/CKAN/releases?per_page=100',
      maxAge: 4 * MINUTE,
      fetch: githubFetch,
      parse: parseReleases
    });
    // CKAN's own updater reads this file as well. These builds do not appear on GitHub.
    this.#development = new CachedResource({
      url: `${DEVELOPMENT_BUILDS}/version.json`,
      maxAge: 4 * MINUTE,
      parse: parseDevelopmentBuild
    });
  }

  /** Stable releases and prereleases from GitHub, newest first. */
  published(): Promise<Release[]> {
    return this.#published.get();
  }

  /** The most recent development build. Older ones are not kept by CKAN. */
  development(): Promise<Release> {
    return this.#development.get();
  }
}

export function parseReleases(body: string): Release[] {
  return (JSON.parse(body) as GitHubRelease[])
    .filter(release => !release.draft && release.published_at)
    .map((release): Release => ({
      kind: release.prerelease ? 'prerelease' : 'stable',
      version: release.tag_name,
      name: release.name && release.name !== release.tag_name ? release.name : undefined,
      changelog: release.body ?? '',
      url: release.html_url,
      publishedAt: new Date(release.published_at!),
      downloads: (release.assets ?? []).reduce((sum, asset) => sum + asset.download_count, 0)
    }))
    .sort((a, b) => b.publishedAt!.getTime() - a.publishedAt!.getTime());
}

export function parseDevelopmentBuild(body: string): Release {
  const { version, changelog } = JSON.parse(body) as { version?: string; changelog?: string };
  if (!version) throw new Error('The development build has no version.');

  return {
    kind: 'development',
    version,
    name: undefined,
    changelog: changelog ?? '',
    url: `${DEVELOPMENT_BUILDS}/ckan.exe`,
    publishedAt: undefined,
    downloads: 0
  };
}
