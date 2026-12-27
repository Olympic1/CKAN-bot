import { codeBlock, truncate } from './format.ts';
import type { Logger } from './logger.ts';

/** The same problem is reported at most once in this period. */
const REPEAT_AFTER = 60 * 60_000;
const MAX_WAITING = 20;

export type SendAlert = (content: string) => Promise<unknown>;

/**
 * Reports errors in a Discord channel, so nobody has to watch the log.
 * Errors from before the bot is connected are kept and sent afterwards.
 */
export class Alerts {
  /** Only for problems with the alerts themselves, as reporting those here would never end. */
  readonly #logger: Pick<Logger, 'error'>;
  readonly #secrets: string[];
  readonly #recent = new Map<string, { time: number; repeats: number }>();
  readonly #waiting: { key: string; content: string }[] = [];
  #targets: readonly SendAlert[] = [];
  #sending: Promise<void> = Promise.resolve();

  constructor(logger: Pick<Logger, 'error'>, secrets: readonly (string | undefined)[] = []) {
    this.#logger = logger;
    this.#secrets = secrets.filter(secret => secret !== undefined);
  }

  /** Returns a logger that also reports errors. */
  watch(logger: Logger): Logger {
    return {
      ...logger,
      error: (message, error) => {
        logger.error(message, error);
        this.report(message, error);
      }
    };
  }

  report(message: string, error?: unknown): void {
    const previous = this.#recent.get(message);
    if (previous && Date.now() - previous.time < REPEAT_AFTER) {
      previous.repeats++;
      return;
    }
    this.#recent.set(message, { time: Date.now(), repeats: 0 });

    const content = [
      `⚠️ **${truncate(this.#redact(message), 500)}**`,
      error === undefined ? '' : codeBlock(this.#redact(String(error)), 1000),
      previous?.repeats ? `This also happened ${previous.repeats} more time(s) since the previous message.` : ''
    ].filter(Boolean).join('\n');

    if (this.#waiting.length < MAX_WAITING) this.#waiting.push({ key: message, content });
    this.#sendWaiting();
  }

  /** Starts sending to every given channel, beginning with everything that was reported so far. */
  connect(targets: readonly SendAlert[]): void {
    this.#targets = targets;
    this.#sendWaiting();
  }

  /** Waits until everything has been sent. */
  flush(): Promise<void> {
    return this.#sending;
  }

  #sendWaiting(): void {
    const targets = this.#targets;
    if (!targets.length) return;

    // One after the other, to keep the order.
    for (const { key, content } of this.#waiting.splice(0)) {
      this.#sending = this.#sending.then(async () => {
        const results = await Promise.allSettled(targets.map(async send => send(content)));
        const failed = results.filter(result => result.status === 'rejected');
        for (const { reason } of failed) this.#logger.error('Could not report an error on Discord.', reason);

        // Nobody has seen it, so report it again the next time.
        if (failed.length === targets.length) this.#recent.delete(key);
      });
    }
  }

  #redact(text: string): string {
    return this.#secrets.reduce((result, secret) => result.replaceAll(secret, '[hidden]'), text);
  }
}
