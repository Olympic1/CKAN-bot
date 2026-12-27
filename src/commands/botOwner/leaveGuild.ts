import { ICommand } from '../../structures/Command';

export = {
  name: 'leave-guild',
  description: 'Laat de bot een gilde verlaten.',
  category: 'botOwner',
  ownerOnly: true,
  options: [
    {
      name: 'server-id',
      description: 'Het ID van de gilde',
      type: 'STRING',
      required: true
    }
  ],

  async execute(client, interaction) {
    // Search for the guild
    const guildId = interaction.options.getString('server-id', true);
    const guild = client.guilds.cache.find(g => g.id === guildId);

    // Check if we found the guild
    if (!guild) return ['reply', 'Gilde werd niet gevonden.'];

    // Leave the guild
    await guild.leave();

    return ['reply', `Succesvol de gilde **${guild.name}** verlaten.`];
  }
} as ICommand