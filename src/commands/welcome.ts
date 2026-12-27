import { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { isUnreachable, supportChannel, welcomeButtonMessage, welcomeText } from '../welcome.ts';
import type { Command } from './command.ts';

export const welcome: Command = {
  data: new SlashCommandBuilder()
    .setName('welcome')
    .setDescription('Manage the welcome message for new members.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand(subcommand => subcommand
      .setName('preview')
      .setDescription('Send the welcome message to yourself.'))
    .addSubcommand(subcommand => subcommand
      .setName('button')
      .setDescription('Post a message in this channel with a button that shows the welcome message.'))
    .toJSON(),
  scope: 'home',

  async execute(interaction, { config }) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    if (interaction.options.getSubcommand() === 'button') {
      const { channel, appPermissions } = interaction;
      if (!channel?.isSendable() || !appPermissions.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages])) {
        await interaction.editReply('I am not allowed to send messages in this channel.');
        return;
      }
      await channel.send(welcomeButtonMessage());
      await interaction.editReply('The message has been posted. Delete it if you no longer need it.');
      return;
    }

    try {
      await interaction.user.send(welcomeText(interaction.user.displayName, supportChannel(config, interaction.guild)));
    } catch (error) {
      if (!isUnreachable(error)) throw error;
      await interaction.editReply('I could not send you a direct message. Allow direct messages from members of this server and try again.');
      return;
    }
    await interaction.editReply(`Sent, check your direct messages. New members ${config.welcomeEnabled
      ? 'receive this message as well.'
      : 'do **not** receive this message yet, as `WELCOME_ENABLED` is off.'}`);
  },

  async click(interaction, { config }) {
    await interaction.reply({
      content: welcomeText(interaction.user.displayName, supportChannel(config, interaction.guild)),
      flags: MessageFlags.Ephemeral
    });
  }
};
