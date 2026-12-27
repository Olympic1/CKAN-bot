import { EmbedBuilder, MessageFlags, OAuth2Scopes, SlashCommandBuilder } from 'discord.js';
import { fullName } from '../sources/issues.ts';
import type { Command } from './command.ts';

export const invite: Command = {
  data: new SlashCommandBuilder()
    .setName('invite')
    .setDescription('Add the commands of this bot to your own server.')
    .toJSON(),
  scope: 'everywhere',

  async execute(interaction) {
    // Without the "bot" scope the bot does not join the server, so it can't see its messages or members.
    const url = `https://discord.com/oauth2/authorize?${new URLSearchParams({
      client_id: interaction.applicationId,
      scope: OAuth2Scopes.ApplicationsCommands
    })}`;
    const repository = `https://github.com/${fullName('CKAN-bot')}`;

    const embed = new EmbedBuilder()
      .setColor(0x117ea6)
      .setTitle('Add the CKAN bot to your server')
      .setURL(url)
      .setDescription([
        'Click the title and choose a server. You need the **Manage Server** permission there.',
        'This only adds commands, such as `/mod` and `/release`. The bot asks for no permissions and can not read messages.',
        `[Terms of service](${repository}/blob/master/TERMS.md) | [Privacy statement](${repository}/blob/master/PRIVACY.md) | [Source code](${repository})`
      ].join('\n\n'));
    await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  }
};
