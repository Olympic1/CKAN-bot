import { EmbedBuilder, escapeMarkdown, SlashCommandBuilder, time, TimestampStyles } from 'discord.js';
import type { IssueSource } from '../sources/issues.ts';
import type { Game, ModSource, ModStatus } from '../sources/mods.ts';
import type { ReleaseSource } from '../sources/releases.ts';
import type { Command } from './command.ts';

export const stats: Command = {
  data: new SlashCommandBuilder()
    .setName('stats')
    .setDescription('Show some numbers about CKAN, its mods and GitHub.')
    .toJSON(),
  scope: 'everywhere',

  async execute(interaction, sources) {
    await interaction.deferReply();
    await interaction.editReply({ embeds: [await statsEmbed(sources)] });
  }
};

interface Sources {
  mods: Pick<ModSource, 'all' | 'downloads'>;
  issues: Pick<IssueSource, 'countOpen'>;
  releases: Pick<ReleaseSource, 'published'>;
}

const WEEK = 7 * 24 * 60 * 60_000;
const count = (value: number) => `**${value.toLocaleString('en')}**`;

/** Every part comes from a different service, so one that is down only hides its own numbers. */
export async function statsEmbed({ mods, issues, releases }: Sources): Promise<EmbedBuilder> {
  const parts = await Promise.allSettled([
    releases.published().then(published => {
      const latest = published.find(({ kind }) => kind === 'stable');
      return latest?.publishedAt
        ? `Latest release: **${latest.version}**, ${time(latest.publishedAt, TimestampStyles.RelativeTime)}\n${count(latest.downloads)} downloads of this release`
        : 'No release found.';
    }),
    mods.all().then(all => describeMods(all, 'ksp')),
    mods.all().then(all => describeMods(all, 'ksp2')),
    mods.downloads('ksp').then(describeDownloads),
    describeRepository(issues, 'CKAN'),
    describeRepository(issues, 'NetKAN')
  ]);

  const names = ['CKAN', 'KSP mods', 'KSP 2 mods', 'Most downloaded KSP mods', 'CKAN on GitHub', 'NetKAN on GitHub'];
  return new EmbedBuilder()
    .setColor(0x117ea6)
    .setTitle('CKAN statistics')
    .addFields(parts.map((part, index) => ({
      name: names[index]!,
      value: part.status === 'fulfilled' ? part.value : 'Not available right now.',
      inline: index !== 0 && index !== 3
    })));
}

function describeMods(all: readonly ModStatus[], game: Game): string {
  const mods = all.filter(mod => mod.game === game);
  const active = mods.filter(({ frozen }) => !frozen);
  const updated = mods.filter(({ indexedAt }) => indexedAt && Date.now() - indexedAt.getTime() < WEEK);

  return [
    `${count(mods.length)} in total`,
    `${count(active.length)} checked for updates`,
    `${count(mods.length - active.length)} frozen`,
    `${count(updated.length)} updated in the past week`,
    `${count(active.filter(({ failed }) => failed).length)} with errors`,
    `${count(active.filter(({ failed, warnings }) => !failed && warnings).length)} with warnings`
  ].join('\n');
}

function describeDownloads(downloads: Readonly<Record<string, number>>): string {
  const mods = Object.entries(downloads);
  const total = mods.reduce((sum, [, amount]) => sum + amount, 0);
  const top = mods.sort(([, a], [, b]) => b - a).slice(0, 5);

  return [
    ...top.map(([id, amount], index) => `${index + 1}. ${escapeMarkdown(id)} - ${count(amount)}`),
    `All mods together: ${count(total)}`
  ].join('\n');
}

async function describeRepository(issues: Sources['issues'], repository: 'CKAN' | 'NetKAN'): Promise<string> {
  const [open, pulls] = await Promise.all([issues.countOpen(repository, 'issue'), issues.countOpen(repository, 'pr')]);
  return `${count(open)} open issues\n${count(pulls)} open pull requests`;
}
