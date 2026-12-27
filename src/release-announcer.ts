import { PermissionFlagsBits, type Client } from 'discord.js';
import type { Context } from './commands/command.ts';
import type { Database } from './database.ts';
import type { Logger } from './logger.ts';
import { releaseMessage, type ReleaseMessage } from './release-message.ts';
import type { ReleaseSource } from './sources/releases.ts';

const INTERVAL = 5 * 60_000;
const LAST_PUBLISHED = 'announced:release-date';
const LAST_DEVELOPMENT = 'announced:development-version';

export interface AnnouncerOptions {
  releases: Pick<ReleaseSource, 'published' | 'development'>;
  database: Database;
  logger: Logger;
  /** Custom emoji shown in front of the title. */
  emoji: string | undefined;
  send: (message: ReleaseMessage) => Promise<unknown>;
}

/**
 * Announces everything that was published since the previous check, including while the bot was offline.
 * The very first check only remembers what is current. Progress is saved per message, so a failure is retried.
 */
export async function announceNewReleases(options: AnnouncerOptions): Promise<void> {
  // One unavailable source must not block the other.
  for (const announce of [announcePublished, announceDevelopment]) {
    try {
      await announce(options);
    } catch (error) {
      options.logger.error('Could not check for or announce new CKAN releases, will retry.', error);
    }
  }
}

async function announcePublished({ releases, database, logger, emoji, send }: AnnouncerOptions): Promise<void> {
  const published = await releases.published();
  const last = database.getState(LAST_PUBLISHED);

  if (last === undefined) {
    const newest = published[0]?.publishedAt;
    if (newest) database.setState(LAST_PUBLISHED, newest.toISOString());
    return;
  }

  const unseen = published.filter(({ publishedAt }) => publishedAt && publishedAt > new Date(last));
  for (const release of unseen.reverse()) {
    await send(releaseMessage(release, emoji));
    database.setState(LAST_PUBLISHED, release.publishedAt!.toISOString());
    logger.info(`Announced CKAN ${release.version}.`);
  }
}

async function announceDevelopment({ releases, database, logger, emoji, send }: AnnouncerOptions): Promise<void> {
  const build = await releases.development();
  const last = database.getState(LAST_DEVELOPMENT);
  if (last === build.version) return;

  if (last !== undefined) {
    await send(releaseMessage(build, emoji));
    logger.info(`Announced development build ${build.version}.`);
  }
  database.setState(LAST_DEVELOPMENT, build.version);
}

/** Checks regularly for new releases. Returns a function that stops the checks. */
export async function startReleaseAnnouncer(client: Client<true>, context: Context): Promise<() => void> {
  const { config, database, logger, releases } = context;
  const channelId = config.releaseChannelId;

  if (!channelId) {
    logger.info('RELEASE_CHANNEL_ID is not set, new releases will not be announced.');
    return () => {};
  }

  const channel = await client.channels.fetch(channelId).catch((error: unknown) => {
    logger.error('The release channel could not be opened. Check RELEASE_CHANNEL_ID and whether the bot can view the channel.', error);
    return null;
  });
  if (!channel) return () => {};

  if (channel.isDMBased() || !channel.isSendable()) {
    logger.error('RELEASE_CHANNEL_ID is not a text channel, new releases will not be announced.');
    return () => {};
  }

  const { ViewChannel, SendMessages, EmbedLinks } = PermissionFlagsBits;
  const missing = channel.permissionsFor(client.user)?.missing([ViewChannel, SendMessages, EmbedLinks]) ?? [];
  if (missing.length) logger.warn(`Missing permissions in the release channel: ${missing.join(', ')}.`);
  else logger.info(`Announcing new releases in #${channel.name}.`);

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
        send: message => channel.send(message)
      });
    } finally {
      busy = false;
    }
  };

  void check();
  const timer = setInterval(() => void check(), INTERVAL);
  return () => clearInterval(timer);
}
