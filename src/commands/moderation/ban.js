module.exports = {
  name: 'ban',
  aliases: [],
  cooldown: 3,
  permissions: ['BAN_MEMBERS'],
  info: {
    category: 'moderation',
    description: 'Ban a member',
    usage: 'ban <username> [reason]',
    examples: ['ban @Olympic1', 'ban @Olympic1 Being really rude'],
  },
  async execute(message, args, client, discord) {
    const member = await client.utils.getUser(message.guild, args[0]);

    if (!member) return message.channel.send('Please specify an user in order to ban them.');
    if (member.user.id === message.author.id) return message.channel.send('You can\'t ban yourself.');

    const memberPosition = member.roles.highest.position;
    const authorPosition = message.member.roles.highest.position;
    const botPosition = message.guild.me.roles.highest.position;

    if (authorPosition <= memberPosition) return message.channel.send('I can\'t ban that user because their role is the same or higher than yours.');
    if (botPosition <= memberPosition) return message.channel.send('I can\'t ban that user because their role is the same or higher than mine.');

    const reason = args.slice(1).join(' ') || 'Not specified';

    return message.guild.members.ban(member.user, { reason: reason })
      .then(message.channel.send(`<@${member.user.id}> has been banned with the following reason: ${reason}.`))
      .catch(err => {
        console.log(err);
        message.channel.send('I can\'t ban that user.');
      });
  },
};