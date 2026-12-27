import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import { explainError, netkanEmbeds } from '../netkan-messages.ts';
import type { Command } from './command.ts';

export const broken: Command = {
  data: new SlashCommandBuilder()
    .setName('broken')
    .setDescription('Show the mods that CKAN can not update right now, and why.')
    .toJSON(),
  scope: 'everywhere',

  async execute(interaction, { mods }) {
    await interaction.deferReply();

    // Frozen mods are no longer checked, so their errors are old and nobody has to solve them.
    const failed = (await mods.all()).filter(mod => mod.failed && !mod.frozen);
    const games = new Map(failed.map(({ id, game }) => [id, game]));
    const [first, ...others] = netkanEmbeds(failed.map(({ id, error }) => explainError(id, error ?? 'No reason given.')), games, undefined);

    const embed = first ?? new EmbedBuilder().setColor(0x338333).setDescription('✅ CKAN can process all mods.');
    embed.setTitle(failed.length ? `Mods that CKAN can not update: ${failed.length}` : 'No broken mods');
    if (failed.length) {
      embed.setFooter({ text: `${others.length ? 'Not all of them fit here. ' : ''}Versions that are already in CKAN can still be installed.` });
    }
    await interaction.editReply({ embeds: [embed] });
  }
};
