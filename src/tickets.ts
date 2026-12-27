import type { Repository } from './sources/issues.ts';

export interface TicketField {
  /** The ID of the same field in the form on GitHub, or 'title'. */
  id: string;
  label: string;
  hint?: string;
  long?: boolean;
  optional?: boolean;
}

export interface TicketForm {
  /** How the choice is shown in Discord. */
  name: string;
  repository: Repository;
  /** File name in https://github.com/KSP-CKAN/.github/tree/master/.github/ISSUE_TEMPLATE */
  template: string;
  titlePrefix: string;
  /** Discord allows five fields, the rest has to be filled in on GitHub. */
  fields: readonly TicketField[];
  /** What the user still has to do on GitHub. */
  remaining: string;
}

const bugFields: readonly TicketField[] = [
  { id: 'title', label: 'Short summary', hint: 'For example: CKAN crashes when I sort the mod list' },
  { id: 'what-happened', label: 'What happened?', hint: 'Also tell what you expected to happen.', long: true },
  { id: 'reproduction', label: 'How can we make it happen again?', hint: 'Describe the steps one by one.', long: true },
  { id: 'ckan-version', label: 'CKAN version', hint: 'Shown in the title bar of CKAN, for example v1.36.4' },
  { id: 'operating-system', label: 'Operating system', hint: 'For example: Windows 11, Ubuntu 24.04 or macOS 15' }
];
const bugRemaining = 'Tick the box about existing issues, choose your game and its version, and paste the error message or log if you have one.';

export const ticketForms = {
  bug: {
    name: 'A problem with CKAN itself',
    repository: 'CKAN',
    template: 'ckan_bug.yml',
    titlePrefix: '[Bug]: ',
    fields: bugFields,
    remaining: bugRemaining
  },
  mod: {
    name: 'A problem with one mod in CKAN',
    repository: 'NetKAN',
    template: 'ckan_bug.yml',
    titlePrefix: '[Bug]: ',
    fields: [{ id: 'title', label: 'Short summary', hint: 'Include the name of the mod.' }, ...bugFields.slice(1)],
    remaining: bugRemaining
  },
  feature: {
    name: 'An idea for CKAN',
    repository: 'CKAN',
    template: 'feature_request.yml',
    titlePrefix: '[Feature]: ',
    fields: [
      { id: 'title', label: 'Short summary' },
      { id: 'problem', label: 'Which problem would it solve?', long: true },
      { id: 'suggestion', label: 'What would you like CKAN to do?', long: true },
      { id: 'alternatives', label: 'Which alternatives did you consider?', long: true, optional: true }
    ],
    remaining: 'Check whether everything is clear.'
  },
  request: {
    name: 'Add a mod to CKAN',
    repository: 'NetKAN',
    template: 'mod_request.yml',
    titlePrefix: '[Mod]: ',
    fields: [
      { id: 'mod-name', label: 'Name of the mod' },
      { id: 'mod-author', label: 'Author(s)' },
      { id: 'mod-license', label: 'License', hint: 'Usually mentioned on the page of the mod.' },
      { id: 'mod-homepage', label: 'Homepage link', hint: 'Forum, SpaceDock, GitHub, ...' },
      { id: 'mod-download', label: 'Download link' }
    ],
    remaining: 'Is it your own mod, and is it on SpaceDock? Then use the "add to CKAN" button there instead.'
  }
} as const satisfies Record<string, TicketForm>;

export type TicketType = keyof typeof ticketForms;

export function isTicketType(value: string): value is TicketType {
  return Object.hasOwn(ticketForms, value);
}

export type Answers = Readonly<Record<string, string>>;

export function ticketTitle(answers: Answers): string {
  return answers['title'] ?? answers['mod-name'] ?? '';
}

/** Longer links can't be used in a Discord embed. */
const MAX_URL = 2048;

/**
 * Creates a link that opens CKAN's own form on GitHub with the answers filled in.
 * Answers are shortened if they don't fit, longest first.
 */
export function ticketLink(form: TicketForm, answers: Answers): { url: string; shortened: boolean } {
  const values: Record<string, string> = { ...answers, title: form.titlePrefix + ticketTitle(answers) };
  const build = () => `https://github.com/KSP-CKAN/${form.repository}/issues/new?${new URLSearchParams({ template: form.template, ...values })}`;

  let url = build();
  let shortened = false;
  while (url.length > MAX_URL) {
    const [id, value] = Object.entries(values).reduce((a, b) => encodeURIComponent(b[1]).length > encodeURIComponent(a[1]).length ? b : a);

    // Split by character, as half an emoji can't be put in a link.
    values[id] = `${[...value.replace(/ \[\.\.\.\]$/, '')].slice(0, -20).join('')} [...]`;
    shortened = true;
    url = build();
  }
  return { url, shortened };
}

/** All answers as plain text, for when they don't fit in the link. */
export function ticketText(form: TicketForm, answers: Answers): string {
  return form.fields.map(({ id, label }) => `${label}\n${answers[id] || '-'}`).join('\n\n');
}

const COMMON_WORDS = new Set([
  'about', 'after', 'also', 'and', 'any', 'are', 'because', 'but', 'can', 'cannot', 'ckan', 'does', 'doesn', 'don', 'for', 'from',
  'get', 'gets', 'has', 'have', 'how', 'into', 'isn', 'its', 'ksp', 'mod', 'mods', 'not', 'please', 'problem', 'that', 'the', 'then',
  'there', 'this', 'trying', 'when', 'while', 'will', 'with', 'won', 'you'
]);

/** The words of a title that say what it is about. GitHub allows searching for six alternatives at once. */
export function keywords(title: string): string[] {
  return [...new Set(splitWords(title))].filter(word => !COMMON_WORDS.has(word)).slice(0, 6);
}

/** Picks the issues whose title shares the most keywords. One word in common says too little, unless there is only one. */
export function mostSimilar<T extends { title: string }>(issues: readonly T[], words: readonly string[]): T[] {
  // Compares the beginning of words, so "crash" and "crashes" are the same.
  const stem = (word: string) => word.slice(0, 5);
  const wanted = new Set(words.map(stem));

  return issues
    .map(issue => ({ issue, score: new Set(splitWords(issue.title).map(stem).filter(word => wanted.has(word))).size }))
    .filter(({ score }) => score >= Math.min(2, wanted.size))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ issue }) => issue);
}

function splitWords(title: string): string[] {
  return title.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [];
}
