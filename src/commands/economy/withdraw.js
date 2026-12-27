const profileModel = require('../../models/profileModel');

module.exports = {
  name: 'withdraw',
  aliases: ['wd'],
  cooldown: 3,
  permissions: [],
  info: {
    category: 'economy',
    description: 'Withdraw coins from your bank into your wallet.',
    usage: 'withdraw <number>',
    examples: ['withdraw 300'],
  },
  async execute(message, args, client, discord, profileData) {
    if (!args[0]) return message.reply('Please enter the amount of coins you want to withdraw.');
    if (isNaN(args[0])) return message.reply('Please enter a valid number.');
    if (args[0] <= 0) return message.reply('You must withdraw at least one coin.');

    const amount = args[0];
    try {
      if (amount > profileData.bank) return message.reply('You don\'t have that amount of coins to withdraw.');

      await profileModel.findOneAndUpdate(
        {
          userID: message.author.id,
        },
        {
          $inc: {
            coins: amount,
            bank: -amount,
          },
        },
      );

      return message.reply(`You withdrawn ${amount} coins from your bank.`);
    } catch (err) {
      console.log(err);
    }
  },
};