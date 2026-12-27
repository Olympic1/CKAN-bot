import type { Client } from 'discord.js';
import { channelLabel, openChannels } from './channels.ts';
import type { Context } from './commands/command.ts';
import type { Database } from './database.ts';
import type { Logger } from './logger.ts';
import { releaseMessage, type ReleaseMessage } from './release-message.ts';
import type { Release, ReleaseSource } from './sources/releases.ts';

const INTERVAL = 5 * 60_000;
/** Progress is kept per channel, the ID of the channel comes after these keys. */
const LAST_PUBLISHED = 'announced:release-date';
const LAST_DEVELOPMENT = 'announced:development-version';

export interface AnnouncementChannel {
  id: string;
  /** How the channel is shown in the log. */
  label: string;
  send: (message: ReleaseMessage) => Promise<unknown>;
}

export interface AnnouncerOptions {
  releases: Pick<ReleaseSource, 'published' | 'development'>;
  database: Database;
  logger: Logger;
  /** Custom emoji shown in front of the title. */
  emoji: string | undefined;
  channels: readonly AnnouncementChannel[];
}

/**
 * Announces everything that was published since the previous check, including while the bot was offline.
 * The very first check of a channel only remembers what is current. Progress is saved per message, so a failure is retried.
 */
export async function announceNewReleases({ releases, channels, ...options }: AnnouncerOptions): Promise<void> {
  // One unavailable source or channel must not block the others.
  const announceAll = async <T>(load: () => Promise<T>, announce: (found: T, channel: AnnouncementChannel, options: SendOptions) => Promise<void>) => {
    let found: T;
    try {
      found = await load();
    } catch (error) {
      options.logger.error('Could not check for new CKAN releases, will retry.', error);
      return;
    }

    for (const channel of channels) {
      try {
        await announce(found, channel, options);
      } catch (error) {
        options.logger.error(`Could not announce a CKAN release in ${channel.label}, will retry.`, error);
      }
    }
  };

  await announceAll(() => releases.published(), announcePublished);
  await announceAll(() => releases.development(), announceDevelopment);
}

type SendOptions = Pick<AnnouncerOptions, 'database' | 'logger' | 'emoji'>;

async function announcePublished(published: readonly Release[], { id, label, send }: AnnouncementChannel, { database, logger, emoji }: SendOptions): Promise<void> {
  const key = `${LAST_PUBLISHED}:${id}`;
  const last = database.getState(key);

  if (last === undefined) {
    const newest = published[0]?.publishedAt;
    if (newest) database.setState(key, newest.toISOString());
    return;
  }

  const unseen = published.filter(({ publishedAt }) => publishedAt && publishedAt > new Date(last));
  for (const release of unseen.reverse()) {
    await send(releaseMessage(release, emoji));
    database.setState(key, release.publishedAt!.toISOString());
    logger.info(`Announced CKAN ${release.version} in ${label}.`);
  }
}

async function announceDevelopment(build: Release, { id, label, send }: AnnouncementChannel, { database, logger, emoji }: SendOptions): Promise<void> {
  const key = `${LAST_DEVELOPMENT}:${id}`;
  const last = database.getState(key);
  if (last === build.version) return;

  if (last !== undefined) {
    await send(releaseMessage(build, emoji));
    logger.info(`Announced development build ${build.version} in ${label}.`);
  }
  database.setState(key, build.version);
}

/**
 * Brings the saved progress in line with the chosen channels. Progress of a removed channel is forgotten,
 * or adding it again much later would announce everything that was released in between.
 */
export function prepareProgress(database: Database, channelIds: readonly string[]): void {
  for (const base of [LAST_PUBLISHED, LAST_DEVELOPMENT]) {
    const wanted = channelIds.map(id => `${base}:${id}`);

    // Earlier versions supported one channel, and saved its progress without an ID.
    const shared = database.getState(base);
    if (shared !== undefined) {
      for (const key of wanted) if (database.getState(key) === undefined) database.setState(key, shared);
      database.deleteState(base);
    }

    for (const key of database.stateKeys(`${base}:`)) if (!wanted.includes(key)) database.deleteState(key);
  }
}

/** Checks regularly for new releases. Returns a function that stops the checks. */
export async function startReleaseAnnouncer(client: Client<true>, context: Context): Promise<() => void> {
  const { config, database, logger, releases } = context;
  const ids = config.releaseChannelIds;

  if (!ids.length) {
    logger.info('RELEASE_CHANNEL_ID is not set, new releases will not be announced.');
    return () => {};
  }

  prepareProgress(database, ids);
  const opened = await openChannels(client, 'RELEASE_CHANNEL_ID', ids, logger);
  if (!opened.length) return () => {};
  logger.info(`Announcing new releases in ${opened.map(channelLabel).join(', ')}.`);
  const channels = opened.map(channel => ({ id: channel.id, label: channelLabel(channel), send: (message: ReleaseMessage) => channel.send(message) }));

  let busy = false;
  const check = async () => {
    if (busy) return;
    busy = true;
    try {
      await announceNewReleases({
        releases,
        database,
        logger,
        emoji: config.releaseEmoji,
        channels
      });
    } finally {
      busy = false;
    }
  };

  void check();
  const timer = setInterval(() => void check(), INTERVAL);
  return () => clearInterval(timer);
}
