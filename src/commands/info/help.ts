import { Collection, MessageEmbed } from 'discord.js';
import { ICommand } from '../../structures/Command';

export = {
  name: 'help',
  description: 'Toont al mijn commando\'s met nuttige informatie.',
  category: 'info',
  options: [
    {
      name: 'categorie-of-commando',
      description: 'De categorie of commando waarover je meer info wilt',
      type: 'STRING',
      required: false
    }
  ],

  async execute(client, interaction) {
    // Get the provided category or command
    const catOrCmd = interaction.options.getString('categorie-of-commando', false)?.toLowerCase();

    const categories: Collection<string, string[]> = new Collection();

    // Get all the categories by checking each command
    for (const command of client.commands.values()) {
      // Check if the command has a category and if it's only for the owner
      if (!command.category || command.ownerOnly) continue;

      const category = command.category;

      // Add the command to the category
      if (!categories.has(category)) {
        categories.set(category, [command.name]);
      } else {
        const cmd = categories.get(category);
        cmd?.push(command.name);
      }
    }

    // The HELP_EMBED will only be sent if the user didn't pass any arguments.
    // This is the main help embed that displays each command.
    if (!catOrCmd) {
      const HELP_EMBED = new MessageEmbed()
        .setColor('#338333')
        .setTitle('Help')
        .setDescription('Voor meer informatie over elk commando, typ `/help <commando>`.');

      // Create categories
      for (const category of categories.keys()) {
        HELP_EMBED.addFields({
          name: category,
          value: `\`/help ${category}\``,
          inline: true
        });
      }

      return ['embed', HELP_EMBED];
    }

    // Send the CATEGORY_EMBED once the user has specified a category.
    if (categories.has(catOrCmd)) {
      const commands = categories.get(catOrCmd);

      const CATEGORY_EMBED = new MessageEmbed()
        .setColor('#338333')
        .setTitle(`${catOrCmd.charAt(0).toUpperCase() + catOrCmd.slice(1)} commando's`)
        .setDescription(`\`${commands?.join('`, `')}\``)
        .setFooter({ text: 'Gebruik de  /  prefix vóór elk commando.' });

      return ['embed', CATEGORY_EMBED];
    }

    // When a user sends a second argument, this means they require more information on a specific command.
    const commandName = catOrCmd;
    const command = client.commands.get(commandName);

    // Check if the command exist
    if (!command || command.ownerOnly) return ['reply', `Er is geen commando met de naam \`${commandName}\`. Typ \`/help\` voor meer informatie over mijn commando's.`];

    const { name, description, options } = command;

    // Construct help embed
    let usage = '';
    if (options?.length) {
      for (const option of options) {
        usage += ` \`${option.name}\``;
      }
    }

    const commandUsage = `/${name}` + usage;

    const COMMAND_EMBED = new MessageEmbed()
      .setColor('#338333')
      .setTitle(`${name} commando`)
      .addFields(
        {
          name: 'Beschrijving',
          value: description
        },
        {
          name: 'Gebruik',
          value: commandUsage
        }
      );

    return ['embed', COMMAND_EMBED];
  }
} as ICommand