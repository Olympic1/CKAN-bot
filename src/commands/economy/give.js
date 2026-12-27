const profileModel = require('../../models/profileModel');

module.exports = {
  name: 'give',
  aliases: [],
  cooldown: 3,
  permissions: ['ADMINISTRATOR'],
  info: {
    category: 'economy',
    description: 'Give an user some coins.',
    usage: 'give <username> <number>',
    examples: ['give @Olympic1 300'],
  },
  async execute(message, args, client, discord, profileData) {
    const member = await client.utils.getUser(message.guild, args[0]);

    if (!member) return message.channel.send('Please specify an user to gift coins to.');
    if (isNaN(args[1])) return message.reply('Please enter a valid number.');
    if (args[1] <= 0) return message.reply('You must gift at least one coin.');

    const amount = args[1];
    try {
      const targetData = await profileModel.findOne({ userID: member.user.id });

      if (!targetData) return message.reply('This user doesn\'t exist in our database.');

      await profileModel.findOneAndUpdate(
        {
          userID: member.user.id,
        },
        {
          $inc: {
            coins: amount,
          },
        },
      );

      return message.reply(`You gifted ${member.displayName} ${amount} coins.`);
    } catch (err) {
      console.log(err);
    }
  },
};