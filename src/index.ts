import { Client, Events, GatewayIntentBits } from 'discord.js';
import type { Context } from './commands/command.ts';
import { commands } from './commands/index.ts';
import { loadConfig } from './config.ts';
import { Database } from './database.ts';
import { handleInteraction } from './interactions.ts';
import { createLogger } from './logger.ts';

async function main(): Promise<void> {
  const config = loadConfig(process.env);
  const logger = createLogger(config.logLevel);
  const database = new Database(config.databasePath);
  const context: Context = { config, database, logger, commands };

  const client = new Client({
    intents: [GatewayIntentBits.Guilds],
    // User-provided text must never be able to ping anyone.
    allowedMentions: { parse: [] }
  });

  client.once(Events.ClientReady, ({ user, guilds }) => logger.info(`Logged in as ${user.tag} on ${guilds.cache.size} server(s).`));
  client.on(Events.InteractionCreate, interaction => void handleInteraction(interaction, context));
  client.on(Events.Warn, message => logger.warn(message));
  client.on(Events.Error, error => logger.error('Discord client error.', error));

  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;

    logger.info('Shutting down.');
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
