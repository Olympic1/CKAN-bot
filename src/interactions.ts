import {
  MessageFlags, type AutocompleteInteraction, type ButtonInteraction, type ChatInputCommandInteraction, type Interaction,
  type MessageContextMenuCommandInteraction, type ModalSubmitInteraction
} from 'discord.js';
import type { Context } from './commands/command.ts';

type Respondable = ButtonInteraction | ChatInputCommandInteraction | MessageContextMenuCommandInteraction | ModalSubmitInteraction;

/** Runs the command that belongs to an interaction. Never throws. */
export async function handleInteraction(interaction: Interaction, context: Context): Promise<void> {
  if (interaction.isAutocomplete()) return suggest(interaction, context);
  if (!interaction.isChatInputCommand() && !interaction.isMessageContextMenuCommand() && !interaction.isModalSubmit() && !interaction.isButton()) return;

  const name = interaction.isCommand() ? interaction.commandName : interaction.customId.split(':')[0];
  try {
    const command = context.commands.find(({ data }) => data.name === name);

    if (!command) {
      context.logger.warn(`Unknown command /${name}, run "yarn deploy" to update the registered commands.`);
      await replyPrivately(interaction, 'This command no longer exists.');
      return;
    }

    const isHome = interaction.guildId !== null && context.config.homeGuildIds.includes(interaction.guildId);
    if (command.scope === 'home' && !isHome) {
      await replyPrivately(interaction, 'This command is only available on the CKAN server.');
      return;
    }

    // Everyone shares the limits of GitHub, so one user must not be able to use them up. A completed form is never refused.
    if (!interaction.isModalSubmit() && !context.limiter.allow(interaction.user.id)) {
      await replyPrivately(interaction, 'You are going too fast. Please try again in a moment.');
      return;
    }

    if (interaction.isModalSubmit()) await command.submit?.(interaction, context);
    else if (interaction.isButton()) await command.click?.(interaction, context);
    else if (interaction.isMessageContextMenuCommand()) await command.executeOnMessage?.(interaction, context);
    else await command.execute?.(interaction, context);
  } catch (error) {
    context.logger.error(`Command /${name} failed.`, error);

    // Replying can fail as well, for example when the interaction has expired.
    await replyPrivately(interaction, 'Something went wrong while running this command. Please try again later.')
      .catch((replyError: unknown) => context.logger.error(`Could not report the failure of /${name}.`, replyError));
  }
}

async function suggest(interaction: AutocompleteInteraction, context: Context): Promise<void> {
  try {
    const command = context.commands.find(({ data }) => data.name === interaction.commandName);
    await command?.autocomplete?.(interaction, context);
  } catch (error) {
    // The user can still type a value, so this is not worth reporting to them.
    context.logger.warn(`Suggestions for /${interaction.commandName} failed.`, error);
  }
}

async function replyPrivately(interaction: Respondable, content: string): Promise<void> {
  if (interaction.replied || interaction.deferred) await interaction.followUp({ content, flags: MessageFlags.Ephemeral });
  else await interaction.reply({ content, flags: MessageFlags.Ephemeral });
}
