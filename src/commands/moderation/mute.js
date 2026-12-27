module.exports = {
  name: 'mute',
  aliases: [],
  cooldown: 3,
  permissions: ['MANAGE_ROLES'],
  info: {
    category: 'moderation',
    description: 'Mute a member.',
    usage: 'mute <username> [time] [reason]',
    examples: ['mute @Olympic1', 'mute @Olympic1 1h', 'mute @Olympic1 5m Spamming', 'mute @Olympic1 1d He deserved it'],
  },
  async execute(message, args, client, discord) {
    const member = await client.utils.getUser(message.guild, args[0]);
    const limit = client.utils.parseTimeLimit(args[1]);

    if (!member) return message.channel.send('Please specify an user in order to mute them.');
    if (member.user.id === message.author.id) return message.channel.send('You can\'t mute yourself.');
    if (isNaN(parseInt(limit))) return message.channel.send('The time should be a number.');
    if (limit && limit > 20160) return message.channel.send('Please use a time less than 14 days. Ex: 5m, 1h, 1d.');

    const memberPosition = member.roles.highest.position;
    const authorPosition = message.member.roles.highest.position;
    const botPosition = message.guild.me.roles.highest.position;

    if (authorPosition <= memberPosition) return message.channel.send('I can\'t mute that user because their role is the same or higher than yours.');
    if (botPosition <= memberPosition) return message.channel.send('I can\'t mute that user because their role is the same or higher than mine.');

    // Get the muted role (case-sensitive)
    let muteRole = message.guild.roles.cache.find(role => role.name === 'Muted');

    // Create the muted role if it doesn't exist
    if (!muteRole) {
      muteRole = await message.guild.roles.create({
        data: {
          name: 'Muted',
          color: 'DARK_PURPLE',
        },
      }).catch(err => {
        console.log(err);
        return message.channel.send('I couldn\'t create the Muted role.');
      });
    }

    const roles = [...member.roles];
    roles.push(muteRole.id);

    // Check if user is already muted
    if (member.roles.includes(muteRole.id)) return message.channel.send('User is already muted');

    const reason = limit && args.length > 2 ? args.slice(2).join(' ') : args.length > 1 ? args.slice(1).join(' ') : 'Not specified';

    // Check if there is a time specified
    if (!limit) {
      member.roles.remove(mainRole.id);
      member.roles.add(muteRole.id);
      return message.channel.send(`<@${member.user.id}> has been muted with the following reason: ${reason}.`);
    }

    // There is a time specified
    member.roles.remove(mainRole.id);
    member.roles.add(muteRole.id);
    message.channel.send(`<@${member.user.id}> has been muted for ${limit} minutes with the following reason: ${reason}.`);

    // Automatically unmute the user if the time is passed
    return setTimeout(function() {
      member.roles.remove(muteRole.id);
      member.roles.add(mainRole.id);
    }, limit);
  },
};