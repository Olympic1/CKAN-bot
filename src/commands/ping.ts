import { SlashCommandBuilder } from 'discord.js';
import type { Command } from './command.ts';

export const ping: Command = {
  data: new SlashCommandBuilder()
    .setName('ping')
    .setDescription('Check whether the bot is responding.')
    .toJSON(),
  scope: 'everywhere',

  async execute(interaction) {
    const response = await interaction.reply({ content: 'Pinging...', withResponse: true });
    const repliedAt = response.resource?.message?.createdTimestamp ?? Date.now();

    // The gateway latency is -1 until the first heartbeat was answered.
    const gateway = interaction.client.ws.ping;

    await interaction.editReply(
      `Pong! Response: ${repliedAt - interaction.createdTimestamp} ms, gateway: ${gateway < 0 ? 'not measured yet' : `${gateway} ms`}.`
    );
  }
};
