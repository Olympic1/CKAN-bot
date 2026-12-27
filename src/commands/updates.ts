import { EmbedBuilder, escapeMarkdown, SlashCommandBuilder, time, TimestampStyles } from 'discord.js';
import { formatVersion, truncate } from '../format.ts';
import type { ModMetadata } from '../sources/mods.ts';
import type { Command } from './command.ts';

const COUNT = 15;

export const updates: Command = {
  data: new SlashCommandBuilder()
    .setName('updates')
    .setDescription('Show the mods that were released or updated most recently.')
    .toJSON(),
  scope: 'everywhere',

  async execute(interaction, { mods, logger }) {
    await interaction.deferReply();

    const newest = (await mods.all())
      .flatMap(mod => mod.releasedAt && mod.releasedAt.getTime() <= Date.now() ? [{ ...mod, releasedAt: mod.releasedAt }] : [])
      .sort((a, b) => b.releasedAt.getTime() - a.releasedAt.getTime())
      .slice(0, COUNT);

    // The list of all mods can be hours old, which is too old for mods that were just updated.
    const lines = await Promise.all(newest.map(async mod => {
      const metadata = await mods.latest(mod).catch((error: unknown) => {
        logger.warn(`Could not load the metadata of ${mod.id}.`, error);
        return undefined;
      });
      return [
        `- **${escapeMarkdown(truncate(metadata?.name ?? mod.id, 80))}**`,
        // If the new version failed, the metadata is still that of the previous one.
        !mod.failed && metadata && escapeMarkdown(truncate(formatVersion(metadata.version), 30)),
        metadata && byAuthors(metadata),
        mod.game === 'ksp2' && '[KSP 2]',
        `- ${time(mod.releasedAt, TimestampStyles.RelativeTime)}`,
        mod.failed && '❌ not available in CKAN yet'
      ].filter(Boolean).join(' ');
    }));

    await interaction.editReply({
      embeds: [new EmbedBuilder()
        .setColor(0x117ea6)
        .setTitle('Latest mod updates')
        .setDescription(`${lines.join('\n') || 'No updates found.'}\n\nUse \`/mod\` to see more about one of them.`)]
    });
  }
};

function byAuthors({ authors: [first, ...others] }: ModMetadata): string | undefined {
  return first && `by ${escapeMarkdown(truncate(first, 40))}${others.length ? ` and ${others.length} more` : ''}`;
}
