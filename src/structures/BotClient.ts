import { Client, ClientOptions, Collection } from 'discord.js';
import { logger } from '../utils/logger';
import { Command } from './Command';

interface IClient {
  commands: Collection<string, Command>
  logger: typeof logger
}

export class BotClient<Ready extends boolean = boolean> extends Client<Ready> implements IClient {
  commands: Collection<string, Command>;
  logger: typeof logger;

  constructor(options: ClientOptions) {
    // Pass options over to Client
    super(options);

    // Initialize properties
    this.commands = new Collection();
    this.logger = logger;
  }
}