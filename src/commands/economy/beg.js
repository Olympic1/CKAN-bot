const profileModel = require('../../models/profileModel');

module.exports = {
  name: 'beg',
  aliases: [],
  cooldown: 60,
  permissions: [],
  info: {
    category: 'economy',
    description: 'Beg for coins. Random chance to receive coins or nothing at all.',
    usage: 'beg',
    examples: ['beg'],
  },
  async execute(message, args, client, discord, profileData) {
    const chance = Math.random();
    const randomNum = Math.floor(Math.random() * 500) + 1;

    if (chance > 0.17) {
      await profileModel.findOneAndUpdate(
        {
          userID: message.author.id,
        },
        {
          $inc: {
            coins: randomNum,
          },
        },
      );

      return message.reply(`You begged and received ${randomNum} coins.`);
    } else {
      return message.reply('You begged but nothing happened.');
    }
  },
};