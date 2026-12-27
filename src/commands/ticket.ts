import {
  AttachmentBuilder, EmbedBuilder, escapeMarkdown, LabelBuilder, MessageFlags, ModalBuilder, SlashCommandBuilder, TextInputBuilder, TextInputStyle,
  type ModalSubmitInteraction
} from 'discord.js';
import { truncate } from '../format.ts';
import type { Issue } from '../sources/issues.ts';
import { normalize, type ModStatus } from '../sources/mods.ts';
import {
  isTicketType, keywords, mostSimilar, ticketForms, ticketLink, ticketText, ticketTitle, type Answers, type TicketForm, type TicketType
} from '../tickets.ts';
import type { Command, Context } from './command.ts';
import { formatIssue } from './search.ts';

const types = Object.keys(ticketForms) as TicketType[];

export const ticket: Command = {
  data: new SlashCommandBuilder()
    .setName('ticket')
    .setDescription('Get help with reporting a problem or sharing an idea on GitHub.')
    .addStringOption(option => option
      .setName('about')
      .setDescription('What is it about?')
      .setRequired(true)
      .addChoices(types.map(type => ({ name: ticketForms[type].name, value: type }))))
    .toJSON(),
  scope: 'home',

  async execute(interaction) {
    const type = interaction.options.getString('about', true);
    if (!isTicketType(type)) throw new Error(`Unknown ticket type "${type}".`);
    await interaction.showModal(ticketModal(type));
  },

  async submit(interaction, context) {
    const type = interaction.customId.split(':')[1] ?? '';
    if (!isTicketType(type)) throw new Error(`Unknown ticket type "${type}".`);

    const answers = Object.fromEntries(ticketForms[type].fields
      .map(({ id }) => [id, interaction.fields.getTextInputValue(id).trim()] as const)
      .filter(([, value]) => value));
    await sendTicket(interaction, type, answers, context);
  }
};

/** Answers a completed form with a link to GitHub, only visible to the user. */
export async function sendTicket(
  interaction: ModalSubmitInteraction,
  type: TicketType,
  answers: Answers,
  context: Context,
  remaining?: string
): Promise<void> {
  // The search can take longer than the three seconds that Discord waits.
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const form: TicketForm = ticketForms[type];
  const [similar, existing] = await Promise.all([
    findSimilar(type, form, answers, context),
    type === 'request' ? findExisting(answers, context) : undefined
  ]);

  await interaction.editReply(ticketReply({ ...form, remaining: remaining || form.remaining }, answers, similar, existing));
}

export function ticketModal(type: TicketType): ModalBuilder {
  const form: TicketForm = ticketForms[type];

  return new ModalBuilder()
    .setCustomId(`ticket:${type}`)
    .setTitle(form.name)
    .addLabelComponents(form.fields.map(({ id, label, hint, long, optional }) => {
      const field = new LabelBuilder()
        .setLabel(label)
        .setTextInputComponent(new TextInputBuilder()
          .setCustomId(id)
          .setStyle(long ? TextInputStyle.Paragraph : TextInputStyle.Short)
          .setMaxLength(long ? 2000 : id === 'title' ? 100 : 200)
          .setRequired(!optional));
      return hint ? field.setDescription(hint) : field;
    }));
}

/** The ticket is more important than the suggestions, so a failed search only leaves those out. */
async function findSimilar(type: TicketType, form: TicketForm, answers: Answers, { issues, logger }: Context): Promise<Issue[]> {
  const title = ticketTitle(answers);
  // For a new mod only issues with its full name matter.
  const words = type === 'request' ? [] : keywords(title);
  const text = type === 'request' ? title : words.join(' OR ');
  if (!text) return [];

  try {
    const found = (await issues.search({
      text,
      type: 'issue',
      titleOnly: true,
      count: 100,
      // Problems with CKAN and its mods are often reported in the wrong one of both repositories.
      repository: form.repository === 'CKAN-bot' ? form.repository : undefined
    })).issues;
    return type === 'request' ? found.slice(0, 3) : mostSimilar(found, words);
  } catch (error) {
    logger.warn('Could not search for similar issues.', error);
    return [];
  }
}

async function findExisting(answers: Answers, { mods, logger }: Context): Promise<ModStatus | undefined> {
  const name = normalize(ticketTitle(answers));

  try {
    return name ? (await mods.all()).find(({ id }) => normalize(id) === name) : undefined;
  } catch (error) {
    logger.warn('Could not check whether the mod is already in CKAN.', error);
    return undefined;
  }
}

function ticketReply(form: TicketForm, answers: Answers, similar: readonly Issue[], existing: ModStatus | undefined) {
  const { url, shortened } = ticketLink(form, answers);

  const embed = new EmbedBuilder()
    .setColor(0x117ea6)
    .setTitle('Click here to open your ticket on GitHub')
    .setURL(url)
    .setDescription([
      `**${escapeMarkdown(truncate(ticketTitle(answers), 200))}**`,
      'Nothing has been sent yet. GitHub shows the form with your answers, so you can check them before you submit it. You need a GitHub account for this.',
      `**Still to do there:** ${form.remaining}`,
      shortened ? 'Your answers were too long for the link. The full text is in the attached file, copy the missing parts from there.' : ''
    ].filter(Boolean).join('\n\n'));

  if (existing) {
    embed.addFields({ name: 'This mod seems to be in CKAN already', value: `Use \`/mod name:${existing.id}\` to see its status.` });
  }

  // A field holds 1024 characters. Leave out whole issues, as cutting a link in half would break it.
  const lines = similar.map(formatIssue);
  while (lines.join('\n').length > 900) lines.pop();
  if (lines.length) {
    embed.addFields({
      name: 'Has it been reported before?',
      value: `If one of these is about the same, add your information there instead.\n\n${lines.join('\n')}`
    });
  }

  return {
    embeds: [embed],
    files: shortened ? [new AttachmentBuilder(Buffer.from(ticketText(form, answers)), { name: 'ticket.txt' })] : []
  };
}
