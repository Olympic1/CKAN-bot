import { PermissionFlagsBits, type Client, type GuildTextBasedChannel } from 'discord.js';
import type { Logger } from './logger.ts';

/** Opens every channel of a setting and leaves out those that are not available. */
export async function openChannels(client: Client<true>, setting: string, ids: readonly string[], logger: Logger): Promise<GuildTextBasedChannel[]> {
  const channels = await Promise.all(ids.map(id => openChannel(client, setting, id, logger)));
  return channels.filter(channel => channel !== undefined);
}

/** How a channel is shown in the log. Channels on different servers often have the same name. */
export function channelLabel(channel: GuildTextBasedChannel): string {
  return `#${channel.name} (${channel.guild.name})`;
}

/** Opens a channel from the configuration. Logs what is wrong and returns undefined if that is not possible. */
export async function openChannel(
  client: Client<true>,
  setting: string,
  id: string,
  logger: Logger,
  permissions: readonly bigint[] = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks]
): Promise<GuildTextBasedChannel | undefined> {
  const channel = await client.channels.fetch(id).catch((error: unknown) => {
    logger.error(`Channel ${id} could not be opened. Check ${setting} and whether the bot can view the channel.`, error);
    return undefined;
  });
  if (!channel) return undefined;

  if (channel.isDMBased() || !channel.isSendable()) {
    logger.error(`${id} in ${setting} is not the ID of a text channel.`);
    return undefined;
  }

  const missing = channel.permissionsFor(client.user)?.missing([...permissions]) ?? [];
  if (missing.length) logger.error(`Missing permissions in #${channel.name} (${setting}): ${missing.join(', ')}.`);
  return channel;
}
