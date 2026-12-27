import { Guild } from 'discord.js';
import { guildModel } from '../../models/guildModel';
import { userModel } from '../../models/userModel';
import { IEvent } from '../../structures/IEvent';

export = {
  name: 'guildDelete',

  async execute(client, guild: Guild) {
    try {
      if (!guild) return;

      // Delete a database profile when the bot leaves a guild or if the guild gets deleted
      await guildModel.findOneAndDelete({ _id: guild.id });

      // Delete all the references to the guild in user.cooldowns
      await userModel.updateMany(
        { },
        { $pull: { cooldowns: { guildId: guild.id } } }
      );
    } catch (error) {
      client.logger.error('Er is een fout opgetreden bij het verwijderen van een gilde uit de database.', error);
    }
  }
} as IEvent