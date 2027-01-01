import { escapeMarkdown, MessageFlags, SlashCommandBuilder } from 'discord.js';
import type { Watch } from '../database.ts';
import { truncate } from '../format.ts';
import { isTemporary } from '../netkan-messages.ts';
import { searchMods } from '../sources/mods.ts';
import { isUnreachable } from '../welcome.ts';
import type { Command } from './command.ts';
import { findMod } from './mod.ts';

/** Also the most suggestions that Discord can show for /watch remove. */
const MAX_WATCHES = 25;

export const watch: Command = {
  data: new SlashCommandBuilder()
    .setName('watch')
    .setDescription('Receive a direct message when a mod is updated or breaks in CKAN.')
    .addSubcommand(subcommand => subcommand
      .setName('add')
      .setDescription('Watch a mod.')
      .addStringOption(option => option.setName('mod').setDescription('The name of the mod').setRequired(true).setMaxLength(100).setAutocomplete(true)))
    .addSubcommand(subcommand => subcommand
      .setName('remove')
      .setDescription('Stop watching a mod.')
      .addStringOption(option => option.setName('mod').setDescription('The name of the mod').setRequired(true).setMaxLength(100).setAutocomplete(true)))
    .addSubcommand(subcommand => subcommand
      .setName('list')
      .setDescription('Show the mods that you watch.'))
    .addSubcommand(subcommand => subcommand
      .setName('clear')
      .setDescription('Stop watching all mods, and delete what the bot stored about you.'))
    .toJSON(),
  // The bot can only send direct messages to members of a server that it has joined, which it doesn't do elsewhere.
  scope: 'home',

  async execute(interaction, { database, mods, logger }) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const { id: userId } = interaction.user;
    const watches = database.watches(userId);

    switch (interaction.options.getSubcommand()) {
      case 'list':
        await interaction.editReply(watches.length
          ? `You watch ${watches.length} of at most ${MAX_WATCHES} mods:\n${watches.map(own => `- ${label(own)}`).join('\n')}`
          : 'You don\'t watch any mods yet. Add one with `/watch add`.');
        return;

      case 'clear':
        database.deleteWatches(userId);
        await interaction.editReply('Done. You no longer watch any mods, and the bot has deleted what it stored about you.');
        return;

      case 'remove': {
        const query = interaction.options.getString('mod', true).trim().toLowerCase();
        const own = watches.find(candidate => value(candidate).toLowerCase() === query) ?? watches.find(({ modId }) => modId.toLowerCase() === query);
        if (own) database.deleteWatch(own);
        await interaction.editReply(own ? `You no longer watch ${label(own)}.` : 'You don\'t watch that mod. See `/watch list`.');
        return;
      }
    }

    const { found, suggestions } = findMod(await mods.all(), interaction.options.getString('mod', true));
    if (!found) {
      await interaction.editReply(suggestions.length
        ? `Several mods match that name. Did you mean ${suggestions.map(({ id }) => `**${escapeMarkdown(id)}**`).join(', ')}?`
        : 'I could not find that mod in CKAN. Mod names are often written as one word, for example **NearFutureSolar**.');
      return;
    }

    const isBroken = found.failed && !found.frozen && !isTemporary(found.error ?? '');
    const added: Watch = { userId, game: found.game, modId: found.id, version: undefined, broken: isBroken };
    if (watches.some(own => value(own) === value(added))) {
      await interaction.editReply(`You already watch ${label(added)}.`);
      return;
    }
    if (watches.length >= MAX_WATCHES) {
      await interaction.editReply(`You can watch at most ${MAX_WATCHES} mods. Remove one first with \`/watch remove\`.`);
      return;
    }

    // Find out now whether messages arrive, instead of when there is news.
    if (!watches.length) {
      try {
        await interaction.user.send('I will message you here when a mod that you watch is updated or breaks in CKAN. Use `/watch` on the server to change this.');
      } catch (error) {
        if (!isUnreachable(error)) throw error;
        await interaction.editReply('I could not send you a direct message, so you are not watching this mod. Allow direct messages from members of this server and try again.');
        return;
      }
    }

    // If this fails, the first check fills it in.
    const metadata = await mods.latest(found).catch((error: unknown) => {
      logger.warn(`Could not load the metadata of ${found.id}.`, error);
      return undefined;
    });
    database.addWatch({ ...added, version: metadata?.version });
    await interaction.editReply([
      `You now watch ${label(added)}. I will send you a direct message when it is updated or breaks.`,
      isBroken && 'CKAN can not update it right now, see `/mod` for the reason.',
      found.frozen && 'It is frozen, so CKAN does not check it for new versions unless that changes.'
    ].filter(Boolean).join(' '));
  },

  async autocomplete(interaction, { database, mods }) {
    const query = interaction.options.getFocused();
    const choices = interaction.options.getSubcommand() === 'remove'
      ? database.watches(interaction.user.id).filter(({ modId }) => modId.toLowerCase().includes(query.trim().toLowerCase()))
      : searchMods(await mods.all(), query).map(({ id, game }) => ({ modId: id, game }));

    await interaction.respond(choices.slice(0, 25).map(choice => ({
      name: truncate(`${choice.modId}${choice.game === 'ksp2' ? ' (KSP 2)' : ''}`, 100),
      value: value(choice)
    })));
  }
};

function value({ game, modId }: Pick<Watch, 'game' | 'modId'>): string {
  return `${game}:${modId}`;
}

function label({ game, modId }: Watch): string {
  return `**${escapeMarkdown(modId)}**${game === 'ksp2' ? ' (KSP 2)' : ''}`;
}
