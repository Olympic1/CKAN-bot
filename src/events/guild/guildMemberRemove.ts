import { GuildMember } from 'discord.js';
import { userModel } from '../../models/userModel';
import { IEvent } from '../../structures/IEvent';

export = {
  name: 'guildMemberRemove',

  async execute(client, member: GuildMember) {
    try {
      if (!member) return;
      if (member.user.bot) return;

      // Delete a database profile when a user leaves a guild or if the user gets kicked/banned
      await userModel.findOneAndDelete({ _id: member.id });
    } catch (error) {
      client.logger.error('Er is een fout opgetreden bij het verwijderen van een gebruiker uit de database.', error);
    }
  }
} as IEvent