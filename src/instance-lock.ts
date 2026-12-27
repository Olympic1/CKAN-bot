import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/**
 * Makes sure that only one copy of the bot runs with the same database. Two copies would both answer every command,
 * of which Discord only accepts the first. The lock is an open transaction, so it also disappears after a crash.
 */
export function lockInstance(databasePath: string, wait = 3000): () => void {
  mkdirSync(dirname(databasePath), { recursive: true });
  // Wait a moment, as the previous copy may still be stopping during a restart.
  const lock = new DatabaseSync(`${databasePath}.lock`, { timeout: wait });

  try {
    lock.exec('BEGIN EXCLUSIVE');
  } catch (error) {
    lock.close();
    if (error instanceof Error && 'errcode' in error && error.errcode === 5) {
      throw new Error('The bot is already running. Stop the other copy first.', { cause: error });
    }
    throw error;
  }
  return () => lock.close();
}
