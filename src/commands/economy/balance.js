const profileModel = require('../../models/profileModel');

module.exports = {
  name: 'balance',
  aliases: ['bal'],
  cooldown: 3,
  permissions: [],
  info: {
    category: 'economy',
    description: 'Check your or someone else\'s balance.',
    usage: 'balance',
    examples: ['balance'],
  },
  async execute(message, args, client, discord, profileData) {
    const member = await client.utils.getUser(message.guild, args[0]);

    if (!member) {
      return message.reply(`This is ${message.author.username}'s balance:
      \nWallet: ${profileData.coins.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')} coins
      \nBank: ${profileData.bank.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')} coins`, { allowedMentions: { parse: [] } });
    }

    try {
      const targetData = await profileModel.findOne({ userID: member.user.id });

      if (!targetData) return message.reply('This user doesn\'t exist in our database.');

      return message.reply(`This is ${member.displayName}'s balance:
      \nWallet: ${profileData.coins.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')} coins
      \nBank: ${profileData.bank.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')} coins`);
    } catch (err) {
      console.log(err);
    }
  },
};