import { EmbedBuilder, MessageFlags, SlashCommandBuilder } from 'discord.js';
import type { Command } from './command.ts';

export const help: Command = {
  data: new SlashCommandBuilder()
    .setName('help')
    .setDescription('Show what this bot can do.')
    .toJSON(),
  scope: 'everywhere',

  async execute(interaction, { commands, config }) {
    const isHome = interaction.guildId !== null && config.homeGuildIds.includes(interaction.guildId);
    const available = commands
      .filter(command => isHome || command.scope === 'everywhere')
      .filter(({ data: { default_member_permissions: required } }) => !required || interaction.memberPermissions?.has(BigInt(required)));

    const embed = new EmbedBuilder()
      .setColor(0x117ea6)
      .setTitle('CKAN bot')
      .setDescription(available.map(({ data, usage }) => usage ?? `**/${data.name}** - ${'description' in data ? data.description : ''}`).join('\n'));

    await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  }
};
