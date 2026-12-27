# CKAN-bot
A Discord bot for [CKAN](https://github.com/KSP-CKAN/CKAN), the mod manager for Kerbal Space Program.

## Commands
* `/help` - Show what this bot can do.
* `/mod` - Show the CKAN status of a mod.
* `/release` - Show the latest CKAN release, or a specific version.
* `/search` - Search the issues and pull requests of CKAN on GitHub.
* `/stats` - Show some numbers about CKAN, its mods and GitHub.
* `/ticket` - Get help with reporting a problem or sharing an idea on GitHub, about CKAN, its mods or this bot. Only on the servers in `HOME_GUILD_ID`.
* `/welcome` - Preview the welcome message, or post a button that shows it. Only for members who can manage the server.
* `/ping` - Check whether the bot is responding.

The bot also announces new releases, prereleases and development builds of CKAN in the channel set by `RELEASE_CHANNEL_ID`.

New members receive a direct message when `WELCOME_ENABLED` is `true`. For those who don't accept direct messages, use `/welcome button` in a channel.

Messages of the NetKAN bot in `NETKAN_CHANNEL_ID` are grouped by problem, explained and posted in `NETKAN_SUMMARY_CHANNEL_ID`. This happens when no new message arrived for two minutes, or after fifteen minutes at the latest.

Errors, such as an expired GitHub token, are reported in the channel set by `ALERT_CHANNEL_ID`. Preferably use a private channel.

## Running the bot
Requires Node.js 24 or later. There is no build step, Node runs the TypeScript files directly.

1. Run `yarn install`.
2. Copy `.env.example` to `.env` and fill in the values.
3. Run `yarn deploy` to register the commands on the servers in `HOME_GUILD_ID`. Repeat this whenever a command is added or its description or options change.
4. Run `yarn start`, or `yarn dev` to restart on every change.

`yarn deploy --global` publishes the general commands to every server that installs the bot.

## Development
Run `yarn typecheck`, `yarn lint` and `yarn test` before committing.

The code of the previous, unfinished version is available under the `legacy` tag.

## License
CKAN-bot is licensed under the MIT license. See the [LICENSE](LICENSE) file for more information.

For the icon, see its own [LICENSE](icon/LICENSE.txt) file.
