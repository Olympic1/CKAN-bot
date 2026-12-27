module.exports = {
  name: 'undeafen',
  aliases: [],
  cooldown: 3,
  permissions: ['DEAFEN_MEMBERS'],
  info: {
    category: 'moderation',
    description: 'Undeafen a member',
    usage: 'undeafen <username> [reason]',
    examples: ['undeafen @Olympic1', 'undeafen @Olympic1 May hear our conversation back'],
  },
  async execute(message, args, client, discord) {
    const member = await client.utils.getUser(message.guild, args[0]);

    if (!member) return message.channel.send('Please specify an user in order to undeafen them.');
    if (member.user.id === message.author.id) return message.channel.send('You can\'t undeafen yourself.');

    const memberPosition = member.roles.highest.position;
    const authorPosition = message.member.roles.highest.position;
    const botPosition = message.guild.me.roles.highest.position;

    if (authorPosition <= memberPosition) return message.channel.send('I can\'t undeafen that user because their role is the same or higher than yours.');
    if (botPosition <= memberPosition) return message.channel.send('I can\'t undeafen that user because their role is the same or higher than mine.');

    const reason = args.slice(1).join(' ') || 'Not specified';

    return member.edit({ deaf: false })
      .then(message.channel.send(`<@${member.user.id}> has been undeafened with the following reason: ${reason}.`))
      .catch(err => {
        console.log(err);
        message.channel.send('I can\'t undeafen that user.');
      });
  },
};