import { Client, Events, GatewayIntentBits } from 'discord.js';
import { setTimeout as delay } from 'node:timers/promises';
import { Alerts } from './alerts.ts';
import { channelLabel, openChannels } from './channels.ts';
import type { Context } from './commands/command.ts';
import { commands } from './commands/index.ts';
import { loadConfig } from './config.ts';
import { Database } from './database.ts';
import { createGitHubFetch } from './github.ts';
import { lockInstance } from './instance-lock.ts';
import { handleInteraction } from './interactions.ts';
import { createLogger } from './logger.ts';
import { startNetkanDigest } from './netkan-digest.ts';
import { RateLimiter } from './rate-limiter.ts';
import { startReleaseAnnouncer } from './release-announcer.ts';
import { CatalogSource } from './sources/catalog.ts';
import { IssueSource } from './sources/issues.ts';
import { ModSource } from './sources/mods.ts';
import { ReleaseSource } from './sources/releases.ts';
import { startWatcher } from './watcher.ts';
import { Welcomer } from './welcome.ts';

async function main(): Promise<void> {
  const config = loadConfig(process.env);
  const unlock = lockInstance(config.databasePath);
  const localLogger = createLogger(config.logLevel);
  const alerts = new Alerts(localLogger, [config.token, config.githubToken]);
  const logger = config.alertChannelIds.length ? alerts.watch(localLogger) : localLogger;
  const database = new Database(config.databasePath);
  const githubFetch = createGitHubFetch(config.githubToken, logger);
  const catalog = new CatalogSource();
  const mods = new ModSource(githubFetch);
  const issues = new IssueSource(githubFetch);
  const releases = new ReleaseSource(githubFetch);
  const limiter = new RateLimiter(5, 20_000);
  const context: Context = { config, database, logger, commands, limiter, catalog, mods, issues, releases };

  const client = new Client({
    // Discord refuses the connection if these are not enabled in the Developer Portal, so only ask for them when needed.
    intents: [
      GatewayIntentBits.Guilds,
      ...(config.welcomeEnabled ? [GatewayIntentBits.GuildMembers] : []),
      ...(config.netkanChannelId ? [GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent] : [])
    ],
    // User-provided text must never be able to ping anyone.
    allowedMentions: { parse: [] }
  });

  let stopping = false;
  let stopAnnouncer = () => {};
  let stopDigest = () => {};
  let stopWatcher = () => {};

  client.once(Events.ClientReady, async readyClient => {
    logger.info(`Logged in as ${readyClient.user.tag} on ${readyClient.guilds.cache.size} server(s).`);

    const alertChannels = await openChannels(readyClient, 'ALERT_CHANNEL_ID', config.alertChannelIds, localLogger);
    if (alertChannels.length) {
      alerts.connect(alertChannels.map(channel => content => channel.send(content)));
      logger.info(`Reporting errors in ${alertChannels.map(channelLabel).join(', ')}.`);
    }

    // Load the large mod lists in advance, or the first suggestions would come too late.
    mods.all().catch((error: unknown) => logger.warn('Could not load the mod list yet.', error));
    catalog.all().catch((error: unknown) => logger.warn('Could not load the authors yet.', error));

    stopAnnouncer = await startReleaseAnnouncer(readyClient, context);
    stopDigest = await startNetkanDigest(readyClient, context);
    // The database is closed when stopping.
    if (!stopping) stopWatcher = startWatcher(readyClient, context);
    if (stopping) {
      stopAnnouncer();
      stopDigest();
    }
  });
  client.on(Events.InteractionCreate, interaction => void handleInteraction(interaction, context));
  const welcomer = new Welcomer({ config, logger });
  if (config.welcomeEnabled) {
    client.on(Events.GuildMemberAdd, member => welcomer.joined(member));
    client.on(Events.GuildMemberUpdate, (before, after) => welcomer.updated(before, after));
  }
  client.on(Events.Warn, message => logger.warn(message));
  client.on(Events.Error, error => logger.error('Discord client error.', error));

  const stop = async () => {
    if (stopping) return;
    stopping = true;

    logger.info('Shutting down.');
    stopAnnouncer();
    stopDigest();
    stopWatcher();
    welcomer.stop();
    await client.destroy();
    database.close();
    unlock();
  };
  process.on('SIGINT', () => void stop());
  process.on('SIGTERM', () => void stop());

  // After an unexpected error the state of the bot is unknown, so report it and quit.
  process.once('uncaughtException', async error => {
    logger.error('The bot crashed and has stopped.', error);
    await Promise.race([alerts.flush(), delay(5000)]);
    process.exit(1);
  });

  try {
    await client.login(config.token);
  } catch (error) {
    await stop();
    throw error;
  }
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
