import { REST, Routes, type APIApplication } from 'discord.js';
import { commands } from './commands/index.ts';
import { loadConfig } from './config.ts';
import { planDeployment } from './deployment.ts';

try {
  const config = loadConfig(process.env);
  const { global, home } = planDeployment(commands, process.argv.includes('--global'));

  const rest = new REST().setToken(config.token);
  const { id } = await rest.get(Routes.currentApplication()) as APIApplication;

  await rest.put(Routes.applicationGuildCommands(id, config.homeGuildId), { body: home });
  console.info(`Registered ${home.length} command(s) on the home server.`);

  if (global) {
    await rest.put(Routes.applicationCommands(id), { body: global });
    console.info(`Registered ${global.length} command(s) for all servers.`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
