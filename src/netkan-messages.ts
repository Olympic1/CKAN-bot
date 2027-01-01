import { EmbedBuilder, escapeMarkdown } from 'discord.js';
import { link, truncate } from './format.ts';
import type { Game } from './sources/mods.ts';

/** One problem from a message of the NetKAN bot. */
export interface Notice {
  level: 'error' | 'warning' | 'info';
  title: string;
  /** What it means and what can be done about it. */
  advice: string | undefined;
  /** Identifier of the mod, or undefined if it is about the NetKAN bot itself. */
  mod: string | undefined;
  detail: string;
}

interface Explanation {
  pattern: RegExp;
  title: string;
  advice: string;
  /** Shows only the first group of the pattern, or nothing if there is no group. */
  short?: boolean;
  /** Usually solves itself soon. */
  temporary?: boolean;
}

/** The first match counts, so the more specific ones come first. */
const explanations: readonly Explanation[] = [
  {
    pattern: /\(5\d\d\)|status 5\d\d|timed? ?out|NameResolutionFailure|ConnectFailure|Connection refused|request was canceled/i,
    title: 'Website could not be reached',
    advice: 'Usually temporary. Only look into it if the message keeps coming back.',
    temporary: true
  },
  {
    pattern: /rate limit|\((?:403|429)\)|status (?:403|429)/i,
    title: 'Website refused the request',
    advice: 'Often caused by too many requests, and then it solves itself. Otherwise the page may have become private.',
    temporary: true
  },
  {
    pattern: /No files found matching (.+?) to install/,
    title: 'Files are missing from the download',
    advice: 'The metadata names a file or folder that is not in the new version. Compare the `install` section with the contents of the download.',
    short: true
  },
  {
    pattern: /Generated \d+ modules but only \d+ requested: (.+)/,
    title: 'Newest version differs between websites',
    advice: 'The mod is hosted in several places. Solves itself when the author has uploaded the new version everywhere.',
    short: true
  },
  {
    pattern: /Could not get the mod from SpaceDock/,
    title: 'No longer available on SpaceDock',
    advice: 'The mod was removed or hidden there. Look for another download location, or freeze the mod.',
    short: true
  },
  {
    pattern: /Out-of-order version found on unreliable (?:host|server): (.+)/,
    title: 'New version number is lower than the previous one',
    advice: 'Check on the page of the mod whether this really is the newest version, and whether the author changed the numbering.',
    short: true
  },
  {
    pattern: /doesn't match any valid game version: (.+)/,
    title: 'Unknown game version',
    advice: 'The game version is misspelled, or CKAN does not know it yet.',
    short: true
  },
  {
    pattern: /Cannot find central directory|is not a valid ZIP file/,
    title: 'Download is not a valid ZIP file',
    advice: 'The file is damaged or has another format. Try to download it yourself and tell the author.',
    short: true
  },
  {
    pattern: /swinfo/i,
    title: 'Problem with swinfo.json',
    advice: 'Check whether the file is correct, whether its address still exists, and whether the metadata has the same dependencies.'
  },
  {
    pattern: /remote version file|Version file URL|AVC host does not contain|Remote non-raw GitHub URL/i,
    title: 'Online version file can not be read',
    advice: 'The address in the .version file of the mod is wrong or no longer exists. Only the author can correct this.'
  },
  {
    pattern: /Error parsing version file (.+)/,
    title: 'Version file contains a mistake',
    advice: 'The .version file in the download is not valid JSON. Tell the author.',
    short: true
  },
  {
    pattern: /certificate/i,
    title: 'Problem with the certificate of a website',
    advice: 'The website has an invalid or expired certificate. Only its owner can solve this.'
  },
  {
    pattern: /Found C# source code without DLL.*?: (.+)/,
    title: 'Source code without a DLL',
    advice: 'The author may have forgotten to compile the mod, so it will not work in the game.',
    short: true
  },
  {
    pattern: /Unbounded future compatibility/,
    title: 'No highest game version',
    advice: 'CKAN will offer the mod for every future game version. Set `$vref`, `ksp_version` or `ksp_version_max`.',
    short: true
  },
  {
    pattern: /ModuleManager dependency may not be needed/,
    title: 'ModuleManager may not be needed',
    advice: 'The mod depends on ModuleManager, but none of its files seem to use it.',
    short: true
  },
  {
    pattern: /ModuleManager syntax used without ModuleManager dependency: (.+)/,
    title: 'Dependency on ModuleManager is missing',
    advice: 'Some files need ModuleManager. Add it to `depends`.',
    short: true
  },
  {
    pattern: /Repo is archived/,
    title: 'Repository is archived',
    advice: 'No new versions are to be expected. Consider freezing the mod.',
    short: true
  },
  {
    pattern: /\$vref (?:absent|is not ksp-avc), version file present/,
    title: 'Version file is not used',
    advice: 'The download contains a version file. Set `$vref` to `#/ckan/ksp-avc` to take the game version from it.',
    short: true
  },
  {
    pattern: /\$vref (?:is ksp-avc|present), version file missing/,
    title: 'Version file is missing',
    advice: 'The metadata has `$vref`, but the download contains no version file. Remove `$vref` and set the game version by hand.',
    short: true
  },
  {
    pattern: /Multiple assets found for/,
    title: 'Several downloads in one release',
    advice: 'CKAN can not tell which file it needs. Add a filter for the file name to `$kref`.'
  },
  {
    pattern: /No plugin matching the identifier.*?: (.+)/,
    title: 'Manual installations are not recognised',
    advice: 'No DLL is named after the identifier of the mod, so CKAN does not notice when someone installed it by hand.',
    short: true
  },
  {
    pattern: /Craft files installed outside Ships folder: (.+)/,
    title: 'Craft files in the wrong folder',
    advice: 'The game only shows craft files from the `Ships` folder.',
    short: true
  },
  {
    pattern: /\(404\)|status 404/,
    title: 'Page or file not found',
    advice: 'The mod was moved, renamed or deleted. Look for its new address, or freeze the mod.'
  }
];

const spaceDockEvents: Record<string, { title: string; advice: string; level: Notice['level'] }> = {
  deleted: { level: 'error', title: 'Deleted from SpaceDock', advice: 'Look for another download location, or freeze the mod.' },
  locked: { level: 'error', title: 'Locked on SpaceDock', advice: 'The moderators of SpaceDock blocked the mod. It can not be downloaded for now.' },
  'unlocked again': { level: 'info', title: 'Unlocked on SpaceDock', advice: 'The mod can be downloaded again.' }
};

/**
 * Reads a message of the NetKAN bot. Its texts are defined in https://github.com/KSP-CKAN/NetKAN-Infra,
 * mainly in indexer.py and spacedock_inflate.py.
 */
export function parseNetkanMessage(content: string): Notice[] {
  const text = content.replace(/^```\n?|\n?```$/g, '').trim();
  if (!text) return [];

  const inflation = /^New inflation (error|warnings) for (\S+): (.*)$/s.exec(text);
  if (inflation) {
    const [, kind, mod, message = ''] = inflation;
    const lines = messageLines(message);
    return kind === 'error'
      ? [explain('error', mod, lines.join(' '))]
      : lines.map(line => explain('warning', mod, line.trim()));
  }

  const spaceDock = /^A SpaceDock mod has been (deleted|locked|unlocked again), affected netkans: (.+)$/s.exec(text);
  const event = spaceDockEvents[spaceDock?.[1] ?? ''];
  if (event) return (spaceDock?.[2] ?? '').split(',').map(id => ({ ...event, mod: id.trim(), detail: '' }));

  // Download statistics, which are readable already.
  if (/^Top \d+ downloads for /.test(text)) return [];

  // Says how busy it is, with other numbers every time.
  const skipped = /^Run skipped for (\S+): (.+)$/s.exec(text);
  if (skipped) {
    const [, game, reason = ''] = skipped;
    return [{
      level: 'info',
      title: 'NetKAN bot too busy',
      advice: 'It skipped a round and tries again later. Nobody has to do anything.',
      mod: undefined,
      detail: `${game}: ${/in queue/.test(reason) ? 'too many messages in queue' : /cpu credit/.test(reason) ? 'cpu credit too low' : reason}`
    }];
  }

  // Of a Python error only the first and the last line say something.
  const lines = text.split('\n').filter(line => line.trim());
  const detail = lines.some(line => line.startsWith('Traceback')) ? `${lines[0]} ${lines.at(-1)}` : lines.join(' ');
  return [{
    level: 'error',
    title: 'Problem with the NetKAN bot itself',
    advice: 'This is not caused by one of the mods.',
    mod: undefined,
    detail
  }];
}

/** Explains the error of a mod that CKAN could not process. */
export function explainError(mod: string, error: string): Notice {
  return explain('error', mod, messageLines(error).join(' '));
}

export function isTemporary(error: string): boolean {
  return explanations.find(({ pattern }) => pattern.test(error))?.temporary ?? false;
}

/** Leaves out the lines that only say where in the code something happened. */
function messageLines(message: string): string[] {
  return message.split('\n').map(line => line.trimEnd()).filter(line => line.trim() && !/^\s+at |^\s*---/.test(line));
}

function explain(level: Notice['level'], mod: string | undefined, message: string): Notice {
  for (const { pattern, title, advice, short } of explanations) {
    const match = pattern.exec(message);
    if (match) return { level, title, advice, mod, detail: short ? match[1] ?? '' : message };
  }
  return { level, title: level === 'error' ? 'Other errors' : 'Other warnings', advice: undefined, mod, detail: message };
}

const icons = { error: '❌', warning: '⚠️', info: 'ℹ️' } as const;
const MODS_PER_GROUP = 15;
const MAX_DESCRIPTION = 4000;

/** Puts the same problems together, errors first. Returns more than one embed if they don't fit. */
export function netkanEmbeds(notices: readonly Notice[], games: ReadonlyMap<string, Game>, source: string | undefined): EmbedBuilder[] {
  const order = Object.keys(icons);
  const groups = Map.groupBy(notices, ({ level, title }) => `${order.indexOf(level)} ${title}`);
  const blocks = [...groups].sort(([a], [b]) => a.localeCompare(b)).map(([, group]) => formatGroup(group, games));

  const pages: string[] = [];
  for (const block of blocks) {
    const last = pages.at(-1);
    if (last !== undefined && last.length + block.length + 2 <= MAX_DESCRIPTION) pages[pages.length - 1] = `${last}\n\n${block}`;
    else pages.push(block);
  }

  const count = (level: Notice['level'], word: string) => {
    const mods = new Set(notices.filter(notice => notice.level === level).map(({ mod }) => mod)).size;
    return mods ? `${mods} with ${word}` : '';
  };
  const title = ['NetKAN', [count('error', 'errors'), count('warning', 'warnings')].filter(Boolean).join(', ')].filter(Boolean).join(': ');

  return pages.map((page, index) => {
    const embed = new EmbedBuilder()
      .setColor(notices.some(({ level }) => level === 'error') ? 0xc0392b : 0xe67e22)
      .setTitle(pages.length > 1 ? `${title} (${index + 1}/${pages.length})` : title)
      .setDescription(page);
    return source ? embed.setURL(source) : embed;
  });
}

function formatGroup(group: readonly Notice[], games: ReadonlyMap<string, Game>): string {
  const [first] = group;
  if (!first) return '';

  // The same problem is often sent many times.
  const lines = [...Map.groupBy(group, notice => formatNotice(notice, games))]
    .map(([line, same]) => same.length > 1 ? `${line} (${same.length} times)` : line);
  const shown = lines.slice(0, MODS_PER_GROUP);
  if (lines.length > shown.length) shown.push(`- and ${lines.length - shown.length} more`);

  let text = [`**${icons[first.level]} ${first.title}**`, first.advice, ...shown].filter(Boolean).join('\n');
  while (text.length > MAX_DESCRIPTION) text = text.slice(0, text.lastIndexOf('\n'));
  return text;
}

function formatNotice({ mod, detail }: Notice, games: ReadonlyMap<string, Game>): string {
  const text = truncate(detail.replaceAll('`', '\''), 160);
  const name = mod && (link(escapeMarkdown(mod), metadataUrl(mod, games.get(mod))) ?? escapeMarkdown(mod));
  return `- ${[name, text && `\`${text}\``].filter(Boolean).join(': ')}`;
}

function metadataUrl(mod: string, game: Game | undefined): string | undefined {
  return game && `https://github.com/KSP-CKAN/${game === 'ksp2' ? 'KSP2-NetKAN/blob/main' : 'NetKAN/blob/master'}/NetKAN/${encodeURIComponent(mod)}.netkan`;
}
