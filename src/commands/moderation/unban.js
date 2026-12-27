module.exports = {
  name: 'unban',
  aliases: [],
  cooldown: 3,
  permissions: ['BAN_MEMBERS'],
  info: {
    category: 'moderation',
    description: 'Unban an user.',
    usage: 'unban <username> [reason]',
    examples: ['unban @Olympic1', 'unban @Olympic1 Appealed'],
  },
  async execute(message, args, client, discord) {
    if (!args.length) return message.channel.send('Please specify an user in order to unban them.');

    const bans = await message.guild.fetchBans()
      .then(p => p.map(ban => ban.user || ban));

    if (!bans) return message.channel.send('I couldn\'t get the server bans.');

    const user = await client.utils.getUser(message.guild, args[0], bans);

    if (!user) return message.channel.send('That user isn\'t banned.');

    const reason = args.slice(1).join(' ') || 'Not specified';

    return message.guild.members.unban(user, reason)
      .then(message.channel.send(`<@${user.id}> has been unbanned with the following reason: ${reason}.`))
      .catch(err => {
        console.log(err);
        message.channel.send('I can\'t unban that user.');
      });
  },
};