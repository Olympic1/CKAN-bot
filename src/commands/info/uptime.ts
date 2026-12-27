import { MessageEmbed } from 'discord.js';
import { ICommand } from '../../structures/Command';
import { formatToTimestamp, formatToRelativeTime } from '../../utils/functions';

export = {
  name: 'uptime',
  description: 'Toont hoelang de bot al beschikbaar is.',
  category: 'info',

  async execute(client, interaction) {
    const botUptime = Date.now() - client.uptime;
    const date = formatToTimestamp(botUptime);
    const relative = formatToRelativeTime(botUptime);
    const footer = `Enceladus | Hosted by Heroku | Laatst gestart ${relative}`;

    const UPTIME_EMBED = new MessageEmbed()
      .setColor('AQUA')
      .setTitle('Uptime')
      .setDescription(`${date}`)
      .setFooter({ text: footer });

    return ['embed', UPTIME_EMBED];
  }
} as ICommand