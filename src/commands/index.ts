import type { Command } from './command.ts';
import { help } from './help.ts';
import { mod } from './mod.ts';
import { ping } from './ping.ts';
import { release } from './release.ts';

export const commands: readonly Command[] = [help, mod, release, ping];
