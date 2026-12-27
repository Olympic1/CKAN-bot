import type { Command } from './command.ts';
import { help } from './help.ts';
import { ping } from './ping.ts';

export const commands: readonly Command[] = [help, ping];
