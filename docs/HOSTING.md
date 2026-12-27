# Hosting the bot
The bot is a single process that has to run all the time. It needs about 200 MB of memory, hardly any CPU, a small persistent disk and outgoing internet access. It is not a website, so no port has to be opened.

## Installation
Requires Git and [Docker](https://docs.docker.com/engine/install/) with Compose.

1. Clone this repository and open its folder.
2. Copy `.env.example` to `.env` and fill in the values. Everyone who can read this file can control the bot, so keep it private.
3. Register the commands:
   ```sh
   docker compose run --build --rm bot node src/deploy-commands.ts
   ```
4. Start the bot:
   ```sh
   docker compose up --build --detach
   ```

Docker restarts the bot after a crash or a reboot. Check the log with `docker compose logs --follow`.

**Never run two copies with the same token**, for example on a server and on your own computer. Both would answer every command.

## Updating
```sh
git pull
docker compose up --build --detach
```
Repeat step 3 of the installation if commands were added or changed. After changing `.env`, only the second line is needed.

## Data
The database only remembers what was announced and summarized last. It is kept in the volume `data`, which survives updates. Without it the bot starts afresh: it announces nothing that was published before, and does not summarize older messages.

## Without Docker
Install Node.js 24 or later and Yarn 1, run `yarn install --production --frozen-lockfile` and let a service manager such as systemd keep `node --env-file=.env src/index.ts` running in the folder of the bot.
