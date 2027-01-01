# Privacy statement of the CKAN bot
Last changed on 1 January 2027.

The bot keeps no profiles, shows no advertisements and does not sell data. This page explains what it does with your data.

## On every server
* **Commands.** When you use a command, Discord sends the bot what you entered, together with your user ID and name and the ID of the server and channel. The bot uses this to answer you and does not store it in its database, except for `/watch` as described below.
* **Limiting use.** To prevent abuse, the bot remembers for less than a minute how often you used a command. This is only kept in memory.
* **GitHub.** The words you enter in `/search` are sent to GitHub to find results, without your name or user ID.
* **Other sources.** For the other commands the bot looks up public information about CKAN and its mods at CKAN, GitHub and SpaceDock. Nothing about you is sent.

If you only add the commands to your server, which is what `/invite` does, the bot can not read messages or see the members there. If the bot itself joins a server, Discord may also deliver messages and changes of members to it. Outside of the servers below, these are ignored and not stored.

## On the CKAN server and its test server
* **Tickets.** What you enter in `/ticket` is put in a link to GitHub that only you can see. The bot sends the most important words of the title, or the name of the mod, to GitHub to find similar issues. A ticket only becomes public when you submit it on GitHub yourself.
* **Watched mods.** When you use `/watch add`, the bot stores your user ID, the mods you chose, and which version and status of those it told you about. It only uses this to send you direct messages. Use `/watch remove` or `/watch clear` to delete it at any time. The bot also deletes it when it finds that it can no longer message you, for example because you left the server.
* **Messages turned into a ticket.** Someone can choose **Create ticket** on a message. Discord then sends the bot that message. Its text and a link to it are put in the form, without the name of the author. The same rules as for other tickets apply.
* **New members.** The bot may send you one welcome message. It does not remember who received it.
* **Messages.** The bot only processes the automatic messages of the NetKAN bot in one channel. Discord may also deliver other messages from channels that the bot can see. These are ignored and not stored.

## Errors
When something goes wrong, technical details are written to a log and may be sent to a private Discord channel for the maintainers. These can contain what you entered in the command, or the answer of the bot. They are only used to solve the problem. Entries in the log disappear after about a week.

## Stored data
The database holds the last announced CKAN version, the ID of the last summarized message of the NetKAN bot, and the mods that users watch with `/watch`. It contains no other data about users.

## Where the bot runs
The bot runs on servers of [Fly.io](https://fly.io) in the United States, so everything described on this page is processed there. The database and the log are stored there as well. Fly.io makes a daily backup of the database, which is deleted after 14 days. Something that was removed from the database can remain in a backup until then.

## Other services
[Discord](https://discord.com/privacy), [GitHub](https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement) and [Fly.io](https://fly.io/legal/privacy-policy/) have their own privacy statements.

## Questions
Ask on the [CKAN Discord server](https://discord.gg/Mb4nXQD), or [open an issue](https://github.com/Olympic1/CKAN-bot/issues) if your question may be public. You can also ask there to remove something about you from the log or the private channel.
