import { EmbedBuilder, type MessageCreateOptions } from 'discord.js';
import { shortenChangelog } from './format.ts';
import type { Release } from './sources/releases.ts';

export type ReleaseMessage = Pick<MessageCreateOptions, 'content' | 'embeds'>;

/** Links to the release on GitHub, for which Discord shows a preview. */
export function releaseMessage(release: Release, emoji: string | undefined): ReleaseMessage {
  if (release.kind === 'development') return { embeds: [developmentEmbed(release)] };

  const title = `**${release.kind === 'prerelease' ? 'Prerelease' : 'Release'} ${release.version}**`;
  return { content: `${emoji ? `${emoji} ` : ''}${title}\n\nSee changelog here:\n\n${release.url}` };
}

/** Development builds have no page to link to, so their changelog is part of the message. */
function developmentEmbed({ version, changelog, url }: Release): EmbedBuilder {
  const { text, shortened } = shortenChangelog(changelog, 1500);

  return new EmbedBuilder()
    .setColor(0x7f8c8d)
    .setTitle(`Development build ${version}`)
    .setDescription([
      'For testing only.',
      text || 'No changelog available.',
      shortened ? '*The changelog is longer than shown here.*' : '',
      `[Download ckan.exe](${url})`
    ].filter(Boolean).join('\n\n'));
}
