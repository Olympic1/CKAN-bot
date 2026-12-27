import { SlashCommandBuilder } from 'discord.js';
import { truncate } from '../format.ts';
import { releaseMessage } from '../release-message.ts';
import type { Release } from '../sources/releases.ts';
import type { Command } from './command.ts';

const DEVELOPMENT = 'development';

export const release: Command = {
  data: new SlashCommandBuilder()
    .setName('release')
    .setDescription('Show the latest CKAN release, or a specific version.')
    .addStringOption(option => option
      .setName('version')
      .setDescription('A version such as v1.36.4, or the development build')
      .setAutocomplete(true))
    .toJSON(),
  scope: 'everywhere',

  async execute(interaction, { releases, config }) {
    const version = interaction.options.getString('version')?.trim();
    await interaction.deferReply();

    const found = version?.toLowerCase() === DEVELOPMENT
      ? await releases.development()
      : findRelease(await releases.published(), version);

    if (found) await interaction.editReply(releaseMessage(found, config.releaseEmoji));
    else await interaction.editReply('I could not find that CKAN version. Pick one from the list while typing.');
  },

  async autocomplete(interaction, { releases }) {
    const typed = interaction.options.getFocused().trim().toLowerCase();
    const choices = [
      { name: 'Latest development build', value: DEVELOPMENT },
      ...(await releases.published()).map(({ version, name, kind }) => ({
        name: truncate(`${version}${name ? ` "${name}"` : ''}${kind === 'prerelease' ? ' (prerelease)' : ''}`, 100),
        value: version
      }))
    ];
    await interaction.respond(choices.filter(({ name }) => name.toLowerCase().includes(typed)).slice(0, 25));
  }
};

/** Without a version, returns the latest stable release. The leading "v" is optional. */
export function findRelease(published: readonly Release[], version: string | undefined): Release | undefined {
  if (!version) return published.find(({ kind }) => kind === 'stable');

  const plain = (value: string) => value.toLowerCase().replace(/^v/, '');
  return published.find(candidate => plain(candidate.version) === plain(version));
}
