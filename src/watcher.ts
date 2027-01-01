import { EmbedBuilder, escapeMarkdown, type Client } from 'discord.js';
import type { Context } from './commands/command.ts';
import type { Database, Watch } from './database.ts';
import { formatVersion, truncate } from './format.ts';
import type { Logger } from './logger.ts';
import { explainError, isTemporary } from './netkan-messages.ts';
import { compareVersions, type ModMetadata, type ModSource, type ModStatus } from './sources/mods.ts';
import { isUnreachable } from './welcome.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const INTERVAL = 15 * MINUTE;
/** Many errors are solved within a few hours, and nobody wants a message about those. */
const BROKEN_AFTER = 3 * HOUR;
/** Shortly after a mod was indexed, GitHub or our own cache may still have the previous version. */
const SETTLED_AFTER = HOUR;
const LINES_PER_MESSAGE = 20;

export interface WatcherOptions {
  database: Pick<Database, 'allWatches' | 'updateWatch' | 'deleteWatches'>;
  mods: Pick<ModSource, 'all' | 'latest'>;
  logger: Logger;
  send: (userId: string, embed: EmbedBuilder) => Promise<unknown>;
}

interface Current {
  name: string;
  /** Undefined if it could not be loaded. */
  version: string | undefined;
  /** Undefined if this is not certain yet. */
  broken: boolean | undefined;
  error: string | undefined;
}

/** Tells users about new versions and lasting errors of the mods they watch, including what happened while the bot was offline. */
export class Watcher {
  readonly #options: WatcherOptions;
  readonly #metadata = new Map<string, { indexedAt: number; loadedAt: number; metadata: ModMetadata }>();
  readonly #failingSince = new Map<string, number>();
  #busy = false;
  #stopped = false;

  constructor(options: WatcherOptions) {
    this.#options = options;
  }

  stop(): void {
    this.#stopped = true;
  }

  /** Never throws. What fails is tried again at the next check. */
  async check(): Promise<void> {
    if (this.#busy || this.#stopped) return;
    this.#busy = true;
    try {
      await this.#checkAll();
    } catch (error) {
      if (!this.#stopped) this.#options.logger.error('Could not check the mods that users watch, will retry.', error);
    } finally {
      this.#busy = false;
    }
  }

  async #checkAll(): Promise<void> {
    const { database, mods } = this.#options;
    const watches = database.allWatches();
    const wanted = new Set(watches.map(watchKey));
    for (const cache of [this.#metadata, this.#failingSince]) {
      for (const key of cache.keys()) if (!wanted.has(key)) cache.delete(key);
    }
    if (!watches.length) return;

    const current = new Map<string, Current>();
    for (const status of await mods.all()) {
      const key = watchKey(status);
      if (wanted.has(key)) current.set(key, await this.#current(key, status));
    }

    for (const [userId, own] of Map.groupBy(watches, watch => watch.userId)) {
      if (this.#stopped) return;
      await this.#notify(userId, own, current);
    }
  }

  async #current(key: string, status: ModStatus): Promise<Current> {
    const metadata = await this.#latest(key, status);
    return { name: metadata?.name ?? status.id, version: metadata?.version, broken: this.#isBroken(key, status), error: status.error };
  }

  async #latest(key: string, status: ModStatus): Promise<ModMetadata | undefined> {
    const indexedAt = status.indexedAt?.getTime() ?? 0;
    const known = this.#metadata.get(key);
    if (known?.indexedAt === indexedAt && known.loadedAt - indexedAt > SETTLED_AFTER) return known.metadata;

    try {
      const metadata = await this.#options.mods.latest(status);
      if (metadata) this.#metadata.set(key, { indexedAt, loadedAt: Date.now(), metadata });
      return metadata;
    } catch (error) {
      this.#options.logger.warn(`Could not load the metadata of ${status.id}.`, error);
      return undefined;
    }
  }

  #isBroken(key: string, { failed, frozen, error }: ModStatus): boolean | undefined {
    if (!failed || frozen) {
      this.#failingSince.delete(key);
      // Frozen mods are no longer checked, so whether they still work is unknown.
      return frozen ? undefined : false;
    }
    if (isTemporary(error ?? '')) return undefined;

    const since = this.#failingSince.get(key) ?? Date.now();
    this.#failingSince.set(key, since);
    return Date.now() - since >= BROKEN_AFTER ? true : undefined;
  }

  async #notify(userId: string, watches: readonly Watch[], current: ReadonlyMap<string, Current>): Promise<void> {
    const { database, logger, send } = this.#options;
    const lines: string[] = [];
    const changed: Watch[] = [];

    for (const watch of watches) {
      const mod = current.get(watchKey(watch));
      if (!mod) continue;

      const version = mod.version ?? watch.version;
      const broken = mod.broken ?? watch.broken;
      if (version === watch.version && broken === watch.broken) continue;
      changed.push({ ...watch, version, broken });

      const name = `**${escapeMarkdown(truncate(mod.name, 80))}**`;
      // Without a known version there is nothing to compare with.
      if (version && watch.version && compareVersions(version, watch.version) > 0) {
        lines.push(`- 🆕 ${name} ${escapeMarkdown(truncate(formatVersion(version), 30))} is available in CKAN.`);
      }
      if (broken && !watch.broken) {
        lines.push(`- ❌ ${name} can not be updated by CKAN${reason(mod.error)}.`);
      } else if (!broken && watch.broken) {
        lines.push(`- ✅ ${name} can be updated by CKAN again.`);
      }
    }

    try {
      for (let i = 0; i < lines.length; i += LINES_PER_MESSAGE) {
        await send(userId, new EmbedBuilder()
          .setColor(0x117ea6)
          .setTitle('News about mods you watch')
          .setDescription(lines.slice(i, i + LINES_PER_MESSAGE).join('\n'))
          .setFooter({ text: 'Use /mod for details, or /watch to change what you watch.' }));
      }
      for (const watch of changed) database.updateWatch(watch);
    } catch (error) {
      if (this.#stopped) return;
      if (isUnreachable(error)) {
        // Don't keep data about someone who can not receive messages anyway.
        database.deleteWatches(userId);
        logger.info('Removed the watched mods of a user who no longer accepts direct messages.');
      } else {
        logger.error('Could not send a message about watched mods, will retry.', error);
      }
    }
  }
}

function reason(error: string | undefined): string {
  const { title, advice } = explainError('', error ?? '');
  // Without advice, the error is not one that we know.
  return advice ? `: ${title}` : '';
}

function watchKey(mod: Pick<Watch, 'game' | 'modId'> | ModStatus): string {
  return `${mod.game}:${'modId' in mod ? mod.modId : mod.id}`;
}

/** Checks the watched mods regularly. Returns a function that stops the checks. */
export function startWatcher(client: Client<true>, { database, mods, logger }: Context): () => void {
  const watcher = new Watcher({
    database,
    mods,
    logger,
    send: (userId, embed) => client.users.send(userId, { embeds: [embed] })
  });

  void watcher.check();
  const timer = setInterval(() => void watcher.check(), INTERVAL);
  return () => {
    clearInterval(timer);
    watcher.stop();
  };
}
