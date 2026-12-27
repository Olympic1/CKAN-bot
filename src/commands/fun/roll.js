module.exports = {
  name: 'roll',
  aliases: ['rolldice'],
  cooldown: 3,
  permissions: [],
  info: {
    category: 'fun',
    description: 'Roll a dice (supports d4, d6, d8, d10, d12, d20, d48, d100)',
    usage: 'roll [size] [number of dice]',
    examples: ['roll 4', 'roll d20', 'roll 2 d12', 'roll d48 3'],
  },
  execute(message, args, client, discord) {
    let dices = 1;
    let sides = 6;

    const dSize = {
      d4: 4,
      d6: 6,
      d8: 8,
      d10: 10,
      d12: 12,
      d20: 20,
      d48: 48,
      d100: 100,
    };

    if (args.length) {
      if (dSize[args[0].toLowerCase()]) {
        sides = dSize[args[0].toLowerCase()];

        if (!isNaN(args[1])) {
          dices = args[1];
        }
      } else if (!isNaN(args[0])) {
        dices = args[0];

        // We need to check for a second argument here or we get an error everytime
        if (args[1]) {
          if (dSize[args[1].toLowerCase()]) {
            sides = dSize[args[1].toLowerCase()];
          }
        }
      }

      // Allow a max of 5 dice to be rolled
      if (dices > 5) dices = 5;
    }

    const results = [];
    for (let i = 0; i < dices; i++) {
      results.push(Math.floor(Math.random() * sides) + 1);
    }

    if (dices === 1) return message.reply(`You rolled a d${sides} and got the following roll: ${results}.`);

    const rolls = results.join(', ');
    const sum = results.reduce((a, b) => a + b, 0);
    return message.reply(`You rolled ${dices} d${sides} and got the following rolls: ${rolls} (Sum: ${sum}).`);
  },
};