import { MessageEmbed } from 'discord.js';
import { ICommand } from '../../structures/Command';

export = {
  name: 'ping',
  description: 'Toont de latentie van de bot.',
  category: 'info',

  async execute(client, interaction) {
    const msg = await interaction.reply({ content: 'Pong!', fetchReply: true });
    const apiLatency = msg.createdTimestamp - interaction.createdTimestamp;
    const wsLatency = client.ws.ping;

    const PING_EMBED = new MessageEmbed()
      .setColor('GREEN')
      .setTitle('Pong')
      .addFields(
        {
          name: '📶 **|** API',
          value: `${apiLatency}ms`,
          inline: true
        },
        {
          name: '🌐 **|** Websocket',
          value: `${wsLatency}ms`,
          inline: true
        }
      );

    return ['edit', PING_EMBED];
  }
} as ICommand