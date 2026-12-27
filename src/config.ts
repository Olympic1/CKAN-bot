import { isLogLevel, type LogLevel } from './logger.ts';

export interface Config {
  token: string;
  /** The servers where 'home' commands are available: the CKAN server and any test servers. */
  homeGuildIds: string[];
  /** Where new CKAN releases are announced. */
  releaseChannelIds: string[];
  /** Where errors of the bot are reported. */
  alertChannelIds: string[];
  /** Where members can ask for help, at most one channel per server. */
  supportChannelIds: string[];
  /** Whether new members receive a direct message. */
  welcomeEnabled: boolean;
  /** Where the NetKAN bot posts its messages, and where the summaries of those go. Either both are set or neither. */
  netkanChannelId: string | undefined;
  netkanSummaryChannelId: string | undefined;
  /** The least number of hours between two summaries. */
  netkanSummaryHours: number;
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

  const channelIds = (name: string) => {
    const ids = splitList(env[name]);
    if (!ids.every(isDiscordId)) problems.push(`${name} is not a valid Discord channel ID, or a list of them separated by commas.`);
    return ids;
  };
  const releaseChannelIds = channelIds('RELEASE_CHANNEL_ID');
  const alertChannelIds = channelIds('ALERT_CHANNEL_ID');
  const supportChannelIds = channelIds('SUPPORT_CHANNEL_ID');

  const welcomeEnabled = env['WELCOME_ENABLED']?.trim().toLowerCase() || 'false';
  if (!['true', 'false'].includes(welcomeEnabled)) problems.push('WELCOME_ENABLED must be true or false.');

  const netkanChannelId = env['NETKAN_CHANNEL_ID']?.trim() || undefined;
  const netkanSummaryChannelId = env['NETKAN_SUMMARY_CHANNEL_ID']?.trim() || undefined;
  if (netkanChannelId && !isDiscordId(netkanChannelId)) problems.push('NETKAN_CHANNEL_ID is not a valid Discord channel ID.');
  if (netkanSummaryChannelId && !isDiscordId(netkanSummaryChannelId)) problems.push('NETKAN_SUMMARY_CHANNEL_ID is not a valid Discord channel ID.');
  if (!netkanChannelId !== !netkanSummaryChannelId) problems.push('NETKAN_CHANNEL_ID and NETKAN_SUMMARY_CHANNEL_ID must be set together.');

  const netkanSummaryHours = env['NETKAN_SUMMARY_HOURS']?.trim() || '6';
  if (!/^\d{1,3}$/.test(netkanSummaryHours) || Number(netkanSummaryHours) > 168) problems.push('NETKAN_SUMMARY_HOURS must be a whole number from 0 to 168.');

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
    releaseChannelIds,
    alertChannelIds,
    supportChannelIds,
    netkanChannelId,
    netkanSummaryChannelId,
    netkanSummaryHours: Number(netkanSummaryHours),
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
