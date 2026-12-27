import { EmbedBuilder, escapeMarkdown, MessageFlags, SlashCommandBuilder, time, TimestampStyles } from 'discord.js';
import { formatVersion, codeBlock, link, truncate, webAddress } from '../format.ts';
import { normalize, searchMods, supportsGame, type ModDetails, type ModStatus } from '../sources/mods.ts';
import type { CatalogMod, CatalogVersion } from '../sources/catalog.ts';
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
    .addStringOption(option => option
      .setName('ksp')
      .setDescription('Find the newest version for your game version, for example 1.12.5')
      .setMaxLength(20)
      .setAutocomplete(true))
    .toJSON(),
  scope: 'everywhere',

  async execute(interaction, { mods, catalog }) {
    const query = interaction.options.getString('name', true);
    const gameVersion = interaction.options.getString('ksp')?.trim().replace(/^v/i, '');
    if (gameVersion && !/^\d+\.\d+(\.\d+)?$/.test(gameVersion)) {
      await interaction.reply({ content: 'That is not a valid game version. Write it like 1.12.5 or 1.12.', flags: MessageFlags.Ephemeral });
      return;
    }
    await interaction.deferReply();

    const { found, suggestions } = findMod(await mods.all(), query);
    if (found) {
      const compatibility = gameVersion
        ? findCompatible((await catalog.all()).find(({ id, game }) => id === found.id && game === found.game), gameVersion)
        : undefined;
      await interaction.editReply({ embeds: [modEmbed(found, await mods.details(found, compatibility?.version?.file), compatibility)] });
      return;
    }

    await interaction.editReply(suggestions.length
      ? `Several mods match that name. Did you mean ${suggestions.map(({ id }) => `**${escapeMarkdown(id)}**`).join(', ')}?`
      : 'I could not find that mod in CKAN. Mod names are often written as one word, for example **NearFutureSolar**.');
  },

  async autocomplete(interaction, { mods }) {
    const focused = interaction.options.getFocused(true);
    if (focused.name === 'ksp') {
      const versions = await mods.gameVersions(interaction.options.getString('name')?.startsWith('ksp2:') ? 'ksp2' : 'ksp');
      await interaction.respond(versions.filter(version => version.startsWith(focused.value.trim())).slice(0, 25).map(version => ({ name: version, value: version })));
      return;
    }

    const matches = searchMods(await mods.all(), focused.value);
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

export interface Compatibility {
  gameVersion: string;
  /** The newest version that supports it. */
  version: CatalogVersion | undefined;
  latest: CatalogVersion | undefined;
}

export function findCompatible(mod: CatalogMod | undefined, gameVersion: string): Compatibility {
  const versions = mod?.versions ?? [];
  return { gameVersion, version: versions.find(({ games }) => supportsGame(games, gameVersion)), latest: versions[0] };
}

function describeCompatibility({ gameVersion, version, latest }: Compatibility, game: string): string {
  if (!version) return `❌ No version is marked as compatible with ${game} ${gameVersion}. See \`/faq\` for how to allow other versions.`;

  const text = `✅ Version ${escapeMarkdown(formatVersion(version.version))} is marked as compatible with ${game} ${gameVersion}.`;
  return version === latest || !latest ? text : `${text} The latest version, ${escapeMarkdown(formatVersion(latest.version))}, is not.`;
}

/** Lists as many mods as fit. Whole names only, as half a name could be another mod. */
function listMods(mods: readonly string[] | undefined): string | undefined {
  if (!mods?.length) return undefined;

  const shown = mods.map(mod => escapeMarkdown(mod));
  while (shown.join(', ').length > 700) shown.pop();
  return `${shown.join(', ')}${shown.length < mods.length ? ` and ${mods.length - shown.length} more` : ''}`;
}

function describe({ failed, frozen, warnings }: ModStatus): { color: number; text: string } {
  if (frozen) return { color: 0x7f8c8d, text: '🧊 Frozen: CKAN no longer checks this mod for new versions.' };
  if (failed) return { color: 0xc0392b, text: '❌ Failed: CKAN could not process the latest version.' };
  if (warnings) return { color: 0xe67e22, text: '⚠️ Working, with warnings.' };
  return { color: 0x338333, text: '✅ Working.' };
}

export function modEmbed(status: ModStatus, { metadata, downloads, spaceDock }: ModDetails, compatibility?: Compatibility): EmbedBuilder {
  const { color, text } = describe(status);
  const { resources } = status;
  const gameName = status.game === 'ksp2' ? 'KSP 2' : 'KSP';
  const isOlder = compatibility?.version !== undefined && compatibility.version !== compatibility.latest;
  const relative = (date: Date | undefined) => date && time(date, TimestampStyles.RelativeTime);

  const embed = new EmbedBuilder()
    .setColor(color)
    .setTitle(truncate(escapeMarkdown(metadata?.name ?? status.id), 256))
    .setDescription([metadata?.abstract && truncate(escapeMarkdown(metadata.abstract), 500), `**${text}**`, compatibility && `**${describeCompatibility(compatibility, gameName)}**`].filter(Boolean).join('\n\n'))
    .setFooter({ text: `${gameName} - ${status.id}` });

  const addField = (name: string, value: string | undefined, inline = true) => {
    if (value) embed.addFields({ name, value: truncate(value, 1024), inline });
  };
  addField(isOlder ? 'Version' : 'Latest version', metadata && escapeMarkdown(formatVersion(metadata.version)));
  addField('Game version', metadata?.gameVersion);
  addField(metadata?.authors.length === 1 ? 'Author' : 'Authors', metadata && escapeMarkdown(metadata.authors.join(', ')));
  // The status is always about the latest version.
  if (!isOlder) addField('Released', relative(status.releasedAt));
  addField('Updated in CKAN', relative(status.indexedAt));
  addField('Last checked', relative(status.checkedAt));
  addField('Downloads', downloads?.toLocaleString('en'));
  addField('SpaceDock', spaceDock && `${spaceDock.downloads.toLocaleString('en')} downloads, ${spaceDock.followers.toLocaleString('en')} followers`);

  addField('Needs', listMods(metadata?.depends), false);
  addField('Recommends', listMods(metadata?.recommends), false);
  addField('Conflicts with', listMods(metadata?.conflicts), false);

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
