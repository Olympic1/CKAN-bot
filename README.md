![CKAN bot - Mods for Kerbal Space Program](icon/banner.png)

# CKAN-bot
A Discord bot for [CKAN](https://github.com/KSP-CKAN/CKAN), the mod manager for Kerbal Space Program.

## Commands
* `/help` - Show what this bot can do.
* `/faq` - Answer a common question about CKAN, with links to its wiki. The answers are in `src/faq.ts`.
* `/mod` - Show the CKAN status of a mod and what it needs. With `ksp`, it finds the newest version for that game version.
* `/author` - Show the mods of an author.
* `/updates` - Show the mods that were released or updated most recently.
* `/broken` - Show the mods that CKAN can not update right now, and why.
* `/watch` - Receive a direct message when a mod is updated, or when CKAN can not update it for more than three hours. Only on the servers in `HOME_GUILD_ID`, as the bot can not message members of other servers.
* `/release` - Show the latest CKAN release, or a specific version.
* `/search` - Search the issues and pull requests of CKAN on GitHub.
* `/stats` - Show some numbers about CKAN, its mods and GitHub.
* `/ticket` - Get help with reporting a problem or sharing an idea on GitHub, about CKAN, its mods or this bot. Only on the servers in `HOME_GUILD_ID`.
* **Create ticket** - Right-click a message and choose **Apps** to make a ticket out of it. Only on the servers in `HOME_GUILD_ID`.
* `/welcome` - Preview the welcome message, or post a button that shows it. Only for members who can manage the server.
* `/invite` - Add the commands of this bot to your own server.
* `/ping` - Check whether the bot is responding.

The bot also announces new releases, prereleases and development builds of CKAN in the channels set by `RELEASE_CHANNEL_ID`.

New members receive a direct message when `WELCOME_ENABLED` is `true`. For those who don't accept direct messages, use `/welcome button` in a channel.

Messages of the NetKAN bot in `NETKAN_CHANNEL_ID` are grouped by problem, explained and posted in `NETKAN_SUMMARY_CHANNEL_ID`. There are at least six hours between two summaries, which can be changed with `NETKAN_SUMMARY_HOURS`.

Errors, such as an expired GitHub token, are reported in the channels set by `ALERT_CHANNEL_ID`. Preferably use private channels.

## Adding the commands to your own server
Use `/invite` on a server that has the commands. This adds the general commands only: the bot does not join your server, so it can not read messages there. See the [terms of service](TERMS.md) and the [privacy statement](PRIVACY.md).

## Running the bot
Requires Node.js 24 or later. There is no build step, Node runs the TypeScript files directly.

1. Run `yarn install`.
2. Copy `.env.example` to `.env` and fill in the values.
3. Run `yarn deploy` to register the commands on the servers in `HOME_GUILD_ID`. Repeat this whenever a command is added or its description or options change.
4. Run `yarn start`, or `yarn dev` to restart on every change.

`yarn deploy --global` publishes the general commands to every server that installs the bot. To make that possible for others, turn on **Public Bot** in the Discord Developer Portal.

To run the bot permanently, see [Hosting the bot](docs/HOSTING.md).

## Development
Run `yarn typecheck`, `yarn lint` and `yarn test` before committing. GitHub does the same for every push.

The `yarn.lock` in this repository is used for the Docker image and by GitHub. After changing the dependencies in a Yarn workspace, update it by running `yarn install` in a copy of `package.json` and `yarn.lock` outside of the workspace.

The code of the previous, unfinished version is available under the `legacy` tag.

## License
CKAN-bot is licensed under the MIT license. See the [LICENSE](LICENSE) file for more information.

For the icon, see its own [LICENSE](icon/LICENSE.txt) file.
