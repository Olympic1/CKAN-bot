import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/** Each entry upgrades the schema by one version. Only append, never edit released entries. */
const migrations = [
  'CREATE TABLE state (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT'
];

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
