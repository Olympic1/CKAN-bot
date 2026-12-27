import 'dotenv/config';
import { BotClient } from './structures/BotClient';
import { IHandler } from './structures/IHandler';
import { handleException, handleRejection, handleWarning } from './utils/functions';
import { validateEnv } from './utils/validateEnv';

(async () => {
  // Validate environment variables
  if (!validateEnv()) return;

  // Create the bot
  const client = new BotClient({ intents: ['GUILDS', 'GUILD_MEMBERS', 'GUILD_MESSAGES'] });

  // Register the events
  const handler: IHandler = await require('./handlers/eventHandler');
  await handler.execute(client);

  // Handle errors
  process.on('unhandledRejection', handleRejection);
  process.on('uncaughtExceptionMonitor', handleException);
  process.on('warning', handleWarning);

  // Log the bot in to Discord
  return client.login(process.env.DISCORD_TOKEN)
    .catch(error => client.logger.error('Er is een fout opgetreden bij het inloggen op Discord.', error));
})();