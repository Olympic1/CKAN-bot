import type { Command } from './commands/command.ts';

export interface Deployment {
  /** Commands for every server, or undefined to leave the published ones untouched. */
  global: Command['data'][] | undefined;
  /** Commands registered directly on every home server. */
  home: Command['data'][];
}

/**
 * Decides where commands are registered. Without publishing, everything goes to the home servers only.
 * When publishing, a command is never registered in both places, as Discord would list it twice.
 */
export function planDeployment(commands: readonly Command[], publish: boolean): Deployment {
  const select = (scope: Command['scope']) => commands.filter(command => command.scope === scope).map(({ data }) => data);

  return publish
    ? { global: select('everywhere'), home: select('home') }
    : { global: undefined, home: commands.map(({ data }) => data) };
}
