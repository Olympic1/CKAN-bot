import { EmbedBuilder, escapeMarkdown, SlashCommandBuilder, time, TimestampStyles } from 'discord.js';
import { truncate } from '../format.ts';
import { REPOSITORIES, type Issue, type IssueState, type Repository, type SearchResult } from '../sources/issues.ts';
import type { Command } from './command.ts';

export const search: Command = {
  data: new SlashCommandBuilder()
    .setName('search')
    .setDescription('Search the issues and pull requests of CKAN on GitHub.')
    .addStringOption(option => option
      .setName('text')
      .setDescription('Words to search for, or an issue number')
      .setRequired(true)
      .setMaxLength(100))
    .addStringOption(option => option
      .setName('repository')
      .setDescription('CKAN is the program, NetKAN holds the mods (default: both)')
      .addChoices(REPOSITORIES.map(name => ({ name, value: name }))))
    .addStringOption(option => option
      .setName('type')
      .setDescription('What to search for (default: both)')
      .addChoices({ name: 'Issues', value: 'issue' }, { name: 'Pull requests', value: 'pr' }))
    .addStringOption(option => option
      .setName('state')
      .setDescription('Open or closed (default: both)')
      .addChoices({ name: 'Open', value: 'open' }, { name: 'Closed', value: 'closed' }))
    .toJSON(),
  scope: 'everywhere',

  async execute(interaction, { issues }) {
    const text = interaction.options.getString('text', true);
    await interaction.deferReply();

    // Discord only accepts the choices defined above.
    const result = await issues.search({
      text,
      repository: (interaction.options.getString('repository') ?? undefined) as Repository | undefined,
      type: (interaction.options.getString('type') ?? undefined) as 'issue' | 'pr' | undefined,
      state: (interaction.options.getString('state') ?? undefined) as 'open' | 'closed' | undefined
    });

    if (result.issues.length) await interaction.editReply({ embeds: [searchEmbed(text, result)] });
    else await interaction.editReply('Nothing found. Try fewer or different words.');
  }
};

const icons: Record<IssueState, string> = {
  open: '🟢',
  draft: '⚪',
  closed: '🔴',
  'not planned': '⚪',
  merged: '🟣'
};

export function searchEmbed(text: string, { total, issues, url }: SearchResult): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(0x117ea6)
    .setTitle(truncate(`Results for "${escapeMarkdown(text)}"`, 256))
    .setURL(url)
    .setDescription(issues.map(formatIssue).join('\n\n'))
    .setFooter({ text: total > issues.length ? `Showing ${issues.length} of ${total.toLocaleString('en')} - click the title to see all` : `${total} found` });
}

export function formatIssue({ repository, number, title, url, isPullRequest, state, updatedAt }: Issue): string {
  // Square brackets would end the text of the link too early.
  const label = escapeMarkdown(truncate(title, 100)).replace(/[[\]]/g, '\\$&');

  return `${icons[state]} [${label}](${url})\n`
    + `${repository} #${number} - ${state} ${isPullRequest ? 'pull request' : 'issue'}, updated ${time(updatedAt, TimestampStyles.RelativeTime)}`;
}
