module.exports = {
  name: 'deafen',
  aliases: [],
  cooldown: 3,
  permissions: ['DEAFEN_MEMBERS'],
  info: {
    category: 'moderation',
    description: 'Deafen a member',
    usage: 'deafen <username> [reason]',
    examples: ['deafen @Olympic1', 'deafen @Olympic1 May not hear our conversation'],
  },
  async execute(message, args, client, discord) {
    const member = await client.utils.getUser(message.guild, args[0]);

    if (!member) return message.channel.send('Please specify an user in order to deafen them.');
    if (member.user.id === message.author.id) return message.channel.send('You can\'t deafen yourself.');

    const memberPosition = member.roles.highest.position;
    const authorPosition = message.member.roles.highest.position;
    const botPosition = message.guild.me.roles.highest.position;

    if (authorPosition <= memberPosition) return message.channel.send('I can\'t deafen that user because their role is the same or higher than yours.');
    if (botPosition <= memberPosition) return message.channel.send('I can\'t deafen that user because their role is the same or higher than mine.');

    const reason = args.slice(1).join(' ') || 'Not specified';

    return member.edit({ deaf: true })
      .then(message.channel.send(`<@${member.user.id}> has been deafened with the following reason: ${reason}.`))
      .catch(err => {
        console.log(err);
        message.channel.send('I can\'t deafen that user.');
      });
  },
};