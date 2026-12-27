import { CommandInteraction, PermissionString } from 'discord.js';
import { UserDoc, userModel } from '../../models/userModel';
import { IEvent } from '../../structures/IEvent';
import { formatToDuration } from '../../utils/functions';

export = {
  name: 'interactionCreate',

  async execute(client, interaction: CommandInteraction) {
    if (!client.application?.owner) await client.application?.fetch();

    // Check if the interaction was sent by a user inside a server
    if (interaction.user.bot) return;
    if (!interaction.isCommand()) return;
    if (!interaction.inCachedGuild()) return;

    // Search the user in our database. If we didn't find the user, create a profile for him.
    let profileData: UserDoc;
    try {
      profileData = await userModel.findOne({ _id: interaction.user.id }) ?? await userModel.create({ _id: interaction.user.id });
    } catch (error) {
      client.logger.error('Er is een fout opgetreden bij het toevoegen van een gebruiker aan de database.', error);
      return interaction.reply({ content: 'Er is iets fout gegaan. Voer uw commando opnieuw in.', ephemeral: true });
    }

    try {
      // Get the slash command
      const commandName = interaction.commandName;
      const command = client.commands.get(commandName);

      // Check if the command exist
      if (!command) return interaction.reply({ content: `Er is geen commando met de naam \`${commandName}\`. Typ \`/help\` voor meer informatie over mijn commando's.`, ephemeral: true });

      // If the command is only for the bot owner, check if the user is the owner
      const isBotOwner = interaction.user.id === client.application.owner?.id;
      if (command.options.ownerOnly && !isBotOwner) return interaction.reply({ content: 'Dit commando kan enkel worden uitgevoerd door de bot eigenaar.', ephemeral: true });

      // Check if the bot has the correct permissions
      if (command.options.botPermissions?.length) {
        const neededPerms: PermissionString[] = [];

        for (const perm of command.options.botPermissions) {
          if (!interaction.guild.me?.permissions.has(perm)) neededPerms.push(perm);
        }

        // Send a message if the bot lacks a permission
        if (neededPerms.length) return interaction.reply({ content: `Ik mis de volgende permissies: \`${neededPerms}\`. Neem contact op met de serverbeheerders.`, ephemeral: true });
      }

      // Check if user has the correct permissions
      if (command.options.userPermissions?.length) {
        const neededPerms: PermissionString[] = [];

        for (const perm of command.options.userPermissions) {
          if (!interaction.memberPermissions.has(perm)) neededPerms.push(perm);
        }

        // Send a message if the user lacks a permission
        if (neededPerms.length) return interaction.reply({ content: `Je mist de volgende permissies: \`${neededPerms}\`.`, ephemeral: true });
      }

      // Check if the command has a cooldown
      if (command.options.cooldown) {
        const cooldown = profileData.cooldowns.find(cd => cd.guildId === interaction.guild.id && cd.name === command.name);

        // Check if the user already has a cooldown for this command
        if (cooldown) {
          const left = command.options.cooldown * 1000 - (Date.now() - new Date(cooldown.date).getTime());

          // Check if the command is still on cooldown
          if (left > 0) {
            const seconds = Math.ceil(left / 1000);
            const time = formatToDuration(seconds);
            return interaction.reply({ content: `Je moet nog ${time} wachten voordat je dit commando opnieuw kunt gebruiken.`, ephemeral: true });
          }

          // Remove the expired cooldown for the user
          profileData.cooldowns = profileData.cooldowns.filter(cd => cd.guildId !== interaction.guild.id || cd.name !== command.name);
          await profileData.save();
        }

        // Add a cooldown for the user
        profileData.cooldowns.push({
          guildId: interaction.guild.id,
          name: command.name,
          date: new Date(Date.now())
        });

        await profileData.save();
      }

      // Execute the command
      await command.execute(interaction);
    } catch (error) {
      client.logger.error(`Er is een fout opgetreden bij het uitvoeren van het commando '${interaction.commandName}'.`, error);
      await interaction.reply({ content: `Er is een fout opgetreden bij het uitvoeren van dat commando! Neem contact op met <@${client.application.owner?.id}>.`, ephemeral: true });
    }
  }
} as IEvent