import { ApplicationCommandOptionData, CommandInteraction, PermissionString } from 'discord.js';
import { BotClient } from './BotClient';

interface ICommand {
  client: BotClient
  name: string
  options: ICommandOptions

  execute: (interaction: CommandInteraction<'cached'>) => Promise<unknown>
}

interface ICommandOptions {
  name: string
  description: string
  category?: string
  cooldown?: number
  botPermissions?: PermissionString[]
  userPermissions?: PermissionString[]
  ownerOnly?: boolean
  options?: ApplicationCommandOptionData[]
}

export abstract class Command<TOptions extends ICommandOptions = ICommandOptions> implements ICommand {
  protected _options: TOptions;
  public client: BotClient;
  public name: string;

  constructor(client: BotClient, options: TOptions) {
    this.client = client;
    this.name = options.name;
    this._options = options;

    this.execute = this.execute.bind(this);
  }

  get options(): TOptions {
    return this._options;
  }

  abstract execute(interaction: CommandInteraction<'cached'>): Promise<unknown>;
}