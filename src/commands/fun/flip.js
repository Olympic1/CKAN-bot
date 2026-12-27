const profileModel = require('../../models/profileModel');

module.exports = {
  name: 'flip',
  aliases: ['flipcoin'],
  cooldown: 3,
  permissions: [],
  info: {
    category: 'fun',
    description: 'Flip a coin and have a 50% chance to double your coins.',
    usage: 'flip',
    examples: ['flip <heads/tails> <amount>'],
  },
  async execute(message, args, client, discord, profileData) {
    let side;
    switch (args[0]) {
      case 'heads':
        side = 'heads';
        break;
      case 'tails':
        side = 'tails';
        break;
      default:
        return message.reply('Please choose one side of a coin. Either heads or tails.');
    }

    if (isNaN(args[1])) return message.reply('Please enter a valid number to bet.');
    if (args[1] <= 0) return message.reply('You must at least bet one coin.');
    if (args[1] > 10000) return message.reply('You can\'t bet more than 10,000 coins.');

    const bet = args[1];
    const userCoins = profileData.coins;

    if (bet > userCoins) return message.reply('You don\'t have enough coins.');

    const choices = ['heads', 'tails'];

    const result = choices[Math.floor(Math.random() * choices.length)];

    if (result == side) {
      await profileModel.findOneAndUpdate(
        {
          userID: message.author.id,
        },
        {
          $inc: {
            coins: bet,
          },
        },
      );
      return message.reply(`You flipped a coin and it landed on **${result}**. You won ${bet.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`);
    } else {
      await profileModel.findOneAndUpdate(
        {
          userID: message.author.id,
        },
        {
          $inc: {
            coins: -Math.abs(bet),
          },
        },
      );
      return message.reply(`You flipped a coin and it landed on **${result}**. You lost ${bet.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`);
    }
  },
};