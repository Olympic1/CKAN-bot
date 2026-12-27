import { isLogLevel, type LogLevel } from './logger.ts';

export interface Config {
  token: string;
  /** The CKAN Discord server, the only place where 'home' commands are available. */
  homeGuildId: string;
  databasePath: string;
  logLevel: LogLevel;
}

/** Reads the configuration and reports every problem at once. */
export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const problems: string[] = [];

  const token = env['DISCORD_TOKEN']?.trim() ?? '';
  if (!token) problems.push('DISCORD_TOKEN is missing.');

  const homeGuildId = env['HOME_GUILD_ID']?.trim() ?? '';
  if (!homeGuildId) problems.push('HOME_GUILD_ID is missing.');
  else if (!/^\d{17,20}$/.test(homeGuildId)) problems.push('HOME_GUILD_ID is not a valid Discord server ID.');

  const logLevel = env['LOG_LEVEL']?.trim() || 'info';
  if (!isLogLevel(logLevel)) problems.push('LOG_LEVEL must be debug, info, warn or error.');

  if (problems.length || !isLogLevel(logLevel)) {
    throw new Error(`Invalid configuration, see .env.example:\n- ${problems.join('\n- ')}`);
  }

  return { token, homeGuildId, databasePath: env['DATABASE_PATH']?.trim() || 'data/ckan-bot.db', logLevel };
}
