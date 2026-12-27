import { ActionRowBuilder, ButtonBuilder, ButtonStyle, DiscordAPIError, escapeMarkdown, type Guild, type GuildMember, type PartialGuildMember } from 'discord.js';
import { setTimeout as delay } from 'node:timers/promises';
import type { Config } from './config.ts';
import type { Logger } from './logger.ts';

export const WELCOME_BUTTON = 'welcome:show';

const WIKI = 'https://github.com/KSP-CKAN/CKAN/wiki';

export function welcomeText(name: string, supportChannelId: string | undefined): string {
  return `
**Welcome to the CKAN Discord, ${escapeMarkdown(name)}!** 🚀

CKAN is the mod manager for Kerbal Space Program. Here is how to get started:

📥 **Download CKAN:** <https://github.com/KSP-CKAN/CKAN/releases/latest>
📖 **User guide:** <${WIKI}/User-guide>
🔧 **Something not working?** Try the troubleshooting page first: <${WIKI}/Troubleshooting>

**Need help?** Ask ${supportChannelId ? `in <#${supportChannelId}>` : 'on the server'}. Tell us your CKAN version, game version and operating system, and add a screenshot of the error.

**On the server you can also use:**
\`/mod\` to see the status of a mod
\`/ticket\` to report a problem or request a mod

Happy launching!`.trim();
}

/** The permanent message for people who don't accept direct messages. */
export function welcomeButtonMessage() {
  return {
    content: '**New here?** Click the button to see how to get started with CKAN.',
    components: [new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId(WELCOME_BUTTON).setLabel('Get started').setEmoji('🚀').setStyle(ButtonStyle.Primary)
    )]
  };
}

/** Finds the support channel that belongs to this server. */
export function supportChannel({ supportChannelIds }: Config, guild: Pick<Guild, 'channels'> | null): string | undefined {
  return supportChannelIds.find(id => guild?.channels.cache.has(id));
}

/** Whether a direct message failed because the user doesn't accept them, or has already left. */
export function isUnreachable(error: unknown): boolean {
  return error instanceof DiscordAPIError && (error.code === 50007 || error.code === 50278);
}

const PERIOD = 10 * 60_000;
const MAX_PER_PERIOD = 30;

export interface WelcomerOptions {
  config: Config;
  logger: Logger;
  /** Time between two messages, in milliseconds. */
  interval?: number;
}

/**
 * Sends new members a direct message. Discord may see a bot that messages many people at once as a spammer,
 * so messages are sent one by one, and not at all while unusually many people join.
 */
export class Welcomer {
  readonly #options: WelcomerOptions;
  #recent: number[] = [];
  #sending: Promise<void> = Promise.resolve();
  #stopped = false;

  constructor(options: WelcomerOptions) {
    this.#options = options;
  }

  joined(member: GuildMember): void {
    // Members who still have to accept the rules are welcomed after that.
    if (!member.pending) this.#welcome(member);
  }

  updated(before: GuildMember | PartialGuildMember, after: GuildMember): void {
    if (before.pending && !after.pending) this.#welcome(after);
  }

  stop(): void {
    this.#stopped = true;
  }

  /** Waits until all messages have been sent. */
  flush(): Promise<void> {
    return this.#sending;
  }

  #welcome(member: GuildMember): void {
    const { config, logger, interval = 2000 } = this.#options;
    if (member.user.bot || !config.homeGuildIds.includes(member.guild.id)) return;

    this.#recent = this.#recent.filter(time => Date.now() - time < PERIOD);
    if (this.#recent.length >= MAX_PER_PERIOD) {
      logger.error('Unusually many people are joining. Not sending welcome messages until this slows down.');
      return;
    }
    this.#recent.push(Date.now());

    this.#sending = this.#sending.then(async () => {
      if (this.#stopped) return;
      try {
        await member.send(welcomeText(member.displayName, supportChannel(config, member.guild)));
      } catch (error) {
        if (isUnreachable(error)) logger.debug('A new member does not accept direct messages.');
        else logger.error('Could not send a welcome message.', error);
      }
      await delay(interval, undefined, { ref: false });
    });
  }
}
