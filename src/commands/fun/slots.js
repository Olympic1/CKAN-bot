module.exports = {
  name: 'slots',
  aliases: [],
  cooldown: 20,
  permissions: [],
  info: {
    category: 'fun',
    description: 'Spin the slots and win the jackpot! ...or lose everything.',
    usage: 'slots',
    examples: ['slots'],
  },
  execute(message, args, client, discord) {
    const emojis = ['🍒', '🔔', '🍋', '🍇', '💰', '🍉', '💎', '🍊', '🍀'];
    const special1 = ['087', '108'];
    const special2 = ['780', '801'];

    // Prevent showing an 'undefined' value.
    // If we go below 0, return the last emoji.
    // If we go above 8, return the first emoji.
    // Otherwise just return the current emoji.
    const checkEmoji = (index) => {
      if (index < 0) return emojis[emojis.length - 1];
      if (index > emojis.length - 1) return emojis[0];
      return emojis[index];
    };

    // Randomize emojis
    const first = Math.floor(Math.random() * emojis.length);
    const second = Math.floor(Math.random() * emojis.length);
    const third = Math.floor(Math.random() * emojis.length);
    const bonus = Math.floor(Math.random() * emojis.length) + 5;
    const gameID = first.toString() + second.toString() + third.toString();

    // Create slot machine
    const result = [];
    result.push('🎰 CKAN SLOTS 🎰\n');
    result.push('⬛-------------⬛');
    result.push(`⬛   ${checkEmoji(first - 1)}    ${checkEmoji(second - 1)}    ${checkEmoji(third - 1)}    ⬛`);
    result.push(`⬛   ${checkEmoji(first)}        ${checkEmoji(second)}        ${checkEmoji(third)}        ⬛`);
    result.push(`⬛   ${checkEmoji(+first + 1)}   ${checkEmoji(+second + 1)}   ${checkEmoji(+third + 1)}   ⬛`);
    result.push('⬛-------------⬛\n');

    // Create the waiting message
    const SPINNING_EMBED = new discord.MessageEmbed()
      .setColor('#117ea6')
      .setTitle('Spinning...')
      .setDescription(`Spinning the wheels of fortune for ${message.member.displayName}...`);

    // Show the message and edit it with the results afterwards
    return message.channel.send(SPINNING_EMBED)
      .then(msg => {
        const SLOTS_EMBED = new discord.MessageEmbed()
          .setColor('#000000')
          .setTitle('No result found!')
          .setFooter(`Game played by ${message.member.displayName}`, message.author.avatarURL({ dynamic: true }));

        // Checking if the highest possible score was achieved. (chance: 0.02)
        if (gameID === '888' && bonus === 13) {
          result[3] = `▶️   ${checkEmoji(first)}   ${checkEmoji(second)}   ${checkEmoji(third)}   ◀️`;
          result.push('**Woah, thats a Jackpot!** You were lucky and reached the best result in this game possible!');

          SLOTS_EMBED
            .setColor('#ffd700')
            .setTitle('JACKPOT!');

        } else if (first === second && second === third) {
          // Checking if all the emojis on the middle line are the same. (chance: 1.23)
          result[3] = `▶️   ${checkEmoji(first)}   ${checkEmoji(second)}   ${checkEmoji(third)}   ◀️`;
          result.push('You got **three in a row**! Amazing!');

          SLOTS_EMBED
            .setColor('#337fd5')
            .setTitle('Congratulations!');

        } else if (first - 1 === second && second === +third + 1 || special1.includes(gameID)) {
          // Checking if all the emojis on the diagonal line are the same.
          // Starting from top left to bottom right. (chance: 1.23)
          result[1] = '↘️-------------⬛';
          result[5] = '⬛-------------↖️';
          result.push('You got **three in a row**! Amazing!');

          SLOTS_EMBED
            .setColor('#337fd5')
            .setTitle('Congratulations!');

        } else if (+first + 1 === second && second === third - 1 || special2.includes(gameID)) {
          // Checking if all the emojis on the diagonal line are the same.
          // Starting from bottom left to top right. (chance: 1.23)
          result[1] = '⬛-------------↙️';
          result[5] = '↗️-------------⬛';
          result.push('You got **three in a row**! Amazing!');

          SLOTS_EMBED
            .setColor('#337fd5')
            .setTitle('Congratulations!');

        } else if (first === second || second === third) {
          // Checking if either the first or the last two emojis on the middle line are the same. (chance: 19.75)
          result[3] = `▶️   ${checkEmoji(first)}   ${checkEmoji(second)}   ${checkEmoji(third)}   ◀️`;
          result.push('**Thats a pair**! Not bad.');

          SLOTS_EMBED
            .setColor('#337fd5')
            .setTitle('Applause!');

        } else {
          // If none of the above was true, the player lost. (chance: 76.54)
          result.push('**You lost**, better luck next time!');

          SLOTS_EMBED
            .setColor('#ff0000')
            .setTitle('Try again!');
        }

        // Join the result together and edit the previous message
        SLOTS_EMBED.setDescription(result.join('\n'));
        setTimeout(() => msg.edit(SLOTS_EMBED), 2000);
      });
  },
};