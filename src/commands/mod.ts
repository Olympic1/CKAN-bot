import { EmbedBuilder, escapeMarkdown, SlashCommandBuilder, time, TimestampStyles } from 'discord.js';
import { codeBlock, link, truncate, webAddress } from '../format.ts';
import { normalize, searchMods, type ModDetails, type ModStatus } from '../sources/mods.ts';
import type { Command } from './command.ts';

export const mod: Command = {
  data: new SlashCommandBuilder()
    .setName('mod')
    .setDescription('Show the CKAN status of a mod.')
    .addStringOption(option => option
      .setName('name')
      .setDescription('The name of the mod')
      .setRequired(true)
      .setMaxLength(100)
      .setAutocomplete(true))
    .toJSON(),
  scope: 'everywhere',

  async execute(interaction, { mods }) {
    const query = interaction.options.getString('name', true);
    await interaction.deferReply();

    const { found, suggestions } = findMod(await mods.all(), query);
    if (found) {
      await interaction.editReply({ embeds: [modEmbed(found, await mods.details(found))] });
      return;
    }

    await interaction.editReply(suggestions.length
      ? `Several mods match that name. Did you mean ${suggestions.map(({ id }) => `**${escapeMarkdown(id)}**`).join(', ')}?`
      : 'I could not find that mod in CKAN. Mod names are often written as one word, for example **NearFutureSolar**.');
  },

  async autocomplete(interaction, { mods }) {
    const matches = searchMods(await mods.all(), interaction.options.getFocused());
    await interaction.respond(matches.slice(0, 25).map(match => ({
      name: truncate(`${match.id}${match.game === 'ksp2' ? ' (KSP 2)' : ''}`, 100),
      value: `${match.game}:${match.id}`
    })));
  }
};

/** Accepts a value picked from the list ("ksp:MechJeb2") as well as freely typed text. */
export function findMod(all: readonly ModStatus[], query: string): { found?: ModStatus; suggestions: ModStatus[] } {
  const picked = all.find(({ id, game }) => `${game}:${id}` === query)
    ?? all.find(({ id }) => id.toLowerCase() === query.trim().toLowerCase());
  if (picked) return { found: picked, suggestions: [] };

  const matches = searchMods(all, query);
  const [best, second] = matches;
  const isExact = (candidate: ModStatus | undefined) => candidate && normalize(candidate.id) === normalize(query);

  return best && (!second || isExact(best) && !isExact(second))
    ? { found: best, suggestions: [] }
    : { suggestions: matches.slice(0, 5) };
}

function describe({ failed, frozen, warnings }: ModStatus): { color: number; text: string } {
  if (frozen) return { color: 0x7f8c8d, text: '🧊 Frozen: CKAN no longer checks this mod for new versions.' };
  if (failed) return { color: 0xc0392b, text: '❌ Failed: CKAN could not process the latest version.' };
  if (warnings) return { color: 0xe67e22, text: '⚠️ Working, with warnings.' };
  return { color: 0x338333, text: '✅ Working.' };
}

export function modEmbed(status: ModStatus, { metadata, downloads, spaceDock }: ModDetails): EmbedBuilder {
  const { color, text } = describe(status);
  const { resources } = status;
  const relative = (date: Date | undefined) => date && time(date, TimestampStyles.RelativeTime);

  const embed = new EmbedBuilder()
    .setColor(color)
    .setTitle(truncate(escapeMarkdown(metadata?.name ?? status.id), 256))
    .setDescription([metadata?.abstract && truncate(escapeMarkdown(metadata.abstract), 500), `**${text}**`].filter(Boolean).join('\n\n'))
    .setFooter({ text: `${status.game === 'ksp2' ? 'KSP 2' : 'KSP'} - ${status.id}` });

  const addField = (name: string, value: string | undefined, inline = true) => {
    if (value) embed.addFields({ name, value: truncate(value, 1024), inline });
  };
  addField('Latest version', metadata && escapeMarkdown(metadata.version));
  addField('Game version', metadata?.gameVersion);
  addField(metadata?.authors.length === 1 ? 'Author' : 'Authors', metadata && escapeMarkdown(metadata.authors.join(', ')));
  addField('Released', relative(status.releasedAt));
  addField('Updated in CKAN', relative(status.indexedAt));
  addField('Last checked', relative(status.checkedAt));
  addField('Downloads', downloads?.toLocaleString('en'));
  addField('SpaceDock', spaceDock && `${spaceDock.downloads.toLocaleString('en')} downloads, ${spaceDock.followers.toLocaleString('en')} followers`);

  if (status.error) addField(status.failed ? 'Error' : 'Last error', codeBlock(status.error, 1000), false);
  if (status.warnings) addField('Warnings', codeBlock(status.warnings, 1000), false);

  // Limited by whole links, as cutting one in half would break it.
  const links = [
    link('Homepage', resources['homepage']),
    link('SpaceDock', resources['spacedock']),
    link('Source', resources['repository']),
    link('Report a problem', resources['bugtracker']),
    link('Manual', resources['manual'])
  ].filter(value => value !== undefined);
  while (links.join(' | ').length > 1024) links.pop();
  addField('Links', links.join(' | '), false);

  const image = webAddress(resources['x_screenshot']);
  if (image && image.length <= 2048) embed.setThumbnail(image);
  return embed;
}
