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
The database remembers what was announced and summarized last, and which mods users watch with `/watch`. It is kept in the volume `data`, which survives updates. Without it the bot starts afresh: it announces nothing that was published before, does not summarize older messages, and users have to choose their mods again.

## On Fly.io
`fly.toml` holds the settings for [Fly.io](https://fly.io), which builds the image itself. A payment card is required, or the bot is stopped after five minutes. Change the name of the app in `fly.toml` for a copy of your own.

```sh
fly apps create <name>
fly volumes create data --region iad --size 1
fly secrets import --stage < .env
fly deploy --ha=false
```

A new volume may only be writable for root, while the bot runs as `node`. If it can not open the database, run `fly ssh console -C "chown -R node:node /app/data"`.

* **Updating:** `fly deploy --ha=false`. This uses the files in the folder, including changes that are not committed.
* **Settings:** changes in `.env` only arrive after `fly secrets import < .env`.
* **Log:** `fly logs`.
* **Stopping:** `fly scale count 0` removes the machine and keeps the volume. `fly deploy --ha=false` starts the bot again.

## Without Docker
Install Node.js 24 or later and Yarn 1, run `yarn install --production --frozen-lockfile` and let a service manager such as systemd keep `node --env-file=.env src/index.ts` running in the folder of the bot.
