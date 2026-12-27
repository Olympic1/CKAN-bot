const xmlHttpRequest = require('xmlhttprequest');

module.exports = {
  name: 'release',
  aliases: [],
  cooldown: 0,
  permissions: [],
  info: {
    category: 'management',
    description: 'Get the release of the provided tag, or the latest.',
    usage: 'release [tag]',
    examples: ['release', 'release v1.28.0'],
  },
  execute(client, message, args, discord) {
    // Search for a tag and return the release
    function search(tag, array) {
      for (let i = 0; i < array.length; i++) {
        if (array[i].tag_name == tag) {
          return array[i];
        }
      }
    }

    // Get the requested release or the latest
    function getReleaseInfo() {
      const responseObj = JSON.parse(this.responseText);
      let release = responseObj[0];

      if (args[0]) {
        release = search(args, responseObj);
      }

      // Remove the image and notes from the changelog
      const body = release.body;
      const title = body.replace(/(.+?## )(.+?)(###.+)/i, '$2');
      const changes = body.replace(/(.+?)(###.+)(## Notes.+)/i, '$2');

      // Format the changelog to fit in the embedded message

      // Create an embedded message
      const newEmbed = new discord.MessageEmbed()
        .setColor('#0099ff')
        .setAuthor('CKAN Team', 'https://raw.githubusercontent.com/KSP-CKAN/CKAN/master/assets/ckan-128.png', 'https://github.com/KSP-CKAN')
        .setTitle(`Release ${release.tag_name} - ${release.name}`)
        .setURL(release.html_url)
        .setDescription(body)
        .setFooter(release.author.login, release.author.avatar_url)
        .setTimestamp(new Date(release.published_at));

      message.channel.send(newEmbed).catch(err => {
        console.error(err);
        message.channel.send('There was an error trying to parse the release!');
      });
    }

    // Get releases from GitHub
    const request = new xmlHttpRequest.XMLHttpRequest();
    request.onload = getReleaseInfo;
    request.open('get', 'https://api.github.com/repos/KSP-CKAN/CKAN/releases', true);
    request.send();
  },
};