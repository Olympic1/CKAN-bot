module.exports = {
  name: 'rps',
  aliases: [],
  cooldown: 3,
  permissions: [],
  info: {
    category: 'fun',
    description: 'Play Rock Paper Scissors with the bot',
    usage: 'rps [choice]',
    examples: ['rps rock'],
  },
  execute(message, args, client, discord) {
    if (!args[0]) return message.reply('Please choose between ***rock, paper or scissors***.');

    const choices = ['rock', 'paper', 'scissors'];
    const player = args[0].toLowerCase();

    if (!choices.includes(player)) return message.reply('Please choose between ***rock, paper or scissors***.');

    const msg = [];
    const bot = choices[Math.floor(Math.random() * choices.length)];

    msg.push(`You chose ***${player.charAt(0).toUpperCase() + player.slice(1)}***. I chose ***${bot.charAt(0).toUpperCase() + bot.slice(1)}***.`);

    // Tie
    if (player === bot) msg.push('It\'s a tie!');
    // Rock vs Paper
    else if (player === choices[0] && bot === choices[1]) msg.push('You lost!');
    // Rock vs Scissors
    else if (player === choices[0] && bot === choices[2]) msg.push('You won!');
    // Paper vs Rock
    else if (player === choices[1] && bot === choices[0]) msg.push('You won!');
    // Paper vs Scissors
    else if (player === choices[1] && bot === choices[2]) msg.push('You lost!');
    // Scissors vs Rock
    else if (player === choices[2] && bot === choices[0]) msg.push('You lost!');
    // Scissors vs Paper
    else if (player === choices[2] && bot === choices[1]) msg.push('You won!');

    return message.reply(msg.join('\n'));
  },
};