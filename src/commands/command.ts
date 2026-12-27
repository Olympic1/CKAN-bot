import type {
  AutocompleteInteraction, ButtonInteraction, ChatInputCommandInteraction, MessageContextMenuCommandInteraction, ModalSubmitInteraction,
  RESTPostAPIChatInputApplicationCommandsJSONBody, RESTPostAPIContextMenuApplicationCommandsJSONBody
} from 'discord.js';
import type { Config } from '../config.ts';
import type { Database } from '../database.ts';
import type { Logger } from '../logger.ts';
import type { RateLimiter } from '../rate-limiter.ts';
import type { CatalogSource } from '../sources/catalog.ts';
import type { IssueSource } from '../sources/issues.ts';
import type { ModSource } from '../sources/mods.ts';
import type { ReleaseSource } from '../sources/releases.ts';

/** Everything a command may need besides the interaction itself. */
export interface Context {
  config: Config;
  database: Database;
  logger: Logger;
  commands: readonly Command[];
  limiter: Pick<RateLimiter, 'allow'>;
  catalog: Pick<CatalogSource, 'all'>;
  mods: Pick<ModSource, 'all' | 'details' | 'downloads' | 'gameVersions' | 'latest'>;
  issues: Pick<IssueSource, 'search' | 'countOpen'>;
  releases: Pick<ReleaseSource, 'published' | 'development'>;
}

export interface Command {
  data: RESTPostAPIChatInputApplicationCommandsJSONBody | RESTPostAPIContextMenuApplicationCommandsJSONBody;
  /** Explains in /help how to use it, instead of the name and description. */
  usage?: string;
  /** 'everywhere': any server that installs the bot. 'home': only the servers in HOME_GUILD_ID. */
  scope: 'everywhere' | 'home';
  /** Handles a slash command. */
  execute?(interaction: ChatInputCommandInteraction, context: Context): Promise<void>;
  /** Handles a command in the menu of a message. */
  executeOnMessage?(interaction: MessageContextMenuCommandInteraction, context: Context): Promise<void>;
  /** Suggests values while the user is typing. Discord only waits three seconds. */
  autocomplete?(interaction: AutocompleteInteraction, context: Context): Promise<void>;
  /** Handles a form opened by this command. The ID of the form starts with the name of the command and a colon. */
  submit?(interaction: ModalSubmitInteraction, context: Context): Promise<void>;
  /** Handles a button of this command. Its ID is written in the same way. */
  click?(interaction: ButtonInteraction, context: Context): Promise<void>;
}
