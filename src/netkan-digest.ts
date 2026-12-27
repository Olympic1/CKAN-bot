import { Events, PermissionFlagsBits, SnowflakeUtil, type Client, type EmbedBuilder, type Message } from 'discord.js';
import { openChannel } from './channels.ts';
import type { Context } from './commands/command.ts';
import type { Logger } from './logger.ts';
import { netkanEmbeds, parseNetkanMessage } from './netkan-messages.ts';
import type { ModSource } from './sources/mods.ts';

const MINUTE = 60_000;
const LAST_MESSAGE = 'netkan:last-message';
const MAX_MISSED_PAGES = 5;

export interface NetkanMessage {
  id: string;
  content: string;
  url: string;
}

export interface DigestOptions {
  /** The time between two summaries, in milliseconds. */
  interval: number;
  /** When the previous summary was sent, if known. */
  lastSentAt?: number;
  mods: Pick<ModSource, 'all'>;
  logger: Logger;
  send: (embed: EmbedBuilder) => Promise<unknown>;
  /** Called with the ID of the last message that has been summarized. */
  save: (id: string) => void;
}

/** Collects messages and sends them as one summary, with at least the chosen time between two summaries. */
export class NetkanDigest {
  readonly #options: DigestOptions;
  readonly #messages = new Map<string, NetkanMessage>();
  #timer: NodeJS.Timeout | undefined;
  #firstAt = 0;
  #lastSentAt: number;
  #sending = false;
  #stopped = false;

  constructor(options: DigestOptions) {
    this.#options = options;
    this.#lastSentAt = options.lastSentAt ?? -Infinity;
  }

  add(message: NetkanMessage): void {
    if (!this.#messages.size) this.#firstAt = Date.now();
    this.#messages.set(message.id, message);
    this.#schedule(this.#wait());
  }

  /** Messages that were not summarized yet are read again after a restart. */
  stop(): void {
    this.#stopped = true;
    clearTimeout(this.#timer);
  }

  async flush(): Promise<void> {
    clearTimeout(this.#timer);
    if (this.#sending) return this.#schedule(MINUTE);
    if (!this.#messages.size) return;
    this.#sending = true;

    const { mods, logger, send, save } = this.#options;
    const messages = [...this.#messages.values()].sort((a, b) => compareIds(a.id, b.id));
    try {
      const notices = joinParts(messages.map(({ content }) => content)).flatMap(parseNetkanMessage);
      if (notices.length) {
        // Only used for links. KSP comes last, as it wins when both games have a mod with the same name.
        const all = await mods.all().catch(() => []);
        const games = new Map(all.toReversed().map(({ id, game }) => [id, game]));
        for (const embed of netkanEmbeds(notices, games, messages[0]?.url)) await send(embed);
        this.#lastSentAt = Date.now();
      }

      for (const { id } of messages) this.#messages.delete(id);
      this.#firstAt = Date.now();
      save(messages.at(-1)!.id);
      // Some may have arrived while sending.
      if (this.#messages.size) this.#schedule(this.#wait());
    } catch (error) {
      logger.error('Could not send the summary of the NetKAN messages, will retry.', error);
      this.#schedule(5 * MINUTE);
    } finally {
      this.#sending = false;
    }
  }

  #wait(): number {
    // Related messages come shortly after each other, so wait until it is quiet, but not forever.
    const quiet = Math.min(2 * MINUTE, this.#firstAt + 15 * MINUTE - Date.now());
    return Math.max(0, quiet, this.#lastSentAt + this.#options.interval - Date.now());
  }

  #schedule(wait: number): void {
    clearTimeout(this.#timer);
    if (this.#stopped) return;
    this.#timer = setTimeout(() => void this.flush(), wait);
  }
}

/** The NetKAN bot cuts texts of more than 2000 characters into several messages, each in its own code block. */
export function joinParts(contents: readonly string[]): string[] {
  const joined: string[] = [];
  let previousIsFull = false;

  for (const content of contents) {
    const isStart = /^(```)?(New inflation |A SpaceDock mod |Top \d+ downloads |Run skipped )/.test(content);
    if (previousIsFull && !isStart) joined.push(`${(joined.pop() ?? '').replace(/```$/, '')}${content.replace(/^```/, '')}`);
    else joined.push(content);
    previousIsFull = content.length >= 1990;
  }
  return joined;
}

function compareIds(a: string, b: string): number {
  return BigInt(a) < BigInt(b) ? -1 : 1;
}

/** Starts summarizing the messages of the NetKAN bot. Returns a function that stops it. */
export async function startNetkanDigest(client: Client<true>, { config, database, logger, mods }: Context): Promise<() => void> {
  if (!config.netkanChannelId || !config.netkanSummaryChannelId) return () => {};

  const { ViewChannel, ReadMessageHistory } = PermissionFlagsBits;
  const source = await openChannel(client, 'NETKAN_CHANNEL_ID', config.netkanChannelId, logger, [ViewChannel, ReadMessageHistory]);
  const target = await openChannel(client, 'NETKAN_SUMMARY_CHANNEL_ID', config.netkanSummaryChannelId, logger);
  if (!source || !target) return () => {};

  const lastSummarized = database.getState(LAST_MESSAGE);
  const digest = new NetkanDigest({
    interval: config.netkanSummaryHours * 60 * MINUTE,
    // Close enough to when the summary was sent, so a restart doesn't cause an extra one.
    ...lastSummarized !== undefined && { lastSentAt: SnowflakeUtil.timestampFrom(lastSummarized) },
    mods,
    logger,
    send: embed => target.send({ embeds: [embed] }),
    save: id => database.setState(LAST_MESSAGE, id)
  });

  // The NetKAN bot uses a webhook. Leave out conversations between people, and the summaries themselves.
  const collect = (message: Message) => {
    if (message.channelId === source.id && message.webhookId && message.author.id !== client.user.id) digest.add(message);
  };
  client.on(Events.MessageCreate, collect);
  const stop = () => {
    client.off(Events.MessageCreate, collect);
    digest.stop();
  };

  if (lastSummarized === undefined) {
    // The first time, only look at what comes next.
    database.setState(LAST_MESSAGE, source.lastMessageId ?? '0');
  } else {
    try {
      let last: string = lastSummarized;
      for (let page = 0; page < MAX_MISSED_PAGES; page++) {
        const missed = await source.messages.fetch({ after: last, limit: 100 });
        missed.forEach(collect);
        if (missed.size < 100) break;
        last = [...missed.keys()].sort(compareIds).at(-1) ?? last;
      }
    } catch (error) {
      logger.error('Could not read the NetKAN messages that were missed.', error);
    }
  }

  logger.info(`Summarizing NetKAN messages from #${source.name} in #${target.name}, at most every ${config.netkanSummaryHours} hour(s).`);
  return stop;
}
