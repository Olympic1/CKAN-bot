module.exports = {
  name: 'suggest',
  aliases: ['suggestion'],
  cooldown: 0,
  permissions: [],
  info: {
    category: 'miscellaneous',
    description: 'Creates a suggestion.',
    usage: 'suggest <text>',
    examples: ['suggest Add a new command'],
  },
  async execute(message, args, client, discord) {
    const channel = message.guild.channels.cache.find(c => c.name === 'suggestions');
    if (!channel) return message.channel.send('suggestions channel doesn\'t exist.');
    if (!args.length) return message.reply('Please specify your suggestion.');

    const pollPro = '👍';
    const pollCon = '👎';

    const embed = new discord.MessageEmbed()
      .setColor('#fadf2e')
      .setTitle('Suggestion')
      .setAuthor(message.member.displayName, message.author.avatarURL({ dynamic: true }))
      .setDescription(args.join(' '));

    const messageEmbed = await message.channel.send(embed);
    messageEmbed.react(pollPro);
    messageEmbed.react(pollCon);
  },
};