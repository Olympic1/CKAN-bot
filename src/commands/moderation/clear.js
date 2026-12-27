module.exports = {
  name: 'clear',
  aliases: [],
  cooldown: 0,
  permissions: ['MANAGE_MESSAGES'],
  info: {
    category: 'moderation',
    description: 'Delete up to 100 messages up to 14 days.',
    usage: 'clear <amount>',
    examples: ['clear 20'],
  },
  async execute(message, args, client, discord) {
    if (!args[0]) return message.reply('Please enter the amount of messages you want to delete.');
    if (isNaN(args[0])) return message.reply('Please enter a valid number.');
    if (args[0] <= 1) return message.reply('You must delete at least one message.');
    if (args[0] > 100) return message.reply('You can\'t delete more than 100 messages.');

    await message.channel.messages.fetch({ limit: args[0] }).then(msg => {
      message.channel.bulkDelete(msg).catch(err => {
        console.error(err);
        message.channel.send('There was an error trying to delete messages in this channel!');
      });
    });
  },
};