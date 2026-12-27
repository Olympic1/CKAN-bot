import { ApplicationCommandData } from 'discord.js';
import { readdirSync } from 'fs';
import { Command } from '../structures/Command';
import { IHandler } from '../structures/IHandler';

export = {
  async execute(client) {
    // Get all the folders in 'commands/'
    const commandFolders = readdirSync('./dist/commands');

    for (const folder of commandFolders) {
      // Get all the JavaScript files in the folder
      const commandFiles = readdirSync(`./dist/commands/${folder}`).filter(file => file.endsWith('.js'));

      // Add all the found commands
      for (const file of commandFiles) {
        // Delete the cached version
        delete require.cache[file];

        const command: Command = await require(`../commands/${folder}/${file}`);

        // Check if the command exists
        if (!command) continue;

        const { name, execute } = command;
        const { description, category, cooldown, options } = command.options;
        let commandError = false;

        // Check if the command has a name
        if (!name) {
          client.logger.error(`Het commando in "${file}" heeft geen naam ingesteld.`);
          commandError = true;
        }

        // Check if the command has a description
        if (!description) {
          client.logger.error(`Het commando "${name}" heeft geen beschrijving ingesteld.`);
          commandError = true;
        }

        // Check if the command has a category
        if (!category) {
          client.logger.warn(`Het commando "${name}" heeft geen categorie ingesteld.`);
        }

        // Check that the cooldown is not lower than 0
        if ((cooldown || 0) < 0) {
          client.logger.error(`Het commando "${name}" heeft de cooldown lager ingesteld dan 0.`);
          commandError = true;
        }

        // Check that the options are not greater than 25
        if (options && options.length > 25) {
          client.logger.error(`Het commando "${name}" heeft meer dan 25 opties ingesteld.`);
          commandError = true;
        }

        // Check if the command has an execute function
        if (!execute) {
          client.logger.error(`Het commando "${name}" heeft geen execute functie ingesteld.`);
          commandError = true;
        }

        // Check if there were any errors
        if (commandError) continue;

        // Set up the options
        if (options?.length) {
          for (const option of options) {
            const newName = option.name;
            option.name = newName.replace(/ +/g, '-').toLowerCase();
          }
        }

        // Setup slash command
        const data: ApplicationCommandData = {
          name: name,
          description: description,
          type: 'CHAT_INPUT',
          options: options || []
        };

        // Register the slash command
        const guild = process.env.NODE_ENV !== 'production' ? await client.guilds.fetch('737211146943332462') : client.application;
        await guild.commands.create(data);

        // Add command to the bot
        client.commands.set(name, command);
      }
    }
  }
} as IHandler