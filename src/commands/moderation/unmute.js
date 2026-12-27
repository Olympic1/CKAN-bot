module.exports = {
  name: 'unmute',
  aliases: [],
  cooldown: 3,
  permissions: ['MANAGE_ROLES'],
  info: {
    category: 'moderation',
    description: 'Unmute a member.',
    usage: 'unmute <username> [reason]',
    examples: ['unmute @Olympic1', 'unmute @Olympic1 Appealed'],
  },
  async execute(message, args, client, discord) {
    const member = await client.utils.getUser(message.guild, args[0]);

    if (!member) return message.channel.send('Please specify an user in order to unmute them.');
    if (member.user.id === message.author.id) return message.channel.send('You can\'t unmute yourself.');

    const memberPosition = member.roles.highest.position;
    const authorPosition = message.member.roles.highest.position;
    const botPosition = message.guild.me.roles.highest.position;

    if (authorPosition <= memberPosition) return message.channel.send('I can\'t unmute that user because their role is the same or higher than yours.');
    if (botPosition <= memberPosition) return message.channel.send('I can\'t unmute that user because their role is the same or higher than mine.');

    // Get the muted role (case-sensitive)
    const muteRole = message.guild.roles.cache.find(role => role.name === 'Muted');
    const reason = args.slice(1).join(' ') || 'Not specified';

    member.roles.remove(muteRole.id);
    member.roles.add(mainRole.id);
    return message.channel.send(`<@${member.user.id}> has been unmuted with the following reason: ${reason}.`);
  },
};