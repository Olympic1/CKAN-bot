const profileModel = require('../../models/profileModel');

module.exports = {
  name: 'deposit',
  aliases: ['dep'],
  cooldown: 3,
  permissions: [],
  info: {
    category: 'economy',
    description: 'Deposit coins from your wallet into your bank.',
    usage: 'deposit <number>',
    examples: ['deposit 300'],
  },
  async execute(message, args, client, discord, profileData) {
    if (!args[0]) return message.reply('Please enter the amount of coins you want to deposit.');
    if (isNaN(args[0])) return message.reply('Please enter a valid number.');
    if (args[0] <= 0) return message.reply('You must deposit at least one coin.');

    const amount = args[0];
    try {
      if (amount > profileData.coins) return message.reply('You don\'t have that amount of coins to deposit.');

      await profileModel.findOneAndUpdate(
        {
          userID: message.author.id,
        },
        {
          $inc: {
            coins: -amount,
            bank: amount,
          },
        },
      );

      return message.reply(`You deposited ${amount} coins into your bank.`);
    } catch (err) {
      console.log(err);
    }
  },
};