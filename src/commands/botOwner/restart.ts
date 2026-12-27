import Heroku from 'heroku-client';
import { ICommand } from '../../structures/Command';

export = {
  name: 'restart',
  description: 'Herstart de bot.',
  cooldown: 300,
  category: 'botOwner',
  ownerOnly: true,

  async execute(client, interaction) {
    // Validate environment variables
    if (!process.env.HEROKU_OAUTH) return ['reply', 'De Heroku authenticatie token ontbreekt in het .env bestand.'];
    if (!process.env.ERROR_LOGS_CHANNEL_ID) return ['reply', 'Het ID van het foutmeldingskanaal ontbreekt in het .env bestand.'];

    // Get the log channel
    const channelId = process.env.ERROR_LOGS_CHANNEL_ID;
    const channel = client.channels.cache.get(channelId) || await client.channels.fetch(channelId);

    // Check if the channel is a text channel and that the bot has permissions
    if (!channel || !channel.isText() || channel.type === 'DM') return;
    if (!channel.permissionsFor(client.user)?.has('SEND_MESSAGES')) return ['reply', 'Ik heb geen permissies om berichten te sturen in het foutmeldingskanaal.'];

    await channel.send('Opnieuw opstarten...');

    // Restart the dyno's on Heroku
    const heroku = new Heroku({ token: process.env.HEROKU_OAUTH });
    await heroku.delete('/apps/ckan-bot/dynos');

    return ['reply', 'Commando uitgevoerd.'];
  }
} as ICommand