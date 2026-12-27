import { GuildMember } from 'discord.js';
import { userModel } from '../../models/userModel';
import { IEvent } from '../../structures/IEvent';

export = {
  name: 'guildMemberAdd',

  async execute(client, member: GuildMember) {
    try {
      if (!member) return;
      if (member.user.bot) return;

      // Create a database profile when a user joins the guild
      await userModel.create({ _id: member.id });
    } catch (error) {
      client.logger.error('Er is een fout opgetreden bij het toevoegen van een gebruiker aan de database.', error);
    }
  }
} as IEvent