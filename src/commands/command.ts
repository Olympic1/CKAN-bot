import type { ChatInputCommandInteraction, RESTPostAPIChatInputApplicationCommandsJSONBody } from 'discord.js';
import type { Config } from '../config.ts';
import type { Database } from '../database.ts';
import type { Logger } from '../logger.ts';

/** Everything a command may need besides the interaction itself. */
export interface Context {
  config: Config;
  database: Database;
  logger: Logger;
  commands: readonly Command[];
}

export interface Command {
  data: RESTPostAPIChatInputApplicationCommandsJSONBody;
  /** 'everywhere': any server that installs the bot. 'home': only the CKAN server. */
  scope: 'everywhere' | 'home';
  execute(interaction: ChatInputCommandInteraction, context: Context): Promise<void>;
}
