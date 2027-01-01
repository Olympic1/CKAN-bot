import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Game } from './sources/mods.ts';

/** Each entry upgrades the schema by one version. Only append, never edit released entries. */
const migrations = [
  'CREATE TABLE state (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT',
  `CREATE TABLE watches (
    user_id TEXT NOT NULL,
    game TEXT NOT NULL,
    mod_id TEXT NOT NULL,
    version TEXT,
    broken INTEGER NOT NULL,
    PRIMARY KEY (user_id, game, mod_id)
  ) STRICT`
];

/** A mod that a user wants to hear about, with what that user already knows. */
export interface Watch {
  userId: string;
  game: Game;
  modId: string;
  version: string | undefined;
  broken: boolean;
}

/** Small persistent store for things the bot must remember across restarts. */
export class Database {
  readonly #db: DatabaseSync;

  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });

    this.#db = new DatabaseSync(path);
    this.#migrate();
  }

  getState(key: string): string | undefined {
    const row = this.#db.prepare('SELECT value FROM state WHERE key = ?').get(key);
    return row ? String(row['value']) : undefined;
  }

  setState(key: string, value: string): void {
    this.#db
      .prepare('INSERT INTO state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value')
      .run(key, value);
  }

  deleteState(key: string): void {
    this.#db.prepare('DELETE FROM state WHERE key = ?').run(key);
  }

  /** All keys that start with the given text. */
  stateKeys(prefix: string): string[] {
    return this.#db.prepare('SELECT key FROM state').all().map(row => String(row['key'])).filter(key => key.startsWith(prefix));
  }

  /** The mods that a user watches, by name. */
  watches(userId: string): Watch[] {
    return this.#db.prepare('SELECT * FROM watches WHERE user_id = ? ORDER BY mod_id COLLATE NOCASE, game').all(userId).map(toWatch);
  }

  allWatches(): Watch[] {
    return this.#db.prepare('SELECT * FROM watches').all().map(toWatch);
  }

  addWatch({ userId, game, modId, version, broken }: Watch): void {
    this.#db
      .prepare('INSERT INTO watches (user_id, game, mod_id, version, broken) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING')
      .run(userId, game, modId, version ?? null, Number(broken));
  }

  /** Does nothing if the user stopped watching in the meantime. */
  updateWatch({ userId, game, modId, version, broken }: Watch): void {
    this.#db
      .prepare('UPDATE watches SET version = ?, broken = ? WHERE user_id = ? AND game = ? AND mod_id = ?')
      .run(version ?? null, Number(broken), userId, game, modId);
  }

  deleteWatch({ userId, game, modId }: Watch): void {
    this.#db.prepare('DELETE FROM watches WHERE user_id = ? AND game = ? AND mod_id = ?').run(userId, game, modId);
  }

  deleteWatches(userId: string): void {
    this.#db.prepare('DELETE FROM watches WHERE user_id = ?').run(userId);
  }

  close(): void {
    this.#db.close();
  }

  #migrate(): void {
    const current = Number(this.#db.prepare('PRAGMA user_version').get()?.['user_version']);

    for (const [index, sql] of migrations.entries()) {
      if (index < current) continue;

      this.#db.exec('BEGIN');
      try {
        this.#db.exec(sql);
        this.#db.exec(`PRAGMA user_version = ${index + 1}`);
        this.#db.exec('COMMIT');
      } catch (error) {
        this.#db.exec('ROLLBACK');
        throw error;
      }
    }
  }
}

function toWatch(row: Record<string, unknown>): Watch {
  return {
    userId: String(row['user_id']),
    game: row['game'] as Game,
    modId: String(row['mod_id']),
    version: row['version'] === null ? undefined : String(row['version']),
    broken: row['broken'] === 1
  };
}
