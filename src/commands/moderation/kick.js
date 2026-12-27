module.exports = {
  name: 'kick',
  aliases: [],
  cooldown: 3,
  permissions: ['KICK_MEMBERS'],
  info: {
    category: 'moderation',
    description: 'Kick a member.',
    usage: 'kick <username> [reason]',
    examples: ['kick @Olympic1', 'kick @Olympic1 Advertising'],
  },
  async execute(message, args, client, discord) {
    const member = await client.utils.getUser(message.guild, args[0]);

    if (!member) return message.channel.send('Please specify an user in order to kick them.');
    if (member.user.id === message.author.id) return message.channel.send('You can\'t kick yourself.');

    const memberPosition = member.roles.highest.position;
    const authorPosition = message.member.roles.highest.position;
    const botPosition = message.guild.me.roles.highest.position;

    if (authorPosition <= memberPosition) return message.channel.send('I can\'t kick that user because their role is the same or higher than yours.');
    if (botPosition <= memberPosition) return message.channel.send('I can\'t kick that user because their role is the same or higher than mine.');

    const reason = args.slice(1).join(' ') || 'Not specified';

    return member.kick(reason)
      .then(message.channel.send(`<@${member.user.id}> has been kicked with the following reason: ${reason}.`))
      .catch(err => {
        console.log(err);
        message.channel.send('I can\'t kick that user.');
      });
  },
};