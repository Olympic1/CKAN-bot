import { REST, Routes, type APIApplication } from 'discord.js';
import { commands } from './commands/index.ts';
import { loadConfig } from './config.ts';
import { planDeployment } from './deployment.ts';

try {
  const config = loadConfig(process.env);
  const { global, home } = planDeployment(commands, process.argv.includes('--global'));

  const rest = new REST().setToken(config.token);
  const { id } = await rest.get(Routes.currentApplication()) as APIApplication;

  for (const guildId of config.homeGuildIds) {
    try {
      await rest.put(Routes.applicationGuildCommands(id, guildId), { body: home });
      console.info(`Registered ${home.length} command(s) on server ${guildId}.`);
    } catch (error) {
      // Usually the bot has not been added to this server yet, which should not hold back the others.
      console.error(`Could not register commands on server ${guildId}. Has the bot been added to it? ${error instanceof Error ? error.message : String(error)}`);
      process.exitCode = 1;
    }
  }

  if (global) {
    await rest.put(Routes.applicationCommands(id), { body: global });
    console.info(`Registered ${global.length} command(s) for all servers.`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
