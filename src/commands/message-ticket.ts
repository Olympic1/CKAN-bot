import {
  ApplicationCommandType, ContextMenuCommandBuilder, LabelBuilder, ModalBuilder, StringSelectMenuBuilder, TextInputBuilder, TextInputStyle
} from 'discord.js';
import { messageTicketTypes, messageToAnswer, ticketForms, type TicketForm } from '../tickets.ts';
import type { Command } from './command.ts';
import { sendTicket } from './ticket.ts';

const NAME = 'Create ticket';
const MAX_TEXT = 4000;

/** Turns a message into a ticket. Appears when right-clicking a message, under "Apps". */
export const messageTicket: Command = {
  data: new ContextMenuCommandBuilder()
    .setName(NAME)
    .setType(ApplicationCommandType.Message)
    .toJSON(),
  usage: 'Right-click a message and choose **Apps > Create ticket** - Make a ticket for GitHub out of it.',
  scope: 'home',

  async executeOnMessage(interaction) {
    const { content, url, attachments } = interaction.targetMessage;
    const text = messageToAnswer({ content, url, files: attachments.map(({ name }) => name) }, MAX_TEXT);

    await interaction.showModal(new ModalBuilder()
      .setCustomId(`${NAME}:`)
      .setTitle('Create a ticket from this message')
      .addLabelComponents(
        new LabelBuilder()
          .setLabel('What is it about?')
          .setStringSelectMenuComponent(new StringSelectMenuBuilder()
            .setCustomId('type')
            .addOptions(messageTicketTypes.map(value => ({ label: ticketForms[value].name, value })))),
        new LabelBuilder()
          .setLabel('Short summary')
          .setDescription('For example: CKAN crashes when I sort the mod list')
          .setTextInputComponent(new TextInputBuilder().setCustomId('title').setStyle(TextInputStyle.Short).setMaxLength(100)),
        new LabelBuilder()
          .setLabel('Description')
          .setDescription('GitHub is public, so remove anything private.')
          .setTextInputComponent(new TextInputBuilder().setCustomId('text').setStyle(TextInputStyle.Paragraph).setMaxLength(MAX_TEXT).setValue(text))
      ));
  },

  async submit(interaction, context) {
    const type = messageTicketTypes.find(value => value === interaction.fields.getStringSelectValues('type')[0]);
    if (!type) throw new Error('Unknown ticket type.');

    const form: TicketForm = ticketForms[type];
    // An idea has no "what happened", so its text goes to the suggestion.
    const field = form.fields.some(({ id }) => id === 'suggestion') ? 'suggestion' : 'what-happened';
    await sendTicket(interaction, type, {
      title: interaction.fields.getTextInputValue('title').trim(),
      [field]: interaction.fields.getTextInputValue('text').trim()
    }, context, form.template && `Fill in the other fields. ${form.remaining}`);
  }
};
