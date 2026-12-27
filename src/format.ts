/** Shortens text to a maximum length, ending with an ellipsis. */
export function truncate(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

/** Shows text exactly as is. Backticks are replaced, as they could end the block early. */
export function codeBlock(text: string, max: number): string {
  return `\`\`\`\n${truncate(text.replaceAll('`', '\''), max - 8)}\n\`\`\``;
}

/** Creates a link, or undefined if the address is not a valid web address. */
export function link(label: string, address: string | undefined): string | undefined {
  const url = webAddress(address);
  return url && `[${label}](${url.replaceAll('(', '%28').replaceAll(')', '%29')})`;
}

export function webAddress(address: string | undefined): string | undefined {
  if (!address || !URL.canParse(address)) return undefined;
  const url = new URL(address);
  return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined;
}

/** Removes the parts of a changelog that Discord can't show and cuts it off at a whole line. */
export function shortenChangelog(changelog: string, max: number): { text: string; shortened: boolean } {
  const text = changelog
    .replaceAll('\r\n', '\n')
    .replace(/<!--.*?-->/gs, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/^\s*-{3,}\s*$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (text.length <= max) return { text, shortened: false };

  const end = text.lastIndexOf('\n', max);
  const cut = end > 0 ? text.slice(0, end) : truncate(text, max);

  // Don't end with a heading that has nothing below it.
  return { text: cut.trimEnd().replace(/(\n+#+ [^\n]*)+$/, ''), shortened: true };
}

/** Hides the epoch of a version, like the CKAN client does. The 1: in 1:2.0 only matters for sorting. */
export function formatVersion(version: string): string {
  return version.replace(/^\d+:/, '');
}
