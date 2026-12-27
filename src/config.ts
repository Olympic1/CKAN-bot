import { isLogLevel, type LogLevel } from './logger.ts';

export interface Config {
  token: string;
  /** The CKAN Discord server, the only place where 'home' commands are available. */
  homeGuildId: string;
  /** Where new CKAN releases are announced. */
  releaseChannelId: string | undefined;
  /** Where errors of the bot are reported. */
  alertChannelId: string | undefined;
  /** Custom emoji for release messages, written like <:name:id>. */
  releaseEmoji: string | undefined;
  /** Raises GitHub's limit on the number of requests. */
  githubToken: string | undefined;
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
  else if (!isDiscordId(homeGuildId)) problems.push('HOME_GUILD_ID is not a valid Discord server ID.');

  const releaseChannelId = env['RELEASE_CHANNEL_ID']?.trim() || undefined;
  if (releaseChannelId && !isDiscordId(releaseChannelId)) problems.push('RELEASE_CHANNEL_ID is not a valid Discord channel ID.');

  const alertChannelId = env['ALERT_CHANNEL_ID']?.trim() || undefined;
  if (alertChannelId && !isDiscordId(alertChannelId)) problems.push('ALERT_CHANNEL_ID is not a valid Discord channel ID.');

  const releaseEmoji = env['RELEASE_EMOJI']?.trim() || undefined;
  if (releaseEmoji && !/^<a?:\w+:\d{17,20}>$/.test(releaseEmoji)) problems.push('RELEASE_EMOJI must look like <:name:id>.');

  const logLevel = env['LOG_LEVEL']?.trim() || 'info';
  if (!isLogLevel(logLevel)) problems.push('LOG_LEVEL must be debug, info, warn or error.');

  if (problems.length || !isLogLevel(logLevel)) {
    throw new Error(`Invalid configuration, see .env.example:\n- ${problems.join('\n- ')}`);
  }

  return {
    token,
    homeGuildId,
    releaseChannelId,
    alertChannelId,
    releaseEmoji,
    githubToken: env['GITHUB_TOKEN']?.trim() || undefined,
    databasePath: env['DATABASE_PATH']?.trim() || 'data/ckan-bot.db',
    logLevel
  };
}

function isDiscordId(value: string): boolean {
  return /^\d{17,20}$/.test(value);
}
