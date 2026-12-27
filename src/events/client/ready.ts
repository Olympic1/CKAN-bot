import { ActivitiesOptions } from 'discord.js';
import { IEvent } from '../../structures/IEvent';
import { IHandler } from '../../structures/IHandler';

export = {
  name: 'ready',
  once: true,

  async execute(client) {
    if (!client.application?.owner) await client.application?.fetch();

    // Get counts
    const guildCount = client.guilds.cache.size;
    const memberCount = client.guilds.cache.reduce((a, g) => a + g.memberCount, 0);

    // Possible statuses
    const statuses: ActivitiesOptions[] = [
      {
        name: '/help',
        type: 'LISTENING'
      },
      {
        name: `${guildCount} servers`,
        type: 'WATCHING'
      },
      {
        name: `${memberCount} users`,
        type: 'WATCHING'
      },
      {
        name: 'https://discord.gg/Ypt9cwsf48',
        type: 'WATCHING'
      }
    ];

    const guild = process.env.NODE_ENV !== 'production' ? await client.guilds.fetch('737211146943332462') : client.application;
    await guild.commands.set([]);

    // Register the commands
    const handler: IHandler = await require('../../handlers/commandHandler');
    await handler.execute(client);

    // Change status every minute
    setInterval(() => {
      const status = statuses[Math.floor(Math.random() * statuses.length)];

      client.user.setActivity(status);
    }, 60_000);

    // Show that the bot is logged in and ready to use
    client.logger.info(`Bot is online op ${client.guilds.cache.size} servers.`);
  }
} as IEvent