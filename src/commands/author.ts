import { EmbedBuilder, escapeMarkdown, SlashCommandBuilder } from 'discord.js';
import { formatVersion, truncate } from '../format.ts';
import { authorKey, groupByAuthor, searchAuthors, type Author } from '../sources/catalog.ts';
import type { Command, Context } from './command.ts';

const MAX_MODS = 20;
const MAX_FAILED = 10;

export const author: Command = {
  data: new SlashCommandBuilder()
    .setName('author')
    .setDescription('Show the mods of an author.')
    .addStringOption(option => option
      .setName('name')
      .setDescription('The name of the author')
      .setRequired(true)
      .setMaxLength(100)
      .setAutocomplete(true))
    .toJSON(),
  scope: 'everywhere',

  async execute(interaction, { catalog, mods, logger }) {
    const query = interaction.options.getString('name', true);
    await interaction.deferReply();

    const matches = searchAuthors(groupByAuthor(await catalog.all()), query);
    const [best, ...others] = matches;
    if (best && (matches.length === 1 || authorKey(best.name) === authorKey(query))) {
      const embed = authorEmbed(best, await loadDownloads({ mods, logger }), await loadStatuses({ mods, logger }));
      // Some authors are listed under several names.
      if (others.length) embed.setFooter({ text: truncate(`Similar names: ${others.slice(0, 5).map(({ name }) => name).join(', ')}`, 2048) });
      await interaction.editReply({ embeds: [embed] });
      return;
    }

    await interaction.editReply(matches.length
      ? `Several authors match that name. Did you mean ${matches.slice(0, 5).map(({ name }) => `**${escapeMarkdown(name)}**`).join(', ')}?`
      : 'I could not find an author with that name in CKAN.');
  },

  async autocomplete(interaction, { catalog }) {
    const matches = searchAuthors(groupByAuthor(await catalog.all()), interaction.options.getFocused());
    await interaction.respond(matches
      .filter(({ name }) => name.length <= 100)
      .slice(0, 25)
      .map(({ name, mods }) => ({ name: truncate(`${name} (${mods.length} ${mods.length === 1 ? 'mod' : 'mods'})`, 100), value: name })));
  }
};

type Downloads = Record<'ksp' | 'ksp2', Readonly<Record<string, number>>>;

/** Only used for sorting and as extra information, so the command also works without it. */
async function loadDownloads({ mods, logger }: Pick<Context, 'mods' | 'logger'>): Promise<Downloads> {
  const load = (game: 'ksp' | 'ksp2') => mods.downloads(game).catch((error: unknown) => {
    logger.warn('Could not load the download counts.', error);
    return {};
  });
  const [ksp, ksp2] = await Promise.all([load('ksp'), load('ksp2')]);
  return { ksp, ksp2 };
}

type Status = 'failed' | 'frozen';

/** Mods without problems are left out. Also only extra information. */
async function loadStatuses({ mods, logger }: Pick<Context, 'mods' | 'logger'>): Promise<Map<string, Status>> {
  try {
    // Frozen mods are no longer checked, so an error of one of those is old.
    return new Map((await mods.all()).flatMap(({ id, game, frozen, failed }): [string, Status][] =>
      frozen ? [[`${game}:${id}`, 'frozen']] : failed ? [[`${game}:${id}`, 'failed']] : []));
  } catch (error) {
    logger.warn('Could not load the statuses of the mods.', error);
    return new Map();
  }
}

function authorEmbed({ name, mods }: Author, downloads: Downloads, statuses: ReadonlyMap<string, Status>): EmbedBuilder {
  const sorted = mods
    .map(mod => ({ ...mod, downloads: downloads[mod.game][mod.id] ?? 0, status: statuses.get(`${mod.game}:${mod.id}`) }))
    .sort((a, b) => b.downloads - a.downloads || a.name.localeCompare(b.name));
  const total = sorted.reduce((sum, mod) => sum + mod.downloads, 0);

  const lines = sorted.slice(0, MAX_MODS).map(mod => [
    `- **${escapeMarkdown(truncate(mod.name, 80))}**`,
    mod.status && (mod.status === 'failed' ? '❌' : '🧊'),
    mod.versions[0] && escapeMarkdown(truncate(formatVersion(mod.versions[0].version), 30)),
    mod.game === 'ksp2' && '[KSP 2]',
    mod.downloads > 0 && `- ${mod.downloads.toLocaleString('en')} downloads`
  ].filter(Boolean).join(' '));
  if (sorted.length > MAX_MODS) lines.push(`- and ${sorted.length - MAX_MODS} more`);

  // Names them, as they may not be in the list above.
  const failed = sorted.filter(({ status }) => status === 'failed').map(mod => escapeMarkdown(truncate(mod.name, 80)));
  const frozen = sorted.filter(({ status }) => status === 'frozen').length;
  const problems = [
    failed.length && `❌ CKAN can not update: ${failed.slice(0, MAX_FAILED).join(', ')}${failed.length > MAX_FAILED ? ` and ${failed.length - MAX_FAILED} more` : ''}. See \`/mod\` for the reason.`,
    frozen && `🧊 Frozen, so no longer checked for new versions: ${frozen} ${frozen === 1 ? 'mod' : 'mods'}.`
  ].filter(Boolean).join('\n');

  return new EmbedBuilder()
    .setColor(0x117ea6)
    .setTitle(truncate(`Mods by ${escapeMarkdown(name)}`, 256))
    .setDescription([
      `**${mods.length}** ${mods.length === 1 ? 'mod' : 'mods'} in CKAN${total ? `, **${total.toLocaleString('en')}** downloads in total` : ''}`,
      lines.join('\n'),
      problems,
      'Use `/mod` to see more about one of them.'
    ].filter(Boolean).join('\n\n'));
}
