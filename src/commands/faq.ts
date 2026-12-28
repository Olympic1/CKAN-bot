import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import { faqTopics } from '../faq.ts';
import { link } from '../format.ts';
import type { Command } from './command.ts';

export const faq: Command = {
  data: new SlashCommandBuilder()
    .setName('faq')
    .setDescription('Answer a common question about CKAN.')
    .addStringOption(option => option
      .setName('topic')
      .setDescription('What is the question about?')
      .setRequired(true)
      .addChoices(Object.entries(faqTopics).map(([value, { name }]) => ({ name, value }))))
    .addUserOption(option => option
      .setName('for')
      .setDescription('Mention someone who needs this answer'))
    .toJSON(),
  scope: 'everywhere',

  async execute(interaction) {
    const id = interaction.options.getString('topic', true);
    const topic = Object.hasOwn(faqTopics, id) ? faqTopics[id] : undefined;
    if (!topic) throw new Error(`Unknown topic "${id}".`);

    const links = Object.entries(topic.links).map(([label, url]) => link(label, url));
    // A long row of links is hard to read, so show those below each other.
    const linkText = links.length > 4 ? links.map(item => `* ${item}`).join('\n') : links.join(' | ');

    const embed = new EmbedBuilder()
      .setColor(0x117ea6)
      .setTitle(topic.name)
      .setDescription(`${topic.answer}\n\n${linkText}`);

    const user = interaction.options.getUser('for');
    await interaction.reply({
      embeds: [embed],
      ...(user && { content: `<@${user.id}>`, allowedMentions: { users: [user.id] } })
    });
  }
};
