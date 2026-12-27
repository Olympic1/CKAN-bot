module.exports = {
  name: 'reactionrole',
  aliases: [],
  cooldown: 0,
  permissions: ['ADMINISTRATOR'],
  info: {
    category: 'management',
    description: 'Sets up a reaction role message.',
    usage: 'reactionrole',
    examples: ['reactionrole'],
  },
  async execute(message, args, client, discord) {
    // get-roles channel
    const channel = '737211965201448970';

    const teamYellowRole = message.guild.roles.cache.find(role => role.name === 'Team Yellow');
    const teamBlueRole = message.guild.roles.cache.find(role => role.name === 'Team Blue');
    const teamRedRole = message.guild.roles.cache.find(role => role.name === 'Team Red');

    const teamYellowEmoji = '🟨';
    const teamBlueEmoji = '🟦';
    const teamRedEmoji = '🟥';

    const embed = new discord.MessageEmbed()
      .setColor('#e42643')
      .setTitle('Choose a team to play on!')
      .setDescription('Choosing a team will allow you to interact with your teammates.\n\n' + `${teamYellowEmoji} for Team Yellow\n` + `${teamBlueEmoji} for Team Blue\n` + `${teamRedEmoji} for Team Red`);

    const messageEmbed = await message.channel.send(embed);
    messageEmbed.react(teamYellowEmoji);
    messageEmbed.react(teamBlueEmoji);
    messageEmbed.react(teamRedEmoji);

    client.on('messageReactionAdd', async (reaction, user) => {
      if (reaction.message.partial) await reaction.message.fetch();
      if (reaction.partial) await reaction.fetch();
      if (!reaction.message.guild || user.bot) return;

      if (reaction.message.channel.id == channel) {
        if (reaction.emoji.name === teamYellowEmoji) await reaction.message.guild.members.cache.get(user.id).roles.add(teamYellowRole);
        if (reaction.emoji.name === teamBlueEmoji) await reaction.message.guild.members.cache.get(user.id).roles.add(teamBlueRole);
        if (reaction.emoji.name === teamRedEmoji) await reaction.message.guild.members.cache.get(user.id).roles.add(teamRedRole);
      }
    });

    client.on('messageReactionRemove', async (reaction, user) => {
      if (reaction.message.partial) await reaction.message.fetch();
      if (reaction.partial) await reaction.fetch();
      if (!reaction.message.guild || user.bot) return;

      if (reaction.message.channel.id == channel) {
        if (reaction.emoji.name === teamYellowEmoji) await reaction.message.guild.members.cache.get(user.id).roles.remove(teamYellowRole);
        if (reaction.emoji.name === teamBlueEmoji) await reaction.message.guild.members.cache.get(user.id).roles.remove(teamBlueRole);
        if (reaction.emoji.name === teamRedEmoji) await reaction.message.guild.members.cache.get(user.id).roles.remove(teamRedRole);
      }
    });
  },
};