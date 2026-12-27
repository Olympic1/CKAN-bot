import { Client, Events, GatewayIntentBits } from 'discord.js';
import type { Context } from './commands/command.ts';
import { commands } from './commands/index.ts';
import { loadConfig } from './config.ts';
import { Database } from './database.ts';
import { createGitHubFetch } from './github.ts';
import { handleInteraction } from './interactions.ts';
import { createLogger } from './logger.ts';
import { startReleaseAnnouncer } from './release-announcer.ts';
import { IssueSource } from './sources/issues.ts';
import { ModSource } from './sources/mods.ts';
import { ReleaseSource } from './sources/releases.ts';

async function main(): Promise<void> {
  const config = loadConfig(process.env);
  const logger = createLogger(config.logLevel);
  const database = new Database(config.databasePath);
  const githubFetch = createGitHubFetch(config.githubToken, logger);
  const mods = new ModSource(githubFetch);
  const issues = new IssueSource(githubFetch);
  const releases = new ReleaseSource(githubFetch);
  const context: Context = { config, database, logger, commands, mods, issues, releases };

  const client = new Client({
    intents: [GatewayIntentBits.Guilds],
    // User-provided text must never be able to ping anyone.
    allowedMentions: { parse: [] }
  });

  let stopping = false;
  let stopAnnouncer = () => {};

  client.once(Events.ClientReady, async readyClient => {
    logger.info(`Logged in as ${readyClient.user.tag} on ${readyClient.guilds.cache.size} server(s).`);

    // Load the large mod list in advance, or the first suggestions would come too late.
    mods.all().catch((error: unknown) => logger.warn('Could not load the mod list yet.', error));

    stopAnnouncer = await startReleaseAnnouncer(readyClient, context);
    if (stopping) stopAnnouncer();
  });
  client.on(Events.InteractionCreate, interaction => void handleInteraction(interaction, context));
  client.on(Events.Warn, message => logger.warn(message));
  client.on(Events.Error, error => logger.error('Discord client error.', error));

  const stop = async () => {
    if (stopping) return;
    stopping = true;

    logger.info('Shutting down.');
    stopAnnouncer();
    await client.destroy();
    database.close();
  };
  process.on('SIGINT', () => void stop());
  process.on('SIGTERM', () => void stop());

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
