module.exports = {
  name: 'poll',
  aliases: [],
  cooldown: 0,
  permissions: [],
  info: {
    category: 'fun',
    description: 'Sets up a poll.',
    usage: 'poll',
    examples: ['poll'],
  },
  async execute(message, args, client, discord) {
    const pollPro = '👍';
    const pollCon = '👎';

    const embed = new discord.MessageEmbed()
      .setColor('#e42643')
      .setTitle('Poll')
      .setDescription(args.join(' '));

    const messageEmbed = await message.channel.send(embed);
    messageEmbed.react(pollPro);
    messageEmbed.react(pollCon);
  },
};