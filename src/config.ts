import { isLogLevel, type LogLevel } from './logger.ts';

export interface Config {
  token: string;
  /** The servers where 'home' commands are available: the CKAN server and any test servers. */
  homeGuildIds: string[];
  /** Where new CKAN releases are announced. */
  releaseChannelId: string | undefined;
  /** Where errors of the bot are reported. */
  alertChannelId: string | undefined;
  /** Where members can ask for help, at most one channel per server. */
  supportChannelIds: string[];
  /** Whether new members receive a direct message. */
  welcomeEnabled: boolean;
  /** Where the NetKAN bot posts its messages, and where the summaries of those go. Either both are set or neither. */
  netkanChannelId: string | undefined;
  netkanSummaryChannelId: string | undefined;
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

  const homeGuildIds = splitList(env['HOME_GUILD_ID']);
  if (!homeGuildIds.length) problems.push('HOME_GUILD_ID is missing.');
  else if (!homeGuildIds.every(isDiscordId)) problems.push('HOME_GUILD_ID is not a valid Discord server ID, or a list of them separated by commas.');

  const releaseChannelId = env['RELEASE_CHANNEL_ID']?.trim() || undefined;
  if (releaseChannelId && !isDiscordId(releaseChannelId)) problems.push('RELEASE_CHANNEL_ID is not a valid Discord channel ID.');

  const alertChannelId = env['ALERT_CHANNEL_ID']?.trim() || undefined;
  if (alertChannelId && !isDiscordId(alertChannelId)) problems.push('ALERT_CHANNEL_ID is not a valid Discord channel ID.');

  const supportChannelIds = splitList(env['SUPPORT_CHANNEL_ID']);
  if (!supportChannelIds.every(isDiscordId)) problems.push('SUPPORT_CHANNEL_ID is not a valid Discord channel ID, or a list of them separated by commas.');

  const welcomeEnabled = env['WELCOME_ENABLED']?.trim().toLowerCase() || 'false';
  if (!['true', 'false'].includes(welcomeEnabled)) problems.push('WELCOME_ENABLED must be true or false.');

  const netkanChannelId = env['NETKAN_CHANNEL_ID']?.trim() || undefined;
  const netkanSummaryChannelId = env['NETKAN_SUMMARY_CHANNEL_ID']?.trim() || undefined;
  if (netkanChannelId && !isDiscordId(netkanChannelId)) problems.push('NETKAN_CHANNEL_ID is not a valid Discord channel ID.');
  if (netkanSummaryChannelId && !isDiscordId(netkanSummaryChannelId)) problems.push('NETKAN_SUMMARY_CHANNEL_ID is not a valid Discord channel ID.');
  if (!netkanChannelId !== !netkanSummaryChannelId) problems.push('NETKAN_CHANNEL_ID and NETKAN_SUMMARY_CHANNEL_ID must be set together.');

  const releaseEmoji = env['RELEASE_EMOJI']?.trim() || undefined;
  if (releaseEmoji && !/^<a?:\w+:\d{17,20}>$/.test(releaseEmoji)) problems.push('RELEASE_EMOJI must look like <:name:id>.');

  const logLevel = env['LOG_LEVEL']?.trim() || 'info';
  if (!isLogLevel(logLevel)) problems.push('LOG_LEVEL must be debug, info, warn or error.');

  if (problems.length || !isLogLevel(logLevel)) {
    throw new Error(`Invalid configuration, see .env.example:\n- ${problems.join('\n- ')}`);
  }

  return {
    token,
    homeGuildIds,
    releaseChannelId,
    alertChannelId,
    supportChannelIds,
    netkanChannelId,
    netkanSummaryChannelId,
    welcomeEnabled: welcomeEnabled === 'true',
    releaseEmoji,
    githubToken: env['GITHUB_TOKEN']?.trim() || undefined,
    databasePath: env['DATABASE_PATH']?.trim() || 'data/ckan-bot.db',
    logLevel
  };
}

function splitList(value: string | undefined): string[] {
  return [...new Set((value ?? '').split(',').map(id => id.trim()).filter(Boolean))];
}

function isDiscordId(value: string): boolean {
  return /^\d{17,20}$/.test(value);
}
